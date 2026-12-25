# Rebuilds each trace from the SPAN| lines that the three services printed, parents before children.
import sys
from collections import defaultdict

spans = {}
for path in sys.argv[1:]:
    for line in open(path, encoding='utf-8'):
        if line.startswith('SPAN|'):
            _, service, trace, span, parent, kind, name, start = line.rstrip('\n').split('|')
            spans[span] = dict(service=service, trace=trace, parent=parent, kind=kind, name=name, start=int(start))

by_trace = defaultdict(list)
for span_id, s in spans.items():
    by_trace[s['trace']].append(span_id)

for trace, ids in sorted(by_trace.items(), key=lambda t: min(spans[i]['start'] for i in t[1])):
    children = defaultdict(list)
    roots = []
    for i in ids:
        (children[spans[i]['parent']] if spans[i]['parent'] in spans else roots).append(i)
    n, k = len(ids), len({spans[i]['service'] for i in ids})
    print(f"trace {trace}: {n} span{'s' if n != 1 else ''} from {k} service{'s' if k != 1 else ''}")
    def walk(i, depth):
        s = spans[i]
        print(f"  {'  ' * depth}{s['service']:<21} {s['kind']:<9} {s['name']}")
        for c in sorted(children[i], key=lambda c: spans[c]['start']):
            walk(c, depth + 1)
    for r in sorted(roots, key=lambda r: spans[r]['start']):
        walk(r, 0)
