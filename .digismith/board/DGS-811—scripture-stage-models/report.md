# DGS-811: Scripture stage models — Report

**Done:** 2026-12-22, attended with Jack. Branch `DGS-811__scripture-stage-models`.

## What shipped

- **Matrix finalized** (`standards/global/model-matrix.json`): primary + validated
  fallback for every muscle stage. Brain stages stay Claude (no fallback):

  | Stage | Tier | Primary | Fallback |
  |---|---|---|---|
  | shaping | muscle | gpt-5.6-luna | deepseek-v4-flash |
  | brainstorming | muscle | gpt-6.2-astra | gpt-6-astra |
  | planning | muscle | gpt-6.1-sol | deepseek-v4-pro |
  | refinement | brain | claude-opus-5-5 | — |
  | build | muscle | kimi-k3.1-pro | kimi-k2.7-code |
  | review | brain | claude-opus-5-5 | — |
  | fixer | brain | claude-sonnet-5-5 | — |
  | finishing | muscle | swe-2-flash | swe-1-6 |
  | research | muscle | gpt-6.3-astra | gemini-3.8-flash |
  | orchestration | brain | claude-opus-5-5 | — |

- **Picker generalized**: `pickStageModel(stage, probe, path?)` in
  `scripts/runners/resolve-model.ts`; `pickBuildModel` is now a wrapper over it.
  `StageModelChoice` (with a `BuildModelChoice` alias for compat).

## Proof

- Every primary and fallback id probed **HTTP 200** live on TokenReply (2026-12-22):
  gpt-6.2-astra 2.3s, gpt-6.1-sol 2.6s, swe-2-flash 1.5s, gpt-6.3-astra 3.5s,
  gpt-6-astra 4.3s, gpt-6-sol 2.4s, swe-1-6 1.1s, deepseek-v4-flash 1.8s,
  glm-5.4 6.3s, gemini-3.8-flash 2.9s, deepseek-v4-pro 2.3s (plus gpt-5.6-luna and
  kimi-k3.1-pro already proven in DGS-810).
- Tests: `model-matrix` 12, `resolve-model` 12 (incl. pickStageModel for any muscle
  stage, brain-stage rejection, build wrapper), `claude-code` 10, `print-config` 10.
  Full suite green.

## Remaining work (separate tickets)

- **No dispatch seam** for non-Build stages: only Build (role `task`) routes through
  the matrix. Each remaining muscle stage needs a dispatch to its model — a per-stage
  build. Suggested first: `research` and `finishing` (clear, non-attended muscle).
- The attended stages (shaping, brainstorming, planning) need a design decision on
  whether/how they offload before wiring.
- Follow-up: only probe when a primary is known-flaky, to avoid ~2-3s probe latency on
  healthy stages.
