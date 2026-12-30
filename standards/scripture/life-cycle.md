# Life cycle

**From idea to reality:** Jack's name for the whole process. It is a description, not a signal to start.

Approved by Jack, 2026-12-25; in four groups since 2026-12-29. The path of one piece of engineering work, from idea to look-back. The path says what
must become true. Scripture is how we get there. The models are in `standards/global/scripture-matrix.json`.

| Step | What is true at the end | How Scripture does it | Status |
|---|---|---|---|
| **1 Think** | | | |
| 1.1 Concept | The idea is written down in one place, in the words of the person who asked | `shaping` says the idea back in one sentence. The words are on the ticket, or go into the pitch file | `concept` |
| 1.2 Discovery | We know what exists already, what others do, and where today's way goes wrong | `shaping` reads and asks. `study` looks at outside work | `discovery` |
| 1.3 Shape up | We know the problem, how much effort it deserves, and what we leave out | `shaping` writes a pitch with a napkin drawing | `discovery` |
| Gate | Jack decides | Is this the right idea, and is it worth this effort? | |
| **2 Offer** | | | |
| 2.1 Prototype | The questions that decide the price have an answer. Only when too much is uncertain | A small test that is thrown away (`quotation.md`, "The prototype") | `refinement` |
| 2.2 Design | A spec says what will be built and how it behaves. No question is left open for the builder | `brainstorming` asks one question at a time, then writes the spec | `refinement` |
| 2.3 Quotation | Jack knows what it costs and what is still uncertain | `brainstorming` writes the quotation (`quotation.md`) | `refinement` |
| Gate | Jack decides | Is this what he wants built, and is it worth the price? | |
| **3 Build** | | | |
| 3.1 Plan | The work is cut into small tasks, each with a grade | `writing-plans`, with a separate grader | `refinement` |
| 3.2 Make | Every task works and has passed the checks of its grade | `subagent-driven-development`, a new builder for each task | `in progress` |
| 3.3 Review | Someone who did not build it has compared the whole result with the spec, and the problems are fixed | One review of the whole branch, one round of fixes, a report | `review` |
| Gate | Jack decides | He sees it working. Is it what we agreed, and may it go out? The merge gate in `finishing-a-development-branch` | `acceptance` |
| **4 Ship** | | | |
| 4.1 Release | The work is live, and we have used it once for real | `finishing-a-development-branch` tests again, merges and publishes, and sets a date for the look-back | `done` |
| 4.2 Look-back | We know whether it helped | The next release after the date asks Jack | `done` |

- **Write the number with the name,** such as "2.3 Quotation". A skipped step keeps its number, so a number always means the same step.
- **Every question to Jack starts with the place:** `<title> · 2.3 Quotation · waiting for your yes`.
- **Medium or larger work does not enter group 2 without his yes to the pitch.** Small work skips what it does not need.
- **There is no gate after Plan.** The session checks the plan itself and asks only when something is wrong with it, or when the
  price goes above the approved range.
- **A ticket marked Sign-off Auto** passes the last gate without Jack.
- **A Spike is a type of ticket, not a step.** It answers a question by reading and comparing, mostly in Discovery.
- **The checks and limits of a task** come from its grade: `task-grading.md` and `task-budget.md`.

`scheduled`, `to do` and `claimed` hold a planned ticket that waits for a builder.

**Not covered yet:** requests from outside, a pitch for Jira tickets (they go straight to group 2), how the screens are designed, a version for non-technical people, a prototype that users try,
and proof of the grades on a real ticket. In ClickUp, `dg steward` still sets `acceptance` after the merge, not at the gate.

## When it starts

Only when Jack gives the signal that we start working on something. He uses ordinary words, such as "let's work on this". Every session gets this rule at its start (`scripts/session-init/start-rule.md`).

| What Jack does | What happens |
|---|---|
| He chats, asks, or wants something looked up | Nothing starts |
| He mentions an idea for later | The session offers to note it in the backlog |
| He wants to build or develop something new, or change how something works | It starts at 1.1 Concept |
| He says "let's work on this" about work that has started | It goes on at the step where it is |
| He picks an idea from the backlog | It starts at 1.1 Concept, with the text of the idea. With an approved pitch it goes on at group 2 |
| He wants a small fix to something that exists | The short path: one line on what changes and how much work it is, his yes, then the fix |

An idea in the backlog stays there, untouched, until Jack picks it.

## When something changes on the way

Ask one question: is the approved spec still true? If yes, the change is small. If no, it is structural and goes back.

| What changed | Kind | Where the work goes |
|---|---|---|
| A mistake, or a detail the spec leaves open | Small | Fix it in the current step |
| The tasks are cut wrong, but the result stays the same | Small | Correct the plan, and grade the changed tasks again |
| It must behave differently from the spec | Structural | Back to 2.2 Design, and Jack decides again |
| We are solving the wrong problem | Structural | Back to 1.3 Shape up, and Jack decides again |
| It would cost more than the top of the approved range | Structural | Stop. Jack pays more, makes it smaller, or ends it |
| Jack wishes for something new | New work | A quotation of its own, before it is built |

## When the work stops and asks Jack

Between the gates the work goes on alone. In these cases it saves everything and asks:

- A task reaches its limit in money or tries.
- The work would pass the top of the approved range, or a risk that can stop the project comes true.
- A model, tool or seat fails, and another one would be needed (`model-fallback.md`).
- The plan contradicts itself, or a review finding contradicts the plan.
- A step would cost money outside the Claude seats.
- A change turns out to be structural.

## The look-back

A release proves that the work runs, not that it helped. So work with a full quotation gets a look-back:

- **At the release,** the session writes one line in `~/.digismith-depot/sessions/<project>/look-backs.md`, with a date some weeks later.
- **Every later release** in that project reads the file and asks Jack about each line whose date has come: did it help? The question shows
  the quoted price next to the real cost.
- **His answer goes into the line.** A new idea from it starts again at 1.1 Concept. A case study is written only when Jack asks for one.

Nothing asks on the date itself. When a project has no later release, nobody asks.
