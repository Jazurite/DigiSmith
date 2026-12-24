# DGS-810: Build model fallback (probe-then-pick)

**Key:** DGS-810
**Tracking:** local only (no ClickUp). Follows DGS-809. Scripture model policy.
**Filed:** 2026-12-22 by DigiSmith Maestro, on Jack's "kimi k3 pro with k2.7 code fallback".
**Status:** in progress (attended build with Jack).

## Why

The live proof of DGS-809 found that the seeded Build model `moonshotai/kimi-k3.1-pro`
is a dead TokenReply route (0% availability, 75s timeouts). Jack's decision: Build uses
`kimi-k3.1-pro` (the ~57%-available id) as **primary**, with `kimi-k2.7-code` (100%) as
**fallback**. Because the primary is frequently down, the switch must be **probe-then-pick**
(ping the primary before a build; if down, use the fallback) rather than a 75s hang-then-retry.

## What it does

1. Matrix Build entry gains a `fallback` id. Primary = `kimi-k3.1-pro`, fallback = `kimi-k2.7-code`.
2. The selector carries the fallback (`StageModel.fallback?`).
3. A `pickBuildModel(probe)` resolver: probe the primary; healthy → primary; else → fallback.
   The probe is injectable (tested without network); the default pings TokenReply
   `/chat/completions` with `max_tokens: 1` and a short timeout.
4. A `scripts/pick-build-model.ts` CLI prints the live-chosen model id for the dispatch to use.
5. `offload-implementer` uses the CLI to choose the Build model before dispatching.

## Done when

`pick-build-model` returns `kimi-k3.1-pro` when it is up and `kimi-k2.7-code` when it is down,
proven with an injected probe in tests and live against TokenReply. TDD, pnpm, no AI attribution.
