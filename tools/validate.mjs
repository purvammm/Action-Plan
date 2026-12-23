#!/usr/bin/env node
// Validate course content. Exit code 1 on any error.
//   node tools/validate.mjs                 all content (missing modules are warnings)
//   node tools/validate.mjs --module m06    one module (missing parts are errors)
//   node tools/validate.mjs --manifests     also run kubeconform on every manifest
//   node tools/validate.mjs --strict        warnings become errors (used for release builds)
import { loadAll, validateAll, collectManifests, ROOT } from './lib/content.mjs';
import { validateExtras } from './lib/extras.mjs';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
const only = args.includes('--module') ? args[args.indexOf('--module') + 1] : null;
const strict = args.includes('--strict');
let all;
try { all = loadAll(); } catch (e) { console.error(e.message); process.exit(1); }
const { errs, warn, plan, minutes } = validateAll(all, { only });
if (!only) validateExtras(all, errs, warn);

if (args.includes('--manifests')) {
  const kc = process.env.KUBECONFORM || join(ROOT, '..', '.toolcache', 'bin', 'kubeconform');
  if (!existsSync(kc)) warn.push('kubeconform not found; skipped manifest checks (set KUBECONFORM)');
  else {
    const ms = collectManifests(all).filter((m) => !only || m.where.startsWith(only) || m.where.startsWith('l' + only.slice(1).replace(/^0/, '') + '.'));
    const dir = mkdtempSync(join(tmpdir(), 'kc-'));
    ms.forEach((m, i) => writeFileSync(join(dir, `${String(i).padStart(4, '0')}.yaml`), m.body));
    try {
      const out = execFileSync(kc, ['-strict', '-summary', '-output', 'json', '-kubernetes-version', '1.38.0',
        '-schema-location', 'default',
        '-schema-location', 'https://raw.githubusercontent.com/datreeio/CRDs-catalog/main/{{.Group}}/{{.ResourceKind}}_{{.ResourceAPIVersion}}.json',
        '-ignore-missing-schemas', dir], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      const r = JSON.parse(out);
      for (const res of r.resources || []) {
        if (res.status === 'statusInvalid' || res.status === 'statusError') {
          const i = Number(res.filename.match(/(\d{4})\.yaml$/)[1]);
          errs.push(`manifest in ${ms[i].where}: ${res.kind || ''} ${res.name || ''} ${res.msg}`);
        }
      }
      console.log(`kubeconform: ${JSON.stringify(r.summary)}`);
    } catch (e) {
      const out = String(e.stdout || '');
      try {
        const r = JSON.parse(out);
        for (const res of r.resources || []) if (res.status === 'statusInvalid' || res.status === 'statusError') {
          const i = Number(res.filename.match(/(\d{4})\.yaml$/)[1]);
          errs.push(`manifest in ${ms[i].where}: ${res.kind || ''} ${res.name || ''} ${res.msg}`);
        }
        console.log(`kubeconform: ${JSON.stringify(r.summary)}`);
      } catch { errs.push('kubeconform failed: ' + (e.stderr || e.message)); }
    }
    rmSync(dir, { recursive: true, force: true });
  }
}

for (const w of warn) console.log('warn: ' + w);
for (const e of errs) console.log('ERROR: ' + e);
const failed = errs.length || (strict && warn.length);
console.log(`${failed ? 'FAILED' : 'OK'}: ${errs.length} errors, ${warn.length} warnings; ${plan.length} sessions, ${minutes} minutes${only ? ` (module ${only})` : ''}`);
process.exit(failed ? 1 : 0);
