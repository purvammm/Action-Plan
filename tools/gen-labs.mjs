// Generates labs/<folder>/README.md and labs/<folder>/cost.md from the lab content, so the
// files in the repository always match what the app shows. Called by tools/build.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROOT } from './load-content.mjs';

const require = createRequire(import.meta.url);
const Tokens = require('../src/lib/tokens.js');

const HOURS_PER_MONTH = 730;

export function priceText(C, id) {
  const p = C.facts.prices[id];
  if (!p) return `[unknown price ${id}]`;
  return `${Tokens.formatUsd(p.usd)} ${p.unit} (${p.region}, checked ${p.checked}, ${p.url})`;
}

export function resolveTokens(C, s) {
  return String(s).replace(Tokens.TOKEN_RE, (all, kind, arg) => {
    arg = arg.trim();
    try {
      if (kind === 'price') return priceText(C, arg);
      if (kind === 'cost') {
        const r = Tokens.evalCost(arg, C.facts.prices);
        const dates = [...new Set(r.ids.map((i) => C.facts.prices[i].checked))].join(', ');
        return `${Tokens.formatUsd(r.usd)} (ap-south-1 prices checked ${dates})`;
      }
      if (kind === 'fact') { const v = Tokens.getFact(C.facts, arg); return v === undefined ? `[unknown fact ${arg}]` : String(typeof v === 'object' && v.value !== undefined ? v.value : v); }
      if (kind === 'lesson') {
        for (const m of C.modules) for (const l of m.lessons || []) if (l.id === arg) return `lesson ${l.num} (${l.title})`;
        return arg;
      }
      if (kind === 'term') return arg;
      if (kind === 'kbd') return `\`${arg}\``;
    } catch (e) { return `[${e.message}]`; }
    return all;
  });
}

function fence(lang, code) {
  const ticks = code.includes('```') ? '````' : '```';
  return `${ticks}${lang || ''}\n${code.replace(/\s+$/, '')}\n${ticks}`;
}

export function blocksToMd(C, blocks) {
  if (blocks == null) return '';
  if (typeof blocks === 'string') return resolveTokens(C, blocks);
  if (!Array.isArray(blocks)) blocks = [blocks];
  const out = [];
  for (const b of blocks) {
    if (typeof b === 'string') { out.push(resolveTokens(C, b)); continue; }
    switch (b.type) {
      case 'md': out.push(resolveTokens(C, b.md)); break;
      case 'table': {
        const esc = (c) => resolveTokens(C, String(c)).replace(/\|/g, '\\|').replace(/\n/g, ' ');
        const rows = [`| ${b.head.map(esc).join(' | ')} |`, `|${b.head.map(() => '---').join('|')}|`, ...b.rows.map((r) => `| ${r.map(esc).join(' | ')} |`)];
        if (b.caption) out.push(`*${resolveTokens(C, b.caption)}*`);
        out.push(rows.join('\n'));
        break;
      }
      case 'callout': {
        const title = { tip: 'Tip', warn: 'Watch out', interview: 'Interview', prod: 'In production', note: 'Note', cost: 'Cost' }[b.kind] || 'Note';
        out.push(resolveTokens(C, `**${b.title || title}:** ${b.md}`).split('\n').map((l) => `> ${l}`).join('\n'));
        break;
      }
      case 'code': out.push(codeMd(C, b)); break;
      case 'example': {
        if (b.title) out.push(`**${b.title}**`);
        if (b.intro) out.push(resolveTokens(C, b.intro));
        for (const t of b.tabs) { out.push(`*${t.label}*`); out.push(codeMd(C, t)); }
        if (b.after) out.push(resolveTokens(C, b.after));
        break;
      }
      case 'steps': out.push(b.items.map((s, i) => `${i + 1}. ${resolveTokens(C, s)}`).join('\n')); break;
      case 'diagram': out.push(`*Diagram (shown in the course app): ${b.title}.* ${b.desc}`); break;
      case 'widget': out.push(`*Simulator in the course app: ${b.widget}${b.preset ? ` (${b.preset})` : ''}.*${b.caption ? ' ' + resolveTokens(C, b.caption) : ''}`); break;
      default: break;
    }
  }
  return out.join('\n\n');
}

function codeMd(C, b) {
  const parts = [];
  if (b.file) parts.push(`File \`${b.file}\`:`);
  parts.push(fence(b.lang, b.code));
  if (b.run && C.outputs[b.run.id]) {
    const o = C.outputs[b.run.id];
    parts.push(`Output (real, ran ${o.ranAt}${b.run.env === 'emulator' || b.run.emulator ? ' against AWS Emulator' : ' locally'}):`);
    parts.push(fence('text', o.out || '(no output)'));
  } else if (b.illustrative) {
    parts.push(`*Illustrative (not run): ${b.illustrative}*`);
    if (b.output) parts.push(fence('text', b.output));
  }
  return parts.join('\n\n');
}

export function labCost(C, lab) {
  const rows = [];
  let perHour = 0;
  let once = 0;
  for (const it of lab.cost.items || []) {
    let hourly = 0;
    let fixed = 0;
    let basis = '';
    if (it.price) {
      const p = C.facts.prices[it.price];
      if (!p) { rows.push({ label: it.label, basis: `unknown price ${it.price}`, hourly: 0, fixed: 0, note: it.note || '' }); continue; }
      if (it.per === 'lab') { fixed = p.usd * it.qty; basis = `${it.qty} × ${Tokens.formatUsd(p.usd)} ${p.unit}`; }
      else if (it.per === 'month') { hourly = p.usd * it.qty / 730; basis = `${it.qty} × ${Tokens.formatUsd(p.usd)} ${p.unit}, prorated over 730 hours`; }
      else { hourly = p.usd * it.qty; basis = `${it.qty} × ${Tokens.formatUsd(p.usd)} ${p.unit}`; }
      basis += ` ([price](${p.url}), checked ${p.checked})`;
    } else if (typeof it.usdPerHour === 'number') { hourly = it.usdPerHour; basis = `${Tokens.formatUsd(it.usdPerHour)} per hour`; }
    else if (typeof it.usdOnce === 'number') { fixed = it.usdOnce; basis = `${Tokens.formatUsd(it.usdOnce)} once`; }
    perHour += hourly;
    once += fixed;
    rows.push({ label: it.label, basis, hourly, fixed, note: it.note || '' });
  }
  const hours = lab.cost.sessionHours || 1;
  return { rows, perHour, once, session: perHour * hours + once, day: perHour * 24 + once, month: perHour * HOURS_PER_MONTH + once, hours };
}

// Writing only changed files keeps parallel builds from rewriting the same file at the same time.
function writeIfChanged(file, text) {
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text) return;
  fs.writeFileSync(file, text);
}

export function generateLabDocs(C) {
  const written = [];
  for (const m of C.modules) {
    const lab = m.lab;
    if (!lab || !lab.folder) continue;
    const dir = path.join(ROOT, lab.folder);
    if (!fs.existsSync(dir)) continue;
    const md = [];
    md.push(`# Lab ${m.num}: ${lab.title}`);
    md.push(`> Generated from the course content by \`tools/build.mjs\`. Edit \`src/content/\`, not this file.`);
    md.push(`**Module:** ${m.num} · ${m.title}  \n**Time:** about ${lab.minutes} minutes  \n**Portfolio project:** ${lab.project || '—'}${lab.milestone ? ` (${lab.milestone})` : ''}`);
    if (lab.billing && lab.billing.hourly) md.push(`> **Hourly-billed resources.** ${resolveTokens(C, lab.billing.warning)} Set a timer for ${lab.billing.timerMinutes} minutes and clean up before it ends.`);
    md.push(`## Goal\n\n${resolveTokens(C, lab.goal)}`);
    md.push(`## Done when\n\n${resolveTokens(C, lab.done)}`);
    md.push(`## How this lab was tested\n\n${resolveTokens(C, lab.ran)}`);
    md.push(`## Setup\n\n${blocksToMd(C, lab.setup)}`);
    md.push('## Steps');
    lab.steps.forEach((s, i) => {
      md.push(`### ${i + 1}. ${s.title}`);
      if (s.md) md.push(resolveTokens(C, s.md));
      if (s.code) md.push(codeMd(C, s.code));
      if (s.expect) md.push(`**Expected:** ${resolveTokens(C, s.expect)}`);
    });
    md.push(`## Verify\n\n${lab.verify.md ? resolveTokens(C, lab.verify.md) + '\n\n' : ''}${codeMd(C, lab.verify.code)}`);
    md.push('## If something goes wrong');
    md.push(lab.failures.map((f) => `- **${resolveTokens(C, f.symptom)}** Cause: ${resolveTokens(C, f.cause)} Fix: ${resolveTokens(C, f.fix)}`).join('\n'));
    md.push(`## Clean up\n\n${lab.cleanup.md ? resolveTokens(C, lab.cleanup.md) + '\n\n' : ''}${codeMd(C, lab.cleanup.code)}`);
    md.push(`## Reflection\n\n${resolveTokens(C, lab.reflection)}`);
    md.push('## Files\n\n- `starter/`: what you begin with\n- `solution/`: a finished version to compare with\n- `verify.sh`: prints PASS or FAIL per check\n- `cleanup.sh`: deletes everything this lab created\n- `cost.md`: what the lab costs, and what it costs if left running');
    writeIfChanged(path.join(dir, 'README.md'), md.join('\n\n') + '\n');
    written.push(path.join(lab.folder, 'README.md'));

    const k = labCost(C, lab);
    const f2 = (v) => Tokens.formatUsd(v);
    const cost = [];
    cost.push(`# Cost: lab ${m.num}, ${lab.title}`);
    cost.push('> Generated from the course content by `tools/build.mjs`. Prices are on-demand prices for the Asia Pacific (Mumbai) Region, ap-south-1, unless a row says otherwise. New accounts on the Free plan pay these amounts from their credits.');
    cost.push('| Resource | Basis | Per hour while running | Usage in one lab |\n|---|---|---|---|\n' + k.rows.map((r) => `| ${r.label} | ${r.basis}${r.note ? ` · ${r.note}` : ''} | ${f2(r.hourly)} | ${f2(r.fixed)} |`).join('\n'));
    cost.push(`**One lab session (${k.hours} h, then clean up):** ${f2(k.session)}  \n**If left running for 24 hours:** ${f2(k.day)}  \n**If left running for 30 days (${HOURS_PER_MONTH} h):** ${f2(k.month)}`);
    if (lab.cost.notes) cost.push(resolveTokens(C, lab.cost.notes));
    cost.push('Run `cleanup.sh`, then `../tools/sweep.sh`, before you stop. The sweep exits non-zero if anything billable is left.');
    writeIfChanged(path.join(dir, 'cost.md'), cost.join('\n\n') + '\n');
    written.push(path.join(lab.folder, 'cost.md'));
  }
  return written;
}
