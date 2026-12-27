#!/usr/bin/env python3
"""rto-rpo.py: the RTO and RPO calculator of the KiranaLoop DR drill (Python 3.8 or newer, standard library only).

    python3 rto-rpo.py [DRILL_DIR] [--write] [--plan FILE] [--sustained N]

It reads the evidence that the drill scripts leave in DRILL_DIR (default ~/aws-course/m13-drill):
    probe.log                 probe.sh: one line per check (epoch seconds, IST time, kind, details)
    failure.json              fail-primary.sh: the failure time and what Hyderabad held at that moment
    failover.json             failover-orders.sh: when the orders were switched to ap-south-2
    failback.json             failback.sh: when Mumbai came back (optional)
    replication-latency.json  measure.sh: CloudWatch ReplicationLatency datapoints for kl-orders (optional)
and prints, for the orders (kl-orders) and for the storefront:
    RTO  from the first failed probe after the failure to the start of the first run of N successful probes in a
         row (N = 30 by default, so about 30 healthy seconds); 0 when no probe failed at all.
    RPO  the failure time minus the newest write such that it and every earlier acknowledged write had reached
         Hyderabad at the failure. Orders: the probe's acknowledged writes against the orders found in the replica.
         Storefront: the heartbeat versions found in the replica bucket, dated by their LastModified, which S3
         Replication copies from the source object (the time each version was written in Mumbai). For kl-orders the
         RPO to write down is the larger of that value and the highest ReplicationLatency in the five-minute period
         that holds the failure (DynamoDB aggregates the metric over five minutes), when CloudWatch has datapoints.
Durations are rounded up to whole seconds. With --write it also writes drill-result.json and, with --plan, the drill
record drill-record.md (the measured values, the evidence and the failback plan from FILE) into DRILL_DIR.
"""
import argparse
import json
import math
import os
import sys
from datetime import datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))
PRIMARY, RECOVERY = 'ap-south-1', 'ap-south-2'
# KiranaLoop's targets from lesson 13.2 (seconds)
TARGETS = {'orders': {'rpo': 15 * 60, 'rto': 60 * 60}, 'storefront': {'rpo': 24 * 3600, 'rto': 15 * 60}}


def ist(t, ms=False):
    s = datetime.fromtimestamp(t, IST).strftime('%H:%M:%S.%f')
    return s[:12] if ms else s[:8]


def hms(seconds):
    if seconds is None:
        return 'not measured'
    return str(timedelta(seconds=math.ceil(round(seconds, 3))))


def target_text(seconds):
    return '1 day' if seconds == 86400 else hms(seconds)


def read_json(folder, name, required=True):
    path = os.path.join(folder, name)
    if not os.path.exists(path):
        if required:
            sys.exit(f'rto-rpo.py: {path} is missing; run the drill scripts in order (probe, fail-primary, failover-orders).')
        return None
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def read_log(path):
    """Parse probe.log. Lines starting with # are comments (the sample data uses them for its label)."""
    log = {'web': [], 'order': [], 'beat': [], 'first': None, 'last': None, 'lines': 0}
    with open(path, encoding='utf-8') as f:
        for raw in f:
            line = raw.strip()
            if not line or line.startswith('#'):
                continue
            p = line.split()
            t, kind = float(p[0]), p[2]
            log['lines'] += 1
            log['first'] = t if log['first'] is None else log['first']
            log['last'] = t
            if kind == 'web':         # web <code> <origin> beat=<n> <seconds>s
                log['web'].append({'t': t, 'ok': p[3] == '200', 'code': p[3], 'origin': p[4], 'beat': p[5].split('=', 1)[1]})
            elif kind == 'order':     # order <region> ok|fail <id> seq=<n> [reason]
                log['order'].append({'t': t, 'region': p[3], 'ok': p[4] == 'ok', 'id': p[5],
                                     'seq': int(p[6].split('=', 1)[1]), 'reason': ' '.join(p[7:])})
            elif kind == 'beat':      # beat ok seq=<n> version=<id> | beat fail seq=<n> <reason>
                log['beat'].append({'t': t, 'ok': p[3] == 'ok', 'seq': int(p[4].split('=', 1)[1]),
                                    'version': p[5].split('=', 1)[1] if p[3] == 'ok' else None})
    return log


def rto(events, start, sustained):
    """First failed event at or after start, then the first run of `sustained` successes after it."""
    after = [e for e in events if e['t'] >= start]
    first_fail = next((e for e in after if not e['ok']), None)
    if first_fail is None:
        return {'seconds': 0.0, 'firstFailed': None, 'sustainedFrom': None, 'failed': 0}
    failed = sum(1 for e in after if not e['ok'])
    run, run_start = 0, None
    for e in after:
        if e['t'] <= first_fail['t']:
            continue
        if e['ok']:
            run_start = e if run == 0 else run_start
            run += 1
            if run == sustained:
                return {'seconds': run_start['t'] - first_fail['t'], 'firstFailed': first_fail['t'],
                        'sustainedFrom': run_start['t'], 'failed': failed}
        else:
            run = 0
    return {'seconds': None, 'firstFailed': first_fail['t'], 'sustainedFrom': None, 'failed': failed}


def seq_of(order_id):
    return int(order_id.rsplit('-', 1)[1]) - 900000


def orders_rpo(log, failure, latency):
    t0 = failure['failedAt']
    acked = [o for o in log['order'] if o['ok'] and o['region'] == PRIMARY and o['t'] < t0]
    present = set(failure.get('ordersInReplica') or [])
    out = {'acknowledged': len(acked), 'lost': [], 'newestSafe': None, 'newestSafeAt': None, 'snapshotSeconds': None,
           'replicationLatencyMaxMs': None, 'seconds': None}
    if acked and present:
        oldest_seen = min(seq_of(i) for i in present)   # the snapshot holds the newest orders only
        candidates = [o for o in acked if o['seq'] >= oldest_seen]
        missing = [o for o in candidates if o['id'] not in present]
        first_missing = missing[0]['seq'] if missing else None
        safe = [o for o in acked if first_missing is None or o['seq'] < first_missing]
        out['lost'] = [o['id'] for o in missing]
        if safe:
            out['newestSafe'], out['newestSafeAt'] = safe[-1]['id'], safe[-1]['t']
            out['snapshotSeconds'] = t0 - safe[-1]['t']
    # Datapoints cover five minutes from their timestamp: keep the one whose period holds the failure
    points = [p for p in ((latency or {}).get('toRecovery') or {}).get('Datapoints', [])
              if t0 - 300 < datetime.fromisoformat(p['Timestamp'].replace('Z', '+00:00')).timestamp() <= t0]
    if points:
        out['replicationLatencyMaxMs'] = max(p['Maximum'] for p in points)
    candidates = [v for v in (out['snapshotSeconds'], (out['replicationLatencyMaxMs'] or 0) / 1000 if points else None) if v is not None]
    out['seconds'] = max(candidates) if candidates else None
    return out


def storefront_rpo(log, failure):
    t0 = failure['failedAt']
    acked = [b for b in log['beat'] if b['ok'] and b['t'] < t0]
    replica = {v['versionId']: v['lastModified'] for v in failure.get('heartbeatVersionsInReplica') or []}
    out = {'acknowledged': len(acked), 'inReplica': len(replica), 'lost': [], 'newestSafeSeq': None,
           'newestSafeWritten': None, 'seconds': None}
    first = next((i for i, b in enumerate(acked) if b['version'] in replica), None)
    if first is None:
        return out
    candidates = acked[first:]                 # heartbeats written before the replication rule never replicate
    missing = [b for b in candidates if b['version'] not in replica]
    first_missing = missing[0]['seq'] if missing else None
    safe = [b for b in candidates if first_missing is None or b['seq'] < first_missing]
    newest = safe[-1]
    written = datetime.fromisoformat(replica[newest['version']].replace('Z', '+00:00')).timestamp()
    out.update(lost=[b['seq'] for b in missing], newestSafeSeq=newest['seq'], newestSafeWritten=written,
               seconds=max(0.0, t0 - written))
    return out


def verdict(seconds, target):
    if seconds is None:
        return 'NOT MEASURED'
    return 'met' if math.ceil(round(seconds, 3)) <= target else 'MISSED'


def main():
    ap = argparse.ArgumentParser(description='RTO and RPO of the KiranaLoop DR drill')
    ap.add_argument('folder', nargs='?', default=os.path.expanduser('~/aws-course/m13-drill'))
    ap.add_argument('--write', action='store_true', help='write drill-result.json (and drill-record.md with --plan)')
    ap.add_argument('--plan', help='failback plan (Markdown) to include in drill-record.md')
    ap.add_argument('--sustained', type=int, default=int(os.environ.get('SUSTAINED', '30')))
    a = ap.parse_args()
    folder = a.folder
    log = read_log(os.path.join(folder, 'probe.log'))
    failure = read_json(folder, 'failure.json')
    failover = read_json(folder, 'failover.json')
    failback = read_json(folder, 'failback.json', required=False)
    latency = read_json(folder, 'replication-latency.json', required=False)
    sample = failure.get('sample')
    t0, t_web, t_switch = failure['failedAt'], failure.get('webDeniedAt', failure['failedAt']), failover['ordersSwitchedAt']

    o_rto = rto(log['order'], t0, a.sustained)
    o_rpo = orders_rpo(log, failure, latency)
    w_rto = rto(log['web'], t_web, a.sustained)
    w_rpo = storefront_rpo(log, failure)
    from_hyd = next((e for e in log['web'] if e['t'] >= t_web and e['origin'] == 'hyderabad'), None)
    rec_writes = [o for o in log['order'] if o['ok'] and o['region'] == RECOVERY]

    if sample:
        print(f'SAMPLE DATA: {sample}')
    print(f"Drill of {datetime.fromtimestamp(log['first'], IST):%d %b %Y}: {log['lines']} probe lines from {ist(log['first'])} to {ist(log['last'])} IST")
    print(f'  failure        {ist(t0, True)}  Mumbai cut off (fail-primary.sh)')
    print(f'  failover       {ist(t_switch, True)}  orders switched to {RECOVERY}, {t_switch - t0:.1f} s after the failure (decision time)')
    if failback:
        print(f"  failback       {ist(failback['ordersBackAt'], True)}  orders back in {PRIMARY}; {failback['ordersWrittenInRecovery']} orders written in {RECOVERY} all found in {PRIMARY}")
    print()
    tg = TARGETS
    print('Orders (kl-orders)')
    if o_rto['firstFailed'] is None:
        print(f"  RTO  {hms(o_rto['seconds'])}  target {target_text(tg['orders']['rto'])}  {verdict(o_rto['seconds'], tg['orders']['rto'])}: no write failed")
    else:
        until = ist(o_rto['sustainedFrom'], True) if o_rto['sustainedFrom'] else 'never'
        print(f"  RTO  {hms(o_rto['seconds'])}  target {target_text(tg['orders']['rto'])}  {verdict(o_rto['seconds'], tg['orders']['rto'])}: first failed write {ist(o_rto['firstFailed'], True)}, {a.sustained} successful writes in a row from {until} ({o_rto['failed']} failed writes, {len(rec_writes)} written in {RECOVERY})")
    lost = ', '.join(o_rpo['lost']) or 'none'
    safe = f"{o_rpo['newestSafe']} at {ist(o_rpo['newestSafeAt'], True)}" if o_rpo['newestSafe'] else 'none'
    print(f"  RPO  {hms(o_rpo['seconds'])}  target {target_text(tg['orders']['rpo'])}  {verdict(o_rpo['seconds'], tg['orders']['rpo'])}: newest write that Hyderabad held with every earlier one: {safe}; lost (acknowledged in Mumbai, not in Hyderabad): {lost}")
    if o_rpo['replicationLatencyMaxMs'] is None:
        why = 'no file' if latency is None else (latency.get('note') or 'no datapoints for the five-minute period of the failure')
        print(f'       ReplicationLatency {PRIMARY} -> {RECOVERY}: {why}')
    else:
        print(f"       ReplicationLatency {PRIMARY} -> {RECOVERY}, highest in the five-minute period of the failure: {o_rpo['replicationLatencyMaxMs']:.0f} ms")
    print('Storefront (CloudFront origin group)')
    hyd = f'; answered from Hyderabad from {ist(from_hyd["t"], True)}' if from_hyd else '; Hyderabad never answered'
    if w_rto['firstFailed'] is None:
        print(f"  RTO  {hms(w_rto['seconds'])}  target {target_text(tg['storefront']['rto'])}  {verdict(w_rto['seconds'], tg['storefront']['rto'])}: no failed request{hyd}")
    else:
        until = ist(w_rto['sustainedFrom'], True) if w_rto['sustainedFrom'] else 'never'
        print(f"  RTO  {hms(w_rto['seconds'])}  target {target_text(tg['storefront']['rto'])}  {verdict(w_rto['seconds'], tg['storefront']['rto'])}: first failed request {ist(w_rto['firstFailed'], True)}, {a.sustained} answers in a row from {until}{hyd}")
    if w_rpo['newestSafeSeq'] is None:
        print(f"  RPO  not measured: no heartbeat written before the failure was in the replica bucket")
    else:
        lost_b = ', '.join(str(s) for s in w_rpo['lost']) or 'none'
        print(f"  RPO  {hms(w_rpo['seconds'])}  target {target_text(tg['storefront']['rpo'])}  {verdict(w_rpo['seconds'], tg['storefront']['rpo'])}: newest heartbeat in the replica with every earlier one: seq {w_rpo['newestSafeSeq']}, written {ist(w_rpo['newestSafeWritten'])} (its LastModified); missing: {lost_b}")

    result = {
        'sample': sample, 'probe': {'from': log['first'], 'to': log['last'], 'lines': log['lines']},
        'failedAt': t0, 'ordersSwitchedAt': t_switch, 'ordersBackAt': (failback or {}).get('ordersBackAt'), 'sustained': a.sustained,
        'orders': {'rto': dict(o_rto, display=hms(o_rto['seconds']), target=tg['orders']['rto']),
                   'rpo': dict(o_rpo, display=hms(o_rpo['seconds']), target=tg['orders']['rpo'])},
        'storefront': {'rto': dict(w_rto, display=hms(w_rto['seconds']), target=tg['storefront']['rto']),
                       'rpo': dict(w_rpo, display=hms(w_rpo['seconds']), target=tg['storefront']['rpo'])}}
    if not a.write:
        return
    with open(os.path.join(folder, 'drill-result.json'), 'w', encoding='utf-8') as f:
        json.dump(result, f, indent=1)
    print(f'\nwrote {os.path.join(folder, "drill-result.json")}')
    if a.plan:
        write_record(folder, a, result, log, failure, failback, o_rto, o_rpo, w_rto, w_rpo, from_hyd, rec_writes)


def write_record(folder, a, r, log, failure, failback, o_rto, o_rpo, w_rto, w_rpo, from_hyd, rec_writes):
    with open(a.plan, encoding='utf-8') as f:
        plan = f.read().strip()
    tg, t0 = TARGETS, r['failedAt']
    row = lambda name, k, comp: f"| {name} | {target_text(tg[k]['rpo'])} | {comp['rpo']['display']} | {target_text(tg[k]['rto'])} | {comp['rto']['display']} | {'yes' if verdict(comp['rpo']['seconds'], tg[k]['rpo']) == 'met' and verdict(comp['rto']['seconds'], tg[k]['rto']) == 'met' else 'no'} |"
    lat = (f"highest ReplicationLatency {PRIMARY} to {RECOVERY} in the five-minute period of the failure: {o_rpo['replicationLatencyMaxMs']:.0f} ms"
           if o_rpo['replicationLatencyMaxMs'] is not None else 'CloudWatch had no ReplicationLatency datapoints for that window')
    o_rto_ev = ('no write failed' if o_rto['firstFailed'] is None else
                f"first failed write {ist(o_rto['firstFailed'], True)}, {a.sustained} successful writes in a row from "
                f"{ist(o_rto['sustainedFrom'], True) if o_rto['sustainedFrom'] else 'never'}; {o_rto['failed']} writes failed, {len(rec_writes)} were written in {RECOVERY}")
    w_rto_ev = ('no request failed' if w_rto['firstFailed'] is None else
                f"first failed request {ist(w_rto['firstFailed'], True)}, {a.sustained} answers in a row from "
                f"{ist(w_rto['sustainedFrom'], True) if w_rto['sustainedFrom'] else 'never'}")
    w_rto_ev += f"; Hyderabad answered from {ist(from_hyd['t'], True)}" if from_hyd else '; Hyderabad never answered'
    w_rpo_ev = ('no heartbeat had reached the replica' if w_rpo['newestSafeSeq'] is None else
                f"newest heartbeat in the replica with every earlier one: seq {w_rpo['newestSafeSeq']}, written {ist(w_rpo['newestSafeWritten'])} "
                f"(the LastModified that S3 Replication keeps); {len(w_rpo['lost'])} heartbeat(s) missing")
    lines = [
        f"# KiranaLoop DR drill record, {datetime.fromtimestamp(log['first'], IST):%d %B %Y}",
        '',
        *([f"**Sample data:** {r['sample']}", ''] if r['sample'] else []),
        f"Measured values written by rto-rpo.py from the evidence in `{folder}`; do not edit them (verify.sh compares them with drill-result.json).",
        '',
        '| Item | Value |', '|---|---|',
        f'| Primary and recovery Regions | {PRIMARY} (Mumbai), {RECOVERY} (Hyderabad) |',
        f"| How Mumbai was lost | a bucket policy deny for CloudFront on {failure.get('primaryBucket', 'the storefront bucket')}; the probe's calls to {PRIMARY} sent to a closed local port |",
        f"| Probe | {ist(log['first'])} to {ist(log['last'])} IST: {len(log['web'])} storefront checks, {len(log['order'])} order writes, {len(log['beat'])} heartbeats |",
        f'| Failure | {ist(t0, True)} IST |',
        f"| Orders switched to {RECOVERY} | {ist(r['ordersSwitchedAt'], True)} IST, {r['ordersSwitchedAt'] - t0:.1f} s after the failure |",
        f"| Failback | {ist(failback['ordersBackAt'], True) + ' IST' if failback else 'not done yet'} |",
        '',
        '## Measured RTO and RPO', '',
        '| Component | RPO target | RPO measured | RTO target | RTO measured | Both met |', '|---|---|---|---|---|---|',
        row('Orders (kl-orders)', 'orders', r['orders']),
        row('Storefront (CloudFront origin group)', 'storefront', r['storefront']),
        '',
        f'- **Orders RTO:** {o_rto_ev}.',
        f"- **Orders RPO:** newest write that Hyderabad held with every earlier one: {o_rpo['newestSafe'] or 'none'}; "
        f"lost (acknowledged in Mumbai, not in Hyderabad at the failure): {', '.join(o_rpo['lost']) or 'none'}; {lat}.",
        f'- **Storefront RTO:** {w_rto_ev}.',
        f'- **Storefront RPO:** {w_rpo_ev}.',
        '',
        plan,
        '']
    with open(os.path.join(folder, 'drill-record.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
    print(f"wrote {os.path.join(folder, 'drill-record.md')} with the failback plan from {a.plan}")


if __name__ == '__main__':
    main()
