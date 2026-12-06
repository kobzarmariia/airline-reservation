# ai-sdls

A Claude Code plugin with shared rules and skills for repos with several services.

## Install

From the repo root:

```bash
claude plugin marketplace add ./ai-sdls --scope project
claude plugin install ai-sdls@ai-sdls --scope project
```

Commit `.claude/settings.json` so teammates get the plugin too. Then run `/ai-sdls:onboard` to write each service's `CLAUDE.md` and the service map, `.claude/ai-sdls/services.json`.

Every session starts with `rules/global.md` and the service map in context, through the SessionStart hook.

## Daily flow

- `/ai-sdls:to-requirements <idea>`: turns an idea into a requirements draft.
- `/ai-sdls:publish-requirements <draft> <space> <parent>`: publishes an approved draft to Confluence for the product owner's approval.

## Updating

Edit the plugin here, bump `version` in `.claude-plugin/plugin.json`, and run `claude plugin update ai-sdls@ai-sdls`.
