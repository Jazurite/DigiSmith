// The models the benchmark (DGS-815) can run: who serves them, their list price and window.

import { resolveAnthropicPrice } from "../../packages/cli/src/tokens/prices/cost.ts";
import type { PricingEntry } from "../../packages/cli/src/tokens/prices/types.ts";

export interface BenchmarkModel {
  /** seat = Claude on a subscription seat; tokenreply = everything else. */
  provider: "seat" | "tokenreply";
  price?: PricingEntry;
  /** The part of the list price that we are really charged. Left out = the full list price. */
  billedRate?: number;
  contextWindow?: number;
}

const price = (inputPricePerMillion: number, cacheReadPricePerMillion: number, outputPricePerMillion: number): PricingEntry =>
  ({ inputPricePerMillion, cacheReadPricePerMillion, outputPricePerMillion });

// USD per million tokens, worked out from the ratios in https://api.tokenreply.com/api/pricing,
// read 2026-12-22 (ratio 1 = 2 USD input). The real charge can differ by provider group.
// The windows are the ones TokenReply or the vendor states; none stated = left out.
export const TOKENREPLY_PRICES_VERSION = "2026-12-22";
const tokenreplyModels: Record<string, Omit<BenchmarkModel, "provider">> = {
  "kimi-k3.1-pro": { price: price(2, 0.2, 10), contextWindow: 1_000_000 },
  // Group gpt-special. TokenReply can also serve this model at the full price (group default).
  "gpt-6.2-sol": { price: price(2, 0.1, 10), billedRate: 0.1 },
  // Free with the Plus plan, with a daily number of requests: 50 at 3 per minute, and 100.
  "gpt-6.1-terra-plus-free": { price: price(1, 0.05, 5), billedRate: 0, contextWindow: 1_050_000 },
  "swe-2-flash": { price: price(0, 0, 0), billedRate: 0 },
  "gpt-6.3-astra": { price: price(8, 0.4, 40) },
  "gpt-6-luna": { price: price(0.1, 0.01, 0.5) },
  "glm-5.4": { price: price(1.4, 0.26, 4.4) },
  "deepseek-v4-pro": { price: price(1.32, 0.044, 3.96), contextWindow: 1_000_000 },
};

// Not in the shared price table yet. From https://platform.claude.com/docs/en/about-claude/pricing, read 2026-12-23.
const claudePrice = (inputPricePerMillion: number, cacheReadPricePerMillion: number, outputPricePerMillion: number): PricingEntry =>
  ({ ...price(inputPricePerMillion, cacheReadPricePerMillion, outputPricePerMillion), cacheWrite5mPricePerMillion: inputPricePerMillion * 1.25, cacheWrite1hPricePerMillion: inputPricePerMillion * 2 });
const newClaudePrices: Record<string, PricingEntry | undefined> = {
  "claude-sonnet-5-6": claudePrice(2, 0.1, 10),
  "claude-fable-5-2": claudePrice(8, 0.2, 40),
};

export function benchmarkModel(model: string): BenchmarkModel {
  if (model.startsWith("claude-")) return { provider: "seat", price: resolveAnthropicPrice(model) ?? newClaudePrices[model] };
  return { provider: "tokenreply", ...(Object.hasOwn(tokenreplyModels, model) ? tokenreplyModels[model] : {}) };
}
