# Preflight and simulated deploy (lab 13): PASS

Release Pravah Mitra 1.0.0, manifest `9dbcab5f3201` (frozen 2026-12-30T12:51:46Z, commit `4c3e0d8b9feb`, tree dirty); ran 2026-12-30T12:52:29Z for 13 s on Linux, Intel(R) Xeon(R) Platinum 8488C, 8 logical CPUs, Python 3.13.13.

Environment: labs/m13-ship-it, locked environment labs/m15-capstone-release/.venvs/m13-ship-it from labs/m13-ship-it/uv.lock.

preflight 23 of 23; rushed deploy fails; simulated cloud: 9 created, 0 left.

| Bar | Measured | Required | Met | Decides the release |
|---|---|---|---|---|
| the pre-deploy guardrail checks pass (image, compose, cloud flags, teardown coverage, the build context) | 23 of 23 checks pass | all | yes | yes |
| a rushed deploy.sh (ten instances, public, a pasted key) fails the preflight | cloud: at most one instance (--max=1); cloud: IAM invoker check on; cloud: keys come from Secret Manager | fails | yes | yes |
| deploy.sh then teardown.sh against the simulated cloud CLI leave nothing | 9 resources created, 0 left; 9 checks | 0 left, every check passes | yes | yes |

Lab 13's preflight (`python -m pravah_ship.preflight --context`) and its deploy and teardown against the **simulated** cloud CLI (`python -m pravah_ship.cloudsim`, tools/sim-cloud: nothing reaches Google Cloud).

| Resource | After deploy.sh | After teardown.sh |
|---|---|---|
| budgets | 2 | 0 |
| repositories | 1 | 0 |
| secrets | 3 | 0 |
| service_accounts | 1 | 0 |
| run_services | 1 | 0 |
| images | 1 | 0 |

```text
PASS  image: multi-stage, runtime stage separate
PASS  image: every base image pinned to a version
PASS  image: runtime stage runs as a non-root user
PASS  image: no secrets in ENV or ARG
PASS  image: dependencies from the lock file (uv sync --locked)
PASS  image: the build context is an allow-list (first rule *)
PASS  image: .env and .venv never enter the build context
PASS  compose: every published port on 127.0.0.1
PASS  compose: no credentials written inline
PASS  compose: images pinned to a version
PASS  cloud: Mumbai (asia-south1)
PASS  cloud: scales to zero (--min=0)
PASS  cloud: at most one instance (--max=1)
PASS  cloud: no GPU
PASS  cloud: IAM invoker check on
PASS  cloud: keys come from Secret Manager
PASS  cloud: content capture off
PASS  cloud: USD 1 budget alert created before the deploy
PASS  cloud: USD 1 spend cap on Cloud Run before the deploy
PASS  cloud: image built for linux/amd64
PASS  cloud: a rollback without a rebuild
PASS  teardown: removes the service, images, secrets, account and budgets
PASS  image: the build context alone builds the service (211 files, 4.3 MB; 187 chunks, lab13-default-2026-12-29, answer prompt mitra-answer.v1)
23 of 23 checks pass
a rushed deploy.sh (ten instances, public, a pasted key) fails: cloud: at most one instance (--max=1); cloud: IAM invoker check on; cloud: keys come from Secret Manager

simulated cloud CLI (tools/sim-cloud): nothing here reaches Google Cloud
resource           after deploy.sh  after teardown.sh
budgets                          2                  0
repositories                     1                  0
secrets                          3                  0
service_accounts                 1                  0
run_services                     1                  0
images                           1                  0
PASS  deploy.sh ran to the end
PASS  a USD 1 budget alert at 50%, 90% and 100%
PASS  a USD 1 spend cap on Cloud Run
PASS  the image pushed to Artifact Registry
PASS  three secrets, readable by the service's own account only
PASS  Cloud Run: --min=0, --max=1, invoker check on, Mumbai
PASS  no secret value on any command line
PASS  teardown.sh ran to the end and found nothing left
PASS  everything deploy.sh created is gone
commands run: 37 (out/sim-cloud/state.json has the log)
```

## Commands

```console
$ (cd labs/m13-ship-it/solution && uv run --project labs/m13-ship-it --locked python -m pravah_ship.preflight --context)
$ (cd labs/m13-ship-it/solution && uv run --project labs/m13-ship-it --locked python -m pravah_ship.cloudsim)
```

The full output is in `deploy.log` next to this file.
