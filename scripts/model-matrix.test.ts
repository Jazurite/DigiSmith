import { describe, it, expect } from "vitest";
import { writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadMatrix, selectForStage, MATRIX_PATH } from "./model-matrix.ts";

function tmpMatrix(contents: string): string {
  const dir = mkdtempSync(join(tmpdir(), "mm-"));
  const p = join(dir, "model-matrix.json");
  writeFileSync(p, contents);
  return p;
}

describe("loadMatrix", () => {
  it("loads every stage from the shipped matrix", () => {
    const m = loadMatrix(MATRIX_PATH);
    const stages = Object.keys(m);
    expect(stages).toContain("build");
    expect(stages).toHaveLength(10);
    for (const s of stages) {
      expect(m[s].tier === "brain" || m[s].tier === "muscle").toBe(true);
      expect(m[s].provider.length).toBeGreaterThan(0);
      expect(m[s].model.length).toBeGreaterThan(0);
    }
  });

  it("enforces brain => claude", () => {
    const p = tmpMatrix(
      '{"stages":{"review":{"tier":"brain","provider":"tokenreply","model":"x"}}}',
    );
    expect(() => loadMatrix(p)).toThrow(/brain.*claude/i);
  });

  it("enforces muscle => not claude", () => {
    const p = tmpMatrix(
      '{"stages":{"build":{"tier":"muscle","provider":"claude","model":"x"}}}',
    );
    expect(() => loadMatrix(p)).toThrow(/muscle.*claude/i);
  });

  it("rejects an unknown tier", () => {
    const p = tmpMatrix('{"stages":{"build":{"tier":"spine","provider":"x","model":"y"}}}');
    expect(() => loadMatrix(p)).toThrow(/tier/i);
  });

  it("rejects a missing field", () => {
    const p = tmpMatrix('{"stages":{"build":{"tier":"muscle","provider":"tokenreply"}}}');
    expect(() => loadMatrix(p)).toThrow(/model/i);
  });

  it("rejects an empty fallback", () => {
    const p = tmpMatrix(
      '{"stages":{"build":{"tier":"muscle","provider":"tokenreply","model":"x","fallback":""}}}',
    );
    expect(() => loadMatrix(p)).toThrow(/fallback/i);
  });

  it("carries a valid fallback", () => {
    const p = tmpMatrix(
      '{"stages":{"build":{"tier":"muscle","provider":"tokenreply","model":"a","fallback":"b"}}}',
    );
    expect(loadMatrix(p).build.fallback).toBe("b");
  });

  it("throws a named error on malformed JSON", () => {
    const p = tmpMatrix("{ not json");
    expect(() => loadMatrix(p)).toThrow(/model-matrix.*parse/i);
  });

  it("throws a named error on a missing file", () => {
    expect(() => loadMatrix("/no/such/model-matrix.json")).toThrow(/model-matrix.*not found/i);
  });
});

describe("selectForStage", () => {
  it("returns the build triple + fallback from the shipped matrix", () => {
    const got = selectForStage("build", MATRIX_PATH);
    expect(got).toEqual({
      tier: "muscle",
      provider: "tokenreply",
      model: "kimi-k3.1-pro",
      fallback: "kimi-k2.7-code",
    });
  });

  it("throws on an unknown stage", () => {
    expect(() => selectForStage("buidl", MATRIX_PATH)).toThrow(/unknown stage.*buidl/i);
  });

  it("every muscle stage carries a fallback; brain stages carry none", () => {
    const m = loadMatrix(MATRIX_PATH);
    for (const [stage, entry] of Object.entries(m)) {
      if (entry.tier === "muscle") {
        expect(entry.fallback, `${stage} should have a fallback`).toBeTruthy();
        expect(entry.fallback).not.toBe(entry.model);
      } else {
        expect(entry.fallback, `${stage} (brain) should have no fallback`).toBeUndefined();
      }
    }
  });
});
