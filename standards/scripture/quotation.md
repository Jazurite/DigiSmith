# Quotation

Approved by Jack, 2026-12-29. The page that tells the client what the work costs and what is still uncertain, before anything
is built. Jack is the client. The agents are the supplier. It is step 2.3 of `life-cycle.md` and goes
with the spec to the second gate.

## Which form

| Work | What Jack gets |
|---|---|
| Small, and no risk can stop it | One line in the spec: `Price: about $<price>, range $<bottom> to $<top>. Unknowns <n>, tests <n>, risks <n>.` |
| Medium, or a risk can stop it | The full page below. At most one page |

A Big idea is split during shaping, so it has no quotation of its own.

## The page

```markdown
## Quotation

**Scope of work.** <what Jack gets, and what he does not get>
**Price.** About $<price>, range $<bottom> to $<top>. <where the number comes from: named finished tickets, or a judgement>
**Time.** <price in hours or days of agent work, as a range>
**Done when.** <how Jack checks that he got it>

**Unknowns: <n>.** What we do not know yet.
- <unknown> · <how and when we find out>

**To test and confirm: <n>.** What we believe, but have not seen work.
- <what> · <the test> · <who runs it> · <before or after the yes>

**Risks: <n>. <n> can change the project, <n> can stop it.**
- Changes it: <what may happen> · <what it does to the price, time or scope>
- Stops it: <what may happen> · <the test that shows it> · <what we do then>

**If it must be smaller.** <what goes first, and what that saves>
```

- **Count honestly.** Every number has its list under it. Write `0` when there is nothing, and never leave a line out.
- **Put each item in one list only.** A question without an answer is an unknown. An answer without proof is a test. Something that may
  go wrong is a risk.
- **Use plain words.** Jack reads it without the spec.

## The price and its range

- **Count list prices from Jack's yes to the release:** plan, build, review and fixes. On a Claude seat this is usage, not an extra bill.
- **Start from the real cost of similar finished tickets.** Their `tokens.json` has the usage. Without one, write "a judgement, not measured".
- **The bottom** is the cost when everything works the first time. **The top** also has the extra tries, the fixes and the risks that
  change the project. A risk that stops the project is never hidden in the range.
- **The range is a forecast, not a limit.** Work goes on past the top, and the report says why. The limit is five times the price.

## The prototype

A quick try-out that gives us the facts for an honest price. It is step 2.1, between the first yes and the quotation. It is not the build.

Make one when one of these is true, and skip it otherwise:

- **A risk that can stop the project is tested first,** before the full price is offered.
- **The top would be more than one and a half times the price.** This limit is a guess. Correct it with real quotations.

How it works:

1. **Write the questions** that it must answer. It does nothing else.
2. **Ask for the facts first.** What Jack can tell us about his setup needs no test: which computer, which browser, which accounts.
3. **Give it a limit of its own,** in money and time, because Jack has not accepted a price yet. The pitch names it, so the yes to the pitch
   covers it. When the need shows up later, ask for a yes of its own.
4. **Make it easy to try and leave out the polish.** One double-click or one command starts it. Its name says that it is a prototype. It touches
   no real data.
5. **Report in a short table:** each question, the answer and how we know. List also the ones it could not answer. They go into the
   quotation as unknowns or tests.
6. **It is thrown away.** It never goes into `main`. Keep it on a branch of its own as proof of the answers. The build writes the code again,
   with its tests and review.

When the answer is that the project cannot work, stop there. That is a good result for a small price.

The idea of a throwaway prototype that answers a question is also in Matt Pocock's `prototype` skill
(https://www.ui-skills.com/skills/mattpocock/prototype). His tests a design: does the logic feel right, how should it look. Ours tests
what the price depends on.

## After the yes

- **Go on, also above the range.** Keep the cost in the record, show it at the last gate, and write the reason for a difference in the
  Completion Report.
- **Stop at five times the price.** One limit covers the whole work, with its fixes, reviews and follow-up tasks. Keep the work, and ask
  one level up: the parent of the session, or Jack when it has none. Say what happened, what is finished and what the rest would cost.
  The answer is one of three: pay more, make it smaller, or end it.
- **Why so wide:** we have no average yet (Jack, 2026-12-30). When there are enough Completion Reports, make it tighter.
- **A new unknown or risk that can stop the project** also stops the work, whatever it has cost.
- **A new wish is not in the range.** It gets its own one-line quotation first.
- **A top above what the pitch said the idea is worth** goes to Jack with that sentence first.
- **The task limits in `task-budget.md` stay.** A task limit stops that task. The limit of the whole work stops the build.
