# Initiation: how an agent gets its Identity Card

Approved by Jack, 2026-12-25; who may approve a card changed on 2026-12-29. Every agent has an Identity Card (IC). Whoever starts the agent defines the card.

| Who starts it | Who drafts the card | Who approves it |
|---|---|---|
| Jack opens a session | The session, from Jack's own words | Jack |
| A session starts another full session | The session that starts it, in the brief | Its parent, an ancestor or Jack |
| A superior starts a worker or another floor agent | The superior | The superior |

**Parent:** the session that started this one. **Ancestor:** the parent of the parent, and so on upward.

## A new session

1. Jack or the parent says what is needed.
2. The session drafts its name, project, purpose and scope. It asks only what is unclear.
3. Jack, the parent or an ancestor says yes, or corrects it. A brief from the parent that gives the purpose and scope is already that yes.
4. The session creates the card with `scripts/identity-cli.ts write`, then starts the work. When a session started it, `--reports-to` names the
   card of its parent.

A yes from a parent or an ancestor has two limits:

- The approver has an Identity Card of its own, and the new scope stays inside the approver's own scope. For anything wider, ask Jack.
- It covers the Identity Card only, not a merge, a release, a delete or anything else that needs Jack.

No other session can approve a card. The session checks the sender by its session id, not by its name.

Until the card exists, the session may read and answer. It does not change files, give orders or start agents.
When nobody is there to answer (a scheduled run), it does the given task only, and its report says that the card is missing.

## A floor agent

1. The superior sets the card when it starts the agent: `DIGISMITH_ROLE`, `DIGISMITH_ID`, `DIGISMITH_PROJECT`, `DIGISMITH_UNDER`,
   `DIGISMITH_MANDATE` (the order), `DIGISMITH_CREATED_BY`, `DIGISMITH_PURPOSE` and `DIGISMITH_SCOPE` (one line, at most 300 characters).
2. The scope stays inside the superior's own scope.
3. The agent never writes or changes its own card.
4. No purpose and scope, no work: when neither the card, the order, the brief nor the role skill gives them, the agent stops and asks its superior.

A helper inside a session (a subagent) gets its purpose and scope in its prompt, not in a card file.

## Purpose and scope

- **Purpose:** why the agent exists, in one line.
- **Scope:** what it does and what it leaves alone, in one line.
- Before any work, the agent checks it against both. When the work does not fit, it does not do it: it tells its superior, or the session
  that owns that work.
