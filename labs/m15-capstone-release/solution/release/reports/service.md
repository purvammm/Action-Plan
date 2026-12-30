# Service tests (lab 13): PASS

Release Pravah Mitra 1.0.0, manifest `18d6dcb4806e` (frozen 2026-12-30T07:37:58Z, commit `301db472bb23`, tree dirty); ran 2026-12-30T07:38:29Z for 9 s on Linux, Intel(R) Xeon(R) Platinum 8488C, 8 logical CPUs, Python 3.13.13.

Environment: labs/m13-ship-it, locked environment labs/m15-capstone-release/.venvs/m13-ship-it from labs/m13-ship-it/uv.lock.

lab 13's offline tests: 44 passed in 8.75s.

| Bar | Measured | Required | Met | Decides the release |
|---|---|---|---|---|
| the service's offline tests pass (a scripted model, no network) | 44 passed in 8.75s | all pass | yes | yes |

Lab 13's offline tests (`SHIP_PKG=solution pytest`), a scripted model and no network.

```text
............................................                                                                                                             [100%]
44 passed in 8.75s
```

## Commands

```console
$ (cd labs/m13-ship-it && SHIP_PKG=solution uv run --project labs/m13-ship-it --locked python -m pytest -q -p no:cacheprovider)
```

The full output is in `service.log` next to this file.
