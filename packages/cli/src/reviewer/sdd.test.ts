import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { selectScriptureStage } from "../../../../scripts/scripture-matrix.ts";
import { parseVerdictEntries } from "./verdicts.ts";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
const sdd = fs.readFileSync(path.join(ROOT, "skills/subagent-driven-development/SKILL.md"), "utf8");

describe("SDD keeps the old path (hand mode)", () => {
  const anchors = [
    "Generate review package, dispatch task reviewer (./task-reviewer-prompt.md)",
    "Dispatch final code reviewer (../requesting-code-review/code-reviewer.md)",
    "dispatch a task reviewer without a diff file.",
    "Never fix findings yourself in the controller session",
    "dispatch ONE fix subagent",
    "Do not pause to check in with your human partner between tasks.",
    "`final-reviewer`",
  ];
  for (const a of anchors) it(`still contains: ${a}`, () => expect(sdd).toContain(a));
});

describe("SDD follows the Scripture pages (DGS-811)", () => {
  it("grades during refinement, and the build reads the grade", () => {
    const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
    const plans = read("skills/writing-plans/SKILL.md");
    expect(plans.indexOf("\n## Task Grades")).toBeGreaterThan(plans.indexOf("\n## Self-Review"));
    expect(plans.indexOf("\n## Task Grades")).toBeLessThan(plans.indexOf("\n## Execution Handoff"));
    expect(plans).toContain("**Put the section before Task 1,**");
    expect(plans).toContain("`digismith:scripture-grader`");
    expect(read("skills/refiner/SKILL.md")).toContain("(Task Grades)");
    expect(sdd).toContain("copy the lines of the plan's `## Task Grades` section to the ledger");
    expect(sdd).toContain("**When a task has no grade**");
    const line = /^Task \d+: grade size=(\d) clarity=(\d) logic=(\d) risk=(\d) checking=(\d) total=(\d+) level=(\w+)$/gm;
    const examples = [...plans.matchAll(line)];
    expect(examples).toHaveLength(2);
    for (const [, a, b, c, d, e, total, level] of examples) {
      const sum = [a, b, c, d, e].reduce((n, x) => n + Number(x), 0);
      expect(Number(total)).toBe(sum);
      expect(level).toBe(sum <= 2 ? "Light" : sum <= 6 ? "Standard" : "Heavy");
    }
  });
  it("reads the grades first and takes the models from the matrix", () => {
    expect(sdd.indexOf("## Read the Grade of Every Task")).toBeGreaterThan(-1);
    expect(sdd.indexOf("## Read the Grade of Every Task")).toBeLessThan(sdd.indexOf("## The Task Loop"));
    expect(sdd).toContain("standards/global/scripture-matrix.json");
    for (const stage of ["build-small", "build-hard", "review", "fixer", "orchestration"]) expect(sdd).toContain(`\`${stage}\``);
  });
  it("has an agent type per role with the exact model and effort of the matrix", () => {
    const roles = { grader: "orchestration", "build-small": "build-small", "build-hard": "build-hard", review: "review", fixer: "fixer" };
    for (const [role, stage] of Object.entries(roles)) {
      const { model, effort } = selectScriptureStage(stage);
      const agent = fs.readFileSync(path.join(ROOT, `agents/scripture-${role}.md`), "utf8");
      expect(agent).toMatch(new RegExp(`^name: scripture-${role}$`, "m"));
      expect(agent).toMatch(new RegExp(`^model: ${model}$`, "m"));
      expect(agent).toMatch(new RegExp(`^effort: ${effort}$`, "m"));
      expect(sdd).toContain(`\`digismith:scripture-${role}\``);
    }
  });
  it("never offloads or switches a model by itself", () => {
    expect(sdd).toContain("**Never switch by yourself.**");
    expect(sdd).toContain("Never offload by yourself.");
    expect(sdd).not.toMatch(/auto-offload|more capable model|most capable/i);
  });
  it("gives a reviewer raw test output, never the builder's report", () => {
    expect(sdd).toContain("Give facts, not claims.");
    for (const f of ["task-reviewer-prompt.md", "re-review-prompt.md"]) {
      const prompt = fs.readFileSync(path.join(ROOT, "skills/subagent-driven-development", f), "utf8");
      expect(prompt).toContain("[TEST_OUTPUT_FILE]");
      expect(prompt).not.toContain("[REPORT_FILE]");
    }
    for (const l of sdd.split("\n").filter((x) => x.includes("dg reviewer pack --type task"))) expect(l).toContain("--report <test output path>");
  });
});

describe("SDD has the role-mode path (new)", () => {
  it("passes --ticket <KEY> in every pack command and says where the key comes from", () => {
    const lines = sdd.split("\n").filter((l) => l.includes("dg reviewer pack --type"));
    expect(lines.length).toBe(4);
    for (const l of lines) expect(l).toContain("--ticket <KEY>");
    expect(sdd).toMatch(/`<KEY>` is the `\*\*Key:\*\*` line of the ticket's `ticket\.md`/);
    expect(sdd).toContain("or `none`");
  });

  it("records the mode at setup with the script", () => {
    expect(sdd).toContain("scripts/review-mode");
    expect(sdd).toContain("Review mode: role");
    expect(sdd).toContain("Review mode: hand");
  });
  it("has a Role Mode section before the Final Review section", () => {
    const role = sdd.indexOf("## Role Mode (a herdr Builder)");
    expect(role).toBeGreaterThan(-1);
    expect(role).toBeLessThan(sdd.indexOf("## Final Review"));
  });
  it("names both markers, both ledger lines and the pack command", () => {
    for (const s of [
      "STOP: task-review-ready", "STOP: ticket-review-ready",
      "Task <N>: review requested", "Task final: review requested",
      "dg reviewer pack", "Review ticket final r<R>: F<n> ->",
    ]) expect(sdd).toContain(s);
  });
  it("says a Builder never starts or runs a review in role mode", () => {
    expect(sdd).toMatch(/never (starts|dispatches) or runs a review|never starts a review/);
  });
  it("tells the Builder to pass commit hashes, not ref names (F1)", () => {
    expect(sdd).toContain("git rev-parse --short HEAD");
    expect(sdd).toMatch(/Never use a ref\s+name like `HEAD`/);
  });
  it("gives full re-review pack examples for task and ticket (F2)", () => {
    expect(sdd).toContain("--findings-in");
    expect(sdd).toContain("--fix-base");
    expect(sdd).toContain("--type ticket --ticket <KEY> --round 2");
    expect(sdd).toContain("findings-<type>-<id>-r<R>.md");
    expect(sdd).toContain("final-fix-report.md");
  });
  it("treats a ledger without a Review mode line as hand (F4)", () => {
    expect(sdd).toMatch(/without a `Review mode:` (second )?line is treated as `hand`/);
  });
  it("documents the interim fixing line (DGS-591)", () => {
    expect(sdd).toContain("Review task 2 r1: F1 -> fixing (check every commit)");
    expect(sdd).toContain("fix not finished");
  });
  it("shows the r2 re-ruling verdict line with one example that parses (DGS-572)", () => {
    expect(sdd).toMatch(/the raising round or a\s+later round/);
    expect(sdd).toContain("Review task 4 r2: F1 -> fixed (commit abc1234)");
    expect(parseVerdictEntries("Review task 4 r2: F1 -> fixed (commit abc1234)\n")).toHaveLength(1);
    expect(sdd).not.toMatch(/rejects a line whose key names no finding/);
    expect(sdd).toMatch(/round is lower than the round that raised\s+the finding also makes it fail/);
  });
  it("tells the Builder to write the Final review lines report-implementation reads (DGS-570)", () => {
    const start = sdd.indexOf("## Role Mode (a herdr Builder)");
    const end = sdd.indexOf("## Final Review");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const role = sdd.slice(start, end);
    for (const s of [
      "**Final review lines.**",
      "Final review (base <MERGE_BASE>..<HEAD>, <model>):",
      "Scoped re-review (fix base <FIX_BASE>..<HEAD>, <model>):",
      "Final review: parked — F<n>",
      "`model:` line",
    ]) expect(role).toContain(s);
    expect(role.indexOf("**Final review lines.**")).toBeGreaterThan(role.indexOf("**Verdict lines.**"));
    expect(role.indexOf("**Final review lines.**")).toBeLessThan(role.indexOf("**Waiting is the rule here.**"));
  });
});
