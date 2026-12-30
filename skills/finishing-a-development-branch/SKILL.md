---
name: finishing-a-development-branch
description: Use when implementation is complete, all tests pass, and you need to decide how to integrate the work (DigiSmith fork of Superpowers' finishing-a-development-branch)
---

# Finishing a Development Branch

## Overview

**Core principle:** Verify tests → Detect environment → Present options → Execute choice → Clean up.

**Announce at start:** "I'm using the finishing-a-development-branch skill to complete this work."

Before Step 1, mark the start of this step:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-start --ticket <Key> --step finishing
```

Take `<Key>` from the board folder name, or from the branch or worktree name with `^([A-Za-z]+-[0-9]+)(__|-|$)`, uppercasing the first group (`dgs-2140` gives `DGS-2140`, never `DGS-214`). No key → use the slug of the pitch file as `<Key>`, in the `tokens/entry.ts` commands only; no slug either → skip, silently. A warning or non-zero exit never blocks the flow. Keep the key for the end block.

The end blocks also write the token snapshot. In DigiSmith's own repo it goes to the ticket's board folder. In any other repo it goes to the depot, never the client repo. Committing it stays with this flow's own rules.

## Step 1: Verify Tests

Run the project's full test suite (`npm test` / `cargo test` / `pytest` / `go test ./...`).

**If tests fail**, report the failures and stop — the menu comes after a green suite:

```
Tests failing (<N> failures). Must fix before completing:

[Show failures]
```

**If tests pass:** continue to Step 2.

## Step 2: Detect Environment

```bash
GIT_DIR=$(cd "$(git rev-parse --git-dir)" 2>/dev/null && pwd -P)
GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" 2>/dev/null && pwd -P)
# Capture now, while still inside the workspace — Step 5 changes directory
# before cleanup (Step 6) needs this value
WORKTREE_PATH=$(git rev-parse --show-toplevel)
```

This determines which menu to show and how cleanup works:

| State | Menu | Cleanup |
|-------|------|---------|
| `GIT_DIR == GIT_COMMON` (normal repo) | Standard 3 options | No worktree to clean up |
| `GIT_DIR != GIT_COMMON`, named branch | Standard 3 options | Post-merge cleanup (see Step 6) |
| `GIT_DIR != GIT_COMMON`, detached HEAD | Reduced 2 options (no merge) | Externally managed — leave in place |

## Step 3: Determine Base Branch

The base branch is whatever this work forked from — usually named in the
plan, the conversation, or the branch's upstream. If it is not already
known, ask: "This branch split from <your best guess> - is that correct?"
Confirm before merging: merging into the wrong base is expensive to undo.

## Step 3.5: Check for a Saved Finish Option

Before presenting Step 4's menu, check whether this repo already has a saved
default: invoke `digismith:preferences`' `get` operation for key
`finish_option` (that skill owns its own repo-resolution and invocation
details — this step never duplicates them).

**Only applies to the normal-repo / named-branch-worktree menu** (Step 2's
"Standard 3 options" row). The detached-HEAD 2-option menu never has a saved
default to check — skip this step entirely in that case and go straight to
Step 4's detached-HEAD menu.

**Returns `unset` — or any value other than `merge_locally`/`pr`** → no
saved default. Continue to Step 4 exactly as written, unchanged.

**Returns `merge_locally` or `pr`** → a saved default exists for this repo.
Check the human partner's own message for *this specific run* for either of
two distinct signals before doing anything else:

- **An explicit one-off override** — e.g. "push this as a PR instead," "merge
  this one locally this time." Changes only this run; the saved value is
  never touched.
- **An explicit permanent-change instruction** — e.g. "always PR this repo
  from now on," "stop merging locally here, always PR." Different from a
  one-off override: it applies this run's choice **and** overwrites the
  saved value, via `digismith:preferences`' `set` operation for key
  `finish_option` with the new value. Never infer this from a single
  override alone — it requires an explicit "from now on"/"always" framing,
  the same restraint `writing-plans`' Execution Handoff already applies to
  reading "the user's original request was also to start work" rather than
  guessing at intent.

Then:

- **User explicitly asks to see the menu** ("show the menu", "ask me
  again") → proceed to Step 4 exactly as written, as if no saved default
  existed. This does not clear the saved value — only a "remember
  this?"/"always" answer does that (Step 4.5, or the permanent-change branch
  above).
- **No override, no permanent-change instruction, no request to see the
  menu** → skip Step 4's menu entirely. Announce the saved default plainly:
  *"Using saved default for this repo: `<merge locally|Push+PR>`. Say 'show
  the menu' to override once."* Then act exactly as if that option had just
  been chosen at Step 4 — proceed straight to Step 5's matching option. A
  saved `merge_locally` still stops at the merge gate of Option 1. Step
  4.5's follow-up never fires here — it exists only for a fresh answer at
  Step 4, not a reused saved one.
- **A one-off override present** → skip Step 4's menu, proceed straight to
  Step 5 for the overriding option this run, saved value untouched.
- **A permanent-change instruction present** → write the new value (above),
  then proceed straight to Step 5 for that option this run.

## Step 4: Present Options

**Normal repo and named-branch worktree — present exactly these 3 options:**

```
Implementation complete. What would you like to do?

1. Merge back to <base-branch> locally
2. Push and create a Pull Request
3. Keep the branch as-is (I'll handle it later)

Which option?
```

**Detached HEAD — present exactly these 2 options:**

```
Implementation complete. You're on a detached HEAD (externally managed workspace).

1. Push as new branch and create a Pull Request
2. Keep as-is (I'll handle it later)

Which option?
```

Present the menu exactly as written — concise, with every option coming
from the list above. Discarding the work happens only in response to your
human partner explicitly asking for it (see "If your human partner asks to
discard the work" below). Wait for their answer; the integration decision
is theirs.

## Step 4.5: Offer to Remember the Choice

**Only after a fresh Step 4 answer** — never after Step 3.5 skipped the menu
using an already-saved default (that path has its own disposition above,
with no follow-up).

After the human partner answers Step 4's menu with Option 1 or Option 2
(never Option 3 — see below), ask one lightweight follow-up before Step 5
executes:

> "Remember `<merge locally|Push+PR>` as this repo's default, so I stop
> asking?"

**If this fresh answer follows a "show the menu" request while a saved
default already existed** (Step 3.5's last bullet) → phrase the follow-up
as *"Change this repo's saved default to `<merge locally|Push+PR>`?"*
instead — a saved default already exists, so "so I stop asking" doesn't
fit; everything else about the Yes/No handling below stays identical.

**Yes** → write `finish_option` (`merge_locally` for Option 1, `pr` for
Option 2) via `digismith:preferences`' `set` operation.
**No** → proceed normally this run; nothing is written, so Step 3.5 asks
again next time.

**Option 3 (Keep as-is) never gets this follow-up** — it's a one-off
deferral, never a repeatable default, and is never itself a stored value.
Skip straight to Step 5 for Option 3.

Then continue to Step 5 exactly as written.

## Step 5: Execute Choice

### Option 1: Merge Locally

#### Merge gate

Your human partner sees the finished work before it is merged. Every route into Option 1 passes this gate, before any command below.

1. **Show the work:** what was asked, what is there now, the test result, and how to see it working (a preview, a page, a command with its
   output, or `report.html`). Name what is not done or not checked. When the spec has a quotation, show the quoted price and range next to
   the real cost, and check the result against its "Done when".
2. **Ask** in one sentence whether it may be merged into `<base-branch>`, then stop and wait. Start with the place:
   `<title> · 3.3 Review · waiting for your yes`.

A saved `finish_option` is not that yes: it says how to integrate, not that the work is accepted. An answer that your human partner gave
before seeing this result is not that yes either. When they have already seen this exact result and said to merge it, do not ask again.

- **Yes:** go on with the merge. If the work changes after the yes in more than a clean merge with `<base-branch>`, show it and ask again.
- **No:** merge nothing. Leave the branch and the worktree in place. `<digismith-root>/standards/scripture/life-cycle.md`
  (`<digismith-root>` is two levels up from this skill's base directory) says where the work goes: a small change is fixed here, a
  structural one goes back to 2.2 Design or 1.3 Shape up. Then show the new result at this gate.
- **You are a worker started with a brief:** print `STOP: merge-approval <feature-branch>` on a line of its own, with what step 1 asks for,
  and wait. Your parent passes on the answer.
- **Nobody is there to answer:** do not merge. Keep the branch and report that it waits for approval.

**Only a ticket that is marked Sign-off Auto skips this gate.** A small fix that your human partner asked for in exact words counts as marked Auto. The mark is the ticket's Sign-off field, the `Sign-off:` line of the order,
or the Sign-off line of the approved pitch. A Refiner's proposal is not a mark. No mark, no ticket, or a mark you cannot read: stop at the gate, except for such a small fix.
A ticket that is marked Sign-off Jack always stops here.

#### Merge

Resolve this repo's `ssh_key` preference once, before running any command
below: invoke `digismith:preferences`' `get` operation for key `ssh_key`.
**Unset** → `SSH_KEY_PREFIX` is empty for the rest of this option. **Set**
→ `SSH_KEY_PREFIX` is `GIT_SSH_COMMAND="ssh -i '<ssh_key>'" ` (note the
trailing space) — substitute it literally in front of every command below
that's shown prefixed with `${SSH_KEY_PREFIX}`. This never writes to
`~/.gitconfig` or `~/.ssh/config` — the override applies only to each
individual command it's prefixed onto.

```bash
# Get main repo root for CWD safety
MAIN_ROOT=$(git -C "$(git rev-parse --git-common-dir)/.." rev-parse --show-toplevel)
cd "$MAIN_ROOT"

# Stale board copy: move it aside before the merge (see "Stale board copy" below)
BACKUP="$HOME/.digismith-depot/backups/<feature-branch>-stale-board"
git -c core.quotepath=off diff --name-only --diff-filter=A <base-branch>...<feature-branch> -- .digismith/board |
while IFS= read -r f; do
  if [ -e "$MAIN_ROOT/$f" ] && ! git ls-files --error-unmatch -- "$f" >/dev/null 2>&1; then
    mkdir -p "$BACKUP/$(dirname "$f")" && mv -n "$MAIN_ROOT/$f" "$BACKUP/$f" && echo "moved stale $f to $BACKUP"
  fi
done

# Merge first — verify success before removing anything
git checkout <base-branch>
${SSH_KEY_PREFIX}git pull
PRE_MERGE=$(git rev-parse HEAD)
git merge <feature-branch>

# Pin this merge's range for the post-finish hooks (see fire-lifecycle-hook.md,
# "Merge-range pins") — only if the merge actually moved HEAD, so a conflicted
# or already-merged run never writes a wrong pin. Keyed by branch, so concurrent
# merges on a shared checkout never clobber each other's pins.
if [ "$(git rev-parse HEAD)" != "$PRE_MERGE" ]; then
  git update-ref refs/digismith/post-finish/<feature-branch>/base "$PRE_MERGE"
  git update-ref refs/digismith/post-finish/<feature-branch>/head HEAD
fi

# Verify tests on merged result
<test command>
```

**Stale board copy.** A worker that wrote its board folder into the main checkout
before its worktree existed leaves an untracked file at a path the branch also
commits, and `git merge` then refuses ("untracked working tree files would be
overwritten"). The loop above finds every board file the branch adds that the main
checkout holds untracked, and moves it to
`~/.digismith-depot/backups/<feature-branch>-stale-board/`. It is a move, never a
delete (`mv -n` never overwrites an earlier backup), and it touches only paths the branch adds. Tracked files and unrelated
untracked files stay. The fix at the source is in `digismith:bootstrap`: the board
folder is written inside the worktree only.

If `git merge` stops on conflicts, nothing was pinned (`HEAD` did not move).
Resolve the conflicts and `git commit` the merge, then pin by hand before
running `<test command>` — the merge commit's first parent is the pre-merge
tip:

```bash
git update-ref refs/digismith/post-finish/<feature-branch>/base HEAD^1
git update-ref refs/digismith/post-finish/<feature-branch>/head HEAD
```

If `git merge` reports `Already up to date`, an earlier Option 1 run already
merged this branch and stopped partway (failed tests, a hook that failed
before the unpin step). Nothing was pinned just now, so that run's pins are
still in place and still correct — `git for-each-ref
refs/digismith/post-finish/<feature-branch>/` shows them. Continue from
wherever that run stopped. Never re-pin here: `ORIG_HEAD` now reflects the
`git pull` above, not this branch's merge.

If tests fail on the merged result: stop, leave the worktree and branch in
place, and investigate — nothing has been pushed, so the merge is local and
recoverable. The two pin refs stay in place; nothing reads them until a
`post-finish` hook for this branch fires. If the fix needs new commits on
`<feature-branch>`, undo the local merge first, so the re-run merges and pins
the full range in one go — but only while `HEAD` is still this merge's own
pinned `head`. If it is not, another session has since merged on top of your
unpushed merge: stop and ask instead of resetting.

```bash
[ "$(git rev-parse HEAD)" = "$(git rev-parse refs/digismith/post-finish/<feature-branch>/head)" ] && \
  git reset --hard refs/digismith/post-finish/<feature-branch>/base
```

Once the merged result is green, push `<base-branch>` to origin:

```bash
${SSH_KEY_PREFIX}git push origin <base-branch>
```

If the push is rejected (the remote moved since `git pull` above): stop,
report the rejection plainly, and investigate — do not force-push
automatically. Force-push only on your human partner's explicit request
(see "The push was rejected — force-push will fix it" below).

Read two values now and keep them: `<merge-commit-sha>` is `git rev-parse refs/digismith/post-finish/<feature-branch>/head`, and `<pre-merge-sha>` is `git rev-parse refs/digismith/post-finish/<feature-branch>/base`. The cleanup (Step 6) deletes the pins, and the commands below need both.

Once the push succeeds, fire the `post-finish` lifecycle hook: see `fire-lifecycle-hook.md`
(in this skill's own folder) for the procedure. This runs in every repo,
DigiSmith's own included — a repo with no `.digismith/hooks/post-finish/`
folder simply has nothing to fire. Hooks that reason about "what did this
merge bring in" read the two pin refs written right after `git merge`
above — never `ORIG_HEAD` or the live `HEAD`, both of which another
session's merge on the same checkout may have moved by the time a hook
actually runs.

Once every hook has fired, run the post-merge cleanup (Step 6). It deletes the
pins, removes the worktree and deletes the branch, in that order.

Mark the end of finishing. Use the key from the start block:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-end --ticket <Key> --step finishing
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts snapshot --ticket <Key> --write
```

Then stamp the ticket total (Hallmark, DGS-546). Same key rule as the start block:

```bash
dg clickup ticket-total --task <Key> --yes
```

A non-zero exit never blocks finishing: print a warning and go on.

Then send the token snapshot to the ClickUp ticket, and `report.html` only when it exists in the ticket's board folder (a re-send is a no-op by hash). `<snapshot file>` is the file the `snapshot --write` command above printed: `tokens.json` in the board folder inside DigiSmith's own repo, `<ticket>.tokens.json` in the depot in any other repo. No key or a Jira key: skip silently:

```bash
dg clickup attach-record --task <Key> --file <snapshot file> || true
dg clickup attach-record --task <Key> --file <board folder>/report.html || true
```

The command prints its own line on a refusal or an error; `|| true` keeps a non-zero exit from blocking. Read the printed line and go on.

Same key rule as above. When the command prints a line that starts with `warn:`, append `Attach record: failed (<that line>)` to the ledger when one exists, and go on. If the classifier blocks the command, tell your conductor; the conductor attaches the file. Status moves follow SOP DGS-731.

Then post the merge comment (DGS-178): one short progress comment on the ClickUp ticket, in a fixed shape the command renders (what merged, tests, decisions, next, split off, a pointer to the attached `report.html`). Same key rule as above; a Jira key or no key: skip silently. Pass four short plain-text fields: `--tests` the one-line test result, `--decisions` up to 3 one-line decisions from the spec that a reader would not assume from the ticket title (one per line: pass one `printf` argument per decision, as in the command below), `--next` what is next (`none` when nothing), `--split-off` the tickets split off (`none` when nothing). Add `--part "Part 2 of 3"` only when the plan says this ticket merges in parts.

```bash
dg clickup merge-comment --task <Key> --base <pre-merge-sha> --head <merge-commit-sha> --board-folder <board folder> --tests "<result>" --decisions "$(printf '%s\n' '<decision 1>' '<decision 2>')" --next "<next>" --split-off "<tickets or none>" --yes || true
```

The command skips a head it already posted, so a re-run adds nothing. It prints its own line on a refusal or an error; `|| true` keeps a non-zero exit from blocking. When the command prints a line that starts with `warn:`, append `Merge comment: failed (<that line>)` to the ledger when one exists, and go on. A failed post never blocks finishing. No status change, no file, no token number goes into this comment. If the classifier blocks the command, tell your conductor; the conductor posts it.

#### Report

Step 4.2. Write the Completion Report now, before the ticket closes. The rules, the three sizes and the place are in
`<digismith-root>/standards/scripture/completion-report.md`.

1. **Size:** one line for simple work, longer when the scope or something unusual asks for it.
2. **Records:** the spec with its price, the snapshot above, `report.html`, the reviews, and `completion-notes.md` next to the plan.
   Name the record of each number, and say what is missing.
3. **Save it now,** before any question: a longer report is a file. When it is inside the repository, commit it to `<base-branch>` with a
   pathspec, and push it.
4. **Sign-off Auto:** check "When it needs Jack" on that page. One of the reasons is true: show the report, and send the event below only
   after the yes. None is true: go on.
5. **Sign-off Jack:** send the event below, show the report, and ask in one sentence whether the ticket may close. Start with the place:
   `<title> · 4.2 Report · waiting for your yes`. After the yes: `dg steward event accepted --ticket <Key> --by finishing --answer yes --quote "<the words of the yes>"`.
6. **No mark:** send the event below, which only records the merge. Show the report and ask, as for Jack. After the yes:
   `dg steward event verified --ticket <Key> --by finishing`. A small fix that skipped the gate needs no question: send both.

A failed hook or cleanup does not skip the report and the event. While the report waits for a yes, write `<merge-commit-sha>` and
"report waits" in the ledger or the handoff note, so that the next session can send the event.

A worker that leads this ticket writes the report too, and gives it to its parent. Where a step above asks your human partner, it asks
its parent and waits.

Then send the Steward the merge (DGS-551). Same key rule as the start block. Sign-off Auto goes to done with its due date, Sign-off Jack goes to acceptance, an unmarked ticket records the merge:

```bash
dg steward event merged --ticket <Key> --hook --by finishing --sha <merge-commit-sha> || true
```

The command prints its own line on a refusal or an error; `|| true` keeps a non-zero exit from blocking. Read the printed line and go on. Only Option 1 sends this. Option 2 (push and PR) sends nothing: the merge happens later. Whoever merges the pull request writes the Completion Report first, and then sends this line. Keep-as-is and discard send nothing.

When the ticket's `report.html` already exists in its board folder (`.digismith/board/<Key>—*/report.html`), send `documented`. A refusal from any status but done is normal (a Sign-off Jack ticket waits in acceptance; the Maestro sends it after the acceptance):

```bash
dg steward event documented --ticket <Key> --hook --by finishing || true
```

The command prints its own line on a refusal or an error; `|| true` keeps a non-zero exit from blocking. Read the printed line and go on.

Once cleanup (Step 6) is done, continue to Step 7 to hand off.

### Option 2: Push and Create PR

Resolve this repo's `ssh_key` preference once, before running the command
below: invoke `digismith:preferences`' `get` operation for key `ssh_key`.
**Unset** → `SSH_KEY_PREFIX` is empty. **Set** → `SSH_KEY_PREFIX` is
`GIT_SSH_COMMAND="ssh -i '<ssh_key>'" ` (note the trailing space) —
substitute it literally in front of the command below. This never writes
to `~/.gitconfig` or `~/.ssh/config` — the override applies only to this
one command.

```bash
${SSH_KEY_PREFIX}git push -u origin <feature-branch>
# From a detached HEAD, name the new branch on the remote:
# ${SSH_KEY_PREFIX}git push origin HEAD:refs/heads/<new-branch>
```

**Draft the PR description before creating the request.** Resolve `<digismith-repo>` the same
two-step way `digismith:inject-standards` already establishes for `standards/` (current working
directory has `.claude-plugin/plugin.json` naming `digismith` → use it directly; otherwise ask for
DigiSmith's repo path this session and remember it). Read
`<digismith-repo>/standards/global/pr-descriptions.md` first — its shape (short, plain, no
templated headers/checklists) always governs, regardless of the check below. Then check
`technical_voice` for this repo (`node --experimental-strip-types <digismith-repo>/scripts/voice.ts --action status`).
**Reads `on`** (default, and also the disposition when the key is missing or malformed — same as
`scripts/voice.ts`'s own existing behavior) → additionally read
`<digismith-repo>/standards/global/ste100-writing.md` and its companions, and apply their
sentence-level rules only *within* the shape `pr-descriptions` already set — never adding structure
(headers, checklists, extra sections) that `pr-descriptions` forbids. **Reads `off`** → draft using
`pr-descriptions`' shape alone, with no `ste100-writing` sentence styling. **Any standard file is
missing or unreadable** → don't block PR creation; draft using whichever standard(s) are actually
available, and note plainly in your response that the missing one couldn't be applied this time.

Then create the pull/merge request against <base-branch> with the forge's
tooling — its CLI if one is available, or the creation URL most forges
print when you push — using the description just drafted. `pr-descriptions`
itself defers to a repo's own PR template file when one exists (e.g.
`.github/pull_request_template.md`) — follow that template's structure if
present; the prose-style standards above still govern whatever free text
you write within it. Report the URL to your human partner.

Keep the worktree — your human partner iterates on PR feedback there.

Once the PR is created and its URL reported, offer one lightweight
follow-up: *"Draft a Teams review-request message for this PR?"*
**Yes** → invoke `digismith:teams-pr-review-notification`, passing this
PR's title, URL, and the current ticket key if the branch name matched
`<Key>__<slug>`. **No** → say nothing further, proceed normally. Never
invoke it unasked — this is an offer, not an automatic action, the same
disposition Step 4.5's "remember this?" follow-up already has for a
different case.

Mark the end of finishing. Use the key from the start block:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-end --ticket <Key> --step finishing
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts snapshot --ticket <Key> --write
```

Then stamp the ticket total (Hallmark, DGS-546). Same key rule as the start block:

```bash
dg clickup ticket-total --task <Key> --yes
```

A non-zero exit never blocks finishing: print a warning and go on.

Then send the token snapshot to the ClickUp ticket, and `report.html` only when it exists in the ticket's board folder (a re-send is a no-op by hash). `<snapshot file>` is the file the `snapshot --write` command above printed: `tokens.json` in the board folder inside DigiSmith's own repo, `<ticket>.tokens.json` in the depot in any other repo. No key or a Jira key: skip silently:

```bash
dg clickup attach-record --task <Key> --file <snapshot file> || true
dg clickup attach-record --task <Key> --file <board folder>/report.html || true
```

The command prints its own line on a refusal or an error; `|| true` keeps a non-zero exit from blocking. Read the printed line and go on.

Same key rule as above. When the command prints a line that starts with `warn:`, append `Attach record: failed (<that line>)` to the ledger when one exists, and go on. If the classifier blocks the command, tell your conductor; the conductor attaches the file. Status moves follow SOP DGS-731.

**The report comes with the merge.** Whoever merges the pull request writes the Completion Report first (Option 1, "Report"), and then sends
`merged`. When you do not merge it yourself, say so in your closing message and in the handoff note.

Once the Teams-notification offer is resolved (either answer), continue to Step 7 to hand off.

### Option 3: Keep As-Is

Report: "Keeping branch <name>. Worktree preserved at <path>."

Mark the end of finishing. Use the key from the start block:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-end --ticket <Key> --step finishing
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts snapshot --ticket <Key> --write
```

Then stamp the ticket total (Hallmark, DGS-546). Same key rule as the start block:

```bash
dg clickup ticket-total --task <Key> --yes
```

A non-zero exit never blocks finishing: print a warning and go on.

### If your human partner asks to discard the work

This path exists only as a response to an explicit request to throw the
work away. Confirm first:

```
This will permanently delete:
- Branch <name>
- All commits: <commit-list>
- Worktree at <path>

Type 'discard' to confirm.
```

Wait for that exact confirmation. When it arrives, run `dg salvage --ticket <KEY>`
first; if it fails, stop and tell your human partner.

```bash
MAIN_ROOT=$(git -C "$(git rev-parse --git-common-dir)/.." rev-parse --show-toplevel)
cd "$MAIN_ROOT"
```

Then remove the worktree, only when `GIT_DIR != GIT_COMMON` and `WORKTREE_PATH` is
under `.worktrees/` or `worktrees/` (a normal repo or a host-owned workspace stays
in place), with `git worktree remove --force "$WORKTREE_PATH"` from the main repo
root (the typed `discard` covers its untracked files), and force-delete the branch:

```bash
git branch -D <feature-branch>
```

Mark the end of finishing. Use the key from the start block:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-end --ticket <Key> --step finishing
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts snapshot --ticket <Key> --write
```

## Step 6: Post-Merge Cleanup

**Runs for Option 1, after the post-finish hooks.** Options 2 and 3 always preserve the
worktree. Run it from the main repo root, never from inside the worktree.
Use `WORKTREE_PATH` captured in Step 2.

**If `GIT_DIR == GIT_COMMON`:** Normal repo, no worktree. Skip the script. Run
`git branch -d <feature-branch>` and delete the two pins with
`git update-ref -d refs/digismith/post-finish/<feature-branch>/base` and `.../head`.

**If `WORKTREE_PATH` is not under `.worktrees/` or `worktrees/`:** The host
environment owns this workspace. Leave the worktree in place. Still delete the
pins and run `git branch -d <feature-branch>` as above. If `git branch -d` fails
(the branch is still checked out there, or not merged), report the message and stop.

**Otherwise,** read `post_merge_cleanup` with `digismith:preferences`' `get`
operation:

| Value | Action |
|-------|--------|
| `auto` | Run the script. Do not ask. |
| `ask` | Ask once for this run: "Clean up the worktree and branch for `<feature-branch>`?" Run the script on yes. On no, skip this run (the pins, worktree and branch stay; running the script later still works). |
| `unset` | Ask once: "Clean up the merged worktree and branch automatically from now on?" Save `auto` on yes and `ask` on no (`set` operation), then act on this run's answer. |

```bash
node --experimental-strip-types <skill-folder>/scripts/post-merge-cleanup.ts \
  --branch <feature-branch> --worktree "$WORKTREE_PATH" --base <base-branch>
```

`<skill-folder>` is this skill's own base directory. Add `--dry-run` to see the
plan first. The script stops with a clear message and changes nothing further
when any check fails. In order, it:

1. checks `<feature-branch>` is in `git branch --merged main`;
2. deletes the pins `refs/digismith/post-finish/<feature-branch>/{base,head}`
   (a missing pin is fine, so a re-run works);
3. when the worktree holds changes that are not known caches, runs
   `dg salvage --ticket <KEY> --worktree <path>`; a failed salvage stops here and
   nothing is removed (a branch without a ticket key stops too);
4. lists untracked files in the worktree. None: `git worktree remove`. Only known
   tool caches (`.impeccable/`): `git worktree remove --force`;
5. runs `git worktree prune` and `git branch -d` (never `-D`). After a salvage the
   branch holds the WIP commit, so `-d` refuses and the script reports
   `rescue/<KEY> holds the work; branch kept`.

The script stops after the hooks fired, so the pins it already deleted are not
needed again: never re-fire a hook after a stop. When the script stops, report its
message to your human partner and leave the rest in place. A second run after a
full success prints `already cleaned` and exits 0. Never remove the worktree by hand with `--force` to get past it.

**Discard (explicit request only):** the branch is not merged, so the script
refuses. The discard section above removes the worktree and the branch itself.

## Step 7: Hand Off

**Runs after Option 1 or Option 2 only** — never after Option 3 (Keep As-Is), which is a
deliberate deferral, not completion, the same distinction Step 4.5 already draws for its own
follow-up.

### Did it help?

Do this first, also in a worker, and only when the project has `~/.digismith-depot/sessions/<project>/`. The rules are in
`<digismith-root>/standards/scripture/completion-report.md`.

1. **This work has a full quotation** (not the one-line form): add a line to `look-backs.md` in that folder. Create the file when it is missing.
   Choose a date about four weeks later, or the date your human partner names:

   `- <YYYY-MM-DD> · <Key> <title> · Did it help? <what should be better, from the pitch> · quoted $<price> ($<bottom> to $<top>), real $<cost> · open`

2. **The file has an `open` line whose date has come:** ask your human partner about it, one question for each line, and write the answer in
   place of `open`, here and in the last line of its Completion Report. A worker gives these lines to its parent instead.

### Hand off

If this session is a worker started with a brief, skip the rest of this step: no handoff note, no cleanup
round, no clear question. The conductor closes the worker.

Invoke `digismith:handoff` in end-of-ticket mode. It writes this session's handoff note (the conductor's or Maestro's note in the depot, `~/.digismith-depot/sessions/<project>/`, with the old lookup as a fallback, see that skill), runs the
end-of-ticket cleanup round, and decides whether to clear this session using the repo's
`clear_context` preference. This skill does nothing further after that.

## Quick Reference

| Option | Merge | Push | Keep Worktree | Cleanup Branch |
|--------|-------|------|---------------|----------------|
| 1. Merge locally | yes | yes | removed by the script | yes (`-d`) |
| 2. Create PR | - | yes | yes | - |
| 3. Keep as-is | - | - | yes | - |
| Discard (explicit request only) | - | - | - | yes (force) |

Steps 3.5/4.5 can skip this menu entirely when a `finish_option`
preference is already saved for the repo — see those steps for the full
logic. They never skip the merge gate of Option 1.

Step 7 (after Options 1/2 only, and not in a worker started with a brief) hands off to
`digismith:handoff`, which owns the `clear_context` preference.

## Common Rationalizations

| Excuse | Reality |
|--------|---------|
| "Tests passed earlier this session" | Run the suite on the tree you are about to integrate. A green run only proves the tree it ran on. |
| "They obviously want it merged" | Integration is your human partner's decision. Present the menu and wait. |
| "The saved default is merge locally, so I can merge" | The default picks the option. The merge gate still needs a yes to this result. |
| "They seem done with this feature — I'll offer to discard it" | The menu is complete as written. Discard happens only when your human partner asks for it in so many words. |
| "'Yeah, get rid of it' counts as confirmation" | Only the typed word `discard` authorizes deletion. |
| "The PR is up, so the worktree is clutter now" | PR feedback gets fixed in that worktree. It stays until the work lands. |
| "This other worktree looks stale — I'll clean it too" | Clean up only worktrees under `.worktrees/` or `worktrees/`. Everything else belongs to the host. |
| "The merged-result failure is probably flaky" | A failing merged result stops everything. Branch and worktree stay put while you investigate. |
| "The base branch is obviously main" | Confirm the fork point or ask. Merging into the wrong base is expensive to undo. |
| "The push was rejected — force-push will fix it" | A rejected push means the remote moved. Investigate; force-push only on your human partner's explicit request. |
| "A saved preference means I can skip the follow-up ask" | The first-run "remember this?" question (Step 4.5) is still required on every fresh menu answer — a saved preference is written only by explicit consent or an explicit "always" instruction, never inferred silently. |
| "The PR was just created, they'd obviously want a Teams message too" | Always ask first — this is an offer, never an automatic action. Declining is a normal outcome, not something to talk them out of. |
| "The merge was seconds ago — the hook can just read `ORIG_HEAD`" | Another session's merge on the same checkout moves `ORIG_HEAD` and `HEAD` without warning, and hooks get paused. Hooks read this merge's pin refs, nothing else. |
