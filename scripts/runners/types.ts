import type { GatewayProvider, OffloadRole } from "../providers/types.ts";

export type RunnerName = "opencode" | "claude-code";

export interface ParsedResult {
  status: "success" | "error" | "interrupted";
  resultText: string | null;
  sessionId: string | null;
  costUsd?: number;
  /** True when resultText contains TokenReply/kimi-k3's leaked raw XTML tool-call
   * format instead of a real tool call — see DGS-103.
   * offload-implementer's controller checks this to run the recovery step. */
  xtmlLeakDetected?: boolean;
}

export interface Runner {
  name: RunnerName;
  /**
   * Build the runner's dispatch config. `modelOverride`, when given, is used as
   * the model id verbatim (e.g. a Scripture stage resolved from the matrix),
   * bypassing role-based resolution; otherwise the model comes from `role`.
   */
  buildConfig(
    provider: GatewayProvider,
    role: OffloadRole,
    modelOverride?: string,
  ): Record<string, unknown>;
  parseResult(eventsFile: string): ParsedResult;
}
