import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => (existsSync(resolve(root, path)) ? readFileSync(resolve(root, path), "utf8") : "");
const flat = (text: string) => text.replace(/\s+/g, " ");
const skill = (name: string) => read(`skills/${name}/SKILL.md`);

describe("completion report page", () => {
  const page = flat(read("standards/scripture/completion-report.md"));
  it("is in the index", () => {
    expect(page).not.toBe("");
    expect(read("standards/index.yml")).toContain("\n  completion-report:\n");
  });
  it("has three sizes, and each one ends with the question", () => {
    for (const size of ["One line", "Half a page", "The full document"]) expect(page).toContain(size);
    expect(page.match(/Did it help\?\*{0,2} open/g)?.length).toBeGreaterThanOrEqual(3);
  });
  it("says who writes it, when the ticket closes and when Jack is needed", () => {
    expect(page).toContain("never the agent that built it");
    expect(page).toContain("The ticket stays open until the report is there");
    expect(page).toContain("## When it needs Jack");
    expect(page).toContain("In doubt");
  });
  it("shows the main session as an upper limit, outside the total", () => {
    expect(page).toContain("Main session: at most $");
    expect(page).toContain("never added to the ticket total");
  });
});

describe("life cycle page", () => {
  const page = flat(read("standards/scripture/life-cycle.md"));
  it("ends with 4.2 Report", () => {
    expect(page).toContain("| 4.2 Report |");
    expect(page).not.toContain("| 4.2 Look-back |");
    expect(page).not.toContain("| 4.3");
  });
});

describe("the skills use it", () => {
  const finishing = skill("finishing-a-development-branch");
  it("finishing writes the report before it closes the ticket", () => {
    const report = finishing.indexOf("#### Report");
    expect(report).toBeGreaterThan(0);
    expect(finishing.indexOf("entry.ts snapshot --ticket <Key> --write")).toBeLessThan(report);
    expect(finishing.indexOf("dg steward event merged")).toBeGreaterThan(report);
    expect(finishing.indexOf("dg steward event documented")).toBeGreaterThan(finishing.indexOf("dg steward event merged"));
  });
  it("a small fix in exact words needs no second yes", () => {
    expect(flat(read("scripts/session-init/start-rule.md"))).toContain("the request is the yes");
    expect(flat(finishing)).toContain("A small fix that your human partner asked for in exact words counts as marked Auto");
    expect(flat(skill("shaping"))).toContain("while the choice is still open");
  });
  it("builders and reviewers note surprises, and the notes outlive the workspace", () => {
    expect(read("skills/subagent-driven-development/implementer-prompt.md")).toContain("**Notes:**");
    expect(read("skills/subagent-driven-development/task-reviewer-prompt.md")).toContain("**Notes:**");
    const sdd = skill("subagent-driven-development");
    expect(sdd).toContain("Note: ");
    expect(sdd.indexOf("completion-notes.md")).toBeGreaterThan(0);
    expect(sdd.indexOf("completion-notes.md")).toBeLessThan(sdd.lastIndexOf("rm -rf <workspace>"));
  });
  it.each(["shaping", "brainstorming", "writing-plans", "subagent-driven-development", "finishing-a-development-branch"])("%s marks its time, with the slug when there is no key", (name) => {
    const text = flat(skill(name));
    expect(text).toMatch(/step-start --ticket <Key> --step/);
    expect(text).toContain("the slug of the pitch file");
  });

  it("every way to finish has a report before the ticket closes", () => {
    const text = flat(finishing);
    expect(text).toContain("--answer yes --quote");
    expect(text).toContain("**No mark:**");
    expect(text).toContain("stop at the gate, except for such a small fix");
    expect(text).toContain("Whoever merges the pull request writes the Completion Report first");
    expect(text).toContain("A failed hook or cleanup does not skip the report");
  });
  it("the notes are committed before the workspace goes, and only when there are any", () => {
    const sdd = skill("subagent-driven-development");
    const at = sdd.indexOf("completion-notes.md");
    expect(sdd.slice(at - 200, at)).toContain("if grep -q");
    expect(sdd.slice(at, at + 400)).toContain("git commit");
  });
});

describe("the cost limit", () => {
  const five = "five times";
  it.each(["quotation", "task-budget", "life-cycle", "completion-report"])("%s stops at five times the price, not at the range", (name) => {
    const page = flat(read(`standards/scripture/${name}.md`));
    expect(page).toContain(five);
    expect(page).not.toMatch(/(Stop before the cost passes the top|pass the top of the approved range|above the approved range)/);
  });
  it("the skills use the same limit and ask one level up", () => {
    expect(flat(skill("subagent-driven-development"))).toContain(five);
    expect(flat(skill("subagent-driven-development"))).toContain("one level up");
    expect(flat(skill("writing-plans"))).toContain(five);
    expect(skill("brainstorming")).toContain("stop at $<five times the price>");
    expect(skill("subagent-driven-development")).not.toContain("money used up");
  });
});
