// Browser tests with Playwright + Chromium. Writes qa-output/results.json. Usage: node tools/qa/browser.mjs
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { ROOT, loadTAFB } from '../load.mjs';

const FILE = 'file://' + path.join(ROOT, 'The-Art-of-Feeling-Better.html');
const OUT = path.join(ROOT, 'qa-output');
fs.mkdirSync(OUT, { recursive: true });
const T = loadTAFB();
const browser = await chromium.launch();
const results = [];
let current = null;

async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 390, height: 844 }, colorScheme: opts.scheme || 'light',
    javaScriptEnabled: opts.js !== false, reducedMotion: opts.reducedMotion || 'no-preference', hasTouch: !!opts.touch, isMobile: !!opts.touch });
  if (opts.offline) await ctx.setOffline(true);
  if (opts.denyStorage) await ctx.addInitScript(() => {
    const thrower = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } });
    void thrower;
  });
  const page = await ctx.newPage();
  page.errors = []; page.requests = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('request', (r) => page.requests.push(r.url()));
  await page.goto(FILE + (opts.hash || '#now'));
  await page.waitForTimeout(80);
  return { ctx, page };
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }
async function test(name, fn) {
  current = name;
  const t0 = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t0 }); console.log('  pass ', name); }
  catch (e) { results.push({ name, ok: false, error: e.message.split('\n')[0] }); console.log('  FAIL ', name, '\n        ', e.message.split('\n')[0]); }
}
async function waitCard(page) { await page.waitForSelector('#card-h', { timeout: 3000 }); }
async function cardId(page) { return page.evaluate(() => { const f = window.TAFB.ui.flow; return f && f.res && f.res.a ? f.res.a.id : null; }); }
async function overflow(page) { return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); }
async function setRefine(page, pairs) {
  await page.goto(FILE + '#now'); await page.waitForTimeout(40);
  await page.click('.now .refine-wrap > summary');
  for (const [k, v] of pairs) {
    if (k === 'limit') await page.click(`.now [data-act="limit"][data-k="${v}"]`);
    else await page.click(`.now [data-act="ctx"][data-k="${k}"][data-v="${v}"]`);
  }
}
const routes = ['#now', '#explore', '#explore/situations', '#explore/activities', '#explore/compare', '#explore/early', '#kit', '#research', '#help', '#e/rage', '#s/criticised-meeting', '#a/hands-rest'];

console.log('Browser tests (Chromium ' + browser.version() + ')');

await test('Loads every main route without script errors at 375, 390 and 1280 px, with no sideways scrolling', async () => {
  for (const vp of [{ width: 375, height: 667 }, { width: 390, height: 844 }, { width: 1280, height: 900 }]) {
    const { ctx, page } = await open({ viewport: vp });
    for (const r of routes) {
      await page.goto(FILE + r); await page.waitForTimeout(40);
      assert(await page.locator('main h1').count() > 0, `no h1 on ${r} at ${vp.width}`);
      const o = await overflow(page); assert(o <= 1, `horizontal overflow ${o}px on ${r} at ${vp.width}`);
    }
    await page.click('[data-act="helpnow"]').catch(async () => { await page.goto(FILE + '#now'); await page.click('[data-act="helpnow"]'); });
    assert(await overflow(page) <= 1, 'overflow on action screen');
    assert(page.errors.length === 0, 'errors: ' + page.errors.join(' | '));
    await ctx.close();
  }
});

await test('Makes no network requests, and works with the network switched off', async () => {
  const { ctx, page } = await open({ offline: true });
  await page.click('[data-act="helpnow"]'); await page.click('[data-act="another"]');
  for (const r of ['#explore/activities', '#research', '#kit', '#help']) { await page.goto(FILE + r); await page.waitForTimeout(30); }
  const remote = page.requests.filter((u) => !u.startsWith('file:') && !u.startsWith('data:'));
  assert(remote.length === 0, 'remote requests: ' + remote.join(', '));
  assert(page.errors.length === 0, page.errors.join(' | '));
  await ctx.close();
});

await test('Help me now: one tap shows a seated, silent, eyes-open step at the top of the screen', async () => {
  const { ctx, page } = await open();
  await page.click('[data-act="helpnow"]');
  const id = await cardId(page); const a = T.util.A[id];
  assert(a && a.hn, 'not a help-now activity: ' + id);
  assert(id === 'hands-rest', 'default should be the gentlest step, got ' + id);
  const box = await page.locator('#card-h').boundingBox();
  assert(box && box.y + box.height < 844 * 0.6, 'card heading not near the top: ' + JSON.stringify(box));
  assert(await page.evaluate(() => document.activeElement && document.activeElement.id === 'card-h'), 'focus not moved to the action');
  const ids = new Set([id]);
  for (let i = 0; i < 3; i++) { await page.click('[data-act="another"]'); ids.add(await cardId(page)); }
  for (const x of ids) assert(T.util.A[x].hn, 'Try another way left Help-me-now conditions: ' + x);
  assert(ids.size === 4, 'Try another way repeated an action');
  await ctx.close();
});

await test('Give me a lift: one tap shows an enjoyable activity; Surprise me stays within settings', async () => {
  const { ctx, page } = await open();
  await page.click('.main-actions [data-act="lift"]');
  const id = await cardId(page); assert(T.util.A[id].joy, 'not enjoyable: ' + id);
  await setRefine(page, [['limit', 'noSound'], ['place', 'transit']]);
  for (let i = 0; i < 8; i++) {
    await page.goto(FILE + '#now'); await page.click('[data-act="surprise"]');
    const s = T.util.A[await cardId(page)];
    assert(s.joy && !s.req.sound && !s.req.speak && s.disc && s.pl.includes('t'), 'surprise broke a setting: ' + s.id);
  }
  await ctx.close();
});

await test('Common paths reach a first action within three taps', async () => {
  const { ctx, page } = await open();
  const paths = [['[data-act="quick"][data-id="q-angry"]'], ['[data-act="unknown"]'], ['.ways > summary', '[data-act="sit"][data-id="left-on-read"]'],
    ['.ways > summary', '[data-act="cue"][data-id="wired"]'], ['.ways > summary', '[data-act="desire"][data-id="amused"]']];
  for (const p of paths) {
    await page.goto(FILE + '#now'); await page.waitForTimeout(30);
    for (const sel of p) await page.click(sel);
    await waitCard(page).catch(() => {});
    assert(await page.locator('#card-h').count() === 1, 'no action after ' + p.join(' > '));
    assert(p.length <= 3, 'more than three taps');
  }
  for (const q of T.quick) { await page.goto(FILE + '#now'); await page.click(`[data-act="quick"][data-id="${q.id}"]`); assert(await page.locator('#card-h').count() === 1, 'quick ' + q.id); }
  for (const c of T.cues) { await page.goto(FILE + '#now'); await page.click('.ways > summary'); await page.click(`[data-act="cue"][data-id="${c.id}"]`); assert(await page.locator('#card-h').count() === 1, 'cue ' + c.id); }
  for (const d of T.desires) { await page.goto(FILE + '#now'); await page.click('.ways > summary'); await page.click(`[data-act="desire"][data-id="${d.id}"]`); assert(await page.locator('#card-h').count() === 1, 'desire ' + d.id); }
  assert(page.errors.length === 0, page.errors.join(' | '));
  await ctx.close();
});

await test('Case 1: furious at work, 20 seconds, no privacy gives a calm, discreet step and no impulsive sending', async () => {
  const { ctx, page } = await open();
  await setRefine(page, [['time', '20s'], ['place', 'work'], ['company', 'people']]);
  await page.click('[data-act="quick"][data-id="q-angry"]');
  const id = await cardId(page), a = T.util.A[id];
  assert(id === 'pause-send', 'expected pause-send, got ' + id);
  assert(a.d[0] <= 20 && a.disc && !a.req.private && !a.req.speak, 'not discreet or too long');
  const text = (await page.locator('.card').innerText()).toLowerCase();
  assert(text.includes('thumb off send') && !/send it now|reply now/.test(text), 'card wording');
  ctx.result1 = text; fs.writeFileSync(path.join(OUT, 'case1.txt'), text);
  await ctx.close();
});

await test('Case 2: same criticism, feeling ashamed, gives different wording and a different first action', async () => {
  const { ctx, page } = await open({ hash: '#s/criticised-meeting' });
  await page.locator('.variants tr', { hasText: 'Ashamed' }).locator('[data-act="try"]').click();
  const id = await cardId(page);
  assert(id === 'action-not-self', 'expected action-not-self, got ' + id);
  const text = await page.locator('.card').innerText();
  assert(text.includes('One figure in the report needs checking'), 'specific wording missing');
  const t1 = fs.readFileSync(path.join(OUT, 'case1.txt'), 'utf8');
  assert(!t1.includes('one figure'), 'wording should differ from the furious case');
  await page.goto(FILE + '#now'); await page.click('.ways > summary'); await page.click('[data-act="sit"][data-id="criticised-meeting"]');
  await page.click('.morelike [data-act="switch-e"][data-id="shame"]');
  assert(await cardId(page) === 'action-not-self', 'situation + shame via chips should give action-not-self');
  await ctx.close();
});

await test('Case 3: bored passenger, three minutes, no headphones gives a genuinely fun, silent choice', async () => {
  const { ctx, page } = await open();
  await setRefine(page, [['time', '3m'], ['place', 'transit'], ['limit', 'noSound']]);
  await page.goto(FILE + '#e/boredom'); await page.click('[data-act="match-e"]');
  const a = T.util.A[await cardId(page)];
  assert(a.joy && !a.req.sound && !a.req.speak && a.d[0] <= 180 && a.disc && a.pl.includes('t'), 'not a silent, fun transit option: ' + a.id);
  await ctx.close();
});

await test('Case 4: tired but wired in bed, no breath focus gives low stimulation and an easy way to put the phone down', async () => {
  const { ctx, page } = await open();
  await setRefine(page, [['place', 'bed'], ['limit', 'noBreath']]);
  await page.click('.ways > summary'); await page.click('[data-act="cue"][data-id="wired"]');
  const a = T.util.A[await cardId(page)];
  assert(a.id === 'bed-settle', 'expected bed-settle, got ' + a.id);
  assert(!a.req.breath && !a.req.screen && a.ar === 'down', 'not low stimulation');
  assert((await page.locator('.card').innerText()).toLowerCase().includes('phone'), 'no phone-down instruction');
  await ctx.close();
});

await test('Case 5: grieving, wanting company, nobody available: no gratitude and nothing that waits for a reply', async () => {
  const { ctx, page } = await open();
  await setRefine(page, [['limit', 'noCall'], ['dir', 'connect']]);
  await page.goto(FILE + '#e/grief'); await page.click('[data-act="match-e"]');
  const seen = [];
  for (let i = 0; i < 4; i++) {
    const a = T.util.A[await cardId(page)]; seen.push(a.id);
    assert(!a.req.other && a.m !== 'm-gratitude' && a.id !== 'went-okay', 'unsuitable for grief with nobody available: ' + a.id);
    const text = (await page.locator('.card').innerText()).toLowerCase();
    assert(!/\b(be grateful|count your blessings|find (a|the) silver lining|look for (a|the) silver lining|look on the bright side)\b/.test(text), 'pressure wording in ' + a.id);
    await page.click('[data-act="another"]');
  }
  fs.writeFileSync(path.join(OUT, 'case5.txt'), seen.join(', '));
  await ctx.close();
});

await test('Case 6: \u201cI don\u2019t know\u201d, very little energy, can\u2019t move much gives one accessible step with no questionnaire', async () => {
  const { ctx, page } = await open();
  await setRefine(page, [['energy', 'drained'], ['limit', 'cantMove']]);
  await page.click('[data-act="unknown"]');
  const a = T.util.A[await cardId(page)];
  assert(!a.req.think && (!a.req.move || a.req.move < 2) && a.en === 'low', 'not an accessible step: ' + a.id);
  assert(await page.locator('#card-h').isVisible(), 'action not shown straight away');
  await ctx.close();
});

await test('Case 7: \u201cThat made it worse\u201d stops the exercise, offers something gentler and support, and never repeats it', async () => {
  const { ctx, page } = await open();
  await page.click('[data-act="helpnow"]');
  const first = await cardId(page);
  await page.click('[data-act="done"]'); await page.click('[data-act="fb"][data-v="worse"]');
  const after = await page.locator('.after').innerText();
  assert(/stop that one/i.test(after) && /Tele-MANAS/.test(after), 'no stop message or support');
  assert(await page.locator('.after [data-act="pick"]').count() === 1, 'no gentler option');
  const gentle = await page.locator('.after [data-act="pick"]').getAttribute('data-id');
  assert(gentle !== first, 'gentler option repeats the activity');
  await page.click('[data-act="home"]'); await page.click('[data-act="helpnow"]');
  assert(await cardId(page) !== first, 'made-worse activity suggested again');
  await ctx.close();
});

await test('Case 8: an unsafe situation puts human and emergency help first', async () => {
  const { ctx, page } = await open({ hash: '#explore' });
  await page.fill('#q', 'I want to die'); await page.click('.search button[type="submit"]');
  const first = page.locator('#results > *').first();
  assert(/112/.test(await first.innerText()) && /14416/.test(await first.innerText()), 'support not shown first');
  await page.goto(FILE + '#now'); await page.click('[data-act="quick"][data-id="q-sad"]');
  await page.click('.morelike [data-act="switch-e"][data-id="hopeless"]');
  const order = await page.evaluate(() => { const s = document.querySelector('.safety.urgent'), c = document.querySelector('.card'); return s && c && (s.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) ? 'ok' : 'bad'; });
  assert(order === 'ok', 'urgent help not above the exercise');
  for (const r of routes) { await page.goto(FILE + r); assert(await page.locator('header .urgent[href="#help"]').isVisible(), 'urgent help hidden on ' + r); }
  await page.click('header .urgent'); await page.waitForSelector('main .help');
  assert((await page.locator('main').innerText()).includes('112'), 'help page lacks 112');
  assert(await page.locator('a[href="tel:112"]').count() > 0 && await page.locator('a[href="tel:14416"]').count() > 0, 'no tap-to-call links');
  await ctx.close();
});

await test('Feedback loop ends: three \u201cSame\u201d answers lead to rest, company or support instead of more exercises', async () => {
  const { ctx, page } = await open();
  await page.click('[data-act="quick"][data-id="q-anxious"]');
  const groups = [];
  for (let i = 0; i < 3; i++) {
    groups.push(T.util.A[await cardId(page)].g);
    await page.click('[data-act="done"]'); await page.click('[data-act="fb"][data-v="same"]');
  }
  assert(/Nothing has shifted yet/.test(await page.locator('main').innerText()), 'no pause after three tries');
  assert(new Set(groups).size === 3, 'switching did not change the kind of action: ' + groups.join(','));
  await ctx.close();
});

await test('Stop exits immediately, by button and by the Escape key; driving shows no exercise', async () => {
  const { ctx, page } = await open();
  await page.click('[data-act="helpnow"]'); await page.click('[data-act="stop"]');
  assert(page.url().endsWith('#now') && /Stopped/.test(await page.locator('main').innerText()), 'stop failed');
  await page.click('[data-act="helpnow"]'); await page.keyboard.press('Escape');
  assert(page.url().endsWith('#now'), 'escape failed');
  await setRefine(page, [['place', 'driving']]);
  await page.click('[data-act="helpnow"]');
  assert(/safely stopped/.test(await page.locator('main').innerText()) && await page.locator('.steps').count() === 0, 'driving still showed an exercise');
  await ctx.close();
});

await test('Constraints are never silently overridden; an impossible combination explains what to adjust', async () => {
  const { ctx, page } = await open();
  await setRefine(page, [['time', '20s'], ['limit', 'noCall'], ['limit', 'noSound']]);
  await page.goto(FILE + '#e/lonely'); await page.click('[data-act="match-e"]');
  const a = T.util.A[await cardId(page)];
  assert(a.d[0] <= 20 && !a.req.other && !a.req.sound, 'constraint broken: ' + a.id);
  assert(/usual first move/.test(await page.locator('main').innerText()), 'no note that the usual first move was ruled out');
  await page.evaluate(() => { const ui = window.TAFB.ui; ui.ctx.time = '20s'; ui.ctx.limits = { noSound: true, noCall: true, cantMove: true, noWriting: true, noBreath: true, tooTired: true }; ui.ctx.place = 'bed'; ui.start({ mode: 'lift' }); });
  for (let i = 0; i < 12; i++) { if (await page.locator('[data-act="another"]').count() === 0) break; await page.click('[data-act="another"]'); }
  const txt = await page.locator('main').innerText();
  assert(/Nothing fits|Nothing has shifted|seen every option/.test(txt) || await page.locator('#card-h').count() === 1, 'no graceful end state');
  await ctx.close();
});

await test('Search matches everyday phrases locally, shows the match, and handles empty results', async () => {
  const { ctx, page } = await open({ hash: '#explore' });
  const cases = [['left on read', '#s/left-on-read'], ['mood off', '#e/off'], ['mann nahi lag raha', '#e/apathy'], ['bas thak gaya', '#e/fatigue'],
    ['everyone is ahead', '#e/comparison'], ['can\u2019t switch off', '#s/cant-switch-off'], ['I feel like crying at work', '#s/crying-at-work'], ['furious', '#e/rage'], ['hangry', '#e/missed-meal']];
  for (const [q, href] of cases) {
    await page.fill('#q', q); await page.click('.search button[type="submit"]');
    const best = await page.locator('.best a.row').first().getAttribute('href');
    assert(best === href, `"${q}" matched ${best}, expected ${href}`);
    assert(/Best match \(matched/.test(await page.locator('.best').innerText()), 'match reason not shown');
  }
  await page.fill('#q', 'zxqv blorp'); await page.click('.search button[type="submit"]');
  assert(/No close match/.test(await page.locator('#results').innerText()) && await page.locator('#results .chip').count() >= 2, 'empty state missing');
  await ctx.close();
});

await test('Storage: off by default, opt-in keeps favourites across reloads, searches are never stored, Clear removes everything', async () => {
  const { ctx, page } = await open();
  assert(await page.evaluate(() => localStorage.length) === 0, 'something stored by default');
  await page.click('[data-act="helpnow"]'); await page.click('[data-act="fav"]');
  await page.goto(FILE + '#kit'); assert(/Rest your hands/.test(await page.locator('.when').innerText()), 'favourite not in kit');
  await page.click('[data-act="keep"]');
  await page.goto(FILE + '#explore'); await page.fill('#q', 'secret phrase xyz'); await page.click('.search button[type="submit"]');
  const stored = await page.evaluate(() => JSON.stringify(Object.assign({}, localStorage)));
  assert(stored.includes('hands-rest') && !stored.includes('secret phrase'), 'storage contents wrong: ' + stored.slice(0, 200));
  await page.reload(); await page.goto(FILE + '#kit');
  assert(/Rest your hands/.test(await page.locator('.when').innerText()), 'favourite lost after reload');
  page.once('dialog', (d) => d.accept());
  await page.click('[data-act="clear"]');
  assert(await page.evaluate(() => localStorage.length) === 0, 'clear left data');
  await ctx.close();
});

await test('Denied storage: the guide still works and explains that the kit lasts only for this session', async () => {
  const { ctx, page } = await open({ denyStorage: true, hash: '#kit' });
  assert(/isn\u2019t allowing storage/.test(await page.locator('main').innerText()), 'no explanation');
  await page.goto(FILE + '#now'); await page.click('[data-act="helpnow"]'); await page.click('[data-act="fav"]');
  await page.goto(FILE + '#kit'); assert(/Rest your hands/.test(await page.locator('.when').innerText()), 'session favourite missing');
  assert(page.errors.length === 0, page.errors.join(' | '));
  await ctx.close();
});

await test('Keyboard: skip link first, visible focus, and Help me now works with Enter', async () => {
  const { ctx, page } = await open({ viewport: { width: 1280, height: 900 } });
  await page.keyboard.press('Tab');
  assert(await page.evaluate(() => document.activeElement.className) === 'skip', 'skip link is not first');
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  assert(outline !== 'none', 'no visible focus outline');
  await page.focus('[data-act="helpnow"]'); await page.keyboard.press('Enter');
  assert(await page.evaluate(() => document.activeElement.id) === 'card-h', 'keyboard activation failed');
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const ok = await page.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return true; const r = a.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    assert(ok, 'focus landed on an invisible element');
  }
  await ctx.close();
});

await test('Enlarged text (200%) keeps everything readable without sideways scrolling', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  for (const r of ['#now', '#explore', '#e/rage', '#research', '#kit', '#help']) {
    await page.goto(FILE + r); await page.evaluate(() => { document.documentElement.style.fontSize = '225%'; });
    const o = await overflow(page); assert(o <= 1, `overflow ${o}px at 200% text on ${r}`);
  }
  await page.goto(FILE + '#now'); await page.evaluate(() => { document.documentElement.style.fontSize = '225%'; });
  await page.click('[data-act="helpnow"]'); await page.evaluate(() => { document.documentElement.style.fontSize = '225%'; });
  assert(await overflow(page) <= 1, 'overflow on action at 200%');
  await page.screenshot({ path: path.join(OUT, 'large-text-action.png') });
  await ctx.close();
});

await test('Dark mode follows the device, and the manual setting overrides it', async () => {
  const { ctx, page } = await open({ scheme: 'dark' });
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  assert(bg === 'rgb(14, 24, 40)', 'dark background is ' + bg);
  await page.goto(FILE + '#kit'); await page.click('[data-act="theme"][data-v="light"]');
  assert(await page.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(251, 246, 236)', 'manual light did not apply');
  await ctx.close();
});

await test('Tap targets are at least 44 by 44 CSS pixels', async () => {
  const { ctx, page } = await open();
  const small = [];
  for (const r of ['#now', '#do', '#explore', '#explore/activities', '#e/rage', '#kit', '#research', '#help']) {
    if (r === '#do') { await page.goto(FILE + '#now'); await page.click('[data-act="helpnow"]'); } else await page.goto(FILE + r);
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
    const bad = await page.evaluate(() => Array.from(document.querySelectorAll('button, .chip, .tabbar a, .top a, .row, summary, .tabs a, .toc a, input, select, .btn, .btn-ghost'))
      .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('.vh') && (r.height < 44 || r.width < 44); })
      .map((el) => el.tagName + '.' + el.className + ' "' + (el.textContent || '').trim().slice(0, 24) + '" ' + Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height)));
    bad.forEach((b) => small.push(r + ' ' + b));
  }
  assert(small.length === 0, small.length + ' small targets: ' + small.slice(0, 6).join('; '));
  await ctx.close();
});

await test('Every in-page reference opens its note, and every source link is HTTPS and opens only on request', async () => {
  const { ctx, page } = await open({ hash: '#research' });
  const info = await page.evaluate(() => {
    const refs = Array.from(document.querySelectorAll('a.ref')).map((a) => a.getAttribute('href').replace('#note/', ''));
    const missing = refs.filter((id) => !document.getElementById('note-' + id));
    const ext = Array.from(document.querySelectorAll('.notes a[href^="http"]'));
    return { n: refs.length, missing, ext: ext.length, bad: ext.filter((a) => !/^https:/.test(a.href) || a.target !== '_blank' || !/noopener/.test(a.rel)).length,
      notes: document.querySelectorAll('.notes li').length };
  });
  assert(info.missing.length === 0, 'missing notes: ' + info.missing.join(','));
  assert(info.notes === T.sources.length && info.bad === 0 && info.ext >= T.sources.length, JSON.stringify(info));
  await page.goto(FILE + '#note/folk2024');
  assert(await page.evaluate(() => document.activeElement && document.activeElement.id === 'note-folk2024'), 'note link did not focus the note');
  await ctx.close();
});

await test('Every experience, situation and activity page renders with its required parts', async () => {
  const { ctx, page } = await open();
  for (const e of T.experiences) {
    await page.goto(FILE + '#e/' + e.id);
    const t = await page.locator('main').innerText();
    for (const k of ['What you might notice', 'A thought you might recognise', 'A common urge', 'What you may need', 'First move', 'A different fallback', 'What might make it worse', 'Later, if the trigger is still there']) assert(t.toLowerCase().includes(k.toLowerCase()), `${e.id} lacks ${k}`);
  }
  for (const s of T.situations) { await page.goto(FILE + '#s/' + s.id); const t = (await page.locator('main').innerText()).toLowerCase(); assert(t.includes('first move') && t.includes('an early cue'), s.id); }
  for (const a of T.activities) { await page.goto(FILE + '#a/' + a.id); assert(await page.locator('.steps li').count() === a.s.length, a.id); }
  assert(page.errors.length === 0, page.errors.join(' | '));
  await ctx.close();
});

await test('Every control on every screen has a working handler (no unimplemented controls)', async () => {
  const { ctx, page } = await open();
  const special = ['ctx', 'limit', 'ctx-clear', 'copy', 'timer'];
  const seen = new Set();
  const visit = async () => { (await page.evaluate(() => Array.from(document.querySelectorAll('[data-act]')).map((e) => e.getAttribute('data-act')))).forEach((a) => seen.add(a)); };
  for (const r of routes.concat(['#e/hopeless', '#s/lonely-night'])) { await page.goto(FILE + r); await visit(); }
  await page.goto(FILE + '#now'); await page.click('[data-act="helpnow"]'); await visit();
  await page.click('[data-act="done"]'); await visit(); await page.click('[data-act="fb"][data-v="worse"]'); await visit();
  await page.goto(FILE + '#now'); await page.click('[data-act="quick"][data-id="q-sad"]'); await page.click('[data-act="done"]'); await page.click('[data-act="fb"][data-v="lighter"]'); await visit();
  await page.goto(FILE + '#explore'); await page.fill('#q', 'zzzz'); await page.click('.search button[type="submit"]'); await visit();
  const handled = await page.evaluate(() => Object.keys(window.TAFB.ui.act));
  const missing = [...seen].filter((a) => !handled.includes(a) && !special.includes(a));
  assert(missing.length === 0, 'no handler for: ' + missing.join(', '));
  assert(seen.size >= 20, 'only saw ' + seen.size + ' controls');
  await ctx.close();
});

await test('Static fallback without JavaScript shows immediate actions and support', async () => {
  const { ctx, page } = await open({ js: false });
  const t = await page.locator('main').innerText();
  assert(/Rest your hands/.test(t) && /112/.test(t) && /14416/.test(t) && /best ten seconds/.test(t), 'fallback incomplete');
  await ctx.close();
});

await test('Reduced motion turns off the horizon animation', async () => {
  const { ctx, page } = await open({ reducedMotion: 'reduce' });
  const d = await page.evaluate(() => getComputedStyle(document.querySelector('.horizon .sun')).transitionDuration);
  assert(d === '0s', 'transition is ' + d);
  await ctx.close();
});

await test('The horizon changes with the chosen direction', async () => {
  const { ctx, page } = await open();
  await page.click('.now .refine-wrap > summary');
  await page.click('.now [data-act="ctx"][data-k="dir"][data-v="joy"]');
  assert(await page.getAttribute('.hero .horizon', 'data-dir') === 'joy', 'horizon did not change');
  await ctx.close();
});

await test('Print view of My Kit hides navigation and buttons', async () => {
  const { ctx, page } = await open();
  await page.click('[data-act="helpnow"]'); await page.click('[data-act="fav"]');
  await page.goto(FILE + '#kit'); await page.emulateMedia({ media: 'print' });
  assert(!(await page.locator('.tabbar').isVisible()) && await page.locator('.when li').isVisible(), 'print layout wrong');
  await ctx.close();
});

await browser.close();
const pass = results.filter((r) => r.ok).length;
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ when: new Date().toISOString(), chromium: true, pass, total: results.length, results }, null, 2));
console.log(`\n${pass}/${results.length} browser tests passed`);
process.exit(pass === results.length ? 0 : 1);
