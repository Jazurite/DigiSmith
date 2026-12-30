# Completion Report

Approved by Jack, 2026-12-30. Step 4.2 of `life-cycle.md`. Every ticket and every task without a ticket gets one. It says what was
planned, what happened, what it cost, and whether it helped. **The ticket stays open until the report is there.**

## Which size

| Work | Report |
|---|---|
| Simple, and nothing unusual happened | One line |
| Several tasks, or the result differs from the plan | Half a page |
| Medium or larger with a full quotation, or something failed badly | The full document |

The writer judges the scope. Something unusual on a simple ticket still deserves a longer report.

**One line:**

`Completed: <what>. Checked: <how>. Cost: <cost, or "not measured">. Did it help? open`

**Half a page:**

```markdown
# Completion Report: <Key or title>

**Result:** <what is there now, and how it was checked>
**Planned and real:** <what differs from the plan, and why; or "as planned">
**Cost:** <quoted price and range> · <real cost, from which record> · Main session: at most $<cost>
**On the way:** <surprises, failed tries and workarounds; or "nothing unusual">
**Not done or not checked:** <list, or "nothing">
**Did it help?** open
```

**The full document** has these sections, in this order:

1. **Result:** one short paragraph that a reader can stop after.
2. **Planned and real:** a table with the plan, the result, and the reason for each difference.
3. **Cost:** by step and by model, next to the quoted price and range. Main session: at most $<cost>.
4. **On the way:** surprises, failed tries, workarounds, wrong guesses.
5. **Next time:** what we would do differently.
6. **Not done or not checked.**
7. **Records used:** each file or command a number came from.
8. **Did it help?** open

## Rules for the text

- **Every number names its record.** A number without one says "a judgement, not measured".
- **Say what is missing.** A model without a price is named, not guessed.
- **Say what went wrong.** A report where everything went well is worth nothing when it did not.
- **No secrets, no personal data,** and no private project names in a public repository.

## Where it lives

- **One line:** a comment on the ticket. Without a ticket, the last line of the pitch file. A small fix without either: the closing message.
- **Longer:** `completion-report.md` next to the spec or the pitch, with a link on the ticket.
- `report.html`, the token snapshot and the reviews are records for the report. They do not replace it.

## Who writes it

The session that leads the work, never the agent that built it. A worker that leads a ticket writes it, and gives it to its parent. When the
session built the work itself, another agent checks a longer report against the records.

During the work, builders and reviewers write down each surprise, failed try and workaround. The session keeps these notes for the report.

## The cost

`tokens/entry.ts snapshot` gives the cost of the work, and the main session in a line of its own. The main session is an upper limit: other
talk in that time is counted too. It is never added to the ticket total. A session that belongs to the ticket is in the total already
and has no such line. Time before the first mark and between two marks is not counted.

## Who closes the ticket

- **Sign-off Auto:** the session that leads the work writes the report and closes the ticket.
- **Sign-off Jack, or no mark:** the session shows him the report. His yes closes the ticket. A small fix that he asked for in exact words
  needs no yes, unless the ticket is marked Sign-off Jack.

## When it needs Jack

On a ticket marked Auto too, show Jack the report before you close it when one of these is true:

- A choice of taste or product is still open.
- It is about money, personal data or something public.
- It cannot be undone.
- There was a surprise that changes the result, or a failure.
- The cost went above five times the price, and nobody one level up agreed to it.
- In doubt.

## Did it help?

A release proves that the work runs, not that it helped. So the last line of each report starts as `open`.

- **Work with a full quotation:** the session also writes a line with a date some weeks later in
  `~/.digismith-depot/sessions/<project>/look-backs.md`. The next release in that project after the date asks Jack.
- **Other work:** nobody asks. Jack can answer whenever he wants.
- **His answer replaces `open`,** in the report and in `look-backs.md`. A new idea from it starts again at 1.1 Concept.
  A case study is written only when Jack asks for one.
