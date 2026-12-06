# ai-sdlc

A Claude Code plugin with shared rules and skills for repos with several services.

## Install

From the repo root:

```bash
claude plugin marketplace add ./ai-sdlc --scope project
claude plugin install ai-sdlc@ai-sdlc --scope project
```

Commit `.claude/settings.json` so teammates get the plugin too. Then run `/ai-sdlc:onboard` to write each service's `CLAUDE.md` and the service map, `.claude/ai-sdlc/services.json`.

Every session starts with `rules/global.md` and the service map in context, through the SessionStart hook.

## Daily flow

- `/ai-sdlc:to-requirements <idea>`: turns an idea into a requirements draft.
- `/ai-sdlc:publish-requirements <draft> <space> <parent>`: publishes an approved draft to Confluence for the product owner's approval.

## Updating

Edit the plugin here, bump `version` in `.claude-plugin/plugin.json`, and run `claude plugin update ai-sdlc@ai-sdlc`.
