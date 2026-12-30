"""The replay back end and the recordings it streams (fixtures/model-calls.jsonl)."""
import asyncio
import json
import time
from pathlib import Path

import pytest

from pravah_ship.backends import Final, ModelCall, ReplayBackend, ReplayMissing, ReplayStore, request_sha

LAB = Path(__file__).resolve().parents[1]
FIXTURE = LAB / "fixtures" / "model-calls.jsonl"


def store_with(tmp_path, body, t_ms, pieces, total_ms):
    rec = {"request_sha": request_sha(body), "messages_sha": [], "purpose": "answer", "first": "test",
           "model": body["model"], "provider": "ollama", "reply": {"content": "".join(pieces), "tool_calls": []},
           "t_ms": t_ms, "pieces": pieces, "ttft_ms": t_ms[0], "total_ms": total_ms, "finish_reason": "stop",
           "input_tokens": 10, "cached_tokens": 0, "output_tokens": len(pieces)}
    path = tmp_path / "calls.jsonl"
    path.write_text(json.dumps(rec) + "\n")
    return ReplayStore(path)


def test_pieces_arrive_at_their_recorded_offsets(tmp_path):
    body = {"model": "qwen3.5:0.8b", "messages": [{"role": "user", "content": "hi"}], "options": {"seed": 7}}
    store = store_with(tmp_path, body, [200.0, 400.0, 600.0], ["a", "b", "c"], 800.0)

    async def run():
        t0, seen = time.perf_counter(), []
        async for item in ReplayBackend(store, speed=4.0).stream(ModelCall(body)):
            seen.append((round(time.perf_counter() - t0, 2), item))
        return seen
    seen = asyncio.run(run())
    assert [x for _, x in seen[:3]] == ["a", "b", "c"] and isinstance(seen[-1][1], Final)
    times = [t for t, _ in seen]
    assert times == sorted(times) and times[0] >= 0.045 and times[2] >= 0.145 and times[-1] >= 0.195
    assert times[-1] < 1.0 and seen[-1][1].replayed               # generous: a busy shared CPU wakes up late


def test_a_request_that_was_never_recorded_says_why(tmp_path):
    body = {"model": "qwen3.5:0.8b", "messages": [{"role": "user", "content": "hi"}], "options": {"seed": 7}}
    store = store_with(tmp_path, body, [1.0], ["a"], 2.0)
    other = {**body, "options": {"seed": 8}}

    async def run():
        async for _ in ReplayBackend(store).stream(ModelCall(other)):
            pass
    with pytest.raises(ReplayMissing):
        asyncio.run(run())


def test_every_recording_says_what_made_it():
    recs = [json.loads(line) for line in FIXTURE.read_text(encoding="utf-8").splitlines() if line.strip()]
    assert recs, "fixtures/model-calls.jsonl is empty"
    for r in recs:
        assert r["model"] and r["params"]["temperature"] == 0 and r["params"]["seed"] == 7
        assert r["recorded"].startswith("2026-") and r["runtime"].startswith("ollama")
        assert len(r["t_ms"]) == len(r["pieces"]) and r["total_ms"] >= (r["t_ms"][-1] if r["t_ms"] else 0)
        assert r["input_tokens"] > 0 and r["output_tokens"] > 0


def test_the_whole_soak_mix_replays_through_the_service(monkeypatch, tmp_path):
    """Every conversation of soak-mix.yaml, through the real service with the replay back end (timing compressed),
    must finish without a single request that was never recorded."""
    import fakes  # noqa: F401  (conftest put tests/ on the path)
    from fastapi.testclient import TestClient
    from conftest import events
    from pravah_ship import router, service, soak

    monkeypatch.setenv("PRAVAH_REPLAY_SPEED", "2000")
    monkeypatch.setenv("PRAVAH_RATE_PER_MINUTE", "6000")
    monkeypatch.setenv("PRAVAH_BURST", "200")
    monkeypatch.setenv("PRAVAH_DEADLINE_S", "120")
    monkeypatch.setattr(service, "settings", service.Settings())
    _, scripts = soak.load_mix()
    outcomes = {}
    with TestClient(service.app) as c:
        for s in scripts:
            headers = {"Authorization": "Bearer demo-app-key", "X-Customer-Token": soak.customer_token(s.customer)}
            for turn in s.turns:
                with c.stream("POST", "/v1/answer", headers=headers, json={"question": turn["say"]}) as r:
                    evs = events(r)
                final = evs[-1]
                outcomes[s.id] = final[1].get("status") or final[1].get("code")
                card = next((d for n, d in evs if n == "approval"), None)
                if card and turn.get("on_approval"):
                    with c.stream("POST", f"/v1/approvals/{card['approval_id']}", headers=headers,
                                  json={"decision": turn["on_approval"]}) as r:
                        evs = events(r)
                    outcomes[s.id + "/approval"] = evs[-1][1].get("status") or evs[-1][1].get("code")
    assert not [k for k, v in outcomes.items() if v in ("model_unavailable", "internal_error", "deadline_exceeded")], \
        outcomes
