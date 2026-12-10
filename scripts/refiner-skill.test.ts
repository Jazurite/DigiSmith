import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f: string) => fs.readFileSync(path.join(root, "skills", "refiner", f), "utf8");
const card = read("SKILL.md");
const brief = read("brief.md");

describe("refiner card", () => {
  it("has frontmatter name refiner and a description starting 'Use when'", () => {
    const fm = /^---\nname: (.+)\ndescription: (.+)\n---\n/.exec(card);
    expect(fm?.[1]).toBe("refiner");
    expect(fm?.[2]).toMatch(/^Use when/);
  });
  it("names the lifecycle step and the factory role apart (glossary DGS-797)", () => {
    expect(card).toContain("DGS-797");
    expect(card).toMatch(/step .?refinement.? belongs to the lifecycle/i);
    expect(card).toMatch(/role .?Refiner.? belongs to the factory/i);
  });
  it("holds every refining step", () => {
    for (const s of ["spec.md", "plan.md", "refiner.md", "Build tickets", "Ranking", "Definition of Ready", "Sign-off proposal", "Refinement end mark", "digismith:writing-plans"]) expect(card).toContain(s);
  });
  it("holds the STOP lines and the report", () => {
    for (const s of ["STOP: plan-ready", "STOP: needs-decision", "`done`"]) expect(card).toContain(s);
  });
  it("has the two modes and the three attended checkpoints", () => {
    for (const s of ["factory mode", "attended mode", "checkpoint 1", "checkpoint 2", "checkpoint 3"]) expect(card.toLowerCase()).toContain(s);
  });
  it("says who starts a Refiner and how (dg run start, role limit, never a Builder)", () => {
    for (const s of ["Start of a Refiner", "dg run start", "--role other", "-refiner", "The run limit"]) expect(card).toContain(s);
    expect(card).toMatch(/A Builder, a Reviewer, a scout or a Researcher never starts a Refiner/);
  });
  it("keeps every rule of the retired Director refine brief", () => {
    const rules = card.slice(card.indexOf("## Rules for the Refiner"));
    for (const s of [
      "docs only", "no worktree", "no branch", "never scope a commit with the ticket key",
      "never edit the ticket description", "Authority change approved by Jack", "name an authority path only when the plan changes it",
      "the protected paths (section 13, DEFAULT_PROTECTED)", "Mode Manual", "Sign-off", "sudo", "delete", "new service",
      "permission prompt", "token", ".env", "UTC+7", "AI attribution",
    ]) expect(rules.toLowerCase()).toContain(s.toLowerCase());
  });
  it("makes no ClickUp write and never sets the Sign-off field", () => {
    expect(card).toMatch(/no ClickUp write/i);
    expect(card).toMatch(/never sets the (Sign-off )?field/i);
  });
  it("names the other cards", () => {
    for (const s of ["skills/reviewer/SKILL.md", "skills/researcher/SKILL.md", "skills/director/SKILL.md"]) expect(card).toContain(s);
  });
});

describe("refiner brief", () => {
  it("has every placeholder", () => {
    for (const p of ["{{AGENT}}", "{{KEY}}", "{{SEAT}}", "{{MODE}}", "{{BOARD}}", "{{ORDER}}", "{{PLUGIN_ROOT}}"]) expect(brief).toContain(p);
  });
  it("points to the card and does not copy it", () => {
    expect(brief).toContain("{{PLUGIN_ROOT}}/skills/refiner/SKILL.md");
    expect(brief.split("\n").length).toBeLessThan(40);
  });
  it("has the shape of a refine worker brief and the must-not-miss rules", () => {
    for (const s of ["docs only", "no worktree", "no branch", "STOP: plan-ready", "done"]) expect(brief).toContain(s);
    expect(brief).toMatch(/never scope a commit with the ticket key/i);
    expect(brief).toMatch(/never edit the ticket description/i);
    expect(brief).toContain("Authority change approved by Jack");
    expect(brief).toContain("the protected paths (section 13, DEFAULT_PROTECTED)");
    expect(brief).toMatch(/never answer a permission prompt/i);
  });
  it("names both modes and the attended checkpoints", () => {
    expect(brief).toContain("attended");
    expect(brief).toContain("checkpoint");
  });
  it("registers the session with a tokens role", () => {
    const m = brief.match(/entry\.ts session --ticket \{\{KEY\}\} --role (\S+?)`/);
    expect(m).not.toBeNull();
    const src = fs.readFileSync(path.join(root, "packages", "cli", "src", "tokens", "entry.ts"), "utf8");
    const roles = src.match(/const ROLES: readonly Role\[\] = \[([^\]]*)\]/);
    expect(roles).not.toBeNull();
    const list = roles![1].split(",").map((s) => s.trim().replace(/"/g, ""));
    expect(list).toContain(m![1]);
  });
});
