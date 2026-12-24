import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const entryPath = join(dirname(fileURLToPath(import.meta.url)), "entry.ts");

function fixture() {
  const projects = mkdtempSync(join(tmpdir(), "proj-"));
  const registry = mkdtempSync(join(tmpdir(), "reg-"));
  const dir = join(projects, "-a");
  mkdirSync(dir, { recursive: true });
  const sid = "sess-1";
  const usage = (output: number) => ({ input_tokens: 2, output_tokens: output, cache_read_input_tokens: 100, cache_creation_input_tokens: 30, cache_creation: { ephemeral_5m_input_tokens: 10, ephemeral_1h_input_tokens: 20 } });
  writeFileSync(
    join(dir, `${sid}.jsonl`),
    [
      JSON.stringify({ type: "user", sessionId: sid, gitBranch: "T-1__x", cwd: "/w" }),
      JSON.stringify({ type: "assistant", sessionId: sid, requestId: "r1", timestamp: "2026-10-10T01:00:00Z", message: { id: "m1", model: "claude-opus-5-5", usage: usage(10) } }),
    ].join("\n"),
  );
  mkdirSync(join(dir, sid, "subagents"), { recursive: true });
  writeFileSync(
    join(dir, sid, "subagents", "agent-a111.jsonl"),
    JSON.stringify({ type: "assistant", sessionId: sid, agentId: "a111", requestId: "q1", timestamp: "2026-10-10T01:05:00Z", message: { id: "s1", model: "claude-opus-5-5", usage: usage(7) } }),
  );
  return { projects, registry, sid };
}

function run(args: string[], env: { projects: string; registry: string; session?: string }, cwd?: string) {
  const childEnv: NodeJS.ProcessEnv = { ...process.env, DIGISMITH_TOKEN_REGISTRY_DIR: env.registry, DIGISMITH_CLAUDE_PROJECTS_DIR: env.projects };
  delete childEnv.CLAUDE_CODE_SESSION_ID;
  if (env.session !== undefined) childEnv.CLAUDE_CODE_SESSION_ID = env.session;
  return spawnSync("node", ["--experimental-strip-types", entryPath, ...args], { env: childEnv, encoding: "utf-8", cwd });
}

const lines = (registry: string, ticket = "T-1") => {
  const f = join(registry, `${ticket}.jsonl`);
  return existsSync(f) ? readFileSync(f, "utf-8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
};

describe("entry.ts", () => {
  it("a: session appends one session line", () => {
    const f = fixture();
    const r = run(["session", "--ticket", "T-1", "--role", "worker", "--session-id", "sess-1"], f);
    expect(r.status).toBe(0);
    const l = lines(f.registry);
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ kind: "session", ticket: "T-1", session_id: "sess-1", role: "worker", source: "claude-code" });
  });

  it("a2: appending the same session twice leaves one line", () => {
    const f = fixture();
    const args = ["session", "--ticket", "T-1", "--role", "worker", "--session-id", "sess-1"];
    run(args, f);
    expect(run(args, f).status).toBe(0);
    expect(lines(f.registry)).toHaveLength(1);
  });

  it("b: step-start appends a step_start line", () => {
    const f = fixture();
    const r = run(["step-start", "--ticket", "T-1", "--step", "brainstorming", "--session-id", "sess-1"], f);
    expect(r.status).toBe(0);
    expect(lines(f.registry)[0]).toMatchObject({ kind: "step_start", step: "brainstorming", session_id: "sess-1" });
  });

  it("b2: step-end appends a step_end line", () => {
    const f = fixture();
    run(["step-end", "--ticket", "T-1", "--step", "finishing", "--session-id", "sess-1"], f);
    expect(lines(f.registry)[0]).toMatchObject({ kind: "step_end", step: "finishing" });
  });

  it("b3: step-start accepts the shaping step (DGS-674)", () => {
    const f = fixture();
    const r = run(["step-start", "--ticket", "T-1", "--step", "shaping", "--session-id", "sess-1"], f);
    expect(r.status).toBe(0);
    expect(lines(f.registry)[0]).toMatchObject({ kind: "step_start", step: "shaping", session_id: "sess-1" });
  });

  it("c: no id anywhere warns on stderr, writes nothing, exits 0", () => {
    const f = fixture();
    const r = run(["session", "--ticket", "T-1", "--role", "worker"], f);
    expect(r.status).toBe(0);
    expect(r.stderr).toMatch(/session/i);
    expect(lines(f.registry)).toHaveLength(0);
  });

  it("c2: the environment variable is used when no flag is given", () => {
    const f = fixture();
    run(["session", "--ticket", "T-1", "--role", "worker"], { ...f, session: "s9" });
    expect(lines(f.registry)[0]).toMatchObject({ session_id: "s9" });
  });

  it("c3: the flag wins over the environment variable", () => {
    const f = fixture();
    run(["session", "--ticket", "T-1", "--role", "worker", "--session-id", "sess-1"], { ...f, session: "s9" });
    expect(lines(f.registry)[0]).toMatchObject({ session_id: "sess-1" });
  });

  it("c4: an environment value with a slash is refused with a warning", () => {
    const f = fixture();
    const r = run(["step-start", "--ticket", "T-1", "--step", "other"], { ...f, session: "a/b" });
    expect(r.status).toBe(0);
    expect(r.stderr.length).toBeGreaterThan(0);
    expect(lines(f.registry)).toHaveLength(0);
  });

  it("c5: a usable id with no transcript still writes and warns", () => {
    const f = fixture();
    const r = run(["session", "--ticket", "T-1", "--role", "worker", "--session-id", "ghost"], f);
    expect(r.status).toBe(0);
    expect(r.stderr).toMatch(/ghost/);
    expect(lines(f.registry)).toHaveLength(1);
  });

  it("d: an unknown step exits 1", () => {
    const f = fixture();
    const r = run(["step-start", "--ticket", "T-1", "--step", "bogus", "--session-id", "sess-1"], f);
    expect(r.status).toBe(1);
    expect(lines(f.registry)).toHaveLength(0);
  });

  it("d2: an unknown role exits 1", () => {
    const f = fixture();
    expect(run(["session", "--ticket", "T-1", "--role", "boss", "--session-id", "sess-1"], f).status).toBe(1);
  });

  it("e: snapshot prints a table with the ticket", () => {
    const f = fixture();
    const r = run(["snapshot", "--ticket", "T-1"], f);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("ticket T-1");
  });

  it("task-tokens sums the records of the ledger's agent ids", () => {
    const f = fixture();
    run(["session", "--ticket", "T-1", "--role", "worker", "--session-id", "sess-1"], f);
    const ledger = join(mkdtempSync(join(tmpdir(), "led-")), "ledger.md");
    writeFileSync(ledger, "Task 3: dispatch implementer agent=a111\nTask 4: complete\n");
    const r = run(["task-tokens", "--ticket", "T-1", "--task", "3", "--ledger", ledger], f);
    expect(r.status).toBe(0);
    expect(r.stdout.trim()).toBe("Task 3: tokens in=2 out=7 cr=100 cw5=10 cw1=20 usd=0.0004");
    const none = run(["task-tokens", "--ticket", "T-1", "--task", "4", "--ledger", ledger], f);
    expect(none.stdout.trim()).toBe("Task 4: tokens in=0 out=0 cr=0 cw5=0 cw1=0 usd=0.0000");
  });

  describe("snapshot --write and the tasks section", () => {
    const counts = { input: 1, output: 2, cache_read: 3, cache_write_5m: 4, cache_write_1h: 5 };
    const oldTasks = { "9": { "claude-opus-5-5": counts } };
    const snapFile = (f: { registry: string }, ticket = "T-1") => join(f.registry, `${ticket}.tokens.json`);
    const seed = (f: { registry: string }, body: string) => writeFileSync(snapFile(f), body);
    const old = (ticket: string, version = 1) => JSON.stringify({ schema_version: version, ticket, generated_at: "x", reader_versions: {}, steps: {}, tasks: oldTasks, sessions: [], unattributed: {} });
    const read = (f: { registry: string }) => JSON.parse(readFileSync(snapFile(f), "utf-8"));
    const tempCwd = () => mkdtempSync(join(tmpdir(), "cwd-"));
    const setup = () => {
      const f = fixture();
      run(["session", "--ticket", "T-1", "--role", "worker", "--session-id", "sess-1"], f);
      return f;
    };

    it("carries the old tasks over when no ledger is given", () => {
      const f = setup();
      seed(f, old("T-1"));
      const r = run(["snapshot", "--ticket", "T-1", "--write"], f, tempCwd());
      expect(r.status).toBe(0);
      const s = read(f);
      expect(s.tasks).toEqual(oldTasks);
      expect(s.generated_at).not.toBe("x");
      expect(Object.keys(s.steps).length + s.sessions.length).toBeGreaterThan(0);
      expect(s.sessions[0].session_id).toBe("sess-1");
    });

    it("replaces the old tasks when a ledger is given", () => {
      const f = setup();
      seed(f, old("T-1"));
      const ledger = join(mkdtempSync(join(tmpdir(), "led-")), "ledger.md");
      writeFileSync(ledger, "Task 3: dispatch implementer agent=a111\n");
      const r = run(["snapshot", "--ticket", "T-1", "--ledger", ledger, "--write"], f, tempCwd());
      expect(r.status).toBe(0);
      const s = read(f);
      expect(Object.keys(s.tasks)).toEqual(["3"]);
      expect(s.tasks["9"]).toBeUndefined();
    });

    const missing = () => join(mkdtempSync(join(tmpdir(), "led-")), "nope.md");

    it("a missing ledger warns and keeps the old tasks on --write", () => {
      const f = setup();
      seed(f, old("T-1"));
      const r = run(["snapshot", "--ticket", "T-1", "--ledger", missing(), "--write"], f, tempCwd());
      expect(r.status).toBe(0);
      expect(read(f).tasks).toEqual(oldTasks);
      expect(r.stderr).toContain("ledger");
    });

    it("a missing ledger without --write still prints the table", () => {
      const f = setup();
      const r = run(["snapshot", "--ticket", "T-1", "--ledger", missing()], f);
      expect(r.status).toBe(0);
      expect(r.stdout).toContain("ticket T-1");
      expect(r.stderr).toContain("ledger");
    });

    it("task-tokens with a missing ledger prints the zero line", () => {
      const f = setup();
      const r = run(["task-tokens", "--ticket", "T-1", "--task", "3", "--ledger", missing()], f);
      expect(r.status).toBe(0);
      expect(r.stdout.trim()).toBe("Task 3: tokens in=0 out=0 cr=0 cw5=0 cw1=0 usd=0.0000");
      expect(r.stderr).toContain("ledger");
    });

    it("does not carry tasks over from another ticket", () => {
      const f = setup();
      seed(f, old("T-2"));
      const r = run(["snapshot", "--ticket", "T-1", "--write"], f, tempCwd());
      expect(r.status).toBe(0);
      expect(read(f).tasks).toEqual({});
    });

    it("does not carry tasks over from a wrong schema version", () => {
      const f = setup();
      seed(f, old("T-1", 2));
      expect(run(["snapshot", "--ticket", "T-1", "--write"], f, tempCwd()).status).toBe(0);
      expect(read(f).tasks).toEqual({});
    });

    it("does not carry over from a corrupt file and does not crash", () => {
      const f = setup();
      seed(f, "{not json");
      const r = run(["snapshot", "--ticket", "T-1", "--write"], f, tempCwd());
      expect(r.status).toBe(0);
      expect(read(f).tasks).toEqual({});
    });
  });

  describe("step-start dedupe", () => {
    const ss = (f: ReturnType<typeof fixture>, cmd: string, step: string, sid = "sess-1") =>
      run([cmd, "--ticket", "T-1", "--step", step, "--session-id", sid], f);
    const kinds = (f: { registry: string }) => lines(f.registry).filter((l) => l.kind !== "session").map((l) => `${l.kind}:${l.step}:${l.session_id}`);

    it("a repeated step-start for the same session writes once", () => {
      const f = fixture();
      ss(f, "step-start", "implementation");
      ss(f, "step-start", "implementation");
      expect(kinds(f)).toEqual(["step_start:implementation:sess-1"]);
    });

    it("start, end, start writes three lines", () => {
      const f = fixture();
      ss(f, "step-start", "implementation");
      ss(f, "step-end", "implementation");
      ss(f, "step-start", "implementation");
      expect(kinds(f)).toHaveLength(3);
    });

    it("a different step still writes", () => {
      const f = fixture();
      ss(f, "step-start", "brainstorming");
      ss(f, "step-start", "implementation");
      expect(kinds(f)).toHaveLength(2);
    });

    it("the same step from a different session still writes", () => {
      const f = fixture();
      ss(f, "step-start", "implementation");
      ss(f, "step-start", "implementation", "sess-2");
      expect(kinds(f)).toHaveLength(2);
    });
  });

  it("task-start and task-end append task marks for the session", () => {
    const f = fixture();
    const base = ["--ticket", "T-1", "--task", "3", "--session-id", "sess-1"];
    expect(run(["task-start", ...base], f).status).toBe(0);
    expect(run(["task-end", ...base], f).status).toBe(0);
    expect(lines(f.registry).map((l) => [l.kind, l.task, l.session_id])).toEqual([
      ["task_start", "3", "sess-1"],
      ["task_end", "3", "sess-1"],
    ]);
  });

  it("task-start skips a start that is already open for the same task", () => {
    const f = fixture();
    const start = (task: string) => run(["task-start", "--ticket", "T-1", "--task", task, "--session-id", "sess-1"], f);
    start("3");
    start("3");
    expect(lines(f.registry)).toHaveLength(1);
    start("4");
    start("3");
    expect(lines(f.registry).map((l) => l.task)).toEqual(["3", "4", "3"]);
  });

  it("task-start rejects a missing or malformed --task", () => {
    const f = fixture();
    const noTask = run(["task-start", "--ticket", "T-1", "--session-id", "sess-1"], f);
    expect(noTask.status).toBe(1);
    expect(noTask.stderr).toContain("missing --task");
    const bad = run(["task-start", "--ticket", "T-1", "--task", "a b", "--session-id", "sess-1"], f);
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain("invalid --task");
    expect(lines(f.registry)).toHaveLength(0);
  });

  it("task-start with no session id records nothing and exits 0", () => {
    const f = fixture();
    const r = run(["task-start", "--ticket", "T-1", "--task", "3"], f);
    expect(r.status).toBe(0);
    expect(r.stderr).toContain("no usable session id");
    expect(lines(f.registry)).toHaveLength(0);
  });
});
