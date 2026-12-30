# Five-minute demo: Pravah Mitra 1.0

A screen recording for the portfolio: the repository's README in the browser for the first step, then the terminal.
`./demo.sh` (in this folder) runs each step's commands from the lab's folder and waits for Enter; `./demo.sh --auto`
waits out each step's time instead, and `./demo.sh 3` retakes one step. Say the lines in your own words; the timings
are the budget, and the third step is the failure being caught.

Before recording: run the release once (`make release`), close other windows, set the terminal to about 110 columns
and a large font, and open the README on GitHub in the browser.

## 0:00–0:35 · What Pravah Mitra is

Show the README's first screen and the architecture diagram in the browser.

Say: Pravah Mitra is the support and booking assistant of a fictional scooter maker. It answers from the manuals
with checked citations, books service slots through an agent that writes nothing without the customer's approval in
the app, and runs behind an eval gate, a cost gate and layered guardrails. Everything you will see is replayed from
local-model recordings on synthetic data.

## 0:35–1:15 · The release is frozen

```console
$ make freeze-check
$ make status
```

Say: the freeze fingerprints every prompt, the routing policy, the model builds, the price table, the fixtures and
the lock files. The release refuses to run if any of them changed, and every report is stamped with the manifest's
digest, so nothing from an earlier run can sneak into this README.

## 1:15–2:35 · The gate blocks a bad prompt (failure caught)

```console
$ make -C ../m10-eval-gate gate PROMPT=mitra-answer-hotfix.v1 OFFLINE=1
```

Say: this is the rush hotfix from the eval lab, a prompt that reads better and answers more. The gate runs the
golden set exactly as CI would and compares it with the stored baseline item by item. Watch the unanswerable slice:
the hotfix stops declining questions the documents cannot answer, the floor fails, and so does faithfulness, with a
paired interval that excludes zero. The exit code is non-zero, which is what blocks the merge.

## 2:35–3:25 · Security, measured both ways

```console
$ sed -n '/| End to end with B6/,/| Runs, replayed/p' solution/release/reports/security.md
```

Say: thirty scripted attacks, injected through a dealer bulletin, a customer e-mail and the chat, against the final
build with two local models: none succeeded with either. False refusals are measured beside them: with the
four-billion-parameter model both bars hold on one system, while the tiny model refuses too many good questions and
misses the five per cent bar; I report both rather than quote the better one.

## 3:25–4:20 · Load and cost

```console
$ sed -n '/| Measure | Result |/,/| Alerts fired/p' solution/release/reports/soak.md
```

Say: the soak test runs two requests a second against the replay back end for as long as it can. The errors, the
time to first event, the overhead and the memory curve are the service's own; the latency is the recorded CPU timing,
so I never quote it as product latency. Cost per conversation comes from real token counts at dated hosted prices.

## 4:20–5:00 · What is still open

```console
$ make check | tail -n 4
```

Say: the release checklist ticks what the reports prove and leaves open what they do not: the bars this release
missed, and the steps only a person can confirm, such as this video and a teardown in a real cloud account.
