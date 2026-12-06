---
name: publish-requirements
description: Publish an approved requirements draft to Confluence and wait for the product owner's approval. Run to publish an approved requirements draft to Confluence.
disable-model-invocation: true
argument-hint: "<draft-path> <space-key> <parent-page-url-or-id>"
---

# Publish requirements

## Inputs

Required, no defaults. If either is missing, stop and ask for it.

- The draft path, for example `requirements/drafts/<feature-slug>.md`.
- The Confluence space key and the parent page, as a page URL or ID.

## Checks before writing anything

1. The Atlassian connector is connected in this session. If not, stop and name the missing connection.
2. The parent page exists and the account can create pages under it. If not, stop and report the error. Never create the parent.
3. No page with the same title exists under the parent. If one does, ask whether to update it or stop. Never create a duplicate silently.

## Steps

1. Convert the draft into the page body, keeping every section and its order.
2. Create the page under the parent, or update the existing one.
3. Set the status to `Pending approval`. Confirm how the connector lets you set it. If it can't, use a label and say which one.
4. Mention the product owner on the page, with the link and the open questions.
5. Report the page link and the status. Stop.

## Approval check, for later runs

- Read the page status before any downstream step.
- `to-spec` may run only when the status is `Approved`.
- If the page changed after approval, the status must already show `Pending approval`. If it doesn't, stop and report the mismatch.

## Rules

- Never set the status to `Approved`. Only the product owner does that.
- Never put credentials or tokens into the page, the draft or any file.
- If a required Confluence field or permission is missing, stop and report it. Don't work around it.
