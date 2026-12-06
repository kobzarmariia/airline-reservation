---
name: onboard
description: Set up a multi-service repo for Claude Code. Interviews the team and writes one CLAUDE.md per service, the repo's service map, and project settings.
disable-model-invocation: true
argument-hint: "[service-path]"
---

# Onboard

Set up the repo by interviewing the team. Propose each answer from evidence in the code; write down only what the team confirms. Safe to re-run.

If `$ARGUMENTS` names a service path, run steps 3 to 5 for that service only.

**Paths.** The plugin root is the folder holding `.claude-plugin/`; templates are in its `templates/`, the map format in `schemas/services.schema.json`. The service map is `.claude/ai-sdls/services.json` under the repo root.

Ask at most four questions at a time, each with your proposed answer.

## 1. Project settings

Merge `templates/settings.json` into the repo's `.claude/settings.json`, keeping existing keys. Ask which other paths hold secrets and add a `Read(...)` deny rule for each.

## 2. Find the services

Each top-most folder with a build manifest (`package.json`, `pom.xml`, `go.mod`, `pyproject.toml`, `Cargo.toml` and the like) is a candidate, skipping dependency and build folders. Start from the service map if it exists. Propose a table of name, path and stack, and get it confirmed.

## 3. Interview each service

Read the manifest, configs, layout, a few source files and a test, then propose answers, citing files, for each section of `templates/service-CLAUDE.md`: purpose, stack, architecture, conventions, testing, gotchas.

## 4. Map the contracts

Find what each service consumes from the others (HTTP clients, mirrored types, events, shared tables). Propose each dependency with the file that shows it, and confirm.

## 5. Write the files

- `<path>/CLAUDE.md` from the template, under 200 lines. Record what the code can't tell Claude. If it exists, show the diff first.
- The service map, valid against the schema. Keep entries for services outside this run. Show it before saving.

## 6. Report

List the files written and any question left as "unsure".
