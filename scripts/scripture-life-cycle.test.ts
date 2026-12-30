import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");
const flat = (text: string) => text.replace(/\s+/g, " ");

describe("life cycle page", () => {
  const path = "standards/scripture/life-cycle.md";

  it("exists and is in the index", () => {
    expect(existsSync(resolve(root, path))).toBe(true);
    const index = read("standards/index.yml");
    const scripture = index.slice(index.indexOf("\nscripture:"), index.indexOf("\nshopify:"));
    expect(scripture).toContain("\n  life-cycle:\n");
  });

  const page = existsSync(resolve(root, path)) ? read(path) : "";
  const GROUPS = ["1 Think", "2 Offer", "3 Build", "4 Ship"];
  const STEPS: [string, string][] = [
    ["1.1 Concept", "concept"], ["1.2 Discovery", "discovery"], ["1.3 Shape up", "discovery"],
    ["2.1 Prototype", "refinement"], ["2.2 Design", "refinement"], ["2.3 Quotation", "refinement"],
    ["3.1 Plan", "refinement"], ["3.2 Make", "in progress"], ["3.3 Review", "review"],
    ["4.1 Release", "review` or `acceptance"], ["4.2 Report", "done"],
  ];
  const row = (step: string) => page.split("\n").find((line) => line.startsWith(`| ${step} |`)) ?? "";

  it("names the four groups and the eleven steps in order", () => {
    const names = [...page.matchAll(/^\| (?:\*\*(\d [A-Z][a-z]+)\*\*|(\d\.\d [A-Z][A-Za-z -]+)) \|/gm)].map((m) => m[1] ?? m[2]);
    expect(names).toEqual(GROUPS.flatMap((g) => [g, ...STEPS.map(([s]) => s).filter((s) => s.startsWith(`${g[0]}.`))]));
  });

  it.each(STEPS)("%s has the status %s", (step, status) => {
    expect(row(step).trimEnd().endsWith(`| \`${status}\` |`)).toBe(true);
  });

  it("asks Jack three times: after Shape up, after Quotation and after Review", () => {
    const lines = page.split("\n").filter((line) => line.startsWith("|"));
    const before = lines.flatMap((line, i) => (line.startsWith("| Gate |") ? [lines[i - 1].split("|")[1].trim()] : []));
    expect(before).toEqual(["1.3 Shape up", "2.3 Quotation", "3.3 Review"]);
  });

  it("has the rules of the numbers, the place and the pitch", () => {
    const rules = flat(page);
    expect(rules).toContain("A skipped step keeps its number");
    expect(rules).toContain("Every question to Jack starts with the place");
    expect(rules).toContain("Medium or larger work does not enter group 2 without his yes to the pitch");
  });
});

describe("the skills follow the groups", () => {
  it.each([
    ["shaping", "1.3 Shape up"],
    ["brainstorming", "2.3 Quotation"],
    ["finishing-a-development-branch", "3.3 Review"],
    ["subagent-driven-development", "3.2 Make"],
  ])("%s starts its question with the place", (skill, step) => {
    expect(flat(read(`skills/${skill}/SKILL.md`))).toContain(`<title> · ${step} · `);
  });

  it("shaping starts discovery first, and the pitch does not mean concept any more", () => {
    const skill = read("skills/shaping/SKILL.md");
    expect(skill.indexOf("dg steward event discovery-started")).toBeGreaterThan(0);
    expect(skill.indexOf("dg steward event discovery-started")).toBeLessThan(skill.indexOf("dg steward event shaped"));
    expect(skill).not.toContain('`concept` means "shaped"');
  });

  it("design stops when medium or larger work has no approved pitch", () => {
    expect(flat(read("skills/brainstorming/SKILL.md"))).toContain("Medium or larger work without an approved pitch goes back to `digismith:shaping`");
  });
});

describe("finishing stops before a local merge", () => {
  const skill = read("skills/finishing-a-development-branch/SKILL.md");
  const option1 = skill.slice(skill.indexOf("### Option 1"), skill.indexOf("### Option 2"));
  const gate = flat(option1.slice(option1.indexOf("#### Merge gate"), option1.indexOf("#### Merge\n")));

  it("has the gate before every command of Option 1", () => {
    expect(option1).toContain("#### Merge gate");
    expect(option1.indexOf("#### Merge gate")).toBeLessThan(option1.indexOf("```bash"));
    expect(option1.indexOf("#### Merge gate")).toBeLessThan(option1.indexOf("git merge <feature-branch>"));
  });

  it("a saved default is not the yes", () => {
    expect(gate).toContain("A saved `finish_option` is not that yes");
    expect(flat(skill.slice(skill.indexOf("## Step 3.5"), skill.indexOf("## Step 4:")))).toContain("still stops at the merge gate");
  });

  it("only a clear Auto mark skips it", () => {
    expect(gate).toContain("Only a ticket that is marked Sign-off Auto skips this gate");
    expect(gate).toContain("No mark, no ticket, or a mark you cannot read: stop at the gate");
  });

  it("a no merges nothing, and a run with nobody to answer does not merge", () => {
    expect(gate).toContain("**No:** merge nothing");
    expect(gate).toContain("**Nobody is there to answer:** do not merge");
  });
});
