// Writes the request-tracer recording from the raw output of one recorder run.
//
//   node finish.mjs OUT_FILE COMMITTED_FILE RAW_FILE
//
// Volatile values and their replacements:
//   the random server port in URLs (http://localhost:35749/...) -> http://localhost:<port>/...
// Tokens are never recorded: requests show "Bearer <write token>" and the claims are described
// in tokens{}. The Date header is dropped by the recorder itself.
import fs from 'node:fs';

const [outFile, committedFile, rawFile] = process.argv.slice(2);
const raw = JSON.parse(fs.readFileSync(rawFile, 'utf8'));
const clean = (s) => (typeof s === 'string' ? s.replace(/http:\/\/localhost:\d+/g, 'http://localhost:<port>') : s);

const scenarios = raw.scenarios.map((s) => ({
  id: s.id,
  request: { method: s.request.method, path: s.request.path, headers: s.request.headers, body: s.request.body },
  response: { status: s.response.status, reason: s.response.reason, headers: s.response.headers.map(([n, v]) => [n, clean(v)]), body: clean(s.response.body) },
  trace: s.trace.map((t) => [t.stage, clean(t.text)]),
}));

const recording = {
  meta: {
    what: 'catalogue-service (Spring MVC, Spring Security JWT resource server, API versioning, problem details) answering one good and seventeen faulty stock-adjustment requests, with the stages each request passed (lesson 4.2)',
    ran: 'java -jar target/app.jar --out=... (research/recorders/request-tracer): the application calls itself over HTTP/1.1 on a random port',
    format: 'scenarios[].trace: [stage, what the trace hook at that stage saw], in order; request headers show tokens as "<kind token>" (claims in tokens{}); response headers without Date and connection headers',
    normalised: 'the random server port in URLs is shown as <port>',
    versions: raw.versions,
    recordedAt: null,
  },
  tokens: raw.tokens,
  scenarios,
};

const comparable = (o) => JSON.stringify({ ...o, meta: { ...o.meta, recordedAt: null } });
let date = new Date().toISOString().slice(0, 10);
if (committedFile && fs.existsSync(committedFile)) {
  const old = JSON.parse(fs.readFileSync(committedFile, 'utf8'));
  if (comparable(old) === comparable(recording)) date = old.meta.recordedAt;
}
recording.meta.recordedAt = date;

const j = (v) => JSON.stringify(v);
const block = (v) => JSON.stringify(v, null, 2).replace(/\n/g, '\n  ');
const lines = ['{', `  "meta": ${block(recording.meta)},`, `  "tokens": ${block(recording.tokens)},`, '  "scenarios": ['];
scenarios.forEach((s, i) => {
  lines.push('    {');
  lines.push(`      "id": ${j(s.id)},`);
  lines.push(`      "request": ${j(s.request)},`);
  lines.push(`      "response": ${j(s.response)},`);
  lines.push('      "trace": [');
  s.trace.forEach((t, k) => lines.push(`        ${j(t)}${k < s.trace.length - 1 ? ',' : ''}`));
  lines.push('      ]');
  lines.push(`    }${i < scenarios.length - 1 ? ',' : ''}`);
});
lines.push('  ]', '}');
fs.writeFileSync(outFile, lines.join('\n') + '\n');
JSON.parse(fs.readFileSync(outFile, 'utf8'));
console.log(`wrote ${outFile}: ${scenarios.length} scenarios`);
