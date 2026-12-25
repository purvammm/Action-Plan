#!/usr/bin/env python3
"""Start a service several times; report the median time to the first HTTP 200 and the RSS at that moment.

   python3 startup.py RUNS LABEL -- command ...   (the script appends --server.port=PORT)
"""
import os, signal, socket, statistics, subprocess, sys, time, urllib.request

runs, label, cmd = int(sys.argv[1]), sys.argv[2], sys.argv[sys.argv.index("--") + 1:]

def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]

def rss_mb(pid):
    with open(f"/proc/{pid}/status") as f:
        return next(int(l.split()[1]) // 1024 for l in f if l.startswith("VmRSS"))

times, rss = [], []
for _ in range(runs):
    port = free_port()
    t0 = time.perf_counter()
    p = subprocess.Popen(cmd + [f"--server.port={port}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    while True:                                   # poll readiness every 5 ms, as a kubelet would (much less often)
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/actuator/health/readiness", timeout=1) as r:
                if r.status == 200:
                    break
        except OSError:
            time.sleep(0.005)
    times.append(time.perf_counter() - t0)
    rss.append(rss_mb(p.pid))
    p.send_signal(signal.SIGTERM)
    p.wait()
print(f"{label:<44} first 200 after {statistics.median(times):5.2f} s   RSS {statistics.median(rss):4d} MB")
