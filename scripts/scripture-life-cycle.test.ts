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

  it("names the seven steps in order, with the last gate before Release", () => {
    const page = read(path);
    const steps = ["Receive", "Shape", "Design", "Plan", "Build", "Review", "Release"].map((s, i) => page.indexOf(`| ${i + 1} | ${s} |`));
    expect(steps.every((at) => at > 0)).toBe(true);
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
    expect(page.match(/^\| Gate \|/gm)).toHaveLength(3);
    const lastGate = page.lastIndexOf("| Gate |");
    expect(lastGate).toBeGreaterThan(steps[5]);
    expect(lastGate).toBeLessThan(steps[6]);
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
