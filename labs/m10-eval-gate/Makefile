# Lab 10 shortcuts (Linux, macOS, WSL 2; on Windows without WSL use verify.ps1). PKG=starter runs your version
# instead of the reference: make gate PKG=starter. SET is smoke (the pull-request set, the default) or full;
# PROMPT overrides release.toml's answer prompt for one run; OFFLINE=1 never calls a model.
PKG ?= solution
SET ?= smoke
PROMPT ?=
OFFLINE ?=
RUN = uv run --quiet
ARGS = --set $(SET) $(if $(PROMPT),--prompt $(PROMPT),) $(if $(OFFLINE),--offline,)

.PHONY: gate baseline label calibrate plan test verify record clean

gate:       # what CI runs: the suite (replayed, or Ollama for unrecorded calls), then the rules as tests
	cd $(PKG) && $(RUN) python -m evalgate.run $(ARGS)
	GATE_PKG=$(PKG) COLUMNS=160 $(RUN) python -m pytest gate -q --tb=no -rf --junitxml=out/eval-report.xml

baseline:   # the gate owner only: store the release's results as the baseline (after a release, never to pass a PR)
	cd $(PKG) && $(RUN) python -m evalgate.run $(ARGS) --write-baseline

label:      # step 1: label the 40 calibration answers yourself (labels/mine.jsonl; resumable)
	cd $(PKG) && $(RUN) python -m evalgate.label

calibrate:  # the judge and the checks against your labels and the shipped ones: agreement, kappa, per-class rates
	cd $(PKG) && $(RUN) python -m evalgate.calibrate

plan:       # what a run would need: unrecorded model calls, and whether the baseline covers the set
	cd $(PKG) && $(RUN) python -m evalgate.plan --set $(SET) $(if $(PROMPT),--prompt $(PROMPT),)

test:       # the offline tests of one package (no model calls)
	GATE_PKG=$(PKG) $(RUN) python -m pytest -q

verify:     # tests, then the gate on the current prompt (must pass) and on the hotfix (must fail); PASS or FAIL
	./verify.sh $(if $(filter starter,$(PKG)),--starter,)

record:     # maintainers: record unrecorded calls into fixtures/ in 25-minute sessions (needs Ollama)
	cd $(PKG) && $(RUN) python -m evalgate.record --set $(SET) $(if $(PROMPT),--prompt $(PROMPT),) --max-minutes 25

clean:      # outputs, the calls recorded on your machine and the token budget
	rm -rf out .cache
