import { execFileSync, spawn } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { endHook, readStarterEnv, startHook, touchHook } from "./card-hook.ts";
import { findCardBySession, listCards, writeCard } from "./cards.ts";
import { writeIdentity } from "../identity.ts";
import { main } from "./hook-cli.ts";
import { buildGuideIndex, readGuideIndexBlock } from "../guides/index-text.ts";

// A hook test must never spawn a real `dg`: the real function gets a fake spawn unless a test passes its own.
vi.mock("../guides/index-text.ts", async (importOriginal) => {
  const orig = await importOriginal<typeof import("../guides/index-text.ts")>();
  const fakeSpawn = () => ({ on: () => undefined, unref: () => undefined });
  return { ...orig, readGuideIndexBlock: vi.fn((env?: NodeJS.ProcessEnv, now?: number, deps?: Parameters<typeof orig.readGuideIndexBlock>[2]) => orig.readGuideIndexBlock(env, now, deps ?? { spawn: fakeSpawn })) };
});

let depot: string;
let env: NodeJS.ProcessEnv;
const T0 = new Date("2026-10-13T07:00:00Z"); // 14:00 UTC+7

beforeEach(() => {
  depot = fs.mkdtempSync(path.join(os.tmpdir(), "dgs418-"));
  env = {
    DIGISMITH_DEPOT_DIR: depot,
    DIGISMITH_ROLE: "worker",
    DIGISMITH_ID: "dgs-418",
    DIGISMITH_NAME: "dgs-418",
    DIGISMITH_UNDER: "dsm-conductor-01",
    DIGISMITH_PROJECT: "DigiSmith",
    DIGISMITH_MANDATE: "orders/x.md",
    DIGISMITH_CREATED_BY: "dsm-conductor-01",
    HERDR_PANE_ID: "w2:p3Z",
    SECRET_TOKEN: "sk-abcdefghijklmnopqrstuvwxyz0123456789",
  };
});
afterEach(() => fs.rmSync(depot, { recursive: true, force: true }));

const ev = (session_id = "s1", extra = {}) => ({ session_id, cwd: depot, ...extra });

describe("readStarterEnv", () => {
  it("returns undefined without a valid role or project", () => {
    expect(readStarterEnv({})).toBeUndefined();
    expect(readStarterEnv({ ...env, DIGISMITH_ROLE: "boss" })).toBeUndefined();
    expect(readStarterEnv({ ...env, DIGISMITH_PROJECT: undefined })).toBeUndefined();
  });
});

describe("startHook", () => {
  it("writes an open card from env and event", () => {
    const r = startHook(ev(), env, { now: T0 });
    expect(r.wrote).toBe(true);
    const [{ card }] = listCards("DigiSmith", { env });
    expect(card).toMatchObject({
      role: "worker", id: "dgs-418", session: "s1", under: "dsm-conductor-01", domain: "DigiSmith",
      runs_on: "herdr w2:p3Z", status: "open", started: "2026-10-13T14:00+07:00", last_seen: "2026-10-13T14:00+07:00",
    });
  });
  it("never writes a secret env var into the card", () => {
    startHook(ev(), env, { now: T0 });
    const text = fs.readFileSync(listCards("DigiSmith", { env })[0].path, "utf8");
    expect(text).not.toContain("sk-");
  });
  it("writes no card without a role (fail safe) and says why", () => {
    delete env.DIGISMITH_ROLE;
    const r = startHook(ev(), env, { now: T0 });
    expect(r).toMatchObject({ wrote: false });
    expect(r.reason).toMatch(/DIGISMITH_ROLE/);
    expect(listCards("DigiSmith", { env })).toEqual([]);
  });
  it("writes no card when an env value holds a newline (field injection)", () => {
    env.DIGISMITH_MANDATE = "x\nstatus: closed";
    expect(startHook(ev(), env, { now: T0 }).wrote).toBe(false);
  });
  it("writes no card when the card would be invalid", () => {
    delete env.DIGISMITH_CREATED_BY;
    expect(startHook(ev(), env, { now: T0 }).wrote).toBe(false);
  });
  it("does not overwrite an open card of the same session (resume)", () => {
    startHook(ev(), env, { now: T0 });
    const r = startHook(ev("s1", { source: "resume" }), env, { now: new Date(T0.getTime() + 3600_000) });
    expect(r.wrote).toBe(false);
    expect(listCards("DigiSmith", { env })[0].card.started).toBe("2026-10-13T14:00+07:00");
  });
  it("uses a placeholder runs_on outside herdr", () => {
    delete env.HERDR_PANE_ID;
    startHook(ev(), env, { now: T0 });
    expect(listCards("DigiSmith", { env })[0].card.runs_on).toBe("workbox");
  });
  it("runs_on carries a named herdr session", () => {
    env.HERDR_PANE_ID = "w7:p1";
    env.HERDR_SESSION = "Castle";
    startHook(ev(), env, { now: T0 });
    expect(listCards("DigiSmith", { env })[0].card.runs_on).toBe("herdr Castle/w7:p1");
  });
  it("runs_on keeps the old format for the default herdr session", () => {
    env.HERDR_PANE_ID = "w2:p1";
    startHook(ev(), env, { now: T0 });
    expect(listCards("DigiSmith", { env })[0].card.runs_on).toBe("herdr w2:p1");
  });
});

describe("touchHook", () => {
  it("does nothing without a card", () => {
    expect(touchHook(ev(), env, { now: T0 }).touched).toBe(false);
  });
  it("is throttled under 60 s, then refreshes last_seen only", () => {
    startHook(ev(), env, { now: T0 });
    expect(touchHook(ev(), env, { now: new Date(T0.getTime() + 30_000) }).touched).toBe(false);
    expect(touchHook(ev(), env, { now: new Date(T0.getTime() + 90_000) }).touched).toBe(true);
    const { card } = findCardBySession("s1", "DigiSmith", env)!;
    expect(card.last_seen).toBe("2026-10-13T14:01+07:00");
    expect(card.started).toBe("2026-10-13T14:00+07:00");
  });
});

describe("endHook", () => {
  it("closes the card with ended and result, and archives it", () => {
    startHook(ev(), env, { now: T0 });
    const r = endHook(ev("s1", { reason: "prompt_input_exit" }), env, { now: new Date(T0.getTime() + 600_000) });
    expect(r.closed).toBe(true);
    expect(findCardBySession("s1", "DigiSmith", env)).toBeUndefined();
    const [{ card, path: p }] = listCards("DigiSmith", { env, scope: "archive" });
    expect(p).toContain("archive");
    expect(card).toMatchObject({ status: "closed", ended: "2026-10-13T14:10+07:00", result: "ended (prompt_input_exit)" });
  });
  it("appends the handoff at the END of the state note", () => {
    const note = path.join(depot, "note.md");
    fs.writeFileSync(note, "# note\n<!-- digismith:conductor-state v1 -->\nx\n<!-- /digismith:conductor-state -->\n");
    env.DIGISMITH_STATE = note;
    startHook(ev(), env, { now: T0 });
    endHook(ev("s1", { reason: "other" }), env, { now: new Date(T0.getTime() + 600_000) });
    const text = fs.readFileSync(note, "utf8");
    expect(text.startsWith("# note\n<!-- digismith:conductor-state v1 -->\nx\n<!-- /digismith:conductor-state -->\n")).toBe(true);
    expect(text).toContain("## Session end dgs-418 (s1) 2026-10-13T14:10+07:00\nResult: ended (other)\nHandoff:");
    expect(text.split("\n").length).toBeLessThan(20);
  });
  it("closes the card even when the note's folder is missing", () => {
    env.DIGISMITH_STATE = path.join(depot, "nope", "note.md");
    startHook(ev(), env, { now: T0 });
    const r = endHook(ev("s1", { reason: "other" }), env, { now: T0 });
    expect(r.closed).toBe(true);
    expect(r.note).toBe("skipped");
  });
  it("is a no-op the second time and for an unknown session", () => {
    startHook(ev(), env, { now: T0 });
    endHook(ev(), env, { now: T0 });
    expect(endHook(ev(), env, { now: T0 }).closed).toBe(false);
    expect(endHook(ev("zzz"), env, { now: T0 }).closed).toBe(false);
  });
});

describe("startHook identity branch (DGS-411)", () => {
  let repo: string;
  beforeEach(() => vi.mocked(readGuideIndexBlock).mockClear());
  const record = () => ({
    id: "digismith-maestro", name: "DigiSmith Maestro", owner: "jack", project: "DigiSmith", folder: repo,
    conductors: ["digismith-conductor"], role: "maestro", machine: "jack-desktop", state: path.join(repo, "note.md"), created: "2026-10-13T15:00+07:00",
  });
  const bare = () => ({ DIGISMITH_DEPOT_DIR: depot } as NodeJS.ProcessEnv);
  beforeEach(() => {
    repo = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "dgs411-repo-")));
    execFileSync("git", ["init", "-q", repo]);
    execFileSync("git", ["-C", repo, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "i"]);
  });
  afterEach(() => fs.rmSync(repo, { recursive: true, force: true }));

  it("writes the card from the record and returns the context line", () => {
    writeIdentity(record(), bare());
    const r = startHook({ session_id: "d1", cwd: repo }, bare(), { now: T0 });
    expect(r.wrote).toBe(true);
    expect(r.context).toContain("DigiSmith Maestro");
    expect(r.context).toContain("session d1");
    expect(r.context).toContain("conductor digismith-conductor");
    expect(r.context).toContain("No other open session");
    const c = findCardBySession("d1", "DigiSmith", bare())!.card;
    expect(c).toMatchObject({ role: "maestro", id: "digismith-maestro", domain: "DigiSmith", status: "open" });
  });
  it("a cwd inside a worktree maps to the main checkout's record", () => {
    writeIdentity(record(), bare());
    const wt = path.join(repo, ".worktrees", "w");
    execFileSync("git", ["-C", repo, "worktree", "add", "-q", "-b", "w", wt]);
    expect(startHook({ session_id: "d2", cwd: wt }, bare(), { now: T0 }).wrote).toBe(true);
  });
  it("a second session shows the first in the context line; a resume reprints without a second card", () => {
    writeIdentity(record(), bare());
    startHook({ session_id: "d1", cwd: repo }, bare(), { now: T0 });
    const second = startHook({ session_id: "d2", cwd: repo }, bare(), { now: T0 });
    expect(second.context).toContain("Other open sessions of this identity: d1");
    const again = startHook({ session_id: "d2", cwd: repo }, bare(), { now: T0 });
    expect(again.wrote).toBe(false);
    expect(again.context).toContain("session d2");
    expect(listCards("DigiSmith", { scope: "open", env: bare() })).toHaveLength(2);
  });
  it("two records naming the folder: no card, a note", () => {
    writeIdentity(record(), bare());
    writeIdentity({ ...record(), id: "second-maestro", name: "Second" }, bare());
    const r = startHook({ session_id: "d1", cwd: repo }, bare(), { now: T0 });
    expect(r.wrote).toBe(false);
    expect(r.context).toBeUndefined();
    expect(r.reason).toContain("digismith-maestro, second-maestro");
    expect(listCards("DigiSmith", { env: bare() })).toHaveLength(0);
  });
  it("inside herdr, or with DIGISMITH_ROLE set, a session never takes the folder's identity", () => {
    writeIdentity(record(), bare());
    expect(startHook({ session_id: "d1", cwd: repo }, { ...bare(), HERDR_PANE_ID: "w2:p1" }).identity).toBeUndefined();
    expect(startHook({ session_id: "d1", cwd: repo }, { ...bare(), DIGISMITH_ROLE: "bogus" }).wrote).toBe(false);
  });
  it("an env session gets its superior's card, not the folder's identity", () => {
    writeIdentity(record(), bare());
    const r = startHook(ev("w1", { cwd: repo }), env, { now: T0 });
    expect(r.wrote).toBe(true);
    expect(r.identity).toBeUndefined();
    expect(r.context).not.toContain("DigiSmith Maestro");
    expect(findCardBySession("w1", "DigiSmith", env)!.card.role).toBe("worker");
  });
  it("no record, an unrelated folder, a broken record: no card, no throw", () => {
    expect(startHook({ session_id: "d1", cwd: repo }, bare()).wrote).toBe(false);
    fs.mkdirSync(path.join(depot, "identities"), { recursive: true });
    fs.writeFileSync(path.join(depot, "identities", "bad.yml"), "garbage\n");
    expect(startHook({ session_id: "d1", cwd: repo }, bare()).wrote).toBe(false);
    expect(startHook({ session_id: "d1", cwd: "/nonexistent/dir" }, bare()).wrote).toBe(false);
    expect(startHook({ session_id: "d1" }, bare()).wrote).toBe(false);
  });
  describe("a floor agent's card is defined by its superior", () => {
    it("prints purpose, scope, order and superior, again after a resume, and stores them", () => {
      const e = { ...env, DIGISMITH_PURPOSE: "Fix the login bug.", DIGISMITH_SCOPE: "Login only. Not: the design." };
      for (const source of ["startup", "resume"]) {
        const c = startHook(ev("w1", { source }), e, { now: T0 }).context!;
        for (const t of ["role worker", "under dsm-conductor-01", "Order: orders/x.md", "Purpose: Fix the login bug.", "Scope: Login only.", "Never change your own card"]) expect(c).toContain(t);
        expect(c).not.toContain("ask dsm-conductor-01 before");
        expect(c).not.toContain("initiation");
      }
      expect(findCardBySession("w1", "DigiSmith", env)!.card).toMatchObject({ purpose: "Fix the login bug.", scope: "Login only. Not: the design." });
    });
    it("without purpose or scope it must take them from its order or ask its superior; the card is still written", () => {
      const r = startHook(ev("w1"), { ...env, DIGISMITH_PURPOSE: "P" }, { now: T0 });
      expect(r.wrote).toBe(true);
      expect(r.context).toContain("ask dsm-conductor-01 before you start work");
    });
    it("without a card, or with an invalid one, it is told to ask, never to do the initiation itself", () => {
      const none = startHook(ev("w1"), { ...bare(), HERDR_PANE_ID: "w2:p1" }, { now: T0 }).context!;
      expect(none).toContain("without an Identity Card");
      expect(none).not.toContain("identity-cli");
      const bad = startHook(ev("w2"), { ...env, DIGISMITH_MANDATE: undefined }, { now: T0 });
      expect(bad).toMatchObject({ wrote: false, context: expect.stringContaining("mandate: required for role worker") });
      const twoLines = startHook(ev("w3"), { ...env, DIGISMITH_PURPOSE: "P", DIGISMITH_SCOPE: "Login\nonly" }, { now: T0 });
      expect(twoLines).toMatchObject({ wrote: false, context: expect.stringContaining("Scope: Login only") });
    });
    it("an agent whose role skill is its brief (the Director) has something to work from", () => {
      expect(startHook(ev("w1"), { ...bare(), HERDR_PANE_ID: "w2:p1" }, { now: T0 }).context).toContain("your role skill (for example the Director's)");
    });
    it("a refiner gets a card", () => {
      const r = startHook(ev("w1"), { ...env, DIGISMITH_ROLE: "refiner" }, { now: T0 });
      expect(r).toMatchObject({ wrote: true, context: expect.stringContaining("role refiner") });
    });
    it("a claude started inside a floor agent gets no card and no text", async () => {
      const kid = spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], { env: { ...process.env, CLAUDE_CODE_CHILD_SESSION: "1" } });
      try {
        await new Promise((r) => kid.once("spawn", r));
        const r = startHook(ev("w5"), { ...env, CLAUDE_PID: String(kid.pid) }, { now: T0 });
        expect(r.wrote).toBe(false);
        expect(r.context).toBeUndefined();
      } finally {
        kid.kill();
      }
    });
  });
  describe("one card per Desktop session", () => {
    const desk = (id: string) => ({ ...bare(), CLAUDE_CODE_ENTRYPOINT: "claude-desktop", CLAUDE_CODE_HOST_SESSION_ID: id });
    const own = (id: string, session: string) => ({ ...record(), id, name: id, session, purpose: `purpose of ${id}`, scope: `scope of ${id}`, gate_rules: ["ask Jack"] });
    it("sessions in one folder each get their own card, with purpose and scope, from any cwd", () => {
      writeIdentity(own("finance", "local_f"), bare());
      writeIdentity(own("auth", "local_a"), bare());
      const f = startHook({ session_id: "c1", cwd: repo }, desk("local_f"), { now: T0 });
      const a = startHook({ session_id: "c2", cwd: os.tmpdir() }, desk("local_a"), { now: T0 });
      for (const t of ["You are finance", "Purpose: purpose of finance", "Scope: scope of finance", "- ask Jack", "this session alone"]) expect(f.context).toContain(t);
      expect(a.context).toContain("You are auth");
      expect(a.context).not.toContain("finance");
      expect(startHook({ session_id: "c3", cwd: repo }, desk("local_f"), { now: T0 }).context).toContain("You are finance"); // after a /clear
    });
    it("its own card wins over the folder card; a session without one is told so", () => {
      writeIdentity(record(), bare());
      writeIdentity(own("finance", "local_f"), bare());
      expect(startHook({ session_id: "c1", cwd: repo }, desk("local_f"), { now: T0 }).identity?.id).toBe("finance");
      const other = startHook({ session_id: "c2", cwd: repo }, desk("local_x"), { now: T0 });
      expect(other.identity?.id).toBe("digismith-maestro");
      expect(other.context).toContain("no Identity Card of its own");
      expect(startHook({ session_id: "c4", cwd: repo }, bare(), { now: T0 }).context).not.toContain("of its own");
    });
    it("no card at all: says so, gives the command, and names an unreadable record", () => {
      fs.mkdirSync(path.join(depot, "identities"), { recursive: true });
      fs.writeFileSync(path.join(depot, "identities", "bad.yml"), `folder: ${repo}\n`);
      const r = startHook({ session_id: "c1", cwd: repo }, desk("local_x"), { now: T0 });
      expect(r.wrote).toBe(false);
      expect(r.context).toContain("has no Identity Card");
      expect(r.context).toContain("bad.yml");
      expect(r.context).toContain("--session local_x");
      for (const t of ["Do the initiation", `--folder '${repo}'`, "you may read and answer", "scheduled run"]) expect(r.context).toContain(t);
    });
    it("Jack, the parent or an ancestor can approve the card; no other session can", () => {
      const c = startHook({ session_id: "c1", cwd: repo }, desk("local_x"), { now: T0 }).context!;
      for (const t of [
        "Jack, your parent (the session that started you) or an ancestor (a session above your parent)",
        "No other session can approve it",
        "check the sender by its session id",
        "inside the approver's own scope",
        "--reports-to <card id of your parent>",
      ]) expect(c).toContain(t);
      expect(c).not.toContain("Only Jack can approve");
    });
    it("a card made while the session runs replaces the folder card at the next event, once", () => {
      writeIdentity(record(), bare());
      startHook({ session_id: "c1", cwd: repo }, desk("local_f"), { now: T0 });
      writeIdentity(own("finance", "local_f"), bare());
      const next = startHook({ session_id: "c1", cwd: repo }, desk("local_f"), { now: T0 });
      expect(next).toMatchObject({ wrote: true, identity: { id: "finance" } });
      expect(listCards("DigiSmith", { scope: "open", env: bare() }).map((c) => c.card.id)).toEqual(["finance"]);
      expect(startHook({ session_id: "c1", cwd: repo }, desk("local_f"), { now: T0 }).wrote).toBe(false);
    });
    it("its own card is unreadable: says so, keeps the open card, never becomes the folder's Maestro", () => {
      writeIdentity(record(), bare());
      const file = writeIdentity(own("finance", "local_f"), bare());
      startHook({ session_id: "c1", cwd: repo }, desk("local_f"), { now: T0 });
      fs.appendFileSync(file, "typo_field: x\n");
      const r = startHook({ session_id: "c1", cwd: repo }, desk("local_f"), { now: T0 });
      expect(r).toMatchObject({ wrote: false, context: expect.stringContaining("finance.yml: typo_field") });
      expect(r.identity).toBeUndefined();
      expect(listCards("DigiSmith", { scope: "open", env: bare() }).map((c) => c.card.id)).toEqual(["finance"]);
    });
    it("the folder card never replaces another open card of the session", () => {
      const t = "2026-10-13T15:00+07:00";
      writeCard({ name: "By hand", role: "maestro", id: "by-hand", session: "c1", domain: "DigiSmith", state: "/x/note.md", runs_on: "desktop", machine: "m", created_by: "jack", started: t, last_seen: t, status: "open" } as never, bare());
      const before = listCards("DigiSmith", { scope: "open", env: bare() }).map((c) => c.card.id);
      expect(before).toHaveLength(1);
      writeIdentity(record(), bare());
      expect(startHook({ session_id: "c1", cwd: repo }, desk("local_x"), { now: T0 }).wrote).toBe(false);
      expect(listCards("DigiSmith", { scope: "open", env: bare() }).map((c) => c.card.id)).toEqual(before);
    });
    it("two folder cards: a Desktop session is told it has no usable card", () => {
      writeIdentity(record(), bare());
      writeIdentity({ ...record(), id: "second-maestro" }, bare());
      expect(startHook({ session_id: "c1", cwd: repo }, desk("local_x"), { now: T0 }).context).toContain("digismith-maestro, second-maestro");
    });
    it("a claude started inside the session does not take its card", async () => {
      writeIdentity(own("finance", "local_f"), bare());
      const kid = spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], { env: { ...process.env, CLAUDE_CODE_CHILD_SESSION: "1" } });
      try {
        await new Promise((r) => kid.once("spawn", r));
        expect(startHook({ session_id: "c9", cwd: repo }, { ...desk("local_f"), CLAUDE_PID: String(kid.pid) }, { now: T0 })).toMatchObject({ wrote: false, reason: expect.stringContaining("inside another session") });
      } finally {
        kid.kill();
      }
    });
  });
  it("the hook CLI main prints the context and never throws", () => {
    writeIdentity(record(), bare());
    const out = main("start", JSON.stringify({ session_id: "d9", cwd: repo }), bare());
    expect(out).toContain("[digismith identity]");
    expect(main("start", JSON.stringify({ session_id: "d9", cwd: repo }), { DIGISMITH_DEPOT_DIR: "/dev/null/x" } as NodeJS.ProcessEnv)).toBe("");
  });
  describe("guide index in the Maestro context (DGS-785)", () => {
    const HEADER = "User manual (DigiSmith): before acting on a request that matches a line, read the page with dg guide <slug>.";
    const writeCache = () => {
      fs.mkdirSync(path.join(depot, "guides"), { recursive: true });
      fs.writeFileSync(
        path.join(depot, "guides", "index.json"),
        JSON.stringify({ version: 1, fetched_at: new Date().toISOString(), guides: [{ slug: "merge-a-ticket", kind: "guide", when: "when merging a ticket" }] }),
      );
    };
    it("the context is the three identity lines, then the real guide block, exactly", () => {
      writeIdentity(record(), bare());
      writeCache();
      const cache = fs.readFileSync(path.join(depot, "guides", "index.json"), "utf8");
      // the hook reads Date.now() itself: pin the clock so both sides see one `now`
      const NOW = Date.now();
      vi.useFakeTimers();
      vi.setSystemTime(NOW);
      let ctx: string;
      try {
        ctx = startHook({ session_id: "g1", cwd: repo }, bare(), { now: T0 }).context!;
      } finally {
        vi.useRealTimers();
      }
      const lines = ctx.split("\n");
      expect(lines.slice(0, 3).join("\n")).toMatch(/^\[digismith identity\] .*\nNo other open session of this identity\.\nAny session of this identity/);
      expect(lines[3]).toBe(HEADER);
      expect(lines.slice(3).join("\n")).toBe(buildGuideIndex(cache, NOW));
      expect(lines[lines.length - 1]).toBe("- merge-a-ticket: when merging a ticket");
    });
    it("a known block is appended after the identity lines, nothing after it", () => {
      writeIdentity(record(), bare());
      const without = (() => {
        vi.mocked(readGuideIndexBlock).mockImplementationOnce(() => undefined);
        return startHook({ session_id: "s0", cwd: repo }, bare(), { now: T0 }).context!;
      })();
      vi.mocked(readGuideIndexBlock).mockImplementationOnce(() => "SENTINEL-BLOCK\nline two");
      const ctx = startHook({ session_id: "s0", cwd: repo }, bare(), { now: T0 }).context!;
      expect(ctx).toBe(`${without}\nSENTINEL-BLOCK\nline two`);
    });
    it("a worker env and a conductor env get no guide block", () => {
      writeIdentity(record(), bare());
      writeCache();
      const w = startHook(ev("w9", { cwd: repo }), env, { now: T0 });
      expect(w.context).not.toContain("Guide index");
      const c = startHook(ev("c9", { cwd: repo }), { ...env, DIGISMITH_ROLE: "conductor", DIGISMITH_ID: "c-1" }, { now: T0 });
      expect(c.context).not.toContain("Guide index");
      expect(vi.mocked(readGuideIndexBlock)).not.toHaveBeenCalled();
    });
    it("when the guide block throws, the identity context is returned unchanged", () => {
      writeIdentity(record(), bare());
      startHook({ session_id: "t0", cwd: repo }, bare(), { now: T0 });
      vi.mocked(readGuideIndexBlock).mockImplementationOnce(() => { throw new Error("boom"); });
      const r = startHook({ session_id: "t0", cwd: repo }, bare(), { now: T0 });
      expect(r.context!.split("\n")).toHaveLength(3);
      expect(r.context!.startsWith("[digismith identity] You are DigiSmith Maestro")).toBe(true);
      expect(r.context).not.toContain(HEADER);
    });
    it("when the block is undefined, the context is the identity text only", () => {
      writeIdentity(record(), bare());
      vi.mocked(readGuideIndexBlock).mockImplementationOnce(() => undefined);
      const r = startHook({ session_id: "u0", cwd: repo }, bare(), { now: T0 });
      expect(r.context!.split("\n")).toHaveLength(3);
    });
  });
});
