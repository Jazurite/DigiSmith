# DGS-810: Build model fallback — Report

**Done:** 2026-12-22, attended with Jack. Branch `DGS-810__build-model-fallback`.

## What shipped

- Matrix Build entry: primary `kimi-k3.1-pro`, fallback `kimi-k2.7-code`
  (`standards/global/model-matrix.json`). `StageModel.fallback?` with validation.
- `pickBuildModel(probe, path?)` + `tokenReplyProbe(baseUrl, apiKey, timeoutMs)`
  in `scripts/runners/resolve-model.ts`: probe the primary, use it when live, else the
  fallback. `resolveModelForRole` unchanged (returns the primary for config output).
- `scripts/pick-build-model.ts` CLI: prints the live-chosen model id.
- `offload-implementer` runs the CLI before a claude-code Build dispatch.

## Why fallback was needed (live proof findings)

The DGS-809 seed id `moonshotai/kimi-k3.1-pro` is a dead TokenReply route — **0%
availability, 75s timeout** (confirmed: `gpt-5.6-luna` PONG 2.7s and `kimi-k2.7` PONG
1.35s through the same endpoint, `moonshotai/kimi-k3.1-pro` HTTP 000 at 75s). TokenReply's
dashboard shows `kimi-k3.1-pro` at ~57% and `kimi-k2.7-code` at 100%. Because the primary
is frequently down, a pre-dispatch probe (not a hang-then-retry) was the right mechanism.

## Proof

- Selector/probe tests: `model-matrix` 11, `resolve-model` 7, `claude-code` 10,
  `print-config` 10 — all green. Full suite **358 files / 5979 tests** passed.
- CLI live: probed `kimi-k3.1-pro`, found it up, printed `kimi-k3.1-pro`.
- End-to-end live: a real offloaded build on `kimi-k3.1-pro` via the Agentic Bridge →
  TokenReply wrote `reverse.mjs` + `reverse.test.mjs`, replied `DONE`; `node --test` → 1 pass.

## Follow-ups (not built)

- Route the other nine Scripture stages through the matrix (only Build is wired).
- Fallback for the other muscle stages if their models prove unreliable.
- Cache the probe result briefly so back-to-back dispatches don't each ping.
