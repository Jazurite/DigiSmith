import type { GatewayProvider, OffloadRole } from "../providers/types.ts";
import { selectForStage } from "../model-matrix.ts";

/**
 * Resolve the model id for an offload dispatch. The build/implementer role
 * ("task") routes through the Scripture model matrix (build stage) when the
 * dispatch provider is the one the matrix names for that stage; every other
 * role, and any other provider, keeps the provider's own model. A build stage
 * that resolves to a brain tier is a config error — offload runs open-weight
 * muscle only.
 *
 * This returns the matrix's *primary* model. `pickBuildModel` checks that it answers.
 */
export function resolveModelForRole(
  provider: GatewayProvider,
  role: OffloadRole,
  path?: string,
): string {
  if (role === "task") {
    const entry = selectForStage("build", path);
    if (entry.tier !== "muscle") {
      throw new Error(
        `model-matrix: build stage resolved to tier "${entry.tier}" but offload needs muscle`,
      );
    }
    if (provider.name === entry.provider) {
      return entry.model;
    }
  }
  return provider.model(role);
}

/**
 * Resolve the primary model id for an explicit Scripture stage dispatch (any
 * muscle stage — research, finishing, build, …), straight from the matrix. The
 * provider must be the one the matrix names for that stage, and the stage must
 * be muscle (offload runs open-weight only); either mismatch is a config error.
 *
 * Returns the primary; `pickStageModel` checks that it answers.
 */
export function resolveModelForStage(
  provider: GatewayProvider,
  stage: string,
  path?: string,
): string {
  const entry = selectForStage(stage, path);
  if (entry.tier !== "muscle") {
    throw new Error(
      `model-matrix: ${stage} stage resolved to tier "${entry.tier}" but offload needs muscle`,
    );
  }
  if (provider.name !== entry.provider) {
    throw new Error(
      `model-matrix: ${stage} stage is provider "${entry.provider}" but dispatch provider is "${provider.name}"`,
    );
  }
  return entry.model;
}

export interface StageModelChoice {
  model: string;
  provider: string;
  /** False when the model did not answer. Then the work stops and Jack chooses. */
  live: boolean;
  /** The matrix's backup, to name in the question to Jack. It is never used without his answer. */
  backup?: string;
}

/** Back-compat alias for the Build-specific name. */
export type BuildModelChoice = StageModelChoice;

/** Returns true when `model` answers a tiny completion, false otherwise. */
export type ModelProbe = (model: string) => Promise<boolean>;

/**
 * Check a muscle stage's model at dispatch time. It never switches to the backup:
 * only Jack decides on another model (Jack, 2026-12-23). A non-muscle stage is
 * a config error — offload runs open-weight muscle only.
 */
export async function pickStageModel(
  stage: string,
  probe: ModelProbe,
  path?: string,
): Promise<StageModelChoice> {
  const entry = selectForStage(stage, path);
  if (entry.tier !== "muscle") {
    throw new Error(
      `model-matrix: ${stage} stage resolved to tier "${entry.tier}" but offload needs muscle`,
    );
  }
  let live = false;
  try {
    live = await probe(entry.model);
  } catch {
    // no answer
  }
  return { model: entry.model, provider: entry.provider, live, ...(entry.fallback ? { backup: entry.fallback } : {}) };
}

/** Build-stage convenience wrapper over `pickStageModel`. */
export async function pickBuildModel(probe: ModelProbe, path?: string): Promise<StageModelChoice> {
  return pickStageModel("build", probe, path);
}

/**
 * Default probe: ask the provider's OpenAI-compatible endpoint for a 1-token
 * completion, bounded by `timeoutMs`. A 2xx answer means live; a non-2xx,
 * timeout or network error means not.
 */
export function tokenReplyProbe(
  baseUrl: string,
  apiKey: string,
  timeoutMs = 10_000,
): ModelProbe {
  return async (model: string): Promise<boolean> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          max_tokens: 1,
          messages: [{ role: "user", content: "ping" }],
        }),
        signal: controller.signal,
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  };
}
