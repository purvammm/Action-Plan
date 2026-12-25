/* #/dev/ui — a gallery of every component and every question type with sample data, in light and dark
   (a scoped preview). Not linked from the navigation; used for visual review and as living documentation. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);

  const QUESTIONS = [
    { id: 'g1', type: 'single', topic: 'caching', q: 'SangamEats serves 50,000 menu reads a second and 500 menu edits a second. Which caching pattern is the best starting point?',
      options: [
        { text: 'Cache-aside with a TTL, deleting the key after each edit', correct: true, why: 'Reads dominate by 100 to 1, so caching on read pays off; deleting on write keeps staleness short and the TTL bounds it.' },
        { text: 'Write-through on every edit, no TTL', why: 'Every edit pays the cache write, and entries that are never read again stay in memory for ever.' },
        { text: 'No cache: add database read replicas first', why: 'Replicas help, but 50,000 reads a second of the same menus is exactly what a cache absorbs far more cheaply.' },
        { text: 'Write-behind, flushing edits to the database every minute', why: 'A cache node failure would lose up to a minute of edits: the wrong risk for menu prices.' },
      ] },
    { id: 'g2', type: 'multi', topic: 'idempotency', q: 'Which choices stop a payment API from charging Kavya twice when her app retries a request?',
      options: [
        { text: 'An idempotency key stored with the first response', correct: true, why: 'A retry with the same key returns the stored response instead of charging again.' },
        { text: 'A unique constraint on (merchant id, idempotency key)', correct: true, why: 'The database rejects the second insert even when two retries race.' },
        { text: 'A longer client timeout', why: 'Fewer retries happen, but any retry that does happen can still charge twice.' },
        { text: 'Retrying in another region without the key', why: 'The other region has no record of the first attempt, so it charges again.' },
      ] },
    { id: 'g3', type: 'order', q: 'Put the TLS 1.3 full handshake in order (simplified).', items: ['ClientHello with a key share', 'ServerHello with a key share', 'Server certificate, CertificateVerify and Finished (encrypted)', 'Client Finished', 'Application data'],
      why: '<p>TLS 1.3 needs one round trip: the client guesses the key-exchange group and sends its share in the first message.</p>' },
    { id: 'g4', type: 'match', q: 'Match each store to the access pattern it suits best.',
      pairs: [{ left: 'Valkey sorted set', right: 'Live leaderboard ranks' }, { left: 'PostgreSQL with a B-tree index', right: 'Transactional orders' }, { left: 'Object storage', right: 'Large immutable photos' }, { left: 'Kafka topic', right: 'Ordered event stream' }],
      why: '<p>Pick the store by its access pattern: ranked reads, transactions, large blobs and ordered streams each have a natural home.</p>' },
    { id: 'g5', type: 'text', q: 'Which HTTP status code tells a client it sent too many requests?', accept: ['429', '429 Too Many Requests'], why: '<p><code>429 Too Many Requests</code>, usually with a <code>Retry-After</code> header.</p>' },
    { id: 'g6', type: 'number', q: 'SangamLink stores 100 million new links a year at 500 bytes each. How many gigabytes is one year before replication?', answer: 50, unit: 'GB', tolerance: { rel: 0.1 },
      why: '<p>100 million × 500 bytes = 50 billion bytes = 50 GB (decimal units, as in interviews).</p>' },
    { id: 'g7', type: 'estimate', q: 'SangamPlay has 10 million daily users who each make 20 reads a day. The evening peak is 3 times the average. Estimate the peak read QPS.', inputs: { dau: 10000000, readsPerUser: 20, peakFactor: 3 }, ask: 'peakReadQps', answer: 6944, unit: 'reads/s',
      why: '<p>10 million × 20 ÷ 86,400 ≈ 2,315 reads a second on average; × 3 at peak ≈ 6,900.</p>' },
    { id: 'g8', type: 'open', q: 'In two or three sentences: when would you put a queue between two services instead of a synchronous call?',
      model: '<p>When the caller does not need the result to answer its own request, when the downstream service is slower or less available than the caller, or when bursts must be smoothed. The queue decouples availability and lets consumers scale on their own; the cost is eventual completion, so the design needs idempotent consumers and a way to see the backlog.</p>',
      checklist: ['Names a case where the caller does not need the result now', 'Mentions bursts or different availability', 'Mentions idempotent consumers or the backlog'] },
    { id: 'g9', type: 'design', q: 'Design it first: SangamLink, a URL shortener for 100 million new links a year.', minutes: 10,
      prompt: '<p>Requirements, the read and write rates, the API, the data model and one deep dive.</p>',
      model: '<p>Reads dominate (about 100 reads per write). Short codes from a base-62 counter with a block allocator; a key-value table keyed by code; a CDN and an in-memory cache in front for redirects; analytics as events on a log, never on the redirect path.</p>',
      checklist: ['Read-to-write ratio and peak QPS', 'Short-code generation without collisions', 'Cache and CDN on the redirect path', 'Analytics off the hot path'] },
    { id: 'g10', type: 'code', q: 'Build the LRU cache from the starter and run the tests locally.', prompt: '<p>Run <code>./mvnw -q verify</code> in the starter folder and paste the summary line.</p>', starter: 'labs/mc/01-lru-cache/starter', minutes: 30, expect: 'Tests run: 12, Failures: 0, Errors: 0' },
  ];

  const PROSE = `<h2 id="g-how">How it works</h2><p>A cache keeps a copy of data close to the code that needs it. SangamEats reads menus at {{fact}} and edits them rarely, so a cache in front of PostgreSQL removes most reads. See <a class="sd-xref" href="#/learn/m03/m03-l4">3.4 Caching patterns, invalidation and eviction</a> and the <a class="sd-term" href="#/glossary/ttl">TTL</a>.</p>
    <div class="table-wrap" tabindex="0"><table><thead><tr><th>Pattern</th><th>Read path</th><th>Write path</th><th>Risk</th></tr></thead><tbody>
    <tr><td>Cache-aside</td><td>Cache, then database on a miss</td><td>Database, then delete the key</td><td>Short staleness window</td></tr>
    <tr><td>Write-through</td><td>Cache</td><td>Cache and database together</td><td>Slower writes</td></tr>
    <tr><td>Write-behind</td><td>Cache</td><td>Cache now, database later</td><td>Lost writes on failure</td></tr></tbody></table></div>
    <aside class="callout callout-tip" role="note"><p class="callout-title">Tip</p><p>Start with cache-aside and a TTL; add more only when a number says you need it.</p></aside>
    <aside class="callout callout-watch" role="note"><p class="callout-title">Watch out</p><p>Deleting the key before the database commit lets a reader put the old value back.</p></aside>
    <aside class="callout callout-interview" role="note"><p class="callout-title">Interview</p><p>Say the read-to-write ratio out loud before you propose a cache.</p></aside>
    <aside class="callout callout-prod" role="note"><p class="callout-title">In production</p><p>Alert on the hit rate, not only on latency: a falling hit rate is the early warning.</p></aside>
    <pre class="code" data-lang="java"><code>${U.esc('record Menu(long restaurantId, String json) {}\n\nMenu read(long id) {\n  String cached = valkey.get("menu:" + id);   // 1. try the cache\n  if (cached != null) return new Menu(id, cached);\n  Menu m = db.loadMenu(id);                   // 2. miss: read the database\n  valkey.set("menu:" + id, m.json(), SetArgs.Builder.ex(300));\n  return m;\n}')}</code></pre>
    <pre class="terminal" data-lang="console"><code><span class="t-line"><span class="t-prompt">$ </span><span class="t-cmd">valkey-cli SET menu:42 '{"items":3}' EX 300</span></span>\n<span class="t-out">OK</span>\n<span class="t-line"><span class="t-prompt">$ </span><span class="t-cmd">valkey-cli TTL menu:42</span></span>\n<span class="t-out">(integer) 300</span></code></pre>
    <div class="rev-hide"><p>This paragraph is a long explanation: revision mode (⚡) hides it.</p></div>
    <div class="rev-only"><p><strong>Quick recall:</strong> cache-aside plus a TTL plus delete-on-write covers most read-heavy services.</p></div>
    <div class="sd-embed sd-diagram" data-diagram="dev-sample"></div>
    <div class="sd-embed sd-widget" data-widget="dev-missing-widget" data-config="{}"></div>`;

  const SAMPLES = {
    java: 'public final class LruCache<K, V> {\n  private final int capacity;\n  private final LinkedHashMap<K, V> map;\n\n  @SuppressWarnings("unchecked")\n  public LruCache(int capacity) {\n    if (capacity <= 0) throw new IllegalArgumentException("capacity must be positive");\n    this.capacity = capacity;\n    this.map = new LinkedHashMap<>(16, 0.75f, true);\n  }\n  // Most recently used entries move to the end.\n  public synchronized V get(K key) { return map.get(key); }\n}',
    sql: "-- Hold a seat for ten minutes\nINSERT INTO seat_holds (show_id, seat, user_id, expires_at)\nVALUES ($1, 'H12', $2, now() + interval '10 minutes')\nON CONFLICT (show_id, seat) DO NOTHING\nRETURNING id;",
    bash: '#!/usr/bin/env bash\nset -euo pipefail\nfor i in $(seq 1 3); do\n  curl -s -o /dev/null -w "%{http_code}\\n" "https://sangam.example/r/abc$i"\ndone',
    yaml: 'services:\n  valkey:\n    image: valkey/valkey:9\n    ports: ["6379:6379"]\n    command: ["valkey-server", "--maxmemory", "256mb", "--maxmemory-policy", "allkeys-lru"]\n  # PostgreSQL for the orders\n  postgres:\n    image: postgres:19\n    environment:\n      POSTGRES_PASSWORD: example',
    json: '{\n  "id": "SGM-PAY-2027-000042",\n  "amountPaise": 129900,\n  "currency": "INR",\n  "captured": true,\n  "retries": null\n}',
    http: 'POST /v1/payments HTTP/1.1\nHost: api.sangam.example\nIdempotency-Key: 6f1c2b7e-8a1d-4c55-9f3e-2b9a0c7d1e44\nContent-Type: application/json\n\n{"amountPaise": 129900, "upi": "kavya@sangam"}',
    properties: '# Rate limiter\nlimiter.capacity=100\nlimiter.refillPerSecond=20\nserver.port = 8080',
    lua: "-- Token bucket in one round trip\nlocal tokens = tonumber(redis.call('GET', KEYS[1]) or ARGV[1])\nif tokens > 0 then\n  redis.call('SET', KEYS[1], tokens - 1, 'EX', 60)\n  return 1\nend\nreturn 0",
    xml: '<dependency>\n  <groupId>org.junit.jupiter</groupId>\n  <artifactId>junit-jupiter</artifactId>\n  <version>${junit.version}</version>\n  <scope>test</scope>\n</dependency>',
    powershell: '# Windows: check the port\n$port = 6379\nTest-NetConnection -ComputerName localhost -Port $port\nGet-Process -Name "java" | Select-Object Id, CPU',
    text: 'Requirements → estimates → API → data model → high-level design → deep dives → wrap-up',
  };
  const DIAGRAM = {
    id: 'dev-sample', kind: 'arch', title: 'Cache-aside read path', alt: 'A client calls the menu service, which reads Valkey first and PostgreSQL on a miss.',
    nodes: [{ id: 'c', type: 'client', label: 'App', col: 0, row: 0 }, { id: 's', type: 'service', label: 'Menu service', col: 1, row: 0 }, { id: 'k', type: 'cache', label: 'Valkey', col: 2, row: 0 }, { id: 'd', type: 'db', label: 'PostgreSQL', col: 2, row: 1 }],
    edges: [{ from: 'c', to: 's', label: '50k QPS' }, { from: 's', to: 'k', label: 'GET' }, { from: 's', to: 'd', label: 'miss', tone: 'muted' }],
  };

  function components() {
    const btns = html`<div class="btn-row">${SD.ui.button({ label: 'Primary', kind: 'primary', icon: 'play' })}${SD.ui.button({ label: 'Secondary', kind: 'secondary' })}${SD.ui.button({ label: 'Ghost', kind: 'ghost' })}${SD.ui.button({ label: 'Danger', kind: 'danger', icon: 'trash' })}${SD.ui.button({ label: 'Disabled', kind: 'primary', disabled: true })}</div>
      <div class="btn-row">${SD.ui.button({ label: 'Small', kind: 'secondary', size: 'sm' })}${SD.ui.button({ label: 'Large', kind: 'primary', size: 'lg', iconRight: 'arrow-right' })}${SD.ui.button({ label: 'Search', iconOnly: true, icon: 'search', kind: 'secondary' })}${SD.ui.button({ label: 'Settings', iconOnly: true, icon: 'settings', kind: 'ghost' })}${SD.ui.button({ label: 'Link button', href: '#/dev/ui', kind: 'secondary', icon: 'external' })}</div>`;
    const badges = html`<div class="row-sm">${['neutral', 'accent', 'blue', 'ok', 'warn', 'danger', 'outline'].map((t) => SD.ui.badge(t, t))}</div>
      <div class="row-sm">${['lesson', 'walkthrough', 'mc', 'lab', 'review', 'checkpoint'].map((k) => SD.ui.kindBadge(k))}</div>
      <div class="row-sm">${SD.ui.chip('All', { pressed: true, count: 12 })}${SD.ui.chip('Caching', { count: 4 })}${SD.ui.chip('Databases', { count: 6 })} ${SD.ui.kbd('Ctrl')} + ${SD.ui.kbd('K')}</div>`;
    const stats = html`<div class="stats">${SD.ui.statTile({ label: 'Sessions done', value: '12 / 90', sub: '13% of the course', icon: 'check-circle', tone: 'ok' })}${SD.ui.statTile({ label: 'Hours logged', value: '14.5', sub: '14 h 30 min', icon: 'clock' })}${SD.ui.statTile({ label: 'Streak', value: '6 days', sub: 'Best 9 days', icon: 'flame', tone: 'warn' })}${SD.ui.statTile({ label: 'Retention', value: '86%', sub: '140 cards', icon: 'cards', tone: 'blue', href: '#/dev/ui' })}</div>`;
    const prog = html`<div class="progress-row">${SD.ui.progressBar(35, { label: 'Sample progress' })}<span class="progress-value">35%</span></div>
      <div class="progress-row">${SD.ui.progressBar(70, { label: 'Small', size: 'sm', tone: 'ok' })}<span class="progress-value">70%</span></div>
      <div class="row">${SD.ui.ring(25, { label: 'Ring' })}${SD.ui.ring(64, { size: 96, label: 'Ring', sub: 'mastery' })}${SD.ui.ring(100, { size: 64, tone: 'ok', label: 'Done' })}</div>
      ${SD.ui.blueprint({ done: 40, total: 90, label: 'Plan drawn', marks: [{ at: 0.2, label: 'Phase 1', done: true }, { at: 0.6, label: 'Phase 2' }, { at: 0.8, label: 'Phase 3' }, { at: 1, label: 'Phase 4' }] })}`;
    const callouts = html`${SD.ui.callout('tip', '<p>Say the read-to-write ratio before you draw a cache.</p>')}${SD.ui.callout('watch', '<p>Never cache a response that carries one user’s data under a shared key.</p>')}${SD.ui.callout('interview', '<p>Name the trade-off, then the number that decides it.</p>')}${SD.ui.callout('prod', '<p>Alert on the hit rate as well as latency.</p>')}${SD.ui.callout('note', '<p>A neutral note.</p>')}`;
    const tabs = SD.ui.tabs({ id: 'g-tabs', label: 'Sample tabs', tabs: [{ id: 'a', label: 'Java 25', html: '<p>The first tab panel.</p>' }, { id: 'b', label: 'WSL 2 (bash)', html: '<p>The second panel: arrow keys move between tabs.</p>' }, { id: 'c', label: 'compose.yaml', html: '<p>The third panel.</p>' }] });
    const acc = SD.ui.accordion([{ title: 'Go deeper: hot keys', meta: '3 min', html: '<p>Replicate hot keys across nodes or add a local in-process cache with a short TTL.</p>', open: true }, { title: 'Go deeper: stampedes', html: '<p>Use request coalescing or probabilistic early expiry.</p>' }]);
    const forms = html`<div class="form-grid">${SD.ui.field({ id: 'g-f1', label: 'Name', value: 'Purvam', hint: 'Shown on Today.' })}${SD.ui.field({ id: 'g-f2', label: 'Pace', type: 'select', value: 'standard', options: [{ value: 'light', label: 'Light' }, { value: 'standard', label: 'Standard' }] })}
      ${SD.ui.field({ id: 'g-f3', label: 'Start date', type: 'date', value: U.todayISO() })}${SD.ui.field({ id: 'g-f4', label: 'Target date', type: 'date', optional: true })}</div>
      ${SD.ui.field({ id: 'g-f5', label: 'Notes', type: 'textarea', placeholder: 'Write here' })}
      <div class="field">${SD.ui.segmented({ name: 'g-seg', label: 'Theme', options: [{ value: 'light', label: 'Light', icon: 'sun' }, { value: 'dark', label: 'Dark', icon: 'moon' }, { value: 'system', label: 'System', icon: 'system' }], value: 'light', hideLabel: false })}</div>
      ${SD.ui.switchField({ id: 'g-sw', label: 'Revision mode', checked: true, hint: 'A switch with a hint.' })}
      <label class="check-row"><input type="checkbox" checked><span>A checkbox row</span></label><label class="check-row"><input type="radio" name="g-r" checked><span>A radio row</span></label>`;
    const rows = Array.from({ length: 18 }, (_, i) => ({ n: i + 1, op: ['DRAM read', 'NVMe read', 'Same-zone round trip', 'Mumbai to Frankfurt'][i % 4], v: [100, 20000, 500000, 120000000][i % 4] }));
    const table = SD.ui.table({ caption: 'Sticky header sample', maxHeight: '240px', columns: [{ label: '#', key: 'n', align: 'right' }, { label: 'Operation', key: 'op' }, { label: 'Nanoseconds (illustrative)', align: 'right', render: (r) => U.fmtNum(r.v) }], rows });
    const code = SD.ui.tabs({ id: 'g-code', label: 'Languages', tabs: Object.keys(SAMPLES).map((l) => ({ id: l, label: SD.highlight.label(l), html: String(SD.ui.codeBlock(SAMPLES[l], l, l === 'java' ? { lines: true, highlight: [9, 12], title: 'LruCache.java' } : {})) })) });
    const term = SD.ui.terminal([{ cmd: 'dig +noall +answer sangam.example A', out: 'sangam.example.\t300\tIN\tA\t192.0.2.10' }, { cmd: 'curl -sI https://sangam.example | head -1', out: 'HTTP/2 200' }], { title: 'WSL 2' });
    const empties = html`<div class="grid grid-2">${SD.ui.empty({ title: 'No notes yet', body: 'Notes you write on lessons collect here.', action: SD.ui.button({ label: 'Write one', kind: 'secondary' }) })}${SD.ui.empty({ title: 'Compact empty state', body: 'Used inside cards.', compact: true })}</div>`;
    const icons = html`<ul class="icon-grid" role="list">${Object.keys(SD.icons).sort().map((n) => html`<li>${icon(n, { size: 22 })}<span>${n}</span></li>`)}</ul>`;
    return html`
      <section class="card" id="g-buttons"><h2 class="card-title">Buttons</h2>${btns}</section>
      <section class="card" id="g-badges"><h2 class="card-title">Badges, chips and keys</h2><div class="stack-sm">${badges}</div></section>
      <section class="card" id="g-stats"><h2 class="card-title">Stat tiles</h2>${stats}</section>
      <section class="card" id="g-progress"><h2 class="card-title">Progress</h2><div class="stack">${prog}</div></section>
      <section class="card" id="g-heat"><h2 class="card-title">Heatmap scale</h2>${SD.ui.heatmapScale()}${SD.ui.dimension('Session 12 of 90')}</section>
      <section class="card" id="g-callouts"><h2 class="card-title">Callouts</h2>${callouts}</section>
      <section class="card" id="g-tabs-acc"><h2 class="card-title">Tabs and accordion</h2>${tabs}${acc}</section>
      <section class="card" id="g-forms"><h2 class="card-title">Form fields</h2>${forms}</section>
      <section class="card" id="g-table"><h2 class="card-title">Table with a sticky header</h2>${table}</section>
      <section class="card" id="g-code"><h2 class="card-title">Code blocks (built-in highlighter)</h2>${code}${term}</section>
      <section class="card" id="g-overlays"><h2 class="card-title">Dialogs, toasts and banners</h2><div class="btn-row">
        ${SD.ui.button({ label: 'Open a dialog', kind: 'secondary', act: 'g-dialog' })}${SD.ui.button({ label: 'Confirm', kind: 'secondary', act: 'g-confirm' })}
        ${['neutral', 'ok', 'warn', 'danger'].map((t) => SD.ui.button({ label: `Toast: ${t}`, kind: 'ghost', act: 'g-toast', attrs: { 'data-tone': t } }))}
        ${SD.ui.button({ label: 'Show a banner', kind: 'ghost', act: 'g-banner' })}${SD.ui.button({ label: 'Celebrate', kind: 'ghost', act: 'g-celebrate' })}</div></section>
      <section class="card" id="g-empty"><h2 class="card-title">Empty states</h2>${empties}</section>
      <section class="card" id="g-icons"><h2 class="card-title">Icons</h2>${icons}</section>`;
  }

  function render(rootEl) {
    if (SD.C.diagrams && !SD.C.diagrams['dev-sample']) SD.C.diagrams['dev-sample'] = DIAGRAM;
    rootEl.innerHTML = String(html`${SD.ui.pageHead({ eyebrow: 'Development', title: 'Component gallery', lead: 'Every component and question type with sample data. Switch the preview theme to check both.',
      actions: SD.ui.segmented({ name: 'g-theme', label: 'Preview theme', options: [{ value: 'light', label: 'Light', icon: 'sun' }, { value: 'dark', label: 'Dark', icon: 'moon' }], value: SD.ui.theme(), testid: 'gallery-theme' }) })}
      <div class="gallery" data-testid="gallery">
        ${components()}
        <section class="card" id="g-prose"><h2 class="card-title">Lesson content (.prose)</h2><div class="prose">${raw(PROSE.replace('{{fact}}', '<span class="sd-fact" data-fact="sample"><strong>50,000 reads a second</strong> <span class="sd-fact-src">(illustrative sample, not a sourced figure)</span></span>'))}</div></section>
        <section class="card" id="g-quiz"><h2 class="card-title">Every question type</h2><p class="card-sub">Commit an answer to see the reveal. Nothing here is saved.</p><div class="g-quiz"></div></section>
        <section class="card" id="g-srs"><h2 class="card-title">Flashcard review</h2><div class="g-srs"></div></section>
        <section class="card" id="g-timer-box"><h2 class="visually-hidden">Focus timer</h2><div class="g-timer"></div></section>
      </div>`);
    const gallery = rootEl.querySelector('.gallery');
    const quiz = SD.quiz.render(rootEl.querySelector('.g-quiz'), QUESTIONS, { id: 'dev-gallery', mode: 'list', save: false });
    const srs = SD.srs.review(rootEl.querySelector('.g-srs'), { autofocus: false, cards: [
      { id: 'g-c1', front: 'What does cache-aside do on a read miss?', back: 'Read the database, store the value in the cache with a TTL, return it.', source: 'Sample: lesson 3.4' },
      { id: 'g-c2', front: 'Why add jitter to retry backoff?', back: 'So that clients that failed together do not retry together and overload the server again.', source: 'Sample: lesson 6.7' },
    ] });
    const timer = SD.ui.focusTimer({ el: rootEl.querySelector('.g-timer'), sid: null, minutes: 25 });
    const onClick = async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.dataset.act;
      if (a === 'g-dialog') SD.ui.dialog({ title: 'A dialog', body: '<p>Focus is trapped inside, Escape closes it, and focus returns to the button that opened it.</p>', actions: [{ label: 'Cancel', value: null }, { label: 'OK', value: 1 }] });
      if (a === 'g-confirm') { const ok = await SD.ui.confirm('Confirm dialogs resolve to true or false.', { title: 'Are you sure?' }); SD.ui.toast(`Confirm returned ${ok}`, 'neutral'); }
      if (a === 'g-toast') SD.ui.toast(`A ${b.dataset.tone} toast with an action.`, b.dataset.tone, { action: { label: 'Undo', onClick() {} } });
      if (a === 'g-banner') SD.ui.banner({ id: 'gallery', tone: 'info', title: 'A banner.', html: 'Banners hold storage warnings and other-tab changes.', actions: [{ label: 'Action', onClick: (close) => close() }] });
      if (a === 'g-celebrate') SD.ui.celebrate({ title: 'Phase 1 complete', body: 'Method and fundamentals: done.' });
    };
    const onChange = (e) => {
      if (e.target.name !== 'g-theme') return;
      gallery.classList.toggle('theme-dark', e.target.value === 'dark');
      gallery.classList.toggle('theme-light', e.target.value === 'light');
    };
    rootEl.addEventListener('click', onClick);
    rootEl.addEventListener('change', onChange);
    SD.layout.tocFrom(rootEl, '.gallery > .card > h2');
    return () => { quiz.destroy(); srs.destroy(); timer.destroy(); rootEl.removeEventListener('click', onClick); rootEl.removeEventListener('change', onChange); };
  }

  SD.router.register('dev/ui', render, { title: 'Component gallery', nav: 'none' });
  SD.screens.devUi = render;
  SD.screens.samples = { QUESTIONS };
})(typeof window !== 'undefined' ? window : globalThis);
