# For each order: the trace IDs in the three services' log lines, and whether spans were exported for it.
import re, sys

lines, exported = [], set()
for path in sys.argv[1:]:
    for line in open(path, encoding='utf-8'):
        if line.startswith('SPAN|'):
            exported.add(line.split('|')[2])
        m = re.search(r'\[([0-9a-f]{32})-[0-9a-f]{16}\].*(RR-[A-Z]{3}-2027-\d{6})', line)
        if m:
            lines.append((m.group(2), m.group(1)))

for order in sorted({o for o, _ in lines}):
    traces = {t for o, t in lines if o == order}
    t = next(iter(traces))
    print(f"  {order}: {len([1 for o, _ in lines if o == order])} log lines, {len(traces)} trace ID, "
          f"spans exported: {'yes' if t in exported else 'no'}")
