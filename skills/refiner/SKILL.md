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
3. **Plan (`plan.md`)**, in the style of `digismith:writing-plans`: tasks, files, test code, commands, expected results. Each task is small and is one commit, so each Builder review has a small diff. The plan says the build runs in role mode (`DIGISMITH_REVIEW_MODE=role`), says when a `dg` rebuild or a depot-clone pull is needed, and puts the Authority table first when the plan changes an authority path. Grade the tasks as `digismith:writing-plans` says (Task Grades): the build only reads the grades. A grader is not a review.
4. **Build tickets.** One ticket unless a split pays: parallel work, smaller reviews, separate merges. Never split to cut the ticket count or to raise it. Write the table in `refiner.md`: title, tasks, size, depends on. Text only: the Refiner makes no ClickUp write.
5. **Ranking.** The order of the tickets, the dependencies between them, the open tickets they wait on.
6. **Definition of Ready.** A checklist in `refiner.md`. Tick only what is true. It covers what the refinement gate checks (spec and plan exist; no open blocker; Mode is not Manual; the plan names no authority path Jack has not approved) and the rest: no open question for a Builder; each task has its grade, test code, commands and expected result; the first use is named; no ClickUp write by a test. An item that waits for Jack stays unticked and says so.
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
