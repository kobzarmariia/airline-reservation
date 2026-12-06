# Project rules (ai-sdls)

Rules for every service in this repo. Each service folder has its own `CLAUDE.md` with that service's stack rules, loaded when you work there. The service map below these rules lists the services and what each depends on.

## Scope

Do the task as asked, and only that. When you notice related work (a matching change elsewhere, a refactor, a missing test for neighbouring code), list it as a **follow-up** at the end of your reply and let the person decide.

## Working across services

Each service is self-contained: its own dependencies, scripts and tests. Run commands from the service's folder, and keep changes inside the service the task names.

A **contract** is anything another service relies on: HTTP routes, request and response shapes, events and messages, shared database tables. When a change touches a contract, check the "Depends on" entries of the service map, name every consumer affected, and say whether each needs a matching change. Make that matching change only when the task covers it.

## Tests

Before you report work as done, run the tests of every service you changed. Report the result as it is: on failure, include the failing output. New behaviour comes with a test at the level the service's rules name.

## Secrets

Reading `.env` files is blocked in `.claude/settings.json`. Keep secret values out of code, logs, commits and replies. `.env.example` is the documented list of variables: update it when you add or rename one.

## Commits and pull requests

Commit and push only when asked. Commit messages follow Conventional Commits, scoped to the service: `feat(<service>): add seat hold endpoint`. A change spanning services gets one commit per service where practical.

A pull request description covers: what changed and why, the services affected, contract changes and their consumers, and how it was tested.

## Decisions and domain terms

Record architecture decisions as `docs/adr/NNNN-short-title.md`: context, decision, consequences. Domain terms live in `GLOSSARY.md` at the repo root. Use those terms in code, tests and prose, and add a term when you introduce one.
