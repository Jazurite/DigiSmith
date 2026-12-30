import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => (existsSync(resolve(root, path)) ? readFileSync(resolve(root, path), "utf8") : "");
const flat = (text: string) => text.replace(/\s+/g, " ");
const description = (skill: string) => /^description: (.*)$/m.exec(read(`skills/${skill}/SKILL.md`))?.[1] ?? "";
const HEADER = "DigiSmith start rule";

describe("the start rule at the session start", () => {
  let dir: string;
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "digismith-start-rule-")); });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const start = (extra: Record<string, string> = {}) => {
    const { HERDR_PANE_ID: _pane, DIGISMITH_ROLE: _role, ...env } = process.env;
    return spawnSync("node", ["--experimental-strip-types", resolve(root, "scripts/session-init.ts")], {
      cwd: dir, encoding: "utf8", env: { ...env, HOME: dir, DIGISMITH_DEPOT_DIR: join(dir, "depot"), ...extra },
    });
  };

  it("prints in a folder that has no DigiSmith setup, with the real path of the life cycle page", () => {
    const out = start();
    expect(out.status).toBe(0);
    expect(out.stdout).toContain(HEADER);
    expect(out.stdout).toContain(resolve(root, "standards/scripture/life-cycle.md"));
    expect(out.stdout).not.toContain("{{");
  });

  it.each([{ HERDR_PANE_ID: "p1" }, { DIGISMITH_ROLE: "worker" }])("stays out of a worker session: %j", (env) => {
    expect(start(env as unknown as Record<string, string>).stdout).not.toContain(HEADER);
  });
});

describe("the text of the rule", () => {
  const rule = flat(read("scripts/session-init/start-rule.md"));
  it("tells a chat from building, and covers small fixes and the backlog", () => {
    expect(rule).toContain("does not start the life cycle");
    expect(rule).toContain("use `digismith:shaping` first");
    expect(rule).toContain("1.1 Concept");
    expect(rule).toContain("A small fix");
    expect(rule).toContain("let's work on this");
    expect(rule).toContain("There is no fixed phrase");
    expect(rule).not.toContain("idea to reality");
    expect(rule).toContain("stays in the backlog until your human partner picks it");
  });
  it("is short", () => {
    expect(rule.split(" ").length).toBeLessThan(260);
  });
});

describe("the skills agree with the rule", () => {
  it("a new idea goes to shaping, not to brainstorming", () => {
    expect(description("shaping")).toContain("let's build");
    expect(description("brainstorming")).toContain("digismith:shaping first");
    expect(read("skills/using-superpowers/SKILL.md")).toContain(`"Let's build X" → digismith:shaping first`);
  });
  it("shaping works without a ClickUp ticket", () => {
    const skill = flat(read("skills/shaping/SKILL.md"));
    expect(skill).toContain("## Where the Idea Lives");
    expect(skill).toContain(".digismith/docs/<slug>/pitch.md");
    expect(flat(read("skills/brainstorming/SKILL.md"))).toContain(".digismith/docs/<slug>/pitch.md");
  });
  it("the life cycle page says when it starts", () => {
    const page = flat(read("standards/scripture/life-cycle.md"));
    expect(page).toContain("It is a description, not a signal to start");
    expect(page).toContain("## When it starts");
    expect(page).toContain("An idea in the backlog");
  });
});
