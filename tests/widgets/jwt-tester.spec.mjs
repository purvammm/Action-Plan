// Browser tests for the jwt-tester (lesson 8.5), plus a check of its rules against the answers of
// labs/m08-security's tests (research/models/jwt-tester.md, section 5).
import fs from 'node:fs';
import { test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, watch, expect } from '../helpers.mjs';

const ID = 'jwt-tester';
const TITLE = 'JWT and access-rule tester';
const LESSON = '#/learn/m08/l8-5';
const SIM = `#/practice/sims/${ID}`;
const SHOTS = process.env.WIDGET_SHOTS || 'test-results/widget-shots';

function model() {
  const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
  const defs = {};
  new Function('Widgets', `${read('src/app/00-util.js')}\n${read(`src/widgets/${ID}.js`)}`)({ register: (k, d) => (defs[k] = d) });
  return defs[ID].model;
}

async function tabTo(page, selector, max = 200) {
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((sel) => document.activeElement?.matches(sel), selector)) return;
    const back = await page.evaluate((sel) => {
      const target = document.querySelector(sel);
      const active = document.activeElement;
      return !!(target && active && active !== document.body && target.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING);
    }, selector);
    await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
  }
  throw new Error(`Tab never reached ${selector}`);
}
async function skipToMain(page) {
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
}
async function noSeriousViolations(page) {
  const results = await new AxeBuilder({ page }).include('.sim').analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test.describe('jwt-tester', () => {
  test('the rules give the answers of the lab\'s security tests (solution) and of its starter', () => {
    const m = model();
    const now = 1_800_000_000;
    const person = (id) => m.PEOPLE.find((p) => p.id === id);
    const user = (id, over = {}) => {
      const p = person(id);
      const customer = p.client === 'rasoi-web';
      const payload = { exp: now + 300, iat: now, iss: m.ISSUER, aud: customer ? ['order-service', 'catalogue-service'] : 'catalogue-service', sub: p.sub, typ: 'Bearer', azp: p.client, scope: customer ? 'openid profile orders:read orders:write' : 'catalogue:write', ...(p.roles.length ? { realm_access: { roles: p.roles } } : {}) };
      return { header: { alg: 'RS256', typ: 'JWT', kid: 'rr-2026-12' }, payload: { ...payload, ...(over.payload || {}) }, sig: over.sig || 'ok', ...(over.header ? { header: { alg: 'RS256', typ: 'JWT', kid: 'rr-2026-12', ...over.header } } : {}) };
    };
    const ep = (id) => m.ENDPOINTS.find((e) => e.id === id);
    const cases = [
      ['no token', null, 'mine', '401', '401'],
      ['expired 2 minutes ago', user('ananya', { payload: { exp: now - 120 } }), 'mine', '401', '401'],
      ['expired 30 seconds ago', user('ananya', { payload: { exp: now - 30 } }), 'mine', '200', '200'],
      ['iss login.example.com', user('ananya', { payload: { iss: 'https://login.example.com/realms/rasoi-rush' } }), 'mine', '401', '200'],
      ['aud payment-service', user('ananya', { payload: { aud: 'payment-service' } }), 'mine', '401', '200'],
      ['alg none', user('ananya', { header: { alg: 'none' }, sig: 'none' }), 'mine', '401', '401'],
      ['a key the JWK Set lacks', user('ananya', { header: { kid: 'rr-2027-01' }, sig: 'new-kid' }), 'mine', '401', '401'],
      ['rohan, sub edited to ananya', user('rohan', { payload: { sub: person('ananya').sub }, sig: 'edited' }), 'mine', '401', '401'],
      ['scope openid profile', user('ananya', { payload: { scope: 'openid profile' } }), 'mine', '403', '200'],
      ['no orders:write', user('ananya', { payload: { scope: 'openid profile orders:read' } }), 'note-123', '403', '200'],
      ['ananya, her order', user('ananya'), 'order-123', '200', '200'],
      ['ananya, her list', user('ananya'), 'mine', '200', '200'],
      ['rohan, ananya\'s order', user('rohan'), 'order-123', '404', '200'],
      ['rohan, ananya\'s delivery note', user('rohan'), 'note-123', '404', '200'],
      ['anonymous health', null, 'health', '200', '401'],
      ['ananya env', user('ananya'), 'env', '403', '200'],
      ['kavya (ops) env', user('kavya'), 'env', '200', '200'],
      ['ananya changes a price', user('ananya'), 'price', '403', '200'],
      ['catalogue-admin changes a price', user('admin'), 'price', '200', '200'],
      ['no token changes a price', null, 'price', '401', '401'],
      ['anonymous product', null, 'product', '200', '401'],
      ['catalogue-admin, expired', user('admin', { payload: { exp: now - 120 } }), 'price', '401', '401'],
      ['catalogue-admin, aud order-service', user('admin', { payload: { aud: 'order-service' } }), 'price', '401', '200'],
      ['catalogue-admin on order-service', user('admin'), 'mine', '401', '200'],
    ];
    for (const [name, token, e, solution, starter] of cases) {
      expect(m.evaluate(token, 'solution', ep(e), now).status, `${name} (solution)`).toBe(solution);
      expect(m.evaluate(token, 'starter', ep(e), now).status, `${name} (starter)`).toBe(starter);
    }
    // The recorded error descriptions.
    expect(m.evaluate(user('ananya', { payload: { aud: 'catalogue-service' } }), 'solution', ep('mine'), now).detail).toContain('The aud claim is not valid');
    expect(m.evaluate(user('ananya', { payload: { exp: now - 120 } }), 'solution', ep('mine'), now).detail).toMatch(/Jwt expired at \d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    expect(m.evaluate(user('ananya', { header: { alg: 'none' }, sig: 'none' }), 'solution', ep('mine'), now).detail).toBe('invalid_token: Unsupported algorithm of none');
    expect(m.evaluate(user('ananya'), 'solution', ep('mine'), now).detail).toBe('2 orders: RR-PNQ-2027-000124, RR-PNQ-2027-000123');
    // Decoding is base64url only; a broken token is refused with a reason.
    expect(() => m.decode('not-a-jwt')).toThrow(/three parts/);
  });

  test('mounts on its lesson page with the warning and the sample tokens', async ({ page }) => {
    const w = watch(page);
    await open(page, LESSON);
    await page.locator('.sim-slot').scrollIntoViewIfNeeded();
    await expect(page.locator('.sim h3')).toHaveText(TITLE);
    await expect(page.locator('.sim .sim-source')).toContainText('Simulated with a documented model');
    await expect(page.locator('.w-jwt-warn')).toContainText('does not verify signatures');
    await expect(page.locator('.w-jwt-ep')).toHaveCount(8);
    expect(w.errors).toEqual([]);
    expect(w.requests).toEqual([]);
  });

  test('keyboard only: predict Rohan\'s requests, check, trace one to the end and reset', async ({ page }) => {
    const w = watch(page);
    await open(page, SIM);
    await skipToMain(page);
    await tabTo(page, '.w-jwt-src select');
    await expect(page.locator('.w-jwt-src select')).toHaveValue('rohan');
    // Rohan asks for Ananya's order: the owner-scoped query answers 404. Options: Predict…, 200, 401, 403, 404.
    await tabTo(page, 'select[data-ep="order-123"]');
    for (let n = 0; n < 4; n++) await page.keyboard.press('ArrowDown');
    await expect(page.locator('select[data-ep="order-123"]')).toHaveValue('404');
    await tabTo(page, 'select[data-ep="mine"]');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('select[data-ep="mine"]')).toHaveValue('200');
    await tabTo(page, '.w-jwt-predict .btn-primary');
    await page.keyboard.press('Enter');
    await expect(page.locator('.w-jwt-feedback')).toContainText('2 of 2 predictions right');
    await expect(page.locator('li[data-ep="order-123"]')).toContainText('problem order-not-found');
    await expect(page.locator('li[data-ep="price"] .w-jwt-ep-res')).toHaveText('Predict, then check.');
    await tabTo(page, '.w-jwt-trace-field select');
    await expect(page.locator('.w-jwt-trace-field option')).toHaveCount(2);
    await tabTo(page, '.w-jwt-reveal .stepper-controls .btn-primary');
    const total = Number((await page.locator('.w-jwt-reveal .stepper-count').innerText()).split(' of ')[1]);
    for (let n = 0; n < total; n++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.w-jwt-reveal .stepper-count')).toHaveText(`Step ${total} of ${total}`);
    await expect(page.locator('.w-jwt-tresult')).toBeVisible();
    await page.keyboard.press('r');
    await expect(page.locator('.w-jwt-reveal .stepper-count')).toHaveText(`Step 0 of ${total}`);
    expect(w.errors).toEqual([]);
  });

  test('right and wrong predictions; edited claims and the starter\'s BOLA', async ({ page }) => {
    await open(page, SIM);
    // The starter lets Rohan read Ananya's order: predicting 404 there is wrong.
    await page.locator('.w-jwt-config button[data-v="starter"]').click();
    await page.locator('select[data-ep="order-123"]').selectOption('404');
    await page.getByRole('button', { name: 'Check my predictions' }).click();
    await expect(page.locator('li[data-ep="order-123"]')).toHaveClass(/is-bad/);
    await expect(page.locator('li[data-ep="order-123"]')).toContainText('Ananya');
    // Back to the solution, a token for another audience: 401 everywhere, even on the open endpoints.
    await page.locator('.w-jwt-config button[data-v="solution"]').click();
    await page.locator('input[name$="-aud"][value="order-service"]').uncheck();
    await page.locator('input[name$="-aud"][value="catalogue-service"]').uncheck();
    await page.locator('input[name$="-aud"][value="payment-service"]').check();
    await page.locator('select[data-ep="order-123"]').selectOption('401');
    await page.locator('select[data-ep="health"]').selectOption('200');
    await page.getByRole('button', { name: 'Check my predictions' }).click();
    await expect(page.locator('li[data-ep="order-123"]')).toHaveClass(/is-ok/);
    await expect(page.locator('li[data-ep="order-123"]')).toContainText('The aud claim is not valid');
    await expect(page.locator('li[data-ep="health"]')).toHaveClass(/is-bad/);
    // Editing a claim after signing: the signature no longer matches.
    await page.locator('input[name$="-aud"][value="order-service"]').check();
    await page.locator('select[id$="-signature"]').selectOption('edited');
    await page.locator('select[id$="-sub"]').selectOption({ index: 0 });
    await page.locator('select[data-ep="mine"]').selectOption('401');
    await page.getByRole('button', { name: 'Check my predictions' }).click();
    await expect(page.locator('li[data-ep="mine"]')).toContainText('Invalid signature');
  });

  test('a pasted token is decoded in the page and never stored', async ({ page }) => {
    await open(page, SIM);
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const exp = Math.floor(Date.now() / 1000) + 600;
    const token = `${b64({ alg: 'RS256', typ: 'JWT', kid: 'rr-2026-12' })}.${b64({ sub: '8d3e3c5a-6f1b-4f7e-9a51-2c0f4b7e0042', iss: 'http://localhost:8180/realms/rasoi-rush', aud: 'order-service', scope: 'openid orders:read', exp })}.c2lnbmF0dXJl`;
    await page.locator('.w-jwt-src select').selectOption('paste');
    await page.locator('.w-jwt-paste textarea').fill(token);
    await expect(page.locator('.w-jwt-paste-msg')).toContainText('Decoded');
    await expect(page.locator('.w-jwt-decoded')).toContainText('orders:read');
    await expect(page.locator('.w-jwt-decoded')).toContainText('not verified');
    await page.locator('select[data-ep="mine"]').selectOption('200');
    await page.getByRole('button', { name: 'Check my predictions' }).click();
    await expect(page.locator('li[data-ep="mine"]')).toHaveClass(/is-ok/);
    const saved = await page.evaluate(() => localStorage.getItem('spring-boot-course:v1'));
    expect(saved).not.toContain(token.split('.')[1]);
    await page.locator('.w-jwt-paste textarea').fill('only.two');
    await expect(page.locator('.w-jwt-paste-msg')).toContainText('Not a JWT');
  });

  test('a prediction is required before a row is revealed', async ({ page }) => {
    await open(page, SIM);
    await page.getByRole('button', { name: 'Check my predictions' }).click();
    await expect(page.locator('.w-jwt-feedback')).toContainText('Predict the status of at least one request first');
    await expect(page.locator('.w-jwt-reveal')).toBeHidden();
  });

  for (const theme of ['light', 'dark']) {
    test(`${theme} theme at 390 x 844: no horizontal page scroll, no serious axe violations`, async ({ page }) => {
      const w = watch(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, SIM, { theme });
      for (const [k, v] of [['mine', '200'], ['order-123', '404'], ['env', '403'], ['price', '403']]) await page.locator(`select[data-ep="${k}"]`).selectOption(v);
      await page.getByRole('button', { name: 'Check my predictions' }).click();
      for (let n = 0; n < 4; n++) await page.locator('.w-jwt-reveal .stepper-controls .btn').nth(1).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}-390.png` });
      expect(w.errors).toEqual([]);
    });

    test(`${theme} theme on a desktop: screenshot and no serious axe violations`, async ({ page }) => {
      await open(page, SIM, { theme });
      for (const [k, v] of [['mine', '200'], ['order-123', '200'], ['order-456', '200'], ['note-123', '404'], ['health', '200'], ['env', '403'], ['product', '200'], ['price', '403']]) await page.locator(`select[data-ep="${k}"]`).selectOption(v);
      await page.getByRole('button', { name: 'Check my predictions' }).click();
      for (let n = 0; n < 5; n++) await page.locator('.w-jwt-reveal .stepper-controls .btn').nth(1).click();
      await noSeriousViolations(page);
      await page.locator('.sim').screenshot({ path: `${SHOTS}/${ID}-${theme}.png` });
    });
  }
});
