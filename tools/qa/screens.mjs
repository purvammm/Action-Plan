// Visual review: capture key screens on iPhone, small phone, tablet and desktop, in light and dark mode.
import { loadPlaywright, newPage, onboard, OUT, devices } from './lib.mjs';
import { join } from 'node:path';

const { chromium } = loadPlaywright();
const browser = await chromium.launch({ headless: true });
const which = (process.argv[2] || 'iphone,desktop').split(',');
const themes = (process.argv[3] || 'light,dark').split(',');
const pages = (process.argv[4] || 'today,routine,journey,desires,player,help,progress,library,settings,onboarding').split(',');
for (const device of which) for (const theme of themes) {
  const { page, ctx, errors } = await newPage(browser, { device, context: { colorScheme: theme } });
  if (pages.includes('onboarding')) { await page.goto((await import('./lib.mjs')).URL_); await page.waitForFunction(() => window.AOB && window.AOB.ready); await page.screenshot({ path: join(OUT, `${device}-${theme}-onboarding.png`) }); }
  await onboard(page);
  await page.evaluate(() => { const t = document.querySelector('#toasts'); if (t) t.replaceChildren(); }); // hide the one-off welcome toast
  // seed a little data so charts have something to show
  await page.evaluate(() => {
    const S = AOB.store; const s = S.state;
    s.desires.push({ id: 'd1', area: 'career', title: 'A better backend role', fields: { feeling: 'relieved, proud', identity: 'someone who prepares calmly and backs himself', affirmation: 'I am becoming someone who prepares calmly and backs himself.', scene: 'My friend calls: “So? Did they confirm?” I laugh: “Yes! I start on the 1st.”', nextStep: 'Rewrite the top third of my resume' }, status: 'active', createdAt: new Date().toISOString() });
    s.focus.primary = 'd1'; S.saveNow();
  });
  // Wait past the 240 ms dialog animation (which fades in from opacity 0) so captures show the settled state.
  const shot = async (name, full) => { await page.waitForTimeout(400); await page.screenshot({ path: join(OUT, `${device}-${theme}-${name}.png`), fullPage: !!full }); };
  const go = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(120); };
  if (pages.includes('today')) { await go('#/today'); await page.evaluate(() => window.scrollTo(0, 0)); await shot('today'); }
  if (pages.includes('routine')) { await go('#/today'); await page.locator('#routine-1').scrollIntoViewIfNeeded(); await page.locator('[data-item="1"][data-id="w-arrive"] summary').click(); await page.evaluate(() => { const el = document.querySelector('[data-item="1"][data-id="w-arrive"]'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 80); }); await shot('routine'); }
  if (pages.includes('journey')) { await go('#/journey'); await shot('journey'); }
  if (pages.includes('desires')) { await go('#/desires/edit/d1'); await shot('desires'); }
  if (pages.includes('player')) { await go('#/meditation/morning-5'); await page.getByRole('button', { name: /Start \(5 min\)/ }).click(); await shot('player'); await page.keyboard.press('Escape'); }
  if (pages.includes('help')) { await go('#/help'); await shot('help'); await go('#/help/doubting'); await shot('help-detail'); }
  if (pages.includes('progress')) { await go('#/progress'); await shot('progress', true); }
  if (pages.includes('library')) { await go('#/practices/matrix'); await shot('matrix'); await go('#/library/struggling'); await shot('library'); }
  if (pages.includes('settings')) { await go('#/settings'); await shot('settings'); }
  if (errors.length) console.log(device, theme, 'ERRORS:', errors);
  await ctx.close();
}
await browser.close();
console.log('Screens saved to', OUT);
