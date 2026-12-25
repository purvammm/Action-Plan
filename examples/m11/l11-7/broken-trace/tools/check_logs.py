# For each order: how many log lines carry a trace ID, how many distinct trace IDs, and whether spans were exported.
import re, sys

lines, exported, untraced = [], set(), {}
for path in sys.argv[1:]:
    for line in open(path, encoding='utf-8'):
        if line.startswith('SPAN|'):
            exported.add(line.split('|')[2])
            continue
        order = re.search(r'(RR-[A-Z]{3}-2027-\d{6})', line)
        if not order or not re.search(r'placing|reserving stock|sending SMS', line):
            continue
        m = re.search(r'\[([0-9a-f]{32})-[0-9a-f]{16}\]', line)
        if m:
            lines.append((order.group(1), m.group(1)))
        else:
            untraced[order.group(1)] = untraced.get(order.group(1), 0) + 1

for order in sorted({o for o, _ in lines} | set(untraced)):
    traces = sorted({t for o, t in lines if o == order})
    print(f"  {order}: {len([1 for o, _ in lines if o == order])} log lines with a trace ID, "
          f"{untraced.get(order, 0)} without, {len(traces)} distinct trace IDs, "
          f"exported: {sum(1 for t in traces if t in exported)} of them")
