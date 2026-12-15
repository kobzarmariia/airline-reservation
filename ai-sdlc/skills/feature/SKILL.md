---
name: feature
description: Take one feature from idea to pull request. Plans with the owner, then runs one agent per service and a separate review agent. Run for a whole feature instead of the single-step skills.
disable-model-invocation: true
argument-hint: "<one-line idea | feature-slug>"
---

# Feature

**Paths.** The plugin root is the folder holding `.claude-plugin/`. Each step below follows another skill: read its `skills/<name>/SKILL.md` under the plugin root and follow it, except where this file says otherwise. The service map is `.claude/ai-sdlc/services.json` under the repo root.

**Who does what.** The main session talks to the owner and does all the git work. Agents write code, run tests and review.

**Approved means committed.** Commit the planning files as soon as the owner approves them, with a `docs:` message that names the slug and no ticket keys. On a later run, a committed file is approved and an uncommitted one still needs approval.

## Input

An idea or a feature slug in `$ARGUMENTS`. If it's missing, stop and ask. A slug that has a file in `requirements/drafts/` resumes that feature at the first step that isn't finished.

## Checks before starting

1. The service map exists. If not, stop and say to run `/ai-sdlc:onboard` first.
2. `gh auth status` succeeds. If not, stop and name what's missing.
3. The working tree has no changes outside this feature's planning files and the files its specs list. If it has, stop and list them.

## Steps

1. **Requirements:** follow `to-requirements`. Switch to the branch `feat/<feature-slug>` once the slug is known, creating it from the up-to-date default branch if it doesn't exist. Show the draft, wait for the owner's approval, then commit it.
2. **Specs and tickets:** follow `to-spec` with the slug, then `to-tickets`, without stopping in between. Give each task without a key the next `LOCAL-<n>` not used in any file in `tickets/drafts/`, at the end of its title: `(LOCAL-1)`. Show the specs and the ticket draft together, wait for the owner's approval, then commit them.
3. **Implement:** start one agent per task, all in the same message, each with the brief below. Leave out a task whose key is already in a commit message on this branch or the default branch, matched as a whole word. Done means every agent has reported. If one reports a question, ask the owner and send the answer to that same agent.
4. **Review:** start a new agent with the review brief below. Check each finding against the code yourself and drop the ones that don't hold.
5. **Fix:** send each remaining finding to the agent that wrote the code, then repeat step 4. After two rounds, show the owner what is left and ask how to continue.
6. **Submit:** follow `submit` once for the whole feature:
   - The task's branch is `feat/<feature-slug>`, and the files in scope are those listed in all the specs plus the planning files.
   - Make one commit per task, each with its own `Refs: <KEY>`.
   - Open one pull request that covers every task, titled `feat: <feature title>`, or `feat(<service>): <feature title>` for a single service. Open it as a draft only if it depends on a task outside this feature that isn't merged.

## Agent brief

Agents start without this conversation, so put all of this in the prompt, with absolute paths:

- The task's key, its ticket draft, its spec and its service folder.
- Read `rules/global.md` and the service's `CLAUDE.md` first. Then follow `skills/implement/SKILL.md`, steps 1 and 4 to 7, reading the task from the ticket draft.
- Work only in the service folder. Another agent may be changing the other services at the same time, so rely on the contract in the spec, not on their code.
- Use git only to read. The main session handles branches and commits.
- You can't reach the owner. Where `implement` says to stop and ask, stop and return the question with what you've done so far.

## Review brief

Put this in the prompt, with absolute paths to the specs, `rules/global.md` and each service's `CLAUDE.md`:

- Review every change since the default branch, including uncommitted and untracked files. Report only; change nothing.
- Check that each acceptance criterion is met and its test would fail without the change.
- Check that both sides of each contract match the specs: paths, parameters, field names, types and errors.
- Look for bugs, broken rules and files the specs don't list.
- Return each finding with its file and line, the criterion or rule it breaks, and an example that shows the failure.

## Rules

- Running this skill is the permission to commit, push and open the pull request for this feature only. Merging and force-pushing are left to the owner.
- Only the owner approves requirements, specs and tickets. Wait for a clear yes.
- If approved requirements or specs turn out to be wrong, stop the affected work and get the changed file approved again.
