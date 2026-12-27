"""The answer loop around steps 5a and 5b (answer.answer_question), with a scripted fake client: what is shown, when
a repair turn is sent, and what a customer sees when nothing verifies. Lesson 5.5. The two chunks are written here,
so these tests need only step 5."""
from __future__ import annotations

import json

from llmkit import Result, Usage

CLAIMS = ("Report a fault within 30 days of noticing it:\n\n- in the Pravah app\n- to Pravah Assist\n"
          "- at a service centre")
QUOTE = "Report a fault within 30 days of noticing it"
QUESTION = "How soon must I report a fault?"


class Scripted:
    """Returns the scripted replies in order and keeps every request it was sent."""

    provider = "ollama"

    def __init__(self, *replies):
        self.replies, self.requests = list(replies), []

    def complete(self, req):
        self.requests.append(req)
        text, stop = self.replies.pop(0)
        return Result(text=text, stop=stop, usage=Usage(input=1000, output=100), provider="ollama", model="fake",
                      latency_ms=5.0)


def reply(answer: str, *cites: tuple[str, str], stop: str = "complete") -> tuple[str, str]:
    return json.dumps({"citations": [{"chunk_id": c, "quote": q} for c, q in cites], "answer": answer}), stop


def chunk(cid: str, text: str):
    from mitra.corpus import Chunk
    doc, _, sid = cid.partition("#")
    return Chunk(id=cid, doc_id=doc, section_id=sid, section=cid, title=sid, doc_title="Warranty policy, version 2",
                 version="2.0", valid_from="2026-04-01", valid_to=None, models=("swift", "swift-pro"), language="en",
                 access="public", source_type="policy", text=text)


HITS = [chunk("warranty-v2#claims", CLAIMS),
        chunk("warranty-v2#water-damage", "Water damage is covered only when E-17 was reported within 48 hours.")]


def ask(client):
    from mitra import answer
    return answer.answer_question(client, QUESTION, [], HITS, "2026-12-25")


def test_verified_answer_is_shown_with_its_citations():
    out = ask(Scripted(reply("Within 30 days of noticing it.", ("warranty-v2#claims", QUOTE))))
    assert out.status == "answered" and out.repairs == 0
    assert out.answer == "Within 30 days of noticing it."
    assert [c["ok"] for c in out.citations] == [True]


def test_failing_quote_gets_one_repair_turn():
    from mitra import answer
    client = Scripted(reply("Within 15 days.", ("warranty-v2#claims", "Report faults within 15 days")),
                      reply("Within 30 days of noticing it.", ("warranty-v2#claims", QUOTE)))
    out = ask(client)
    assert out.status == "answered" and out.repairs == 1 and len(out.attempts) == 2
    repair = client.requests[1].messages[-1].content
    assert "Report faults within 15 days" in repair, "the repair turn names the quote that failed"
    assert repair.startswith(answer.REPAIR.text.split("{problem}")[0])


def test_nothing_verified_means_nothing_shown():
    from mitra import answer
    bad = reply("Within 15 days.", ("warranty-v2#claims", "Report faults within 15 days"))
    out = ask(Scripted(bad, bad))
    assert out.status == "unsupported" and out.answer == answer.FALLBACK and out.citations == []
    assert "15 days" not in out.answer, "an unverified answer never reaches the customer"


def test_cut_off_answer_is_retried_with_more_room():
    client = Scripted(('{"citations": [{"chunk_id": "warranty-v2#claims", "quote": "Report', "truncated"),
                      reply("Within 30 days.", ("warranty-v2#claims", QUOTE)))
    out = ask(client)
    assert out.status == "answered" and out.repairs == 0, "a cut-off answer is not the model's mistake"
    assert client.requests[1].max_output_tokens == 2 * client.requests[0].max_output_tokens


def test_decline_with_citations_shows_none():
    out = ask(Scripted(reply("Not in the documents. They cover warranty claims.",
                             ("warranty-v2#claims", "something else"))))
    assert out.status == "not_in_documents" and out.citations == [] and out.declined_with_citations == 1


def test_schema_constrains_chunk_ids():
    from mitra import answer
    client = Scripted(reply("Not in the documents. They cover warranty claims."))
    ask(client)
    schema = client.requests[0].json_schema
    ids = schema["properties"]["citations"]["items"]["properties"]["chunk_id"]["enum"]
    assert ids == ["warranty-v2#claims", "warranty-v2#water-damage"], "only the retrieved chunks can be cited"
    assert list(schema["properties"]) == ["citations", "answer"], "evidence comes before the answer"
    strict = answer.answer_schema(ids, strict=True)
    assert strict["additionalProperties"] is False
    assert strict["properties"]["citations"]["items"]["additionalProperties"] is False
    assert strict["properties"]["citations"]["items"]["properties"]["chunk_id"]["type"] == "string"


def test_user_turn_marks_chunks_as_data():
    from mitra import answer
    text = answer.user_turn(QUESTION, HITS, "2026-12-25")
    assert text.startswith('<chunks>\n<chunk id="warranty-v2#claims" document="Warranty policy, version 2"')
    assert 'version="2.0" effective="2026-04-01"' in text
    assert text.endswith(f"Today is 2026-12-25.\nQuestion: {QUESTION}")
