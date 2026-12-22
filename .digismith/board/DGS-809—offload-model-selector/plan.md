# Per-Stage Model Selector for the Scripture — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use digismith:subagent-driven-development (recommended) or digismith:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Scripture a config-driven map from lifecycle stage to model (brain=Claude / muscle=open-weight) and route the offload Build dispatch through it.

**Architecture:** A data file (`standards/global/model-matrix.json`) shipped with the plugin is the single source of truth. A small pure module (`scripts/model-matrix.ts`) loads and validates it and answers `selectForStage(stage)`. The two offload runners resolve the Build model (`OffloadRole "task"`) through the selector instead of the hard-coded `provider.model(role)`.

**Tech Stack:** TypeScript (Node `--experimental-strip-types`), vitest, zero runtime dependencies (matrix is JSON, parsed with built-in `JSON.parse` — no YAML library).

## Global Constraints

- pnpm only for any install or script invocation.
- Zero new runtime dependencies. No `yaml`/`js-yaml`. Matrix is JSON.
- Test files are `*.test.ts`, run with `pnpm test` (vitest). Co-locate tests beside source, matching `scripts/providers/registry.test.ts`.
- No AI attribution in commit messages. Title-only conventional commits.
- Scope is **selector + matrix + Build wiring only**. Escalation, routing the other nine stages, and the kimi-k3.1-pro tool-call test are out of scope (follow-ups).
- Build default id is `moonshotai/kimi-k3.1-pro` (Jack's pick, 2026-12-21) — copy verbatim.

---

### Task 1: Matrix data file + selector module

**Files:**
- Create: `standards/global/model-matrix.json`
- Create: `scripts/model-matrix.ts`
- Test: `scripts/model-matrix.test.ts`

**Interfaces:**
- Consumes: nothing (pure module; reads one file).
- Produces:
  - `export type Tier = "brain" | "muscle"`
  - `export interface StageModel { tier: Tier; provider: string; model: string }`
  - `export function loadMatrix(path?: string): Record<string, StageModel>` — reads + validates; throws `Error` with a named message on a missing/malformed/invalid file.
  - `export function selectForStage(stage: string, path?: string): StageModel` — returns the stage's triple; throws on an unknown stage.
  - `export const MATRIX_PATH: string` — absolute default path to `standards/global/model-matrix.json`, resolved relative to this module.

- [ ] **Step 1: Create the matrix JSON**

Create `standards/global/model-matrix.json`:

```json
{
  "stages": {
    "shaping":       { "tier": "muscle", "provider": "tokenreply", "model": "gpt-5.6-luna" },
    "brainstorming": { "tier": "muscle", "provider": "tokenreply", "model": "gpt-6.2-astra" },
    "planning":      { "tier": "muscle", "provider": "tokenreply", "model": "gpt-6.1-sol" },
    "refinement":    { "tier": "brain",  "provider": "claude",     "model": "claude-opus-5-5" },
    "build":         { "tier": "muscle", "provider": "tokenreply", "model": "moonshotai/kimi-k3.1-pro" },
    "review":        { "tier": "brain",  "provider": "claude",     "model": "claude-opus-5-5" },
    "fixer":         { "tier": "brain",  "provider": "claude",     "model": "claude-sonnet-5-5" },
    "finishing":     { "tier": "muscle", "provider": "tokenreply", "model": "swe-2-flash" },
    "research":      { "tier": "muscle", "provider": "tokenreply", "model": "gpt-6.3-astra" },
    "orchestration": { "tier": "brain",  "provider": "claude",     "model": "claude-opus-5-5" }
  }
}
```

- [ ] **Step 2: Write the failing tests**

Create `scripts/model-matrix.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadMatrix, selectForStage, MATRIX_PATH } from "./model-matrix.ts";

function tmpMatrix(contents: string): string {
  const dir = mkdtempSync(join(tmpdir(), "mm-"));
  const p = join(dir, "model-matrix.json");
  writeFileSync(p, contents);
  return p;
}

describe("loadMatrix", () => {
  it("loads every stage from the shipped matrix", () => {
    const m = loadMatrix(MATRIX_PATH);
    const stages = Object.keys(m);
    expect(stages).toContain("build");
    expect(stages).toHaveLength(10);
    for (const s of stages) {
      expect(m[s].tier === "brain" || m[s].tier === "muscle").toBe(true);
      expect(m[s].provider.length).toBeGreaterThan(0);
      expect(m[s].model.length).toBeGreaterThan(0);
    }
  });

  it("enforces brain => claude", () => {
    const p = tmpMatrix(
      '{"stages":{"review":{"tier":"brain","provider":"tokenreply","model":"x"}}}',
    );
    expect(() => loadMatrix(p)).toThrow(/brain.*claude/i);
  });

  it("enforces muscle => not claude", () => {
    const p = tmpMatrix(
      '{"stages":{"build":{"tier":"muscle","provider":"claude","model":"x"}}}',
    );
    expect(() => loadMatrix(p)).toThrow(/muscle.*claude/i);
  });

  it("rejects an unknown tier", () => {
    const p = tmpMatrix('{"stages":{"build":{"tier":"spine","provider":"x","model":"y"}}}');
    expect(() => loadMatrix(p)).toThrow(/tier/i);
  });

  it("rejects a missing field", () => {
    const p = tmpMatrix('{"stages":{"build":{"tier":"muscle","provider":"tokenreply"}}}');
    expect(() => loadMatrix(p)).toThrow(/model/i);
  });

  it("throws a named error on malformed JSON", () => {
    const p = tmpMatrix("{ not json");
    expect(() => loadMatrix(p)).toThrow(/model-matrix.*parse/i);
  });

  it("throws a named error on a missing file", () => {
    expect(() => loadMatrix("/no/such/model-matrix.json")).toThrow(/model-matrix.*not found/i);
  });
});

describe("selectForStage", () => {
  it("returns the build triple from the shipped matrix", () => {
    const got = selectForStage("build", MATRIX_PATH);
    expect(got).toEqual({
      tier: "muscle",
      provider: "tokenreply",
      model: "moonshotai/kimi-k3.1-pro",
    });
  });

  it("throws on an unknown stage", () => {
    expect(() => selectForStage("buidl", MATRIX_PATH)).toThrow(/unknown stage.*buidl/i);
  });
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `pnpm test scripts/model-matrix.test.ts`
Expected: FAIL — `model-matrix.ts` does not exist / exports missing.

- [ ] **Step 4: Implement the selector**

Create `scripts/model-matrix.ts`:

```ts
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export type Tier = "brain" | "muscle";

export interface StageModel {
  tier: Tier;
  provider: string;
  model: string;
}

const HERE = dirname(fileURLToPath(import.meta.url));
export const MATRIX_PATH = join(HERE, "..", "standards", "global", "model-matrix.json");

function validateEntry(stage: string, raw: unknown): StageModel {
  if (typeof raw !== "object" || raw === null) {
    throw new Error(`model-matrix: stage "${stage}" is not an object`);
  }
  const { tier, provider, model } = raw as Record<string, unknown>;
  if (tier !== "brain" && tier !== "muscle") {
    throw new Error(`model-matrix: stage "${stage}" has an invalid tier ${JSON.stringify(tier)} (want brain|muscle)`);
  }
  if (typeof provider !== "string" || provider.length === 0) {
    throw new Error(`model-matrix: stage "${stage}" is missing provider`);
  }
  if (typeof model !== "string" || model.length === 0) {
    throw new Error(`model-matrix: stage "${stage}" is missing model`);
  }
  if (tier === "brain" && provider !== "claude") {
    throw new Error(`model-matrix: stage "${stage}" is brain but provider is "${provider}" (brain must be claude)`);
  }
  if (tier === "muscle" && provider === "claude") {
    throw new Error(`model-matrix: stage "${stage}" is muscle but provider is claude (muscle must not be claude)`);
  }
  return { tier, provider, model };
}

export function loadMatrix(path: string = MATRIX_PATH): Record<string, StageModel> {
  if (!existsSync(path)) {
    throw new Error(`model-matrix: file not found at ${path}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf-8"));
  } catch (err) {
    throw new Error(`model-matrix: could not parse ${path} (${err instanceof Error ? err.message : String(err)})`);
  }
  const stages = (parsed as { stages?: unknown })?.stages;
  if (typeof stages !== "object" || stages === null) {
    throw new Error(`model-matrix: ${path} has no "stages" object`);
  }
  const out: Record<string, StageModel> = {};
  for (const [stage, raw] of Object.entries(stages as Record<string, unknown>)) {
    out[stage] = validateEntry(stage, raw);
  }
  return out;
}

export function selectForStage(stage: string, path: string = MATRIX_PATH): StageModel {
  const matrix = loadMatrix(path);
  const entry = matrix[stage];
  if (!entry) {
    throw new Error(`model-matrix: unknown stage "${stage}"`);
  }
  return entry;
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `pnpm test scripts/model-matrix.test.ts`
Expected: PASS (all cases).

- [ ] **Step 6: Commit**

```bash
git add standards/global/model-matrix.json scripts/model-matrix.ts scripts/model-matrix.test.ts
git commit -m "feat(scripture): model matrix + per-stage selector (DGS-809)"
```

---

### Task 2: Route the Build offload dispatch through the selector

**Files:**
- Modify: `scripts/runners/claude-code.ts:49-51` (the `buildConfig` method)
- Modify: `scripts/runners/opencode.ts:37-38` (the `buildConfig` method)
- Create: `scripts/runners/resolve-model.ts` (shared role→model resolution)
- Test: `scripts/runners/resolve-model.test.ts`

**Interfaces:**
- Consumes: `selectForStage` from `scripts/model-matrix.ts` (Task 1); `GatewayProvider`, `OffloadRole` from `scripts/providers/types.ts`.
- Produces:
  - `export function resolveModelForRole(provider: GatewayProvider, role: OffloadRole, path?: string): string`
    — for role `"task"`, returns `selectForStage("build").model` and asserts the resolved tier is `muscle` (a brain-tier Build is a config error — throws). For role `"mechanical"`, returns `provider.model(role)` unchanged (out of scope for the matrix).

- [ ] **Step 1: Write the failing test**

Create `scripts/runners/resolve-model.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { resolveModelForRole } from "./resolve-model.ts";
import type { GatewayProvider } from "../providers/types.ts";

const fakeProvider: GatewayProvider = {
  name: "tokenreply",
  displayName: "TokenReply",
  baseUrl: "https://example/v1",
  credentialEnv: "TOKENREPLY_API_KEY",
  contextWindow: 200000,
  model: (role) => (role === "mechanical" ? "mech-model" : "legacy-task-model"),
  supportsRunner: ["claude-code", "opencode"],
};

describe("resolveModelForRole", () => {
  it("resolves role=task through the Build matrix entry", () => {
    expect(resolveModelForRole(fakeProvider, "task")).toBe("moonshotai/kimi-k3.1-pro");
  });

  it("leaves role=mechanical on the provider's own model", () => {
    expect(resolveModelForRole(fakeProvider, "mechanical")).toBe("mech-model");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm test scripts/runners/resolve-model.test.ts`
Expected: FAIL — `resolve-model.ts` does not exist.

- [ ] **Step 3: Implement the resolver**

Create `scripts/runners/resolve-model.ts`:

```ts
import type { GatewayProvider, OffloadRole } from "../providers/types.ts";
import { selectForStage } from "../model-matrix.ts";

export function resolveModelForRole(
  provider: GatewayProvider,
  role: OffloadRole,
  path?: string,
): string {
  if (role === "task") {
    const entry = selectForStage("build", path);
    if (entry.tier !== "muscle") {
      throw new Error(`model-matrix: build stage resolved to tier "${entry.tier}" but offload needs muscle`);
    }
    return entry.model;
  }
  return provider.model(role);
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm test scripts/runners/resolve-model.test.ts`
Expected: PASS.

- [ ] **Step 5: Wire claude-code runner**

In `scripts/runners/claude-code.ts`, add at the top with the other imports:

```ts
import { resolveModelForRole } from "./resolve-model.ts";
```

Replace the `buildConfig` body (line ~50):

```ts
  buildConfig(provider: GatewayProvider, role: OffloadRole) {
    return { baseUrl: provider.baseUrl, credentialEnv: provider.credentialEnv, model: resolveModelForRole(provider, role) };
  },
```

- [ ] **Step 6: Wire opencode runner**

In `scripts/runners/opencode.ts`, add the import:

```ts
import { resolveModelForRole } from "./resolve-model.ts";
```

In `buildOpencodeProviderBlock`, replace the one use of `provider.model(role)` with `resolveModelForRole(provider, role)`. (Read the function first; keep every other line of the returned block unchanged — only the model value changes.)

- [ ] **Step 7: Run the runner tests to verify nothing broke**

Run: `pnpm test scripts/runners/`
Expected: PASS. If `claude-code.test.ts` or `opencode.test.ts` asserted the old `provider.model("task")` value for a task dispatch, update that expectation to `moonshotai/kimi-k3.1-pro` (the matrix Build value) — the model source moved, the behaviour is intended.

- [ ] **Step 8: Run the full suite**

Run: `pnpm test`
Expected: PASS (whole repo).

- [ ] **Step 9: Commit**

```bash
git add scripts/runners/resolve-model.ts scripts/runners/resolve-model.test.ts scripts/runners/claude-code.ts scripts/runners/opencode.ts
git commit -m "feat(offload): route Build dispatch model through the Scripture selector (DGS-809)"
```

---

## Self-Review

**Spec coverage:**
- Matrix file shipped with the Scripture → Task 1, Step 1 (`standards/global/model-matrix.json`).
- Selector `loadMatrix`/`selectForStage` with validation + unknown-stage throw + malformed-file error → Task 1.
- Brain⇒claude / muscle⇒not-claude invariants → Task 1, `validateEntry`.
- Wire offload Build dispatch, brain guard, retire stale `kimi-k3` → Task 2 (`resolveModelForRole` + both runners; the matrix's `moonshotai/kimi-k3.1-pro` supersedes the provider's `kimi-k3`).
- Out of scope (escalation, other stages, k3 tool-call test, pricing) → not planned, as intended.

**Placeholder scan:** none — every step has real file paths and code.

**Type consistency:** `StageModel`/`Tier`/`selectForStage` defined in Task 1 and consumed with the same names in Task 2; `resolveModelForRole(provider, role, path?)` signature matches between its test, its implementation, and both runner call sites.

**Note for execution (the "first real test"):** the selector does not exist until Task 1 lands, so the first build of DGS-809 itself cannot yet route through it (bootstrap). Running DGS-809's own Build on an open-weight muscle is an execution-time choice for Jack once Task 1 is in. Attended run: stop at each task's review checkpoint for Jack.
