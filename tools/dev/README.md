# Restoring the build sandbox

The course is built and verified in a disposable sandbox. Everything heavy lives under
`/root/.cache`, which can be wiped between sessions. One idempotent script puts it back:

```console
$ tools/dev/setup-sandbox.sh            # all steps; skips whatever is already in place
$ tools/dev/setup-sandbox.sh --list     # list the steps
$ tools/dev/setup-sandbox.sh ollama pg  # only some steps
$ tools/dev/setup-sandbox.sh --upgrade venv   # re-resolve packages instead of using the pins
```

| Step | Installs (under `/root/.cache`) |
|---|---|
| `env` | `tools/env.sh` (PATH, `UV_*`, `HF_HOME`, `OLLAMA_MODELS`, `NODE_PATH`, `PLAYWRIGHT_BROWSERS_PATH`, Maven repo) |
| `venv` | `venvs/course` (Python 3.13.13 from pyenv) with the pinned packages in `requirements-course.txt`; resolved versions in `sandbox-versions.txt` |
| `ollama` | Ollama 0.40.25 and the models `qwen3.5:4b`, `qwen3.5:0.8b`, `embeddinggemma:300m` |
| `pg` | PostgreSQL 17.12 (unpacked RPMs) and pgvector 1.0.0 built from its tag |
| `qdrant` | Qdrant 1.21.0 |
| `pwsh` | PowerShell 7.7.1 (to test `verify.ps1`) |
| `node` | Playwright, axe-core and js-yaml in `node-tools/`, Chromium in `ms-playwright/` |
| `hf` | `Qwen/Qwen3.5-0.8B`, `BAAI/bge-reranker-v2-m3`, `protectai/deberta-v3-base-prompt-injection-v2` |
| `check` | Starts all three services together through the wrappers and runs a smoke test |
| `setup.d` | Runs `tools/dev/setup.d/*.sh` in name order (extra steps added by lab builders) |

Wrappers in `/root/.cache/tools/bin` start a service for the length of one command, because
background processes and `/tmp` do not survive between tool calls:

```console
$ with-ollama python script.py            # Ollama on 127.0.0.1:11434
$ with-pg psql -c 'select 1'              # fresh PostgreSQL + pgvector on 127.0.0.1:5432
$ with-qdrant python search.py            # fresh Qdrant on 127.0.0.1:6333
$ with-ollama with-pg with-qdrant pytest  # they nest
```

A full restore from nothing downloads about 10 GB and takes 20 to 40 minutes, most of it the
Ollama and Hugging Face models; a re-run on a complete sandbox finishes in under a minute.
Disk used after a full restore: about 14 GB.

The root file system is read-only, so the script never uses `dnf install`: it downloads RPMs
with dnf's metadata, checks their signatures and unpacks them under `/root/.cache`.
