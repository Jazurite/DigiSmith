import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Tier } from "./model-matrix.ts";

/**
 * The Scripture model matrix: the per-stage model and reasoning-effort policy for
 * the attended lifecycle, consolidated on the Anthropic family. Every stage runs
 * on Claude — brain stages (judgment / gates) on the strongest reasoning, muscle
 * stages (labour) on a right-sized, often older or cheaper member of the family.
 *
 * Two knobs per stage: `model` (which intelligence) and `effort` (how hard it
 * thinks). They multiply — a cheaper model at high effort can clear a bar a
 * pricier one coasts past. The cross-provider open-weight matrix (model-matrix.ts
 * / model-matrix.json) is the parked Factory-tier offload path, separate from this.
 */

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

/** The reasoning-effort levels, lowest to highest. Ultracode is not one: it is a multi-agent mode. */
export const EFFORTS: readonly Effort[] = ["low", "medium", "high", "xhigh", "max"];

export interface ScriptureStage {
  tier: Tier;
  /** Always "claude": Scripture consolidates on the Anthropic family. */
  provider: "claude";
  model: string;
  /** Reasoning-effort budget for this stage. */
  effort: Effort;
  /** A Claude model to propose to Jack when this one fails. Never an automatic switch. */
  backup?: string;
  /** A model of another family that still has to prove itself in the Laboratory. Not active: nothing may run it from here. */
  candidate?: string;
}

const HERE = dirname(fileURLToPath(import.meta.url));
export const SCRIPTURE_MATRIX_PATH = join(
  HERE,
  "..",
  "standards",
  "global",
  "scripture-matrix.json",
);

function validateEntry(stage: string, raw: unknown): ScriptureStage {
  if (typeof raw !== "object" || raw === null) {
    throw new Error(`scripture-matrix: stage "${stage}" is not an object`);
  }
  const { tier, provider, model, effort, backup, candidate } = raw as Record<string, unknown>;
  if (tier !== "brain" && tier !== "muscle") {
    throw new Error(
      `scripture-matrix: stage "${stage}" has an invalid tier ${JSON.stringify(tier)} (want brain|muscle)`,
    );
  }
  if (provider !== "claude") {
    throw new Error(
      `scripture-matrix: stage "${stage}" has provider ${JSON.stringify(provider)} (Scripture is Claude-only)`,
    );
  }
  if (typeof model !== "string" || model.length === 0) {
    throw new Error(`scripture-matrix: stage "${stage}" is missing model`);
  }
  if (typeof effort !== "string" || !EFFORTS.includes(effort as Effort)) {
    throw new Error(
      `scripture-matrix: stage "${stage}" has an invalid effort ${JSON.stringify(effort)} (want ${EFFORTS.join("|")})`,
    );
  }
  if (backup !== undefined && (typeof backup !== "string" || !backup.startsWith("claude-") || backup === model)) {
    throw new Error(`scripture-matrix: stage "${stage}" has an invalid backup ${JSON.stringify(backup)} (want another Claude model)`);
  }
  if (candidate !== undefined && (typeof candidate !== "string" || candidate.length === 0)) {
    throw new Error(`scripture-matrix: stage "${stage}" has an invalid candidate ${JSON.stringify(candidate)}`);
  }
  return {
    tier,
    provider: "claude",
    model,
    effort: effort as Effort,
    ...(backup ? { backup } : {}),
    ...(candidate ? { candidate } : {}),
  };
}

export function loadScriptureMatrix(
  path: string = SCRIPTURE_MATRIX_PATH,
): Record<string, ScriptureStage> {
  if (!existsSync(path)) {
    throw new Error(`scripture-matrix: file not found at ${path}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf-8"));
  } catch (err) {
    throw new Error(
      `scripture-matrix: could not parse ${path} (${err instanceof Error ? err.message : String(err)})`,
    );
  }
  const stages = (parsed as { stages?: unknown })?.stages;
  if (typeof stages !== "object" || stages === null) {
    throw new Error(`scripture-matrix: ${path} has no "stages" object`);
  }
  const out: Record<string, ScriptureStage> = {};
  for (const [stage, raw] of Object.entries(stages as Record<string, unknown>)) {
    out[stage] = validateEntry(stage, raw);
  }
  return out;
}

export function selectScriptureStage(
  stage: string,
  path: string = SCRIPTURE_MATRIX_PATH,
): ScriptureStage {
  const matrix = loadScriptureMatrix(path);
  const entry = matrix[stage];
  if (!entry) {
    throw new Error(`scripture-matrix: unknown stage "${stage}"`);
  }
  return entry;
}
