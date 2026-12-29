// Shared helpers for the Playwright tests.
import path from 'node:path';
import { expect } from '@playwright/test';

export const COURSE_HTML = process.env.COURSE_HTML || path.resolve('spring-boot-microservices-course.html');
export const KEY = 'spring-boot-course:v1';

export function courseUrl(route = '') {
  const r = route ? (route.startsWith('#') ? route : `#${route}`) : '';
  return `file://${COURSE_HTML}${r}`;
}

// A learner who has finished the welcome screen. Pass overrides to change any part.
export function onboardedState(over = {}) {
  const today = new Date().toISOString().slice(0, 10);
  const base = {
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    profile: { name: 'Purvam', startDate: today, targetDate: '', placement: {}, onboarded: true },
    settings: { pace: 'standard', custom: { days: [1, 1, 1, 1, 1, 2, 2] }, restDates: [], theme: 'light', textSize: 'M', motion: 'system', revision: false, timer: 25 },
    sessions: {},
    lessons: {},
    quiz: { attempts: [], wrong: {} },
    cards: {},
    myCards: [],
    labs: {},
    projects: {},
    checklists: {},
    notes: {},
    log: {},
    interview: { rated: {}, mocks: [] },
    widgets: {},
    ui: { route: '', scroll: {}, welcomeBackSeen: '' },
  };
  return deepMerge(base, over);
}

function deepMerge(a, b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return b === undefined ? a : b;
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = a && typeof a[k] === 'object' && !Array.isArray(a[k]) && v && typeof v === 'object' && !Array.isArray(v) ? deepMerge(a[k], v) : v;
  return out;
}

// Seeds localStorage once per test (before the app script runs), so reloads keep
// whatever the app saved afterwards.
export async function seed(page, state) {
  await page.addInitScript(
    ([key, value]) => {
      if (!sessionStorage.getItem('__seeded')) {
        localStorage.setItem(key, value);
        sessionStorage.setItem('__seeded', '1');
      }
    },
    [KEY, JSON.stringify(state)],
  );
}

// Collects console errors, page errors and every request that would leave the device.
export function watch(page) {
  const errors = [];
  const requests = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('request', (r) => {
    const u = r.url();
    if (!/^(file|data|blob|about):/.test(u)) requests.push(u);
  });
  return { errors, requests };
}

// Opens a route as an onboarded learner and waits until the view has rendered.
export async function open(page, route = '#/today', { state, theme } = {}) {
  await seed(page, state || onboardedState(theme ? { settings: { theme } } : {}));
  await page.goto(courseUrl(route));
  await waitReady(page);
}

export async function waitReady(page) {
  await page.waitForFunction(() => document.querySelector('main#main, main') && !document.querySelector('.boot'), null, { timeout: 15_000 });
  await page.waitForTimeout(150);
}

export async function stored(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEY);
}

export { expect };
