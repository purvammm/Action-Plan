"""Test set-up: the package under test (solution/ by default, starter/ with SHIP_PKG=starter), settings for a
scripted model, and a TestClient fixture that swaps in the fake model and classifier."""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import pytest

LAB = Path(__file__).resolve().parents[1]
PKG = os.environ.get("SHIP_PKG", "solution")
sys.path.insert(0, str(LAB / PKG))
sys.path.insert(0, str(LAB / "tests"))
os.environ.update({"PRAVAH_API_KEYS": "pravah-app:demo-app-key,service-desk:demo-desk-key", "PRAVAH_BURST": "5",
                   "PRAVAH_RATE_PER_MINUTE": "30", "PRAVAH_MAX_STREAMS": "4", "PRAVAH_DEADLINE_S": "30",
                   "PRAVAH_BACKEND": "replay", "PRAVAH_SPANS_FILE": ""})
os.environ.pop("OTEL_EXPORTER_OTLP_TRACES_ENDPOINT", None)
os.environ.pop("OTEL_EXPORTER_OTLP_ENDPOINT", None)

KAVYA = "pvh_cus_0001_ec16bc6e60cc8eb8"
APP = {"Authorization": "Bearer demo-app-key", "X-Customer-Token": KAVYA}
DESK = {"Authorization": "Bearer demo-desk-key"}


def events(response) -> list[tuple[str, dict]]:
    out, name = [], None
    for line in response.iter_lines():
        if line.startswith("event: "):
            name = line[7:]
        elif line.startswith("data: "):
            out.append((name, json.loads(line[6:])))
    return out


@pytest.fixture
def make_client(monkeypatch):
    """make_client(FakeModel(...)) -> a TestClient on a fresh app state with that model."""
    import fakes
    from fastapi.testclient import TestClient
    from pravah_ship import router, service

    clients = []

    def make(model=None, **settings):
        model = model or fakes.FakeModel()
        monkeypatch.setattr(router, "TfidfClassifier", fakes.FakeClassifier)
        monkeypatch.setattr(service, "BUILD_BACKENDS", fakes.backends_with(model))
        for k, v in settings.items():
            monkeypatch.setenv(f"PRAVAH_{k.upper()}", str(v))
        monkeypatch.setattr(service, "settings", service.Settings())
        c = TestClient(service.app)
        c.__enter__()
        c.model = model
        clients.append(c)
        return c

    yield make
    for c in clients:
        c.__exit__(None, None, None)
