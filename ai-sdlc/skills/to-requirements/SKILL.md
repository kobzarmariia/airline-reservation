---
name: to-requirements
description: Turn a rough idea into a requirements draft. Run when the owner has an idea to turn into requirements.
disable-model-invocation: true
argument-hint: "<one-line idea>"
---

# To requirements

**Paths.** The plugin root is the folder holding `.claude-plugin/`; the template is its `templates/requirements.md`. The service map is `.claude/ai-sdlc/services.json` under the repo root.

## Input

The one-line idea in `$ARGUMENTS`. If it's missing, stop and ask. If the service map is missing, stop and say to run `/ai-sdlc:onboard` first.

## Steps

1. Read the service map and any contract files the idea touches. Look facts up here; don't ask the owner for them.
2. Check `requirements/drafts/` for a draft of the same feature. If there is one, update it: keep its settled decisions and criteria numbers, and add new criteria at the end of the numbering. If the idea contradicts a settled decision, raise it in the interview.
3. Invoke `ai-sdlc:interview` with the idea, the facts found and the existing draft, if any.
4. Write the draft to `requirements/drafts/<feature-slug>.md` from the template. Keep every section, in order, and replace every `{{…}}` placeholder.
5. Check the draft and fix what fails; take any new decision back to the owner:
   - Every scope item has at least one acceptance criterion, and no criterion covers something out of scope.
   - Every affected service is in the service map and cites the criteria behind it.
   - Every decision from the interview is in the decisions log.
   - No placeholders remain.
6. Show the full draft. Stop. Don't publish anything.

## Rules

- Every acceptance criterion is a single testable statement with a number. Reject vague ones like "fast" or "user-friendly" until they have a measurable form.
- Open questions stay in the draft until answered.
- Never write service implementation detail into requirements. That belongs to `to-spec`.
