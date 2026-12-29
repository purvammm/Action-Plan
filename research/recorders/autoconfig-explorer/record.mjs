// Starts checkout-app once per combination of toggles and keeps the relevant entries of each
// run's condition evaluation report. Called by record.sh after the Maven build.
//
//   node record.mjs OUT_FILE COMMITTED_FILE
//
// Each toggle value says exactly what the run did: which jars it removed from the classpath and
// which command-line arguments it added. The simulator builds its command line from the same data.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [outFile, committedFile] = process.argv.slice(2);
const here = path.dirname(new URL(import.meta.url).pathname);
const app = path.join(here, 'checkout-app');
const fullClasspath = [path.join(app, 'target/classes'), ...fs.readFileSync(path.join(app, 'target/classpath.txt'), 'utf8').trim().split(':')];

const MICROMETER_BOOT = ['spring-boot-starter-micrometer-metrics-', 'spring-boot-micrometer-metrics-', 'spring-boot-micrometer-observation-'];
const MICROMETER_LIB = ['micrometer-core-', 'micrometer-commons-', 'micrometer-observation-', 'HdrHistogram-'];
const JACKSON = ['spring-boot-starter-jackson-', 'spring-boot-jackson-', 'jackson-databind-', 'jackson-core-', 'jackson-annotations-'];

// Order matters: it is the order of the digits in a run key, and of the arguments on the command line.
const toggles = [
  { id: 'micrometer', kind: 'classpath', values: [{ drop: [...MICROMETER_BOOT, ...MICROMETER_LIB] }, { drop: MICROMETER_BOOT }, { drop: [] }] },
  { id: 'jackson', kind: 'classpath', values: [{ drop: JACKSON }, { drop: [] }] },
  { id: 'baseUrl', kind: 'property', values: [{}, { args: ['--rasoi.paysetu.base-url=https://sandbox.paysetu.example/v1'] }] },
  { id: 'disabled', kind: 'property', values: [{}, { args: ['--rasoi.paysetu.enabled=false'] }] },
  { id: 'excluded', kind: 'property', values: [{}, { args: ['--spring.autoconfigure.exclude=in.rasoirush.paysetu.autoconfigure.PaySetuAutoConfiguration'] }] },
  { id: 'fakeClient', kind: 'bean', values: [{}, { profile: 'dev' }] },
  { id: 'ownMapper', kind: 'bean', values: [{}, { profile: 'own-mapper' }], requires: { jackson: 1 } },
];
// The entries the simulator shows, in display order.
const SOURCES = [
  'JacksonAutoConfiguration',
  'JacksonAutoConfiguration#jacksonJsonMapper',
  'PaySetuAutoConfiguration',
  'PaySetuAutoConfiguration#paySetuClient',
  'PaySetuAutoConfiguration.MetricsConfiguration',
  'PaySetuAutoConfiguration.MetricsConfiguration#paySetuMetrics',
];

function* combinations(i = 0, picked = []) {
  if (i === toggles.length) {
    yield picked;
    return;
  }
  for (let v = 0; v < toggles[i].values.length; v++) yield* combinations(i + 1, [...picked, v]);
}
const valid = (combo) => toggles.every((t, i) => !t.requires || combo[i] === 0 || Object.entries(t.requires).every(([id, want]) => combo[toggles.findIndex((x) => x.id === id)] === want));

function commandFor(combo) {
  const drop = combo.flatMap((v, i) => toggles[i].values[v].drop || []);
  const classpath = fullClasspath.filter((p) => !drop.some((prefix) => path.basename(p).startsWith(prefix)));
  const args = combo.flatMap((v, i) => toggles[i].values[v].args || []);
  const profiles = combo.map((v, i) => toggles[i].values[v].profile).filter(Boolean);
  if (profiles.length) args.push(`--spring.profiles.active=${profiles.join(',')}`);
  return { classpath, args };
}

function run(combo) {
  const { classpath, args } = commandFor(combo);
  return new Promise((resolve, reject) => {
    const p = spawn('java', ['-cp', classpath.join(':'), 'in.rasoirush.checkout.CheckoutApplication', ...args], { cwd: app });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => {
      const line = out.split('\n').find((l) => l.startsWith('REPORT '));
      if (code !== 0 || !line) return reject(new Error(`run ${combo.join('')} failed (exit ${code}):\n${out}\n${err}`));
      resolve(JSON.parse(line.slice(7)));
    });
  });
}

const combos = [...combinations()].filter(valid);
const results = new Map();
let next = 0;
const workers = Math.max(1, Math.min(6, os.availableParallelism() - 2));
await Promise.all(Array.from({ length: workers }, async () => {
  while (next < combos.length) {
    const combo = combos[next++];
    results.set(combo.join(''), await run(combo));
  }
}));

// Deduplicate every string into one table, in a stable order (runs by key, entries by source).
const strings = [];
const index = new Map();
const ref = (s) => {
  if (!index.has(s)) {
    index.set(s, strings.length);
    strings.push(s);
  }
  return index.get(s);
};
const keys = combos.map((c) => c.join(''));
const runs = {};
let versions = null;
for (const key of keys) {
  const r = results.get(key);
  versions ??= { springBoot: r.springBoot, java: r.java };
  const bySource = new Map(r.entries.map((e) => [e.source, e]));
  runs[key] = {
    // one item per SOURCES entry: null = not in the report; otherwise [match, failed refs, matched refs]
    e: SOURCES.map((s) => (bySource.has(s) ? [bySource.get(s).match ? 1 : 0, bySource.get(s).failed.map(ref), bySource.get(s).matched.map(ref)] : null)),
    x: r.exclusions.map(ref),
    c: [r.counts.positive, r.counts.negative, r.counts.exclusions, r.counts.unconditional],
    f: [ref(r.effects.paySetuClient), ref(r.effects.paySetuMetrics), ref(r.effects.jsonMapper), ref(r.effects.meterRegistry)],
  };
}

const recording = {
  meta: {
    what: 'Condition evaluation report entries of checkout-app with the PaySetu starter (lesson 3.2), one start per combination of toggles',
    ran: 'java -cp <classpath without the dropped jars> in.rasoirush.checkout.CheckoutApplication <args> (research/recorders/autoconfig-explorer)',
    format: 'runs[key]: key = one digit per toggle (value index, in toggle order); e = per source [match 1|0, failed condition refs, matched condition refs] or null when the source is not in the report; x = exclusions; c = [positive, negative, exclusions, unconditional] report counts; f = [PaySetuClient, paySetuMetrics bean, JsonMapper beans, MeterRegistry beans]; refs index strings[]',
    versions: { ...versions, starter: 'paysetu-spring-boot-starter (examples/m03/l3-2/custom-starter)' },
    starts: keys.length,
    recordedAt: null,
  },
  toggles: toggles.map((t) => ({ id: t.id, kind: t.kind, ...(t.requires ? { requires: t.requires } : {}), values: t.values.map((v) => ({ ...(v.drop && v.drop.length ? { dropJars: v.drop.map((d) => d.replace(/-$/, '')) } : {}), ...(v.args ? { args: v.args } : {}), ...(v.profile ? { profile: v.profile } : {}) })) })),
  sources: SOURCES,
  strings,
  runs,
};

// Keep the committed date when nothing but the date would change.
const comparable = (o) => JSON.stringify({ ...o, meta: { ...o.meta, recordedAt: null } });
let date = new Date().toISOString().slice(0, 10);
if (committedFile && fs.existsSync(committedFile)) {
  const old = JSON.parse(fs.readFileSync(committedFile, 'utf8'));
  if (comparable(old) === comparable(recording)) date = old.meta.recordedAt;
}
recording.meta.recordedAt = date;

// Pretty at the top, one line per run, so diffs stay readable and the file stays small.
const lines = ['{'];
const top = Object.entries(recording).filter(([k]) => k !== 'runs');
for (const [k, v] of top) lines.push(`  ${JSON.stringify(k)}: ${JSON.stringify(v, null, 2).replace(/\n/g, '\n  ')},`);
lines.push('  "runs": {');
keys.forEach((k, i) => lines.push(`    ${JSON.stringify(k)}: ${JSON.stringify(runs[k])}${i < keys.length - 1 ? ',' : ''}`));
lines.push('  }', '}');
fs.writeFileSync(outFile, lines.join('\n') + '\n');
console.log(`wrote ${outFile}: ${keys.length} starts, ${strings.length} distinct strings`);
