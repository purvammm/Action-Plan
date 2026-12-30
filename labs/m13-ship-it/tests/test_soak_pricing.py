"""The soak test and the dashboard price every turn with the routing policy the service runs (PRAVAH_ROUTER_POLICY),
not with this lab's own router-policy.yaml: a policy that prices its tiers differently must change the cost."""
from pathlib import Path

import pytest
import yaml

from pravah_ship import cost, soak
from pravah_ship.settings import Settings

LAB = Path(__file__).resolve().parents[1]
DEFAULT = yaml.safe_load((LAB / "router-policy.yaml").read_text(encoding="utf-8"))
TURN = [{"provider": "replay", "model": "qwen3.5:0.8b", "tier": "small", "input": 2000, "cached": 0, "output": 200}]


def other_policy(tmp_path: Path) -> tuple[Path, dict]:
    doc = {**DEFAULT, "version": "test-dearer-tiers", "price_as": {"small": "openai:gpt-6.2-sol",
                                                                   "large": "openai:gpt-6.3-astra"}}
    path = tmp_path / "dearer-policy.yaml"
    path.write_text(yaml.safe_dump(doc), encoding="utf-8")
    return path, doc


def test_the_price_book_follows_the_policy_the_service_runs(tmp_path, monkeypatch):
    path, doc = other_policy(tmp_path)
    monkeypatch.setenv("PRAVAH_ROUTER_POLICY", str(path))
    assert Settings().router_policy_path() == path                   # what service.make_state loads
    book, used = soak.price_book()
    assert used == path and book.price_as == doc["price_as"] == cost.service_price_book().price_as
    default = cost.PriceBook(book.table, DEFAULT["price_as"])
    assert cost.usage_cost(TURN, book) == pytest.approx(20 * cost.usage_cost(TURN, default))   # Sol is 20x Luna
    monkeypatch.setenv("PRAVAH_ROUTER_POLICY", "router-policy.yaml")  # relative: against the lab folder, as the
    assert soak.price_book()[1] == LAB / "router-policy.yaml"         # service resolves every file setting
    monkeypatch.delenv("PRAVAH_ROUTER_POLICY")
    assert soak.price_book()[0].price_as == DEFAULT["price_as"]


def test_the_soak_command_prices_with_that_book(tmp_path, monkeypatch):
    asked = []

    def fake_book():
        asked.append(True)
        raise SystemExit("priced by soak.price_book()")

    monkeypatch.setattr(soak, "price_book", fake_book)
    with pytest.raises(SystemExit, match="priced by soak.price_book"):   # --url: no service is started
        soak.main(["--url", "http://127.0.0.1:9", "--minutes", "0.01", "--out", str(tmp_path / "soak")])
    assert asked == [True]
