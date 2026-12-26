"""trace-waterfall.py: draws one X-Ray trace as a waterfall, from what `aws xray batch-get-traces --output json`
prints (read from standard input). Python 3 standard library only.

  aws xray batch-get-traces --trace-ids "$TRACE_ID" --output json | python3 trace-waterfall.py
  ... | python3 trace-waterfall.py --slow-ms 2900   also exit 1 unless a span below the trace's first one took 2,900 ms

Each row is a segment or a subsegment: when it started (milliseconds after the trace began), how long it took, and a
bar with one # per 100 ms. Children are indented under their parents: a segment whose parent_id is a subsegment of
another service (kl-order-saga under the StartExecution call, for example) appears under that subsegment. Inferred
segments, the copies X-Ray makes of AWS calls it only saw from the caller's side, are left out.
"""
import argparse
import json
import sys


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--slow-ms", type=float, help="exit 1 unless a span below the first one took this long")
    args = parser.parse_args()
    traces = json.load(sys.stdin).get("Traces") or []
    if not traces or not traces[0].get("Segments"):
        print("no trace found yet (X-Ray shows a trace up to a minute after its last segment arrives)")
        return 2
    segments = [json.loads(s["Document"]) for s in traces[0]["Segments"]]
    segments = [s for s in segments if not s.get("inferred")]

    nodes = {}
    def index(node):
        nodes[node["id"]] = node
        for child in node.get("subsegments", []):
            index(child)
    for segment in segments:
        index(segment)
    hanging = {}                      # segments of other services, by the ID of the span they belong under
    roots = []
    for segment in segments:
        parent = segment.get("parent_id")
        if parent in nodes:
            hanging.setdefault(parent, []).append(segment)
        else:
            roots.append(segment)

    rows = []
    def walk(node, path):
        end = node.get("end_time", node["start_time"])
        rows.append({"start": node["start_time"], "depth": len(path), "name": node["name"],
                     "path": " > ".join(path + [node["name"]]), "ms": (end - node["start_time"]) * 1000,
                     "fault": node.get("fault"), "error": node.get("error")})
        children = list(node.get("subsegments", [])) + hanging.get(node["id"], [])
        for child in sorted(children, key=lambda c: c["start_time"]):
            walk(child, path + [node["name"]])
    for root in sorted(roots, key=lambda r: r["start_time"]):
        walk(root, [])

    t0 = min(r["start"] for r in rows)
    print(f"trace {traces[0]['Id']}: {len(rows)} spans, one # = 100 ms")
    print(f"{'span':<36}{'starts':>8}{'takes':>9}")
    for r in rows:
        flag = "  fault" if r["fault"] else ("  error" if r["error"] else "")
        print(f"{'  ' * r['depth'] + r['name']:<36}{(r['start'] - t0) * 1000:>6.0f}ms{r['ms']:>7.0f}ms  "
              + "#" * max(1, round(r["ms"] / 100)) + flag)

    if args.slow_ms is not None:
        first = rows[0]
        slow = [r for r in rows[1:] if r["ms"] >= args.slow_ms]
        if not slow:
            print(f"no span below {first['name']} took {args.slow_ms:.0f} ms or more")
            return 1
        deepest = max(slow, key=lambda r: (r["depth"], r["ms"]))
        print(f"slow span: {deepest['path']} took {deepest['ms']:.0f} ms; {first['name']} itself took {first['ms']:.0f} ms")
    return 0


if __name__ == "__main__":
    sys.exit(main())
