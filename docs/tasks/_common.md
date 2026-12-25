# Rules for every task in this build

You are one of several developers building the "System Design Blueprint" course app in parallel. The lead integrates, commits and pushes. Read your task file, then the documents it names.

## Sandbox facts (important)

- Run `source /projects/sandbox/.work/env.sh` at the start of **every** shell command. It points npm, Maven (`-Dmaven.repo.local`), Playwright, `TMPDIR` and caches at persistent folders.
- Only `/projects/sandbox` persists. `/tmp` and `/var/tmp` are private to each shell call and emptied afterwards; `$HOME` (`/root`) is read-only except `/root/.cache`. Put scratch files under `/projects/sandbox/.work/<your-task>/` (outside the repository).
- **Every background process is killed when a shell call ends** (each call runs in its own PID namespace). Services such as PostgreSQL, Valkey, Kafka and HAProxy must be started, used and stopped inside one call: use `tools/sandbox/with-services.sh postgres,valkey -- <command>` (docs/ENV.md) once it exists.
- The network namespace is shared by all developers working at the same time, so never bind fixed ports in tests or tools: pick free ports (the service wrapper does this and exports the variables).
- Docker and Podman do not work here. Internet access works (Maven Central, npm, GitHub, official docs).
- JDK 25 is on the PATH (see env.sh for `JAVA_HOME`); Node.js 24 and npm are available; `npm install` was run in the repository (js-yaml, marked, playwright, axe-core). Playwright Chromium is installed (`PLAYWRIGHT_BROWSERS_PATH` in env.sh). Python 3.11 is available.
- Shell calls time out (use `timeout` arguments generously for long builds, up to 30 minutes).

## Repository rules

- Repository: `/projects/sandbox/Action-Plan`, branch `system-design-course`. **Do not commit, switch branches, push, or run destructive git commands.** Do not delete or rewrite files you do not own.
- Only create or edit the files your task lists (plus new files inside your own folders). If you need a change in someone else's file, say so in your final message instead of making it.
- No placeholders (TODO, TBD, lorem ipsum, "coming soon"). Finish what you start, or leave it out and report it.
- Write original text and code. British/Indian English in learner-facing text (docs/AUTHORING.md §1). Code comments can be short and plain.

## Contracts

`docs/BRIEF.md` (the course brief), `docs/ARCHITECTURE.md` (app and data contract), `docs/AUTHORING.md` (content schema), `docs/DIAGRAMS.md` (diagram specs), `docs/MODELS.md` (estimator and simulator models), `docs/SCENARIO.md` (running story), `docs/ENV.md` (local services, written by the environment task).

## Your final message

Keep it factual and short: the files you created or changed, how you tested them (commands and results), anything you could not do and why, and any change you need in files you do not own.
