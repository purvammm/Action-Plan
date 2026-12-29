// Merges the raw runs of OrderHistoryApp into the recording the n-plus-one simulator replays.
//
//   node finish.mjs OUT_FILE COMMITTED_FILE RAW_FILE...
//
// For every statement it keeps the SQL (deduplicated into a table), the bind values, the rows
// returned and the page code that triggered it (the last thing the page touched before the
// statement ran). Touches that needed no SQL (the persistence context already held the data) are
// counted. Nothing here is volatile: the database is created fresh for each recording, so the
// generated ids are the same every time.
import fs from 'node:fs';
import path from 'node:path';

const [outFile, committedFile, ...rawFiles] = process.argv.slice(2);
const here = path.dirname(new URL(import.meta.url).pathname);
const raws = rawFiles.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));

// Source snippets between "// snippet:<id>" and "// end", minus the recorder's SqlTrace calls.
const snippets = {};
for (const file of ['OrderRepository.java', 'OrderHistoryApp.java']) {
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
    } else if (id && !/^\s*SqlTrace\./.test(line)) {
      body.push(line);
    }
  }
}

const sql = [];
const sqlIndex = new Map();
const ref = (s) => {
  if (!sqlIndex.has(s)) {
    sqlIndex.set(s, sql.length);
    sql.push(s);
  }
  return sqlIndex.get(s);
};

const STRATEGIES = ['lazy', 'join-fetch', 'entity-graph', 'batch', 'projection'];
const CUSTOMERS = ['ananya', 'rohan'];
const all = raws.flatMap((r) => r.runs);
const runs = [];
for (const customer of CUSTOMERS) {
  for (const strategy of STRATEGIES) {
    const r = all.find((x) => x.customer === customer && x.strategy === strategy);
    if (!r) throw new Error(`run ${customer}/${strategy} missing`);
    const statements = [];
    const touches = { lines: 0, linesWithSql: 0, products: 0, productsWithSql: 0 };
    let last = null;
    let lastUsed = false;
    const close = () => {
      if (!last) return;
      const kind = last.startsWith('o.getLines()') ? 'lines' : last.startsWith('l.getProduct()') ? 'products' : null;
      if (kind) {
        touches[kind]++;
        if (lastUsed) touches[`${kind}WithSql`]++;
      }
    };
    for (const e of r.events) {
      if (e.k === 'java') {
        close();
        last = e.text;
        lastUsed = false;
      } else {
        // [sql ref, bind values, rows returned, what the page code touched]
        statements.push([ref(e.sql), e.params.join(', '), e.rows, last]);
        lastUsed = true;
      }
    }
    close();
    runs.push({ customer, strategy, batchSize: r.batchSize == null ? null : Number(r.batchSize), orders: r.orders, firstLine: r.firstLine, touches, statements });
  }
}

const recording = {
  meta: {
    what: 'Every SQL statement Hibernate sent for the order-history page of lesson 6.3, five ways, for two customers, with bind values, rows returned and the page code that triggered it',
    ran: 'java -jar target/app.jar --out=... lazy join-fetch entity-graph projection, then java -jar target/app.jar --spring.jpa.properties.hibernate.default_batch_fetch_size=16 --out=... batch (research/recorders/n-plus-one); statements captured with datasource-proxy 1.11.2',
    format: 'runs[].statements: [index into sql[], bind values, rows returned, the page code that triggered it]; touches: how often the page walked each association, and how often that needed SQL',
    versions: raws[0].versions,
    recordedAt: null,
  },
  seed: raws[0].seed,
  snippets: { lazy: snippets.lazy, 'join-fetch': snippets['join-fetch'], 'entity-graph': snippets['entity-graph'], projection: snippets.projection, render: snippets.render },
  sql,
  runs,
};
for (const [k, v] of Object.entries(recording.snippets)) if (!v) throw new Error(`snippet ${k} not found`);

const comparable = (o) => JSON.stringify({ ...o, meta: { ...o.meta, recordedAt: null } });
let date = new Date().toISOString().slice(0, 10);
if (committedFile && fs.existsSync(committedFile)) {
  const old = JSON.parse(fs.readFileSync(committedFile, 'utf8'));
  if (comparable(old) === comparable(recording)) date = old.meta.recordedAt;
}
recording.meta.recordedAt = date;

const j = (v) => JSON.stringify(v);
const block = (v) => JSON.stringify(v, null, 2).replace(/\n/g, '\n  ');
const lines = ['{', `  "meta": ${block(recording.meta)},`, `  "seed": ${block(recording.seed)},`, `  "snippets": ${block(recording.snippets)},`, `  "sql": ${block(recording.sql)},`, '  "runs": ['];
runs.forEach((r, i) => {
  const { statements, ...head } = r;
  lines.push(`    ${j(head).slice(0, -1)}, "statements": [`);
  statements.forEach((s, k) => lines.push(`      ${j(s)}${k < statements.length - 1 ? ',' : ''}`));
  lines.push(`    ]}${i < runs.length - 1 ? ',' : ''}`);
});
lines.push('  ]', '}');
fs.writeFileSync(outFile, lines.join('\n') + '\n');
JSON.parse(fs.readFileSync(outFile, 'utf8'));
console.log(`wrote ${outFile}: ${runs.length} runs, ${sql.length} distinct statements`);
