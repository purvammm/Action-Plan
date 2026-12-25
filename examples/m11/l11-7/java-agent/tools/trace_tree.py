# Rebuilds each trace from the OTLP JSON lines that the agents' logging-otlp exporter printed.
import json, sys
from collections import defaultdict

KINDS = {0: 'UNSPECIFIED', 1: 'INTERNAL', 2: 'SERVER', 3: 'CLIENT', 4: 'PRODUCER', 5: 'CONSUMER'}
KINDS.update({'SPAN_KIND_' + v: v for v in KINDS.values()})

def resource_spans(obj):
    if 'resourceSpans' in obj:
        yield from obj['resourceSpans']
    elif 'scopeSpans' in obj:
        yield obj

spans = {}
for path in sys.argv[1:]:
    for line in open(path, encoding='utf-8'):
        start = line.find('{"')
        if start < 0 or 'Span' not in line:
            continue
        try:
            obj = json.loads(line[start:])
        except ValueError:
            continue
        for rs in resource_spans(obj):
            attrs = {a['key']: a['value'].get('stringValue') for a in rs.get('resource', {}).get('attributes', [])}
            for ss in rs.get('scopeSpans', []):
                for s in ss.get('spans', []):
                    spans[s['spanId']] = dict(service=attrs.get('service.name'), trace=s['traceId'], parent=s.get('parentSpanId', ''),
                                              kind=KINDS.get(s.get('kind'), str(s.get('kind'))), name=s['name'],
                                              start=int(s['startTimeUnixNano']), scope=ss.get('scope', {}).get('name', ''))

by_trace = defaultdict(list)
for span_id, s in spans.items():
    by_trace[s['trace']].append(span_id)

for trace, ids in sorted(by_trace.items(), key=lambda t: min(spans[i]['start'] for i in t[1])):
    children = defaultdict(list)
    roots = []
    for i in ids:
        (children[spans[i]['parent']] if spans[i]['parent'] in spans else roots).append(i)
    print(f"trace {trace}: {len(ids)} spans from {len({spans[i]['service'] for i in ids})} services")
    def walk(i, depth):
        s = spans[i]
        print(f"  {'  ' * depth}{s['service']:<21} {s['kind']:<9} {s['name']:<28} {s['scope']}")
        for c in sorted(children[i], key=lambda c: spans[c]['start']):
            walk(c, depth + 1)
    for r in sorted(roots, key=lambda r: spans[r]['start']):
        walk(r, 0)
