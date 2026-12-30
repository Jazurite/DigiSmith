import { existsSync, readdirSync } from "node:fs";
import { claudeProjectsDir, findTranscript } from "./attribution.ts";
import { readClaudeCodeSession } from "./claude-code-reader.ts";
import { TICKET_PATTERN } from "./registry.ts";
import { priceOf } from "./stamp.ts";
import { addCounts, emptyCounts, type MainSession, type Registry, type RegistryEntry, type Step, type UsageRecord } from "./types.ts";

type StepMark = Extract<RegistryEntry, { step: Step }>;

// The step that is open in one session at an instant: the last mark up to then is a start. A mark
// without an end stays open until the next mark. At the same instant an end sorts before a start.
export function openStep(entries: RegistryEntry[], sessionId: string, at: number): Step | null {
  const marks = entries
    .filter((e): e is StepMark => (e.kind === "step_start" || e.kind === "step_end") && e.session_id === sessionId)
    .map((e, order) => ({ e, t: Date.parse(e.ts), order }))
    .filter((x) => !Number.isNaN(x.t) && x.t <= at)
    .sort((a, b) => a.t - b.t || Number(b.e.kind === "step_end") - Number(a.e.kind === "step_end") || a.order - b.order);
  const last = marks[marks.length - 1]?.e;
  return last?.kind === "step_start" ? last.step : null;
}

// The session that leads the work belongs to no ticket: it only leaves step marks. Its responses
// between the marks are an upper limit, because other talk in that time is counted too. So they
// never go into the steps or tasks of the ticket.
export function countMainSession(entries: RegistryEntry[], ticketSessions: string[], projectsDir: string = claudeProjectsDir()): MainSession | undefined {
  const own = new Set(ticketSessions);
  const candidates = [...new Set(entries.flatMap((e) => (e.kind === "step_start" && !own.has(e.session_id) ? [e.session_id] : [])))].sort();
  const seen = new Map<string, UsageRecord>();
  for (const sid of candidates) {
    const file = findTranscript(sid, projectsDir);
    if (!file) {
      console.error(`tokens: no transcript found for main session ${sid}`);
      continue;
    }
    let records: UsageRecord[];
    try {
      records = readClaudeCodeSession(file);
    } catch (error) {
      // An extra line in the snapshot: it never stops the count of the ticket itself.
      console.error(`tokens: main session ${sid} not counted: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    for (const r of records) {
      if (r.session_id === sid && openStep(entries, sid, Date.parse(r.ts)) !== null) seen.set(r.response_id, r);
    }
  }
  if (seen.size === 0) return undefined;
  const models: MainSession["models"] = {};
  const unpriced = new Set<string>();
  let usd = 0;
  for (const r of seen.values()) {
    models[r.model] = addCounts(models[r.model] ?? emptyCounts(), { input: r.input, output: r.output, cache_read: r.cache_read, cache_write_5m: r.cache_write_5m, cache_write_1h: r.cache_write_1h, responses: 1 });
    const price = priceOf(r);
    if (price === null) unpriced.add(r.model);
    else usd += price;
  }
  return { sessions: [...new Set([...seen.values()].map((r) => r.session_id))].sort(), models, usd_at_most: usd, unpriced_models: [...unpriced].sort() };
}

// One response counts for one ticket. When a main session starts on another ticket, its open mark ends.
export function closeOtherMarks(registry: Registry, registryDir: string, ticket: string, sessionId: string, now: string): void {
  if (!existsSync(registryDir)) return;
  for (const name of readdirSync(registryDir)) {
    if (!name.endsWith(".jsonl")) continue;
    const other = name.slice(0, -".jsonl".length);
    if (other === ticket || !TICKET_PATTERN.test(other)) continue;
    let entries: RegistryEntry[];
    try {
      entries = registry.read(other);
    } catch (error) {
      console.error(`tokens: marks of ${other} not checked: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    if (entries.some((e) => e.kind === "session" && e.session_id === sessionId)) continue;
    const step = openStep(entries, sessionId, Date.parse(now));
    if (step) registry.append({ kind: "step_end", ticket: other, step, session_id: sessionId, ts: now });
  }
}
