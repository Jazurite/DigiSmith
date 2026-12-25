import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { spawn } from "node:child_process";
import { run as cli } from "./identity-cli.ts";
import { brokenIdentities, cardFromIdentity, findByFolder, findBySession, hostSession, isNestedSession, formatIdentity, identitiesDir, listIdentities, parseIdentity, readIdentity, validateIdentity, writeIdentity } from "./identity.ts";

let depot: string;
let env: NodeJS.ProcessEnv;
const base = {
  id: "digismith-maestro", name: "DigiSmith Maestro", owner: "jack", project: "DigiSmith",
  folder: "/work/DigiSmith", conductors: ["digismith-conductor"], role: "maestro",
  machine: "jack-desktop", state: "/work/DigiSmith/.digismith/sessions/DigiSmith/note.md", created: "2026-10-13T15:00+07:00",
};
beforeEach(() => {
  depot = fs.mkdtempSync(path.join(os.tmpdir(), "dgs411-"));
  env = { DIGISMITH_DEPOT_DIR: depot };
});
afterEach(() => fs.rmSync(depot, { recursive: true, force: true }));

describe("validateIdentity", () => {
  it("accepts a full record", () => expect(validateIdentity(base).ok).toBe(true));
  it("requires the always-fields", () => {
    const { id: _id, ...rest } = base;
    const r = validateIdentity(rest);
    expect(r.ok).toBe(false);
  });
  it("refuses unknown fields, secrets, line breaks, relative folder, bad role, empty conductors", () => {
    for (const bad of [
      { ...base, extra: "x" },
      { ...base, owner: "sk-abcdefghijklmnop1234567890abcd" },
      { ...base, name: "a\nb" },
      { ...base, folder: "relative/dir" },
      { ...base, role: "worker" },
      { ...base, state: "note.md" },
      { ...base, conductors: [] },
      { ...base, id: "Bad Id" },
      { ...base, conductors: ["Bad Id"] },
    ]) expect(validateIdentity(bad).ok).toBe(false);
  });
});

describe("format and parse", () => {
  it("round-trips", () => {
    const v = validateIdentity(base);
    if (!v.ok) throw new Error("x");
    expect(parseIdentity(formatIdentity(v.identity))).toEqual(v.identity);
  });
  it("round-trips several conductors", () => {
    const v = validateIdentity({ ...base, conductors: ["a-one", "b-two"] });
    if (!v.ok) throw new Error("x");
    expect(parseIdentity(formatIdentity(v.identity)).conductors).toEqual(["a-one", "b-two"]);
  });
  it("parse throws on an invalid file", () => expect(() => parseIdentity("id: x\n")).toThrow());
});

describe("depot store", () => {
  it("writes to identities/<id>.yml, reads, lists", () => {
    const file = writeIdentity(base, env);
    expect(file).toBe(path.join(identitiesDir(env), "digismith-maestro.yml"));
    expect(readIdentity("digismith-maestro", env)?.name).toBe("DigiSmith Maestro");
    expect(listIdentities(env).map((i) => i.id)).toEqual(["digismith-maestro"]);
  });
  it("read of a missing or unsafe id is undefined", () => {
    expect(readIdentity("nope", env)).toBeUndefined();
    expect(readIdentity("../x", env)).toBeUndefined();
  });
  it("refuses to write an invalid record", () => expect(() => writeIdentity({ ...base, folder: "x" }, env)).toThrow());
  it("a bad file does not break the list", () => {
    writeIdentity(base, env);
    fs.writeFileSync(path.join(identitiesDir(env), "broken.yml"), "garbage\n");
    expect(listIdentities(env)).toHaveLength(1);
  });
});

describe("findByFolder", () => {
  it("matches exactly one record by folder", () => {
    writeIdentity(base, env);
    expect(findByFolder("/work/DigiSmith", env).found).toEqual(base);
  });
  it("no match", () => expect(findByFolder("/other", env)).toEqual({ found: undefined }));
  it("two matches is ambiguous", () => {
    writeIdentity(base, env);
    writeIdentity({ ...base, id: "second-maestro", name: "Second" }, env);
    const r = findByFolder("/work/DigiSmith", env);
    expect(r.found).toBeUndefined();
    expect(r.ambiguous).toEqual(["digismith-maestro", "second-maestro"]);
  });
});

const own = {
  ...base, id: "finance-maestro", name: "Finance Maestro", project: "Shop", folder: "/work/Shop",
  purpose: "Build the finance feature.", scope: "Finance only. Not: other features, DigiSmith.", reports_to: "jack", session: "local_f1",
};

describe("a session's own card", () => {
  it("round-trips every new field, gate rules with quotes and colons included", () => {
    const v = validateIdentity({ ...own, gate_rules: ['approved: say "yes" # not a comment', "never: guess"] });
    if (!v.ok) throw new Error(v.errors.join());
    expect(parseIdentity(formatIdentity(v.identity))).toEqual(v.identity);
  });
  it("must have a purpose and a scope; the old folder cards need neither", () => {
    for (const f of ["purpose", "scope"]) expect(validateIdentity({ ...own, [f]: undefined })).toEqual({ ok: false, errors: [`${f}: required on a session card`] });
    expect(validateIdentity(base).ok).toBe(true);
  });
  it("may command no conductor; a folder card may not", () => {
    const v = validateIdentity({ ...own, conductors: [] });
    if (!v.ok) throw new Error(v.errors.join());
    expect(parseIdentity(formatIdentity(v.identity)).conductors).toEqual([]);
    expect(validateIdentity({ ...base, conductors: [] }).ok).toBe(false);
  });
  it("refuses a session that is not a Desktop session id, and a second card for one session", () => {
    expect(validateIdentity({ ...own, session: "31a41e8a" }).ok).toBe(false);
    writeIdentity(own, env);
    expect(() => writeIdentity({ ...own, id: "other-maestro" }, env)).toThrow("already has a card: finance-maestro");
  });
  it("reads a hand-written card with a gate_rules list, comments and an empty list", () => {
    const text = formatIdentity(base as never);
    expect(parseIdentity(`${text}# note\ngate_rules:\n  - "a: \\"b\\""\n  - plain rule\n`).gate_rules).toEqual(['a: "b"', "plain rule"]);
    expect(parseIdentity(`${text}gate_rules: []\n`).gate_rules).toBeUndefined();
    expect(() => parseIdentity(`${text}  - stray item\n`)).toThrow();
  });
  it("is found by its session and never stands for the folder", () => {
    writeIdentity(own, env);
    writeIdentity({ ...own, id: "auth-maestro", session: "local_a2" }, env);
    expect(findBySession("local_f1", env).found?.id).toBe("finance-maestro");
    expect(findBySession("local_none", env)).toEqual({ found: undefined });
    expect(findByFolder("/work/Shop", env)).toEqual({ found: undefined });
    writeIdentity({ ...base, id: "shop-maestro", folder: "/work/Shop" }, env);
    expect(findByFolder("/work/Shop", env).found?.id).toBe("shop-maestro");
  });
  it("brokenIdentities names an unreadable card of this folder, not of another", () => {
    writeIdentity(own, env);
    fs.writeFileSync(path.join(identitiesDir(env), "bad.yml"), "folder: /work/X\n");
    expect(brokenIdentities(["/work/X"], env).map((b) => b.file)).toEqual(["bad.yml"]);
    expect(brokenIdentities(["/work/Shop", "local_f1"], env)).toEqual([]);
  });
});

describe("which session is this", () => {
  it("hostSession only trusts the Desktop app", () => {
    const e = { CLAUDE_CODE_HOST_SESSION_ID: "local_a1", CLAUDE_CODE_ENTRYPOINT: "claude-desktop" };
    expect(hostSession(e)).toBe("local_a1");
    expect(hostSession({ ...e, CLAUDE_CODE_ENTRYPOINT: "sdk-cli" })).toBeUndefined();
    expect(hostSession({ CLAUDE_CODE_ENTRYPOINT: "claude-desktop" })).toBeUndefined();
  });
  it("isNestedSession reads the claude process's own start environment", async () => {
    const { CLAUDE_CODE_CHILD_SESSION: _c, ...clean } = process.env;
    const kids = [spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], { env: { ...clean, CLAUDE_CODE_CHILD_SESSION: "1" } }), spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], { env: clean })];
    try {
      await Promise.all(kids.map((k) => new Promise((r) => k.once("spawn", r))));
      expect(kids.map((k) => isNestedSession({ CLAUDE_PID: String(k.pid) }))).toEqual([true, false]);
      expect(isNestedSession({})).toBe(false);
    } finally {
      for (const k of kids) k.kill();
    }
  });
});

describe("identity-cli", () => {
  const args = ["write", "--id", "finance-maestro", "--name", "Finance", "--owner", "jack", "--project", "Shop", "--folder", "/work/Shop", "--conductors", ""];
  it("refuses a new card without purpose and scope, writes one with them, resolves it by session", () => {
    const out: string[] = [];
    const say = (s: string) => out.push(s);
    expect(cli(args, env, say)).toBe(1);
    expect(cli([...args, "--purpose", "P", "--scope", "S", "--session", "local_a1"], env, say)).toBe(0);
    expect(readIdentity("finance-maestro", env)).toMatchObject({ session: "local_a1", conductors: [], state: path.join(depot, "sessions/Shop/maestros/finance-maestro/note.md") });
    // two apostrophes in single quotes split the value: refuse it, never save half a sentence
    expect(cli([...args, "--id", "b", "--purpose", "Keep Jacks", "and", "Janes cards", "--scope", "S", "--session", "local_b1"], env, say)).toBe(1);
    expect(cli(["resolve", "--session", "local_a1"], env, say)).toBe(0);
    expect(out.at(-1)).toBe("finance-maestro");
  });
});

describe("cardFromIdentity", () => {
  it("builds a valid maestro card input", () => {
    const v = validateIdentity(base);
    if (!v.ok) throw new Error("x");
    const c = cardFromIdentity(v.identity, "sess1", new Date("2026-10-13T08:00:00Z"), {});
    expect(c).toMatchObject({ name: "DigiSmith Maestro", role: "maestro", id: "digismith-maestro", session: "sess1", domain: "DigiSmith", runs_on: "desktop", machine: "jack-desktop", created_by: "jack", status: "open", started: "2026-10-13T15:00+07:00" });
    expect(c).not.toHaveProperty("under");
  });
  it("runs_on is ssh over SSH", () => {
    const v = validateIdentity(base);
    if (!v.ok) throw new Error("x");
    expect(cardFromIdentity(v.identity, "s", new Date(), { SSH_CONNECTION: "1 2 3 4" }).runs_on).toBe("ssh");
  });
  it("runs_on is desktop in Claude Desktop, even when SSH_CONNECTION is inherited (DGS-438)", () => {
    const v = validateIdentity(base);
    if (!v.ok) throw new Error("x");
    expect(cardFromIdentity(v.identity, "s", new Date(), { CLAUDE_CODE_ENTRYPOINT: "claude-desktop", SSH_CONNECTION: "1 2 3 4" }).runs_on).toBe("desktop");
    expect(cardFromIdentity(v.identity, "s", new Date(), { CLAUDE_CODE_ENTRYPOINT: "cli", SSH_CONNECTION: "1 2 3 4" }).runs_on).toBe("ssh");
  });
});
