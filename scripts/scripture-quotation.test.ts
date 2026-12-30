import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => (existsSync(resolve(root, path)) ? readFileSync(resolve(root, path), "utf8") : "");
const flat = (text: string) => text.replace(/\s+/g, " ");
const between = (text: string, from: string, to: string) => {
  const start = text.indexOf(from);
  if (start < 0) return "";
  const end = text.indexOf(to, start + from.length);
  return text.slice(start, end < 0 ? undefined : end);
};
const PAGE = "standards/scripture/quotation.md";

describe("quotation page", () => {
  const page = flat(read(PAGE));

  it("exists and is in the index", () => {
    expect(page).not.toBe("");
    expect(between(read("standards/index.yml"), "\nscripture:", "\nshopify:")).toContain("\n  quotation:\n");
  });

  it("has a price with a range, and the three counts", () => {
    const template = between(read(PAGE), "## Quotation\n", "```");
    for (const field of ["**Scope of work.**", "**Price.**", "**Time.**", "**Done when.**", "**Unknowns: ", "**To test and confirm: ", "**Risks: ", "**If it must be smaller.**"]) {
      expect(template).toContain(field);
    }
    expect(template).toMatch(/range \$<bottom> to \$<top>/);
    expect(template).toMatch(/can change the project.*can stop it/);
  });

  it("stops at five times the price and quotes new wishes separately", () => {
    expect(page).toContain("Stop at five times the price");
    expect(page).toContain("A new wish is not in the range");
  });

  it("tests a stop risk before the full price", () => {
    expect(page).toContain("A risk that can stop the project is tested first");
  });
});

describe("the prototype before the quotation", () => {
  it("answers written questions, has its own limit and is thrown away", () => {
    const part = flat(between(read(PAGE), "## The prototype", "## After the yes"));
    expect(part).toContain("between the first yes and the quotation");
    expect(part).toContain("a limit of its own");
    expect(part).toContain("Ask for the facts first");
    expect(part).toContain("It is thrown away");
    expect(part).toContain("also the ones it could not answer");
  });

  it("is in the pitch, in the design step and on the life cycle page", () => {
    expect(read("skills/shaping/SKILL.md")).toContain("**Prototype.**");
    expect(flat(read("skills/brainstorming/SKILL.md"))).toContain("When the approved pitch names a prototype");
    expect(flat(read("standards/scripture/life-cycle.md"))).toContain("prototype");
  });
});

describe("the skills use it", () => {
  it("shaping draws the napkin drawing before the yes", () => {
    const skill = read("skills/shaping/SKILL.md");
    const show = flat(between(skill, "### Step 6:", "### Step 7:"));
    expect(show).toContain("Show the napkin drawing first, then the pitch");
    expect(skill).toContain("**Drawing.**");
    expect(skill).toContain("**Why it is worth it.**");
    expect(skill).not.toContain("no flow sketch");
    expect(flat(skill)).toContain("no databases, frameworks, protocols or file names");
  });

  it("design shows the quotation with the spec and asks two questions", () => {
    const gate = flat(between(read("skills/brainstorming/SKILL.md"), "**User Review Gate:**", "**Implementation:**"));
    expect(gate).toContain("standards/scripture/quotation.md");
    expect(gate).toContain("Is this what you want, and is it worth this price?");
    expect(gate).toContain("A yes to the spec alone is not a yes to the price");
  });

  it("planning compares the grades with the approved range", () => {
    const grades = flat(between(read("skills/writing-plans/SKILL.md"), "## Task Grades", "## Execution Handoff"));
    expect(grades).toContain("above the top of the approved range");
  });

  it("the build stops at five times the price", () => {
    const limits = flat(between(read("skills/subagent-driven-development/SKILL.md"), "## Limits and Switches", "## The Task Loop"));
    expect(limits).toContain("The approved range");
    expect(limits).toContain("Above five times the price: stop");
  });

  it("the merge gate shows quoted and real cost, and finishing writes the look-back", () => {
    const skill = read("skills/finishing-a-development-branch/SKILL.md");
    expect(flat(between(skill, "#### Merge gate", "#### Merge\n"))).toContain("the quoted price and range next to the real cost");
    const handOff = flat(between(skill, "## Step 7: Hand Off", "## Quick Reference"));
    expect(handOff).toContain("look-backs.md");
    expect(handOff).toContain("Did it help?");
  });
});

describe("life cycle page", () => {
  const page = flat(read("standards/scripture/life-cycle.md"));
  it("names the quotation, the drawing and the question whether it helped, with still three gates", () => {
    expect(page).toContain("`quotation.md`");
    expect(page).toContain("napkin drawing");
    expect(page).toContain("Did it help?");
    expect(page.match(/\| Gate \|/g)).toHaveLength(3);
  });
});
