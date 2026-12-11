---
name: implement
description: Implement one Jira task in its service repo, limited to the files its spec lists.
disable-model-invocation: true
argument-hint: <TICKET-KEY>
---

# Implement

**Paths.** The plugin root is the folder holding `.claude-plugin/`; its stack rules are `rules/global.md`. The service map is `.claude/ai-sdlc/services.json` under the repo root. Specs are `<service-path>/docs/specs/<feature-slug>.md`.

## Input

The ticket key in `$ARGUMENTS`. If it's missing, stop and ask. If the Atlassian connector isn't connected, stop and name the missing connection.

## Steps

1. **Read the context:** the task and its labels, the spec in `docs/specs/`, the service's `CLAUDE.md`, the stack rules from the plugin, and the contract files the task implements or consumes.
2. **Create the branch:** `feat/<TICKET-KEY>-<slug>`, from the default branch.
3. **Plan the change:** list the files the spec expects to change. If you need a file outside that list, stop and ask.
4. **Write the code:** only in the listed files. Don't change anything else.

## Rules

- Work only in the service the task names. Find it through the service map.
- No secrets or personal data in code, logs or commits.
- Don't commit or push unless asked.
