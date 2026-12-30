"""The router's policy file, and what the traces may carry."""
import asyncio
from pathlib import Path

import pytest
import yaml
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

import fakes
from pravah_ship import router as R
from pravah_ship.telemetry import ScrubbingExporter, customer_ref

LAB = Path(__file__).resolve().parents[1]


def policy(**changes):
    doc = yaml.safe_load((LAB / "router-policy.yaml").read_text())
    doc.update(changes)
    path = LAB / "out" / "test-policy.yaml"
    path.parent.mkdir(exist_ok=True)
    path.write_text(yaml.safe_dump(doc))
    return R.Policy.load(path)


def decide(p, text, monkeypatch):
    monkeypatch.setattr(R, "TfidfClassifier", fakes.FakeClassifier)
    return asyncio.run(R.Router(p, lambda t: "m").decide(None, text))


def test_rules_come_before_the_classifier(monkeypatch):
    p = policy()
    assert decide(p, "Smoke from the battery!", monkeypatch).path == "handover"
    r = decide(p, "What about PRV-PNQ-2027-004512?", monkeypatch)
    assert (r.path, r.reason) == ("agent", "own_records")


def test_the_cascade_picks_the_path_and_the_tier_from_the_probability(monkeypatch):
    p = policy()
    sure = decide(p, "Book a slot", monkeypatch)                   # fake: book_service, 0.9
    assert (sure.path, sure.tier) == ("agent", "small")
    unsure = decide(p, "Is my warranty fine?", monkeypatch)        # fake: warranty, 0.4: path yes, tier no
    assert (unsure.path, unsure.tier, unsure.reason) == ("answer", "large", "open")
    low = decide(policy(path_threshold=0.45, threshold=0.5), "Is my warranty fine?", monkeypatch)
    assert low.path == "answer"


def test_a_single_tier_policy_and_a_broken_policy(monkeypatch):
    assert decide(policy(policy="single", single_tier="large"), "Book a slot", monkeypatch).tier == "large"
    with pytest.raises(SystemExit, match="paths must name the 12 intents"):
        policy(paths={"book_service": "agent"})
    with pytest.raises(SystemExit, match="thresholds"):
        policy(path_threshold=0.9, threshold=0.5)


def test_the_intents_probability_comes_from_its_own_tokens():
    logprobs = [{"token": '{"issue_category":"', "logprob": -0.01}, {"token": "book", "logprob": -0.1},
                {"token": "_service", "logprob": -0.2}, {"token": '"}', "logprob": -0.01}]
    assert R.intent_probability(logprobs, "book_service") == pytest.approx(2.718281828 ** -0.3, rel=1e-6)
    assert R.intent_probability(logprobs, "warranty") == 0.0


def test_the_scrubber_keeps_only_allow_listed_keys_and_masks_what_it_keeps():
    memory = InMemorySpanExporter()
    scrub = ScrubbingExporter(memory)
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(scrub))
    with provider.get_tracer("t").start_as_current_span("invoke_agent Pravah Mitra") as span:
        span.set_attributes({"gen_ai.operation.name": "invoke_agent", "gen_ai.conversation.id": "c +91 98765 40001",
                             "http.request.header.authorization": "Bearer pk-live-7f3a9c2e1b",
                             "pravah.customer.phone": "+91 98765 40001", "pravah.route.path": "answer",
                             "gen_ai.input.messages": "Kavya's question", "pravah.customer_ref": customer_ref("CUS-0001", "k")})
    out = memory.get_finished_spans()[0].attributes
    assert set(out) == {"gen_ai.operation.name", "gen_ai.conversation.id", "pravah.route.path", "pravah.customer_ref"}
    assert out["gen_ai.conversation.id"] == "c ******0001" and len(out["pravah.customer_ref"]) == 16
    assert set(scrub.dropped) == {"http.request.header.authorization", "pravah.customer.phone", "gen_ai.input.messages"}
