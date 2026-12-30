---
name: writing-plans
description: Use when you have a spec or requirements for a multi-step task, before touching code (DigiSmith fork of Superpowers' writing-plans)
---

# Writing Plans

## Overview

Write comprehensive implementation plans assuming the engineer has zero context for our codebase and questionable taste. Document everything they need to know: which files to touch for each task, code, testing, docs they might need to check, how to test it. Give them the whole plan as bite-sized tasks. DRY. YAGNI. TDD. Frequent commits.

Assume they are a skilled developer, but know almost nothing about our toolset or problem domain. Assume they don't know good test design very well.

**Announce at start:** "I'm using the writing-plans skill to create the implementation plan."

Mark the start of this step:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-start --ticket <Key> --step writing-plans
```

Take `<Key>` from the board folder name, or from the branch or worktree name with `^([A-Za-z]+-[0-9]+)(__|-|$)`, uppercasing the first group (`dgs-2140` gives `DGS-2140`, never `DGS-214`). No key → use the slug of the pitch file as `<Key>`, in the `tokens/entry.ts` commands only; no slug either → skip, silently. A warning or non-zero exit never blocks the flow.

**Context:** If working in an isolated worktree, it should have been created via the `digismith:using-git-worktrees` skill at execution time.

**Save plans to:**

A profile is present when `.digismith/config.yml` has a `profile` key, or when `.digismith/profile` exists (A.4 fallback). If `config.yml` exists but cannot be read or parsed, handle it the same way as a stale profile.

- **DigiSmith-tracked work** (current working directory has `.claude-plugin/plugin.json` with
  `"name": "digismith"`, or a profile is present) — `.digismith/docs/<slug>/plan.md`
  instead of this skill's own default location. Format is unchanged — plans stay Markdown.

  **A tracker key is in hand:** reuse the exact resolved board folder `brainstorming` already
  established earlier in this same session (this skill runs as its terminal step) — never
  re-derive. No resolved path in context (a fully standalone keyed invocation) → the same
  two-step `brainstorming` just ran:
  `node --experimental-strip-types <digismith-root>/scripts/board-path.ts --action find --slug '<slug>'`
  against `.digismith/board/` first. If nothing is found, a slug is already in hand from that
  `find` call, so reuse it rather than re-slugifying (not guaranteed idempotent against
  re-truncation):
  `node --experimental-strip-types <digismith-root>/scripts/board-path.ts --action path --key '<key>' --slug '<slug>'`
  (`boardRelPathForSlug`, for a caller that already has a final key and slug). Only fall back to
  `node --experimental-strip-types <digismith-root>/scripts/board-path.ts --action path --key '<key>' --title '<title>'`
  when no slug was derived yet at all (a truly from-scratch ad hoc call with neither slug nor
  existing folder). Wrap `<slug>`/`<key>`/`<title>` in single quotes, `'` inside any of
  them as `'\''` — same quoting rule as `jira-intake`'s "The Script". Write `plan.md` into that
  folder, alongside `design.html`.

  **No tracker key** (the existing behavior, unchanged):

  **Path:** reuse the exact resolved path `brainstorming` already established earlier in this
  same session — nested `.digismith/docs/<Letter>/<Letter.N>-<slug>/` or
  `.digismith/docs/_unlettered/<slug>/`, per that skill's own Path rule (this skill runs as
  `brainstorming`'s own terminal step once the user approves the spec, so the resolved path is
  normally already in context from that earlier work). Write `plan.md` into that same folder,
  alongside `design.html` — never re-derive a bare slug and reconstruct a flat
  `.digismith/docs/<slug>/` path from it.

  No resolved path in context (a fully standalone invocation, no prior `brainstorming` step this
  session) → derive a bare slug yourself, same rule as `brainstorming`'s own ad-hoc case
  (lowercase the feature description, drop filler words, hyphenate, truncate ~40 characters), and
  fall back to the flat `.digismith/docs/<slug>/plan.md` shape — there's no letter to nest under
  without `brainstorming`'s own resolution step having run.

  There is no gitignore check for `plan.md` — only `design.html` gets one.

- **Not DigiSmith-tracked work** — `docs/superpowers/plans/YYYY-MM-DD-<feature-name>.md` (this
  skill's own unmodified default)
  - (User preferences for plan location override this default)

### Plan checklist (DGS-631)

After the plan is written and committed, and again after a plan revision, when `<Key>` (same key rule as the start block) is a
ClickUp key (`DGS-<n>`), run:

```bash
dg clickup checklist sync --task <Key> --plan <plan.md path> --yes
```

After a plan revision, when `<workspace>/progress.md` already exists, run the same command with `--ledger <workspace>/progress.md`
added, so the run keeps the ticks (without it the run unticks every item mid-build).

It creates the ticket's "Plan" checklist: one item per `### Task N:` heading with children Implement, Review and Fix, then
Whole-branch review and Whole-branch fixes. Any other key (a Jira key) or no key: print `Plan checklist: skipped (no ClickUp key)`
and go on. A non-zero exit prints a warning with its stderr line and the flow goes on: the sync never blocks. If the classifier
blocks the command, tell your conductor (the runbook worker start line gets the allow rule); never edit the allowlist yourself.

After the plan is approved (the checklist sync above ran), send the plan to the ClickUp ticket. When `<Key>` is not a ClickUp key, skip silently:

```bash
dg clickup attach-record --task <Key> --file <board folder>/plan.md || true
```

The command prints its own line on a refusal or an error; `|| true` keeps a non-zero exit from blocking. Read the printed line and go on.

Same key rule as above. When the command prints a line that starts with `warn:`, append `Attach record: failed (<that line>)` to the ledger when one exists, and go on. If the classifier blocks the command, tell your conductor; the conductor attaches the file. Status moves follow SOP DGS-731.

## Scope Check

If the spec covers multiple independent subsystems, it should have been broken into sub-project specs during brainstorming. If it wasn't, suggest breaking this into separate plans — one per subsystem. Each plan should produce working, testable software on its own.

## File Structure

Before defining tasks, map out which files will be created or modified and what each one is responsible for. This is where decomposition decisions get locked in.

- Design units with clear boundaries and well-defined interfaces. Each file should have one clear responsibility.
- You reason best about code you can hold in context at once, and your edits are more reliable when files are focused. Prefer smaller, focused files over large ones that do too much.
- Files that change together should live together. Split by responsibility, not by technical layer.
- In existing codebases, follow established patterns. If the codebase uses large files, don't unilaterally restructure - but if a file you're modifying has grown unwieldy, including a split in the plan is reasonable.

This structure informs the task decomposition. Each task should produce self-contained changes that make sense independently.

## Task Right-Sizing

A task is the smallest unit that carries its own test cycle and is worth a
fresh reviewer's gate. When drawing task boundaries: fold setup,
configuration, scaffolding, and documentation steps into the task whose
deliverable needs them; split only where a reviewer could meaningfully
reject one task while approving its neighbor. Each task ends with an
independently testable deliverable.

## Bite-Sized Task Granularity

**Each step is one action (2-5 minutes):**
- "Write the failing test" - step
- "Run it to make sure it fails" - step
- "Implement the minimal code to make the test pass" - step
- "Run the tests and make sure they pass" - step
- "Commit" - step

## Plan Document Header

**Every plan MUST start with this header:**

```markdown
# [Feature Name] Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use digismith:subagent-driven-development (recommended) or digismith:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** [One sentence describing what this builds]

**Architecture:** [2-3 sentences about approach]

**Tech Stack:** [Key technologies/libraries]

## Global Constraints

[The spec's project-wide requirements — version floors, dependency limits,
naming and copy rules, platform requirements — one line each, with exact
values copied verbatim from the spec. Every task's requirements implicitly
include this section.]

---
```

## Task Structure

````markdown
### Task N: [Component Name]

**Files:**
- Create: `exact/path/to/file.py`
- Modify: `exact/path/to/existing.py:123-145`
- Test: `tests/exact/path/to/test.py`

**Interfaces:**
- Consumes: [what this task uses from earlier tasks — exact signatures]
- Produces: [what later tasks rely on — exact function names, parameter
  and return types. A task's implementer sees only their own task; this
  block is how they learn the names and types neighboring tasks use.]

- [ ] **Step 1: Write the failing test**

```python
def test_specific_behavior():
    result = function(input)
    assert result == expected
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/path/test.py::test_name -v`
Expected: FAIL with "function not defined"

- [ ] **Step 3: Write minimal implementation**

```python
def function(input):
    return expected
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/path/test.py::test_name -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add tests/path/test.py src/path/file.py
git commit -m "feat: add specific feature"
```
````

## No Placeholders

Every step must contain the actual content an engineer needs. These are **plan failures** — never write them:
- "TBD", "TODO", "implement later", "fill in details"
- "Add appropriate error handling" / "add validation" / "handle edge cases"
- "Write tests for the above" (without actual test code)
- "Similar to Task N" (repeat the code — the engineer may be reading tasks out of order)
- Steps that describe what to do without showing how (code blocks required for code steps)
- References to types, functions, or methods not defined in any task

## Self-Review

After writing the complete plan, look at the spec with fresh eyes and check the plan against it. This is a checklist you run yourself — not a subagent dispatch.

**1. Spec coverage:** Skim each section/requirement in the spec. Can you point to a task that implements it? List any gaps.

**2. Placeholder scan:** Search your plan for red flags — any of the patterns from the "No Placeholders" section above. Fix them.

**3. Type consistency:** Do the types, method signatures, and property names you used in later tasks match what you defined in earlier tasks? A function called `clearLayers()` in Task 3 but `clearFullLayers()` in Task 7 is a bug.

If you find issues, fix them inline. No need to re-review — just fix and move on. If you find a spec requirement with no task, add the task.

## Task Grades

Do this before you commit the plan. The build reads the grades from the plan and does not grade again.

Dispatch ONE fresh grader (agent type `digismith:scripture-grader`, no `model`) for the whole plan. Give it the plan path,
`<digismith-root>/standards/scripture/task-grading.md` (`<digismith-root>` is two levels up from this skill's base directory), and a
list of the test files. Give it no model names and no prices. It returns five scores for each task. Add them up yourself, then write
one line per task in this section of the plan:

```markdown
## Task Grades

Task 1: grade size=0 clarity=0 logic=1 risk=0 checking=0 total=1 level=Light
Task 2: grade size=1 clarity=1 logic=2 risk=1 checking=1 total=6 level=Standard
```

- **Put the section before Task 1,** after Global Constraints. After the last task it would become part of that task's brief.
- **After a revision,** grade only the tasks that are new or changed.
- **Compare with the quotation.** When the spec has one, work out the price again from the tasks and their levels. When it is above the
  top of the approved range, write the new price and the reason under the grades and go on. When it is above five times the price, stop
  and ask one level up: your parent, or your human partner when you have none. When the plan shows a new risk that can stop the project,
  stop and ask your human partner before the handoff (`<digismith-root>/standards/scripture/quotation.md`). Otherwise go on without a question.
- **When the agent type is missing,** the installed plugin is too old. Leave the section out and tell your human partner. Do not
  use a general agent in its place.

Before the handoff below runs, mark the end of this step:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-end --ticket <Key> --step writing-plans
```

Same key rule as the start block.

## Execution Handoff

After saving the plan, decide which execution approach to use — never present this as a live
question to your human partner:

1. **User has explicitly requested inline execution for this specific plan** (stated earlier
   in conversation) → announce that inline execution is being used, per the user's earlier
   request, then invoke `digismith:executing-plans`. Not a live question — only activates if
   the user volunteered it.
2. **No subagent capability in this environment** (no `Agent` tool or equivalent available) →
   announce that inline execution is being used because this environment has no
   subagent-dispatch capability, then invoke `digismith:executing-plans` automatically. An
   environmental constraint, not a choice.
3. **Otherwise, reason about task complexity:** 1-2 tasks, none unusually risky and none
   needing isolated context (e.g. touching shared mutable state, a security-sensitive path, or
   genuinely benefiting from an independent reviewer's fresh eyes) → announce that inline
   execution is being used, given the plan's small scope, then invoke
   `digismith:executing-plans`. 3 or more tasks, or fewer tasks where at least one carries that
   kind of risk → announce that Subagent-Driven Development is being used, then invoke
   `digismith:subagent-driven-development` directly.

Decide the path first, then announce the matching outcome — never announce one approach before
the decision is made, since the decision can send execution somewhere else entirely.

State the one-to-two-sentence reasoning behind the choice in that same announcement — task count,
risk assessment, or relevant precedent — not just which path was chosen. The human partner cannot
see this section's own internal decision logic; a bare "using inline execution" with no reasoning
attached leaves them unable to tell whether the choice fit the plan or was a default applied
without thought.

**If inline execution:**
- **REQUIRED SUB-SKILL:** Use `digismith:executing-plans`
- Batch execution with checkpoints for review

**If Subagent-Driven Development:**
- **REQUIRED SUB-SKILL:** Use `digismith:subagent-driven-development`
- Fresh subagent per task + two-stage review
