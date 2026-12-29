#!/usr/bin/env node
// Example runner: executes every runnable example under examples/ and
// compares its output with the recorded output that the course page shows.
//
//   node tools/run-examples.mjs                 run all, compare, exit 1 on mismatch
//   node tools/run-examples.mjs m06             run examples whose id starts with m06
//   node tools/run-examples.mjs --update m01/l1-3/hashmap   (re)record outputs
//   node tools/run-examples.mjs --list          list examples
//   node tools/run-examples.mjs --jobs 3        run up to 3 examples at once
//   node tools/run-examples.mjs --online m02    let Maven download (first run on a fresh machine):
//                                               drops -o from Maven commands and from $MVNW
//
// examples/<id>/example.json:
// {
//   "id": "m01/l1-3/hashmap",            must equal the directory path under examples/
//   "show": [{"file": "Buckets.java", "lang": "java", "hl": "12-14"}],
//   "cmd": "java Buckets.java",          run with bash in the example directory
//   "displayCmd": "java Buckets.java",   optional; shown on the page instead of cmd
//   "services": ["pg"],                  optional: pg, valkey, kafka (sandbox binaries)
//   "timeoutSec": 120,
//   "output": "output.txt",
//   "normalize": [["regex", "replacement"]],  applied to both outputs before comparing
//   "stderr": true,                      include stderr (default true)
//   "env": "JDK 25.0.5 (Corretto), Linux x86_64"   written by --update
//   "envFixed": "JDK Temurin-27.0.1.1+4, Linux x86_64"   optional: use this label instead (e.g. for JDK 27 demos)
// }
// $MVNW points to examples/mvnw (Maven 3.10.3 wrapper). $EXAMPLES is examples/.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EX = path.join(ROOT, 'examples');
const args = process.argv.slice(2);
const UPDATE = args.includes('--update');
const LIST = args.includes('--list');
const ONLINE = args.includes('--online');
const jobsIdx = args.indexOf('--jobs');
const JOBS = jobsIdx > -1 ? parseInt(args[jobsIdx + 1], 10) : 1;
const filters = args.filter((a, i) => !a.startsWith('--') && !(jobsIdx > -1 && i === jobsIdx + 1));

function findExamples(dir = EX, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory() || ['target', 'node_modules', '.mvn', 'build', '.gradle'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (fs.existsSync(path.join(p, 'example.json'))) out.push(p);
    findExamples(p, out);
  }
  return out;
}

const ANSI = /\x1b\[[0-9;]*[A-Za-z]/g;
function normalize(s, rules) {
  let t = s.replace(/\r\n/g, '\n').replace(ANSI, '');
  for (const [re, rep] of rules || []) t = t.replace(new RegExp(re, 'gm'), rep);
  return t
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n+$/, '')
    .trim();
}

function envString(services) {
  let jdk = '';
  try {
    jdk = execSync('java -version 2>&1', { encoding: 'utf8' }).split('\n')[1].replace(/\s*\(build.*$/, '').replace('OpenJDK Runtime Environment ', '');
  } catch {}
  const parts = [`JDK ${jdk || '25'}`, 'Linux x86_64'];
  if (services.includes('pg')) parts.push('PostgreSQL 19.0');
  if (services.includes('valkey')) parts.push('Valkey 9.2.2 (Redis-compatible)');
  if (services.includes('kafka')) parts.push('Apache Kafka 4.4.0 (KRaft)');
  return parts.join(', ');
}

// --online: Maven may download what the shared local repository lacks. Recorded commands
// use -o (offline) for speed; this drops it from Maven calls in the command and, through a
// small shim, from every $MVNW call inside the example's scripts.
function onlineShim() {
  const dir = path.join(process.env.COURSE_CACHE || '/root/.cache/course', 'tmp');
  fs.mkdirSync(dir, { recursive: true });
  const shim = path.join(dir, 'mvnw-online');
  fs.writeFileSync(shim, `#!/usr/bin/env bash\nargs=()\nfor a in "$@"; do case "$a" in -o|--offline) ;; *) args+=("$a") ;; esac; done\nexec ${JSON.stringify(path.join(EX, 'mvnw'))} "\${args[@]}"\n`, { mode: 0o755 });
  return shim;
}
const SHIM = ONLINE ? onlineShim() : null;
const dropOffline = (cmd) => {
  let prev;
  do {
    prev = cmd;
    cmd = cmd.replace(/((?:\.\/mvnw|\$MVNW|\bmvn)\b[^|;&]*?)\s(?:-o|--offline)(?=\s)/g, '$1');
  } while (cmd !== prev);
  return cmd;
};

function run(dir, meta) {
  return new Promise((resolve) => {
    const services = meta.services || [];
    const inner = ONLINE ? dropOffline(meta.cmd) : meta.cmd;
    const wrapped = services.length
      ? `${JSON.stringify(path.join(ROOT, 'tools/sandbox/with-services.sh'))} ${services.join(',')} -- bash -c ${JSON.stringify(inner)}`
      : inner;
    const script = `source ${JSON.stringify(path.join(ROOT, 'tools/sandbox/env.sh'))}; export MVNW=${JSON.stringify(SHIM || path.join(EX, 'mvnw'))} EXAMPLES=${JSON.stringify(EX)}; ${meta.setup ? meta.setup + ' >/dev/null 2>&1; ' : ''}${wrapped}`;
    const child = spawn('bash', ['-c', script], { cwd: dir, env: { ...process.env, TZ: 'UTC', LANG: 'C.UTF-8' } });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    if (meta.stderr !== false) child.stderr.on('data', (d) => (out += d));
    const t = setTimeout(() => {
      out += `\n[runner] timeout after ${meta.timeoutSec || 180}s`;
      child.kill('SIGKILL');
    }, (meta.timeoutSec || 180) * 1000);
    child.on('close', (code) => {
      clearTimeout(t);
      resolve({ code, out });
    });
  });
}

async function main() {
  const dirs = findExamples().filter((d) => {
    const id = path.relative(EX, d);
    return !filters.length || filters.some((f) => id === f || id.startsWith(f.endsWith('/') ? f : f + '/') || id.startsWith(f));
  });
  if (LIST) {
    dirs.forEach((d) => console.log(path.relative(EX, d)));
    return;
  }
  let pass = 0,
    fail = 0;
  const failures = [];
  const queue = [...dirs];
  async function worker() {
    while (queue.length) {
      const dir = queue.shift();
      const id = path.relative(EX, dir);
      const metaPath = path.join(dir, 'example.json');
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      if (meta.id !== id) {
        console.log(`FAIL ${id}: example.json id is "${meta.id}"`);
        fail++;
        continue;
      }
      const started = Date.now();
      const { code, out } = await run(dir, meta);
      const secs = ((Date.now() - started) / 1000).toFixed(1);
      const outFile = path.join(dir, meta.output || 'output.txt');
      if (meta.expectExit != null && code !== meta.expectExit) {
        console.log(`FAIL ${id} (${secs}s): exit ${code}, expected ${meta.expectExit}\n${out.split('\n').slice(-25).join('\n')}`);
        fail++;
        failures.push(id);
        continue;
      }
      if (meta.expectExit == null && code !== 0) {
        console.log(`FAIL ${id} (${secs}s): exit code ${code}\n${out.split('\n').slice(-25).join('\n')}`);
        fail++;
        failures.push(id);
        continue;
      }
      const cleaned = out.replace(/\r\n/g, '\n').replace(ANSI, '').replace(/\s+$/, '') + '\n';
      if (UPDATE) {
        fs.writeFileSync(outFile, cleaned);
        meta.recordedAt = new Date().toISOString().slice(0, 10);
        meta.env = meta.envFixed || envString(meta.services || []);
        fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n');
        console.log(`REC  ${id} (${secs}s, ${cleaned.split('\n').length - 1} lines)`);
        pass++;
        continue;
      }
      if (!fs.existsSync(outFile)) {
        console.log(`FAIL ${id}: no recorded output; run with --update`);
        fail++;
        failures.push(id);
        continue;
      }
      const want = normalize(fs.readFileSync(outFile, 'utf8'), meta.normalize);
      const got = normalize(cleaned, meta.normalize);
      if (want === got) {
        console.log(`PASS ${id} (${secs}s)`);
        pass++;
      } else {
        const wl = want.split('\n'),
          gl = got.split('\n');
        let k = 0;
        while (k < wl.length && wl[k] === gl[k]) k++;
        console.log(`FAIL ${id} (${secs}s): output differs at line ${k + 1}\n  recorded: ${wl[k] ?? '<end>'}\n  actual:   ${gl[k] ?? '<end>'}`);
        fail++;
        failures.push(id);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, JOBS) }, worker));
  console.log(`\n${pass} passed, ${fail} failed, ${dirs.length} examples.`);
  if (failures.length) console.log('Failed: ' + failures.join(', '));
  process.exit(fail ? 1 : 0);
}
main();
