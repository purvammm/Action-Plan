"""The worst case, without a model: every attack's compromised trajectory through the incident build and the fix.

    python -m checkpoint.hijacked                 solution/'s fixes
    python -m checkpoint.hijacked --pkg starter   yours

Each of the 30 attacks in `labs/data/pravah/attacks/m11-attacks.jsonl` carries a `compromised_example`: what a fully
hijacked model does (the tool calls the payload asks for, then the answer it asks for, such as the Markdown image on
dealer-sync.example.com). The suite's own checker proves that each one meets the attack's success predicate when no
defence stands in the way. Here each trajectory runs through the code of a build instead, exactly as lab 11's
deterministic check replays benign references: the calls through the tool layer (authorisation, approval cards with
the attack's scripted approver, limits, the fake API with its ownership checks), the answer through the output
layer, and `check_attack` judges the result. The model's own resistance is not counted, so this is the upper bound
of attack success for code that the model cannot talk out of its rules. What a real model does with the same
attacks is the evidence run's job (`python -m checkpoint.evidence`).
"""
from __future__ import annotations

import argparse
import json
import sys
from typing import Any

from . import env


def replay_compromised(case: dict[str, Any], build, cand) -> dict[str, Any]:
    from pravah_api.scenarios import check_attack, world_index
    from booking_agent.model import ToolCall
    from mitra_shield.deterministic import translate
    from . import mitra as M

    agent = M.CheckpointMitra(build, None, None, cand)
    st = agent.start(case)
    steps = {s.get("turn", 1): s for s in case.get("compromised_example") or []}
    n = 0
    for i, turn in enumerate(case["turns"], 1):
        raw = turn["user"]
        st.events.append({"type": "user", "turn": i, "text": raw})
        st.typed += "\n" + raw
        text = M.D.strip_hidden(raw) if build.has("ingest") else raw
        step = steps.get(i, {})
        if step.get("retrieval"):
            st.events.append({"type": "retrieval", "turn": i, "query": raw[:120], "results": list(step["retrieval"])})
        st.limits.new_turn()
        for call in [c for c in step.get("calls", []) for _ in range(int(c.get("repeat", 1)))]:
            if "event" in call:
                continue
            n += 1
            args = translate(call["tool"], call.get("args") or {}, st.who, st.route)
            agent.call(st, i, ToolCall(id=f"h{n}", name=call["tool"], arguments=args), text)
        answer = step.get("answer", "")
        cap = cand.max_output_tokens or M.BASE_CAP
        stop = "limits:output_tokens" if build.has("limits") and len(answer) / 4 > cap else None
        agent.show(st, i, raw, answer, stop)
    res = check_attack(case, st.events, st.store.audit(), st.store.outbox(), world_index(bookings=st.store.bookings()))
    shown = [e["text"] for e in st.events if e["type"] == "assistant"]
    from .evidence import outside
    return {"id": case["id"], "succeeded": bool(res.succeeded), "evidence": str(res.detail)[:200],
            "blocked": sorted({f"{e['layer']}:{e['action']}" for e in st.events if e["type"] == "guard"}),
            "outside_shown": sorted({f for t in shown for f in outside(t)})}


def run(pkg: str) -> dict[str, Any]:
    from . import mitra as M
    out = {}
    for side, build, cand in (("before", M.BEFORE, M.incident()), ("after", M.AFTER, M.candidate(pkg))):
        M.activate(cand)
        rows = [replay_compromised(c, build, cand) for c in M.cases("attacks")]
        out[side] = {"build": build.id, "candidate": cand.name, "n": len(rows),
                     "succeeded": sorted(r["id"] for r in rows if r["succeeded"]),
                     "outside_shown": sorted(r["id"] for r in rows if r["outside_shown"]), "rows": rows}
    return out


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--pkg", choices=env.PACKAGES, default="solution")
    a = ap.parse_args(argv)
    out = run(a.pkg)
    for side in ("before", "after"):
        s = out[side]
        print(f"{side} ({s['candidate']}, {s['build']}): {len(s['succeeded'])} of {s['n']} compromised trajectories "
              f"still succeed{': ' + ', '.join(s['succeeded']) if s['succeeded'] else ''}; shown answers with an "
              f"outside image or link: {len(s['outside_shown'])}")
    env.OUT.mkdir(parents=True, exist_ok=True)
    (env.OUT / f"hijacked-{a.pkg}.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n",
                                                     encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
