#!/bin/sh
# SessionStart hook: prints the ai-sdlc global rules and this repo's service map.
# Claude Code adds this script's stdout to the session context.
# Always exits 0: a missing or broken map must never block a session.

plugin_root="${CLAUDE_PLUGIN_ROOT:-$(cd "$(dirname "$0")/.." && pwd)}"
project_dir="${CLAUDE_PROJECT_DIR:-$(pwd)}"
map="$project_dir/.claude/ai-sdlc/services.json"

cat "$plugin_root/rules/global.md" 2>/dev/null
printf '\n## Service map\n\n'

if [ ! -f "$map" ]; then
  printf '_Not onboarded yet: run `/ai-sdlc:onboard`._\n'
  exit 0
fi

render='
  def deps: if (.dependsOn // []) == [] then "none"
    else [ .dependsOn[] | "\(.service): \(.via)"
      + (if .contract then " (\(.contract))" else "" end)
      + (if .evidence then ", see `\(.evidence)`" else "" end) ] | join("; ") end;
  "| Service | Path | Stack | Depends on |",
  "| --- | --- | --- | --- |",
  (.services[] | "| \(.name) | `\(.path)/` | \(.stack) | \(deps) |")
'

if command -v jq >/dev/null 2>&1 && jq -r "$render" "$map" 2>/dev/null; then
  :
else
  printf 'From `.claude/ai-sdlc/services.json`:\n\n```json\n'
  cat "$map"
  printf '\n```\n'
fi
exit 0
