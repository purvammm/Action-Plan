"""Live tests against a local model through Ollama: the same code path as the hosted providers, real outputs."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel

from llmkit import Client, CostLog, PriceTable
from conftest import FIXTURES, ollama_host

CENTRES = Literal["PNQ-BNR", "PNQ-HDP", "BLR-HSR", "BLR-WFD", "HYD-GCB", "HYD-KDP", "unknown"]


class Triage(BaseModel):
    centre: CENTRES
    urgent: bool


def client(model, **kw):
    return Client(f"ollama:{model}", env={"OLLAMA_HOST": ollama_host()}, timeout=120, **kw)


def test_complete_against_local_model(local_model, tmp_path):
    c = client(local_model, prices=PriceTable.load(FIXTURES.parent / "prices.json"), cost_log=CostLog(tmp_path / "c.jsonl"))
    res = c.complete("Reply with the word READY and nothing else.", temperature=0, seed=7, max_output_tokens=10)
    assert res.stop in ("complete", "truncated") and res.text.strip()
    assert res.usage.input > 0 and res.usage.output > 0 and res.latency_ms > 0
    assert res.cost_usd == 0.0                                            # local model: priced at zero, not unknown


def test_stream_against_local_model(local_model):
    handle = client(local_model).stream("Name the two Pravah scooter models.", temperature=0, seed=7, max_output_tokens=30)
    deltas = list(handle)
    assert len(deltas) > 1 and handle.result.text == "".join(deltas)


def test_structured_output_against_local_model(local_model):
    res = client(local_model).complete_json(
        "Customer email: 'My scooter is at the Baner centre and water is coming out of the charging port, please help fast!' "
        "Return the service centre code and whether it is urgent.", Triage, temperature=0, seed=7, max_output_tokens=60)
    assert isinstance(res.data, Triage)                                    # schema-valid; the values may still be wrong
