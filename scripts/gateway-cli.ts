// The Gateway's route list and request ledger (DGS-816). Both live in the depot, never in this public repo:
//   ~/.digismith-depot/gateway/external-routes.json   written by hand
//   ~/.digismith-depot/gateway/ledger.jsonl           one line per request, only ever added to
// Internal routes are the conductors in conductors.json: they run in herdr on the Workbox and stay up. A Claude
// Desktop session is not a route, because it can only be reached while the desktop app is open (Jack, 2026-12-25).
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { parseArgs, requireArgs } from "./cli-args.ts";
import { readRegistryChecked } from "./conductor/registry.ts";
import { nowStamp } from "./identity.ts";
import { depotDir, looksSecret } from "./session-card.ts";

const USAGE = `gateway-cli <command>
  routes                                    every route: internal (Workbox conductors) and external (external-routes.json)
  connect <route id>                        the direct line to a route: its live session id and how to write to it and read it,
                                            so the sender does not need the Gateway for the rest of the conversation
  log --from <who> --summary <one short line> --result <delivered|failed|asked> [--to <route id>] [--session <id>] [--note <why>]
                                            add one request to the ledger; --to is needed unless the result is asked;
                                            --session keeps the id that connect shows, to find that conversation later
  find [--text <words>] [--to <route id>] [--last <n>]
                                            where did a request go? Newest last, 20 lines unless --last says otherwise`;

const RESULTS = ["delivered", "failed", "asked"]; // asked: Jack was asked who owns it, nothing was sent
const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SESSION_RE = /^[A-Za-z0-9_-]{1,100}$/;
const MAX_LINE = 200;

export type Route = { kind: "internal" | "external"; id: string; name: string; address: string; scope: string };
export type Entry = { at: string; from: string; to?: string; session?: string; summary: string; result: string; note?: string };
/** Runs herdr and gives its output; throws when herdr fails. */
export type Herdr = (args: string[]) => string;

const gatewayDir = (env: NodeJS.ProcessEnv) => path.join(depotDir(env), "gateway");
const ledgerFile = (env: NodeJS.ProcessEnv) => path.join(gatewayDir(env), "ledger.jsonl");

function readIfThere(file: string): string | undefined {
  try {
    return fs.readFileSync(file, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw e;
  }
}

/** A single line without a secret. The error never repeats the value. */
function line(field: string, value: unknown, max = Infinity): string {
  if (typeof value !== "string" || value.trim() === "") throw new Error(`${field}: must be a non-empty string`);
  if (/[\r\n\t]/.test(value)) throw new Error(`${field}: must be a single line without tabs`);
  if (value.length > max) throw new Error(`${field}: at most ${max} characters`);
  if (looksSecret(value)) throw new Error(`${field}: looks like a secret (refused)`);
  return value;
}

function id(field: string, value: unknown): string {
  if (typeof value !== "string" || !ID_RE.test(value)) throw new Error(`${field}: must be lowercase words joined by hyphens`);
  return value;
}

function externalRoutes(env: NodeJS.ProcessEnv): Route[] {
  const text = readIfThere(path.join(gatewayDir(env), "external-routes.json"));
  if (text === undefined) return [];
  let routes: unknown;
  try { routes = JSON.parse(text)?.routes; } catch { throw new Error("external-routes.json: not valid JSON"); }
  if (!Array.isArray(routes)) throw new Error('external-routes.json: must hold {"routes": [...]}');
  return routes.map((r, n) => {
    const at = `external-routes.json, route ${n + 1}`;
    return {
      kind: "external", id: id(`${at}, id`, r?.id), name: line(`${at}, name`, r?.name),
      address: line(`${at}, address`, r?.address), scope: line(`${at}, scope`, r?.scope),
    };
  });
}

export function listRoutes(env: NodeJS.ProcessEnv = process.env): Route[] {
  const { entries, problems } = readRegistryChecked(env);
  for (const p of problems) console.error(`conductors.json, route left out: ${p.message}`);
  const internal = Object.values(entries).filter((c) => c.status === "open").map((c): Route =>
    ({ kind: "internal", id: c.name, name: c.key, address: `herdr:${c.session}/${c.name}`, scope: c.ticket ? `${c.project}, ticket ${c.ticket} only` : c.project }));
  const routes = [...internal, ...externalRoutes(env)];
  const seen = new Set<string>();
  for (const r of routes) {
    if (seen.has(r.id)) throw new Error(`route id used twice: ${r.id}`);
    seen.add(r.id);
  }
  return routes;
}

export function addEntry(a: Record<string, string>, env: NodeJS.ProcessEnv = process.env): Entry {
  requireArgs(a, ["from", "summary", "result"]);
  if (!RESULTS.includes(a.result)) throw new Error(`result: must be one of ${RESULTS.join(", ")}`);
  if (a.result !== "asked") requireArgs(a, ["to"]);
  if (a.to !== undefined && !listRoutes(env).some((r) => r.id === a.to)) throw new Error("to: no such route (see: gateway-cli routes)");
  if (a.session !== undefined && !SESSION_RE.test(a.session)) throw new Error("session: not a session id");
  const entry: Entry = {
    at: nowStamp(), from: id("from", a.from), ...(a.to !== undefined ? { to: a.to } : {}),
    ...(a.session !== undefined ? { session: a.session } : {}),
    summary: line("summary", a.summary, MAX_LINE), result: a.result,
    ...(a.note !== undefined ? { note: line("note", a.note, MAX_LINE) } : {}),
  };
  fs.mkdirSync(gatewayDir(env), { recursive: true, mode: 0o700 });
  fs.appendFileSync(ledgerFile(env), JSON.stringify(entry) + "\n", { mode: 0o600 });
  return entry;
}

export function readLedger(env: NodeJS.ProcessEnv = process.env): { entries: Entry[]; damaged: number } {
  const entries: Entry[] = [];
  let damaged = 0;
  for (const l of (readIfThere(ledgerFile(env)) ?? "").split("\n")) {
    if (l === "") continue;
    try {
      const e = JSON.parse(l) as Entry;
      if (typeof e.summary !== "string") throw new Error("not an entry");
      entries.push(e);
    } catch { damaged++; }
  }
  return { entries, damaged };
}

const realHerdr: Herdr = (args) => execFileSync("herdr", args, { encoding: "utf8", timeout: 10_000, stdio: ["ignore", "pipe", "pipe"] });

/** Looked up live and never stored with the route: a conductor gets a new session id each time it is cleared. */
export function connect(routeId: string, env: NodeJS.ProcessEnv = process.env, herdr: Herdr = realHerdr): string[] {
  const route = listRoutes(env).find((r) => r.id === routeId);
  if (!route) throw new Error("no such route (see: gateway-cli routes)");
  if (route.kind === "external") return [`address\t${route.address}`];
  const [session, agent] = route.address.slice("herdr:".length).split("/");
  let live;
  try {
    live = JSON.parse(herdr(["--session", session, "agent", "get", agent])).result.agent;
  } catch (e) {
    const why = String((e as { stderr?: unknown }).stderr ?? "").includes("agent_not_found") ? "is not running" : "cannot be reached through herdr";
    throw new Error(`${routeId} ${why}`);
  }
  return [
    `status\t${live.agent_status}`,
    `session\t${live.agent_session?.value ?? "unknown"}`,
    `folder\t${live.cwd}`,
    `write\therdr --session ${session} agent prompt ${agent} "<message>"`,
    `read\therdr --session ${session} agent read ${agent}`,
  ];
}

const show = (e: Entry) => `${e.at}\t${e.from} -> ${e.to ?? "-"}\t${e.result}\t${e.summary}${e.note ? ` (${e.note})` : ""}${e.session ? `\tsession ${e.session}` : ""}`;

function flags(rest: string[], allowed: string[]): Record<string, string> {
  // An unquoted value leaves loose words behind: refuse, or the ledger would hold half a sentence.
  const loose = rest.find((x, n) => (n % 2 === 0) !== x.startsWith("--"));
  if (loose !== undefined || rest.length % 2) throw new Error("each flag needs exactly one value; check the quotes");
  const a = parseArgs(rest);
  const unknown = Object.keys(a).find((k) => !allowed.includes(k));
  if (unknown !== undefined) throw new Error(`unknown flag: --${unknown}`);
  return a;
}

export function run(argv: string[], env: NodeJS.ProcessEnv = process.env, out: (s: string) => void = console.log, herdr: Herdr = realHerdr): number {
  const [cmd, ...rest] = argv;
  try {
    switch (cmd) {
      case "routes":
        for (const r of listRoutes(env)) out([r.kind, r.id, r.name, r.address, r.scope].join("\t"));
        return 0;
      case "connect":
        if (rest.length !== 1) throw new Error("connect needs one route id");
        for (const l of connect(rest[0], env, herdr)) out(l);
        return 0;
      case "log":
        out(show(addEntry(flags(rest, ["from", "to", "session", "summary", "result", "note"]), env)));
        return 0;
      case "find": {
        const a = flags(rest, ["text", "to", "last"]);
        const last = Number(a.last ?? 20);
        if (!Number.isInteger(last) || last < 1) throw new Error("last: must be a whole number from 1");
        const { entries, damaged } = readLedger(env);
        const text = a.text?.toLowerCase();
        const hits = entries.filter((e) => (a.to === undefined || e.to === a.to) && (text === undefined || show(e).toLowerCase().includes(text)));
        for (const e of hits.slice(-last)) out(show(e));
        if (hits.length === 0) out("no request found");
        if (damaged > 0) console.error(`ledger.jsonl: ${damaged} damaged line${damaged > 1 ? "s" : ""} skipped`);
        return 0;
      }
      default:
        console.error(USAGE);
        return 1;
    }
  } catch (e) {
    console.error((e as Error).message);
    return 1;
  }
}

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) process.exitCode = run(process.argv.slice(2));
