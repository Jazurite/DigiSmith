import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { findTranscript } from "./attribution.ts";
import { collectRecords, countTicket, renderTable, resolveSnapshotPath } from "./count.ts";
import { parseTaskAgents } from "./ledger.ts";
import { closeOtherMarks } from "./main-session.ts";
import { createDepotRegistry, depotRegistryDir, isTaskId } from "./registry.ts";
import { taskUsage } from "./stamp.ts";
import { STEPS, type Role, type Snapshot, type Step } from "./types.ts";

const ROLES: readonly Role[] = ["worker", "maestro", "reviewer", "other"];
const ID_PATTERN = /^[A-Za-z0-9_-]+$/;

class UsageError extends Error {}

function parseArgs(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) continue;
    const name = argv[i].slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[name] = "true";
    else {
      out[name] = next;
      i++;
    }
  }
  return out;
}

function need(flags: Record<string, string>, name: string): string {
  const v = flags[name];
  if (!v || v === "true") throw new UsageError(`missing --${name}`);
  return v;
}

// The --session-id flag first, then CLAUDE_CODE_SESSION_ID. Nothing else is tried.
function resolveSessionId(flags: Record<string, string>): string | null {
  for (const candidate of [flags["session-id"], process.env.CLAUDE_CODE_SESSION_ID]) {
    if (candidate && ID_PATTERN.test(candidate)) return candidate;
  }
  return null;
}

function liveSession(cmd: string, flags: Record<string, string>): string | null {
  const id = resolveSessionId(flags);
  if (!id) {
    console.error(`tokens ${cmd}: no usable session id (--session-id or CLAUDE_CODE_SESSION_ID); nothing recorded`);
    return null;
  }
  if (!findTranscript(id)) console.error(`tokens ${cmd}: no transcript found yet for session ${id}; recorded anyway`);
  return id;
}

function stepFlag(flags: Record<string, string>): Step {
  const step = need(flags, "step");
  if (!(STEPS as readonly string[]).includes(step)) throw new UsageError(`invalid --step ${step} (one of ${STEPS.join(", ")})`);
  return step as Step;
}

function taskFlag(flags: Record<string, string>): string {
  const task = need(flags, "task");
  if (!isTaskId(task)) throw new UsageError(`invalid --task ${task}`);
  return task;
}

function readLedger(flags: Record<string, string>): Record<string, string[]> | undefined {
  if (!flags.ledger) return undefined;
  try {
    return parseTaskAgents(readFileSync(flags.ledger, "utf-8"));
  } catch {
    console.error(`tokens: cannot read ledger ${flags.ledger}; continuing without it`);
    return undefined;
  }
}

// Tasks of an earlier snapshot for the same ticket, or null when there is none to trust.
function previousTasks(path: string, ticket: string): Snapshot["tasks"] | null {
  try {
    const old = JSON.parse(readFileSync(path, "utf-8"));
    if (old?.schema_version !== 1 || old.ticket !== ticket) return null;
    if (!old.tasks || typeof old.tasks !== "object" || Array.isArray(old.tasks)) return null;
    return old.tasks;
  } catch {
    return null;
  }
}

function main(argv: string[]): void {
  const [cmd, ...rest] = argv;
  const flags = parseArgs(rest);
  const registry = createDepotRegistry();
  switch (cmd) {
    case "session": {
      const ticket = need(flags, "ticket");
      const role = need(flags, "role");
      if (!(ROLES as readonly string[]).includes(role)) throw new UsageError(`invalid --role ${role} (one of ${ROLES.join(", ")})`);
      const id = liveSession(cmd, flags);
      if (!id) return;
      if (registry.read(ticket).some((e) => e.kind === "session" && e.session_id === id)) return;
      registry.append({ kind: "session", ticket, session_id: id, source: flags.source ?? "claude-code", role: role as Role, ts: new Date().toISOString() });
      return;
    }
    case "step-start":
    case "step-end": {
      const ticket = need(flags, "ticket");
      const step = stepFlag(flags);
      const id = liveSession(cmd, flags);
      if (!id) return;
      if (cmd === "step-start") {
        let latest: { kind: string; step?: string; ts: string } | undefined;
        for (const e of registry.read(ticket)) {
          if ((e.kind === "step_start" || e.kind === "step_end") && e.session_id === id && (!latest || e.ts >= latest.ts)) latest = e;
        }
        if (latest?.kind === "step_start" && latest.step === step) return;
        closeOtherMarks(registry, depotRegistryDir(), ticket, id, new Date().toISOString());
      }
      registry.append({ kind: cmd === "step-start" ? "step_start" : "step_end", ticket, step, session_id: id, ts: new Date().toISOString() });
      return;
    }
    case "task-start":
    case "task-end": {
      const ticket = need(flags, "ticket");
      const task = taskFlag(flags);
      const id = liveSession(cmd, flags);
      if (!id) return;
      if (cmd === "task-start") {
        let latest: { kind: string; task?: string; ts: string } | undefined;
        for (const e of registry.read(ticket)) {
          if ((e.kind === "task_start" || e.kind === "task_end") && e.session_id === id && (!latest || e.ts >= latest.ts)) latest = e;
        }
        if (latest?.kind === "task_start" && latest.task === task) return;
      }
      registry.append({ kind: cmd === "task-start" ? "task_start" : "task_end", ticket, task, session_id: id, ts: new Date().toISOString() });
      return;
    }
    case "snapshot": {
      const ticket = need(flags, "ticket");
      const taskAgents = readLedger(flags);
      const snapshot = countTicket({ ticket, registry, taskAgents });
      console.log(renderTable(snapshot));
      if (flags.write) {
        const out = resolveSnapshotPath(process.cwd(), ticket);
        if (!taskAgents) snapshot.tasks = previousTasks(out, ticket) ?? snapshot.tasks;
        mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, `${JSON.stringify(snapshot, null, 2)}\n`);
        console.error(`tokens: wrote ${out}`);
      }
      return;
    }
    case "task-tokens": {
      const ticket = need(flags, "ticket");
      const task = need(flags, "task");
      need(flags, "ledger");
      const data = collectRecords({ ticket, registry });
      const { counts: t, cost_usd } = taskUsage(data.records, data.entries, readLedger(flags), task, data.ticketSessions).total;
      const usd = cost_usd === null ? "unpriced" : cost_usd.toFixed(4);
      console.log(`Task ${task}: tokens in=${t.input} out=${t.output} cr=${t.cache_read} cw5=${t.cache_write_5m} cw1=${t.cache_write_1h} usd=${usd}`);
      return;
    }
    default:
      throw new UsageError(`unknown subcommand ${cmd ?? "(none)"} (session, step-start, step-end, task-start, task-end, snapshot, task-tokens)`);
  }
}

try {
  main(process.argv.slice(2));
} catch (err) {
  console.error(`tokens: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
