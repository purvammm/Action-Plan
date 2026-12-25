"""Record the Ollama fixtures in fixtures/ollama/ from real calls to a local model.

  uv run python tools/record_fixtures.py          # needs Ollama running and the model pulled

Each fixture stores the request options, the raw response (or the raw NDJSON stream lines), the model and the date.
"""
from __future__ import annotations

import datetime as dt
import json
import os
from pathlib import Path

import httpx

HOST = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434")
HOST = HOST if "://" in HOST else "http://" + HOST
MODEL = os.environ.get("LLMKIT_TEST_MODEL", "qwen3.5:0.8b")
OUT = Path(__file__).resolve().parent.parent / "fixtures" / "ollama"
SYSTEM = "You are Pravah Mitra, the support assistant of Pravah Electric. Answer in one short sentence."
OPTIONS = {"temperature": 0, "seed": 7, "num_predict": 60}
SCHEMA = {"type": "object", "properties": {"centre": {"type": "string", "enum": ["PNQ-BNR", "PNQ-HDP", "BLR-HSR", "BLR-WFD", "HYD-GCB", "HYD-KDP", "unknown"]},
                                           "urgent": {"type": "boolean"}}, "required": ["centre", "urgent"]}


def chat(body: dict, stream: bool = False):
    with httpx.Client(timeout=300) as c:
        if not stream:
            r = c.post(f"{HOST}/api/chat", json=body)
            r.raise_for_status()
            return r.json()
        with c.stream("POST", f"{HOST}/api/chat", json=body) as r:
            r.raise_for_status()
            return [line for line in r.iter_lines() if line.strip()]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {"model": MODEL, "options": OPTIONS, "recorded": dt.date.today().isoformat(),
            "ollama": httpx.get(f"{HOST}/api/version", timeout=10).json().get("version")}
    msgs = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": "What does error code E-17 mean on my scooter?"}]
    base = {"model": MODEL, "messages": msgs, "think": False, "options": OPTIONS}
    fixtures = {
        "chat-complete.json": {**meta, "request": {**base, "stream": False}, "response": chat({**base, "stream": False})},
        "chat-truncated.json": {**meta, "request": {**base, "stream": False, "options": {**OPTIONS, "num_predict": 5}},
                                "response": chat({**base, "stream": False, "options": {**OPTIONS, "num_predict": 5}})},
        "chat-json.json": {**meta, "request": {**base, "stream": False, "format": SCHEMA,
                                                "messages": [msgs[0], {"role": "user", "content": "Mera scooter Baner centre mein hai aur charging port se paani aa raha hai, jaldi help chahiye!"}]},
                           "response": None},
        "chat-stream.json": {**meta, "request": {**base, "stream": True}, "lines": chat({**base, "stream": True}, stream=True)},
    }
    fixtures["chat-json.json"]["response"] = chat(fixtures["chat-json.json"]["request"])
    for name, rec in fixtures.items():
        (OUT / name).write_text(json.dumps(rec, ensure_ascii=False, indent=1), encoding="utf-8")
        print("wrote", name)


if __name__ == "__main__":
    main()
