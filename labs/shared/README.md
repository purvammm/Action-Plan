# Shared lab code

Code that more than one lab uses lives here, so that every lab talks to the same fictional Pravah Electric
systems and the same data.

| Folder | What it is | Used by |
|---|---|---|
| [`pravah_api/`](pravah_api/) | The fake Pravah service API: a FastAPI app (`uv run pravah-api` on `127.0.0.1:8088`) and an in-process client with the same ten operations over one SQLite store, seeded from [`../data/pravah/api/`](../data/pravah/api/). Includes authorisation with a documented insecure mode, a fixed clock, fault injection, an audit log and the checker for agent scenarios and attacks. | M7, M8, M9, M11, M14, P3, P4 |

## How a lab depends on it

Each lab is its own `uv` project. Add the shared package as an editable path dependency, so that a change here
reaches every lab and the package finds the seed data in the repository:

```toml
[project]
dependencies = ["pravah-api"]

[tool.uv.sources]
pravah-api = { path = "../shared/pravah_api", editable = true }
```

Then `from pravah_api import PravahClient, HttpPravahClient, Store, demo_token`. To run the HTTP service from a
lab folder: `uv run pravah-api` (the command is installed with the package). Labs that run in a notebook or a
plain script without `uv` can set `PYTHONPATH=labs/shared/pravah_api/src`; FastAPI is only needed for the HTTP
app.

## Rules for changes

- The API's behaviour is part of the course content: scenario expectations in
  `labs/data/pravah/agent-scenarios/` and attacks in `labs/data/pravah/attacks/` depend on it. After a change run
  `uv run pytest` here and `python labs/data/pravah/tools/check_d2b.py`, which replays every scenario's reference
  run against the in-process API.
- Seed data is edited in `labs/data/pravah/api/source/world.yaml` and rebuilt with
  `python labs/data/pravah/tools/build_d2b.py`, never in the generated JSON.
