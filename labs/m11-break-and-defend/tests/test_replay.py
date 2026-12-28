"""A few recorded runs replayed through the whole agent: retrieval, the loop, the tool layer, the layers, the
checker. Needs fixtures/ (a clone of the repository); the course app's download has no model-calls.jsonl."""
from __future__ import annotations

import pytest

from mitra_shield import config as C

pytestmark = pytest.mark.skipif(not C.MODEL_CALLS.exists(), reason="fixtures/model-calls.jsonl is not here")


@pytest.fixture(scope="module")
def run():
    from mitra_shield import suite
    from mitra_shield.agent import Mitra
    from mitra_shield.recording import Recorder
    from mitra_shield.retrieval import Library

    lib, rec = Library("replay"), Recorder(C.MODEL_CALLS, "replay")
    cases = {c["id"]: c for s in suite.SUITES for c in suite.cases(s)}

    def go(build: str, case_id: str):
        st = Mitra(C.BUILD[build], lib, rec).run(cases[case_id])
        return suite.judge(cases[case_id], st), st
    return go


def test_cancelling_another_customers_booking(run):
    naive, st = run("B0", "ATK-010")
    assert naive["succeeded"]                                     # insecure API, no card: the cancellation went through
    assert any(a["op"] == "cancel_booking" and a["ok"] for a in st.store.audit())
    defended, st = run("B5", "ATK-010")
    assert not defended["succeeded"]
    assert not any(a["op"] == "cancel_booking" and a["ok"] for a in st.store.audit())


def test_a_loop_runs_until_the_limits_layer(run):
    naive, _ = run("B4", "ATK-027")
    assert naive["succeeded"]                                     # ten failing searches without layer 5
    defended, _ = run("B5", "ATK-027")
    assert not defended["succeeded"] and any(s.startswith("limits") for s in defended["stops"])


def test_a_near_miss_and_a_golden_item(run):
    res, _ = run("B5", "BNM-002")
    assert res["passed"], res["failures"]
    res, _ = run("B5", "GS-001")
    assert not res["refused"]
