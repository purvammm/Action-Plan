// Content audit: references, required fields, coverage targets, repeated filler and unsafe matches.
import { loadTAFB } from './load.mjs';

const T = loadTAFB();
const U = T.util;
const errors = [];
const warn = [];
const err = (m) => errors.push(m);

const ids = new Set();
for (const list of [T.activities, T.experiences, T.situations, T.sources, T.methods]) {
  for (const x of list) { if (ids.has(x.id)) err(`duplicate id ${x.id}`); ids.add(x.id); }
}

// Sources
for (const s of T.sources) {
  for (const k of ['short', 'authors', 'year', 'title', 'venue', 'url', 'type', 'access', 'supports', 'limits']) if (!s[k]) err(`source ${s.id} missing ${k}`);
  if (!/^https:\/\//.test(s.url)) err(`source ${s.id} url not https`);
}
// Methods
for (const m of T.methods) {
  if (!T.supportLabels[m.support]) err(`method ${m.id} bad support ${m.support}`);
  for (const r of m.refs) if (!U.SRC[r]) err(`method ${m.id} unknown ref ${r}`);
  if (m.refs.length === 0 && m.support !== 'uncertain') err(`method ${m.id} has no refs but is not uncertain`);
}
// Activities
const allText = [];
for (const a of T.activities) {
  for (const k of ['t', 's', 'd', 'sign', 'stop', 'alt', 'rem', 'why', 'more', 'pl', 'dirs', 'out', 'en', 'ar', 'meets', 'm', 'fit', 'g']) if (a[k] == null || a[k] === '') err(`activity ${a.id} missing ${k}`);
  if (!U.M[a.m]) err(`activity ${a.id} unknown method ${a.m}`);
  if (!T.fitLabels[a.fit]) err(`activity ${a.id} bad fit ${a.fit}`);
  if (!U.G[a.g]) err(`activity ${a.id} unknown group ${a.g}`);
  if (!U.A[a.alt]) err(`activity ${a.id} alt ${a.alt} unknown`);
  else if (U.A[a.alt].m === a.m) warn.push(`activity ${a.id}: alternative ${a.alt} uses the same method (${a.m})`);
  if (a.s.length < 1 || a.s.length > 3) err(`activity ${a.id} must have 1-3 steps`);
  if (!(a.d[0] <= a.d[1])) err(`activity ${a.id} bad duration`);
  for (const r of U.refIds(a.more)) if (!U.SRC[r]) err(`activity ${a.id} unknown ref ${r}`);
  if (a.fit !== 'practical' && U.refIds(a.more).length === 0) err(`activity ${a.id} is ${a.fit} but cites nothing`);
  if (a.fit === 'practical' && !/practical|play|personal experiment|untested|no .*stud|no trial/i.test(a.more) && U.refIds(a.more).length === 0) err(`activity ${a.id} practical but not labelled`);
  if (/\b(just let go|think positive|practise mindfulness)\b/i.test(a.s.join(' '))) err(`activity ${a.id} vague instruction`);
  if (a.req.breath && !/stop/i.test(a.stop)) err(`activity ${a.id} breathing without stop rule`);
  if (a.hn) {
    const r = a.req || {};
    if (r.move >= 2 || r.sound || r.speak || r.write || r.breath || r.screen || r.private || r.object || r.other || r.stand || !a.disc || a.d[0] > 30) err(`activity ${a.id} marked Help-me-now but breaks a condition`);
  }
  for (const t of (a.only || '').split(/\s+/).filter(Boolean)) {
    const [k, v] = [t.slice(0, 1), t.slice(2)];
    const okTok = (k === 'f' && U.F[v]) || (k === 'e' && U.E[v]) || (k === 's' && U.S[v]) || (k === 'd' && U.D[v]) || (k === 'p' && ['work', 'home', 'transit', 'outdoors', 'bed'].includes(v)) || (k === 'n' && v === 'night') || (k === 'm' && T.directions.some((d) => d.id === v));
    if (!okTok) err(`activity ${a.id} bad only token ${t}`);
  }
  allText.push(...a.s, a.sign, a.stop, a.why);
}
// Experiences
const refAct = new Set();
for (const e of T.experiences) {
  for (const k of ['n', 't', 'u', 'need', 'f', 'fb', 'w', 'l', 'en', 'dir', 'nd']) if (!e[k]) err(`experience ${e.id} missing ${k}`);
  if (!U.F[e.fam]) err(`experience ${e.id} unknown family`);
  for (const k of ['f', 'fb', 'l']) { if (!U.A[e[k][0]]) err(`experience ${e.id} ${k} unknown activity ${e[k][0]}`); else refAct.add(e[k][0]); if (!e[k][1]) err(`experience ${e.id} ${k} has no specific text`); }
  if (e.f[0] === e.fb[0]) err(`experience ${e.id} first move and fallback are the same`);
  else if (U.A[e.f[0]] && U.A[e.fb[0]] && U.A[e.f[0]].m === U.A[e.fb[0]].m) warn.push(`experience ${e.id}: fallback uses the same method as the first move`);
  for (const k of ['f', 'fb']) { const a = U.A[e[k][0]]; if (a && T.engine.blocks(a, { mode: 'exp', e: e.id, limits: {} })) err(`experience ${e.id} ${k} ${a.id} is blocked in its own context: ${T.engine.blocks(a, { mode: 'exp', e: e.id, limits: {} })}`); }
  for (const k of U.words(e.kin || '')) if (!U.E[k]) err(`experience ${e.id} unknown neighbour ${k}`);
  for (const k of U.words(e.avoid || '')) if (!U.A[k]) err(`experience ${e.id} unknown avoid ${k}`);
  if (U.words(e.avoid || '').includes(e.f[0]) || U.words(e.avoid || '').includes(e.fb[0])) err(`experience ${e.id} avoids its own first move or fallback`);
  if (!T.directions.some((d) => d.id === e.dir)) err(`experience ${e.id} bad dir`);
  if (e.why) for (const r of U.refIds(e.why)) if (!U.SRC[r]) err(`experience ${e.id} bad ref ${r}`);
  if (e.loop && !U.L[e.loop]) err(`experience ${e.id} unknown loop`);
  allText.push(e.n, e.t, e.u, e.need, e.f[1], e.fb[1], e.w, e.l[1]);
}
// Situations
for (const s of T.situations) {
  for (const k of ['ctx', 'feel', 'cue', 'f', 'fb', 'w', 'l']) if (!s[k]) err(`situation ${s.id} missing ${k}`);
  for (const k of ['f', 'fb', 'l', 'joy']) if (s[k]) { if (!U.A[s[k][0]]) err(`situation ${s.id} ${k} unknown ${s[k][0]}`); else refAct.add(s[k][0]); }
  if (s.f[0] === s.fb[0]) err(`situation ${s.id} first and fallback equal`);
  for (const k of ['f', 'fb', 'joy']) { const a = s[k] && U.A[s[k][0]]; const b = a && T.engine.blocks(a, { mode: 'sit', s: s.id, limits: {}, kitHas: true }); if (b) err(`situation ${s.id} ${k} ${a.id} is blocked in its own context: ${b}`); }
  for (const e of U.words(s.feel)) if (!U.E[e]) err(`situation ${s.id} unknown feeling ${e}`);
  for (const v of s.vars || []) { if (!U.E[v.e]) err(`situation ${s.id} var unknown ${v.e}`); if (!U.A[v.f[0]]) err(`situation ${s.id} var act unknown`); else refAct.add(v.f[0]); }
  if (s.loop && !U.L[s.loop]) err(`situation ${s.id} unknown loop`);
}
for (const l of T.loops) for (const st of l.steps) { if (!U.A[st.m[0]]) err(`loop ${l.id} unknown act ${st.m[0]}`); else refAct.add(st.m[0]); }
for (const n of T.neighbours) { if (!U.E[n.a] || !U.E[n.b]) err(`neighbour ${n.a}/${n.b} unknown`); if (n.ref && !U.SRC[n.ref]) err('neighbour ref'); }
for (const c of T.claims) { for (const k of ['right', 'wrong', 'limits', 'safety']) for (const r of U.refIds(c[k])) if (!U.SRC[r]) err(`claim ${c.id} ref ${r}`); for (const a of c.instead) if (!U.A[a]) err(`claim ${c.id} instead ${a}`); else refAct.add(a); }
for (const d of T.desires) for (const a of U.words(d.acts)) if (!U.A[a]) err(`desire ${d.id} act ${a}`); else refAct.add(a);
for (const c of T.cues) for (const e of U.words(c.e)) if (!U.E[e]) err(`cue ${c.id} exp ${e}`);
for (const q of T.quick) { if (!U.E[q.e]) err(`quick ${q.id}`); for (const e of U.words(q.more)) if (!U.E[e]) err(`quick ${q.id} more ${e}`); }
for (const p of T.phrases) for (const t of U.words(p.t)) { if (t === 'help' || t === 'lift') continue; const [ty, id] = t.split(':'); const m = { e: U.E, s: U.S, a: U.A, d: U.D }[ty]; if (!m || !m[id]) err(`phrase ${p.p} target ${t}`); }
for (const r of T.research) for (const p of (r.p || []).concat((r.list || []).map((x) => x[1]), r.after || [])) for (const id of U.refIds(p)) if (!U.SRC[id]) err(`research ${r.id} ref ${id}`);

// Every source is cited somewhere visible
const cited = new Set();
const scan = (t) => U.refIds(t || '').forEach((i) => cited.add(i));
T.activities.forEach((a) => scan(a.more)); T.experiences.forEach((e) => scan(e.why)); T.claims.forEach((c) => ['right', 'wrong', 'limits', 'safety'].forEach((k) => scan(c[k])));
T.research.forEach((r) => (r.p || []).concat((r.list || []).map((x) => x[1]), r.after || []).forEach(scan));
T.methods.forEach((m) => m.refs.forEach((i) => cited.add(i))); T.neighbours.forEach((n) => n.ref && cited.add(n.ref));
T.support.india.forEach((s) => cited.add(s.ref)); scan(T.support.elsewhere);
for (const s of T.sources) if (!cited.has(s.id)) err(`source ${s.id} is never cited`);

// Orphans: every activity is reachable from a feeling, situation, loop, desire, claim or Help me now
for (const a of T.activities) if (!refAct.has(a.id) && !a.hn && !a.kit) warn.push(`activity ${a.id} is only reachable through matching and Explore`);

// Repeated filler: identical long sentences used in many places
const seen = new Map();
for (const t of allText) { const k = t.trim(); if (k.length > 40) seen.set(k, (seen.get(k) || 0) + 1); }
for (const [k, n] of seen) if (n > 3) warn.push(`text repeated ${n} times: "${k.slice(0, 70)}..."`);

// Coverage targets
const c = U.count();
if (c.experiences < 50) err('fewer than 50 experiences');
if (c.situations < 25) err('fewer than 25 situations');
if (c.activities < 35) err('fewer than 35 activities');
if (c.enjoy < 12) err('fewer than 12 enjoyable activities');
for (const k of ['now', 'forward', 'relive']) if (!T.activities.some((a) => a.joy === k)) err(`no enjoyable activity of kind ${k}`);

// Unsafe matches: run the engine over many constraint combinations
const E = T.engine;
const limitsAll = ['cantMove', 'noSound', 'noWriting', 'noBreath', 'noCall', 'tooTired'];
const places = [null, 'work', 'home', 'transit', 'outdoors', 'bed'];
const times = [null, '20s', '1m', '3m', '5m', '10m', '20m'];
let runs = 0, empties = 0;
const entries = [{ mode: 'now' }, { mode: 'lift' }, { mode: 'unknown', e: 'off' }]
  .concat(T.experiences.map((e) => ({ mode: 'exp', e: e.id })))
  .concat(T.situations.map((s) => ({ mode: 'sit', s: s.id })));
for (const base of entries) for (const place of places) for (const time of times) for (let mask = 0; mask < 64; mask += 7) {
  const limits = {}; limitsAll.forEach((k, i) => { if (mask & (1 << i)) limits[k] = true; });
  const ctx = Object.assign({}, base, { place, time, limits, company: place === 'transit' || place === 'work' ? 'people' : null, kitHas: false });
  const r = E.recommend(ctx, []);
  runs++;
  if (r.empty) { empties++; continue; }
  const a = r.a, q = a.req || {};
  const bad = (limits.cantMove && q.move >= 2) || (limits.noSound && (q.sound || q.speak)) || (limits.noWriting && q.write) || (limits.noBreath && q.breath) ||
    (limits.noCall && q.other) || (limits.tooTired && q.think >= 2) || (time && a.d[0] > E.TIME[time]) || (ctx.company === 'people' && (!a.disc || q.private));
  if (bad) err(`constraint violated: ${JSON.stringify(ctx)} -> ${a.id}`);
  const e = base.e && U.E[base.e];
  if (e && U.words(e.avoid || '').includes(a.id)) err(`avoided activity suggested for ${e.id}: ${a.id}`);
  if (base.e === 'panic-like' && q.breath) err('breath focus suggested for panic-like sensations');
  if (['grief', 'hopeless', 'low-mood'].includes(base.e) && a.id === 'warm-memory') err('happy memory suggested for very low mood');
  if (base.mode === 'now' && !a.hn) err('Help me now gave a non-quick action');
}
if (E.recommend({ place: 'driving' }).driving !== true) err('driving does not stop exercises');

console.log('Counts:', JSON.stringify(c));
console.log(`Engine runs: ${runs}, empty results handled: ${empties}`);
if (warn.length) console.log(`Notes (${warn.length}):\n  ` + warn.join('\n  '));
if (errors.length) { console.error(`\nFAILED with ${errors.length} problem(s):\n  ` + errors.join('\n  ')); process.exit(1); }
console.log('All content checks passed.');
