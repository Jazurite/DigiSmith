import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export type Tier = "brain" | "muscle";

export interface StageModel {
  tier: Tier;
  provider: string;
  model: string;
  /** Optional alternate model id for a muscle stage, used when the primary is unavailable. */
  fallback?: string;
}

const HERE = dirname(fileURLToPath(import.meta.url));
export const MATRIX_PATH = join(HERE, "..", "standards", "global", "model-matrix.json");

function validateEntry(stage: string, raw: unknown): StageModel {
  if (typeof raw !== "object" || raw === null) {
    throw new Error(`model-matrix: stage "${stage}" is not an object`);
  }
  const { tier, provider, model, fallback } = raw as Record<string, unknown>;
  if (tier !== "brain" && tier !== "muscle") {
    throw new Error(
      `model-matrix: stage "${stage}" has an invalid tier ${JSON.stringify(tier)} (want brain|muscle)`,
    );
  }
  if (typeof provider !== "string" || provider.length === 0) {
    throw new Error(`model-matrix: stage "${stage}" is missing provider`);
  }
  if (typeof model !== "string" || model.length === 0) {
    throw new Error(`model-matrix: stage "${stage}" is missing model`);
  }
  if (tier === "brain" && provider !== "claude") {
    throw new Error(
      `model-matrix: stage "${stage}" is brain but provider is "${provider}" (brain must be claude)`,
    );
  }
  if (tier === "muscle" && provider === "claude") {
    throw new Error(
      `model-matrix: stage "${stage}" is muscle but provider is claude (muscle must not be claude)`,
    );
  }
  const entry: StageModel = { tier, provider, model };
  if (fallback !== undefined) {
    if (typeof fallback !== "string" || fallback.length === 0) {
      throw new Error(`model-matrix: stage "${stage}" has an empty fallback`);
    }
    entry.fallback = fallback;
  }
  return entry;
}

export function loadMatrix(path: string = MATRIX_PATH): Record<string, StageModel> {
  if (!existsSync(path)) {
    throw new Error(`model-matrix: file not found at ${path}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf-8"));
  } catch (err) {
    throw new Error(
      `model-matrix: could not parse ${path} (${err instanceof Error ? err.message : String(err)})`,
    );
  }
  const stages = (parsed as { stages?: unknown })?.stages;
  if (typeof stages !== "object" || stages === null) {
    throw new Error(`model-matrix: ${path} has no "stages" object`);
  }
  const out: Record<string, StageModel> = {};
  for (const [stage, raw] of Object.entries(stages as Record<string, unknown>)) {
    out[stage] = validateEntry(stage, raw);
  }
  return out;
}

export function selectForStage(stage: string, path: string = MATRIX_PATH): StageModel {
  const matrix = loadMatrix(path);
  const entry = matrix[stage];
  if (!entry) {
    throw new Error(`model-matrix: unknown stage "${stage}"`);
  }
  return entry;
}
