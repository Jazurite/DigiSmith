# Life cycle

Approved by Jack, 2026-12-25, with the quotation, prototype and look-back on 2026-12-29. The path of one piece of engineering work, from request to release. The path says what must become true.
Scripture is how we get there. The models are in `standards/global/scripture-matrix.json`.

| | Step | What is true at the end | How Scripture does it | Not covered yet |
|---|---|---|---|---|
| 1 | Receive | The request is written down in one place, in the words of the person who asked | No skill yet: Jack tells a session | Requests from outside |
| 2 | Shape | We know the problem, how much effort it deserves, and what we leave out | `shaping` writes a pitch with a napkin drawing | |
| Gate | Jack decides | Is this the right problem, and is it worth this effort? | | |
| 3 | Design | A spec says what will be built and how it behaves. No question is left open for the builder. A quotation says what it costs and what is still uncertain | A small prototype first, when too much is uncertain. `brainstorming` asks one question at a time, then writes the spec and the quotation (`quotation.md`) | How the screens are designed. A version for non-technical people. A prototype that users try |
| Gate | Jack decides | Is this what he wants built, and is it worth the price? | | |
| 4 | Plan | The work is cut into small tasks, each with a grade | `writing-plans`, with a separate grader | Proof on a real ticket |
| 5 | Build | Every task works and has passed the checks of its grade | `subagent-driven-development`, a new builder for each task | |
| 6 | Review | Someone who did not build it has compared the whole result with the spec, and the problems are fixed | One review of the whole branch, one round of fixes, a report | |
| Gate | Jack decides | He sees it working. Is it what he asked for, and may it go out? | The merge gate in `finishing-a-development-branch` | |
| 7 | Release | The work is live, and we have used it once for real | `finishing-a-development-branch` tests again, merges and publishes, and sets a date for the look-back | |

- **There is no gate after Plan.** The session checks the plan itself and asks only when something is wrong with it, or when the
  price goes above the approved range.
- **A ticket marked Sign-off Auto** passes the last gate without Jack.
- **The checks and limits of a task** come from its grade: `task-grading.md` and `task-budget.md`.

## When something changes on the way

Ask one question: is the approved spec still true? If yes, the change is small. If no, it is structural and goes back.

| What changed | Kind | Where the work goes |
|---|---|---|
| A mistake, or a detail the spec leaves open | Small | Fix it in the current step |
| The tasks are cut wrong, but the result stays the same | Small | Correct the plan, and grade the changed tasks again |
| It must behave differently from the spec | Structural | Back to Design, and Jack decides again |
| We are solving the wrong problem | Structural | Back to Shape, and Jack decides again |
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
- **His answer goes into the line.** A new idea from it starts again at Receive. A case study is written only when Jack asks for one.

Nothing asks on the date itself. When a project has no later release, nobody asks.
