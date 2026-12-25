"""Reads the evidence an on-call engineer would read: two HikariCP timers and a thread dump."""
import json, re, sys, urllib.request

def timer(port, name, note):
    with urllib.request.urlopen(f"http://localhost:{port}/actuator/metrics/{name}") as r:
        m = {x["statistic"]: x["value"] for x in json.load(r)["measurements"]}
    mean = m["TOTAL_TIME"] / m["COUNT"] * 1000 if m["COUNT"] else 0
    ms = lambda v: f"{v:5.1f} ms" if v >= 1 else "   <1 ms"
    print(f"  {name:<29} mean {ms(mean)}, max {ms(m['MAX'] * 1000)}   ({note})")

def dump(path):
    threads = open(path).read().split("\n\n")
    paysetu = [t for t in threads if "PaySetuClient.collect" in t]
    in_tx = [t for t in paysetu if "TransactionInterceptor" in t]
    waiting = [t for t in threads if "HikariPool.getConnection" in t]
    print(f"  {len(paysetu)} threads in PaySetuClient.collect, {len(in_tx)} of them inside a transaction (holding a connection)")
    print(f"  {len(waiting)} threads in HikariPool.getConnection (waiting for a connection)")
    keep = re.compile(r"HikariPool\.getConnection|TransactionManager\.doBegin|TransactionInterceptor\.invoke|in\.rasoirush\.order\.(?!.*CGLIB)")
    for title, group in (("a waiting thread", waiting), ("a thread holding a connection", in_tx)):
        if group:
            print(f"  {title}, frames from HikariCP, the transaction proxy and order-service only:")
            for line in group[0].splitlines():
                if line.strip().startswith("at ") and keep.search(line):
                    print("    " + line.strip())

if __name__ == "__main__":
    if sys.argv[1] == "metrics":
        timer(sys.argv[2], "hikaricp.connections.usage", "how long a connection is held")
        timer(sys.argv[2], "hikaricp.connections.acquire", "how long a request waits for one")
    else:
        dump(sys.argv[2])
