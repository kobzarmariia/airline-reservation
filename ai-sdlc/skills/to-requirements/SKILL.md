---
name: to-requirements
description: Turn a rough idea into a requirements draft. Run when the owner has an idea to turn into requirements.
disable-model-invocation: true
argument-hint: "<one-line idea>"
---

# To requirements

Input: the one-line idea in `$ARGUMENTS`. Read the service map, `.claude/ai-sdlc/services.json`, to know which services exist.

1. Invoke `ai-sdlc:interview` with the idea and the service list.
2. Look up facts from the map and any contract files. Don't ask the owner for facts.
3. Write the draft to `requirements/drafts/<feature-slug>.md` with these sections: Goal, Users, Scope, Out of scope, Acceptance criteria (numbered, each testable), Services affected, Dependencies, Open questions, Decisions log.
4. Show the full draft. Stop. Don't publish anything.

## Rules

- Every acceptance criterion is a single testable statement with a number. Reject vague ones like "fast" or "user-friendly" until they have a measurable form.
- Open questions stay in the draft until answered.
- Never write service implementation detail into requirements. That belongs to `to-spec`.
