// Turns Claude Code telemetry events into the benchmark metrics Jack asked for (DGS-815).
// Every model runs in the same tool, so every number here is measured the same way.

import { costFromPricing } from "../../packages/cli/src/tokens/prices/cost.ts";
import { benchmarkModel } from "./models.ts";

/** One telemetry log record, flattened to its attributes. Numbers can arrive as strings. */
export type TelemetryEvent = Record<string, unknown>;

export const ATTEMPT_KINDS = ["first", "retry", "review-fix", "rescue", "proofread", "provider-down"] as const;
export type AttemptKind = (typeof ATTEMPT_KINDS)[number];

export interface TokenTotals { input: number; cachedInput: number; cacheWrite: number; output: number }

export interface AttemptInput {
  model: string;
  effort: string;
  kind: AttemptKind;
  events: TelemetryEvent[];
  wallMs: number;
  finished: boolean;
  /** The window Claude Code reported, used when the model table has none. */
  reportedWindow?: number;
}

export interface AttemptMetrics {
  kind: AttemptKind;
  finished: boolean;
  totalSeconds: number;
  requests: number;
  averageResponseSeconds: number | null;
  slowestResponseSeconds: number | null;
  toolCalls: number;
  toolFailures: number;
  tokens: TokenTotals;
  /** At list price, to compare models. */
  priceUsd: number | null;
  /** What we are really charged for it. Null for a Claude seat, which is not paid per request. */
  billedUsd?: number | null;
  /** The first prompt: the tool's own instructions plus the brief, before the model read anything. */
  startContextTokens?: number | null;
  peakContextTokens: number | null;
  peakContextShare: number | null;
  compactions: number;
  providerErrors: number;
  servedModels: string[];
  effortMismatch: boolean;
}

export interface HiddenTests { passed: number; total: number }

const num = (v: unknown): number => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};
const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

function requestTokens(e: TelemetryEvent, cacheInsideInput: boolean): TokenTotals & { write5m: number; write1h: number } {
  const cachedInput = num(e.cache_read_tokens);
  const input = num(e.input_tokens);
  const write5m = num(e.cache_creation_5m_tokens);
  const write1h = num(e.cache_creation_1h_tokens);
  return {
    // TokenReply counts cached tokens inside its input number; Anthropic does not.
    input: cacheInsideInput ? Math.max(0, input - cachedInput) : input,
    cachedInput, cacheWrite: write5m + write1h, output: num(e.output_tokens), write5m, write1h,
  };
}

/** The list price of the requests so far, or null when there are none or the model has no price. */
export function priceUsd(model: string, events: TelemetryEvent[]): number | null {
  const { price, provider } = benchmarkModel(model);
  const requests = events.filter((e) => e["event.name"] === "api_request");
  if (!price || requests.length === 0) return null;
  // Priced request by request: a long prompt can fall in a dearer tier.
  return sum(requests.map((e) => requestTokens(e, provider === "tokenreply")).map((u) => costFromPricing(price, {
    inputTokens: u.input, outputTokens: u.output, cacheReadTokens: u.cachedInput,
    cacheWrite5mTokens: u.write5m, cacheWrite1hTokens: u.write1h,
  })));
}

export function billedUsd(model: string, listPrice: number | null): number | null {
  const { provider, billedRate = 1 } = benchmarkModel(model);
  return provider === "seat" || listPrice === null ? null : listPrice * billedRate;
}

export function summarizeAttempt(a: AttemptInput): AttemptMetrics {
  const named = (name: string) => a.events.filter((e) => e["event.name"] === name);
  const info = benchmarkModel(a.model);
  const requests = named("api_request");
  const tools = named("tool_result");
  const usage = requests.map((e) => requestTokens(e, info.provider === "tokenreply"));
  const seconds = requests.map((e) => num(e.duration_ms) / 1000);
  const prompts = usage.map((u) => u.input + u.cachedInput + u.cacheWrite);
  const peak = prompts.length ? Math.max(...prompts) : null;
  const window = info.contextWindow ?? a.reportedWindow;
  const listPrice = priceUsd(a.model, a.events);

  return {
    kind: a.kind,
    finished: a.finished,
    totalSeconds: a.wallMs / 1000,
    requests: requests.length,
    averageResponseSeconds: seconds.length ? sum(seconds) / seconds.length : null,
    slowestResponseSeconds: seconds.length ? Math.max(...seconds) : null,
    toolCalls: tools.length,
    toolFailures: tools.filter((e) => String(e.success) !== "true").length,
    tokens: {
      input: sum(usage.map((u) => u.input)),
      cachedInput: sum(usage.map((u) => u.cachedInput)),
      cacheWrite: sum(usage.map((u) => u.cacheWrite)),
      output: sum(usage.map((u) => u.output)),
    },
    priceUsd: listPrice,
    billedUsd: billedUsd(a.model, listPrice),
    startContextTokens: prompts[0] ?? null,
    peakContextTokens: peak,
    peakContextShare: peak !== null && window ? peak / window : null,
    compactions: named("compaction").length,
    providerErrors: named("api_error").length,
    servedModels: [...new Set(requests.map((e) => String(e.model)))],
    effortMismatch: requests.some((e) => e.effort !== a.effort),
  };
}

// A provider outage is not the model's fault, and every model gets the same planned proofread pass.
const NOT_COUNTED: AttemptKind[] = ["provider-down", "proofread"];

/** 100 divided by the number of attempts it took. */
export function confidenceScore(kinds: AttemptKind[], finished: boolean): number {
  const counted = kinds.filter((k) => !NOT_COUNTED.includes(k)).length;
  return finished && counted > 0 ? Math.round(100 / counted) : 0;
}

export function summarizeRun(attempts: AttemptMetrics[], hidden: HiddenTests | null) {
  const total = (pick: (a: AttemptMetrics) => number) => sum(attempts.map(pick));
  const max = (pick: (a: AttemptMetrics) => number | null) => {
    const xs = attempts.map(pick).filter((x) => x !== null);
    return xs.length ? Math.max(...xs) : null;
  };
  const finished = attempts.at(-1)?.finished ?? false;
  const requests = total((a) => a.requests);
  return {
    accuracyPercent: hidden && hidden.total > 0 ? (100 * hidden.passed) / hidden.total : null,
    confidenceScore: confidenceScore(attempts.map((a) => a.kind), finished),
    finished,
    priceUsd: attempts.length && attempts.every((a) => a.priceUsd !== null) ? total((a) => a.priceUsd ?? 0) : null,
    billedUsd: attempts.length && attempts.every((a) => typeof a.billedUsd === "number") ? total((a) => a.billedUsd ?? 0) : null,
    totalMinutes: total((a) => a.totalSeconds) / 60,
    requests,
    averageResponseSeconds: requests ? total((a) => (a.averageResponseSeconds ?? 0) * a.requests) / requests : null,
    slowestResponseSeconds: max((a) => a.slowestResponseSeconds),
    toolCalls: total((a) => a.toolCalls),
    toolFailures: total((a) => a.toolFailures),
    tokens: {
      input: total((a) => a.tokens.input),
      cachedInput: total((a) => a.tokens.cachedInput),
      cacheWrite: total((a) => a.tokens.cacheWrite),
      output: total((a) => a.tokens.output),
    },
    peakContextTokens: max((a) => a.peakContextTokens),
    peakContextShare: max((a) => a.peakContextShare),
    compactions: total((a) => a.compactions),
    providerErrors: total((a) => a.providerErrors),
  };
}
