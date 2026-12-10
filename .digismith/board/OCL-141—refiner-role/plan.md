# OCL-141 plan: the Refiner role card

Written 2026-11-25 20:25 UTC+7 [13:25 UTC]. Spec: `spec.md` in this folder. Docs and test text only; the one code change is a text change in the refine order.

> **For the Builder:** use `digismith:subagent-driven-development` in role mode (`DIGISMITH_REVIEW_MODE=role`). The Builder never starts a review: it reports `STOP: task-review-ready <pack>` and a conductor starts the Reviewer. Each task below is one commit, so each task review has a small diff. The ticket key for `dg reviewer pack` is `OCL-141` (the `ticket:` line of `pack.md`). `--spec` is `spec.md` of this folder.

**Goal:** one Refiner role card and one brief hold every refining step. The Director starts a Refiner, runs the refine gate and points to the card. `skills/director/refine-brief.md` is retired.

**Architecture:** `skills/refiner/` mirrors `skills/reviewer/` (a card `SKILL.md` and a template `brief.md`). A new test file `scripts/refiner-skill.test.ts` guards both. The Director card, the refine order text and the tests that read the old brief change to point to the new card.

**Tech stack:** Markdown, TypeScript (vitest). pnpm only.

## Authority (Jack's decision needed before the gate passes)

This plan changes files that belong to the Director's authority: the Director card, the retired brief, the refine code and its tests. The exact paths are in the table below. The refinement gate refuses a plan that names them until Jack adds the line `Authority change approved by Jack: <date>: <paths>` to the ticket description. The Refiner writes no such line.

| Path changed by this plan | Task |
|---|---|
| `skills/director/SKILL.md` | 2 |
| `skills/director/refine-brief.md` (retired) | 2 |
| `packages/cli/src/autonomous/director/card.test.ts` | 2 |
| `packages/cli/src/autonomous/director/refine.ts` | 3 |
| `packages/cli/src/autonomous/director/refine.test.ts` | 3 |
| `packages/cli/src/autonomous/director/command.ts` | 3 |

## Build tickets

One build ticket: **OCL-141 itself**, Tasks 1 to 4 in order. No child ticket.

| # | Title | Tasks | Size | Depends on |
|---|---|---|---|---|
| OCL-141 | Refiner role card and brief; retire the Director's refine brief | 1 to 4 | M | none to start; Jack's authority line before `to do` |

Why one ticket and no split:
- Task 2 and Task 3 need the card of Task 1 to exist, so they cannot run beside it.
- Four small commits, one merge, one whole-branch review. A split would add merges and no time.

Not part of this ticket: see `spec.md`, "Not part of this ticket".

## Ranking

One ticket. DGS-764 (Guide: refine a ticket) waits on it.

## Definition of Ready

- [x] Spec written: `spec.md`. Every design question is decided in it
- [x] Plan written: this file. Each task has its text or test code, its commands and its expected result
- [x] No open blocker found on the ticket; Mode is not Manual (read from the order)
- [ ] The plan names authority paths (table above): Jack's written line on the ticket description
- [x] First use named: the next `refinement` ticket the Director claims
- [x] No ClickUp write by a test; the tests read files only
- [x] After-merge steps named (end of this plan)

## Sign-off (proposal)

**OCL-141: Auto**, once Jack's authority line is on the ticket. Internal role card and tests. No look, no wording for users, no personal data, no public surface. Done at merge and push, plus the `dg` rebuild. The first use (the next refine order) is checked later and does not hold the status. Jack confirms the mark.

---

## File map

| File | Action |
|---|---|
| `skills/refiner/SKILL.md` | create (Task 1) |
| `skills/refiner/brief.md` | create (Task 1) |
| `scripts/refiner-skill.test.ts` | create (Task 1) |
| `skills/director/SKILL.md` | edit: refine flow points to the card (Task 2) |
| `skills/director/refine-brief.md` | `git rm` (Task 2) |
| `packages/cli/src/autonomous/director/card.test.ts` | edit: read the Refiner brief (Task 2) |
| `packages/cli/src/autonomous/director/refine.ts` | edit: `renderRefineOrder` text (Task 3) |
| `packages/cli/src/autonomous/director/refine.test.ts` | edit: the order test (Task 3) |
| `packages/cli/src/autonomous/director/command.ts` | edit: one message (Task 3) |
| `docs/director.md` | edit: one line (Task 4) |

---

## Task 1: the Refiner card, the brief and their test

**Files:** create `skills/refiner/SKILL.md`, `skills/refiner/brief.md`, `scripts/refiner-skill.test.ts`.

- [ ] **Step 1: write the failing test** `scripts/refiner-skill.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f: string) => fs.readFileSync(path.join(root, "skills", "refiner", f), "utf8");
const card = read("SKILL.md");
const brief = read("brief.md");

describe("refiner card", () => {
  it("has frontmatter name refiner and a description starting 'Use when'", () => {
    const fm = /^---\nname: (.+)\ndescription: (.+)\n---\n/.exec(card);
    expect(fm?.[1]).toBe("refiner");
    expect(fm?.[2]).toMatch(/^Use when/);
  });
  it("names the lifecycle step and the factory role apart (glossary DGS-797)", () => {
    expect(card).toContain("DGS-797");
    expect(card).toMatch(/step .?refinement.? belongs to the lifecycle/i);
    expect(card).toMatch(/role .?Refiner.? belongs to the factory/i);
  });
  it("holds every refining step", () => {
    for (const s of ["spec.md", "plan.md", "refiner.md", "Build tickets", "Ranking", "Definition of Ready", "Sign-off proposal", "Refinement end mark", "digismith:writing-plans"]) expect(card).toContain(s);
  });
  it("holds the STOP lines and the report", () => {
    for (const s of ["STOP: plan-ready", "STOP: needs-decision", "`done`"]) expect(card).toContain(s);
  });
  it("has the two modes and the three attended checkpoints", () => {
    for (const s of ["factory mode", "attended mode", "checkpoint 1", "checkpoint 2", "checkpoint 3"]) expect(card.toLowerCase()).toContain(s);
  });
  it("says who starts a Refiner and how (dg run start, role limit, never a Builder)", () => {
    for (const s of ["Start of a Refiner", "dg run start", "--role other", "-refiner", "The run limit"]) expect(card).toContain(s);
    expect(card).toMatch(/A Builder, a Reviewer, a scout or a Researcher never starts a Refiner/);
  });
  it("keeps every rule of the retired Director refine brief", () => {
    const rules = card.slice(card.indexOf("## Rules for the Refiner"));
    for (const s of [
      "docs only", "no worktree", "no branch", "never scope a commit with the ticket key",
      "never edit the ticket description", "Authority change approved by Jack", "name an authority path only when the plan changes it",
      "the protected paths (section 13, DEFAULT_PROTECTED)", "Mode Manual", "Sign-off", "sudo", "delete", "new service",
      "permission prompt", "token", ".env", "UTC+7", "AI attribution",
    ]) expect(rules.toLowerCase()).toContain(s.toLowerCase());
  });
  it("makes no ClickUp write and never sets the Sign-off field", () => {
    expect(card).toMatch(/no ClickUp write/i);
    expect(card).toMatch(/never sets the (Sign-off )?field/i);
  });
  it("names the other cards", () => {
    for (const s of ["skills/reviewer/SKILL.md", "skills/researcher/SKILL.md", "skills/director/SKILL.md"]) expect(card).toContain(s);
  });
});

describe("refiner brief", () => {
  it("has every placeholder", () => {
    for (const p of ["{{AGENT}}", "{{KEY}}", "{{SEAT}}", "{{MODE}}", "{{BOARD}}", "{{ORDER}}", "{{PLUGIN_ROOT}}"]) expect(brief).toContain(p);
  });
  it("points to the card and does not copy it", () => {
    expect(brief).toContain("{{PLUGIN_ROOT}}/skills/refiner/SKILL.md");
    expect(brief.split("\n").length).toBeLessThan(40);
  });
  it("has the shape of a refine worker brief and the must-not-miss rules", () => {
    for (const s of ["docs only", "no worktree", "no branch", "STOP: plan-ready", "done"]) expect(brief).toContain(s);
    expect(brief).toMatch(/never scope a commit with the ticket key/i);
    expect(brief).toMatch(/never edit the ticket description/i);
    expect(brief).toContain("Authority change approved by Jack");
    expect(brief).toContain("the protected paths (section 13, DEFAULT_PROTECTED)");
    expect(brief).toMatch(/never answer a permission prompt/i);
  });
  it("registers the session with a tokens role", () => {
    const m = brief.match(/entry\.ts session --ticket \{\{KEY\}\} --role (\S+?)`/);
    expect(m).not.toBeNull();
    const src = fs.readFileSync(path.join(root, "packages", "cli", "src", "tokens", "entry.ts"), "utf8");
    const roles = src.match(/const ROLES: readonly Role\[\] = \[([^\]]*)\]/);
    expect(roles).not.toBeNull();
    const list = roles![1].split(",").map((s) => s.trim().replace(/"/g, ""));
    expect(list).toContain(m![1]);
  });
});
```

- [ ] **Step 2: run it, expect FAIL** (the card does not exist):

```bash
pnpm vitest run scripts/refiner-skill.test.ts
```

Expected: the file fails with `ENOENT ... skills/refiner/SKILL.md`.

- [ ] **Step 3: create `skills/refiner/SKILL.md`** with this content:

````markdown
---
name: refiner
description: Use when a Director, conductor or Maestro starts a Refiner (the worker that writes a ticket's spec, plan and report), when you are a worker told to follow the Refiner card, or when asked what the Refiner role is. Not for a by-hand brainstorm: use digismith:brainstorming.
---

# Refiner

The step "refinement" belongs to the lifecycle (DigiSmith). The role "Refiner" belongs to the factory (Oculus). Glossary: DGS-797. This card is the role. It never calls the role a step or the step a role.

The Refiner writes the spec, the plan and the report of one ticket, then stops. It never builds, never reviews, never moves a ticket status, never merges. The Reviewer judges the plan. The Builder builds it later.

**A Refiner never starts a review.** It prints a STOP line and waits.

## Two modes

The mode is set by who started the Refiner. The steps are the same in both. Only the gates differ.

| | factory mode | attended mode |
|---|---|---|
| Started by | the Director, from a refine order | a conductor or a Maestro |
| Who answers in the pane | nobody, except the Director's one relay | Jack or the Maestro |
| Gate | a clean plan-Reviewer report | checkpoints 1, 2 and 3 |
| A question only Jack can decide | `STOP: needs-decision <one question>` | ask in the pane, one question at a time |

## Parents and card

The worker card has `role: refiner`, a `mandate` (the order or brief path) and `under` = the Director, conductor or Maestro that started it. A Builder, a Reviewer, a scout or a Researcher never starts a Refiner.

## Start of a Refiner (owner: Director, conductor or Maestro)

1. Take the ticket key, the order path, the seat and the mode.
2. Fill `skills/refiner/brief.md` (`{{AGENT}}` = `<key in lower case>-refiner`, for example `ocl-141-refiner`).
3. Follow the Workbox runbook "Start of a ticket", S0 to S6, with `dg run start --ticket <KEY> --role other --order <order path> --seat <seat> --model <model> --workspace <w> --tab "<KEY> ⚚ refiner" --pane <pane>`. There is no worktree: start the agent in the main checkout. The seat comes from `dg director seat` (factory mode) or the runbook rule (attended mode).
4. Close the tab when the work is done (runbook "Tab cleanup").

## The steps of the work

1. **Register and read.** Register this session (see Rules). Read the ticket (`dg clickup get-task <KEY>`), the order, the "Done when" line and the code the ticket names. Find the board folder `.digismith/board/<KEY>—<slug>/`.
2. **Spec (`spec.md`).** Evidence first: what is wrong today, with file and line. Decide every technical question and write the decision. Taste, names, scope and product questions go to Jack (see the gates). No question may stay open for a Builder. Say what is not part of the ticket. Name the first use after the merge.
3. **Plan (`plan.md`)**, in the style of `digismith:writing-plans`: tasks, files, test code, commands, expected results. Each task is small and is one commit, so each Builder review has a small diff. The plan says the build runs in role mode (`DIGISMITH_REVIEW_MODE=role`), says when a `dg` rebuild or a depot-clone pull is needed, and puts the Authority table first when the plan changes an authority path.
4. **Build tickets.** One ticket unless a split pays: parallel work, smaller reviews, separate merges. Never split to cut the ticket count or to raise it. Write the table in `refiner.md`: title, tasks, size, depends on. Text only: the Refiner makes no ClickUp write.
5. **Ranking.** The order of the tickets, the dependencies between them, the open tickets they wait on.
6. **Definition of Ready.** A checklist in `refiner.md`. Tick only what is true. It covers what the refinement gate checks (spec and plan exist; no open blocker; Mode is not Manual; the plan names no authority path Jack has not approved) and the rest: no open question for a Builder; each task has its test code, commands and expected result; the first use is named; no ClickUp write by a test. An item that waits for Jack stays unticked and says so.
7. **Sign-off proposal.** One line in `refiner.md`: `Auto` or `Jack`, with the reason. Auto fits internal tooling with no look, no wording for users, no personal data and no public surface. The Refiner proposes. It never sets the field, and it never changes Mode or Sign-off.
8. **Refinement end mark.** The last section of `refiner.md`: the time (UTC+7 first, UTC in brackets) and who waits for what.

## The report (`refiner.md`)

One file in the board folder. Sections, in this order: `Build tickets`, `Ranking`, `Definition of Ready`, `Sign-off proposal`, `Refinement end mark`. The first line says the file is text only: no ClickUp write.

## The STOP lines

Print each on a line of its own, at the start of the line.

- `STOP: plan-ready <path to the board folder>`: `spec.md`, `plan.md` and `refiner.md` are ready. Once per round: round 1; round 2 after the relay.
- `STOP: needs-decision <one question>`: factory mode only. Only Jack can decide (product, taste, names, scope, or an authority id that is Jack's). Stop and wait. The Director escalates the question with `dg director refine-release --result escalated`.
- `done`: after the Director says the review is clean. Then stop.

## Gates

**Factory mode.**
1. `STOP: plan-ready <board>`. The Director asks the project conductor to start a `ticket` plan Reviewer. The Refiner waits.
2. Clean report: the Director attaches `spec.md`, `plan.md` and `refiner.md` and runs the gate. The Director tells the Refiner the review is clean: print `done`.
3. Dirty report: the Director verifies each finding and relays the confirmed ones once. Fix them in the same files. Print `STOP: plan-ready <board>` again for the one scoped re-review.

**Attended mode.** After each checkpoint, stop and wait for "approved: checkpoint N".
1. Checkpoint 1: the spec. Jack approves it in the pane. Ask him one question at a time, plain text.
2. Checkpoint 2: the plan. The conductor and the Maestro check it.
3. Checkpoint 3: `refiner.md`. The Maestro decides. The ticket stays in `refinement`. Jack moves it to `to do`.

## Rules for the Refiner

- docs only: write `spec.md`, `plan.md` and `refiner.md`. No product code. No worktree, no branch: work in the checkout you were started in.
- Leave the files in the board folder uncommitted. Never scope a commit with the ticket key: the factory scan reads a commit scoped with a key as a merge of that ticket. If you must commit, use a scope that is not the key.
- Never edit the ticket description. Never write the "Authority change approved by Jack" line: only Jack writes it.
- Name an authority path only when the plan changes it. The refinement gate refuses a plan that names one without Jack's approval. Do not recite the protected list: when you must refer to it, call it "the protected paths (section 13, DEFAULT_PROTECTED)".
- Mode Manual and Sign-off are not yours to change.
- No ClickUp write. Reading is free.
- Register this session first, and again after a `/clear`: `node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts session --ticket <KEY> --role worker`. A ticket with no tracker key: skip the command.
- No sudo. No delete. No new service or LaunchAgent. Never answer a permission prompt or a "keep allowing reads" prompt. Never read or print a token, a key or a `.env` value.
- Times UTC+7 first, UTC in brackets. Short plain sentences. No AI attribution.

## The run limit (DGS-665)

For the Director, conductor or Maestro, not for the Refiner.

- At most 2 builders (the factory ticket counts as one), 1 reviewer and 1 role are busy at once. `dg run limit` shows the count. A Refiner is a `role`.
- `dg run start` refuses a start over the limit and names the open run. Queue the worker and retry at the next checkpoint. Never start the worker some other way.
- A run that shows as `stale` is a dead pane. Clear it with `dg run event <run-id> lost`. Never pause or kill a running agent to make room.

## Other cards

Reviewer: `skills/reviewer/SKILL.md`. Researcher: `skills/researcher/SKILL.md`. Director: `skills/director/SKILL.md`.
````

- [ ] **Step 4: create `skills/refiner/brief.md`** with this content:

```markdown
# Brief: {{KEY}} Refiner ({{MODE}} mode)

You are the Refiner worker `{{AGENT}}` for {{KEY}}. You run on seat {{SEAT}}. The Director, a conductor or a Maestro started you.

## Read first
1. The Refiner card: `{{PLUGIN_ROOT}}/skills/refiner/SKILL.md`. Follow it. It holds every step, the STOP lines and the rules.
2. The order: `{{ORDER}}`. It holds the ticket and Jack's "Done when".
3. The ticket: `dg clickup get-task {{KEY}}`.

## What to do
Write `spec.md`, `plan.md` and `refiner.md` in the board folder `{{BOARD}}`, as the card says. Then print one line: `STOP: plan-ready {{BOARD}}`. Wait. The Director or the conductor sends the review result once. When it is clean, print `done` and stop.

## Rules (the card has them all)
- docs only, no worktree, no branch. Leave the files uncommitted. Never scope a commit with the ticket key.
- Never edit the ticket description. Never write the "Authority change approved by Jack" line: only Jack writes it.
- Name an authority path only when the plan changes it. Call the protected list "the protected paths (section 13, DEFAULT_PROTECTED)".
- Never answer a permission prompt. No sudo. No delete. Never read or print a token or a `.env` value.
- Register your session first, and again after a `/clear`:
  `node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts session --ticket {{KEY}} --role worker`
- Times UTC+7 first. Short plain sentences. No AI attribution.
```

- [ ] **Step 5: run the test, expect PASS**:

```bash
pnpm vitest run scripts/refiner-skill.test.ts
```

Expected: `Test Files 1 passed`, 13 tests passed. If a phrase check fails, change the card text, never the test.

- [ ] **Step 6: commit** (title only, scope is not the ticket key):

```bash
git add skills/refiner scripts/refiner-skill.test.ts
git commit -m "feat(refiner): add the Refiner role card and brief"
```

---

## Task 2: the Director card points to the Refiner; retire the old brief

**Files:** edit `skills/director/SKILL.md`, `packages/cli/src/autonomous/director/card.test.ts`; `git rm skills/director/refine-brief.md`.

- [ ] **Step 1: update the tests first** in `card.test.ts`.
  1. Replace the line `const refineBrief = readFileSync(join(ROOT, "skills/director/refine-brief.md"), "utf8");` with `const refinerCard = readFileSync(join(ROOT, "skills/refiner/SKILL.md"), "utf8");`.
  2. In the test "tells the Director to do start-again ...", replace `expect(card).toMatch(/refine-brief\.md/);` with `expect(card).toContain("skills/refiner/SKILL.md");` and add `expect(card).not.toContain("refine-brief.md");`.
  3. Replace the whole `describe("skills/director/refine-brief.md", ...)` block with:

```ts
describe("the refine worker's rules live in the Refiner card, not in the Director card", () => {
  it("the Refiner card keeps the three worker-side rules the Director's brief had", () => {
    expect(refinerCard).toMatch(/never edit the ticket description/i);
    expect(refinerCard).toMatch(/never write the .?Authority change approved by Jack/i);
    expect(refinerCard).toMatch(/name an authority path only when the plan changes it/i);
    expect(refinerCard).toContain("the protected paths (section 13, DEFAULT_PROTECTED)");
  });
  it("the Director card does not copy the worker's text rules", () => {
    expect(card).not.toContain("the protected paths (section 13, DEFAULT_PROTECTED)");
    expect(card).not.toMatch(/name an authority path only when the plan changes it/i);
  });
  it("the Director card says the Director only starts a Refiner and runs the gate", () => {
    expect(card).toMatch(/starts? a Refiner/i);
    expect(card).toContain("STOP: needs-decision");
    expect(card).toContain("dg director refine-release");
  });
});
```

- [ ] **Step 2: run, expect FAIL**:

```bash
pnpm vitest run packages/cli/src/autonomous/director/card.test.ts
```

Expected: failures on `skills/refiner/SKILL.md`, `refine-brief.md` still in the card, and `STOP: needs-decision`. (The file read of the old brief is gone, so no ENOENT yet.)

- [ ] **Step 3: edit `skills/director/SKILL.md`.**
  - In "The refine flow", step 2: replace "Start a refine worker with `skills/director/refine-brief.md` (docs only, no worktree, no branch)" with "Start a Refiner in factory mode from `skills/refiner/brief.md` (the card is `skills/refiner/SKILL.md`; it holds every step the worker does)". Keep the rest of the sentence: the seat from `dg director seat`, through `dg run start`, under the role limit, and the Monitor watch.
  - In the same step, add one sentence after the `STOP: plan-ready` watch: "Watch for `STOP: needs-decision <question>` too: run `dg director refine-release --ticket <KEY> --result escalated --question "<that question>"`."
  - In step 4, change "attach `spec.md` and `plan.md`" to "attach `spec.md`, `plan.md` and `refiner.md`".
  - In "Unblocking", the `start-again` paragraph: replace "from `skills/director/refine-brief.md` under the role limit" with "from `skills/refiner/brief.md` under the role limit".
  - Do not add any rule about how the worker writes its text. Do not change the authority tables or the Rules section.

- [ ] **Step 4: retire the old brief**:

```bash
git rm skills/director/refine-brief.md
```

- [ ] **Step 5: run, expect PASS**:

```bash
pnpm vitest run packages/cli/src/autonomous/director/card.test.ts scripts/refiner-skill.test.ts
grep -rn "refine-brief" skills docs packages/cli/src --include='*.md' --include='*.ts'
```

Expected: both test files pass. The grep still lists `refine.ts`, `refine.test.ts`, `command.ts` (Task 3) and the two Director authority lists with their test (left on purpose). No line in `skills/` or `docs/`.

- [ ] **Step 6: commit**:

```bash
git add skills/director packages/cli/src/autonomous/director/card.test.ts
git commit -m "refactor(director): point the refine flow to the Refiner card and retire the refine brief"
```

---

## Task 3: the refine order and one message point to the Refiner

**Files:** edit `packages/cli/src/autonomous/director/refine.ts`, `refine.test.ts`, `command.ts`.

- [ ] **Step 1: update the order test** in `refine.test.ts` (the "names the file and the five steps" test). Change the expected strings: replace `"refine-brief.md"` with `"skills/refiner/brief.md"`, and add `"refiner.md"`, `"STOP: needs-decision"` and `"skills/refiner/SKILL.md"` to the list. Add `expect(t).not.toContain("refine-brief.md");`.

- [ ] **Step 2: run, expect FAIL**:

```bash
pnpm vitest run packages/cli/src/autonomous/director/refine.test.ts -t "the refine order"
```

Expected: the order test fails on `skills/refiner/brief.md`.

- [ ] **Step 3: edit `renderRefineOrder`** in `refine.ts`:
  - Step 1 line becomes: ``1. Start a Refiner in factory mode from `skills/refiner/brief.md` (the card is `skills/refiner/SKILL.md`) under the role limit, with the seat from `dg director seat`. Always through `dg run start`.``
  - Step 2 line: after the sentence "Never start a Reviewer yourself: the Reviewer card stays untouched and a conductor starts every review." add: ``Also watch for lines that start with `STOP: needs-decision`: run `dg director refine-release --ticket ${i.key} --result escalated --question "<that question>"`.``
  - Step 4 line becomes: ``4. On a clean report: attach `spec.md`, `plan.md` and `refiner.md` with `dg clickup upload-attachment`.``
  - Leave steps 3 and 5 and the Mandate block as they are.

- [ ] **Step 4: edit the message** in `command.ts`, in `notWired`: replace `from skills/director/refine-brief.md (runbook S0 to S6)` with `from skills/refiner/brief.md (runbook S0 to S6)`.

- [ ] **Step 5: run, expect PASS**:

```bash
pnpm vitest run packages/cli/src/autonomous/director
pnpm vitest run scripts/refiner-skill.test.ts
```

Expected: all pass. Run the whole suite once: `pnpm vitest run`. Expected: no new failure (compare with a run on `main` if one fails).

- [ ] **Step 6: commit**:

```bash
git add packages/cli/src/autonomous/director/refine.ts packages/cli/src/autonomous/director/refine.test.ts packages/cli/src/autonomous/director/command.ts
git commit -m "refactor(director): the refine order points to the Refiner card and attaches refiner.md"
```

---

## Task 4: the docs line

**Files:** edit `docs/director.md`.

- [ ] **Step 1:** in the "Refine lane" bullet, change "A refine worker writes the spec and plan" to "A Refiner (card: `skills/refiner/SKILL.md`) writes the spec, the plan and the report `refiner.md`".
- [ ] **Step 2: check**:

```bash
grep -n "Refiner" docs/director.md
pnpm vitest run packages/cli/src/autonomous/director/card.test.ts
```

Expected: one matching line; the card test (which reads `docs/director.md`) still passes.

- [ ] **Step 3: commit**:

```bash
git add docs/director.md
git commit -m "docs(director): the refine worker is the Refiner"
```

---

## Final check, then the report

1. `pnpm vitest run`: all green.
2. Role mode: the Builder runs `dg reviewer pack` (ticket `OCL-141`, `--spec` = this folder's `spec.md`) and reports `STOP: ticket-review-ready <pack>`.
3. After the review: `report-implementation`, then `finishing-a-development-branch` (merge locally, then push).

## After the merge, and first use

1. `pnpm --filter @digismith/cli build` in the main checkout: `refine.ts` changed, so the order the scan writes changes.
2. Plugin update and the post-finish hooks 01 to 03, as for every merge. No cache flush. The new card is `digismith:refiner`.
3. First use: the next `refinement` ticket the Director claims. Check that its order names `skills/refiner/` and that the worker prints `STOP: plan-ready`. The Maestro checks it.
