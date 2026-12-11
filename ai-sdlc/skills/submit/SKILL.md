---
name: submit
description: Check, commit, push and open the pull request for one implemented Jira task, then move it to In Review. Run on its `feat/<TICKET-KEY>-*` branch when `implement` is done.
disable-model-invocation: true
argument-hint: <TICKET-KEY>
---

# Submit

**Paths.** The plugin root is the folder holding `.claude-plugin/`; the PR template is its `templates/pr-template.md`. The service map is `.claude/ai-sdlc/services.json` under the repo root.

## Input

The ticket key in `$ARGUMENTS`. Before anything else, stop with the reason if one of these fails:

1. The key is given.
2. The current branch is `feat/<TICKET-KEY>-<slug>`.
3. The Atlassian connector is connected, and the task exists.
4. `gh` is installed and authenticated.

## Steps

1. **Read the context:** the task's service (its `[<service>]` title prefix, in the service map), spec and acceptance criteria; the spec's list of files; the lint, type-check and test commands in the service's `CLAUDE.md`.
2. **Run the checks** from the service's folder. Fix failures and rerun. After three failed rounds, stop and report the errors. A failure `CLAUDE.md` names as known isn't fixed; mention it in the PR.
3. **Commit in small commits**, one per logical change, as `<TICKET-KEY>: <type>(<service>): <summary>`. Stage only files from the spec's list; leave other changes uncommitted and name them in the report.
4. **Push** the branch with upstream tracking.
5. **Open the pull request** against the default branch: title `<TICKET-KEY>: <task summary>`, body from `templates/pr-template.md`. Link the Jira task, the spec, and the PRs of sibling tasks under the same parent (by their `feat/<SIBLING-KEY>-*` branches). If the branch already has an open PR, update it instead.
6. **Move the Jira task to In Review** and add a comment with the PR link. If the workflow has no In Review transition, stop and list the transitions it offers.
7. **Report:** the PR link, the task's status after the move, and anything you couldn't verify.

## Rules

- Never edit files outside the spec's list. If a fix needs one, stop and report it.
- Never change the spec or the task's acceptance criteria.
- Never merge the PR, and never push to the default branch.
- No secrets or tokens in commits, the PR body or Jira comments.
