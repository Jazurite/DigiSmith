---
name: brainstorming
description: "You MUST use this before any creative work - creating features, building components, adding functionality, or modifying behavior - once the idea is agreed. For a new idea without an approved pitch, use digismith:shaping first. Explores user intent, requirements and design before implementation. (DigiSmith fork of Superpowers' brainstorming)"
---

# Brainstorming Ideas Into Designs

Help turn ideas into fully formed designs and specs through natural collaborative dialogue.

Start by understanding the current project context, then ask questions one at a time to refine the idea. Once you understand what you're building, present the design and get user approval.

<HARD-GATE>
Do NOT invoke any implementation skill, write any code, scaffold any project, or take any implementation action until you have presented a design and the user has approved it. This applies to EVERY project regardless of perceived simplicity. A prototype that the user approved with its limit is a test, not implementation: it is thrown away.
</HARD-GATE>

## Anti-Pattern: "This Is Too Simple To Need A Design"

Every project goes through this process. A todo list, a single-function utility, a config change — all of them. "Simple" projects are where unexamined assumptions cause the most wasted work. The design can be short (a few sentences for truly simple projects), but you MUST present it and get approval.

## Checklist

First mark the start of this step. The key rule is at the end block, in "After the Design":

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-start --ticket <Key> --step brainstorming
```

You MUST create a task for each of these items and complete them in order:

1. **Explore project context** — check files, docs, recent commits. Read the approved pitch when there is one: on the ticket, or in `.digismith/docs/<slug>/pitch.md`. Medium or larger work without an approved pitch goes back to `digismith:shaping` before any design (a worker tells its parent). A Jira ticket goes on without one: shaping does not cover Jira. When the approved pitch names a prototype, run it now, inside its limit, and use its answers in the questions, the spec and the quotation (`<digismith-root>/standards/scripture/quotation.md`, "The prototype")
2. **Offer the visual companion just-in-time** — NOT upfront. The first time a question would genuinely be clearer shown than described, offer it then (its own message); on approval its browser tab opens for you. If no visual question ever arises, never offer it. See the Visual Companion section below.
3. **Ask clarifying questions** — one at a time, understand purpose/constraints/success criteria
4. **Propose 2-3 approaches** — with trade-offs and your recommendation
5. **Present design** — in sections scaled to their complexity, get user approval after each section
6. **Write design doc** — save to `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md` and commit
7. **Spec self-review** — quick inline check for placeholders, contradictions, ambiguity, scope (see below)
8. **User reviews written spec and quotation** — write the quotation, then ask the user about both before proceeding (User Review Gate below)
9. **Transition to implementation** — invoke digismith:writing-plans skill to create implementation plan

## Process Flow

```dot
digraph brainstorming {
    "Explore project context" [shape=box];
    "Ask clarifying questions" [shape=box];
    "Propose 2-3 approaches" [shape=box];
    "Present design sections" [shape=box];
    "User approves design?" [shape=diamond];
    "Write design doc" [shape=box];
    "Spec self-review\n(fix inline)" [shape=box];
    "User reviews spec?" [shape=diamond];
    "Invoke writing-plans skill" [shape=doublecircle];

    "Explore project context" -> "Ask clarifying questions";
    "Ask clarifying questions" -> "Propose 2-3 approaches";
    "Propose 2-3 approaches" -> "Present design sections";
    "Present design sections" -> "User approves design?";
    "User approves design?" -> "Present design sections" [label="no, revise"];
    "User approves design?" -> "Write design doc" [label="yes"];
    "Write design doc" -> "Spec self-review\n(fix inline)";
    "Spec self-review\n(fix inline)" -> "User reviews spec?";
    "User reviews spec?" -> "Write design doc" [label="changes requested"];
    "User reviews spec?" -> "Invoke writing-plans skill" [label="approved"];
}
```

**The terminal state is invoking digismith:writing-plans.** Do NOT invoke frontend-design, mcp-builder, or any other implementation skill. The ONLY skill you invoke after brainstorming is digismith:writing-plans.

## The Process

**Understanding the idea:**

- Check out the current project state first (files, docs, recent commits)
- Before asking detailed questions, assess scope: if the request describes multiple independent subsystems (e.g., "build a platform with chat, file storage, billing, and analytics"), flag this immediately. Don't spend questions refining details of a project that needs to be decomposed first.
- If the project is too large for a single spec, help the user decompose into sub-projects: what are the independent pieces, how do they relate, what order should they be built? Then brainstorm the first sub-project through the normal design flow. Each sub-project gets its own spec → plan → implementation cycle.
- For appropriately-scoped projects, ask questions one at a time to refine the idea
- Prefer multiple choice questions when possible, but open-ended is fine too
- Only one question per message - if a topic needs more exploration, break it into multiple questions
- Focus on understanding: purpose, constraints, success criteria

**Toolchain defaults (map item G.2):**

- Before asking a clarifying question about a tooling/technology choice (test runner, styling approach, E2E framework, script language, package manager, Node install method, or anything in the same spirit), run `digismith:toolchain`'s `list` operation once and hold the result for the rest of this step.
- Match the question you're about to ask against the listed domains by meaning, not exact wording (e.g. "which test runner do you want" matches a stored `test_runner` entry).
- **Match found** — state the assumption instead of asking: "`<domain>`: defaulting to `<value>` per your standing default — say the word if you want something else this time." Still honor an immediate override in the same turn if given; don't write the override back automatically.
- **No match** — ask via `AskUserQuestion` as normal. If the answer reads as a standing preference rather than a one-off choice, offer to record it: "Want me to remember `<value>` as your standing default for `<domain>`?" On yes, call `digismith:toolchain`'s `set` operation.
- **Ambiguous match** — if the question could plausibly map to more than one stored domain, ask as normal rather than guess; a wrong silent assumption is worse than one extra question.
- Missing/empty/malformed `toolchain.yml` → `list` returns nothing; ask every tooling question fresh, same as before this mechanism existed. Never blocks this step.
- This check runs only here, inside `digismith:brainstorming` — not inside `digismith:writing-plans`, subagent dispatch, or any other flow. See DGS-298 for the deferred broader version.

**Exploring approaches:**

- Propose 2-3 different approaches with trade-offs
- Present options conversationally with your recommendation and reasoning
- Lead with your recommended option and explain why
- YAGNI ruthlessly - remove unnecessary features from every approach and design

**Presenting the design:**

- Once you believe you understand what you're building, present the design
- Scale each section to its complexity: a few sentences if straightforward, up to 200-300 words if nuanced
- Ask after each section whether it looks right so far
- Cover: architecture, components, data flow, error handling, testing
- Be ready to go back and clarify if something doesn't make sense

**Design for isolation and clarity:**

- Break the system into smaller units that each have one clear purpose, communicate through well-defined interfaces, and can be understood and tested independently
- For each unit, you should be able to answer: what does it do, how do you use it, and what does it depend on?
- Can someone understand what a unit does without reading its internals? Can you change the internals without breaking consumers? If not, the boundaries need work.
- Smaller, well-bounded units are also easier for you to work with - you reason better about code you can hold in context at once, and your edits are more reliable when files are focused. When a file grows large, that's often a signal that it's doing too much.

**Working in existing codebases:**

- Explore the current structure before proposing changes. Follow existing patterns.
- Where existing code has problems that affect the work (e.g., a file that's grown too large, unclear boundaries, tangled responsibilities), include targeted improvements as part of the design - the way a good developer improves code they're working in.
- Don't propose unrelated refactoring. Stay focused on what serves the current goal.

## After the Design

**Documentation:**

A profile is present when `.digismith/config.yml` has a `profile` key, or when `.digismith/profile` exists (A.4 fallback). If `config.yml` exists but cannot be read or parsed, handle it the same way as a stale profile.

- **DigiSmith-tracked work** (current working directory has `.claude-plugin/plugin.json` with
  `"name": "digismith"`, or a profile is present) — write the validated design to
  `.digismith/docs/<slug>/design.html` instead of this skill's own default location, using the
  exact HTML shell below (reuse the `<style>` block byte-for-byte, filling in `{{TITLE}}`,
  `{{DATE}}`, `{{MAP_ITEM}}`, and the body `<section>`s per the spec's own content):

  ```html
  <!doctype html>
  <html lang="en">
  <head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{{TITLE}}</title>
  <style>
    :root {
      --bg: #ffffff; --fg: #1a1a1a; --muted: #5a5a5a; --border: #dcdcdc;
      --code-bg: #f4f4f4; --accent: #7a4fb5; --card-bg: #faf9fc;
    }
    @media (prefers-color-scheme: dark) {
      :root { --bg:#16151a; --fg:#e8e6ee; --muted:#a3a0ac; --border:#332f3d;
        --code-bg:#211f28; --accent:#b892ea; --card-bg:#1d1b23; }
    }
    * { box-sizing: border-box; }
    body {
      background: var(--bg); color: var(--fg);
      font-family: -apple-system, "Segoe UI", Helvetica, Arial, sans-serif;
      line-height: 1.6; max-width: 860px; margin: 0 auto; padding: 2.5rem 1.5rem 6rem;
    }
    header.doc-head { border-bottom: 1px solid var(--border); padding-bottom: 1.25rem; margin-bottom: 2rem; }
    h1 { font-size: 1.7rem; margin: 0 0 .4rem; }
    .meta { color: var(--muted); font-size: .9rem; }
    .meta span { margin-right: 1.2rem; }
    .badge {
      display: inline-block; border: 1px solid var(--accent); color: var(--accent);
      border-radius: 999px; padding: .1rem .6rem; font-size: .78rem; font-weight: 600;
    }
    nav.toc { background: var(--card-bg); border: 1px solid var(--border); border-radius: 10px;
      padding: 1rem 1.4rem; margin: 1.5rem 0 2.5rem; font-size: .92rem; }
    nav.toc h2 { font-size: .82rem; text-transform: uppercase; letter-spacing: .05em;
      color: var(--muted); margin: 0 0 .6rem; }
    nav.toc ol { margin: 0; padding-left: 1.2rem; columns: 2; }
    nav.toc a { color: var(--fg); text-decoration: none; }
    nav.toc a:hover { color: var(--accent); }
    section { margin-bottom: 2.6rem; }
    h2 { font-size: 1.25rem; border-bottom: 1px solid var(--border); padding-bottom: .35rem; }
    h3 { font-size: 1.05rem; color: var(--accent); margin-top: 1.6rem; }
    code { background: var(--code-bg); padding: .1rem .35rem; border-radius: 4px; font-size: .88em; }
    pre { background: var(--code-bg); border: 1px solid var(--border); border-radius: 8px;
      padding: 1rem; overflow-x: auto; }
    pre code { background: none; padding: 0; }
    ul, ol { padding-left: 1.4rem; }
    li { margin-bottom: .3rem; }
    .cards { display: grid; grid-template-columns: repeat(2, 1fr); gap: .9rem; margin: 1.2rem 0; }
    @media (max-width: 700px) { .cards { grid-template-columns: 1fr; } nav.toc ol { columns: 1; } table { font-size: .82rem; } }
    .card { border: 1px solid var(--border); background: var(--card-bg); border-radius: 10px; padding: 1rem 1.2rem; }
    .card h4 { margin: 0 0 .3rem; font-size: .98rem; }
    .card .tag { font-size: .74rem; color: var(--accent); text-transform: uppercase; letter-spacing: .04em; }
    .card p { margin: .4rem 0 0; font-size: .9rem; color: var(--muted); }
    table { border-collapse: collapse; width: 100%; font-size: .9rem; margin: 1rem 0; }
    .table-wrap { overflow-x: auto; }
    th, td { border: 1px solid var(--border); padding: .5rem .7rem; text-align: left; vertical-align: top; }
    th { background: var(--card-bg); }
    .callout { border-left: 3px solid var(--accent); background: var(--card-bg);
      padding: .8rem 1.1rem; border-radius: 0 8px 8px 0; font-size: .92rem; }
    footer { color: var(--muted); font-size: .82rem; border-top: 1px solid var(--border);
      padding-top: 1rem; margin-top: 3rem; }
  </style>
  </head>
  <body>

  <header class="doc-head">
    <span class="badge">approved for planning</span>
    <h1>{{TITLE}}</h1>
    <div class="meta">
      <span>Date: {{DATE}}</span>
      <span>Map item: {{MAP_ITEM}}</span>
    </div>
  </header>

  <nav class="toc">
    <h2>Contents</h2>
    <ol>
      {{TOC_ITEMS}}
    </ol>
  </nav>

  {{BODY_SECTIONS}}

  <footer>DigiSmith · .digismith/docs/<slug>/design.html</footer>

  </body>
  </html>
  ```

  **Header line:** the shell's `<span>Map item: {{MAP_ITEM}}</span>` line above is written
  literally, unchanged, with its existing letter-or-"no map letter — reason" value, when no
  tracker key was in hand (the keyless branch below). When a tracker key was in hand (the keyed
  branch below), that same line instead reads `Ticket: {{TICKET}}`, filled in with the resolved
  key — always present in this branch, since a key that resolved a folder is never absent. The
  two labels are alternatives described here in prose, the same way this shell already describes
  "DigiSmith-tracked" vs. "not tracked" as prose alternatives around one shell; the HTML shell's
  literal text above is not changed for either branch.

  **Slug:** reuse whatever slug the caller already resolved and passed into this invocation
  (e.g. `digismith:bootstrap` derives one before calling this skill, and passes it along) —
  never re-derive independently when one was already given. No slug was passed (a
  fully ad-hoc call — DigiSmith's own self-development or any other untracked-by-a-ticket case,
  no `digismith:bootstrap` in the loop) → derive it yourself: lowercase the feature description,
  drop filler words (a, an, the, on, to, of, for, in), replace remaining non-alphanumeric runs
  with a single hyphen, truncate to ~40 characters at a word boundary.

  **Path:** once the slug is known, resolve where `design.html` actually gets written — this
  resolved path (not just the bare slug) is what `digismith:writing-plans` and
  `digismith:report-implementation` both reuse downstream, so carry it forward exactly rather
  than letting a later step re-derive a bare slug and reconstruct a flat path from it.

  - **A tracker key is in hand** (passed in by `bootstrap`/`adopt`, or already evident from how
    this work was requested) — resolve the **existing** folder first, never reconstruct one:
    `node --experimental-strip-types <digismith-root>/scripts/board-path.ts --action find --slug '<slug>'`
    against `.digismith/board/`. **Found** → that folder, `<folder>/design.html`. **Not found**
    (an ad hoc keyed call with no prior `jira-intake` run this session) → compute fresh. A slug is
    already in hand from the `find` call just above, so reuse it rather than re-slugifying (not
    guaranteed idempotent against re-truncation):
    `node --experimental-strip-types <digismith-root>/scripts/board-path.ts --action path --key '<key>' --slug '<slug>'`
    (`boardRelPathForSlug`, for a caller that already has a final key and slug). Only fall back to
    `node --experimental-strip-types <digismith-root>/scripts/board-path.ts --action path --key '<key>' --title '<title>'`
    when no slug was derived yet at all (a truly from-scratch ad hoc call with neither slug nor
    existing folder). Wrap `<slug>`/`<key>`/`<title>` in single quotes, `'` inside any of them as
    `'\''` — same quoting rule as `jira-intake`'s "The Script".

  **No tracker key** (the existing behavior, unchanged):

  - **Map item has a letter** (e.g. `G.3`, `U.1`) — nest under that letter: scan
    `.digismith/docs/<Letter>/` on disk for existing `<Letter>.M-*` folders, take `max(M)+1` as
    this build's own number `N` (a build with no existing folders under that letter yet starts at
    `N=1`), and write to `.digismith/docs/<Letter>/<Letter>.<N>-<slug>/design.html`. An addendum
    to already-shipped work gets its own new `N` here too — it never reuses its parent's folder,
    even though the map item it addends may share the same conceptual number elsewhere; the
    filesystem numbering is independent per-letter and always increments.
  - **No map letter** (a structural change with no map item at all) — write to
    `.digismith/docs/_unlettered/<slug>/design.html` instead. Flat inside this bucket, no `.N`
    numbering — there's no letter to number against, and no historical case has ever needed a
    second build under the same letterless slug. `{{MAP_ITEM}}` is "no map letter —
    `<one-line reason>`" for this case, same as `unified-docs-convention/design.html` already
    does — never leave it blank or invent a letter.

  **Before committing**, check whether the resolved target path from above is gitignored in this
  repo: `git check-ignore -q <resolved-path>/design.html` — exit 0 (ignored) → write the file,
  skip `git add`/commit, never force with `-f`; exit 1 (not ignored, the normal case for
  DigiSmith's own repo) → commit normally.

- **Not DigiSmith-tracked work** — write the validated design (spec) to
  `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md` (this skill's own unmodified default)
  - (User preferences for spec location override this default)
- Use elements-of-style:writing-clearly-and-concisely skill if available
- Commit the design document to git (unless the gitignore check above already determined this
  repo's `.digismith/docs/` is gitignored, in which case it was already written but intentionally
  not committed)

**Spec Self-Review:**
After writing the spec document, look at it with fresh eyes:

1. **Placeholder scan:** Any "TBD", "TODO", incomplete sections, or vague requirements? Fix them.
2. **Internal consistency:** Do any sections contradict each other? Does the architecture match the feature descriptions?
3. **Scope check:** Is this focused enough for a single implementation plan, or does it need decomposition?
4. **Ambiguity check:** Could any requirement be interpreted two different ways? If so, pick one and make it explicit.

Fix any issues inline. No need to re-review — just fix and move on.

**User Review Gate:**
After the spec review loop passes, write the quotation as the last section of the spec. `<digismith-root>/standards/scripture/quotation.md` has its form and its rules (`<digismith-root>` is two levels up from this skill's base directory). When it asks for a prototype and none has run, offer only the prototype now, with its questions and its limit, and write the full quotation after it.

Then show the quotation in the conversation, with a link to the spec, and ask:

> "<title> · 2.3 Quotation · waiting for your yes. The spec is in `<path>`. Is this what you want, and is it worth this price?"

These are two answers. A yes to the spec alone is not a yes to the price: ask for the missing one. A plain "yes" to the whole question answers both. Write the approved range in the quotation: `Approved: about $<price>, range $<bottom> to $<top>, stop at $<five times the price>, <date>`. Commit it with the spec.

Wait for the user's response. If they request changes, make them and re-run the spec review loop. Only proceed once the user approves.

Once the user approves, send the spec to the ClickUp ticket. When the spec file is `design.html`, use `--file <board folder>/design.html` instead of `spec.md`; the attachment takes its file's name; a `design.html` spec attaches as `design.html`. Take `<Key>` from the board folder name, or from the branch or worktree name with `^([A-Za-z]+-[0-9]+)(__|-|$)`, uppercasing the first group. No key, or a Jira key: skip silently:

```bash
dg clickup attach-record --task <Key> --file <board folder>/spec.md || true
```

The command prints its own line on a refusal or an error; `|| true` keeps a non-zero exit from blocking. Read the printed line and go on.

When the command prints a line that starts with `warn:`, append `Attach record: failed (<that line>)` to the ledger when one exists, and go on. If the classifier blocks the command, tell your conductor; the conductor attaches the file. Status moves follow SOP DGS-731.

**Implementation:**

Before invoking the next skill, mark the end of this step:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-end --ticket <Key> --step brainstorming
```

Take `<Key>` from the board folder name, or from the branch or worktree name with `^([A-Za-z]+-[0-9]+)(__|-|$)`, uppercasing the first group (`dgs-2140` gives `DGS-2140`, never `DGS-214`). No key → use the slug of the pitch file as `<Key>`, in the `tokens/entry.ts` commands only; no slug either → skip, silently. A warning or non-zero exit never blocks the flow.

- Invoke the digismith:writing-plans skill to create a detailed implementation plan
- Do NOT invoke any other skill. digismith:writing-plans is the next step.

## Visual Companion

A browser-based companion for showing mockups, diagrams, and visual options during brainstorming. Available as a tool — not a mode. Accepting the companion means it's available for questions that benefit from visual treatment; it does NOT mean every question goes through the browser.

**Offering the companion (just-in-time):** Do NOT offer it upfront. Wait until a question would genuinely be clearer shown than told — a real mockup / layout / diagram question, not merely a UI *topic*. The first time that happens, offer it then, as its own message:
> "This next part might be easier if I show you — I can put together mockups, diagrams, and comparisons in a browser tab as we go. It's still new and can be token-intensive. Want me to? I'll open it for you."

**This offer MUST be its own message.** Only the offer — no clarifying question, summary, or other content. Wait for the user's response. If they accept, start the server with `--open` so their browser opens to the first screen automatically. If they decline, continue text-only and don't offer again unless they raise it.

**Per-question decision:** Even after the user accepts, decide FOR EACH QUESTION whether to use the browser or the terminal. The test: **would the user understand this better by seeing it than reading it?**

- **Use the browser** for content that IS visual — mockups, wireframes, layout comparisons, architecture diagrams, side-by-side visual designs
- **Use the terminal** for content that is text — requirements questions, conceptual choices, tradeoff lists, A/B/C/D text options, scope decisions

A question about a UI topic is not automatically a visual question. "What does personality mean in this context?" is a conceptual question — use the terminal. "Which wizard layout works better?" is a visual question — use the browser.

If they agree to the companion, read the detailed guide before proceeding:
`skills/brainstorming/visual-companion.md`
