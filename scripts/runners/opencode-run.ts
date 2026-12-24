// Runs one prompt in OpenCode 2 and counts every request it makes.
//
//   opencode-run.ts --provider tokenreply (--model M | --stage build) --cwd DIR --state DIR --out events.jsonl
//                   --max-usd 1 [--effort high] [--session ses_...] [--timeout-minutes 60]  < prompt.md
//
// OpenCode gets its own home in --state, so it never sees our settings, plugins or sign-ins. Keep --state to go on
// in the same --session. Its requests pass through a local proxy that adds the key: the model's shell never has it.
// The proxy also sees the requests OpenCode does not report, such as the one that names each new session.
//
// --out gets OpenCode's events, and <out>.requests.jsonl one line per request, in the shape scripts/benchmark/metrics.ts reads.
// Prints a JSON summary. Exit 0 only when the model finished; never tries another model or provider.

import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { priceUsd, type TelemetryEvent } from "../benchmark/metrics.ts";
import { benchmarkModel } from "../benchmark/models.ts";
import { parseArgs, requireArgs } from "../cli-args.ts";
import { buildOpencodeProviderBlock } from "../providers/print-config.ts";
import { resolveProvider } from "../providers/registry.ts";
import type { GatewayProvider } from "../providers/types.ts";
import { opencode } from "./opencode.ts";
import { resolveModelForStage } from "./resolve-model.ts";

/** One version for a whole test round. Check for a newer one only when a round starts. */
export const OPENCODE_VERSION = "2.6.7";
const OPENCODE_HOME = join(homedir(), ".digismith-depot", "opencode", `cli-${OPENCODE_VERSION}`);

export function findOpencode(env: NodeJS.ProcessEnv): string {
  const bin = env.OPENCODE_BIN ?? join(OPENCODE_HOME, "node_modules", ".bin", "opencode");
  if (!existsSync(bin))
    throw new Error(`no OpenCode at ${bin}; install it with: pnpm add --dir ${OPENCODE_HOME} --allow-build=@opencode/cli @opencode/cli@${OPENCODE_VERSION}`);
  const version = execFileSync(bin, ["--version"], { encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] }).trim().replace(/^opencode\s+v?/, "");
  if (version !== OPENCODE_VERSION) throw new Error(`${bin} is version ${version}, not ${OPENCODE_VERSION}`);
  return bin;
}

/** The token counts in a chat completions answer, streamed or not. Null when it has none. */
export function readUsage(body: string): { input_tokens: number; cache_read_tokens: number; output_tokens: number } | null {
  let usage: any = null;
  for (const line of body.trimStart().startsWith("{") ? [body] : body.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5))) {
    try { usage = JSON.parse(line).usage ?? usage; } catch { /* [DONE] or a cut-off line */ }
  }
  if (typeof usage?.prompt_tokens !== "number" || typeof usage.completion_tokens !== "number") return null;
  return {
    input_tokens: usage.prompt_tokens,
    cache_read_tokens: Number(usage.prompt_tokens_details?.cached_tokens ?? 0),
    output_tokens: usage.completion_tokens,
  };
}

interface Proxy { url: string; token: string; events: TelemetryEvent[]; settled(): Promise<void>; close(): void }

/** Passes requests for this one model on to the provider and records each of them. */
export async function startProxy(o: {
  baseUrl: string; apiKey: string; model: string; record(e: TelemetryEvent): void; allow(): boolean;
}): Promise<Proxy> {
  const token = randomBytes(24).toString("hex");
  const events: TelemetryEvent[] = [];
  const open = new Set<Promise<void>>();
  const server: Server = createServer((req, res) => {
    const work = (async () => {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const refuse = (status: number, message: string) => {
        res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify({ error: { message } }));
      };
      if (req.headers.authorization !== `Bearer ${token}`) return refuse(401, "not this run's token");
      const raw = Buffer.concat(chunks).toString("utf-8");
      let body: any;
      try { body = JSON.parse(raw); } catch { return refuse(400, "not a JSON request"); }
      if (body.model !== o.model) return refuse(403, `this run may only use ${o.model}`);
      if (!o.allow()) return refuse(402, "the run has reached its spending limit");

      const started = Date.now();
      const abort = new AbortController();
      res.on("close", () => { if (!res.writableFinished) abort.abort(); });
      let status = 0;
      let text = "";
      try {
        const answer = await fetch(`${o.baseUrl}${req.url}`, {
          method: "POST", body: raw, signal: abort.signal,
          headers: { "content-type": "application/json", authorization: `Bearer ${o.apiKey}` },
        });
        status = answer.status;
        res.writeHead(status, { "content-type": answer.headers.get("content-type") ?? "application/json" });
        const decoder = new TextDecoder();
        for await (const c of answer.body ?? []) { text += decoder.decode(c, { stream: true }); res.write(c); }
        res.end();
      } catch {
        if (res.headersSent) res.destroy();
        else refuse(502, "the provider did not answer");
      }
      const usage = readUsage(text);
      const event: TelemetryEvent = {
        "event.name": status >= 200 && status < 300 ? "api_request" : "api_error",
        model: o.model, effort: body.reasoning_effort ?? null, status, duration_ms: Date.now() - started,
        // OpenCode's own requests, such as the session name, offer the model no tools.
        background: !body.tools?.length, counted: usage !== null, ...usage,
      };
      events.push(event);
      o.record(event);
    })().catch(() => { res.destroy(); });
    open.add(work);
    void work.finally(() => open.delete(work));
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, token, events,
    settled: async () => { await Promise.all(open); },
    close: () => { server.close(); server.closeAllConnections(); },
  };
}

/** OpenCode's settings for one run. They hold the proxy's token, never the provider's key. */
export function runConfig(provider: GatewayProvider, model: string, proxy: { url: string; token: string }, effort?: string) {
  const block = buildOpencodeProviderBlock(provider, "task", model) as Record<string, any>;
  const entry = block[provider.name];
  entry.options = { baseURL: proxy.url, apiKey: proxy.token };
  if (effort) Object.assign(entry.models[model], { reasoning: true, options: { reasoningEffort: effort } });
  return { $schema: "https://opencode.ai/config.json", provider: block };
}

/** The child's whole environment. Nothing else from this shell reaches the model's tools. */
export function childEnv(home: string, config: unknown, env: NodeJS.ProcessEnv): Record<string, string> {
  const gitconfig = env.GIT_CONFIG_GLOBAL ?? join(env.HOME ?? homedir(), ".gitconfig");
  return {
    PATH: env.PATH ?? "", HOME: home, TERM: "dumb", LANG: env.LANG ?? "en_US.UTF-8",
    ...(env.TMPDIR ? { TMPDIR: env.TMPDIR } : {}),
    XDG_CONFIG_HOME: join(home, ".config"), XDG_DATA_HOME: join(home, ".local/share"),
    XDG_STATE_HOME: join(home, ".local/state"), XDG_CACHE_HOME: join(home, ".cache"),
    // The model must commit under the owner's name.
    ...(existsSync(gitconfig) ? { GIT_CONFIG_GLOBAL: gitconfig } : {}),
    OPENCODE_CONFIG_CONTENT: JSON.stringify(config),
  };
}

export interface RunOptions {
  provider: GatewayProvider; model: string; cwd: string; state: string; out: string; prompt: string;
  maxUsd: number; effort?: string; session?: string; timeoutMinutes?: number;
}

export async function runOpencode(o: RunOptions, env: NodeJS.ProcessEnv = process.env) {
  const apiKey = env[o.provider.credentialEnv]?.trim();
  if (!apiKey) throw new Error(`${o.provider.credentialEnv} is not set; ${o.provider.displayName} needs it`);
  if (!(o.maxUsd > 0)) throw new Error("--max-usd must be a positive number");
  const minutes = o.timeoutMinutes ?? 60;
  if (!(minutes > 0)) throw new Error("--timeout-minutes must be a positive number");
  if (!benchmarkModel(o.model).price) throw new Error(`${o.model} has no price in scripts/benchmark/models.ts, so its spending cannot be limited`);
  if (!o.prompt.trim()) throw new Error("the prompt is empty");
  const bin = findOpencode(env);

  const home = join(resolve(o.state), "home");
  mkdirSync(home, { recursive: true });
  const requestsFile = `${o.out}.requests.jsonl`;
  writeFileSync(requestsFile, "");

  let stopped: string | null = null;
  let stop = () => {};
  const halt = (why: string) => { stopped ??= why; stop(); };
  const started = Date.now();
  const proxy = await startProxy({
    baseUrl: o.provider.baseUrl, apiKey, model: o.model,
    allow: () => stopped === null,
    record: (e) => {
      appendFileSync(requestsFile, `${JSON.stringify(e)}\n`);
      if (e["event.name"] === "api_request" && !e.counted) halt("the provider reported no token count, so spending cannot be limited");
      else if ((priceUsd(o.model, proxy.events) ?? 0) >= o.maxUsd) halt(`the run reached its spending limit of $${o.maxUsd}`);
    },
  });
  try {
    const exitCode = await new Promise<number | null>((ok, fail) => {
      const child = spawn(bin, [
        "run", "--standalone", "--auto", "--format", "json", "--model", `${o.provider.name}/${o.model}`, ...(o.session ? ["--session", o.session] : []),
      ], { cwd: o.cwd, env: childEnv(home, runConfig(o.provider, o.model, proxy, o.effort), env), stdio: ["pipe", "pipe", "inherit"], detached: true });
      // Its own process group: a stop also ends the private server and the model's commands, and nothing else.
      const signal = (s: NodeJS.Signals) => { try { process.kill(-child.pid!, s); } catch { /* already gone */ } };
      const timers = [setTimeout(() => halt(`the run reached its time limit of ${minutes} minutes`), minutes * 60_000)];
      stop = () => { signal("SIGTERM"); timers.push(setTimeout(() => signal("SIGKILL"), 5000)); };
      const quit = () => { halt("the runner was stopped"); };
      process.on("SIGTERM", quit).on("SIGINT", quit);
      let out = "";
      child.stdout.on("data", (c) => { out += c; });
      child.on("error", fail);
      child.on("exit", (code) => {
        // A command that the model left running keeps stdout open, so do not wait for "close".
        setTimeout(() => {
          signal("SIGKILL");
          timers.forEach(clearTimeout);
          process.off("SIGTERM", quit).off("SIGINT", quit);
          writeFileSync(o.out, out);
          ok(code);
        }, 200);
      });
      child.stdin.on("error", () => {}); // it can exit before it reads the prompt
      child.stdin.end(o.prompt);
    });
    await proxy.settled();
    const result = opencode.parseResult(o.out);
    const requests = proxy.events.filter((e) => e["event.name"] === "api_request");
    const finished = exitCode === 0 && stopped === null && result.status === "success" && !result.xtmlLeakDetected;
    return {
      finished, stopped, exitCode, model: o.model, tool: `opencode ${OPENCODE_VERSION}`, sessionId: result.sessionId,
      seconds: (Date.now() - started) / 1000, requests: requests.length, backgroundRequests: requests.filter((e) => e.background).length,
      failedRequests: proxy.events.length - requests.length, listPriceUsd: priceUsd(o.model, proxy.events),
    };
  } finally {
    proxy.close();
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  requireArgs(args, ["provider", "cwd", "state", "out", "max-usd"]);
  const provider = resolveProvider(args.provider);
  if (!provider) throw new Error(`no such provider "${args.provider}"`);
  if (!provider.supportsRunner.includes("opencode")) throw new Error(`${provider.name} does not support OpenCode`);
  if (!args.model === !args.stage) throw new Error("give --model or --stage, not both");
  const summary = await runOpencode({
    provider, model: args.model ?? resolveModelForStage(provider, args.stage), cwd: args.cwd, state: args.state, out: resolve(args.out),
    prompt: readFileSync(0, "utf-8"), maxUsd: Number(args["max-usd"]), effort: args.effort, session: args.session,
    timeoutMinutes: args["timeout-minutes"] === undefined ? undefined : Number(args["timeout-minutes"]),
  });
  console.log(JSON.stringify(summary, null, 2));
  if (summary.stopped) console.error(`opencode-run: stopped: ${summary.stopped}`);
  if (!summary.finished) process.exitCode = 1;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch((err) => {
    console.error(`opencode-run: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  });
}
