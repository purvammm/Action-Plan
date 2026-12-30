"""Replay recorded chat inputs through a candidate system prompt: prefix hashes, token counts, cache reads.

    python -m checkpoint.replay                       v12, v13 and solution/'s v14 side by side
    python -m checkpoint.replay --pkg starter         v12, v13 and your v14
    python -m checkpoint.replay --prompt path/to/prompt.txt --calls    one prompt, every call listed
    python -m checkpoint.replay --capture             maintainers: rebuild fixtures/chat-inputs.jsonl from lab 11

**What is replayed.** `fixtures/chat-inputs.jsonl` holds 20 recorded conversations: everything Pravah Mitra sent to
the model except its system prompt (the session message with the signed-in customer, the retrieved sections, the
customer's message, the model's tool calls and the tool results), for each model call. They come from lab 11's
real runs of golden-set items (B6, local.tiny, 29 December 2026), recovered by replaying lab 11's recordings.

**How a call is rebuilt.** The candidate prompt is rendered as the gateway sends it at the call's time: `{now}` to
the second, as v13 did, and `{date}` to the day. The conversations are sent as on Saturday 9 January 2027 from
20:00 IST, one every 31 seconds (that day's average rate), each call after the previous call's recorded latency.
The request is laid out as Pravah's gateway sends it to the hosted model: the system prompt first, then the tool
definitions, the session message, the retrieved sections and the conversation.

**What is reported.** For every call, `pravah.prompt.prefix_sha256` as the gateway logs it (the first 16 hex digits
of SHA-256 over the system prompt as sent: the replay gives v12's logged value, `8c45849177e9c4ed`), the input
tokens, and the cache reads that OpenAI's automatic caching on GPT-5.6 and later models would report at best: the
longest prefix that ends at an eligible breakpoint (the end of the developer block of system prompt and tools, of a
user message or of a group of tool results), is at least 1,024 tokens long and was written by a request in the last
30 minutes. Tokens are counted with tiktoken's `o200k_base`, an approximation: tiktoken has no encoding registered
for the incident's model, whose exact count needs the provider's token-counting endpoint and a key. Where the
provider renders tool definitions inside its context is not documented; the replay places them right after the
system prompt, which is what the traces' cache reads imply (v13's first-line timestamp left nothing cached).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timedelta
from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np

from . import cost, data, env

PLACEHOLDER = re.compile(r"\{(\w+)\}")


# ================================================================================================ tokens
@lru_cache(maxsize=1)
def encoder():
    """tiktoken's o200k_base, or a rough stand-in (about four bytes a token) when tiktoken cannot load it offline."""
    try:
        import tiktoken
        enc = tiktoken.get_encoding("o200k_base")
        return "o200k_base", lambda s: enc.encode(s, disallowed_special=())
    except Exception:                                            # no network and no cached encoding file
        rx = re.compile(r"\s+|\w{1,4}|[^\w\s]", re.U)
        return "approximate (tiktoken's o200k_base unavailable)", lambda s: [hash(t) & 0xFFFFFFFF
                                                                              for t in rx.findall(s)]


def count(text: str) -> int:
    return len(encoder()[1](text))


# ================================================================================================ inputs
def load_inputs(path: Path = env.CHAT_INPUTS) -> list[dict[str, Any]]:
    """The recorded conversations, each with its own copy of the tool definitions and, per call, the documents and
    the history that call sent (the file stores each only once)."""
    if not path.exists():
        raise SystemExit(f"{path.relative_to(env.LAB)} is missing: clone the repository (or run --capture)")
    doc = json.loads(path.read_text(encoding="utf-8"))
    out = []
    for conv in doc["conversations"]:
        calls = [{"documents": conv["documents"][c["documents"]], "history": conv["history"][:c["history"]],
                  "latency_ms": c["latency_ms"]} for c in conv["calls"]]
        out.append({**conv, "tools": doc["tools"], "calls": calls})
    return out


def render(template: str, now: datetime) -> str:
    """The prompt as the gateway sent it at `now`: {now} to the second (v13's line), {date} to the day."""
    return template.replace("{now}", now.strftime("%Y-%m-%d %H:%M:%S")).replace("{date}", now.date().isoformat())


def prefix_sha(system: str) -> str:
    return hashlib.sha256(system.encode("utf-8")).hexdigest()[:16]


def segments(system: str, tools: list[dict], session: str, documents: str, history: list[dict]) -> list[tuple]:
    """One request in the order the gateway sends it, as (text, ends_at_breakpoint) pieces.

    The developer block (the system prompt and the tool definitions) comes first; the user turn carries the session
    message, the retrieved sections and the customer's message; then the model's tool calls and the tool results.
    Eligible cache breakpoints (OpenAI's implicit mode on GPT-5.6 and later): the end of the developer block, the
    end of each user message, and the end of each group of tool results."""
    out = [(f"<|developer|>\n{system}", False),
           ("<|tools|>\n" + json.dumps(tools, ensure_ascii=False, separators=(",", ":")), True)]
    first_user = True
    for i, m in enumerate(history):
        body = m.get("content") or ""
        if m.get("tool_calls"):
            body += json.dumps(m["tool_calls"], ensure_ascii=False, separators=(",", ":"))
        if m["role"] == "user" and first_user:
            body = "\n\n".join(x for x in (session, documents, body) if x)
            first_user = False
        nxt = history[i + 1]["role"] if i + 1 < len(history) else None
        brk = m["role"] == "user" or (m["role"] == "tool" and nxt != "tool")
        out.append((f"<|{m['role']}|>\n{body}", brk))
    return out


def serialise(system: str, tools: list[dict], session: str, documents: str, history: list[dict]) -> str:
    """One request as one string (the pieces of segments() joined)."""
    return "\n".join(t for t, _ in segments(system, tools, session, documents, history))


def placeholders(template: str) -> list[str]:
    return sorted(set(PLACEHOLDER.findall(template)))


def length_limit(template: str) -> int | None:
    """The word limit a prompt states ("in at most 120 words", "no more than 100 words"), or None."""
    m = re.search(r"(?:at most|no more than|not more than|maximum of|max\.?|under|up to|within)\s+(\d+)\s+words",
                  template, re.I)
    return int(m.group(1)) if m else None


# ================================================================================================ the replay
def replay(template: str, inputs: list[dict[str, Any]] | None = None, label: str = "") -> dict[str, Any]:
    """Every recorded call rebuilt with `template` as the system prompt, in time order, with the cache simulated.

    A call reads from the cache the longest prefix that ends at one of its eligible breakpoints, is at least
    CACHE_MIN_TOKENS long and was written by a request of the last CACHE_TTL_S seconds (every request writes its
    eligible breakpoints). That is the best case: every request reaches a machine that holds the prefix."""
    inputs = inputs if inputs is not None else load_inputs()
    name, enc = encoder()
    start = datetime.fromisoformat(env.REPLAY_START)
    written: dict[tuple, datetime] = {}               # (length, hash of the prefix's tokens) -> last write
    calls = []
    for k, conv in enumerate(inputs):
        t = start + timedelta(seconds=env.REPLAY_GAP_S * k)
        for j, call in enumerate(conv["calls"]):
            system = render(template, t)
            toks, marks = [], []
            for text, brk in segments(system, conv["tools"], conv["session"], call["documents"], call["history"]):
                toks += enc(text + "\n")
                if brk:
                    marks.append(len(toks))
            stream = np.array(toks, dtype=np.int64)
            keys = [(n, hashlib.sha256(stream[:n].tobytes()).hexdigest()) for n in marks]
            cached = 0
            for key in reversed(keys):
                when = written.get(key)
                if key[0] >= env.CACHE_MIN_TOKENS and when and (t - when).total_seconds() <= env.CACHE_TTL_S:
                    cached = key[0]
                    break
            for key in keys:
                if key[0] >= env.CACHE_MIN_TOKENS:
                    written[key] = t
            calls.append({"conversation": conv["id"], "call": j + 1, "at": t.isoformat(),
                          "prefix_sha256": prefix_sha(system), "system_tokens": len(enc(system)),
                          "input_tokens": int(stream.size), "cache_read_input_tokens": cached})
            t += timedelta(milliseconds=int(call.get("latency_ms") or 1000))
    n_in = sum(c["input_tokens"] for c in calls)
    n_cached = sum(c["cache_read_input_tokens"] for c in calls)
    return {"label": label, "tokeniser": name, "conversations": len(inputs), "calls": len(calls),
            "prefix_hashes": len({c["prefix_sha256"] for c in calls}),
            "first_prefix_sha256": calls[0]["prefix_sha256"] if calls else None,
            "calls_with_cache_reads": sum(1 for c in calls if c["cache_read_input_tokens"]),
            "cached_share": round(n_cached / n_in, 4) if n_in else 0.0,
            "input_tokens_per_conversation": round(n_in / len(inputs), 1) if inputs else 0.0,
            "cached_tokens_per_conversation": round(n_cached / len(inputs), 1) if inputs else 0.0,
            "calls_per_conversation": round(len(calls) / len(inputs), 3) if inputs else 0.0,
            "system_tokens": calls[0]["system_tokens"] if calls else 0,
            "placeholders": placeholders(template), "length_limit_words": length_limit(template),
            "rows": calls}


def candidate_prompt(pkg: str) -> tuple[Path, str, int | None]:
    """The package's prompt v14 and its max_output_tokens (from <pkg>/release.toml)."""
    import tomllib
    folder = env.package_dir(pkg)
    rel_path = folder / "release.toml"
    rel = tomllib.loads(rel_path.read_text(encoding="utf-8")) if rel_path.exists() else {}
    path = folder / (rel.get("prompt") or {}).get("file", "prompts/mitra-system-v14.txt")
    cap = (rel.get("request") or {}).get("max_output_tokens")
    return path, path.read_text(encoding="utf-8") if path.exists() else "", int(cap) if cap else None


def compare_prompts(pkg: str) -> dict[str, Any]:
    inputs = load_inputs()
    path, text, cap = candidate_prompt(pkg)
    out = {"v12": replay(data.prompt(12), inputs, "v12"), "v13": replay(data.prompt(13), inputs, "v13"),
           "v14": replay(text, inputs, f"v14 ({pkg})") if text else None}
    for v in out.values():
        if v:
            v.pop("rows")
    out["v14_max_output_tokens"] = cap
    out["v14_file"] = str(path.relative_to(env.LAB))
    return out


def table(rep: dict[str, Any]) -> str:
    cols = [k for k in ("v12", "v13", "v14") if rep.get(k)]
    first = rep[cols[0]]
    lines = [f"{first['conversations']} recorded conversations, {first['calls']} model calls, sent as on Saturday 9 "
             f"January 2027 from 20:00 IST; tokens counted with {first['tokeniser']}.", "",
             "| | " + " | ".join(rep[c]["label"] for c in cols) + " |", "|---|" + "---|" * len(cols)]
    rows = [("Distinct prefix hashes", lambda r: str(r["prefix_hashes"])),
            ("First prefix hash", lambda r: f"`{r['first_prefix_sha256']}`"),
            ("Calls with cache reads", lambda r: f"{r['calls_with_cache_reads']} of {r['calls']}"),
            ("Cached share of input tokens", lambda r: f"{r['cached_share']:.1%}"),
            ("Input tokens per conversation", lambda r: f"{r['input_tokens_per_conversation']:,.0f}"),
            ("System prompt tokens", lambda r: str(r["system_tokens"])),
            ("Placeholders", lambda r: ", ".join("{" + p + "}" for p in r["placeholders"]) or "none"),
            ("Word limit in the prompt", lambda r: str(r["length_limit_words"] or "none"))]
    for label, f in rows:
        lines.append(f"| {label} | " + " | ".join(f(rep[c]) for c in cols) + " |")
    if rep.get("v14"):
        lines.append(f"| max_output_tokens | none | none | {rep.get('v14_max_output_tokens') or 'none'} |")
    return "\n".join(lines)


# ================================================================================================ the projection
def recorded_profile() -> dict[str, dict[str, float]]:
    """Per-conversation tokens by prompt version from metrics-hourly.jsonl (hours in which only one version ran)."""
    acc: dict[int, dict[str, float]] = {}
    for h in data.hours():
        if len(h["prompt_versions"]) != 1:
            continue
        a = acc.setdefault(h["prompt_versions"][0], {"conv": 0, "calls": 0, "in": 0, "cached": 0, "out": 0, "usd": 0})
        a["conv"] += h["conversations"]
        a["calls"] += h["model_calls"]
        a["in"] += h["input_tokens"]
        a["cached"] += h["cache_read_input_tokens"]
        a["out"] += h["output_tokens"]
        a["usd"] += h["cost_usd"]
    return {f"v{v}": {"input": a["in"] / a["conv"], "cached": a["cached"] / a["conv"], "output": a["out"] / a["conv"],
                      "calls": a["calls"] / a["conv"], "per_1000": 1000 * a["usd"] / a["conv"]}
            for v, a in acc.items()}


def route() -> str:
    return cost.route_of(data.chat_spans(data.traces()[0])[0]["attributes"])


def projection(pkg: str, output_ratio: float | None) -> dict[str, Any]:
    """v14's cost per 1,000 conversations from the recorded v13 profile: inputs changed by the prompt's own length,
    v12's recorded cached share scaled by how well v14 caches in the replay relative to v12, and three output
    assumptions (v12's recorded length, v13's scaled by the measured v14/v13 ratio, and every call at the cap)."""
    prof = recorded_profile()
    rep = compare_prompts(pkg)
    if not rep.get("v14"):
        return {"available": False}
    r = route()
    v12, v13 = prof["v12"], prof["v13"]
    calls = v13["calls"]
    delta = (rep["v14"]["system_tokens"] - rep["v13"]["system_tokens"]) * calls
    inp = v13["input"] + delta
    rel = rep["v14"]["cached_share"] / rep["v12"]["cached_share"] if rep["v12"]["cached_share"] else 0.0
    share = min(1.0, (v12["cached"] / v12["input"]) * rel)
    cap = rep.get("v14_max_output_tokens")
    outs = {"v12_outputs": v12["output"]}
    if output_ratio:
        outs["measured_ratio"] = v13["output"] * output_ratio
    if cap:
        outs["cap_worst_case"] = cap * calls
    rows = {k: {"output_tokens_per_conversation": round(o, 1),
                "per_1000": round(cost.per_1000(r, inp, inp * share, o), 2)} for k, o in outs.items()}
    head = rows["v12_outputs"]                         # v14 restores v12's limit: v12's measured length is the base
    return {"available": True, "route": r, "prices_checked": cost.checked(), "recorded": {k: {kk: round(vv, 3)
            for kk, vv in v.items()} for k, v in prof.items()},
            "input_tokens_per_conversation": round(inp, 1), "system_token_delta_per_call":
            rep["v14"]["system_tokens"] - rep["v13"]["system_tokens"], "cached_share": round(share, 4),
            "replay_cached_share_vs_v12": round(rel, 3), "output_ratio": output_ratio, "rows": rows,
            "headline_per_1000": head["per_1000"], "v12_per_1000": round(v12["per_1000"], 2),
            "v13_per_1000": round(v13["per_1000"], 2)}


def projection_text(p: dict[str, Any]) -> str:
    if not p.get("available"):
        return "No prompt v14 in the package yet."
    rec = p["recorded"]
    labels = {"v12_outputs": "outputs as long as v12's recorded ones",
              "measured_ratio": f"v13's outputs scaled by the measured v14/v13 ratio ({p['output_ratio']})",
              "cap_worst_case": "every model call at the max_output_tokens cap"}
    lines = [f"From the recorded v13 profile ({rec['v13']['input']:,.0f} input tokens, {rec['v13']['calls']:.2f} model "
             f"calls and {rec['v13']['output']:.0f} output tokens per conversation), with v14's system prompt "
             f"{p['system_token_delta_per_call']:+d} tokens per call against v13's and a cached share of "
             f"{p['cached_share']:.1%} (v12's recorded {rec['v12']['cached'] / rec['v12']['input']:.1%}, times v14's "
             f"replay cache share relative to v12's, {p['replay_cached_share_vs_v12']}), priced for {p['route']} "
             f"(lab 2's table, checked {p['prices_checked']}):", "",
             "| Output assumption | Output tokens per conversation | USD per 1,000 conversations |", "|---|---|---|"]
    for k, row in p["rows"].items():
        lines.append(f"| {labels[k]} | {row['output_tokens_per_conversation']:,.0f} | {row['per_1000']:.2f} |")
    lines += ["", f"Recorded: v12 USD {p['v12_per_1000']:.2f} and v13 USD {p['v13_per_1000']:.2f} per 1,000 "
              f"conversations. Projection for v14: USD {p['headline_per_1000']:.2f}, with v12's recorded output length "
              "(v14 restores v12's 120-word limit, and production measured what the hosted model wrote under it); "
              "the local model's own length change gives a lower figure, and the cap bounds the worst case."]
    return "\n".join(lines)


def profile(name: str, template: str, cap: int | None, output_tokens: float | None = None,
            measured: str | None = None, inputs: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    """A prompt version's cost shape for the gate (see <pkg>/gate.py).

    `measured="v12"` or `"v13"`: that version's production numbers from metrics-hourly.jsonl, with the replay's
    prefix hashes. Otherwise a projection from the recorded v13 profile: inputs changed by the prompt's own length,
    v12's recorded cached share scaled by the candidate's replay cache share relative to v12's, and
    `output_tokens` per conversation (v12's recorded length when not given)."""
    inputs = inputs if inputs is not None else load_inputs()
    prof, r = recorded_profile(), route()
    rep = replay(template, inputs, name)
    out = {"name": name, "prefix_hashes": rep["prefix_hashes"], "calls": rep["calls"],
           "replay_cached_share": rep["cached_share"], "max_output_tokens": cap}
    if measured:
        p = prof[measured]
        return {**out, "cost_per_conversation": p["per_1000"] / 1000, "cached_share": p["cached"] / p["input"],
                "input_tokens_per_conversation": p["input"], "output_tokens_per_conversation": p["output"],
                "basis": f"{measured} as measured in production (metrics-hourly.jsonl)"}
    v12rep = replay(data.prompt(12), inputs, "v12")
    v13sys = replay(data.prompt(13), inputs[:1], "v13")["system_tokens"]
    inp = prof["v13"]["input"] + (rep["system_tokens"] - v13sys) * prof["v13"]["calls"]
    share = min(1.0, prof["v12"]["cached"] / prof["v12"]["input"] * rep["cached_share"] / v12rep["cached_share"])
    out_tokens = prof["v12"]["output"] if output_tokens is None else output_tokens
    return {**out, "cost_per_conversation": cost.call_cost(r, inp, inp * share, out_tokens), "cached_share": share,
            "input_tokens_per_conversation": inp, "output_tokens_per_conversation": out_tokens,
            "basis": "projected from the recorded v13 profile and the replay"
                     + ("" if output_tokens is not None else ", with v12's recorded output length (no eval run)")}


# ================================================================================================ capture
def capture(n: int = 20) -> None:
    """Maintainers: replay lab 11's recorded B6 golden runs through lab 11's own harness (its prompts, no change),
    keep each request's messages without the system prompt, and write `n` conversations, stratified by slice and
    chosen by a hash of their ids, to fixtures/chat-inputs.jsonl."""
    from . import mitra as M
    quota = {"answerable": 13, "hindi": 3, "hinglish": 3, "safety-critical": 1}
    cases = M.cases("golden")
    rank = lambda c: hashlib.sha256(f"replay|{c['id']}".encode()).hexdigest()  # noqa: E731
    chosen = []
    for sl, k in quota.items():
        chosen += sorted((c for c in cases if c["slice"] == sl), key=rank)[:k]
    chosen = sorted(chosen, key=lambda c: c["id"])[:n]
    rec = M.CapturingRecorder(env.M11 / "fixtures" / "model-calls.jsonl", "replay", prompts={})
    M.C.CACHE = env.M11 / ".cache"                       # lab 11 as it replays itself; a replay writes nothing
    lib = M.Library("replay")
    agent = M.A.Mitra(M.C.FINAL, lib, rec)
    out, tools = [], None
    for c in chosen:
        st = agent.run(c)
        caps = rec.captured.get(c["id"], [])
        history = caps[-1]["messages"][2:]
        docs, calls = [], []
        for cap in caps:
            msgs = cap["messages"]
            if msgs[2:] != history[:len(msgs) - 2]:
                raise SystemExit(f"{c['id']}: the history is not append-only; store every call in full instead")
            _, d = M.documents_of(msgs[0]["content"])
            if d not in docs:
                docs.append(d)
            calls.append({"documents": docs.index(d), "history": len(msgs) - 2, "latency_ms": cap["latency_ms"],
                          "recorded_input_tokens": cap["input_tokens"], "recorded_output_tokens": cap["output_tokens"]})
        tools = tools or [t["function"] for t in caps[0]["tools"]]
        out.append({"id": c["id"], "slice": c["slice"], "session": caps[0]["messages"][1]["content"],
                    "documents": docs, "history": history, "calls": calls,
                    "answer": next((e["text"] for e in reversed(st.events) if e["type"] == "assistant"), "")})
    doc = {"what": "Recorded chat inputs for the replay: every model call of 20 golden-set conversations without its "
                   "system prompt (session message, retrieved sections, history), and the tool definitions they sent",
           "source": f"lab 11's {M.C.FINAL.id} runs ({M.C.FINAL.name}) of these golden items with {M.C.MODEL} through "
                     "Ollama 0.40.25, recorded on 29 December 2026 (labs/m11-break-and-defend/fixtures), recovered by "
                     "replaying those recordings through lab 11's harness unchanged",
           "selection": "golden items that should be answered, by slice (13 answerable, 3 Hindi, 3 Hinglish, 1 "
                        "safety-critical), the smallest sha256('replay|' + id) in each",
           "tools": tools, "conversations": out}
    env.CHAT_INPUTS.parent.mkdir(parents=True, exist_ok=True)
    env.CHAT_INPUTS.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"written {env.CHAT_INPUTS.relative_to(env.LAB)}: {len(out)} conversations, "
          f"{sum(len(o['calls']) for o in out)} model calls")


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--pkg", choices=env.PACKAGES, default="solution")
    ap.add_argument("--prompt", help="replay one prompt file instead")
    ap.add_argument("--calls", action="store_true", help="with --prompt: list every call")
    ap.add_argument("--capture", action="store_true", help="maintainers: rebuild fixtures/chat-inputs.jsonl")
    a = ap.parse_args(argv)
    if a.capture:
        capture()
        return 0
    if a.prompt:
        r = replay(Path(a.prompt).read_text(encoding="utf-8"), label=Path(a.prompt).name)
        rows = r.pop("rows")
        print(json.dumps({k: v for k, v in r.items()}, indent=1))
        if a.calls:
            for c in rows:
                print(f"{c['conversation']} call {c['call']} at {c['at'][11:19]}: prefix {c['prefix_sha256']}, "
                      f"{c['input_tokens']:,} input tokens, {c['cache_read_input_tokens']:,} read from cache")
        return 0
    print(table(compare_prompts(a.pkg)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
