# Pravah Mitra runbook

For the on-call engineer. Each procedure starts from the alert or report that opens it, lists the first checks in
order, then containment, confirmation and prevention. The alert rules are in lab 13's `alerts.yaml`; the dashboard is
`python -m pravah_ship.dashboard` (from the spans file or from Phoenix); every span carries the prompt version, the
policy version and the token counts, never the customer's words.

## Cost spike

Opened by `cost_per_conversation_ratio` (cost per conversation above 1.5 times the median of the last ten windows) or
`burn_rate` (spend per hour above its ceiling), or by the provider's budget alert.

1. Split the rise on the dashboard: conversations per window against cost per 1,000 conversations. More traffic at the
   same cost per conversation is a capacity and budget question; a higher cost per conversation is a regression.
2. Compare the spans before and after the last change: `gen_ai.prompt.version`, `pravah.policy.version`,
   `gen_ai.request.model` and the service version. Count the distinct prompt prefixes and the cached input tokens
   (`gen_ai.usage.cache_read.input_tokens`): in the festive-weekend incident a timestamp at the start of the system
   prompt gave every call a new prefix and no cache reads.
3. Compare output tokens per conversation (`gen_ai.usage.output_tokens`) and the share of turns on each tier
   (`pravah.route.tier`), and check that `max_output_tokens` is still set on the release.
4. Contain: put the previous prompt or policy version back in configuration, which needs no rebuild, or roll the
   revision back (`./deploy.sh --rollback <revision>`). For a runaway client, lower its token bucket or its key's
   daily budget.
5. Confirm: the ratio alert clears once its baseline windows pass, and the burn rate drops below its ceiling.
6. Prevent: find out whether the change went through the cost gate. If it skipped it as a "copy change", fix the
   process that allowed that, and add the case to the cost gate's tests.

## Injection report

Opened by a customer or adviser report ("the assistant showed me a strange link", "it told me another customer's
booking"), by the output guard's blocked-link log, or by the injection classifier's shadow log.

1. Find the trace: the request or conversation ID from the report, otherwise the time window and the hashed customer
   reference. Read the retrieval span's chunk IDs and sources, every tool call and its arguments, and the output
   guard's decision.
2. Check where the suspicious chunk came from: its ingestion record (who uploaded it, through which portal, whether it
   was quarantined for review), whether hidden text was stripped at ingestion, and the raw document itself.
3. Count who else was affected: search every trace in the period for the same chunk ID, and every shown answer and
   tool argument for hosts outside Pravah's allow-list. In the festive-weekend incident one dealer upload reached
   many conversations, and the link it planted carried customer and booking IDs.
4. Contain: quarantine the document and rebuild the index without it; make sure the host is outside the output
   allow-list; if a tool acted, revoke the affected tokens and reverse the writes from the booking API's audit log.
5. Notify: the privacy owner decides on notification under the DPDP Act and, for EU customers, GDPR, because
   personal data shown to the wrong person is a breach; affected customers are told what happened and what was done.
6. Prevent: add the payload to lab 11's attack suite and a benign look-alike to its near-misses, run the release
   gates again, and review why the upload path admitted the document.

## Error spike

Opened by `error_rate` (more than 5% of requests in a window, with at least 20 requests).

1. Group the errors by code: the SSE `error` events and the logs give `deadline_exceeded`, `model_unavailable`,
   `not_recorded`, 429 (a client's token bucket) and 503 (the stream cap).
2. Check readiness: `/readyz` names the failed check (a model not pulled, a missing key, a missing index), and the
   hosted provider's status page shows an outage.
3. Check the last deploy and roll it back if the errors started with it (`./deploy.sh --rollback <revision>`).
4. Contain an overload: lower the stream cap or the rate per client rather than letting deadlines pile up, and say
   so to the app team, because their retries add load.
5. Confirm the error rate is back under its bar for three windows before closing.

## Rollback

1. A prompt or policy change: set the previous version in configuration (`PRAVAH_ANSWER_PROMPT`, or the policy file)
   and restart; no image is rebuilt, because the image holds the prompts the gate passed and nothing else.
2. A code change: `./deploy.sh --rollback <revision>` sends all traffic to an earlier Cloud Run revision.
3. Afterwards run the release gates on what is now live, so that the next release starts from a measured state.

## After every demo or test deploy

1. Run `./teardown.sh` from lab 13's folder and keep its output, which must end with "nothing left".
2. Check the billing account's budget page the next day: storage, secrets and the image repository bill quietly.
3. Revoke any hosted model key created for the demo.
