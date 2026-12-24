import { chmodSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GatewayProvider } from "../providers/types.ts";
import { childEnv, findOpencode, OPENCODE_VERSION, readUsage, runOpencode } from "./opencode-run.ts";

const MODEL = "gpt-6.2-sol"; // list price per million tokens: 2 in, 0.1 cached, 10 out
let dir: string;
let server: Server;
let seen: { auth?: string; body: any }[];
let usage: unknown;
let status: number;
let provider: GatewayProvider;

/** Stands in for OpenCode: names the session, works for STEPS requests, then answers. */
const STUB = `#!/usr/bin/env node
if (process.argv[2] === "--version") { console.log("opencode v${OPENCODE_VERSION}"); process.exit(0); }
const fs = require("node:fs");
let prompt = ""; process.stdin.on("data", (c) => prompt += c).on("end", async () => {
  const [name, p] = Object.entries(JSON.parse(process.env.OPENCODE_CONFIG_CONTENT).provider)[0];
  const model = Object.keys(p.models)[0];
  fs.writeFileSync("seen.json", JSON.stringify({ argv: process.argv.slice(2), env: process.env, prompt }));
  const ask = async (extra) => { const r = await fetch(p.options.baseURL + "/chat/completions", { method: "POST",
    headers: { authorization: "Bearer " + p.options.apiKey }, body: JSON.stringify({ model, messages: [], ...extra }) }); await r.text(); return r.status; };
  if (prompt.includes("OTHER")) { fs.writeFileSync("other.txt", String(await ask({ model: "another-model" }))); }
  if (prompt.includes("HANG")) { require("node:child_process").spawn("sleep", ["60"]).pid; setInterval(() => {}, 1000); return; }
  await ask({});
  const steps = prompt.includes("LONG") ? 50 : 2;
  for (let i = 0; i < steps; i++) { await ask({ tools: [{}], reasoning_effort: p.models[model].options?.reasoningEffort }); await new Promise((r) => setTimeout(r, 20)); }
  console.log(JSON.stringify({ type: "text", sessionID: "ses_1", part: { type: "text", text: "done" } }));
});
`;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "opencode-run-"));
  writeFileSync(join(dir, "opencode"), STUB);
  chmodSync(join(dir, "opencode"), 0o755);
  seen = [];
  status = 200;
  usage = { prompt_tokens: 1000, completion_tokens: 100, prompt_tokens_details: { cached_tokens: 400 } };
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => { body += c; }).on("end", () => {
      seen.push({ auth: req.headers.authorization, body: JSON.parse(body) });
      res.writeHead(status, { "content-type": "text/event-stream" });
      res.end(`data: ${JSON.stringify({ choices: [], usage })}\n\ndata: [DONE]\n\n`);
    });
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  provider = {
    name: "tokenreply", displayName: "Fake", baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`,
    credentialEnv: "FAKE_KEY", contextWindow: 1000, model: () => MODEL, supportsRunner: ["opencode"],
  };
});
afterEach(() => { server.close(); });

const run = (extra: Record<string, unknown> = {}, env: Record<string, string> = {}) =>
  runOpencode({ provider, model: MODEL, cwd: dir, state: join(dir, "state"), out: join(dir, "events.jsonl"), prompt: "do it", maxUsd: 1, ...extra },
    { ...process.env, OPENCODE_BIN: join(dir, "opencode"), FAKE_KEY: "real-key", TOKENREPLY_API_KEY: "real-key", ...env });
const stub = () => JSON.parse(readFileSync(join(dir, "seen.json"), "utf-8"));

describe("runOpencode", () => {
  it("counts every request, also the one that names the session", async () => {
    const got = await run({ effort: "high" });
    expect(got).toMatchObject({ finished: true, stopped: null, requests: 3, backgroundRequests: 1, failedRequests: 0, sessionId: "ses_1" });
    expect(got.listPriceUsd).toBeCloseTo((3 * (600 * 2 + 400 * 0.1 + 100 * 10)) / 1e6, 8);
    const lines = readFileSync(join(dir, "events.jsonl.requests.jsonl"), "utf-8").trim().split("\n").map((l) => JSON.parse(l));
    expect(lines).toHaveLength(3);
    expect(lines[2]).toMatchObject({ model: MODEL, effort: "high", input_tokens: 1000, cache_read_tokens: 400, output_tokens: 100, background: false });
  });

  it("keeps the key away from OpenCode and gives it to the provider", async () => {
    await run();
    expect(JSON.stringify(stub())).not.toContain("real-key");
    expect(seen.every((s) => s.auth === "Bearer real-key")).toBe(true);
  });

  it("uses only flags that OpenCode 2 has, and sends the prompt through stdin", async () => {
    await run({ session: "ses_old", prompt: "--odd $prompt" });
    expect(stub().prompt).toBe("--odd $prompt");
    expect(stub().argv).toEqual(["run", "--standalone", "--auto", "--format", "json", "--model", `tokenreply/${MODEL}`, "--session", "ses_old"]);
  });

  it("refuses a request for another model", async () => {
    await run({ prompt: "OTHER" });
    expect(readFileSync(join(dir, "other.txt"), "utf-8")).toBe("403");
    expect(seen.every((s) => s.body.model === MODEL)).toBe(true);
  });

  it("stops at the spending limit", async () => {
    const got = await run({ prompt: "LONG", maxUsd: 0.005 });
    expect(got.finished).toBe(false);
    expect(got.stopped).toMatch(/spending limit/);
    expect(got.requests).toBeLessThan(6);
  });

  it("stops when the provider reports no token count", async () => {
    usage = null;
    const got = await run({ prompt: "LONG" });
    expect(got.stopped).toMatch(/no token count/);
    expect(got.finished).toBe(false);
  });

  it("stops at the time limit, together with what the model started", async () => {
    const got = await run({ prompt: "HANG", timeoutMinutes: 0.02 });
    expect(got.stopped).toMatch(/time limit/);
    expect(got.finished).toBe(false);
  });

  it("counts failed requests apart", async () => {
    status = 500;
    expect(await run()).toMatchObject({ requests: 0, failedRequests: 3, listPriceUsd: null });
  });

  it("refuses to start without a key, a limit or a price", async () => {
    await expect(run({}, { FAKE_KEY: "" })).rejects.toThrow(/FAKE_KEY/);
    await expect(run({ maxUsd: NaN })).rejects.toThrow(/max-usd/);
    await expect(run({ model: "unknown-model" })).rejects.toThrow(/no price/);
    expect(existsSync(join(dir, "seen.json"))).toBe(false);
  });
});

describe("helpers", () => {
  it("reads usage from a stream, from plain JSON, and gives null without it", () => {
    expect(readUsage('data: {"usage":null}\n\ndata: {"usage":{"prompt_tokens":5,"completion_tokens":2}}\n\ndata: [DONE]\n')).toEqual({ input_tokens: 5, cache_read_tokens: 0, output_tokens: 2 });
    expect(readUsage('{"usage":{"prompt_tokens":5,"completion_tokens":2}}')?.input_tokens).toBe(5);
    expect(readUsage("data: [DONE]\n")).toBeNull();
  });

  it("refuses another OpenCode version", () => {
    writeFileSync(join(dir, "opencode"), "#!/bin/sh\necho opencode v2.0.26\n");
    expect(() => findOpencode({ OPENCODE_BIN: join(dir, "opencode") })).toThrow(/2\.0\.26/);
  });

  it("gives OpenCode its own home", () => {
    const env = childEnv("/own", {}, { PATH: "/bin", HOME: "/me", SECRET_TOKEN: "x" });
    expect(env.HOME).toBe("/own");
    expect(env).not.toHaveProperty("SECRET_TOKEN");
  });
});
