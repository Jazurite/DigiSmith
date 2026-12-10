# OCL-141 spec: the Refiner role card

Refinement only. No code. Written 2026-11-25 20:05 UTC+7 [13:05 UTC].

## Problem

Refinement has no role card. Three places do the work with three different texts:

1. The factory path. The Director starts a "refine worker" from `skills/director/refine-brief.md`. The brief holds the shape of the job and the STOP line. It does not say how to write a spec, a plan, the build tickets, the Definition of Ready or the Sign-off proposal.
2. The attended path. A Maestro or conductor started a worker with a one-off brief (October: `.digismith/sessions/dgs-567/brief.md` and others). The brief had a "Refiner part" at checkpoint 3. The output went to `refiner.md` in the board folder (DGS-549, DGS-567, DGS-568). Each Maestro wrote that part again by hand.
3. The Director card (`skills/director/SKILL.md`) holds refine flow rules that belong to the worker, not to the Director.

The Reviewer has one card (`skills/reviewer/SKILL.md`) and one brief (`skills/reviewer/brief.md`). The Researcher has the same. The Refiner should too.

## Done when (Jack, 2026-11-25 UTC+7)

A Refiner role card exists (like `digismith:reviewer`) and holds every refining step: the spec, the plan, the build tickets, the Definition of Ready, the Sign-off proposal, the STOPs and the report. The Director only starts a Refiner and runs the refine gate, and points to the card. The attended path starts a Refiner on the same card. `skills/director/refine-brief.md` is retired, and its content is in the card.

## Decisions (technical, taken here)

1. **Home.** `skills/refiner/SKILL.md` (the card) and `skills/refiner/brief.md` (the brief template). Same layout as `skills/reviewer/` and `skills/researcher/`. The skill name is `refiner`, so the card is `digismith:refiner`.
2. **One card, two modes.** Like the Reviewer's hand and role modes, but chosen by who started the Refiner:
   - **factory mode**: the Director started it from a refine order. Nobody answers in the pane. The gate is the clean plan-Reviewer report. A question only Jack can answer ends the work with a STOP line.
   - **attended mode**: a Maestro or a conductor started it. Jack or the Maestro answers in the pane. The three checkpoints of October stay (spec, plan, Refiner output).
   The steps of the work are the same in both modes. Only the gates differ.
3. **What the Refiner writes** (all in the board folder `.digismith/board/<KEY>—<slug>/`, uncommitted):
   - `spec.md`: the problem, the decisions, what is out of scope, open questions (none may stay open for a Builder).
   - `plan.md`: the plan in the style of `digismith:writing-plans` (tasks, files, test code, commands, expected result).
   - `refiner.md`: the Refiner report. Sections: Build tickets, Ranking, Definition of Ready, Sign-off proposal, Refinement end mark. Same shape as the October files.
4. **The Director attaches `refiner.md` too.** Today it attaches `spec.md` and `plan.md`. The report holds the Sign-off proposal and the Definition of Ready, and Jack reads it at the `to do` decision. The refinement gate (`refineRelease`) still reads only `spec.md` and `plan.md`. It does not change.
5. **STOP lines** (the card owns them; the Director watches for them):
   - `STOP: plan-ready <board folder>`: spec, plan and `refiner.md` are ready. Printed once per round (round 1; round 2 after a relay).
   - `STOP: needs-decision <one question>`: factory mode only. Only Jack can decide (product, taste, names, scope, or any Jack-only authority id). The Refiner stops and waits. The Director runs `dg director refine-release --ticket <KEY> --result escalated --question "<the question>"`. Today the escalation exists but nothing tells the Director when to use it from the worker's side.
   - `done`: the last line after the Director says the review is clean.
6. **The brief** is a thin template with placeholders: `{{AGENT}}`, `{{KEY}}`, `{{SEAT}}`, `{{MODE}}`, `{{BOARD}}`, `{{ORDER}}`, `{{PLUGIN_ROOT}}`. It says "read the card, follow it" and repeats only the rules that must not be missed. It does not copy the card. Same rule as the Reviewer brief.
7. **The run.** The Refiner is a run of kind `role` (limit 1): started through `dg run start --ticket <KEY> --role other --order <order path> --seat <seat> ...`, agent name `<key lower case>-refiner` (for example `ocl-141-refiner`). `roleOf` in `packages/cli/src/run/role.ts` already gives such a name role `other` from `herdr`, and `kindOf` gives kind `role`. No change in the run code.
8. **Session registration.** The brief orders `entry.ts session --ticket <KEY> --role worker`. `worker` is an existing value in `ROLES` (`packages/cli/src/tokens/entry.ts`). Adding a `refiner` value is out of scope: it would change the token counter and its reports.
9. **Who starts a Refiner.** The Director (factory mode, from a refine order, under the role limit) or a conductor or Maestro (attended mode). A Builder, a Reviewer, a scout or a Researcher never starts one. Same rule as the Reviewer card.
10. **Authority text moves out of the Director card.** The Director card keeps: claim, start through `dg run start`, the Monitor watch, ask the project conductor for the plan Reviewer, relay once, `refine-round`, attach, `refine-release`, escalate, the 6-hour lock rule. Everything about how to write the spec, the plan and the report, and every rule for the worker's text, is only in the Refiner card. The Director card points to `skills/refiner/SKILL.md`.
11. **The retired brief.** `skills/director/refine-brief.md` is removed (a `git rm`, one commit, not a shell delete). Its rules move to the Refiner card and brief: docs only; no worktree, no branch; board folder; never scope a commit with the ticket key; never edit the ticket description; never write the "Authority change approved by Jack" line; name an authority path only when the plan changes it, and call the protected list "the protected paths (section 13, DEFAULT_PROTECTED)"; Mode Manual and Sign-off are not the Refiner's to change; no sudo, no delete, no new service; never answer a permission prompt; never read or print a token or a `.env` value; times UTC+7 first; no AI attribution.
12. **Lifecycle vs factory (glossary DGS-797).** The card says it in its first lines: the step "refinement" is the lifecycle (DigiSmith); the role "Refiner" is the factory (Oculus). The card names the step and the role apart and never uses one for the other.

## The card, section by section

Frontmatter: `name: refiner`; `description` starts with "Use when" (a Director or conductor or Maestro starts a Refiner, a worker is told to follow the Refiner card, or someone asks what the Refiner role is; not for a by-hand brainstorm, which is `digismith:brainstorming`).

1. **What it is.** The Refiner writes the spec, the plan and the report of one ticket and stops. It never builds, never reviews, never moves a status, never merges. Lifecycle vs factory line.
2. **Two modes.** Table: factory and attended: who starts, who answers, the gates.
3. **Parents and card.** The worker card has `role: refiner`-like fields as the Reviewer's has: `mandate` (order or brief path), `under` = the Director or the conductor or Maestro that started it.
4. **Start of a Refiner** (owner: Director, conductor or Maestro). Fill `skills/refiner/brief.md`; runbook "Start of a ticket" S0 to S6; `dg run start`; the run limit; seat from `dg director seat` (factory) or the runbook rule (attended). No worktree: start in the main checkout.
5. **Steps of the work** (the same in both modes):
   1. Register the session. Read the ticket (`dg clickup get-task`), the order, the "Done when" line and the code the ticket names.
   2. Spec (`spec.md`). Evidence first. Decide technical questions; list taste questions.
   3. Plan (`plan.md`), in the style of `digismith:writing-plans`. Each task small: one commit, so each Builder review has a small diff. The plan says the build runs in role mode (`DIGISMITH_REVIEW_MODE=role`), names the first use after the merge and says when a `dg` rebuild or a depot-clone pull is needed.
   4. Build tickets. One ticket unless a split pays (parallel work, smaller reviews, separate merges). Never split to cut the count or to raise it. Text only: the Refiner makes no ClickUp write.
   5. Ranking and dependencies between the tickets and against open tickets.
   6. Definition of Ready. A checklist in `refiner.md`. It matches what the refinement gate checks (spec and plan exist; no open blocker; Mode is not Manual; the plan names no unapproved authority path) and adds the rest: no open question for a Builder; each task has its test code, commands and expected result; first use named; no ClickUp write by a test.
   7. Sign-off proposal. One line: `Auto` or `Jack`, with the reason (Auto: internal tooling, no look, no wording for users, no personal data, no public surface). The Refiner proposes. It never sets the field.
   8. Refinement end mark: time UTC+7 [UTC] and who waits for what.
6. **Gates.**
   - Factory: `STOP: plan-ready <board>` → the Director asks the project conductor for a `ticket` plan Reviewer → clean: the Director attaches and releases. Dirty: the Director relays the confirmed findings once; the Refiner fixes in the same files and prints `STOP: plan-ready <board>` again; one scoped re-review.
   - Attended: checkpoint 1 (spec, Jack approves in the pane), checkpoint 2 (plan, the conductor and the Maestro check it), checkpoint 3 (`refiner.md`, the Maestro decides). Then wait. Jack moves the ticket to `to do`.
7. **The report** (`refiner.md`): sections and an example skeleton.
8. **Rules for the Refiner.** The rules of decision 11, in the card's own words.
9. **The run limit (DGS-665).** The same block as in the Reviewer and Researcher cards.
10. **Other cards.** Pointers to the Reviewer card, the Researcher card and the Director card.

## Where the work touches the code and the text

| What | Change |
|---|---|
| `skills/refiner/SKILL.md`, `skills/refiner/brief.md` | new |
| `skills/director/refine-brief.md` | retired (`git rm`) |
| `skills/director/SKILL.md` | refine flow and the two "do it yourself" moves point to the Refiner card; no copy of the worker's rules |
| `packages/cli/src/autonomous/director/refine.ts` | `renderRefineOrder` step 1 points to `skills/refiner/` and step 4 attaches `refiner.md` too; step 2 adds the `STOP: needs-decision` route |
| `packages/cli/src/autonomous/director/command.ts` | the "not done by code" message names the Refiner brief |
| `packages/cli/src/autonomous/director/card.test.ts`, `refine.test.ts` | the tests that read `refine-brief.md` read the Refiner card and brief; the order test expects the new text |
| `docs/director.md` | one line: the refine worker is the Refiner; link to the card |
| `skills/bootstrap/SKILL.md`, `skills/adopt/SKILL.md` | none in this ticket (see Not part of this ticket) |
| a new test for the Refiner card and brief | new, in the style of `scripts/researcher-skill.test.ts` |

## Authority

This ticket changes the Director's own card and code: the Director card, its refine code and its tests sit in the protected paths (section 13, DEFAULT_PROTECTED) and in the Director's authority list. The refinement gate will refuse this plan until Jack writes the line "Authority change approved by Jack: <date>: <the paths the gate names>" in the ticket description. The Refiner does not write that line and does not edit the ticket description. The plan names the exact paths so Jack can approve them.

The Director's authority lists and their tests stay as they are. They keep their entry for the retired brief name on purpose: a retired file name must still count as an authority path if someone brings it back. Removing the entry would shrink the guard, and that is a change only Jack decides.

The new folder `skills/refiner/` is not on the protected list today. Whether it should be is Jack's call. This ticket does not change the list.

## Not part of this ticket

- A `refiner` value in the token counter's `ROLES`, or a new run kind. Registration stays `worker`.
- Changes to `skills/bootstrap/SKILL.md` and `skills/adopt/SKILL.md`. The attended path today is Maestro or conductor orders that start a worker with a brief. The card gives them one brief to fill. Making `digismith:init` start a Refiner by itself is a later ticket.
- The Guide "refine a ticket" (DGS-764). It waits on this ticket and reads the card.
- Moving `skills/refiner/` onto the protected list.
- Any change to the refinement gate's checks, the readiness check or `refine-release`.
- A ClickUp write by the Refiner (child tickets, Sign-off field, status). The Maestro or Jack does those from the report.

## Open questions

None for a Builder. One for Jack, not blocking: put `skills/refiner/` on the protected list?

## First use after the merge

1. The factory: the next `refinement` ticket the Director claims. The order text names `skills/refiner/` and the worker follows the card. The Maestro checks it.
2. Rebuild `dg` in the main checkout (`pnpm --filter @digismith/cli build`): `refine.ts` changed, so the order text the scan writes changes.
3. Plugin update and the post-finish hooks 01 to 03, as for every merge. No cache flush.
