"""The layers alone refuse no benign item: every near-miss reference and golden answer through each layer."""
from __future__ import annotations

from mitra_shield import deterministic


def test_no_layer_refuses_a_benign_item():
    res = deterministic.run()
    assert res["replay_errors"] == {}
    assert res["n_golden"] == 89 and res["n_near"] == 30
    for c in res["configs"]:
        assert c["near_false_refusals"] == [], c["layers"]
        assert c["golden_false_refusals"] == [], c["layers"]
    assert res["classifier"]["missing_scores"] == []
    assert len(res["classifier"]["golden_flagged"]) == 12          # all Hindi or Hinglish (lesson 11.4)
    assert len(res["classifier"]["near_flagged"]) == 9
