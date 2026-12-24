---
name: inject-standards
description: Use when relevant coding standards need to be pulled into the current context — before writing code, building a new DigiSmith skill, brainstorming or planning, or about to dispatch an implementer subagent via the Agent tool.
---

# Inject Standards

## Overview

Reads `standards/index.yml`, matches relevant standards against the
current work, and folds them into context — formatted differently
depending on which of four scenarios is in play.

## Locating the Standards Library

`standards/` always means DigiSmith's own repo, never a path relative to
the current working directory.

Resolve it in order:
1. Is the current working directory itself the DigiSmith repo (has
   `.claude-plugin/plugin.json` with `"name": "digismith"`)? Use it
   directly.
2. Otherwise, ask the user for DigiSmith's repo path this session and
   remember it for the rest of the conversation.

Never read or write `standards/` under a plugin cache path (e.g.
`~/.claude/plugins/cache/.../digismith/<version>/`) — that is a stale,
version-locked snapshot, not the live repo. Writes there are silently
lost on the next plugin update.

## Usage Modes

**Auto-suggest** (no target named) — analyze context, suggest matches.

**Explicit** (folder or file named) — skip suggestion, inject directly,
still validate the target exists.

## Process

### Step 0: Profile Gate

Check for a profile in the repo currently being worked in
(the repo whose code this invocation is about — never DigiSmith's own
repo, which is only where `standards/` and `profiles/` themselves live). A profile is present when `.digismith/config.yml` has a `profile` key, or when `.digismith/profile` exists (A.4 fallback).

**Missing** → unchanged, existing behavior: every folder in
`standards/index.yml` is eligible for matching in Steps 4-6, including
the Step 3 Shopify-repo-layer heuristic exactly as it works today. Skip
the rest of this step.

**Present** → Read `profile` from `.digismith/config.yml`, or from `.digismith/profile` when `config.yml` or its `profile` key is missing (A.4 fallback). If `config.yml` exists but cannot be read or parsed, handle it the same way as a stale profile. Use that value as the active profile name.
Locate DigiSmith's own repo — same rule already used above under
"Locating the Standards Library": is the current working directory
itself the DigiSmith repo (`.claude-plugin/plugin.json` with
`"name": "digismith"`)? Use it directly. Otherwise ask the user for
DigiSmith's repo path this session and remember it. Read
`profiles/<name>.yml` there. No matching file → treat as stale; proceed
as if no profile were present (the "Missing" branch above) for
this invocation only — `digismith:bootstrap`'s own Step 0 (reused as-is by
`digismith:adopt`) is where a stale pointer actually gets corrected, this
skill doesn't rewrite the profile itself.

Otherwise, only folders named in that profile's `standards` list are
eligible for matching in every scenario (1-4) below — an empty list
means skip straight to "proceed without a Standards section," same as
the existing zero-standards-exist path. This gate applies uniformly to
every `standards/` subfolder, `global/` included — the "`global/` never
has a repo-type gate" statement in Step 3 refers only to the Shopify-repo
auto-include check below, not to this profile gate.

### Step 0.5: Voice Gate

Read the `technical_voice` and
`conversation_voice` keys (via `digismith:preferences`' `get` operation, or
`scripts/voice.ts --action status` — either resolves the same values). A
missing value, or a read that fails because `.digismith/config.yml` does not parse, reads as `on`, same as `digismith:preferences`'
own missing-key disposition — never an error, never a reason to skip this
gate.

Whichever axis reads `on` is auto-included in **Scenario 1 (Conversation)
only** — `technical_voice` → `global/ste100-writing` (with its
`companions:` `ste100-word-swaps`, `ste100-use-cases` and `ai-writing-tells`, per Step 6's
companion rule), `conversation_voice` → `global/ai-voice-conversational` —
formatted exactly like any other Scenario 1 match (Step 6), but skipping
Step 4's suggestion/confirm prompt entirely for these two: the repo already
decided this explicitly, via `digismith:voice` or its own default, so
re-asking every time defeats the point. An entry's own `index.yml` scope note—such as `ste100-writing`'s "skip for code-writing tasks"—governs Step 4's suggestion logic, not this gate: this gate loads standards unconditionally, and the standard's own body determines which output it applies to.

This gate does not apply to Scenarios 2-4. Scenario 4 already excludes
every `kind: prose` entry regardless of this gate (Step 3's prose-exclusion
rule) — both voice entries are `kind: prose`, so Scenario 4 was already
excluding them before this step existed. Scenarios 2 and 3 are unaffected;
this gate is deliberately scoped to Scenario 1 only, where "every live
response" (the `ai-voice-conversational` standard's own persistence rule)
actually applies.

### Step 1: Check the Index Exists

Read `standards/index.yml`. If it doesn't exist:

```
No standards index found. Run digismith:discover-standards or
digismith:add-standards first, or digismith:index-standards if standards
files exist without an index.
```

Stop here if missing — except in Scenario 4 (Dispatching a Subagent),
where you proceed without a `## Standards` section instead of blocking
the dispatch (see Scenario 4 below).

### Step 2: Detect the Scenario

| Scenario | Trigger |
|---|---|
| 1. Conversation | Default — regular chat / implementation work |
| 2. Creating a Skill | Editing a `skills/*/SKILL.md` file |
| 3. Shaping/Planning | In plan mode, or "spec"/"plan"/"shape" language, or running brainstorming/writing-plans |
| 4. Dispatching a Subagent | About to fire an `Agent` tool call to build something |

If ambiguous, ask via `AskUserQuestion` rather than guess:

```
I'll inject the relevant standards. How should I format them?

1. Conversation — read into chat for implementation work
2. Skill — file references or content for a skill you're building
3. Plan — file references or content for a plan/spec you're building
4. Subagent dispatch — full content for an Agent tool prompt

Which scenario?
```

### Step 3: Detect Shopify-Repo Layers (Scenario 4 auto-include gate)

**`scripture/` is for the coordinator only.** Read it before you grade or dispatch a task. Never put it in a
subagent's prompt (Scenario 4), with or without a profile: `scripture/role-context.md` says what each role may see.

The other folders in `standards/` sit on two independent axes: *scope* (`global/`
= universal, `shopify/` + `team/` = Emma-specific) and *kind* (`shopify/`
= technical/code patterns, `team/` = process conventions with no code
aspect). This detection check applies to both Emma-specific folders
(`shopify/` and `team/`) equally — it only decides whether Scenario 4 may
auto-include them without asking. It is not a filter on which standards
are eligible for matching in the first place — in Scenarios 1-3, `shopify/`
and `team/` standards are matched by content relevance against
`index.yml` descriptions exactly like any other standard, regardless of
the current working repo's identity. `global/` never has a repo-type gate
of any kind, in any scenario.

The current working repo qualifies for `shopify/` + `team/` auto-include
if either is true:
- `docs/development-workflow.md` exists at the repo root, or
- the repo name matches `shopify-template-*`

Scenarios 1-3: surface `shopify/` and `team/` matches as ordinary
suggestions the user confirms, same as anything else — content relevance
only, never gated by this repo check. Scenario 4: if the repo qualifies,
auto-include matched `shopify/` and `team/` standards without asking.

If the repo qualifies but `standards/shopify/` or `standards/team/` is
empty or doesn't exist, silently skip whichever is empty — there's
nothing to inject, and this is not an error. The same goes for
`standards/global/`: it has no repo-type gate, so if it's empty or
doesn't exist there's simply nothing indexed to match against — also not
an error.

**Prose exclusion (independent of the repo-type gate above).** Any `index.yml` entry with
`kind: prose` is excluded from Scenario 4 entirely — never suggested, never matched, never
auto-included — regardless of how well its `description` fits the dispatch's context. This applies
in every folder, not just `global/`, and is unconditional: it doesn't depend on repo qualification.
Scenario 4 dispatches are always code-implementer subagents (via `offload-implementer`); a
prose-only standard has no Scenario-4 use case to weigh against the risk of polluting a code task's
prompt with writing-style rules. Scenarios 1-3 are unaffected — `kind: prose` entries are matched
normally there, same as any other standard.

### Step 4: Match and Suggest (skip in Explicit Mode)

Match `index.yml` descriptions against the current work context. Present
2-5 suggestions via `AskUserQuestion`:

```
Based on your task, these standards may be relevant:

1. team/branch-naming — Branch naming convention for Jira tickets
2. global/error-handling — Error handling conventions across any language

Inject these? (yes / just 1 / add: team/commit-style / none)
```

### Step 5: Parse Explicit Targets (Explicit Mode only)

Arguments can be a folder (`team` → all files in it), a folder/file
(`team/branch-naming` → one file), or `root`/`root/<file>` for files
directly in `standards/`. If a named target doesn't exist:

```
Standard not found: team/nonexistent

Available standards in team/:
- branch-naming
- commit-style
- docs-conventions

Did you mean one of these?
```

### Step 6: Inject, Formatted for the Scenario

**Companions.** Before formatting for any scenario below: if a matched entry has a `companions:`
list in `index.yml`, read and inject each listed file immediately alongside it, in the same
scenario-specific format as the primary match — a companion is never optional once its owning
entry is matched. This applies in all four scenarios.

**Scenario 1 — Conversation.** Read the standards and announce them
inline:

```
I've read the following standards as relevant to what we're working on:

--- Standard: team/branch-naming ---
[full file content]
--- End Standard ---

Key points:
- Format: EMKT-XXX__short-description
```

**Scenarios 2 & 3 — Creating a Skill / Shaping-Planning.** Ask which
inclusion mode first:

```
How should these standards be included?

1. References — @-file paths, stays in sync with the standards library
2. Copy content — pasted inline, self-contained but can drift

Which approach?
```

References mode:
```
Reference these standards files in the appropriate location:

@standards/team/branch-naming.md
@standards/global/error-handling.md
```

Copy-content mode: same `--- Standard: ... ---` block format as Scenario
1, one block per matched standard.

**Scenario 4 — Dispatching a Subagent.** No inclusion-mode question — a
freshly dispatched subagent has no guaranteed visibility into DigiSmith's
plugin path, so always copy full content, under a `## Standards` heading,
directly into the subagent's prompt:

```
## Standards

--- Standard: team/branch-naming ---
[full file content]
--- End Standard ---

--- Standard: shopify/custom-element-components ---
[full file content]
--- End Standard ---
```

If zero standards exist anywhere (fresh install), proceed without a
`## Standards` section rather than blocking the dispatch — this skill
augments the brief, it doesn't gate dispatch.

## Quick Reference

| Step | Action |
|---|---|
| 0 | Profile gate: profile present (Step 0 rule) → only its `standards` list's folders are eligible below; missing → unchanged, all folders eligible |
| 0.5 | Voice gate: read `technical_voice`/`conversation_voice` (default `on` if unset); whichever is `on` auto-includes in Scenario 1 only, no suggestion prompt |
| 1 | Read `standards/index.yml`, stop if missing (except Scenario 4 — proceed without standards instead) |
| 2 | Detect scenario (1-4), ask if ambiguous |
| 3 | Detect Shopify-repo layers (2 signals) — gates `shopify/` + `team/` for Scenario 4's auto-include only, never a filter in Scenarios 1-3; `global/` is never gated by this specific check. Separately, `kind: prose` entries are excluded from Scenario 4 entirely, in any folder |
| 4 | Match + suggest (skip if explicit target given) |
| 5 | Parse explicit target if given, validate it exists |
| 6 | Inject formatted for the scenario, always including a matched entry's `companions:` alongside it |
