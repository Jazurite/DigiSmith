# Provenance

Source: Superpowers plugin (claude-plugins-official marketplace)
Upstream repository: https://github.com/obra/superpowers
Version: 6.2.0
Plugin cache directory: 44c9b2d6e889
Cloned: 2026-08-20

## Skills vendored (verbatim, byte-identical to source)

- dispatching-parallel-agents
- receiving-code-review
- systematic-debugging
- test-driven-development
- using-git-worktrees
- using-superpowers
- verification-before-completion
- writing-skills

## Skills activated (diverged from source)

- **finishing-a-development-branch** — map item **W.4**, activated 2026-09-04.
  Option 1 ("Merge Locally") now pushes `<base-branch>` to origin after a
  successful merge and green tests. **Further diverged by Y** (2026-09-05): Option 1
  now fires a `post-finish` lifecycle hook after pushing and cleaning up — see
  `.digismith/hooks/post-finish/` and `fire-lifecycle-hook.md` in this skill's own
  folder. W.4.1's version-bump (previously wired directly into this file) is now
  the first stock hook there, alongside a new plugin-cache-reinstall hook. See
  the frozen letter map (DGS-356), map items W and Y. **Further diverged by W.4.1's merge-pinning pass**
  (2026-09-12): Option 1 now pins the merge range as
  `refs/digismith/post-finish/<feature-branch>/{base,head}` right after `git merge` and deletes
  both pins after the `post-finish` hooks fire; `fire-lifecycle-hook.md` gained the "Merge-range
  pins" contract those hooks read.
  **Further diverged by DGS-85** (2026-09-26, lineage A.1): Step 7 no longer writes
  `.digismith/sessions/` handoffs or clears the session itself. It hands off to the new native
  `digismith:handoff` skill, which owns the per-lineage handoff note and the `clear_context`
  preference.
- **brainstorming** — map item **W.5**, activated 2026-09-04 (alongside
  `writing-plans`, below). Now self-detects DigiSmith-tracked work and writes
  to `.digismith/docs/<slug>/design.html` in HTML instead of its own upstream
  Markdown default — absorbing map item Q's logic, which is now retired. See
  the frozen letter map (DGS-356), map item W. **Further diverged by W.13** (2026-09-26):
  `scripts/start-server.sh` gained a `--slug <slug>` flag nesting mockup
  output under `.digismith/brainstorm/<slug>/` instead of a flat per-session
  bucket, and its brainstorm root moved to `.digismith/brainstorm/` (renamed
  from `.superpowers/brainstorm/`).
- **writing-plans** — map item **W.5**, activated 2026-09-04 (alongside
  `brainstorming`, above). Now writes to `.digismith/docs/<slug>/plan.md` for
  DigiSmith-tracked work instead of its own upstream default. See the frozen letter map (DGS-356), map item W. **Further diverged by W.6** (2026-09-04): its Execution
  Handoff step now decides inline-vs-subagent-driven by autonomous complexity reasoning instead
  of presenting Superpowers' original live question.
- **executing-plans** — map item **W.6**, activated 2026-09-04. Gained a lightweight ledger
  (nested inside the plan's own docs folder as `.sdd-workspace/progress.md` as of **W.13**,
  2026-09-26 — originally `.superpowers/sdd/<plan-basename>/progress.md`; first line
  `# Inline-execution ledger`) and
  a per-task self-check step it never had before — DigiSmith's `writing-plans` now dispatches
  here directly for low-complexity plans instead of defaulting to
  `subagent-driven-development` unconditionally. See the frozen letter map (DGS-356), map item W.
- **subagent-driven-development** — map item **W.7**, activated 2026-09-05. Gained one guard
  paragraph in its Setup section's pre-flight conflict scan, closing a rationalization loophole
  a live session hit (found a Global Constraint contradicting the actual codebase, reasoned
  "this is just my own wording bug, not a real conflict," and silently fixed it instead of
  asking). See the frozen letter map (DGS-356), map item W. **Further diverged by W.8** (2026-09-11): a new
  `scripts/check-attribution` is now called by `scripts/review-package` before any review
  package is written, blocking on any AI/assistant attribution found in the commit range's
  messages; `task-reviewer-prompt.md` gained an explicit no-attribution policy line, and the
  Step 3 manual "without bash" fallback gained the same check inline. See the frozen letter map (DGS-356), map item W. **Further diverged by W.11** (2026-09-24): `check-attribution` now
  sources its attribution regex from a new `scripts/git-hooks/attribution-pattern.sh` instead of
  declaring it inline, so the same pattern also backs a new `commit-msg` git hook that catches
  ad-hoc commits outside any review flow — see the frozen letter map (DGS-356), map item W. **Further
  diverged by W.13** (2026-09-26): `scripts/sdd-workspace` now nests the workspace inside the
  plan's own folder (`.sdd-workspace/` for a plan literally named `plan.md`, else a
  `.sdd-workspace-<plan-basename>/` sibling) instead of resolving to the plan directory itself,
  also fixing a basename collision between differently-named plan files sharing one folder.
  **Further diverged by DGS-85** (2026-09-26): its four `superpowers:finishing-a-development-branch`
  call sites now point at `digismith:finishing-a-development-branch`; W.3's call-site cutover had
  missed them. **Further diverged by DGS-529** (2026-10-17): an owner header line and a "Findings Block" section on `task-reviewer-prompt.md` and `re-review-prompt.md`; a Role Mode section and a `scripts/review-mode` script in SDD itself (see the DGS-529 spec, section 15). **Further diverged by DGS-811** (2026-12-23): every
  task is graded first, the grade sets the model, the check and the budget, only Heavy and risk 2 tasks get a task
  review, and no model, seat or provider changes without Jack's yes (`standards/scripture/`).
- **requesting-code-review** — map item **W.8**, activated 2026-09-11. Its shared
  `code-reviewer.md` template (used both as `subagent-driven-development`'s own final
  whole-branch review template and standalone) now runs `scripts/check-attribution` as a
  mandatory step alongside its existing diff commands — a hit is an automatic Critical finding,
  full stop, regardless of the rest of the diff. See the frozen letter map (DGS-356), map item W. **Further diverged by DGS-529** (2026-10-17): an owner header line and a "Findings Block" section on `code-reviewer.md`.

## License

MIT (Jesse Vincent, 2025) — see `LICENSE` in this folder.

## Sync policy

Baseline commit (the original clone, before any divergence):
`a6418858b5374c2506d1ff799b2dcb418bff53d1` — 2026-08-20,
"feat(vendor-superpowers-skills): clone all 14 Superpowers skills verbatim".

An on-demand check exists: `node scripts/check_vendored_skills.ts` (map
item **W.2**, revised by **W.2.1** 2026-09-05) 3-way-diffs every vendored skill against this
baseline and a shallow clone of the upstream GitHub repository's current default-branch tip
(no local Superpowers installation required), reporting
upstream drift and local divergence separately so an activated skill's
own edits are never confused with genuine upstream changes. Still
manual-trigger, not automatic-schedule or auto-merge — this is a
read-only report a human reviews and decides from, not a sync/merge
system, consistent with DigiSmith staying a personal tool. Note: this
only detects drift in files that existed at the baseline commit — a
file upstream has added to a skill since then is not detected;
extending coverage to newly-added upstream files is a possible future
enhancement, not built here. See the frozen letter map (DGS-356), map item W.

## Activation

A vendored skill above is "dormant" until a future brainstorm activates
it — **finishing-a-development-branch** (W.4), **brainstorming**/**writing-plans** (W.5), and
**executing-plans** (W.6) have gone through this, all on 2026-09-04; every
other skill in this file is still an inert,
unused copy that nothing in DigiSmith calls into. Activating one means:

- Editing its `skills/<name>/` copy with the actual content
  changes wanted. (Folders were renamed 2026-09-04, dropping the
  `vendored-` prefix, once live-testing confirmed the clean frontmatter
  `name:` field really does win over the folder name for invocation —
  see the note below.)
- Updating DigiSmith's own internal call sites that reference
  `superpowers:<name>` to reference `digismith:<name>` instead.
- Rewriting any internal `superpowers:<name>` cross-references inside the
  activated skill's own body (e.g. one skill's file telling the reader to
  "use `superpowers:finishing-a-development-branch`") so it points at the
  vendored/activated copy instead of chaining back to the still-live
  upstream skill — covered at a high level by the design spec's Error
  Handling section; noted here explicitly since this is the checklist
  someone actually opens at activation time.
- Deconflicting the `description:` frontmatter field from the
  still-active `superpowers:<name>` original, so automatic skill
  selection can't pick the wrong one once content diverges. Today both
  descriptions are identical and harmless (bodies are identical too, and
  DigiSmith's call sites are always explicitly prefix-qualified), but that
  stops being true the moment a vendored copy's content changes. Do this
  by appending a fork-provenance tag to the end of the existing
  description text: `(DigiSmith fork of Superpowers' <name>)` — e.g.
  `description: Use when implementation is complete... (DigiSmith fork of
  Superpowers' finishing-a-development-branch)`. Visible from a skill
  listing, not just from opening the file.
- Recording the switch in `MEMORY.md`.

**Resolved by the 2026-09-04 rename, not left for `brainstorming`'s
activation as originally planned:** `skills/brainstorming/SKILL.md`
(around line 151) references `skills/brainstorming/visual-companion.md`
— previously stale (the file actually lived at
`skills/vendored-brainstorming/visual-companion.md`), now correct by
coincidence since the folder rename moved the real file to exactly the
path the reference already pointed at.
