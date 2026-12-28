# Lab 6 shortcuts (Linux, macOS, WSL 2; on Windows without WSL use verify.ps1). Needs PostgreSQL with pgvector
# (docker compose up -d). PKG=starter runs your version instead of the reference: make eval PKG=starter
PKG ?= solution

.PHONY: eval retrieval test verify live rerank clean

eval:       # the before-and-after comparison report, out/report.md and out/report.json, replayed from fixtures/
	cd $(PKG) && uv run --quiet python -m mitra_v1.evaluate

retrieval:  # retrieval only: every configuration on dev, test and all, no answers or verdicts
	cd $(PKG) && uv run --quiet python -m mitra_v1.evaluate --retrieval-only

test:       # the offline tests of one package
	MITRA_PKG=$(PKG) uv run --quiet python -m pytest -q

verify:     # tests, then the evaluation; ends with PASS or FAIL
	./verify.sh $(if $(filter starter,$(PKG)),--starter,)

live:       # answers and verdicts again with LIVE_MODEL into out/ (local model by default); resumable, run again
	cd $(PKG) && uv run python -m mitra_v1.evaluate --live --max-minutes 25

rerank:     # score cross-encoder pairs that are not recorded (needs: uv sync --extra rerank)
	cd $(PKG) && uv run --extra rerank python -m mitra_v1.evaluate --retrieval-only --rerank-live

clean:      # outputs, your embedding cache and the token budget
	rm -rf out .cache
