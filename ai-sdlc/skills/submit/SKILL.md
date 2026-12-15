---
name: submit
description: Test, commit and push an implemented task, then open its pull request. Run when the changes from implement are reviewed.
disable-model-invocation: true
argument-hint: "[TICKET-KEY]"
---

# Submit

**Paths.** The plugin root is the folder holding `.claude-plugin/`; its commit, test and pull request rules are in `rules/global.md`. The service map is `.claude/ai-sdlc/services.json` under the repo root. Specs are `<service-path>/docs/specs/<feature-slug>.md`. Ticket drafts are `tickets/drafts/<feature-slug>.md`.

## Input

The ticket key in `$ARGUMENTS`, or the one in the current branch name, `feat/<TICKET-KEY>-<slug>`. If there is no key, or the two differ, stop and ask.

## Checks before committing anything

1. `gh auth status` succeeds. If not, stop and name what's missing.
2. The current branch is the task's branch, not the default branch. If not, stop and report it.
3. The branch has uncommitted changes or commits ahead of the default branch. If it has neither, stop and say so.
4. If the branch already has an open pull request, say so and update that one in step 5.

## Steps

1. **Find the task:** look the key up in the ticket drafts to get its service, spec, criteria and dependencies. If no draft has it and the key doesn't start with `LOCAL-` (a task that isn't in Jira), read the task from Jira. If neither has it, stop and ask.
2. **Check the scope:** compare every changed file, committed or not, including untracked ones, with the spec's "Files expected to change". If a file isn't listed, stop and ask whether to include it.
3. **Run the checks:** the tests of every service changed, plus its lint and build scripts if it has them. If anything fails, stop and show the failing output. Don't fix it here.
4. **Commit and push:** stage the files from step 2 by name, commit with the ticket key in the message footer as `Refs: <TICKET-KEY>`, and push the branch to `origin`.
5. **Open the pull request** with `gh pr create` against the default branch:
   - **Title:** `feat(<service>): <what changes> (<TICKET-KEY>)`, using the type that fits the change.
   - **Body:** what the pull request rules in `rules/global.md` ask for, plus a link to the spec, a link to the Jira task unless the key starts with `LOCAL-`, and each acceptance criterion by number with the test that covers it. Mark a criterion without a test as "not tested".
   - **Draft:** pass `--draft` if a task this one depends on isn't merged yet, and name that task in the body.
6. **Report** the pull request link, the check results and any criterion not tested. Stop.

## Rules

- Running this skill is the permission to commit, push and open the pull request for this task only. Merging and force-pushing are left to the owner.
- If the push is rejected or the pull request can't be created, stop and report the error and what was already done.
- No secrets or personal data in commits or the pull request. If the diff contains any, stop before committing.
