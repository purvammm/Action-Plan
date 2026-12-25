#!/usr/bin/env python3
"""A stand-in for an OpenTelemetry Collector: records each OTLP/HTTP request, then summarises them."""
import json, re, statistics, sys, time
from http.server import BaseHTTPRequestHandler, HTTPServer

if sys.argv[1] == "summary":                          # python3 receiver.py summary received.jsonl
    reqs = [json.loads(l) for l in open(sys.argv[2])]
    for path in ("/v1/metrics", "/v1/traces"):
        mine = [r for r in reqs if r["path"] == path]
        if not mine:
            print(f"{path}: nothing received")
            continue
        gaps = [b["t"] - a["t"] for a, b in zip(mine, mine[1:])][:-1]   # the last push is the shutdown flush
        every = f", one every {statistics.median(gaps):.1f} s" if gaps else ""
        print(f"{path}: {len(mine)} request{'s' if len(mine) > 1 else ''}{every}, Content-Type {mine[0]['type']}")
        print(f"  names inside the last one: {', '.join(mine[-1]['names'])}")
    sys.exit()

NAMES = rb"rasoi\.[a-z.]+|http\.server\.requests|http (?:get|post) /[a-z/]+"

class Otlp(BaseHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        names = sorted({n.decode() for n in re.findall(NAMES, body)})
        print(json.dumps({"t": time.monotonic(), "path": self.path, "type": self.headers["Content-Type"],
                          "bytes": len(body), "names": names}), flush=True)
        self.send_response(200)
        self.send_header("Content-Type", "application/x-protobuf")
        self.end_headers()

    def log_message(self, *args):
        pass

HTTPServer(("127.0.0.1", int(sys.argv[1])), Otlp).serve_forever()
