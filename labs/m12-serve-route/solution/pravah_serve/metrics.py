"""Serving metrics from recorded requests: time to first token, inter-token latency, time per output token,
throughput and request latency percentiles (lesson 12.5's definitions, the same as vLLM's benchmark tool).

For one streamed request the client records when it was sent, when each content chunk arrived (llama-server and
vLLM send one token per chunk) and the token counts from the final usage chunk:

- TTFT: first content chunk minus send time. Queueing, prefill and the first decode step are all inside it.
- ITL: the gaps between consecutive content chunks, pooled over all requests (every gap counts once).
- TPOT: per request, (end-to-end latency - TTFT) / (output tokens - 1): the decode speed one user sees.
- Throughput: output tokens of all requests divided by the wall-clock time of the run (the server's total), and
  requests per second.
- Latency: end-to-end time of each request, p50, p95 and p99.

Percentiles are linear interpolation between order statistics (numpy's default). With n requests, p99 rests on
the slowest n/100 of them, which is why a level needs hundreds of requests before its p99 means anything.
"""
from __future__ import annotations

from typing import Any

import numpy as np

QS = (50, 95, 99)


def percentiles(values: list[float], qs: tuple[int, ...] = QS) -> dict[str, float]:
    """{"p50": ..., "p95": ..., "p99": ...} with numpy's linear interpolation; NaN for an empty list."""
    if not values:
        return {f"p{q}": float("nan") for q in qs}
    arr = np.asarray(values, dtype=float)
    return {f"p{q}": float(np.percentile(arr, q)) for q in qs}


def request_metrics(rec: dict[str, Any]) -> dict[str, Any]:
    """TTFT, TPOT and the inter-token gaps (all in ms) of one recorded request.

    `rec` holds `sent` (seconds, the client's clock), `chunks` (arrival times of the content chunks, same clock),
    `done` (the end of the response) and `n_output_tokens`. TPOT is None for a reply of one token."""
    chunks = rec["chunks"]
    if not chunks:
        return {"ttft_ms": None, "tpot_ms": None, "itl_ms": [], "e2e_ms": (rec["done"] - rec["sent"]) * 1000}
    ttft = (chunks[0] - rec["sent"]) * 1000
    e2e = (rec["done"] - rec["sent"]) * 1000
    gaps = [(b - a) * 1000 for a, b in zip(chunks, chunks[1:])]
    n = rec.get("n_output_tokens") or len(chunks)
    tpot = (e2e - ttft) / (n - 1) if n > 1 else None
    return {"ttft_ms": ttft, "tpot_ms": tpot, "itl_ms": gaps, "e2e_ms": e2e}


def summarise(recs: list[dict[str, Any]], wall_seconds: float) -> dict[str, Any]:
    """Every number of one concurrency level. Failed requests count in `errors` and nowhere else."""
    ok = [r for r in recs if not r.get("error")]
    m = [request_metrics(r) for r in ok]
    ttft = [x["ttft_ms"] for x in m if x["ttft_ms"] is not None]
    tpot = [x["tpot_ms"] for x in m if x["tpot_ms"] is not None]
    itl = [g for x in m for g in x["itl_ms"]]
    e2e = [x["e2e_ms"] for x in m]
    out_tokens = sum(r.get("n_output_tokens") or 0 for r in ok)
    prompt_tokens = sum(r.get("n_prompt_tokens") or 0 for r in ok)
    cached = sum(r.get("n_cached_tokens") or 0 for r in ok)
    return {
        "requests": len(recs), "errors": len(recs) - len(ok), "wall_s": wall_seconds,
        "requests_per_s": len(ok) / wall_seconds if wall_seconds else float("nan"),
        "output_tokens_per_s": out_tokens / wall_seconds if wall_seconds else float("nan"),
        "ttft_ms": {**percentiles(ttft), "mean": float(np.mean(ttft)) if ttft else float("nan")},
        "itl_ms": {**percentiles(itl), "mean": float(np.mean(itl)) if itl else float("nan")},
        "tpot_ms": {**percentiles(tpot), "mean": float(np.mean(tpot)) if tpot else float("nan")},
        "e2e_ms": {**percentiles(e2e), "mean": float(np.mean(e2e)) if e2e else float("nan")},
        "user_tokens_per_s_p50": float(np.median([1000 / t for t in tpot])) if tpot else float("nan"),
        "prompt_tokens_mean": prompt_tokens / len(ok) if ok else float("nan"),
        "output_tokens_mean": out_tokens / len(ok) if ok else float("nan"),
        "cached_prompt_share": cached / prompt_tokens if prompt_tokens else float("nan"),
    }
