# Lab 3 · Service-request extractor. Run from this folder in Linux, macOS or WSL 2 (needs uv; Ollama for live runs).
#
#   make test                          offline tests of solution/ (make test PKG=starter for yours)
#   make test PKG=starter K=step1      only the tests whose names contain step1
#   make replay                        extractor.v3 over all 57 scored emails from recorded answers, no model
#   make eval                          live run with your local model: 57 emails, about 35 minutes on 8 CPU cores
#   make eval SPLIT=dev PROMPT=v2      any prompt version on any split (dev, test or all)
#   make replay PROMPT=v1 SPLIT=dev LIMIT=10   the recorded v1 run on the first ten dev emails
#   make eval PKG=starter SPLIT=test   your extractor on the 20 test emails
#   make record SPLIT=dev PROMPT=v4    a live run that also appends its answers to fixtures/responses.jsonl
#   make starter                       rebuild starter/ from solution/ (overwrites your starter)
#
# Add BAR=0.90 to eval or replay to fail when field accuracy is below the bar or anything invalid is passed on.

PKG      ?= solution
PROMPT   ?= v3
SPLIT    ?= all
MODEL    ?= qwen3.5:4b
FIXTURES ?= fixtures/responses.jsonl
BAR      ?=
LIMIT    ?=
K        ?=

EVAL = PYTHONPATH=$(PKG) uv run --quiet python -m extractor.evaluate --prompt $(PROMPT) --split $(SPLIT) \
       --model $(MODEL) $(if $(BAR),--min-accuracy $(BAR)) $(if $(LIMIT),--limit $(LIMIT))

.PHONY: test replay eval record starter clean

test:
	EXTRACTOR_PKG=$(PKG) uv run --quiet python -m pytest -q $(if $(K),-k $(K))

replay:
	$(EVAL) --replay $(FIXTURES) --quiet

eval:
	$(EVAL)

record:
	$(EVAL) --record $(FIXTURES)

starter:
	uv run --quiet python tools/make_starter.py

clean:
	rm -rf out
