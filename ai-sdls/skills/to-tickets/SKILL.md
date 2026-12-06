---
name: to-tickets
description: Turn approved per-service specs into a ticket draft for review: one user story plus one task per service. Run after to-spec when the specs are approved.
disable-model-invocation: true
argument-hint: "<feature-slug>"
---

# To tickets

**Paths.** The service map is `.claude/ai-sdls/services.json` under the repo root. Specs are `<service-path>/docs/specs/<feature-slug>.md`.

## Input

The feature slug in `$ARGUMENTS`. If it's missing, stop and ask.

## Steps

1. Find every spec for the slug through the service map. If none exist, stop and say so.
2. Take the requirements link from the specs' `Source:` line. If the specs disagree, or any spec has open questions, stop and report them.
3. Write `tickets/drafts/<feature-slug>.md`:
   - **Story:** title, one-line "As a … I want … so that …", the requirements link, and the requirement criteria it covers.
   - **One task per spec:** title `[<service>] <what changes>`, the spec path, its acceptance criteria by number, and the tasks it depends on (for example, the consumer depends on the contract provider).
4. Show the draft and stop. Don't create anything in Jira.

## Rules

- Every spec criterion belongs to exactly one task. Don't add work the specs don't contain.
- No secrets or personal data in the draft.
