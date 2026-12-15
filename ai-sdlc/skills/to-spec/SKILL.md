---
name: to-spec
description: Turn approved requirements into one spec per affected service. Run when an approved Confluence requirements page, a local requirements draft, or a partial spec needs per-service specs.
disable-model-invocation: true
argument-hint: "<feature-slug | confluence:page> [--services a,b]"
---

# To spec

**Paths.** The plugin root is the folder holding `.claude-plugin/`; the template is its `templates/spec.md`. The service map is `.claude/ai-sdlc/services.json` under the repo root. Requirements drafts are `requirements/drafts/<feature-slug>.md`.

## Input

One source in `$ARGUMENTS`: `<feature-slug>` or `confluence:<page>`, and optionally `--services a,b`. If the source is missing or unclear, stop and ask.

## Steps

1. Read the source.
   - **Confluence:** stop unless the Atlassian connector is connected. Read the page's status, or the label `publish-requirements` used in its place. Stop and report it unless it is `Approved`. Extract the numbered acceptance criteria.
   - **Slug:** read the feature's requirements draft and extract the numbered acceptance criteria. If there is no draft, use the feature's existing specs as the source and keep all their content. If there are none either, stop and say so.
2. Read the service map and decide which services are affected: those a criterion needs to change, and the consumers of any contract that changes. `--services` sets the list; stop if a name isn't in the map.
3. For each affected service, read its `CLAUDE.md`, the code and contracts the criteria touch, and its existing `docs/specs/<feature-slug>.md`, if any. Look facts up here; don't ask the owner for them.
4. Invoke `ai-sdlc:interview` to settle what is still open, one service at a time.
   - **Confluence:** ask only about technical decisions, such as a contract's shape. If an answer would change a requirement, stop and report it: the page must be changed and approved again first.
   - **Slug:** ask about any gap.
5. Draft `<service-path>/docs/specs/<feature-slug>.md` for each affected service from the template. If the spec exists, update it: keep its criteria numbers, add new criteria at the end of the numbering, and list any criterion you change or remove when you show the specs.
6. Check the drafts together and fix what fails:
   - Every source criterion is cited by at least one spec criterion, and every citation points to a real source criterion. With `--services`, report uncited criteria instead of fixing them: they may belong to a service left out. For a source without numbered criteria, skip this check.
   - Every path marked changed under "Files expected to change" exists in the service.
   - No placeholders remain.
7. Compare the specs. If two contradict each other, for example on a contract's shape, write nothing and report both passages.
8. Write the specs, show them, and stop for approval. Don't create tickets.

## Rules

- Every acceptance criterion is numbered and testable.
- No secrets or personal data in any file.
