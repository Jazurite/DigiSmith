---
name: shaping
description: Use when your human partner wants to build or develop something new ("let's work on this", "let's build X", "I want to make an app that..."), with or without a ticket, before any brainstorming or code; or when a ticket is in backlog (a raw idea), or in concept or discovery without a ## Pitch, and it needs shaping before anyone refines or claims it — "shape DGS-12", picking an idea from the backlog, or a claim that found no pitch. Turns the idea into a pitch on the ticket (problem, appetite, idea, scope, risks, roadmap fit). Not for Jira tickets and not for solution design.
---

# Shaping

## Overview

This skill covers group 1 Think: 1.1 Concept, 1.2 Discovery and 1.3 Shape up of the life cycle (`<digismith-root>/standards/scripture/life-cycle.md`; `<digismith-root>` is two levels up from this skill's base directory). A ticket is born in `backlog` as a raw idea. This skill looks at what exists, then shapes the idea: it decides how much the idea is worth (the appetite), pins down the problem, sketches the idea at product level, and writes all of that as a `## Pitch` on the ticket. The ticket is in `discovery` while this happens. The status does not say that it is shaped: the approved `## Pitch` does.

Shaping answers what and why. It does not design the solution: architecture, technical choices and rabbit holes belong to refinement. It writes no code, writes no orders and starts no workers.

Method: adapted from Basecamp's Shape Up (appetite as a budget set before the solution, a narrowed problem, a rough idea, explicit no-gos). Only the parts that fit DigiSmith are used.

## When to Use

- Jack wants to build or develop something new, and there is no ticket yet.
- A ticket is in `backlog` and Jack picks it.
- A ticket is in `concept` or `discovery` but its description has no `## Pitch`.
- A claim or a refinement found a ticket without a pitch.

Do not use it for a Jira ticket, for a small fix to something that exists, or to design or plan the build.

## Where the Idea Lives

Say the idea back in one sentence first, in Jack's own words. That is 1.1 Concept. Where the pitch goes depends on where the idea lives:

| The idea is in | Read and write it with | Status |
|---|---|---|
| A ClickUp ticket | the commands in this skill | the events in this skill |
| A ticket in another tracker | that tracker's own commands. Keep the text that is there | set `discovery` at the start of 1.2, when the tracker has it |
| No ticket | `.digismith/docs/<slug>/pitch.md` in the project: `# <title>`, `## Request` with Jack's words, then the pitch | none |

Outside ClickUp, skip every `dg` command below. The token commands stay: `<Key>` is the key of the other ticket, or the slug of the pitch file. Do not make a ClickUp ticket for it. When there is no project folder
yet, ask in Step 6 where it should live. The slug is the title in lowercase with hyphens, at most about 40 characters.

## Hard Gate

Write nothing to the ticket or the pitch file until Jack has said yes to the finished pitch. The one event before his yes is `discovery-started`: his request to shape the ticket covers it. Reading is free. A question to Jack is free.

## Process

Mark the start of this step, with `<Key>` taken from the ticket you are shaping, or the slug:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-start --ticket <Key> --step shaping
```

A warning or non-zero exit never blocks the flow.

### Step 1: Discover

1. `dg clickup get-task <Key>`. Check the status is `backlog`, `concept` or `discovery`, with no `## Pitch` in the description.
2. The description already has a `## Pitch`: stop. Tell Jack, and ask whether to replace it. Never overwrite silently.
3. Look at the code and at existing tickets (`dg clickup list-tasks --list <list id>`) for what already exists or overlaps. A duplicate: tell Jack and stop.
4. Nothing stops the shaping: move the ticket to `discovery`. A ticket already there stays as it is.

```bash
dg steward event discovery-started --ticket <Key> --by shaping
```

5. When the answer lies outside our own code, propose `digismith:study` and wait for Jack's word.

### Step 2: Set boundaries

1. Fix the appetite first. It is a budget that limits the idea, not an estimate:
   - **Small**: one worker, one session.
   - **Medium**: a few tickets, about one day.
   - **Big**: does not fit one pitch. Narrow the problem, or split the idea into smaller tickets and shape the first.
2. If the idea does not fit its appetite, cut scope. Never raise the appetite to fit.
3. Narrow the problem. Ask what is really going wrong and where today's workflow breaks. Pin it to one specific story that shows why today does not work.
4. Ask the shaper's questions: why does it matter, who is affected, what does success look like, what does it cost compared with the alternatives. Record the baseline: how things get done today without it.
5. A grab-bag ("redesign X", "X 2.0") has no clear start or end: reframe it around one problem or split it.
6. A problem that cannot be pinned down and is not critical: walk away (see Walk away).

### Step 3: Draw the idea

In a few sentences, at product level: what the user gets, what is in scope and what is out. Mark what is appealing but not core with a leading `~` (a nice-to-have).

Then make the napkin drawing: one small picture of the idea that somebody without technical knowledge understands.

- What goes in at the top, what happens in the middle, what comes out at the bottom. At most ten boxes.
- Each box has a title and at most five words under it. Solid is the first version, dashed is later.
- Plain words: no databases, frameworks, protocols or file names.
- Under it: one sentence with the point, and what is left out on purpose.

Draw it as a `mermaid` flowchart, so it can be saved in the pitch. Example, for a reminder service:

```mermaid
flowchart TD
  A[Calendar<br/>your appointments] --> C[Pick what matters<br/>today and tomorrow]
  B[Your rules<br/>what to leave out] --> C
  C --> D[One message<br/>every morning]
  C -.-> E[Weekly overview]
```

When nothing moves from one place to another (a wording change, a small fix), write "No drawing: <reason>" in its place.

The drawing is the only sketch. No element list and no technical design: those are refinement's work.

### Step 4: Note the risks and the fit

1. Risks: list what looks risky or unknown. Flag it only; do not solve it. When a risk can stop the project, or the price would be a wild guess, propose a prototype with its questions and its own small limit (`<digismith-root>/standards/scripture/quotation.md`, "The prototype").
2. Roadmap fit: read the epics and initiatives in the ticket's list and propose a parent and a milestone, with one reason. Never propose a done milestone. A ticket that fits no initiative becomes an open question: it may not be worth a bet yet.
3. Sign-off, with one reason: **Auto** for a fully defined contract (a new API command, internal tools, refactors, tests, docs); **Jack** for taste, look and wording while the choice is still open (a text or colour he named exactly is Auto), personal data, business choices, anything public, cost or irreversible.
4. Mode, with one reason: **Autonomous** (the factory may claim it) or **Manual** (attended work, the factory never claims it).

### Step 5: Ask

Every question starts with the place, also the one in Step 6: `<title> · 1.3 Shape up · <what you need from him>`.

Ask Jack at most three questions, one per message, only about what the draft could not settle. Prefer multiple choice and put your recommendation first. Good default questions: does the problem matter, is the appetite right, is the idea attractive.

If Jack says "interview me", switch to an interview: one question at a time, multiple choice where possible, until every field of the pitch is settled.

### Step 6: Self-review, then show Jack

Check the pitch against this list and fix it before showing it:

- Rough: a napkin drawing (or the reason why there is none), no element list, no technical design.
- Bounded: an appetite and a scope out.
- A problem story, and an idea that answers it (an idea without a problem, or a problem without an idea, is unshaped).
- No "TBD" and no field that contradicts another.

Show the napkin drawing first, then the pitch. Show it as a picture when the session can draw one, not as `mermaid` text. Wait for Jack's yes. If he changes something, change it and show it again.

### Step 7: Write, move, hand over

1. Read the ticket's current description. Write a file in the scratchpad directory that holds the current description unchanged, a blank line, then the pitch (template below). Update the ticket:

```bash
dg clickup update-task --task <Key> --markdown-description-file <scratchpad file>
```

2. Read the ticket back. Check that the original text is still there and the `## Pitch` heading is present.
3. Mark the end of this step (same key rule as the start), then fire the event:

```bash
node --experimental-strip-types ~/.digismith-depot/repo/packages/cli/src/tokens/entry.ts step-end --ticket <Key> --step shaping
dg steward event shaped --ticket <Key> --by shaping
```

On a ticket already in `discovery` the event does nothing and succeeds. That is expected.

4. Tell Jack the result in one line and the next step: "refine it" (2.1 Prototype when the pitch names one, else 2.2 Design). Stop there.

## The Pitch Template

```markdown
## Pitch

**Problem.** <one specific story that shows why today does not work; start with the baseline>

**Why it is worth it.** <one or two sentences: what gets better for Jack, and what happens without it>

**Appetite.** <Small | Medium | Big> — <one line on why>

**Idea.** <a few sentences: what the user gets. Elements marked ~ are nice-to-haves>

**Drawing.** <the napkin drawing, or "No drawing: <reason>">

**Scope in.** <list>
**Scope out (no-gos).** <list>

**Risks.** <what looks risky or unknown, flagged for refinement; not solved here>
**Prototype.** <the questions it must answer, and its limit in money and time; or "not needed">

**Roadmap fit.** Parent: <epic or initiative> · Milestone: <milestone> — <one reason>

**Sign-off.** <Auto | Jack> — <one reason>
**Mode.** <Autonomous | Manual> — <one reason>

**Open questions.** <what shaping could not settle, or "none">
```

## Walk Away

Shaping can end in "not now": the problem cannot be pinned down, or the idea is not worth a bet yet. Add a one-line comment on why. When the ticket is in `discovery`, move it back to `concept` with `dg steward event returned --ticket <Key> --by shaping`. Without a ticket, write nothing and say so. Jack decides whether to discard it. This skill never discards a ticket.

## What This Skill Never Does

- Write code, write orders, or start workers.
- Design the solution (elements, architecture, technical choices, rabbit holes): refinement does that. The napkin drawing shows the idea only.
- Give a price for the work. Only a prototype has a limit in the pitch. The appetite says what the idea is worth to Jack. The price comes with the spec.
- Change a ticket's status by hand: only the events in this skill move it.
- Discard or close a ticket.
- Write to the ticket before Jack's yes.
