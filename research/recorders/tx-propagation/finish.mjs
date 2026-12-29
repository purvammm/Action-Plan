// Merges the raw runs of PropagationApp, replaces volatile identities with stable ordinals,
// attaches the source snippets each scenario ran, and writes the recording.
//
//   node finish.mjs OUT_FILE COMMITTED_FILE RAW_FILE...
//
// Volatile values and their replacements (numbered by first appearance within a scenario, so the
// same number always means the same object):
//   SessionImpl(1424392446<open>)            -> SessionImpl(#1<open>)        (an EntityManager)
//   HibernateConnectionHandle@5e5d40ec       -> HibernateConnectionHandle@#1
//   HikariProxyConnection@541721252          -> HikariProxyConnection@#1
//   org.postgresql.jdbc.PgConnection@4777f71e -> org.postgresql.jdbc.PgConnection@#1
//   PostgreSQL backend PID (pg_backend_pid)  -> conn 1, 2, ...                 (a physical connection)
import fs from 'node:fs';
import path from 'node:path';

const [outFile, committedFile, ...rawFiles] = process.argv.slice(2);
const here = path.dirname(new URL(import.meta.url).pathname);
const raws = rawFiles.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));

const ORDER = ['required-joins', 'required-inner-fails', 'requires-new-inner-fails', 'requires-new-outer-fails', 'self-invocation', 'checked-default', 'checked-rollback-for', 'nested-jpa', 'nested-jpa-allowed', 'nested-jdbc'];
const SNIPPETS = {
  'required-joins': ['required-joins', 'loyalty'],
  'required-inner-fails': ['required-inner-fails', 'loyalty'],
  'requires-new-inner-fails': ['requires-new-inner-fails', 'audit'],
  'requires-new-outer-fails': ['requires-new-outer-fails', 'audit'],
  'self-invocation': ['self-invocation'],
  'checked-default': ['checked-default'],
  'checked-rollback-for': ['checked-rollback-for'],
  'nested-jpa': ['nested-jpa', 'coupon'],
  'nested-jpa-allowed': ['nested-jpa', 'coupon', 'tx-config'],
  'nested-jdbc': ['nested-jdbc', 'nested-jdbc-coupon'],
};

// Source snippets between "// snippet:<id>" and "// end", shown as they ran, minus the recorder's
// own Trace calls: "Trace.enter(...)" and "Trace.add(...)" lines are dropped, "throw Trace.thrown(x)"
// is shown as "throw x", and a catch block's Trace.add line as a comment.
const snippets = {};
for (const file of ['Services.java', 'JdbcServices.java', 'TxConfig.java']) {
  const lines = fs.readFileSync(path.join(here, 'src/main/java/in/rasoirush/order', file), 'utf8').split('\n');
  let id = null;
  let body = [];
  for (const line of lines) {
    const start = /^\s*\/\/ snippet:(\S+)/.exec(line);
    if (start) {
      id = start[1];
      body = [];
    } else if (id && /^\s*\/\/ end\s*$/.test(line)) {
      const indent = Math.min(...body.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
      snippets[id] = body.map((l) => l.slice(indent)).join('\n').trimEnd();
      id = null;
    } else if (id) {
      if (/^\s*Trace\.add\("catch"/.test(line)) body.push(line.replace(/Trace\.add\(.*$/, '// caught and ignored'));
      else if (/^\s*Trace\.(enter|add)\(/.test(line)) continue;
      else body.push(line.replace(/Trace\.thrown\((.*)\);(\s*\/\/.*)?$/, (m, x, c) => `${x};${c || ''}`));
    }
  }
}

function normalise(scenario) {
  const maps = {};
  const ordinal = (kind, key) => {
    maps[kind] ??= new Map();
    if (!maps[kind].has(key)) maps[kind].set(key, maps[kind].size + 1);
    return maps[kind].get(key);
  };
  const clean = (s) => s
    .replace(/SessionImpl\((\d+)(<\w+>)\)/g, (m, id, st) => `SessionImpl(#${ordinal('em', id)}${st})`)
    .replace(/HibernateConnectionHandle@([0-9a-f]+)/g, (m, id) => `HibernateConnectionHandle@#${ordinal('handle', id)}`)
    .replace(/HikariProxyConnection@(\d+)/g, (m, id) => `HikariProxyConnection@#${ordinal('hikari', id)}`)
    .replace(/PgConnection@([0-9a-f]+)/g, (m, id) => `PgConnection@#${ordinal('pg', id)}`);
  const events = scenario.events.map((e) => {
    const out = { k: e.k, text: clean(e.text) };
    if (e.k === 'enter') {
      out.stack = e.stack;
      out.tx = e.tx;
      out.conn = e.backend == null ? null : ordinal('conn', String(e.backend));
    }
    return out;
  });
  return { id: scenario.id, nestedTransactionAllowed: scenario.nestedTransactionAllowed, snippets: SNIPPETS[scenario.id], outcome: scenario.outcome, events, rows: scenario.rows };
}

const all = raws.flatMap((r) => r.scenarios).map(normalise);
const scenarios = ORDER.map((id) => {
  const s = all.find((x) => x.id === id);
  if (!s) throw new Error(`scenario ${id} missing from the raw runs`);
  return s;
});
const usedSnippets = Object.fromEntries([...new Set(scenarios.flatMap((s) => s.snippets))].map((id) => {
  if (!snippets[id]) throw new Error(`snippet ${id} not found in the sources`);
  return [id, snippets[id]];
}));

const recording = {
  meta: {
    what: 'Spring transaction propagation scenarios of lesson 6.5 on PostgreSQL: the transaction managers\' DEBUG decisions, the call stack at each service method, the SQL Hibernate sent and the rows left',
    ran: 'java -jar target/app.jar --out=... <scenarios>, then again with --demo.nested-allowed=true nested-jpa (research/recorders/tx-propagation)',
    normalised: 'object identities (SessionImpl, connection handles, Hikari and PgConnection hashes) and PostgreSQL backend PIDs are numbered by first appearance within each scenario',
    versions: raws[0].versions,
    recordedAt: null,
  },
  snippets: usedSnippets,
  scenarios,
};

const comparable = (o) => JSON.stringify({ ...o, meta: { ...o.meta, recordedAt: null } });
let date = new Date().toISOString().slice(0, 10);
if (committedFile && fs.existsSync(committedFile)) {
  const old = JSON.parse(fs.readFileSync(committedFile, 'utf8'));
  if (comparable(old) === comparable(recording)) date = old.meta.recordedAt;
}
recording.meta.recordedAt = date;

// Readable layout: one line per event.
const j = (v) => JSON.stringify(v);
const lines = ['{', `  "meta": ${JSON.stringify(recording.meta, null, 2).replace(/\n/g, '\n  ')},`, `  "snippets": ${JSON.stringify(recording.snippets, null, 2).replace(/\n/g, '\n  ')},`, '  "scenarios": ['];
scenarios.forEach((s, i) => {
  lines.push('    {');
  lines.push(`      "id": ${j(s.id)}, "nestedTransactionAllowed": ${j(s.nestedTransactionAllowed)}, "snippets": ${j(s.snippets)},`);
  lines.push(`      "outcome": ${j(s.outcome)},`);
  lines.push('      "events": [');
  s.events.forEach((e, k) => lines.push(`        ${j(e)}${k < s.events.length - 1 ? ',' : ''}`));
  lines.push('      ],');
  lines.push(`      "rows": ${j(s.rows)}`);
  lines.push(`    }${i < scenarios.length - 1 ? ',' : ''}`);
});
lines.push('  ]', '}');
fs.writeFileSync(outFile, lines.join('\n') + '\n');
JSON.parse(fs.readFileSync(outFile, 'utf8'));
console.log(`wrote ${outFile}: ${scenarios.length} scenarios`);
