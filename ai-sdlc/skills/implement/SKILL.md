---
name: implement
description: Implement one task, from Jira or a local ticket draft, in its service repo, limited to the files its spec lists.
disable-model-invocation: true
argument-hint: <TICKET-KEY>
---

# Implement

**Paths.** The plugin root is the folder holding `.claude-plugin/`; its stack rules are `rules/global.md`. The service map is `.claude/ai-sdlc/services.json` under the repo root. Specs are `<service-path>/docs/specs/<feature-slug>.md`. Ticket drafts are `tickets/drafts/<feature-slug>.md`.

## Input

The ticket key in `$ARGUMENTS`. If it's missing, stop and ask. Read the task from:

- **Jira**, when the Atlassian connector is connected and the key doesn't start with `LOCAL-`. If Jira has no such task, stop and report it.
- **The ticket draft** that has the key in a task title, otherwise. A `LOCAL-` key is written there by hand for a task that isn't in Jira. If no draft has the key, or more than one task does, stop and report it. For a Jira key, say that the draft was used and may be older than the Jira task.

## Steps

1. **Read the context:** the task and its labels, the spec it links to, the service's `CLAUDE.md`, the stack rules from the plugin, and the contract files the task implements or consumes. If the spec is missing or has open questions, stop and report it.
2. **Check it can start:** every task this one depends on is merged into the default branch, and the working tree is clean. If not, stop and report it.
3. **Create the branch:** `feat/<TICKET-KEY>-<slug>`, from the up-to-date default branch. If it already exists, switch to it and continue from what's there.
4. **Plan the change:** match each acceptance criterion in the task to the files that will change and the test that will prove it. Use only files under the spec's "Files expected to change". If you need another file, or a criterion has no test, stop and ask.
5. **Write the code and tests:** one criterion at a time, following the patterns of the neighbouring code. If the spec turns out to be wrong or contradictory, stop and ask.
6. **Verify:** run the service's tests, lint and build, and fix failures this change caused. Done means every criterion has a passing test. If a failure was there before, report it.
7. **Report:** each criterion with its test, the files changed, the check results and any follow-ups. Stop, and suggest `/ai-sdlc:submit <TICKET-KEY>` once the changes are reviewed.

## Rules

- Work only in the service the task names. Find it through the service map.
