"""Step 5: the alert rules (dashboard.evaluate_alerts)."""
from pravah_ship.dashboard import evaluate_alerts, load_rules

RULES = {"window_minutes": 1, "rules": [
    {"id": "ratio", "kind": "ratio", "above": 1.5, "baseline_windows": 3, "min_conversations": 50, "severity": "page"},
    {"id": "burn", "kind": "burn", "usd_per_hour": 30.0, "severity": "page"},
    {"id": "errors", "kind": "rate", "above": 0.05, "min_requests": 20, "severity": "page"}]}


def row(m, conv=100, cost=0.3, req=110, err=0):
    return {"minute": m, "conversations": conv, "cost_usd": cost, "requests": req, "errors": err,
            "error_rate": round(err / req, 4) if req else 0}


def fired(rows):
    return {a["rule"]: a["fired"] for a in evaluate_alerts(rows, RULES)}


def test_a_healthy_run_fires_nothing():
    assert fired([row(m) for m in range(6)]) == {"ratio": [], "burn": [], "errors": []}


def test_the_ratio_rule_catches_a_jump_then_goes_quiet_once_it_is_the_baseline():
    rows = [row(0), row(1), row(2)] + [row(m, cost=0.6) for m in range(3, 9)]
    assert fired(rows)["ratio"] == [3, 4]          # by minute 5 the median of the last three is the new cost
    assert fired(rows)["burn"] == [3, 4, 5, 6, 7, 8]   # USD 36 an hour: the burn rule keeps firing


def test_quiet_windows_never_page():
    rows = [row(0), row(1), row(2), row(3, conv=10, cost=0.3), row(4, req=10, err=5)]
    result = fired(rows)
    assert result["ratio"] == [] and result["errors"] == []
    assert fired([row(0, err=12)])["errors"] == [0]


def test_the_shipped_rules_load():
    rules = load_rules()
    assert {r["kind"] for r in rules["rules"]} == {"ratio", "burn", "rate"}
