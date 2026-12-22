import type { GatewayProvider, OffloadRole } from "../providers/types.ts";
import { selectForStage } from "../model-matrix.ts";

/**
 * Resolve the model id for an offload dispatch. The build/implementer role
 * ("task") routes through the Scripture model matrix (build stage) when the
 * dispatch provider is the one the matrix names for that stage; every other
 * role, and any other provider, keeps the provider's own model. A build stage
 * that resolves to a brain tier is a config error — offload runs open-weight
 * muscle only.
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
