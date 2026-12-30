---
name: subagent-driven-development
description: Use when executing implementation plans with independent tasks in the current session (DigiSmith fork of Superpowers' subagent-driven-development)
---

# Subagent-Driven Development

Execute plan by reading the grade of every task, dispatching a fresh implementer subagent per task with the check its grade asks for, and a broad whole-branch review at the end.

**Why subagents:** You delegate tasks to specialized agents with isolated context. By precisely crafting their instructions and context, you ensure they stay focused and succeed at their task. They should never inherit your session's context or history — you construct exactly what they need. This also preserves your own context for coordination work.

**Core principle:** Graded tasks + fresh subagent per task + the check the grade asks for + broad final review = high quality at the lowest cost

**Narration:** between tool calls, narrate at most one short line — the
ledger and the tool results carry the record.

**Continuous execution:** Do not pause to check in with your human partner between tasks. Execute all tasks from the plan without stopping. The only reasons to stop are: BLOCKED status you cannot resolve, ambiguity that genuinely prevents progress, a limit or a switch that needs your human partner or your parent (Limits and Switches), or all tasks complete. "Should I continue?" prompts and progress summaries waste their time — they asked you to execute the plan, so execute it.

## When to Use

```dot
digraph when_to_use {
    "Have implementation plan?" [shape=diamond];
    "Tasks mostly independent?" [shape=diamond];
    "Stay in this session?" [shape=diamond];
    "subagent-driven-development" [shape=box];
    "executing-plans" [shape=box];
    "Manual execution or brainstorm first" [shape=box];

    "Have implementation plan?" -> "Tasks mostly independent?" [label="yes"];
    "Have implementation plan?" -> "Manual execution or brainstorm first" [label="no"];
    "Tasks mostly independent?" -> "Stay in this session?" [label="yes"];
    "Tasks mostly independent?" -> "Manual execution or brainstorm first" [label="no - tightly coupled"];
    "Stay in this session?" -> "subagent-driven-development" [label="yes"];
    "Stay in this session?" -> "executing-plans" [label="no - parallel session"];
}
```

**vs. Executing Plans (parallel session):**
- Same session (no context switch)
- Fresh subagent per task (no context pollution)
- A check after each task that fits its grade, broad review at the end
- Faster iteration (no human-in-loop between tasks)

## The Process

```dot
digraph process {
    rankdir=TB;

    subgraph cluster_per_task {
        label="Per Task";
        "Dispatch implementer subagent (./implementer-prompt.md)" [shape=box];
        "Implementer asks questions?" [shape=diamond];
        "Answer questions, provide context" [shape=box];
        "Implementer implements, tests, commits, self-reviews" [shape=box];
        "Standard: one proofread by the same implementer" [shape=box];
        "Tests pass?" [shape=diamond];
        "Heavy or risk 2?" [shape=diamond];
        "Generate review package, dispatch task reviewer (./task-reviewer-prompt.md)" [shape=box];
        "Spec ✅ and quality approved?" [shape=diamond];
        "Finding conflicts with plan text?" [shape=diamond];
        "Ask human partner which governs" [shape=box];
        "Fix with the fixer role (next try)" [shape=box];
        "Dispatch scoped re-review (./re-review-prompt.md)" [shape=box];
        "All findings addressed?" [shape=diamond];
        "Tries used up?" [shape=diamond];
        "Adjudicate each open finding" [shape=box];
        "Any load-bearing finding?" [shape=diamond];
        "STOP: keep the work, ask human partner" [shape=box];
        "Park findings in ledger with rulings" [shape=box];
        "Append completion to ledger, mark todo complete" [shape=box];
    }

    "Setup: worktree, ledger check, read plan, pre-flight review, read grades" [shape=box];
    "More tasks remain?" [shape=diamond];
    "Dispatch final code reviewer (../requesting-code-review/code-reviewer.md)" [shape=box];
    "Final findings? ONE fix dispatch, one scoped re-review, adjudicate residuals" [shape=box];
    "Final review clean: delete this plan's workspace" [shape=box];
    "Use digismith:finishing-a-development-branch" [shape=box style=filled fillcolor=lightgreen];

    "Setup: worktree, ledger check, read plan, pre-flight review, read grades" -> "Dispatch implementer subagent (./implementer-prompt.md)";
    "Dispatch implementer subagent (./implementer-prompt.md)" -> "Implementer asks questions?";
    "Implementer asks questions?" -> "Answer questions, provide context" [label="yes"];
    "Answer questions, provide context" -> "Implementer implements, tests, commits, self-reviews";
    "Implementer asks questions?" -> "Implementer implements, tests, commits, self-reviews" [label="no"];
    "Implementer implements, tests, commits, self-reviews" -> "Standard: one proofread by the same implementer";
    "Standard: one proofread by the same implementer" -> "Tests pass?";
    "Tests pass?" -> "Tries used up?" [label="no"];
    "Tests pass?" -> "Heavy or risk 2?" [label="yes"];
    "Heavy or risk 2?" -> "Append completion to ledger, mark todo complete" [label="no"];
    "Heavy or risk 2?" -> "Generate review package, dispatch task reviewer (./task-reviewer-prompt.md)" [label="yes"];
    "Generate review package, dispatch task reviewer (./task-reviewer-prompt.md)" -> "Spec ✅ and quality approved?";
    "Spec ✅ and quality approved?" -> "Append completion to ledger, mark todo complete" [label="yes"];
    "Spec ✅ and quality approved?" -> "Finding conflicts with plan text?" [label="no"];
    "Finding conflicts with plan text?" -> "Ask human partner which governs" [label="yes"];
    "Ask human partner which governs" -> "Fix with the fixer role (next try)";
    "Finding conflicts with plan text?" -> "Fix with the fixer role (next try)" [label="no"];
    "Fix with the fixer role (next try)" -> "Dispatch scoped re-review (./re-review-prompt.md)";
    "Dispatch scoped re-review (./re-review-prompt.md)" -> "All findings addressed?";
    "All findings addressed?" -> "Append completion to ledger, mark todo complete" [label="yes"];
    "All findings addressed?" -> "Tries used up?" [label="no"];
    "Tries used up?" -> "Fix with the fixer role (next try)" [label="no - next try"];
    "Tries used up?" -> "Adjudicate each open finding" [label="yes"];
    "Adjudicate each open finding" -> "Any load-bearing finding?";
    "Any load-bearing finding?" -> "STOP: keep the work, ask human partner" [label="yes"];
    "Any load-bearing finding?" -> "Park findings in ledger with rulings" [label="no"];
    "Park findings in ledger with rulings" -> "Append completion to ledger, mark todo complete";
    "Append completion to ledger, mark todo complete" -> "More tasks remain?";
    "More tasks remain?" -> "Dispatch implementer subagent (./implementer-prompt.md)" [label="yes"];
    "More tasks remain?" -> "Dispatch final code reviewer (../requesting-code-review/code-reviewer.md)" [label="no"];
    "Dispatch final code reviewer (../requesting-code-review/code-reviewer.md)" -> "Final findings? ONE fix dispatch, one scoped re-review, adjudicate residuals";
    "Final findings? ONE fix dispatch, one scoped re-review, adjudicate residuals" -> "Final review clean: delete this plan's workspace";
    "Final review clean: delete this plan's workspace" -> "Use digismith:finishing-a-development-branch";
}
```

## Setup

Ensure the work happens in an isolated workspace: use
superpowers:using-git-worktrees to create one or verify the existing one.
Never start implementation on a main/master branch without your human
partner's explicit consent.

Once the worktree exists, mark the start of this step:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-start --ticket <Key> --step implementation
```

Take `<Key>` from the board folder name, or from the branch or worktree name with `^([A-Za-z]+-[0-9]+)(__|-|$)`, uppercasing the first group (`dgs-2140` gives `DGS-2140`, never `DGS-214`). No key → use the slug of the pitch file as `<Key>`, in the `tokens/entry.ts` commands only; no slug either → skip, silently. A warning or non-zero exit never blocks the flow.

Send the Steward its event (DGS-551). Same key rule as the block above; no key: skip silently:

```bash
dg steward event started --ticket <Key> --hook --by worker || true
```

The command prints its own line on a refusal or an error; `|| true` keeps a non-zero exit from blocking. Read the printed line and go on. A refusal (the ticket is in another status, for example a ticket built by hand) is normal: the Steward logs it; do not retry.

Conversation memory does not survive compaction. In real sessions,
controllers that lost their place have re-dispatched entire completed task
sequences — the single most expensive failure observed. Track progress in
a ledger file, not only in todos.

- Each plan owns a workspace: at skill start, run this skill's
  `scripts/sdd-workspace PLAN_FILE` — it prints the plan's git-ignored
  directory (nested inside the plan's own folder as `.sdd-workspace/` when
  the plan file is literally named `plan.md`, or a
  `.sdd-workspace-<plan-basename>/` sibling otherwise — see that script),
  home to every artifact for THIS plan: ledger, briefs, reports, review packages.
  Another plan's directory is never yours to read or write.
- Check for this plan's ledger at `<workspace>/progress.md`. If its first
  line names your plan file, tasks with a `Task <N>: complete` line are DONE
  — do not re-dispatch them; resume at the first task without one. A task
  with a `Task <N>: fix round` line and no `Task <N>: complete` line is
  mid-loop: resume the loop at the round after the highest `fix round <R>/<rounds allowed>`.
  A ledger whose first line names a different plan file is another
  plan's progress: leave it in place and start your own, fresh.
- Create the ledger with its identity as the first line:
  `# SDD ledger — plan: <plan file path>`.
- Run `scripts/review-mode` once. Append `Review mode: role` or `Review mode: hand`
  to the ledger as its second line, from its output. A resumed session reads
  that line and does not run the script again. `hand` is the default and
  means this skill runs exactly as described everywhere outside "Role Mode".
  A resumed ledger without a `Review mode:` second line is treated as `hand`,
  unless the session runs `scripts/review-mode` once and appends the line then.
- The ledger is your recovery map: the commits it names exist in git even
  when your context no longer remembers creating them. After compaction,
  trust the ledger and `git log` over your own recollection.
- `git clean -fdx` will destroy the workspace (it's git-ignored scratch); if
  that happens, recover from `git log`.

Read the plan once, note its context and Global Constraints, and create a
todo per task.

Before dispatching Task 1, scan the plan once for conflicts:

- tasks that contradict each other or the plan's Global Constraints
- anything the plan explicitly mandates that the review rubric treats as a
  defect (a test that asserts nothing, verbatim duplication of a logic block)

Present everything you find to your human partner as one batched question —
each finding beside the plan text that mandates it, asking which governs —
before execution begins, not one interrupt per discovery mid-plan. If the
scan is clean, proceed without comment. The review loop remains the net for
conflicts that only emerge from implementation.

Don't adjudicate a finding yourself because you're confident it's your own
mistake rather than a real conflict — "this is just a wording bug in my
constraint, not a real conflict between tasks" is the same silent-discard
pattern the fix loop's breaker forbids, one step earlier. A Global
Constraint contradicting the actual codebase IS a finding under the first
bullet above; present it and let your human partner decide which text
governs, even when you're sure you already know the answer.

## Read the Grade of Every Task

The pages in DigiSmith's `standards/scripture/` decide the level, the models, the limits and what each role sees.
`<digismith-root>` is two levels up from this skill's base directory. Read the five pages once, at setup.
Never paste them into a builder's or a reviewer's prompt.

The tasks were graded during refinement. Before Task 1, copy the lines of the plan's `## Task Grades` section to the ledger,
one line per task:

`Task <N>: grade size=<0-2> clarity=<0-2> logic=<0-2> risk=<0-2> checking=<0-2> total=<T> level=<Light|Standard|Heavy>`

Do not grade a task again and do not change its grade. When a grade looks wrong, tell your human partner.

**When a task has no grade** (an older plan, or a task that was added during the build), dispatch ONE fresh grader
(`digismith:scripture-grader`) for all the tasks without one. Give it the plan path,
`<digismith-root>/standards/scripture/task-grading.md`, and a list of the test files. Give it no model names and no prices.
It returns five scores for each task. Add them up yourself and write the same ledger lines. A resumed session reads the ledger.

| Grade | Builder | Check before the task is complete |
|---|---|---|
| Light | `build-small`, low effort | The tests |
| Standard | `build-small` | One proofread by the builder, then the tests |
| Heavy | `build-hard` | The tests, then the task review, then the fixer |
| Any level with risk 2 | By its total | Its own check, then the task review, then the fixer |

## Model Selection

Each role has its own agent type, with the exact model and effort of `<digismith-root>/standards/global/scripture-matrix.json`.
Do not choose by feel.

| Dispatch | Agent type | Stage in the matrix |
|---|---|---|
| Grader, only for a task without a grade | `digismith:scripture-grader` | `orchestration` |
| Implementer, Light or Standard | `digismith:scripture-build-small` | `build-small` |
| Implementer, Heavy | `digismith:scripture-build-hard` | `build-hard` |
| Task reviewer, re-reviewer, final reviewer | `digismith:scripture-review` | `review` |
| Fix after a review | `digismith:scripture-fixer` | `fixer` |

**Set the agent type and leave out `model`.** The Agent tool's `model` takes only a family name such as `sonnet`. That name means
the newest version, and it overrides the exact version of the agent type. Leave out `effort` too, with one exception: a Light
task gets `effort: low`.

**When an agent type is missing,** the installed plugin is too old. Stop and tell your human partner. Do not use a general agent
in its place: it would run on another model.

## Limits and Switches

`task-budget.md` and `model-fallback.md` hold the rules. In this skill they mean:

- **Tries.** The first build is try 1. Every fix after a failed test or a review is one more try. Light and Standard have 2 tries.
  Heavy and every risk 2 task have 3. A proofread is not a try.
- **Money.** Before every new dispatch for a task, run the `task-tokens` command of step 5 and read its `usd=` value. It covers all
  steps of the task, fixes and reviews too. The money of its level is what we expect, not a limit. Go on past it, and write a
  `Note:` with the reason. Stop at five times that money. When the value is missing or `unpriced`, say so in the ledger and go by the tries.
- **The approved range.** When the spec has a quotation, it covers the whole ticket. Before you start a task or the final review, add up
  the `usd=` values of all tasks so far. Above the top: go on, and write a `Note:` with the reason. Above five times the price: stop the
  whole build and ask one level up (`quotation.md`, "After the yes"). The sum leaves out planning and your own session, so say that it
  is too low. A missing or `unpriced` value: say so in the ledger.
- **Every question starts with the place:** `<title> · 3.2 Make · <what you need>`, or `3.3 Review` during the final review.
- **At the first limit, stop this task.** Keep the work, append `Task <N>: paused (<limit or failure>)` to the ledger and ask your
  human partner. A money limit goes one level up: to the parent of this session, or to your human partner when it has none. Propose the
  next level when the tests still fail.
- **Never switch by yourself.** Another seat, provider, model or level needs your human partner's yes, also after a failure. Save
  the work, pause the task, and propose the smallest change first. Go on with the tasks that do not need this one.
- **A model never reviews its own build.** If a backup would do that, stop and ask.
- **Paid work outside the Claude seats** (`digismith:offload-implementer`) runs only when your human partner asked for it for this
  task and said yes to its expected price. Never offload by yourself.
- **Record every switch:** `Task <N>: fallback - <what failed> - <what the human partner chose> - <what happened>`.

In role mode send these questions to your parent. Your parent may say yes to a money limit. For the rest only Jack can say yes, and your parent passes his answer on.

## The Task Loop

Everything you paste into a dispatch prompt — and everything a subagent
prints back — stays resident in your context for the rest of the session
and is re-read on every later turn. Hand artifacts over as files.

### 1. Dispatch the implementer

Before the dispatch, mark the start of this task's window, then record BASE
(`git rev-parse HEAD`) — the review package and fix-round diffs need it:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts task-start --ticket <Key> --task <N>
```

`<N>` is the task's number in the plan. The window is how the counter tags your own turns
for this task (they carry no agent id). Same key rule as the step-start block in
Setup. A warning or non-zero exit never blocks the flow.

- **Task brief:** before dispatching an implementer, run this skill's
  `scripts/task-brief PLAN_FILE N` — it extracts the task's full text to a
  uniquely named file and prints the path. Compose the dispatch so the
  brief stays the single source of
  requirements. Your dispatch should contain: (1) one line on where this
  task fits in the project; (2) the brief path, introduced as "read this
  first — it is your requirements, with the exact values to use verbatim";
  (3) interfaces and decisions from earlier tasks that the brief cannot
  know; (4) your resolution of any ambiguity you noticed in the brief;
  (5) the report-file path and report contract. Exact values (numbers,
  magic strings, signatures, test cases) appear only in the brief. Never
  make a subagent read the whole plan file.
- **Report file:** name the implementer's report file after the brief
  (brief `…/task-N-brief.md` → report `…/task-N-report.md`) and put it in
  the dispatch prompt. The implementer writes the full report there and
  returns only status, commits, a one-line test summary, and concerns.
- **Test output file:** also give it `…/task-N-tests.txt` for the raw output of its test runs, with the commands and no
  comments. A reviewer reads this file and never the report.
- A dispatch prompt describes one task, not the session's history. Do not
  paste accumulated prior-task summaries ("state after Tasks 1-3") into
  later dispatches — a real session's dispatch hit 42k chars of which 99%
  was pasted history. A fresh subagent needs its task, the interfaces it
  touches, and the global constraints. Nothing else.
- If an earlier task parked a finding in the area this task touches, carry
  a pointer to that ledger entry in the dispatch.
- Record the implementer's agent identity from the dispatch result —
  a proofread resumes this agent, and so does a fix when it built on the `fixer` model.
- After every dispatch, append `Task <N>: dispatch <role> agent=<agentId>`
  to the ledger. `<agentId>` is the `agentId` the Agent tool result returns.
  A short note may follow the id, in parentheses, for example
  (base 47badfb); the token counter reads the id and ignores the note.
  Put a space between the id and the note.
  `<role>` is `implementer`, `task-reviewer`, `re-review`, `fix`,
  `final-reviewer` or `grader`. The final reviewer's task id is `final`, the grader's is `grading`.
- Never dispatch multiple implementation subagents in parallel (conflicts).

Template: [implementer-prompt.md](implementer-prompt.md)

### 2. Handle the report

Implementer subagents report one of four statuses. Handle each appropriately:

**DONE:** Do the check that the grade asks for (step 3). For a task with a review: generate the review package (`scripts/review-package PLAN_FILE BASE HEAD`, from this skill's directory — it prints the unique file path it wrote; BASE is the commit you recorded before dispatching the implementer — never `HEAD~1`, which silently drops all but the last commit of a multi-commit task), then dispatch the task reviewer with the printed path. Before the check, append `Task <N>: implemented` to the ledger and sync the checklist (Plan Checklist (DGS-634)).

**DONE_WITH_CONCERNS:** The implementer completed the work but flagged doubts. Read the concerns before proceeding. If the concerns are about correctness or scope, address them before the check. If they're observations (e.g., "this file is getting large"), note them and proceed to the check. Before the check, append `Task <N>: implemented` to the ledger and sync the checklist (Plan Checklist (DGS-634)).

**NEEDS_CONTEXT:** The implementer needs information that wasn't provided. Provide the missing context and re-dispatch.

**BLOCKED:** The implementer cannot complete the task. Assess the blocker:
1. If it's a context problem, provide more context and re-dispatch with the same model
2. If the task requires more reasoning, pause it and propose the next level or the `backup` model to your human partner
3. If the task is too large, break it into smaller pieces
4. If the plan itself is wrong, escalate to the human

**Never** ignore an escalation or force the same model to retry without changes. If the implementer said it's stuck, something needs to change.

If the implementer asks questions — before starting or mid-task — answer
clearly and completely, provide additional context if needed, and don't
rush it into implementation.

### 3. Review the task

The grade decides the check:

- **Light:** read the test output file. When the covering tests pass, go to step 5.
- **Standard:** resume the implementer once, at the same effort: "Read the brief again, then read your whole diff as if someone
  else wrote it. Fix what is wrong or missing. Run the covering tests again and append the raw output to the test output file."
  Append `Task <N>: proofread (<K> changes)`. When the covering tests pass, go to step 5.
- **Heavy, and every task with risk 2:** the task review below. Never skip it. A proofread or a self-review never replaces it.
- **Tests that fail** are the next try, when one is left: resume the implementer with the raw output. No try left: Limits and Switches.

When there was no task review, the final whole-branch review is the first independent look at the task.

Per-task reviews are task-scoped gates. The broad review happens once, at the
final whole-branch review. Never accept a report missing either verdict — spec
compliance AND task quality are both required.

- Hand the reviewer its diff as a file: run this skill's
  `scripts/review-package PLAN_FILE BASE HEAD` and pass the reviewer the file path
  it prints (or, without bash: run `scripts/check-attribution BASE HEAD` first — stop and fix
  the commit if it reports a hit, before doing anything else — then `git log --oneline`,
  `git diff --stat`, and `git diff -U10` for the range, redirected to one uniquely named
  file). The output never enters your own context, and the reviewer sees
  the commit list, stat summary, and full diff with context in one Read
  call. Use the BASE you recorded before dispatching the implementer —
  never `HEAD~1`, which silently truncates multi-commit tasks. Never
  dispatch a task reviewer without a diff file.
- **Reviewer inputs:** the task reviewer gets three paths — the same brief
  file, the test output file, and the review package — plus the global
  constraints that bind the task. Never give it the implementer's report, a summary of it, or the name of the
  model that built the code. Give facts, not claims.
- The global-constraints block you hand the reviewer is its attention
  lens. Copy the binding requirements verbatim from the plan's Global
  Constraints section or the spec: exact values, exact formats, and the
  stated relationships between components ("same layout as X", "matches
  Y"). The reviewer's template already carries the process rules (YAGNI,
  test hygiene, review method) — the constraints block is for what THIS
  project's spec demands.
- Do not add open-ended directives like "check all uses" or "run race tests
  if useful" without a concrete, task-specific reason
- Do not ask a reviewer to re-run tests the implementer already ran on the
  same code — the test output file carries the evidence
- Do not pre-judge findings for the reviewer — never instruct a reviewer to
  ignore or not flag a specific issue. If you believe a finding would be a
  false positive, let the reviewer raise it and adjudicate it in the review
  loop. If the prompt you are writing contains "do not flag," "don't treat X
  as a defect," "at most Minor," or "the plan chose" — stop: you are
  pre-judging, usually to spare yourself a review loop.
The task reviewer may report "⚠️ Cannot verify from diff" items — requirements
that live in unchanged code or span tasks. These do not block the rest of the
review, but you must resolve each one yourself before marking the task
complete: you hold the plan and cross-task context the reviewer
lacks. If you confirm an item is a real gap, treat it as a failed spec
review — it enters the fix loop with the other findings.

Template: [task-reviewer-prompt.md](task-reviewer-prompt.md)

When the task review returns its verdict, append `Task <N>: reviewed (clean)` or `Task <N>: reviewed (<K> findings)` to the
ledger and sync the checklist (Plan Checklist (DGS-634)). Role mode: append the line when your parent's verdict arrives.

### 4. The fix loop

The loop triggers when the review reports spec ❌, any Critical or Important
finding, or a ⚠️ item you confirmed as a real gap.

Before the loop starts, two routes leave it immediately:

- Record Minor findings in the progress ledger as you go
  (`Task <N>: minor (deferred): <one-liner>`), and point the final
  whole-branch review at that list so it can triage which must be fixed
  before merge. A roll-up nobody reads is a silent discard. Minor findings
  never enter the loop.
- A finding labeled plan-mandated — or any finding that conflicts with
  what the plan's text requires — is the human's decision, like any plan
  contradiction: present the finding and the plan text, ask which governs.
  Do not dismiss the finding because the plan mandates it, and do not
  dispatch a fix that contradicts the plan without asking.
Everything else enters the loop. A fix round is one fix dispatch plus one
scoped re-review, and it uses one try. After the build, a Heavy or risk 2 task
has at most two fix rounds.

**Who fixes.** The `fixer` role. When the implementer ran on the same model as
the fixer, resume it and send it the open findings verbatim. Otherwise dispatch
a fresh fixer with the brief path, the review, the failing tests and both file
paths (report and test output). Send only what must be fixed: no style remarks
and no extras.

**Every round, either way:** the fixer fixes, re-runs the tests
covering the amended code, appends its fix report to the same report file and
the raw output to the same test output file, and returns the short contract.
Before re-dispatching the reviewer, confirm the test output file contains the
covering tests, the command run, and the output; dispatch the re-review once
all three are present. Name the covering test files in the fix message — a
one-line fix does not need the whole suite. Append the `Task <N>: dispatch ...` line as in step 1.

**The re-review is scoped.** Run `scripts/review-package PLAN_FILE FIX_BASE HEAD`
where FIX_BASE is the head the previous review saw, and dispatch
[re-review-prompt.md](re-review-prompt.md) with the findings list, the
brief, the test output file, and the printed diff path. The re-reviewer verdicts
each finding ADDRESSED or NOT ADDRESSED and flags new breakage in the fix
diff only. New Critical/Important breakage in the fix diff joins the open
findings list. Out-of-scope observations go to the ledger as deferred
minors — they never extend the loop.

**After each round,** append to the ledger:
`Task <N>: fix round <R>/<rounds allowed> (<X> addressed, <Y> open — <finding one-liners>; commits <a7>..<b7>)`

Never fix findings yourself in the controller session — your context stays
clean for coordination, and controller fixes skip review.

**The breaker.** Five times the money: stop and ask one level up (Limits and Switches). Never park a finding for that reason. When the
tries are used up and findings are still open, stop dispatching. When tests fail, pause and ask (Limits and Switches). Otherwise adjudicate each open finding yourself — you hold the plan and
the cross-task context the reviewer lacks:

- **The reviewer is wrong, or the point is contestable:** park it —
  `Task <N>: parked — <finding> — ruling: <why the code stands>`. The final
  review sees both sides.
- **Real, but nothing downstream builds on it:** park it the same way, with
  a ruling that says it's real and deferred.
- **Real and load-bearing** — a later task builds on it, or it reveals a
  plan defect: STOP. Append `Task <N>: BLOCKED — <reason>`, keep the work, and ask
  your human partner. Propose the next level or another model. Give them the finding, the plan text it collides with, and
  the fix history. Parking a structural failure lets every dependent task
  build on it and hands the final review a problem it cannot fix either.

Adjudicate only at the cap. Adjudicating earlier to end a loop is
pre-judging with a different name. Every adjudication is a ledger entry —
a silent discard is forbidden.

### 5. Complete the task

When the check of step 3 is clean — or every open finding is parked with a
ruling at the cap — first run:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts task-tokens --ticket <Key> --task <N> --ledger <workspace>/progress.md
```

Append the printed `Task <N>: tokens ...` line to the ledger. Same key rule
as the step-start block in Setup. Then append the completion line in the
same message as your other bookkeeping:

- `Task <N>: complete (commits <base7>..<head7>, tests pass)` for a task without a review
- `Task <N>: complete (commits <base7>..<head7>, review clean)`
- `Task <N>: complete (commits <base7>..<head7>, <K> parked)` after a
  tripped breaker

Copy each note from the builder and the reviewer to the ledger, one line each: `Note: Task <N>: <surprise, failed try or workaround>`.
Add your own, such as a changed plan or a switched model. The Completion Report is written from them.

Then mark the end of this task's window:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts task-end --ticket <Key> --task <N>
```

Same key rule as the step-start block in Setup.

Then stamp the task (Hallmark, DGS-546). The stamp needs the `task_end` just written:

```bash
dg clickup task-stamp --task <Key> --plan-task <N> --ledger <workspace>/progress.md --yes
```

Same key rule as the checklist sync: a ClickUp key (`DGS-<n>`) stamps, any other key or none skips. A non-zero exit never blocks
the build: print a warning, append `Task stamp: failed (<first stderr line>)` to the ledger and go on.

Then sync the checklist (Plan Checklist (DGS-634)): the `complete` line ticks Fix, and the task item with it.

Then mark the todo complete and move on. Never move to the next task while
the review has open Critical/Important issues that are neither fixed nor
parked-with-ruling at the cap.

## Plan Checklist (DGS-634)

When `<Key>` is a ClickUp key (`DGS-<n>`), the ticket's "Plan" checklist (made by writing-plans, DGS-631) follows the build. Each
sync recomputes the whole checklist from the ledger, never from memory:

```bash
dg clickup checklist sync --task <Key> --plan PLAN_FILE --ledger <workspace>/progress.md --yes
```

A task without a review needs no `reviewed` line: its `complete` line ticks Review too. The ledger lines it reads: `Task <N>: implemented` (Implement), `Task <N>: reviewed (clean)` or
`Task <N>: reviewed (<K> findings)` (Review), `Task <N>: complete` (Fix; "Fix (none needed)" when the task had no fix round),
`Task final: reviewed (clean)` or `Task final: reviewed (<K> findings)` (Whole-branch review), `Task final: complete`
(Whole-branch fixes; "(none needed)" when no fix wave ran). A task item ticks when its three children are ticked. Sync after each
of those lines and after a plan revision (a task added, split or dropped). Any other key or none: skip. The key is the one the
build runs under (a subtask build has its own checklist). A non-zero exit never blocks the build: print a warning, append
`Checklist sync: failed (<first stderr line>)` to the ledger and go on; the next sync heals it.

## Role Mode (a herdr Builder)

This section applies only when the ledger says `Review mode: role`: a conductor
started this session as a Builder and set `DIGISMITH_REVIEW_MODE=role`. In `hand`
mode ignore this section; every other part of this skill applies unchanged.

In role mode a Builder never starts a review and never runs one (DGS-529). A
conductor or a Maestro starts every review. This section replaces three steps:
"Review the task" in the Task Loop (step 3), the re-review dispatch in the
fix loop (step 4), and the final reviewer dispatch in "Final Review". Everything
else stays: the grading, the implementer, the proofread, the tries, the breaker,
the ledger and the deferred-minor lines.

**After each Heavy or risk 2 task**, instead of dispatching a task reviewer (a Light or Standard task needs no STOP: do its check of
step 3 and go on):

1. Run `scripts/review-package PLAN_FILE BASE HEAD` as step 3 says (the
   attribution check runs inside it), then
   `dg reviewer pack --type task --ticket <KEY> --task <N> --workspace <workspace> --plan PLAN_FILE --base BASE --head HEAD --diff <review package path> --brief <brief path> --report <test output path> --standards <each standards file the brief names>`.
   It prints `pack: <folder>` and `model: <id>`. The model is the role's, not yours.
   Pass `--base`, `--head` and `--fix-base` as commit hashes of 7 to 40 hex
   characters, for example `--head $(git rev-parse --short HEAD)`. Never use a ref
   name like `HEAD`: `scripts/review-package` accepts refs, but `dg reviewer pack` does not.
   `<KEY>` is the `**Key:**` line of the ticket's `ticket.md`, for example
   `DGS-566`, or `none` when the work has no tracker key. Pass the same value
   in every pack of the ticket. The Reviewer takes the key from the `ticket:`
   line of `pack.md`.
2. Append `Task <N>: review requested` to the ledger.
3. Report one line, `STOP: task-review-ready <pack folder>`, and wait. Do not
   start another task and do not review the diff yourself.
4. Your parent sends the report path and a verdict. Read the report. On
   `Needs fixes`, run the fix loop of step 4 with the findings as written
   (verify ⚠️ items yourself, as that step says). For each fix round, build
   the scoped re-review package, run
   `dg reviewer pack --type task --ticket <KEY> --task <N> --round <R+1> --workspace <workspace> --base BASE --head HEAD --diff <scoped review package path> --brief <brief path> --report <test output path> --fix-base <previous head> --findings-in <workspace>/findings-task-<N>-r<R>.md --standards <each standards file the brief names>`
   and report `STOP: task-review-ready <pack folder>` again. Never dispatch the re-reviewer.
5. When your parent says "task <N> review clean", complete the task as step 5 says.

**After the last task**, instead of dispatching the final reviewer: build the
package with `scripts/review-package PLAN_FILE MERGE_BASE HEAD`, run
`dg reviewer pack --type ticket --ticket <KEY> --workspace <workspace> --plan PLAN_FILE --base MERGE_BASE --head HEAD --diff <path> --ticket-file <ticket.md> --spec <design.html> --ledger <workspace>/progress.md --standards ...`,
append `Task final: review requested`, report `STOP: ticket-review-ready <pack folder>`
and wait. The ONE fix wave, the one scoped re-review (another pack and another STOP) and the
adjudication of residuals work as "Final Review" describes, with your parent
starting each review. After the fix wave, build the scoped package with
`scripts/review-package PLAN_FILE FIX_BASE HEAD`, then run
`dg reviewer pack --type ticket --ticket <KEY> --round 2 --workspace <workspace> --plan PLAN_FILE --base MERGE_BASE --head HEAD --diff <scoped review package path> --report <workspace>/final-fix-report.md --fix-base <head before the fix wave> --findings-in <workspace>/findings-ticket-final-r1.md --standards ...`
and report `STOP: ticket-review-ready <pack folder>`.

Where the re-review files come from: `--findings-in` is the open findings file,
`<workspace>/findings-<type>-<id>-r<R>.md`, a file you write that lists the
open findings, one per line, each with its id (for example `F1`). `dg reviewer
pack` only checks that the file exists and copies it into the pack for the
re-reviewer; it does not parse it. `--report` always takes raw test output, never the builder's own
report: for a task the test output file, for the ticket re-review
`<workspace>/final-fix-report.md`, where the one fix subagent writes only its test commands and their raw output.

**Verdict lines.** When a finding is decided, append one ledger line for it:
`Review task <N> r<R>: F<n> -> fixed (<commit>)`, `... -> parked (<ruling>)` or
`... -> rejected (<reason>)`; for the final review
`Review ticket final r<R>: F<n> -> <verdict> (<reason>)`. A ruling that comes
from the Maestro reaches you in your parent's message; append it as written.
`parked` and `rejected` need a reason. Never leave a finding without a line:
`dg reviewer table` fails on it. In a verdict line `r<R>` is the raising round or a
later round: the round of the review pack that raised the finding (the `-r<R>`
of its pack folder), or the round of a re-review that rules on it again. Write
the ruling of a re-review the same way, naming the finding id the earlier pack
raised: `Review task 4 r2: F1 -> fixed (commit abc1234)`. `dg reviewer table`
shows the latest ruling per finding. A line that names a finding no pack
raised, or whose round is lower than the round that raised
the finding also makes it fail. When a fix starts, you may append the interim
line `Review task 2 r1: F1 -> fixing (check every commit)`. A final line (fixed,
parked or rejected) must follow it, or `dg reviewer table` fails with
"fix not finished". The table shows the final ruling; `--json` keeps the `fixing`
line in the history. Never delete or edit an earlier verdict line; add a new one.

**Final review lines.** `digismith:report-implementation` reads the same
whole-branch lines in every mode, so write them here yourself; never add them by
hand later. When your parent returns the round 1 result of the ticket review,
before any fix wave, append
`Final review (base <MERGE_BASE>..<HEAD>, <model>): <one-line verdict and finding summary>`.
`<MERGE_BASE>` and `<HEAD>` are the hashes you gave the pack. `<model>` is the
`model:` line the ticket pack command printed. Name each finding as
`F<n> <severity> <what>`, or write `no findings`. After the one fix wave and its
scoped re-review, append
`Scoped re-review (fix base <FIX_BASE>..<HEAD>, <model>): <verdict>`. Here
`<FIX_BASE>` and `<HEAD>` are the `--fix-base` and `--head` hashes of the round
2 pack, and `<model>` is the `model:` line of the round 2 pack command. For a
ticket finding decided `parked`, write its
verdict line and also
`Final review: parked — F<n> <finding> — ruling: <why>`. A `fixed` or `rejected`
finding needs only its verdict line. Do not change the `Review ticket final`
verdict lines: `dg reviewer table` reads them.

**Waiting is the rule here.** "Continuous execution" above has one exception in
role mode: you wait at each `STOP: ...-review-ready` until your parent answers.
If `dg reviewer pack` fails, report the error to your parent and wait. Never fall
back to reviewing yourself.

## Final Review

Mark the start of the final review's window (role mode runs this line too; it replaces only the dispatch):

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts task-start --ticket <Key> --task final
```

Same key rule as the step-start block in Setup.

Send the Steward its event (DGS-551; the whole-branch review starts). Same key rule as the block above; no key: skip silently:

```bash
dg steward event review-started --ticket <Key> --hook --by worker || true
```

The command prints its own line on a refusal or an error; `|| true` keeps a non-zero exit from blocking. Read the printed line and go on. A refusal (the ticket is in another status, for example a ticket built by hand) is normal: the Steward logs it; do not retry.

The final whole-branch review gets a package too: run
`scripts/review-package PLAN_FILE MERGE_BASE HEAD` (MERGE_BASE = the commit the
branch started from, e.g. `git merge-base main HEAD`) and include the
printed path in the final review dispatch, so the final reviewer reads
one file instead of re-deriving the branch diff with git commands. Dispatch
with the agent type `digismith:scripture-review` (see Model Selection), using
superpowers:requesting-code-review's
[code-reviewer.md](../requesting-code-review/code-reviewer.md). Point it at
the ledger's deferred-minor and parked lines so it can triage which must be
fixed before merge. Append the `Task final: dispatch final-reviewer ...` line
as in step 1.

When the final review returns its verdict, append `Task final: reviewed (clean)` or `Task final: reviewed (<K> findings)` and
sync the checklist (Plan Checklist (DGS-634)). Role mode: append the line when your parent's verdict arrives.

If the final whole-branch review returns findings, dispatch ONE fix subagent
(the `fixer` role) with the complete findings list — not one fixer per finding.
Per-finding fixers each rebuild context and re-run suites; a real
session's final-review fix wave cost more than all its tasks combined.
Then run exactly one scoped re-review of the fix wave
(`scripts/review-package PLAN_FILE FIX_BASE HEAD` over the fix range,
[re-review-prompt.md](re-review-prompt.md)).
Adjudicate any residual findings as in the task loop's breaker: park with
rulings, or stop on load-bearing ones. There is no second fix wave —
residual load-bearing findings surface to your human partner when
finishing-a-development-branch presents the options.

Once the final review is clean (its fixes verified), append `Task final: complete` and sync the checklist
(Plan Checklist (DGS-634)) so the end state is right.

Once the final review is clean, before the report and the Finish step, mark the end of the final window and of the step:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts task-end --ticket <Key> --task final
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-end --ticket <Key> --step implementation
```

Same key rule as the step-start block in Setup.

Then stamp the final window, while the ledger still exists (the Finish step deletes it):

```bash
dg clickup task-stamp --task <Key> --plan-task final --ledger <workspace>/progress.md --yes
```

Same key rule and failure rule as the task stamp above: warn, append `Task stamp: failed (<first stderr line>)`, go on.

## Finish

When the final whole-branch review is clean and its fixes are merged,
run the next two blocks after digismith:report-implementation and before the deletion.

First send the review reports and the ledger summary to the ClickUp ticket. They live in the workspace, which the deletion below removes, so this must come first. No key or a Jira key: skip silently:

```bash
dg clickup attach-record --task <Key> --kind reviews --workspace <workspace> || true
dg clickup attach-record --task <Key> --kind ledger-summary --workspace <workspace> || true
```

The command prints its own line on a refusal or an error; `|| true` keeps a non-zero exit from blocking. Read the printed line and go on.

Same key rule as above. When the command prints a line that starts with `warn:`, append `Attach record: failed (<that line>)` to the ledger when one exists, and go on. If the classifier blocks the command, tell your conductor; the conductor attaches the file. Status moves follow SOP DGS-731.

`findings.md` is attached only in an `executing-plans` build (no SDD workspace); an SDD build attaches `reviews.md` only (the same table).

Then take the token snapshot:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts snapshot --ticket <Key> --ledger <workspace>/progress.md --write
```

Use the key from the step-start block in Setup. Then save the notes for the Completion Report, next to the plan file:

```bash
if grep -q '^Note: ' <workspace>/progress.md; then
  grep '^Note: ' <workspace>/progress.md > <plan folder>/completion-notes.md
  git add <plan folder>/completion-notes.md
  git commit -m "docs: notes for the completion report" -- <plan folder>/completion-notes.md
fi
```

Then delete this plan's workspace
(`rm -rf <workspace>`) — the git history is the record now. Sibling
directories belong to other plans; leave them alone.

Use digismith:finishing-a-development-branch.

## Common Rationalizations

| Excuse | Reality |
|--------|---------|
| "Close enough on spec compliance" | Reviewer found spec gaps = not done. Fix or hit the cap and adjudicate — those are the only exits. |
| "I'll fix it myself, dispatching is overhead" | Controller fixes pollute your context and skip review. Resume the implementer. |
| "One more round will converge" | Past the cap, rounds don't converge — the failure is structural. Adjudicate and route. |
| "The reviewer will just find something new anyway" | Scoped re-reviews verify fixes; they cannot wander. New findings on untouched code go to the ledger, not the loop. |
| "This finding is obviously wrong, I'll drop it" | You adjudicate only at the cap, and every ruling is a ledger entry. Silent discards are forbidden. |
| "This task is simple, no need to grade it" | The grade sets the model, the check and the budget. The plan already has it. A missing grade costs one grader call. |
| "The model failed, a stronger one will do it" | A switch is your human partner's choice. Save, pause, propose. |
| "The fix was small, skip the re-review" | Unreviewed fixes are how regressions land. Every round ends with a scoped re-review. |
| "This task looks fine, skip its check" | The grade decides the check, not your impression. Risk 2 always gets a review. |
| "Ledger bookkeeping is overhead" | The ledger is what survives compaction. Controllers without one have re-dispatched entire completed task sequences. |

## Example Workflow

```
You: I'm using Subagent-Driven Development to execute this plan.

[Setup: worktree verified]
[Read plan file once: docs/superpowers/plans/feature-plan.md]
[Resolve workspace: scripts/sdd-workspace docs/superpowers/plans/feature-plan.md — no ledger inside, fresh start]
[Create todos for all tasks]
[Copy the plan's Task Grades to the ledger: Task 1 total=2 level=Light, Task 2 total=7 level=Heavy]

Task 1: Hook installation script

[Run task-brief for Task 1; dispatch a build-small implementer at low effort with brief + report paths + context]

Implementer: "Before I begin - should the hook be installed at user or system level?"

You: "User level (~/.config/superpowers/hooks/)"

Implementer: [Later]
  - Implemented install-hook command
  - Added tests, 5/5 passing
  - Self-review: Found I missed --force flag, added it
  - Committed

[Light: read task-1-tests.txt, the covering tests pass, no review]

[Ledger: Task 1: complete (commits a1b2c3d..d4e5f6a, tests pass)]

Task 2: Recovery modes

[Run task-brief for Task 2; dispatch a build-hard implementer with brief + report paths + context]

Implementer: [No questions]
  - Added verify/repair modes
  - 8/8 tests passing
  - Committed

[Run review-package PLAN_FILE BASE HEAD; dispatch task reviewer with the printed path]
Task reviewer: Spec ❌:
  - Missing: Progress reporting (spec says "report every 100 items")
  Issues (Important): Magic number (100)

[Fix round 1, try 2 of 3: the builder ran on the fixer model, so resume it with both findings]
Implementer: Added progress reporting, extracted PROGRESS_INTERVAL constant.
  Re-ran test/recovery.test.js — 10/10 passing. Fix report appended.

[Run review-package PLAN_FILE FIX_BASE HEAD; dispatch scoped re-review]
Re-reviewer: Missing progress reporting — ADDRESSED (src/recovery.js:41).
  Magic number — ADDRESSED (src/recovery.js:7). New breakage: none.
  Verdict: all findings addressed.

[Ledger: Task 2: fix round 1/2 (2 addressed, 0 open; commits d4e5f6a..b7c8d9e)]
[Ledger: Task 2: complete (commits d4e5f6a..b7c8d9e, review clean)]

...

[After all tasks]
[Run review-package PLAN_FILE MERGE_BASE HEAD; dispatch final code-reviewer on the review model]
Final reviewer: All requirements met. Deferred minors triaged: none block merge.

[Delete this plan's workspace — the record now lives in git]

Done! Using digismith:finishing-a-development-branch.
```
