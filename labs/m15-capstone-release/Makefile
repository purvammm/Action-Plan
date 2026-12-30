# Lab 15a shortcuts (Linux, macOS, WSL 2; on Windows without WSL use the python -m commands in README.md).
# PKG is the capstone folder: solution (the reference release, the default) or starter (yours).
#   make freeze                 write $(PKG)/release/manifest.json (POLICY=lab13 forces lab 13's default policy)
#   make release                every suite against the frozen inputs, a 30-minute soak test, the README, the checklist
#   make release MINUTES=5      a shorter soak test (it is reported against the 30-minute target)
#   make release WITH_JAVA=1    also lab 14's tests (Ollama and PostgreSQL running; freeze with WITH_JAVA=1 first)
#   make readme | check | status | fields | demo | test | verify | clean
PKG ?= solution
MINUTES ?= 30
POLICY ?= auto
WITH_JAVA ?=
RUN = uv run --quiet python -m capstone_release
JAVA = $(if $(WITH_JAVA),--with-java,)

.PHONY: freeze freeze-check release readme check status fields demo demo-list test verify clean

freeze:        # the manifest: commit, prompts, routing policy, model digests, price date, every input's SHA-256
	$(RUN).freeze --pkg $(PKG) --policy $(POLICY) $(JAVA)

freeze-check:  # are the inputs still the frozen ones? (exit 3 if not)
	$(RUN).freeze --pkg $(PKG) --check

release:       # refuses changed inputs; then gate, security, cost, service, deploy, routing, soak (and java)
	$(RUN).release --pkg $(PKG) --minutes $(MINUTES) $(JAVA)

readme:        # README.md from README.template.md and the reports
	$(RUN).readme --pkg $(PKG)

check:         # the P4 release checklist: PASS only when every item is ticked
	$(RUN).checklist --pkg $(PKG)

status:        # one line per suite report
	$(RUN).status --pkg $(PKG)

fields:        # every number the README template may use
	$(RUN).fields --pkg $(PKG)

demo:          # docs/DEMO.md's steps in the terminal, for the screen recording
	$(PKG)/demo.sh

demo-list:
	$(PKG)/demo.sh --list

test:          # the tooling's offline tests
	uv run --quiet python -m pytest -q

verify:        # the whole lab on a copy of $(PKG), with a short soak test; PASS or FAIL
	./verify.sh $(if $(filter starter,$(PKG)),--starter,)

clean:         # outputs and the per-lab environments (the committed reference release stays)
	rm -rf out .venvs solution/release/work starter/release/work
