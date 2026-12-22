# DGS-810: Build model fallback — Plan

Attended/inline with Jack. TDD, pnpm, repo `*.test.ts`. Follows DGS-809.

- **Task 1 — Matrix fallback field.** `StageModel.fallback?: string`; validate
  non-empty when present. Build entry primary `kimi-k3.1-pro`, fallback
  `kimi-k2.7-code`. Tests in `scripts/model-matrix.test.ts`.
- **Task 2 — Probe-then-pick resolver.** `pickBuildModel(probe, path?)` returns
  primary when the injected probe resolves true, else the fallback; `tokenReplyProbe`
  is the default (1-token completion, ~10s timeout). Tests with an injected probe in
  `scripts/runners/resolve-model.test.ts`. Keep `resolveModelForRole` (sync, primary).
- **Task 3 — CLI.** `scripts/pick-build-model.ts` prints the live-chosen model id to
  stdout (note to stderr); needs the provider credential in env.
- **Task 4 — Wire the skill.** `offload-implementer` runs the CLI before a claude-code
  Build dispatch and uses its stdout as `--model`; non-zero exit keeps print-config's model.
- **Task 5 — Update DGS-809 test expectations** (`claude-code.test.ts`,
  `print-config.test.ts`) to the new primary id. Full suite green, merge + bump + push.
