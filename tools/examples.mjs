#!/usr/bin/env node
// Example runner: executes every runnable worked example and records its real output.
//
//   node tools/examples.mjs list  [--module m06 | --lesson l6.2]
//   node tools/examples.mjs run   [--module m06 | --lesson l6.2] [--env kwok,tools] [--force] [--jobs 1]
//   node tools/examples.mjs check [--module m06 | --lesson l6.2] [--env kwok,tools]
//
// kwok and tools run here. kind, docker and host run in CI (RECORD_CI=1), see
// .github/workflows/record.yml. Recordings go to research/recordings/examples/<lesson>.<tab>.json.
// `check` re-runs examples and compares normalised output with the recording.
import { mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import YAML from 'yaml';
import { loadAll, ROOT, LOCAL_ENVS, CI_ENVS } from './lib/content.mjs';

export const REC_DIR = join(ROOT, 'research', 'recordings', 'examples');
const TOOLCACHE = process.env.TOOLCACHE || join(ROOT, '..', '.toolcache');
const args = process.argv.slice(2);
const cmd = args[0] || 'list';
const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const only = { module: opt('--module'), lesson: opt('--lesson') };
const ciMode = process.env.RECORD_CI === '1';
const envs = (opt('--env') || (ciMode ? CI_ENVS.join(',') : LOCAL_ENVS.join(','))).split(',');
const force = args.includes('--force');
const jobs = Number(opt('--jobs') || 1);

export const ENV_INFO = {
  kwok: 'Real Kubernetes v1.38.0 control plane (kube-apiserver, etcd 3.6.10, kube-controller-manager, kube-scheduler); nodes simulated by KWOK v0.8.0; kubectl v1.38.0',
  tools: 'Linux amd64; kubectl v1.38.0, helm v4.3.3, kustomize v5.8.3, kubeconform v0.8.0, hadolint v2.17.0, crane v0.22.1, syft v1.58.0, cosign v3.1.7',
};

export function tabHash(tab) {
  const h = { run: tab.run, nodes: tab.nodes || null, metrics: !!tab.metrics, ...(tab.audit ? { audit: true } : {}), setup: tab.setup || '', files: (tab.files || []).map((f) => [f.path, f.content]), steps: tab.steps.map((s) => [s.cmd, s.sleep || 0]) };
  return createHash('sha256').update(JSON.stringify(h)).digest('hex').slice(0, 16);
}
export const recPath = (lessonId, i) => join(REC_DIR, `${lessonId}.${i}.json`);
export function readRecording(lessonId, i) {
  const p = recPath(lessonId, i);
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; }
}

function collect(all) {
  const out = [];
  for (const [mid, m] of Object.entries(all.modules)) {
    if (only.module && only.module !== mid) continue;
    for (const l of m.lessons || []) {
      if (only.lesson && only.lesson !== l.id) continue;
      (l.example?.tabs || []).forEach((t, i) => out.push({ module: mid, lesson: l.id, i, tab: t }));
    }
  }
  return out;
}

function nodesYaml(nodes) {
  return nodes.map((n, idx) => YAML.stringify({
    apiVersion: 'v1', kind: 'Node',
    metadata: { name: n.name, annotations: { 'kwok.x-k8s.io/node': 'fake', 'node.alpha.kubernetes.io/ttl': '0' }, labels: { 'kubernetes.io/hostname': n.name, 'kubernetes.io/os': 'linux', 'kubernetes.io/arch': 'amd64', ...(n.labels || {}) } },
    spec: { podCIDR: `10.244.${idx}.0/24`, podCIDRs: [`10.244.${idx}.0/24`], ...(n.taints ? { taints: n.taints } : {}), ...(n.unschedulable ? { unschedulable: true } : {}) },
    status: {
      addresses: [{ type: 'InternalIP', address: `172.18.0.${idx + 2}` }, { type: 'Hostname', address: n.name }],
      allocatable: { cpu: String(n.cpu || '4'), memory: n.memory || '8Gi', pods: String(n.pods || 110), 'ephemeral-storage': '100Gi' },
      capacity: { cpu: String(n.cpu || '4'), memory: n.memory || '8Gi', pods: String(n.pods || 110), 'ephemeral-storage': '100Gi' },
      nodeInfo: { architecture: 'amd64', containerRuntimeVersion: 'containerd://2.4.4', kernelVersion: '6.18.68.2-microsoft-standard-WSL2', kubeProxyVersion: 'v1.38.0', kubeletVersion: 'v1.38.0', operatingSystem: 'linux', osImage: 'Debian GNU/Linux 13 (trixie)' },
    },
  })).join('---\n');
}

function script(tab, work) {
  let s = '#!/usr/bin/env bash\nset +e\n';
  s += `cd ${JSON.stringify(work)}\nexport SS_WORK=${JSON.stringify(work)} SS_REPO=${JSON.stringify(ROOT)}\n`;
  if (tab.setup) s += `{\n${tab.setup}\n} >${JSON.stringify(work + '/.setup.log')} 2>&1 || { echo "@@SETUP-FAILED@@"; cat ${JSON.stringify(work + '/.setup.log')}; }\n`;
  tab.steps.forEach((st, i) => {
    if (st.sleep) s += `sleep ${Number(st.sleep)}\n`;
    s += `echo "@@STEP ${i}@@"\n(\n${st.cmd}\n) 2>&1\necho "@@EXIT ${i} $?@@"\n`;
  });
  return s;
}

function run(argv, opts, timeoutMs) {
  return new Promise((resolve) => {
    const p = spawn(argv[0], argv.slice(1), { ...opts, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    const t = setTimeout(() => { p.kill('SIGKILL'); err += '\n@@TIMEOUT@@'; }, timeoutMs);
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('close', (code) => { clearTimeout(t); resolve({ code, out, err }); });
  });
}

const strip = (s) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\r/g, '');

async function execTab(ex) {
  const { tab } = ex;
  const work = mkdtempSync(join(tmpdir(), 'ssx-'));
  const dir = join(work, 'seatsaathi');
  mkdirSync(dir);
  for (const f of tab.files || []) { mkdirSync(dirname(join(dir, f.path)), { recursive: true }); writeFileSync(join(dir, f.path), f.content); }
  writeFileSync(join(work, 'run.sh'), script(tab, dir));
  const env = { ...process.env, PATH: `${TOOLCACHE}/bin:${process.env.PATH}`, TERM: 'dumb', NO_COLOR: '1', COLUMNS: '200' };
  let argv;
  if (tab.run === 'kwok') {
    let nodesArg = 'kind';
    if (Array.isArray(tab.nodes)) { writeFileSync(join(work, 'nodes.yaml'), nodesYaml(tab.nodes)); nodesArg = join(work, 'nodes.yaml'); }
    else if (tab.nodes === 'none') nodesArg = 'none';
    argv = ['bash', join(ROOT, 'tools/kwok/with-cluster.sh'), '--nodes', nodesArg, ...(tab.metrics ? ['--metrics'] : []), ...(tab.audit ? ['--audit'] : []), '--', 'bash', join(work, 'run.sh')];
  } else if (tab.run === 'tools') argv = ['bash', join(work, 'run.sh')];
  else if (tab.run === 'kind') argv = ['bash', '-c', `bash ${JSON.stringify(join(ROOT, 'labs/infra/reset-cluster.sh'))} >/dev/null 2>&1; bash ${JSON.stringify(join(work, 'run.sh'))}`];
  else if (tab.run === 'docker') argv = ['bash', '-c', `bash ${JSON.stringify(join(ROOT, 'labs/infra/reset-docker.sh'))} >/dev/null 2>&1; bash ${JSON.stringify(join(work, 'run.sh'))}`];
  else if (tab.run === 'host') argv = ['sudo', '-E', 'bash', join(work, 'run.sh')];
  else if (tab.run === 'kubeadm') argv = ['bash', '-c', `sudo -E bash ${JSON.stringify(join(ROOT, 'labs/infra/ci-kubeadm-up.sh'))} >/dev/null 2>&1; sudo -E bash ${JSON.stringify(join(work, 'run.sh'))}`];
  const t0 = Date.now();
  const r = await run(argv, { cwd: dir, env }, Number(process.env.EXAMPLE_TIMEOUT_MS || 300000));
  const raw = strip(r.out);
  const steps = [];
  const re = /@@STEP (\d+)@@\n([\s\S]*?)@@EXIT \1 (\d+)@@/g;
  let m;
  while ((m = re.exec(raw))) steps[Number(m[1])] = { cmd: tab.steps[Number(m[1])].cmd, out: m[2].replace(/\n$/, '').split(dir).join('~/seatsaathi').split(ROOT).join('~/seatsaathi-course'), exit: Number(m[3]) };
  try { rmSync(work, { recursive: true, force: true }); } catch { await run(['sudo', 'rm', '-rf', work], {}, 60000); } // host examples may leave root-owned files
  const ok = steps.length === tab.steps.length && steps.every(Boolean) && !raw.includes('@@SETUP-FAILED@@');
  return {
    ok, ms: Date.now() - t0,
    rec: { id: `${ex.lesson}.${ex.i}`, lesson: ex.lesson, tab: ex.i, run: tab.run, hash: tabHash(tab), recordedAt: new Date().toISOString(), env: process.env.RECORD_ENV_INFO || ENV_INFO[tab.run] || tab.run, steps },
    debug: ok ? '' : (raw.slice(-3000) + '\n' + strip(r.err).slice(-3000)),
  };
}

export function normalise(s) {
  return String(s)
    .replace(/\b[0-9a-f]{8,10}-[a-z0-9]{5}\b/g, 'HASH-XXXXX')
    .replace(/-[a-z0-9]{5}\b/g, '-XXXXX')
    .replace(/\b\d+(\.\d+)?(ms|s|m|h|d)\b/g, 'AGE')
    .replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, 'IP')
    .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z/g, 'TIME')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, 'UID')
    .replace(/resourceVersion: "\d+"/g, 'resourceVersion: "N"')
    .replace(/[ \t]+/g, ' ');
}

async function pool(items, n, fn) {
  const res = [];
  let i = 0;
  await Promise.all(Array.from({ length: Math.max(1, n) }, async () => { while (i < items.length) { const k = i++; res[k] = await fn(items[k], k); } }));
  return res;
}

async function main() {
  const all = loadAll();
  const exs = collect(all);
  if (cmd === 'list') {
    for (const ex of exs) {
      const rec = readRecording(ex.lesson, ex.i);
      const state = ex.tab.run === 'none' ? 'illustrative' : !rec ? 'NOT RECORDED' : rec.hash !== tabHash(ex.tab) ? 'STALE' : 'recorded';
      console.log(`${ex.lesson}.${ex.i}\t${ex.tab.run}\t${state}`);
    }
    return;
  }
  const todo = exs.filter((ex) => envs.includes(ex.tab.run)).filter((ex) => {
    if (cmd === 'check' || force) return true;
    const rec = readRecording(ex.lesson, ex.i);
    return !rec || rec.hash !== tabHash(ex.tab);
  });
  if (!todo.length) { console.log(`nothing to ${cmd} (envs: ${envs.join(',')})`); return; }
  mkdirSync(REC_DIR, { recursive: true });
  let failed = 0, diffs = 0;
  await pool(todo, jobs, async (ex) => {
    const r = await execTab(ex);
    const id = `${ex.lesson}.${ex.i}`;
    if (!r.ok) { failed++; console.log(`FAIL ${id} (${ex.tab.run}, ${r.ms} ms)\n${r.debug}`); return; }
    if (cmd === 'check') {
      const old = readRecording(ex.lesson, ex.i);
      const same = old && old.steps.length === r.rec.steps.length && old.steps.every((s, k) => normalise(s.out) === normalise(r.rec.steps[k].out));
      if (!same) diffs++;
      console.log(`${same ? 'same' : 'DIFF'} ${id} (${ex.tab.run})`);
      return;
    }
    writeFileSync(recPath(ex.lesson, ex.i), JSON.stringify(r.rec, null, 1) + '\n');
    const bad = r.rec.steps.filter((s) => s.exit !== 0).length;
    console.log(`ok   ${id} (${ex.tab.run}, ${r.ms} ms${bad ? `, ${bad} step(s) exited non-zero` : ''})`);
  });
  console.log(`${cmd}: ${todo.length} example(s), ${failed} failed${cmd === 'check' ? `, ${diffs} differ after normalisation` : ''}`);
  if (failed) process.exitCode = 1;
}

if (process.argv[1] && process.argv[1].endsWith('examples.mjs')) main();
