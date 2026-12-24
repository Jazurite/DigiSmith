import { describe, expect, it } from "vitest";
import { confidenceScore, summarizeAttempt, summarizeRun, type AttemptKind, type TelemetryEvent } from "./metrics.ts";

const request = (over: TelemetryEvent = {}): TelemetryEvent => ({
  "event.name": "api_request", model: "kimi-k3.1-pro", effort: "high", input_tokens: 1000, output_tokens: 100,
  cache_read_tokens: 0, cache_creation_5m_tokens: 0, cache_creation_1h_tokens: 0, duration_ms: 2000, ...over,
});
const tool = (success: string): TelemetryEvent => ({ "event.name": "tool_result", tool_name: "Read", success });
const attempt = (events: TelemetryEvent[], over = {}) =>
  summarizeAttempt({ model: "kimi-k3.1-pro", effort: "high", kind: "first", events, wallMs: 60_000, finished: true, ...over });

describe("summarizeAttempt", () => {
  it("averages response time over requests and keeps the slowest", () => {
    const a = attempt([request({ duration_ms: 2000 }), request({ duration_ms: 6000 })]);
    expect(a.requests).toBe(2);
    expect(a.averageResponseSeconds).toBe(4);
    expect(a.slowestResponseSeconds).toBe(6);
  });

  it("counts tool calls and the failed ones", () => {
    const a = attempt([request(), tool("true"), tool("false"), tool("true")]);
    expect(a.toolCalls).toBe(3);
    expect(a.toolFailures).toBe(1);
  });

  it("takes cached tokens out of TokenReply's input count, which includes them", () => {
    const a = attempt([request({ input_tokens: 13_288, cache_read_tokens: 13_093, output_tokens: 18 })]);
    expect(a.tokens).toEqual({ input: 195, cachedInput: 13_093, cacheWrite: 0, output: 18 });
    expect(a.peakContextTokens).toBe(13_288);
    expect(a.priceUsd).toBeCloseTo((195 * 2 + 13_093 * 0.2 + 18 * 10) / 1e6, 10);
  });

  it("leaves Claude's input count alone and prices cache writes", () => {
    const a = attempt(
      [request({ model: "claude-sonnet-5-5", input_tokens: 2, cache_read_tokens: 12_514, cache_creation_1h_tokens: 6235, output_tokens: 141 })],
      { model: "claude-sonnet-5-5" },
    );
    expect(a.tokens).toEqual({ input: 2, cachedInput: 12_514, cacheWrite: 6235, output: 141 });
    expect(a.peakContextTokens).toBe(18_751);
    expect(a.priceUsd).toBeCloseTo(0.0276054, 7); // Claude Code's own figure for this real request
  });

  it("reads numbers that telemetry sends as strings", () => {
    expect(attempt([request({ duration_ms: "3000", output_tokens: "7" })])).toMatchObject({ averageResponseSeconds: 3, tokens: { output: 7 } });
  });

  it("reports the largest prompt as a share of the model's window", () => {
    const a = attempt([request({ input_tokens: 250_000 }), request({ input_tokens: 100_000 })]);
    expect(a.peakContextTokens).toBe(250_000);
    expect(a.peakContextShare).toBeCloseTo(0.25, 5);
  });

  it("counts compactions and provider errors, and lists the models that answered", () => {
    const a = attempt([request({ model: "moonshotai/kimi-k3.1-pro" }), { "event.name": "compaction" }, { "event.name": "api_error" }]);
    expect(a).toMatchObject({ compactions: 1, providerErrors: 1, servedModels: ["moonshotai/kimi-k3.1-pro"] });
  });

  it("flags a request that did not run at the asked effort", () => {
    expect(attempt([request({ effort: "medium" })]).effortMismatch).toBe(true);
    expect(attempt([request()]).effortMismatch).toBe(false);
  });

  it("gives null, not zero, when there were no requests or no known price", () => {
    expect(attempt([])).toMatchObject({ averageResponseSeconds: null, slowestResponseSeconds: null, priceUsd: null, peakContextTokens: null });
    expect(attempt([request()], { model: "some-unknown-model" })).toMatchObject({ priceUsd: null, peakContextShare: null });
  });
});

describe("confidenceScore", () => {
  const kinds = (...k: AttemptKind[]) => k;
  it("is 100 on the first try, 50 on two attempts, 33 on three", () => {
    expect(confidenceScore(kinds("first"), true)).toBe(100);
    expect(confidenceScore(kinds("first", "retry"), true)).toBe(50);
    expect(confidenceScore(kinds("first", "review-fix", "rescue"), true)).toBe(33);
  });
  it("does not count a retry caused by the provider being down", () => {
    expect(confidenceScore(kinds("first", "provider-down"), true)).toBe(100);
  });
  it("does not count the planned proofread pass", () => {
    expect(confidenceScore(kinds("first", "proofread"), true)).toBe(100);
    expect(confidenceScore(kinds("first", "retry", "proofread"), true)).toBe(50);
  });
  it("is 0 when the run never finished", () => {
    expect(confidenceScore(kinds("first"), false)).toBe(0);
  });
});

describe("summarizeRun", () => {
  it("adds up attempts and weights response time by request", () => {
    const run = summarizeRun([
      attempt([request({ duration_ms: 2000 })], { finished: false }),
      attempt([request({ duration_ms: 4000 }), request({ duration_ms: 6000 })], { kind: "retry" }),
    ], { passed: 9, total: 12 });
    expect(run).toMatchObject({
      accuracyPercent: 75, confidenceScore: 50, finished: true, totalMinutes: 2, requests: 3,
      averageResponseSeconds: 4, slowestResponseSeconds: 6,
    });
    expect(run.priceUsd).toBeCloseTo(3 * (1000 * 2 + 100 * 10) / 1e6, 10);
  });
  it("leaves accuracy empty until hidden tests are scored", () => {
    expect(summarizeRun([attempt([request()])], null).accuracyPercent).toBeNull();
  });
  it("has no total price when one attempt has no price", () => {
    expect(summarizeRun([attempt([request()]), attempt([], { kind: "retry" })], null).priceUsd).toBeNull();
  });
});
