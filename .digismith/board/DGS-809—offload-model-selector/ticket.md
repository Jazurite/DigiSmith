# DGS-809: Per-stage model selector for the Scripture (brain/muscle routing)

**Key:** DGS-809
**Tracking:** local only (no ClickUp — local-first). Epic: Development Procedures (DGS-740). Scripture model policy.
**Filed:** 2026-12-21 by DigiSmith Maestro, on Jack's "file the selector build".
**Status:** backlog (not started — awaits Jack's "start 809").

## Why

The Scripture should route each lifecycle stage to a chosen model: Claude on the
brain lanes (judgment/gates/mess-fixing), open-weight on the muscle lanes (the
labour), per `project_model-policy-openweight-claude-lastline`. Today this is
impossible: `scripts/providers/tokenreply.ts` hard-codes `model(role)` to
`kimi-k2.7` (general) / `kimi-k3` (mechanical), and `offload-implementer` has
**no per-task model-override mechanism**. Nothing in the matrix is configurable
until a selector exists. This is Scripture gap #1 — the gate the whole model
policy waits on.

## What it asks for

A config-driven selector that maps each Scripture stage/role to a model id (and
provider), read at dispatch time, so a stage's model can be set without code
changes.

1. A model-matrix config (profile or a dedicated file) expressing the brain/muscle
   table: stage/role → model id → provider → tier (brain|muscle).
2. Thread a resolved model id through `offload-implementer` to the runner's
   `--model` on each dispatch (today it can't take a per-task override).
3. Fix the stale ids: `kimi-k3` is gone from TokenReply's live catalog → use
   `moonshotai/kimi-k3.1-pro`; keep `kimi-k2.7-code` / `swe-2-flash` as the
   code-tuned muscle options.
4. Brain lanes (Refiner, Reviewer, Fixer, Orchestration) resolve to Claude ids and
   never route to open-weight.

## The brain/muscle matrix to encode (draft, Jack 2026-12-21)

| Stage | Role | Model | Tier |
|---|---|---|---|
| Intake & Shaping | shaping | gpt-5.6-luna / deepseek-v4-flash | muscle |
| Brainstorm & Design | brainstorming | gpt-6.2-astra / glm-5.4 | muscle |
| Planning | writing-plans | gpt-6.1-sol / deepseek-v4-pro | muscle |
| Refinement | refiner | claude-opus-5-5 | brain |
| Build | builder | kimi-k3.1-pro (test first) / kimi-k2.7-code | muscle |
| Review | reviewer | claude-opus-5-5 | brain |
| Fixer | fixer | claude-sonnet-5-5 | brain |
| Verify & Finish | finishing | swe-2-flash / deepseek-v4-flash | muscle |
| Research / Study | researcher | gpt-6.3-astra | muscle |
| Orchestration | maestro/director | claude-opus-5-5 | brain |

## Out of scope (follow-ups)

- Escalation wiring ("muscle lane fails → climb to Claude, the last line") — a
  separate ticket once the selector lands.
- A tool-call verification of `moonshotai/kimi-k3.1-pro` vs `kimi-k2.7-code` for
  the Builder lane — do before trusting k3 on the most tool-heavy role.
- Cost-ranking the muscle lanes from TokenReply's pricing page (the `/v1/models`
  API carries no pricing).

## Done when

A stage's model can be set in the model-matrix config and an `offload-implementer`
dispatch for that stage runs on the configured model id (verified on one muscle
lane end-to-end), with brain lanes pinned to Claude. TDD, pnpm only, no AI
attribution in commits.
