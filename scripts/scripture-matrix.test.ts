import { describe, it, expect } from "vitest";
import { writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  loadScriptureMatrix,
  selectScriptureStage,
  EFFORTS,
  SCRIPTURE_MATRIX_PATH,
} from "./scripture-matrix.ts";

function tmpMatrix(contents: string): string {
  const dir = mkdtempSync(join(tmpdir(), "sm-"));
  const p = join(dir, "scripture-matrix.json");
  writeFileSync(p, contents);
  return p;
}

describe("loadScriptureMatrix", () => {
  it("loads every stage from the shipped Scripture matrix", () => {
    const m = loadScriptureMatrix(SCRIPTURE_MATRIX_PATH);
    const stages = Object.keys(m);
    expect(stages).toContain("build-small");
    expect(stages).toContain("build-hard");
    expect(stages).toHaveLength(11);
    for (const s of stages) {
      expect(m[s].tier === "brain" || m[s].tier === "muscle").toBe(true);
      expect(m[s].provider).toBe("claude");
      expect(m[s].model.length).toBeGreaterThan(0);
      expect(EFFORTS).toContain(m[s].effort);
    }
  });

  it("consolidates on Claude: every stage, brain and muscle, is a Claude model", () => {
    const m = loadScriptureMatrix(SCRIPTURE_MATRIX_PATH);
    for (const [stage, entry] of Object.entries(m)) {
      expect(entry.provider, `${stage} provider`).toBe("claude");
      expect(entry.model, `${stage} model`).toMatch(/^claude-/);
    }
  });

  it("enforces provider === claude (Scripture is Claude-only)", () => {
    const p = tmpMatrix(
      '{"stages":{"build":{"tier":"muscle","provider":"tokenreply","model":"kimi","effort":"max"}}}',
    );
    expect(() => loadScriptureMatrix(p)).toThrow(/claude-only/i);
  });

  it("rejects an invalid effort", () => {
    const p = tmpMatrix(
      '{"stages":{"build":{"tier":"muscle","provider":"claude","model":"claude-sonnet-5","effort":"ultracode"}}}',
    );
    expect(() => loadScriptureMatrix(p)).toThrow(/effort/i);
  });

  it("rejects an unknown tier", () => {
    const p = tmpMatrix(
      '{"stages":{"build":{"tier":"spine","provider":"claude","model":"x","effort":"max"}}}',
    );
    expect(() => loadScriptureMatrix(p)).toThrow(/tier/i);
  });

  it("rejects a missing model", () => {
    const p = tmpMatrix(
      '{"stages":{"build":{"tier":"muscle","provider":"claude","effort":"max"}}}',
    );
    expect(() => loadScriptureMatrix(p)).toThrow(/model/i);
  });

  it("throws a named error on malformed JSON", () => {
    const p = tmpMatrix("{ not json");
    expect(() => loadScriptureMatrix(p)).toThrow(/scripture-matrix.*parse/i);
  });

  it("throws a named error on a missing file", () => {
    expect(() => loadScriptureMatrix("/no/such/scripture-matrix.json")).toThrow(
      /scripture-matrix.*not found/i,
    );
  });
});

describe("selectScriptureStage", () => {
  it("builds small work on Haiku 5.5, with Sonnet 5.5 as the backup to propose", () => {
    expect(selectScriptureStage("build-small", SCRIPTURE_MATRIX_PATH)).toEqual({
      tier: "muscle", provider: "claude", model: "claude-haiku-5-5", effort: "high", backup: "claude-sonnet-5-5",
    });
  });

  it("builds hard work on Sonnet 5.5; GPT is only a candidate", () => {
    expect(selectScriptureStage("build-hard", SCRIPTURE_MATRIX_PATH)).toEqual({
      tier: "muscle", provider: "claude", model: "claude-sonnet-5-5", effort: "high", candidate: "gpt-6.2-sol",
    });
  });

  it("refuses a backup of another family", () => {
    const p = tmpMatrix(
      '{"stages":{"build-hard":{"tier":"muscle","provider":"claude","model":"claude-sonnet-5-5","effort":"high","backup":"gpt-6.2-sol"}}}',
    );
    expect(() => loadScriptureMatrix(p)).toThrow(/backup/);
  });

  it("returns the fixer on the latest Sonnet at high effort", () => {
    expect(selectScriptureStage("fixer", SCRIPTURE_MATRIX_PATH)).toEqual({
      tier: "brain",
      provider: "claude",
      model: "claude-sonnet-5-5",
      effort: "high",
    });
  });

  it("puts the muscle labour on Sonnet 5.5", () => {
    for (const stage of ["shaping", "planning", "research"]) {
      expect(selectScriptureStage(stage, SCRIPTURE_MATRIX_PATH).model).toBe("claude-sonnet-5-5");
    }
  });

  it("keeps every base model at version 5 or newer", () => {
    const m = loadScriptureMatrix(SCRIPTURE_MATRIX_PATH);
    for (const [stage, entry] of Object.entries(m)) {
      const major = Number(entry.model.match(/-(\d+)(?:-\d+)?$/)?.[1]);
      expect(major, `${stage} (${entry.model})`).toBeGreaterThanOrEqual(5);
    }
  });

  it("brainstorms on Opus 5.6, and no stage uses Fable (Jack, 2026-12-24)", () => {
    expect(selectScriptureStage("brainstorming", SCRIPTURE_MATRIX_PATH)).toEqual({
      tier: "muscle", provider: "claude", model: "claude-opus-5-6", effort: "medium",
    });
    for (const [stage, entry] of Object.entries(loadScriptureMatrix(SCRIPTURE_MATRIX_PATH))) {
      expect(entry.model, stage).not.toContain("fable");
    }
  });

  it("gates (brain stages) run on Opus 5.6", () => {
    for (const stage of ["refinement", "review", "orchestration"]) {
      const entry = selectScriptureStage(stage, SCRIPTURE_MATRIX_PATH);
      expect(entry.tier).toBe("brain");
      expect(entry.model).toBe("claude-opus-5-6");
    }
  });

  it("throws on an unknown stage", () => {
    expect(() => selectScriptureStage("buidl", SCRIPTURE_MATRIX_PATH)).toThrow(
      /unknown stage.*buidl/i,
    );
  });
});
