// Visual and behaviour harness for the content renderers (MD, HL, Diagram, Blocks, Zip).
//   node tests/harness/build-harness.mjs            writes tests/harness/renderers.html (open it in a browser)
//   node tests/harness/build-harness.mjs --shots    also runs checks in Playwright Chromium and writes screenshots
//                                                   to tests/harness/out/<section>-<width>-<theme>.png
//   options with --shots: --only grid,code (sections)  --widths 320,1280  --themes light
//   node tests/harness/build-harness.mjs --print    screenshots with print media (dark theme set, to prove print is light)
// In the build sandbox run `. tools/sandbox-env.sh` first (PLAYWRIGHT_BROWSERS_PATH).
// The page inlines the design tokens, the shared base classes (10-base.css: .btn, .badge, .tabs, .table-wrap,
// .visually-hidden), the app's print sheet (39-print.css: light colours in print) and the renderer CSS, the renderer JS with its small dependencies, a fixture COURSE and
// one sample of every block type and diagram kind. ?theme=dark switches the theme.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT_HTML = path.join(HERE, 'renderers.html');
const OUT_DIR = path.join(HERE, 'out');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1].split(',') : def; };

const CSS = ['src/styles/00-tokens.css', 'src/styles/10-base.css', 'src/styles/39-print.css', 'src/styles/50-renderers.css'];
const JS = ['src/lib/tokens.js', 'src/lib/widget-catalog.js', 'src/app/00-util.js', 'src/app/05-widgets.js',
  'src/app/40-md.js', 'src/app/41-highlight.js', 'src/app/42-diagram.js', 'src/app/43-blocks.js', 'src/app/44-zip.js'];

// ------------------------------------------------------------------ fixture COURSE (facts, outputs, glossary)
const COURSE = {
  facts: {
    checkedOn: '2026-12-23', region: 'ap-south-1', currency: 'USD',
    prices: {
      'vpc.nat.zonal.hour': { label: 'NAT gateway (zonal), per hour', usd: 0.056, unit: 'per hour', region: 'ap-south-1', checked: '2026-12-23', url: 'https://aws.amazon.com/vpc/pricing/' },
      'vpc.endpoint.interface.hour': { label: 'Interface endpoint, per AZ per hour', usd: 0.011, unit: 'per hour', region: 'ap-south-1', checked: '2026-12-23', url: 'https://aws.amazon.com/privatelink/pricing/' },
    },
    versions: { cdkLib: { value: '2.279.0', checked: '2026-12-23', src: 'https://github.com/aws/aws-cdk/releases' }, python: { value: '3.12.13' }, jdk: { value: '25' } },
    values: { saa: { minutes: { value: 130, checked: '2026-12-23', src: 'https://aws.amazon.com/certification/certified-solutions-architect-associate/' } } },
  },
  modules: [{ id: 'm03', lessons: [{ id: 'm03-l2', num: '3.2', title: 'Subnets, route tables and gateways' }] }],
  glossary: [{ term: 'NAT gateway', def: 'A managed service that lets resources in private subnets start connections to the internet.' }],
  outputs: {
    'm06-l2-mb': { out: '$ aws s3 mb "s3://kl-invoices-$KL_SUFFIX"\nmake_bucket: kl-invoices-x7k2\n$ aws s3api get-bucket-versioning --bucket "kl-invoices-$KL_SUFFIX"\n{\n    "Status": "Enabled"\n}\n', exit: 0, ranAt: '2026-12-23', tools: 'AWS CLI 2.44.7 · AWS Emulator 1.0.1367 · Java 25 · Python 3.12.13 · Node.js 24.11.1' },
    'm06-l2-list': { out: Array.from({ length: 42 }, (_, i) => `2026-12-23 10:${String(i).padStart(2, '0')}:00      1834 invoices/ORD-2026-${String(187 + i).padStart(6, '0')}.pdf`).join('\n'), exit: 0, ranAt: '2026-12-23', tools: 'AWS CLI 2.44.7 · AWS Emulator 1.0.1367' },
    'm02-l4-deny': { out: '$ aws s3 rm "s3://kl-invoices-$KL_SUFFIX/ORD-2026-000187.pdf"\ndelete failed: An error occurred (AccessDenied) when calling the DeleteObject operation: Access Denied\n', exit: 1, ranAt: '2026-12-23', tools: 'AWS CLI 2.44.7 · AWS Emulator 1.0.1367' },
  },
};

// ------------------------------------------------------------------ one sample of everything, by section
const SECTIONS = [
  { id: 'md', title: 'Markdown and tokens', blocks: [`
    A **NAT gateway** lets private subnets reach the internet, and costs {{price:vpc.nat.zonal.hour}}. A month at 730 hours is {{cost:vpc.nat.zonal.hour * 730}}.
    Two interface endpoints in two AZs cost {{cost:vpc.endpoint.interface.hour * 2 * 2 * 730}}. The exam lasts {{fact:values.saa.minutes}} minutes; CDK is {{fact:versions.cdkLib}}.

    Read {{lesson:m03-l2}} first, and look up {{term:NAT gateway}}. Press {{kbd:Ctrl+K}} to search. An unknown token shows up like this: {{price:nope.hour}}.

    ### Route tables
    - A route table belongs to one VPC.
      - Each subnet uses exactly one route table.
    - The *local* route cannot be removed. See the [route table docs](https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Route_Tables.html).

    #### A quick comparison
    | Option | Billed | Notes |
    |---|---:|---|
    | NAT gateway | per hour and per GB | managed, scales to 100 Gbps |
    | NAT instance | per instance hour | you patch it |

    \`\`\`bash
    aws ec2 describe-route-tables --filters Name=vpc-id,Values="$VPC_ID"
    \`\`\`

    > Plan the CIDR ranges before you create the VPC.` ] },
  { id: 'code', title: 'Code blocks', blocks: [
    { type: 'code', lang: 'bash', code: 'aws s3 mb "s3://kl-invoices-$KL_SUFFIX"\naws s3api get-bucket-versioning --bucket "kl-invoices-$KL_SUFFIX"', run: { id: 'm06-l2-mb', env: 'emulator', transcript: true }, caption: 'Create the invoices bucket and check **versioning**.' },
    { type: 'code', lang: 'bash', code: 'aws s3 ls "s3://kl-invoices-$KL_SUFFIX/invoices/"', run: { id: 'm06-l2-list', env: 'emulator' } },
    { type: 'code', lang: 'bash', code: 'aws s3 rm "s3://kl-invoices-$KL_SUFFIX/ORD-2026-000187.pdf"', run: { id: 'm02-l4-deny', env: 'emulator', expectExit: 'nonzero' } },
    { type: 'code', lang: 'python', code: 'import boto3\n\ns3 = boto3.client("s3", region_name="ap-south-1")\nurl = s3.generate_presigned_url("get_object", Params={"Bucket": "kl-invoices", "Key": "ORD-2026-000187.pdf"}, ExpiresIn=300)\nprint(url)', run: { id: 'm06-l5-presign', env: 'python', emulator: true } },
    { type: 'code', lang: 'console', code: '$ curl -s https://d111111abcdef8.cloudfront.net/health\n{"status":"UP","az":"ap-south-1a"}', illustrative: 'needs a real AWS account: CloudFront is not in AWS Emulator', output: '{"status":"UP","az":"ap-south-1a"}' },
  ] },
  { id: 'example', title: 'Worked example with tabs', blocks: [
    { type: 'example', title: 'Turn on versioning for the invoices bucket', intro: 'Versioning keeps every version of an invoice, so an overwrite or a delete can be undone.',
      tabs: [
        { label: 'bash (WSL 2)', lang: 'bash', code: 'aws s3api put-bucket-versioning \\\n  --bucket "kl-invoices-$KL_SUFFIX" \\\n  --versioning-configuration Status=Enabled', run: { id: 'm06-l2-mb', env: 'emulator' } },
        { label: 'PowerShell', lang: 'powershell', code: 'aws s3api put-bucket-versioning `\n  --bucket "kl-invoices-$env:KL_SUFFIX" `\n  --versioning-configuration Status=Enabled', illustrative: 'PowerShell variant of the bash tab, which was run' },
        { lang: 'json', file: 'lifecycle.json', code: '{\n  "Rules": [\n    { "ID": "expire-old-versions", "Status": "Enabled",\n      "NoncurrentVersionExpiration": { "NoncurrentDays": 30 } }\n  ]\n}' },
      ], after: 'Notice that `Status` is `Enabled`: versioning cannot be turned off again, only suspended.' },
  ] },
  { id: 'table', title: 'Table and steps', blocks: [
    { type: 'table', caption: 'Gateway choices for private subnets (prices in ap-south-1)', head: ['Need', 'Use', 'Billed', 'Watch out for'],
      rows: [['Reach S3 or DynamoDB privately', 'Gateway endpoint', 'free', 'Only S3 and DynamoDB; route table entries'],
        ['Reach any internet address', 'NAT gateway', '{{price:vpc.nat.zonal.hour}} plus data', 'One per AZ for resilience'],
        ['Reach another AWS service privately', 'Interface endpoint', '{{price:vpc.endpoint.interface.hour}} per AZ', 'Private DNS and security groups']] },
    { type: 'steps', items: ['Open a WSL 2 terminal and set `KL_SUFFIX` once.', 'Run the **verify** script: `bash verify.sh`.', 'If a check prints `FAIL`, read the hint below it and fix that resource first.'] },
  ] },
  { id: 'callouts', title: 'Callouts', blocks: [
    { type: 'callout', kind: 'tip', title: 'Name things once', md: 'Set `KL_SUFFIX` once per shell and reuse it in every bucket name.' },
    { type: 'callout', kind: 'warn', md: 'A NAT gateway is billed **every hour it exists**, even with no traffic.' },
    { type: 'callout', kind: 'interview', md: 'Say *why*: "Gateway endpoints are free and keep S3 traffic off the NAT gateway."' },
    { type: 'callout', kind: 'prod', md: 'Teams put one NAT gateway in each AZ so one AZ failure does not cut off the others.' },
    { type: 'callout', kind: 'note', md: 'AWS Emulator does not enforce IAM policies; the lab says where this matters.' },
    { type: 'callout', kind: 'cost', title: 'A month of NAT', md: 'One zonal NAT gateway for a month: {{cost:vpc.nat.zonal.hour * 730}}.' },
  ] },
  { id: 'grid', title: 'Grid diagram', blocks: [
    { type: 'diagram', id: 'm03-l2-d1', title: 'A public and a private subnet', caption: 'Only the load balancer is reachable from the internet.',
      desc: 'Store owners reach the load balancer in the public subnet over HTTPS. The load balancer forwards to the catalogue service in the private subnet on port 8080; the service reads the orders database in the isolated subnet. The NAT gateway gives the service outbound internet access.',
      w: 4, h: 3,
      groups: [{ label: 'VPC kl-vpc 10.20.0.0/16', from: [1, 0], to: [3, 2], kind: 'vpc' }, { label: 'Public subnet · AZ a', from: [1, 0], to: [1, 2], kind: 'public' },
        { label: 'Private subnet · AZ a', from: [2, 0], to: [2, 2], kind: 'private' }, { label: 'Isolated subnet · AZ a', from: [3, 0], to: [3, 2], kind: 'isolated' }],
      nodes: [{ id: 'user', label: 'Store owner', sub: 'ST-PUN-0042', icon: 'user', at: [0, 1] }, { id: 'igw', label: 'Internet gateway', icon: 'gateway', at: [1, 0] },
        { id: 'alb', label: 'Load balancer', sub: 'HTTPS 443', icon: 'lb', at: [1, 1] }, { id: 'nat', label: 'NAT gateway', icon: 'nat', at: [1, 2] },
        { id: 'app', label: 'Catalogue service', sub: '10.20.11.15:8080', icon: 'server', at: [2, 1], tone: 'accent' },
        { id: 'db', label: 'Orders database', sub: 'PostgreSQL 5432', icon: 'db', at: [3, 1] }, { id: 'old', label: 'Direct SSH from the internet', icon: 'lock', at: [3, 0], tone: 'bad' }],
      edges: [{ from: 'user', to: 'alb', label: 'HTTPS' }, { from: 'alb', to: 'app', label: '8080', style: 'dashed' }, { from: 'app', to: 'db', label: '5432' },
        { from: 'app', to: 'nat', label: 'updates', style: 'dotted' }, { from: 'igw', to: 'alb', dir: '<->' }] },
    { type: 'diagram', id: 'm03-l4-d1', title: 'Flow without icons', desc: 'Text boxes connected left to right with a return path.', w: 3, h: 2,
      nodes: [{ id: 'a', label: 'Order placed', at: [0, 0] }, { id: 'b', label: 'Reserve stock', sub: 'ReserveStock', at: [1, 0] }, { id: 'c', label: 'Mock UPI payment', at: [2, 0], tone: 'ok' },
        { id: 'd', label: 'Release stock (compensation)', at: [1, 1], tone: 'muted' }],
      edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'd', label: 'payment failed', style: 'dashed' }, { from: 'a', to: 'c', label: 'skips nothing' }] },
  ] },
  { id: 'icons', title: 'Every icon', blocks: [
    { type: 'diagram', id: 'icons', title: 'The neutral icon set', desc: 'All icons with their names.', w: 6, h: 9,
      nodes: '@ICONS@' },
  ] },
  { id: 'sequence', title: 'Sequence diagram', blocks: [
    { type: 'diagram', kind: 'sequence', id: 'm02-l3-d1', title: 'GitHub Actions assumes a role with OIDC', caption: 'Steps 1 and 2 happen on every workflow run.',
      desc: 'GitHub Actions sends its OIDC token to AWS STS, STS checks the trust policy of kl-github-deploy and returns credentials valid for one hour, and the workflow uploads to S3 with them.',
      actors: ['GitHub Actions', 'AWS STS', { label: 'IAM role', sub: 'kl-github-deploy' }, 'S3'],
      steps: [{ from: 0, to: 1, label: 'AssumeRoleWithWebIdentity (OIDC token)' }, { note: 'STS checks the trust policy: repo purvammm/kiranaloop-platform, branch main', at: [1, 2] },
        { from: 1, to: 0, label: 'temporary credentials (1 h)', style: 'dashed' }, { from: 0, to: 3, label: 'PutObject signed with SigV4' },
        { from: 3, to: 3, label: 'checks the bucket policy' }, { from: 3, to: 0, label: '200 OK', style: 'dashed' }] },
  ] },
  { id: 'stack', title: 'Stack diagram', blocks: [
    { type: 'diagram', kind: 'stack', id: 'm01-l1-d1', title: 'Shared responsibility for three compute choices', desc: 'Who manages each layer for EC2, Fargate and Lambda.',
      legend: { customer: 'You (the customer)', aws: 'AWS' },
      columns: [
        { title: 'EC2', layers: [{ label: 'Data, IAM and app code', owner: 'customer' }, { label: 'Guest OS patching', owner: 'customer' }, { label: 'Hypervisor', owner: 'aws' }, { label: 'Hardware and facilities', owner: 'aws' }] },
        { title: 'ECS on Fargate', layers: [{ label: 'Data, IAM and app code', owner: 'customer' }, { label: 'Container image patching', owner: 'customer' }, { label: 'Host OS and runtime', owner: 'aws' }, { label: 'Hardware and facilities', owner: 'aws' }] },
        { title: 'Lambda', layers: [{ label: 'Data, IAM and function code', owner: 'customer' }, { label: 'Runtime patching', owner: 'aws', sub: 'managed runtimes' }, { label: 'Hardware and facilities', owner: 'aws' }] }] },
    { type: 'diagram', id: 'broken', title: 'A broken diagram', desc: 'It shows the error box.', w: 2, h: 1, nodes: [{ id: 'a', label: 'A', at: [4, 0] }] },
  ] },
  { id: 'widget', title: 'Widgets', blocks: [
    { type: 'widget', widget: 'iam-eval', preset: 'explicit-deny' },
    { type: 'widget', widget: 'vpc-trace', preset: 'missing-route', caption: 'This one is not registered in the harness, so it shows the fallback.' },
  ] },
];

function page() {
  const css = CSS.map((f) => `/* ---- ${f} ---- */\n${read(f)}`).join('\n');
  const js = JS.map((f) => `/* ---- ${f} ---- */\n${read(f)}`).join('\n;\n');
  const sections = JSON.parse(JSON.stringify(SECTIONS));
  const icons = sections.find((s) => s.id === 'icons').blocks[0];
  icons.nodes = null; // filled in the page from Diagram.icons
  const data = JSON.stringify({ COURSE, SECTIONS: sections }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en-GB">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Renderer harness</title>
<style>
${css}
/* harness page only */
body { margin: 0; background: var(--bg); color: var(--fg); font-family: var(--font-sans); font-size: var(--text-base); line-height: var(--line); }
main { max-width: 820px; margin: 0 auto; padding: 16px; }
.h-sec { padding: 12px 0 20px; border-bottom: 1px solid var(--border); }
.h-sec > h2 { margin: 0 0 12px; font-size: 1.25rem; }
</style>
<script>(function () { var t = /[?&]theme=dark/.test(location.search) ? 'dark' : 'light'; document.documentElement.setAttribute('data-theme', t); })();</script>
</head>
<body>
<main id="main"></main>
<script>
${js}
</script>
<script>
var DATA = ${data};
var COURSE = DATA.COURSE;
window.__toasts = [];
var App = { toast: function (msg, opts) { window.__toasts.push({ msg: msg, kind: opts && opts.kind }); } };
Widgets.define('iam-eval', { title: 'IAM policy evaluator', mount: function (el, opts) {
  el.innerHTML = '<div class="w-demo" style="padding:12px;border:1px dashed var(--border-strong);border-radius:10px">Demo widget mounted: preset <code>' + U.esc(opts.preset) + '</code></div>';
  window.__mounted = (window.__mounted || 0) + 1;
  return { destroy: function () { window.__destroyed = (window.__destroyed || 0) + 1; } };
} });
var ctx = {
  price: function (id) { return COURSE.facts.prices[id] || null; },
  cost: function (expr) { return Tokens.evalCost(expr, COURSE.facts.prices); },
  fact: function (key) { return Tokens.getFact(COURSE.facts, key); },
  lesson: function (id) { return id === 'm03-l2' ? { id: id, num: '3.2', title: 'Subnets, route tables and gateways', href: '#/learn/m03/l2' } : null; },
  term: function (name) { return COURSE.glossary.filter(function (g) { return g.term.toLowerCase() === String(name).toLowerCase(); })[0] || null; },
  link: function (h) { return h; }
};
DATA.SECTIONS.forEach(function (s) {
  if (s.id === 'icons') s.blocks[0].nodes = Diagram.icons.map(function (name, i) { return { id: 'n' + i, label: name, icon: name, at: [i % 6, Math.floor(i / 6)] }; });
});
var main = document.getElementById('main');
var used = {};
main.innerHTML = '<h1>Renderer harness</h1>' + DATA.SECTIONS.map(function (s) {
  return '<section class="h-sec" id="sec-' + s.id + '"><h2>' + s.title + '</h2>' + Blocks.render(s.blocks, ctx, { idPrefix: s.id, used: used }) + '</section>';
}).join('');
Blocks.hydrate(main);
window.__ready = true;
</script>
</body>
</html>
`;
}

fs.writeFileSync(OUT_HTML, page());
console.log(`Wrote ${path.relative(ROOT, OUT_HTML)} (${(fs.statSync(OUT_HTML).size / 1024).toFixed(0)} KB)`);

// ------------------------------------------------------------------ --shots: checks and screenshots in Chromium
if (args.includes('--shots')) {
  const { chromium } = await import(pathToFileURL(path.join(ROOT, 'node_modules', 'playwright', 'index.mjs')).href);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const widths = opt('--widths', ['320', '768', '1280']).map(Number);
  const themes = opt('--themes', ['light', 'dark']);
  const only = opt('--only', null);
  const problems = [];
  const notes = [];
  const browser = await chromium.launch();
  const open = async (width, theme) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    const page = await context.newPage();
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(String(e)));
    await page.goto(pathToFileURL(OUT_HTML).href + (theme === 'dark' ? '?theme=dark' : ''));
    await page.waitForFunction(() => window.__ready === true);
    return { context, page, errs };
  };
  try {
    for (const theme of themes) {
      for (const width of widths) {
        const { context, page, errs } = await open(width, theme);
        const label = `${width}-${theme}`;
        const hs = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
        if (hs.sw > hs.cw) problems.push(`${label}: the page scrolls sideways (${hs.sw} > ${hs.cw})`);
        const scales = await page.evaluate(() => Array.from(document.querySelectorAll('svg.dg-svg')).map((s) => ({
          id: s.closest('.dg').getAttribute('data-diagram'), scale: s.getBoundingClientRect().width / s.viewBox.baseVal.width })));
        for (const s of scales) if (s.scale * 12 < 10.95) problems.push(`${label}: diagram ${s.id} draws 12 px text at ${(s.scale * 12).toFixed(1)} px`);
        if (width === 320) notes.push(`${label}: diagram scales ${scales.map((s) => `${s.id}=${s.scale.toFixed(2)}`).join(', ')}`);
        for (const sec of SECTIONS) {
          if (only && !only.includes(sec.id)) continue;
          const el = await page.$(`#sec-${sec.id}`);
          await el.screenshot({ path: path.join(OUT_DIR, `${sec.id}-${label}.png`) });
        }
        if (width === 1280) {
          await page.addScriptTag({ path: path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js') });
          const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations
            .map((x) => ({ id: x.id, impact: x.impact, n: x.nodes.length, sample: x.nodes.slice(0, 2).map((n) => n.target.join(' ') + ' ' + (n.failureSummary || '').split('\n').slice(1, 2).join('')) })));
          for (const x of v) (x.impact === 'serious' || x.impact === 'critical' ? problems : notes).push(`${label}: axe ${x.impact} ${x.id} (${x.n}): ${x.sample.join(' | ')}`);
        }
        if (errs.length) problems.push(`${label}: console errors: ${errs.join(' | ')}`);
        await context.close();
      }
    }
    // behaviour: tabs, copy, show all, widgets, unmount (1280, light)
    const { context, page, errs } = await open(1280, 'light');
    const sel = async () => page.$$eval('#sec-example [role="tab"]', (ts) => ts.map((t) => t.getAttribute('aria-selected') === 'true' && !document.getElementById(t.getAttribute('aria-controls')).hidden));
    const expectTab = async (want, what) => { const got = (await sel()).indexOf(true); if (got !== want) problems.push(`tabs: ${what}: tab ${got} selected, expected ${want}`); };
    await page.focus('#sec-example [role="tab"]');
    await page.keyboard.press('ArrowRight'); await expectTab(1, 'ArrowRight');
    await page.keyboard.press('End'); await expectTab(2, 'End');
    await page.keyboard.press('ArrowRight'); await expectTab(0, 'ArrowRight wraps');
    await page.keyboard.press('ArrowLeft'); await expectTab(2, 'ArrowLeft wraps');
    await page.keyboard.press('Home'); await expectTab(0, 'Home');
    await page.click('#sec-example [role="tab"]:nth-child(2)'); await expectTab(1, 'click');
    const focusOk = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('role') === 'tab');
    if (!focusOk) problems.push('tabs: focus left the tab list');
    const copies = [
      ['#sec-code .blk-code:nth-of-type(1) .blk-copy', 'aws s3 mb "s3://kl-invoices-$KL_SUFFIX"\naws s3api get-bucket-versioning --bucket "kl-invoices-$KL_SUFFIX"'],
      ['#sec-code .blk-code[data-lang="console"] .blk-copy', 'curl -s https://d111111abcdef8.cloudfront.net/health'],
    ];
    for (const [s, want] of copies) {
      await page.click(s);
      await page.waitForTimeout(150);
      const got = await page.evaluate(() => navigator.clipboard.readText()).catch((e) => 'clipboard unavailable: ' + e.message);
      if (got !== want) problems.push(`copy ${s}: got ${JSON.stringify(got)}`);
    }
    const toasts = await page.evaluate(() => window.__toasts);
    if (!toasts.length || toasts[0].kind !== 'ok') problems.push(`copy: App.toast was not called as expected: ${JSON.stringify(toasts)}`);
    const before = await page.$eval('#sec-code .blk-term.is-collapsed', (p) => p.getBoundingClientRect().height);
    await page.click('#sec-code .blk-more');
    const after = await page.$eval('#sec-code .blk-more', (b) => ({ exp: b.getAttribute('aria-expanded'), text: b.textContent, h: document.getElementById(b.getAttribute('aria-controls')).getBoundingClientRect().height }));
    if (after.exp !== 'true' || !(after.h > before + 100) || after.text !== 'Show fewer lines') problems.push(`show all: ${JSON.stringify({ before, after })}`);
    const w = await page.evaluate(() => ({ mounted: window.__mounted, demo: !!document.querySelector('.w-demo'), missing: (document.querySelector('[data-widget="vpc-trace"]') || {}).textContent }));
    if (w.mounted !== 1 || !w.demo || !/not available/.test(w.missing || '')) problems.push(`widgets: ${JSON.stringify(w)}`);
    await page.evaluate(() => Blocks.hydrate(document.getElementById('main')));
    const again = await page.evaluate(() => window.__mounted);
    if (again !== 1) problems.push('widgets: hydrate mounted twice');
    const destroyed = await page.evaluate(() => { Blocks.unmount(document.getElementById('main')); return window.__destroyed; });
    if (destroyed !== 1) problems.push(`widgets: unmount destroyed ${destroyed}`);
    const zipOk = await page.evaluate(() => { const z = Zip.build([{ name: 'a.txt', data: 'hello ₹' }]); return z instanceof Uint8Array && z.length > 50; });
    if (!zipOk) problems.push('zip: Zip.build failed in the browser');
    if (errs.length) problems.push(`behaviour: console errors: ${errs.join(' | ')}`);
    await context.close();
  } finally {
    await browser.close();
  }
  console.log(notes.map((n) => 'note: ' + n).join('\n'));
  console.log(problems.length ? `PROBLEMS (${problems.length}):\n- ${problems.join('\n- ')}` : 'All harness checks passed.');
  console.log(`Screenshots: ${path.relative(ROOT, OUT_DIR)}/ (${fs.readdirSync(OUT_DIR).length} files)`);
  process.exitCode = problems.length ? 1 : 0;
}

// ------------------------------------------------------------------ --print: print-media screenshots (768 px, dark theme set)
if (args.includes('--print')) {
  const { chromium } = await import(pathToFileURL(path.join(ROOT, 'node_modules', 'playwright', 'index.mjs')).href);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 768, height: 900 } });
    await page.goto(pathToFileURL(OUT_HTML).href + '?theme=dark');
    await page.waitForFunction(() => window.__ready === true);
    await page.emulateMedia({ media: 'print' });
    const only = opt('--only', ['code', 'example', 'grid']);
    for (const id of only) await (await page.$(`#sec-${id}`)).screenshot({ path: path.join(OUT_DIR, `${id}-print.png`) });
    const st = await page.evaluate(() => ({
      hiddenPanelsShown: Array.from(document.querySelectorAll('.blk-tabpanel[hidden]')).every((p) => getComputedStyle(p).display !== 'none'),
      moreLinesShown: Array.from(document.querySelectorAll('.blk-more-lines[hidden]')).every((p) => getComputedStyle(p).display !== 'none'),
      detailsShown: Array.from(document.querySelectorAll('.dg-details .dg-text')).every((p) => getComputedStyle(p).display !== 'none'),
    }));
    console.log('print:', JSON.stringify(st));
  } finally {
    await browser.close();
  }
}
