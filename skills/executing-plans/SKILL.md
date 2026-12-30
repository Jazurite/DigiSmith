---
name: executing-plans
description: Use when you have a written implementation plan to execute in a separate session with review checkpoints (DigiSmith fork of Superpowers' executing-plans)
---

# Executing Plans

## Overview

Load plan, review critically, execute all tasks, report when complete.

**Announce at start:** "I'm using the executing-plans skill to implement this plan."

**Note:** Tell your human partner that Superpowers works much better with access to subagents (Claude Code, Codex CLI, Codex App, Copilot CLI, and Gemini CLI all qualify; see the per-platform tool refs in `../using-superpowers/references/`). If subagents are available, use digismith:subagent-driven-development instead of this skill.

## The Process

Mark the start of this step:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-start --ticket <Key> --step implementation
```

Take `<Key>` from the board folder name, or from the branch or worktree name with `^([A-Za-z]+-[0-9]+)(__|-|$)`, uppercasing the first group (`dgs-2140` gives `DGS-2140`, never `DGS-214`). No key → use the slug of the pitch file as `<Key>`, in the `tokens/entry.ts` commands only; no slug either → skip, silently. A warning or non-zero exit never blocks the flow.

Send the Steward its event (DGS-551). Same key rule as the block above; no key: skip silently:

```bash
dg steward event started --ticket <Key> --hook --by worker || true
```

The command prints its own line on a refusal or an error; `|| true` keeps a non-zero exit from blocking. Read the printed line and go on. A refusal (the ticket is in another status, for example a ticket built by hand) is normal: the Steward logs it; do not retry.

### Step 1: Load and Review Plan
1. Ensure an isolated workspace: use digismith:using-git-worktrees to create one or verify the existing one
2. Read plan file
3. Review critically - identify any questions or concerns about the plan
4. If concerns: Raise them with your human partner before starting
5. If no concerns: Create todos for the plan items and proceed

### Step 2: Execute Tasks

If this is the first task, run
`skills/subagent-driven-development/scripts/sdd-workspace PLAN_FILE` to resolve (and create,
with its own self-ignoring `.gitignore`) this plan's workspace directory — running it is what
actually creates the directory and its `.gitignore`; interpolating the path by hand instead
would skip that. Create this plan's ledger with its identity as the first line:
`# Inline-execution ledger — plan: <plan file path>`, at `<that workspace>/progress.md` (the
same path convention `digismith:subagent-driven-development` uses — a given plan only ever runs
one way, so there's no collision). Record the commit at that point as `MERGE_BASE` for the
ledger.

For each task:
1. Mark as in_progress, and mark the start of the task's window:
   `node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts task-start --ticket <Key> --task <N>`
2. Follow each step exactly (plan has bite-sized steps)
3. Run verifications as specified
4. Self-check before marking complete — the same spirit as a fresh-eyes review, not a separate
   dispatch: did you fully implement everything the task specified? Any edge cases missed? Is
   this your best work, following existing patterns? Did you avoid overbuilding (YAGNI)? Do the
   tests actually verify behavior, not just exist?
5. Record `git rev-parse HEAD` as this task's head commit.
6. Append one line to the ledger: `Task <N>: complete (commits <base7>..<head7>, self-check:
   <one-line summary>)` — no review-verdict, no fix-round grammar; there is no independent
   reviewer to produce one.
7. Mark as completed, and mark the end of the task's window:
   `node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts task-end --ticket <Key> --task <N>`
8. **Plan checklist (DGS-634).** When `<Key>` is a ClickUp key (`DGS-<n>`), sync the ticket's checklist from the ledger, never
   from memory: `dg clickup checklist sync --task <Key> --plan PLAN_FILE --ledger <workspace>/progress.md --yes`. The `complete`
   line ticks Implement, Review and "Fix (none needed)". Sync again after a plan revision. Any other key or none: skip. A
   non-zero exit never blocks: print a warning and append `Checklist sync: failed (<first stderr line>)` to the ledger.

`<N>` is the task's number in the plan. Same key rule as the start block. A warning or non-zero exit never blocks the flow.

### Step 3: Complete Development

After the last task's self-check, before the report below, mark the end of this step:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-end --ticket <Key> --step implementation
```

Same key rule as the start block.

Then sync the checklist once more (Plan checklist (DGS-634) in Step 2). If a whole-branch review ran, append
`Task final: reviewed (clean)` or `Task final: reviewed (<K> findings)`. Before you make whole-branch fixes yourself, append
`Task final: dispatch fix (inline)` (so the checklist shows a fix wave, not "none needed"). Append `Task final: complete` once its fixes
are verified, before this sync:

```bash
dg clickup checklist sync --task <Key> --plan PLAN_FILE --ledger <workspace>/progress.md --yes
```

Then send the ledger summary to the ClickUp ticket (an inline ledger has no reviews, so there is no reviews attachment). No key or a Jira key: skip silently:

```bash
dg clickup attach-record --task <Key> --kind ledger-summary --workspace <workspace> || true
```

The command prints its own line on a refusal or an error; `|| true` keeps a non-zero exit from blocking. Read the printed line and go on.

Same key rule as above. When the command prints a line that starts with `warn:`, append `Attach record: failed (<that line>)` to the ledger when one exists, and go on. If the classifier blocks the command, tell your conductor; the conductor attaches the file. Status moves follow SOP DGS-731.

After all tasks complete and verified:
- Announce: "I'm using the report-implementation skill to generate this feature's implementation report."
- **REQUIRED SUB-SKILL:** Use digismith:report-implementation, once, right here — after the last task's self-check and before the hand-off below
- Announce: "I'm using the finishing-a-development-branch skill to complete this work."
- **REQUIRED SUB-SKILL:** Use digismith:finishing-a-development-branch
- Follow that skill to verify tests, present options, execute choice

## When to Stop and Ask for Help

**STOP executing immediately when:**
- Hit a blocker (missing dependency, test fails, instruction unclear)
- Plan has critical gaps preventing starting
- You don't understand an instruction
- Verification fails repeatedly

**Ask for clarification rather than guessing.**

## When to Revisit Earlier Steps

**Return to Review (Step 1) when:**
- Partner updates the plan based on your feedback
- Fundamental approach needs rethinking

**Don't force through blockers** - stop and ask.

## Remember
- Review plan critically first
- Follow plan steps exactly
- Don't skip verifications
- Reference skills when plan says to
- Stop when blocked, don't guess
- Never start implementation on main/master branch without explicit user consent
