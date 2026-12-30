import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { countTicket, renderTable } from "./count.ts";
import { createDepotRegistry } from "./registry.ts";
import type { RegistryEntry, Step } from "./types.ts";

const SID = "main-1";
const at = (h: number) => `2026-12-30T0${h}:00:00Z`;

function setup(models: Record<number, string> = {}) {
  const projects = mkdtempSync(join(tmpdir(), "proj-"));
  const registryDir = mkdtempSync(join(tmpdir(), "reg-"));
  mkdirSync(join(projects, "-a"), { recursive: true });
  const line = (h: number) => JSON.stringify({
    type: "assistant", sessionId: SID, requestId: `r${h}`, timestamp: at(h).replace(":00:00Z", ":30:00Z"),
    message: { id: `m${h}`, model: models[h] ?? "claude-opus-5-6", usage: { input_tokens: 1, output_tokens: 10 ** h, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } },
  });
  writeFileSync(join(projects, "-a", `${SID}.jsonl`), [JSON.stringify({ type: "user", sessionId: SID, gitBranch: "main", cwd: "/w" }), ...[1, 2, 3, 4].map(line)].join("\n"));
  const registry = createDepotRegistry(registryDir);
  const mark = (ticket: string, kind: "step_start" | "step_end", h: number, step: Step = "shaping") =>
    registry.append({ kind, ticket, step, session_id: SID, ts: at(h) } as RegistryEntry);
  const count = (ticket: string) => countTicket({ ticket, registry, projectsDir: projects, now: () => "t" });
  return { projects, registryDir, registry, mark, count };
}
const output = (s: ReturnType<ReturnType<typeof setup>["count"]>) => Object.values(s.main_session?.models ?? {}).reduce((n, c) => n + c.output, 0);

describe("main session of a ticket", () => {
  it("counts only between its marks, in a field of its own", () => {
    const f = setup();
    f.mark("idea-a", "step_start", 2);
    f.mark("idea-a", "step_end", 4);
    const s = f.count("idea-a");
    expect(output(s)).toBe(1100);
    expect(s.main_session).toMatchObject({ sessions: [SID], unpriced_models: [] });
    expect(s.main_session!.usd_at_most).toBeGreaterThan(0);
    expect(s.steps).toEqual({});
    expect(s.sessions).toEqual([]);
    expect(renderTable(s)).toMatch(/main session: at most \$\d+\.\d\d, not in the totals above/);
  });

  it("a mark without an end counts to the last response", () => {
    const f = setup();
    f.mark("idea-a", "step_start", 3);
    expect(output(f.count("idea-a"))).toBe(11000);
  });

  it("is absent without marks, and for a session that belongs to the ticket", () => {
    const f = setup();
    expect(f.count("idea-a").main_session).toBeUndefined();
    f.registry.append({ kind: "session", ticket: "idea-a", session_id: SID, source: "claude-code", role: "worker", ts: at(1) });
    f.mark("idea-a", "step_start", 1);
    const s = f.count("idea-a");
    expect(s.main_session).toBeUndefined();
    expect(s.steps.shaping["claude-opus-5-6"].responses).toBe(4);
  });

  it("names a model without a price and prices the rest", () => {
    const f = setup({ 2: "claude-unknown-9" });
    f.mark("idea-a", "step_start", 1);
    const s = f.count("idea-a");
    expect(s.main_session!.unpriced_models).toEqual(["claude-unknown-9"]);
    expect(s.main_session!.usd_at_most).toBeGreaterThan(0);
    expect(renderTable(s)).toContain("without a price: claude-unknown-9");
  });

  it("the start of another ticket closes the open mark, so nothing counts twice", () => {
    const f = setup();
    f.mark("idea-a", "step_start", 1);
    const start = (ticket: string, sid = SID) => spawnSync("node", ["--experimental-strip-types", join(import.meta.dirname, "entry.ts"), "step-start", "--ticket", ticket, "--step", "shaping", "--session-id", sid], {
      encoding: "utf-8", env: { ...process.env, DIGISMITH_TOKEN_REGISTRY_DIR: f.registryDir, DIGISMITH_CLAUDE_PROJECTS_DIR: f.projects },
    });
    expect(start("idea-b", "other-session").status).toBe(0);
    expect(f.registry.read("idea-a")).toHaveLength(1);
    expect(start("idea-b").status).toBe(0);
    expect(f.registry.read("idea-a").at(-1)).toMatchObject({ kind: "step_end", step: "shaping", session_id: SID });
    expect(start("idea-b").status).toBe(0);
    expect(f.registry.read("idea-a")).toHaveLength(2);
  });

  it("leaves the marks of a registered worker alone", () => {
    const f = setup();
    f.registry.append({ kind: "session", ticket: "T-1", session_id: SID, source: "claude-code", role: "worker", ts: at(1) });
    f.mark("T-1", "step_start", 1);
    spawnSync("node", ["--experimental-strip-types", join(import.meta.dirname, "entry.ts"), "step-start", "--ticket", "idea-b", "--step", "shaping", "--session-id", SID], {
      env: { ...process.env, DIGISMITH_TOKEN_REGISTRY_DIR: f.registryDir, DIGISMITH_CLAUDE_PROJECTS_DIR: f.projects },
    });
    expect(f.registry.read("T-1")).toHaveLength(2);
  });

  it("a slug never pulls in a session whose branch or folder has that name", () => {
    const f = setup();
    writeFileSync(join(f.projects, "-a", "foreign.jsonl"), [
      JSON.stringify({ type: "user", sessionId: "foreign", gitBranch: "scripture", cwd: "/w" }),
      JSON.stringify({ type: "assistant", sessionId: "foreign", requestId: "f1", timestamp: at(2), message: { id: "f1", model: "claude-opus-5-6", usage: { input_tokens: 1, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } }),
    ].join("\n"));
    f.mark("scripture", "step_start", 1);
    const s = f.count("scripture");
    expect(s.steps).toEqual({});
    expect(s.main_session!.sessions).toEqual([SID]);
  });

  it("a main session that cannot be read never stops the snapshot or the new mark", () => {
    const f = setup();
    mkdirSync(join(f.projects, "-a", "broken.jsonl"));
    f.registry.append({ kind: "step_start", ticket: "idea-a", step: "shaping", session_id: "broken", ts: at(1) });
    expect(f.count("idea-a").main_session).toBeUndefined();
    mkdirSync(join(f.registryDir, "unreadable.jsonl"));
    const r = spawnSync("node", ["--experimental-strip-types", join(import.meta.dirname, "entry.ts"), "step-start", "--ticket", "idea-b", "--step", "shaping", "--session-id", SID], {
      encoding: "utf-8", env: { ...process.env, DIGISMITH_TOKEN_REGISTRY_DIR: f.registryDir, DIGISMITH_CLAUDE_PROJECTS_DIR: f.projects },
    });
    expect(r.status).toBe(0);
    expect(f.registry.read("idea-b")).toHaveLength(1);
  });
});
