import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseConfig } from "../../../../scripts/config-parse.ts";
import { attentionFile, readOpen } from "./attention.ts";
import { realGit } from "./gitx.ts";
import { readGuardrails } from "./guardrails.ts";
import { runMergeGate } from "./merge-gate.ts";
import { DEFAULT_PROTECTED } from "./protected-paths.ts";

let root: string;
let repo: string;
let dir: string;

const git = (...args: string[]): string => execFileSync("git", args, { cwd: repo, encoding: "utf8" });
const put = (rel: string, text: string): void => {
  mkdirSync(dirname(join(repo, rel)), { recursive: true });
  writeFileSync(join(repo, rel), text);
};
const commit = (rel: string, text = "x\n"): void => {
  put(rel, text);
  git("add", "-A");
  git("commit", "-q", "-m", `edit ${rel}`);
};
// DGS-699: a branch that touches an authority path is refused as authority-path unless Jack's approval record covers it; these cases test the protected-path refusal that follows.
const approveFor = (paths: string[], ticket = "DGS-9"): void => {
  mkdirSync(join(dir, "director", "authority-approvals"), { recursive: true });
  writeFileSync(join(dir, "director", "authority-approvals", `${ticket}.json`), JSON.stringify({ ticket, paths, line: "x", at: "t" }));
};
const gate = (ticket = "DGS-9") => runMergeGate({ git: realGit, repo, dir, now: () => new Date("2026-10-22T01:00:00.000Z") }, ticket);

function setup(config: string | null): void {
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "T");
  put("README.md", "hi\n");
  if (config !== null) put(".digismith/config.yml", config);
  git("add", "-A");
  git("commit", "-q", "-m", "init");
}
const branch = (name = "DGS-9__x"): void => { git("checkout", "-q", "-b", name); };

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "merge-gate-"));
  repo = join(root, "repo");
  dir = join(root, "attention");
  mkdirSync(repo);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("runMergeGate: Sign-off", () => {
  const lock = (o: object, ticket = "DGS-9") => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, "lock.json"), JSON.stringify({ ticket, claimedAt: "2026-10-22T00:00:00.000Z", ...o })); };
  beforeEach(() => { setup("profile: x\n"); branch(); commit("src/a.ts"); });
  it.each([{ signOff: "Jack" }, {}, { signOff: "auto" }])("refuses while the factory holds %j, and opens no attention item", (o) => {
    lock(o);
    expect(gate()).toMatchObject({ go: false, code: "sign-off" });
    expect(existsSync(attentionFile(dir))).toBe(false);
  });
  it("Auto is go; so is a ticket the factory no longer holds (after Jack's yes)", () => {
    lock({ signOff: "Auto" });
    expect(gate()).toEqual({ go: true });
    lock({ signOff: "Jack" }, "DGS-8");
    expect(gate()).toEqual({ go: true });
    rmSync(join(dir, "lock.json"));
    expect(gate()).toEqual({ go: true });
  });
});

describe("runMergeGate", () => {
  it("(a) a normal commit is go and writes nothing", () => {
    setup("profile: x\n");
    branch();
    commit("src/a.ts");
    expect(gate()).toEqual({ go: true });
    expect(existsSync(attentionFile(dir))).toBe(false);
  });

  it("(b) 0 commits ahead is no-commits", () => {
    setup("profile: x\n");
    branch();
    const r = gate();
    expect(r).toMatchObject({ go: false, code: "no-commits" });
    expect(readOpen(dir)).toHaveLength(1);
  });

  it("(c) a protected path is refused once, and a second call adds no item", () => {
    setup("profile: x\n");
    branch();
    commit("hooks/hooks.json");
    const r = gate();
    expect(r).toMatchObject({ go: false, code: "protected-path" });
    expect((r as { reason: string }).reason).toContain("hooks/hooks.json");
    gate();
    const open = readOpen(dir);
    expect(open).toHaveLength(1);
    expect(open[0]).toMatchObject({ run: "DGS-9", kind: "refused", causeClass: "durable", retryEligible: false });
    expect(open[0].cause).toContain("merge-refused:");
  });

  it("(d) the policy comes from main, not the branch", () => {
    setup("profile: x\n");
    branch();
    put(".digismith/config.yml", "profile: x\nnightwatch:\n  protected_paths:\n    - nothing/\n");
    commit("hooks/a");
    approveFor([".digismith/config.yml"]);
    expect(gate()).toMatchObject({ go: false, code: "protected-path" });
  });

  it("(e) a config list on main replaces the defaults", () => {
    setup("profile: x\nnightwatch:\n  protected_paths:\n    - docs/\n");
    branch();
    commit("docs/a.md");
    expect(gate()).toMatchObject({ go: false, code: "protected-path" });
    git("checkout", "-q", "main");
    branch("DGS-8__y");
    commit("hooks/a");
    expect(gate("DGS-8")).toEqual({ go: true });
  });

  it("(f) a broken budgets line on main is a config refusal", () => {
    setup("profile: x\nnightwatch:\n  budgets:\n    building: abc\n");
    branch();
    commit("src/a.ts");
    expect(gate()).toMatchObject({ go: false, code: "config" });
    expect(readOpen(dir)).toHaveLength(1);
  });

  it("(g) no config on main is a config refusal", () => {
    setup(null);
    branch();
    commit("src/a.ts");
    expect(gate()).toMatchObject({ go: false, code: "config" });
  });

  it("(h) no branch, and two branches, are no-branch", () => {
    setup("profile: x\n");
    expect(gate()).toMatchObject({ go: false, code: "no-branch" });
    branch("DGS-9__a");
    commit("src/a.ts");
    git("checkout", "-q", "main");
    branch("DGS-9__b");
    commit("src/b.ts");
    expect(gate()).toMatchObject({ go: false, code: "no-branch" });
  });


  it("F1 a protected file renamed to an unprotected path is refused with the old path listed", () => {
    setup("profile: x\n");
    commit("hooks/hooks.json", "{\"a\":1,\"b\":2,\"c\":3}\n");
    branch();
    mkdirSync(join(repo, "src"), { recursive: true });
    git("mv", "hooks/hooks.json", "src/hooks.json");
    git("commit", "-q", "-m", "mv");
    const r = gate();
    expect(r).toMatchObject({ go: false, code: "protected-path" });
    expect((r as { reason: string }).reason).toContain("hooks/hooks.json");
  });

  it("F1 a pure delete of a protected file is refused", () => {
    setup("profile: x\n");
    commit("hooks/a", "x\n");
    branch();
    git("rm", "-q", "hooks/a");
    git("commit", "-q", "-m", "rm");
    expect(gate()).toMatchObject({ go: false, code: "protected-path" });
  });

  it("F1 a rename between unprotected paths, with spaces in the names, is go", () => {
    setup("profile: x\n");
    commit("src/my file.ts", "one\ntwo\nthree\n");
    branch();
    git("mv", "src/my file.ts", "src/caf\u00e9 new.ts");
    git("commit", "-q", "-m", "mv");
    expect(gate()).toEqual({ go: true });
  });

  it("F1 a protected path with a space is refused", () => {
    setup("profile: x\n");
    branch();
    commit("hooks/a b.json");
    expect((gate() as { reason: string }).reason).toContain("hooks/a b.json");
  });

  it.each(["DGS-*", "DGS 9", "", "../x"])("F2 bad key %j is refused and writes nothing", (k) => {
    setup("profile: x\n");
    branch();
    commit("src/a.ts");
    expect(gate(k)).toMatchObject({ go: false, code: "bad-key" });
    expect(existsSync(attentionFile(dir))).toBe(false);
  });

  it.each([
    "packages/cli/src/autonomous/x.ts",
    "scripts/nexus-api/src/scheduler/x.ts",
    ".digismith/mandate.yml",
    ".digismith/profiles/p.yml",
  ])("(i) default path %s is refused", (p) => {
    setup("profile: x\n");
    branch();
    commit(p);
    approveFor([p]);
    expect(gate()).toMatchObject({ go: false, code: "protected-path" });
  });
});

describe("the repo's own config", () => {
  const text = readFileSync(join(__dirname, "../../../../.digismith/config.yml"), "utf8");
  it("has no guardrail problems and lists the defaults", () => {
    const g = readGuardrails(text);
    expect(g.problems).toEqual([]);
    expect(g.protectedPaths).toEqual([...DEFAULT_PROTECTED]);
  });
  it("still parses with parseConfig", () => {
    expect(() => parseConfig(text)).not.toThrow();
  });
});

describe("runMergeGate: the authority backstop (DGS-699)", () => {
  const D = "packages/cli/src/autonomous/director/";
  const approve = (ticket: string, paths: string[]): void => {
    mkdirSync(join(dir, "director", "authority-approvals"), { recursive: true });
    writeFileSync(join(dir, "director", "authority-approvals", `${ticket}.json`), JSON.stringify({ ticket, paths, line: "x", at: "t" }));
  };

  it("a branch diff touching an authority path with no approval record is refused with code authority-path", () => {
    setup("profile: x\n");
    branch();
    commit(`${D}refine.ts`);
    const r = gate();
    expect(r).toMatchObject({ go: false, code: "authority-path" });
    expect((r as { reason: string }).reason).toContain("authority path: needs Jack's written yes");
    expect((r as { reason: string }).reason).toContain(`${D}refine.ts`);
    expect(readOpen(dir)[0].cause).toContain("merge-refused: authority path");
  });
  it("with an approval record listing that path the gate falls through to the existing protected-path refusal (still not go)", () => {
    setup("profile: x\n");
    branch();
    commit(`${D}refine.ts`);
    approve("DGS-9", [`${D}refine.ts`]);
    expect(gate()).toMatchObject({ go: false, code: "protected-path" });
  });
  it("an approval record that lists other paths does not cover it", () => {
    setup("profile: x\n");
    branch();
    commit(`${D}refine.ts`);
    approve("DGS-9", ["packages/cli/src/autonomous/guardrails.ts"]);
    expect(gate()).toMatchObject({ go: false, code: "authority-path" });
  });
  it("an approval record for director/authority.ts does not cover a diff file director/refine.ts; the folder does", () => {
    setup("profile: x\n");
    branch();
    commit(`${D}refine.ts`);
    approve("DGS-9", ["director/authority.ts"]);
    expect(gate()).toMatchObject({ code: "authority-path" });
    approve("DGS-9", [D]);
    expect(gate()).toMatchObject({ code: "protected-path" });
  });
  it("a diff touching no authority path behaves exactly as before", () => {
    setup("profile: x\n");
    branch();
    commit("packages/cli/src/autonomous/scan.ts");
    expect(gate()).toMatchObject({ go: false, code: "protected-path" });
    git("checkout", "-q", "main");
    branch("DGS-8__y");
    commit("src/ok.ts");
    expect(gate("DGS-8")).toEqual({ go: true });
  });
  it("profiles/emma.yml is not an authority hit; .digismith/profiles/x.yml is; rate-limit.ts is not, limit-check.ts is", () => {
    setup("profile: x\n");
    branch();
    commit("profiles/emma.yml");
    expect(gate()).toEqual({ go: true });
    git("checkout", "-q", "main");
    branch("DGS-8__y");
    commit("packages/cli/src/run/rate-limit.ts");
    expect(gate("DGS-8")).toEqual({ go: true });
    git("checkout", "-q", "main");
    branch("DGS-7__z");
    commit("packages/cli/src/run/limit-check.ts");
    expect(gate("DGS-7")).toMatchObject({ code: "authority-path" });
    git("checkout", "-q", "main");
    branch("DGS-6__w");
    commit(".digismith/profiles/x.yml");
    expect(gate("DGS-6")).toMatchObject({ code: "authority-path" });
  });
  it("a diff that edits authority-backstop.ts, merge-gate.ts or breaker.ts is an authority hit", () => {
    setup("profile: x\n");
    let n = 5;
    for (const f of [`${D}authority-backstop.ts`, "packages/cli/src/autonomous/merge-gate.ts", "packages/cli/src/autonomous/breaker.ts"]) {
      git("checkout", "-q", "main");
      branch(`DGS-${n}__a`);
      commit(f);
      expect(gate(`DGS-${n}`)).toMatchObject({ code: "authority-path" });
      n++;
    }
  });
  it("the approval record is read from the autonomous state dir and never from the repo root", () => {
    setup("profile: x\n");
    branch();
    commit(`${D}refine.ts`);
    mkdirSync(join(repo, "director", "authority-approvals"), { recursive: true });
    writeFileSync(join(repo, "director", "authority-approvals", "DGS-9.json"), JSON.stringify({ paths: [D] }));
    expect(gate()).toMatchObject({ code: "authority-path" });   // a record in the repo does not count
  });
  it("a damaged approval record covers nothing", () => {
    setup("profile: x\n");
    branch();
    commit(`${D}refine.ts`);
    mkdirSync(join(dir, "director", "authority-approvals"), { recursive: true });
    writeFileSync(join(dir, "director", "authority-approvals", "DGS-9.json"), "{nope");
    expect(gate()).toMatchObject({ code: "authority-path" });
  });
});
