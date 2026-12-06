---
name: publish-tickets
description: Publish a reviewed ticket draft to Jira as a user story with its tasks. Run when a to-tickets draft is approved.
disable-model-invocation: true
argument-hint: "<draft-path> <jira-project-key>"
---

# Publish tickets

## Inputs

Required, no defaults. If either is missing, stop and ask.

- The draft path, for example `tickets/drafts/<feature-slug>.md`.
- The Jira project key.

## Checks before creating anything

1. The Atlassian connector is connected. If not, stop and name the missing connection.
2. The project exists and has a Story type, and a Sub-task or Task type. If not, stop and report what's missing.
3. The draft has no issue keys recorded yet. If it has, ask whether to stop or update those issues. Never create duplicates.

## Steps

1. Create the Story with its description and the requirements page link.
2. Create each task as a Sub-task of the Story. If the project has no Sub-task type, create a Task and link it to the Story.
3. Add "blocks" links between tasks for the dependencies in the draft.
4. Write each issue key next to its entry in the draft.
5. Report the Story link and every task key with its title. Stop.

## Rules

- Create issues only from the draft. Don't add, merge or reword tickets.
- If any create call fails, stop, report what was created and what wasn't. Don't retry blindly.
- Never put credentials or tokens into Jira, the draft or any file.
