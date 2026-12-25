// Visual and behaviour harness for the IAM policy evaluator widget ('iam-eval').
//   node tests/harness/build-iam-eval.mjs           writes tests/harness/iam-eval.html (open it in a browser;
//                                                   ?theme=dark, ?preset=<id>, ?variant=<id>, ?motion=reduce)
//   node tests/harness/build-iam-eval.mjs --shots   also drives it in Playwright Chromium: checks for horizontal overflow
//                                                   at 320 px, runs a predict/evaluate/step-through pass with the keyboard,
//                                                   runs axe-core (WCAG 2.2 A and AA rules) in both themes and writes
//                                                   screenshots to tests/harness/out-iam/ (delete them when done)
//   options with --shots: --widths 390,1280  --themes light,dark  --preset cross-account-kms-broken
// In the build sandbox run `. tools/sandbox-env.sh` first (PLAYWRIGHT_BROWSERS_PATH).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT_HTML = path.join(HERE, 'iam-eval.html');
const OUT_DIR = path.join(HERE, 'out-iam');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1].split(',') : def; };

const CSS = ['src/styles/00-tokens.css', 'src/styles/10-base.css', 'src/styles/25-components.css', 'src/styles/60-w-iam-eval.css'];
const JS = ['src/app/05-widgets.js', 'src/widgets/iam-eval.js', 'src/app/60-w-iam-eval.js'];
const safe = (code) => code.replace(/<\/script/gi, '<\\/script');

const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Harness: IAM policy evaluator</title>
<style>
${CSS.map((f) => `/* ---- ${f} ---- */\n${read(f)}`).join('\n')}
/* ---- harness page only ---- */
.harness { max-width: 1100px; margin: 0 auto; padding: 20px 16px 60px; }
.harness h1 { font-size: 1.4rem; margin: 0 0 4px; }
.harness .harness-note { margin: 0 0 18px; color: var(--fg-muted); }
</style>
</head>
<body>
<main class="harness" id="main">
<h1>IAM policy evaluator harness</h1>
<p class="harness-note">Built by tests/harness/build-iam-eval.mjs from the widget sources. Query: ?theme=dark, ?preset=&lt;id&gt;, ?variant=&lt;id&gt;, ?motion=reduce.</p>
<div id="widget"></div>
</main>
<script>
${JS.map((f) => `/* ---- ${f} ---- */\n${safe(read(f))}`).join('\n')}
</script>
<script>
(function () {
  var q = new URLSearchParams(location.search);
  if (q.get('theme') === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  if (q.get('motion')) document.documentElement.setAttribute('data-motion', q.get('motion'));
  window.__events = [];
  window.__inst = Widgets.mount('iam-eval', document.getElementById('widget'), {
    preset: q.get('preset') || 'cross-account-kms-broken', variant: q.get('variant') || null,
    onEvent: function (ev) { window.__events.push(ev); }
  });
})();
</script>
</body>
</html>
`;
fs.writeFileSync(OUT_HTML, html);
console.log(`wrote ${path.relative(ROOT, OUT_HTML)} (${Math.round(html.length / 1024)} KB)`);

if (args.includes('--shots')) {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const widths = opt('--widths', ['390', '1280']).map(Number);
  const themes = opt('--themes', ['light', 'dark']);
  const preset = opt('--preset', ['cross-account-kms-broken'])[0];
  const IamEval = require(path.join(ROOT, 'src/widgets/iam-eval.js'));
  const expectedBadge = { Allow: 'Allowed', ExplicitDeny: 'Explicit deny', ImplicitDeny: 'Implicit deny' }[IamEval.evaluate(IamEval.scenario(preset)).decision];
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const url = (theme, extra = '') => `${pathToFileURL(OUT_HTML).href}?preset=${preset}&theme=${theme}${extra}`;
  const browser = await chromium.launch();
  const problems = [];
  try {
    // 1. No horizontal overflow at 320 px, before and after evaluating.
    {
      const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(url('light'));
      const overflow = () => page.evaluate(() => {
        const w = document.documentElement.clientWidth;
        const wide = [...document.querySelectorAll('.w-iam-eval *')].filter((n) => n.getBoundingClientRect().right > w + 1 && !n.closest('pre, .iam-stmt')).map((n) => n.className || n.tagName).slice(0, 5);
        return { scroll: document.documentElement.scrollWidth, width: w, wide };
      });
      let o = await overflow();
      if (o.scroll > o.width || o.wide.length) problems.push(`320px overflow before evaluating: ${JSON.stringify(o)}`);
      await page.check('.iam-predict input[value="Deny"]', { force: true });
      await page.click('.iam-run .btn-primary');
      for (let i = 0; i < 20 && await page.isEnabled('.sim-step'); i++) await page.click('.sim-step');
      o = await overflow();
      if (o.scroll > o.width || o.wide.length) problems.push(`320px overflow after evaluating: ${JSON.stringify(o)}`);
      if (errors.length) problems.push(`page errors: ${errors.join(' | ')}`);
      await page.close();
    }
    // 2. Keyboard pass: Tab to the prediction, choose it with the arrow keys, Evaluate with Enter, step with ArrowRight.
    {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      await page.goto(url('light'));
      await page.focus('.iam-predict input[value="Allow"]');
      await page.keyboard.press('Space');
      await page.keyboard.press('ArrowRight');
      const predicted = await page.evaluate(() => document.querySelector('.iam-predict input:checked').value);
      await page.focus('.iam-run .btn-primary');
      await page.keyboard.press('Enter');
      await page.focus('.sim-step');
      for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowRight');
      const state = await page.evaluate(() => ({
        verdict: document.querySelector('.iam-verdict:not([hidden]) .badge') && document.querySelector('.iam-verdict .badge').textContent,
        progress: document.querySelector('.iam-progress').textContent,
        live: document.querySelector('.iam-now').getAttribute('aria-live'),
        hit: !!document.querySelector('.iam-stmt-wrap.is-hit'),
        events: window.__events.map((e) => e.type + ':' + e.decision + ':' + e.correct)
      }));
      console.log('keyboard pass:', JSON.stringify({ predicted, ...state }));
      if (predicted !== 'Deny' || state.verdict !== expectedBadge || !/Step (\d+) of \1/.test(state.progress)) problems.push(`keyboard pass: ${JSON.stringify({ predicted, ...state })}`);
      // Space plays, R resets (focus on a button inside the widget).
      await page.keyboard.press('r');
      const afterReset = await page.textContent('.iam-progress');
      if (!/^Step 1 of/.test(afterReset)) problems.push(`R did not reset: ${afterReset}`);
      await page.close();
    }
    // 3. axe-core and screenshots per width and theme.
    for (const theme of themes) {
      for (const width of widths) {
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        await page.goto(url(theme));
        await page.screenshot({ path: path.join(OUT_DIR, `head-${width}-${theme}.png`) });
        await page.check('.iam-predict input[value="Deny"]', { force: true });
        await page.click('.iam-run .btn-primary');
        for (let i = 0; i < 3 && await page.isEnabled('.sim-step'); i++) await page.click('.sim-step');
        await page.screenshot({ path: path.join(OUT_DIR, `top-${width}-${theme}.png`) });
        for (let i = 0; i < 20 && await page.isEnabled('.sim-step'); i++) await page.click('.sim-step');
        const resultBox = await page.$('.iam-result');
        await resultBox.screenshot({ path: path.join(OUT_DIR, `result-${width}-${theme}.png`) });
        const policyBox = await page.$('.iam-policies');
        await policyBox.screenshot({ path: path.join(OUT_DIR, `policies-${width}-${theme}.png`) });
        await page.addScriptTag({ content: axeSource });
        const axe = await page.evaluate(async () => {
          const r = await window.axe.run(document.querySelector('.w-iam-eval'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
          return r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s), e.g. ${v.nodes[0].target.join(' ')} ${v.nodes[0].failureSummary.split('\n').slice(1, 2).join(' ')}`);
        });
        console.log(`axe ${theme} ${width}: ${axe.length ? axe.join('\n  ') : 'no violations'}`);
        if (axe.length) problems.push(`axe ${theme} ${width}: ${axe.length} violation(s)`);
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
  console.log(problems.length ? `PROBLEMS:\n- ${problems.join('\n- ')}` : 'harness checks passed');
  console.log(`screenshots in ${path.relative(ROOT, OUT_DIR)}`);
  process.exitCode = problems.length ? 1 : 0;
}
