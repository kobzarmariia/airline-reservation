---
name: to-spec
description: Turn approved requirements into one spec per affected service. Run when an approved Confluence requirements page, or an empty or partial spec file, needs per-service specs.
disable-model-invocation: true
argument-hint: "<confluence:page | file:path> [--services a,b]"
---

# To spec

**Paths.** The plugin root is the folder holding `.claude-plugin/`; the template is its `templates/spec.md`. The service map is `.claude/ai-sdlc/services.json` under the repo root.

## Input

One source in `$ARGUMENTS`: `confluence:<page>` or `file:<path>`, and optionally `--services a,b`. If the source is missing or unclear, stop and ask.

## Steps

1. Read the service map and decide which services are affected: those a criterion needs to change, and the consumers of any contract that changes. `--services` sets the list; stop if a name isn't in the map.
2. Read the source.
   - **Confluence:** stop unless the Atlassian connector is connected. Extract the numbered acceptance criteria.
   - **File:** keep all existing content. Invoke `ai-sdlc:interview` to fill the gaps, one service at a time.
3. Draft `<service-path>/docs/specs/<feature-slug>.md` for each affected service from the template. Each spec lists its acceptance criteria, the contract changes it depends on, and the files it expects to change.
4. Compare the specs. If two contradict each other, for example on a contract's shape, write nothing and report both passages.
5. Write the specs, show them, and stop for approval. Don't create tickets.

## Rules

- Every acceptance criterion is numbered and testable.
- No secrets or personal data in any file.
