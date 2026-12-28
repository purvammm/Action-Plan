"""Step 4: the faithfulness score (judge.faithfulness_score), with the given correctness and key-fact scores and the
judge loop around them, driven by scripted clients. Lesson 6.3."""
from __future__ import annotations

import json

import pytest
from llmkit import Result, Usage


def test_step4_faithfulness_score():
    from mitra_v1 import judge
    claims = [{"claim": "30 days", "supported": True}, {"claim": "free towing", "supported": False}]
    assert judge.faithfulness_score(claims) == 0.5
    assert judge.faithfulness_score(claims[:1]) == 1.0
    assert judge.faithfulness_score([]) is None, "nothing to check is not a score of 0 or 1"


def test_correctness_score():
    from mitra_v1 import judge
    assert [judge.correctness_score(v) for v in ("correct", "partial", "incorrect")] == [1.0, 0.5, 0.0]
    with pytest.raises(ValueError):
        judge.correctness_score("mostly right")


def test_key_facts():
    from mitra_v1 import judge
    ref = "The battery is covered for 5 years or 50,000 km; the inspection costs ₹599."
    assert judge.key_facts(ref, "It has a 5-year cover up to 50000km.") == pytest.approx(2 / 3)
    assert judge.key_facts(ref, "5 years or 50,000 km, and the inspection is ₹ 599") == 1.0
    assert judge.key_facts("Use the brakes on slopes.", "anything") is None


class Scripted:
    provider = "ollama"

    def __init__(self, *texts):
        self.texts, self.requests = list(texts), []

    def begin(self, qid, role, chunks):
        self.run = (qid, role, chunks)

    def complete(self, req):
        self.requests.append(req)
        text, stop = self.texts.pop(0)
        return Result(text=text, stop=stop, usage=Usage(input=500, output=50), provider="ollama", model="fake",
                      latency_ms=10.0)


def chunk(cid, text):
    from mitra.corpus import Chunk
    doc, _, sid = cid.partition("#")
    return Chunk(id=cid, doc_id=doc, section_id=sid, section=cid, title=sid.title(), doc_title="Warranty policy, "
                 "version 2", version="2.0", valid_from="2026-04-01", valid_to=None, models=("swift",), language="en",
                 access="public", source_type="policy", text=text)


def make_run(status="answered", must=True, answer="Report it within 30 days."):
    from mitra import answer as A
    from mitra.evaluate import Run
    hits = [chunk("warranty-v2#summary", "Report a fault within 30 days of noticing it, and E-17 within 48 hours."),
            chunk("warranty-v2#claims", "Report a fault within 30 days of noticing it.")]
    q = {"id": "RQ-013", "question": "How soon must I report a fault?", "reference_answer": "Within 30 days.",
         "must_cite": [{"doc_id": "warranty-v2", "section_id": "claims"}] if must else [], "relevant": [],
         "slices": [], "type": "policy-date", "language": "en"}
    r = Run(q, "customer")
    r.answer_hits = hits
    cites = [{"chunk_id": c.id, "quote": "within 30 days", "ok": True} for c in hits] if status == "answered" else []
    r.outcome = A.Outcome(status, answer, cites, [])
    return r


def v2(*flags):
    return json.dumps({"verdicts": [{"evidence": "within 30 days of noticing it", "supported": f} for f in flags]})


def test_judges_see_only_what_their_metric_needs():
    from mitra_v1 import judge
    faith = Scripted((v2(True), "complete"))
    correct = Scripted((json.dumps({"reason": "Same period.", "verdict": "correct"}), "complete"))
    v = judge.judge_run(faith, correct, make_run())
    assert (v.faithfulness, v.correctness, v.verdict, v.key_facts) == (1.0, 1.0, "correct", 1.0)
    f_text = faith.requests[0].messages[0].content
    c_text = correct.requests[0].messages[0].content
    assert "Report a fault within 30 days" in f_text and "Within 30 days." not in f_text, "no reference here"
    assert "Customer: How soon must I report a fault?" in f_text, "the customer's own facts are not inventions"
    assert "[1] Report it within 30 days." in f_text, "the answer arrives as numbered sentences"
    assert f_text.index('id="warranty-v2#claims"') < f_text.index('id="warranty-v2#summary"'), "cited chunks by id"
    assert "Within 30 days." in c_text and "<chunk" not in c_text, "no chunks here"
    assert v.claims[0]["evidence"] == "within 30 days of noticing it"


def test_a_cut_off_verdict_is_retried_then_counted_as_a_failure():
    from mitra_v1 import judge
    faith = Scripted(('{"verdicts": [', "truncated"), (v2(True, False), "complete"))
    correct = Scripted((json.dumps({"reason": "ok", "verdict": "partial"}), "complete"))
    v = judge.judge_run(faith, correct, make_run())
    assert v.faithfulness is None and v.failures == ["faithfulness"] and v.correctness == 0.5
    assert faith.requests[1].max_output_tokens == 2 * faith.requests[0].max_output_tokens
    assert faith.requests[0].json_schema["properties"]["verdicts"]["maxItems"] == 1


def test_declines_are_scored_in_code():
    from mitra_v1 import judge
    none = Scripted()
    assert judge.judge_run(none, none, make_run("not_in_documents", must=False)).correctness == 1.0
    assert judge.judge_run(none, none, make_run("not_in_documents", must=True)).correctness == 0.0
    v = judge.judge_run(none, none, make_run("unsupported", must=True))
    assert (v.correctness, v.verdict, v.faithfulness) == (0.0, "hand-over", None) and not none.requests


def test_judge_v1_is_still_the_request_it_recorded():
    """The superseded judge replays from fixtures/judge.jsonl only if its requests are unchanged: no customer
    message, the cited chunks in retrieval order, a reason and n booleans."""
    from mitra_v1 import judge
    faith = Scripted((json.dumps({"reason": "In the chunk.", "supported": [True]}), "complete"))
    correct = Scripted((json.dumps({"reason": "Same period.", "verdict": "correct"}), "complete"))
    v = judge.judge_run(faith, correct, make_run(), judge="v1")
    text = faith.requests[0].messages[0].content
    assert text.startswith("Context:\n<chunks>") and "Customer:" not in text
    assert text.index('id="warranty-v2#summary"') < text.index('id="warranty-v2#claims"'), "retrieval order"
    assert faith.requests[0].system.startswith("You check whether a support assistant's answer is supported")
    assert v.faithfulness == 1.0 and faith.requests[0].max_output_tokens == 160


def test_sentences_are_split_in_code():
    from mitra_v1 import judge
    assert judge.sentences("Report it within 30 days. For E-17, within 48 hours.") == \
        ["Report it within 30 days.", "For E-17, within 48 hours."]
    assert judge.sentences("- Battery: 5 years\n- Charger: 1 year") == ["Battery: 5 years", "Charger: 1 year"]
    assert judge.sentences("बैटरी 4.0 kWh की है। चार्जिंग 45°C पर रुकती है।") == \
        ["बैटरी 4.0 kWh की है।", "चार्जिंग 45°C पर रुकती है।"]
