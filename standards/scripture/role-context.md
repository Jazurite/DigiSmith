# What each role sees

Approved by Jack, 2026-12-23. For the coordinator, when it writes the prompt of a role.

| Role | Gets | Does not get | Conversation |
|---|---|---|---|
| Grader | Brief, `task-grading.md`, list of files, list of tests | Names and prices of models | New |
| Builder | Brief, project rules, where to look, test command | Hidden tests, other attempts | New for each task |
| Proofreader | Its own build conversation, test output | A say in whether the task passes | Goes on, one round |
| Reviewer | Brief, changes, the code around them, raw test output | The builder's summary, claims and model name | Always new |
| Fixer | Brief, review, failing tests | Remarks on style, extras | New, or goes on if it built the code |
| Judge, only in the Laboratory | Brief, scoring guide, versions in random order | Names, prices, times, history | Always new |

- **Give every role the first brief word for word,** never a summary.
- **Give every role its purpose and its scope,** one line each (see `initiation.md`).
- **Give a reviewer facts, not claims.**
- Laboratory hypotheses H10 and H18 test this page.
