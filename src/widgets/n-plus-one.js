// N+1 query visualiser (lesson 6.3). The learner picks a customer and a fetch strategy for the
// order-history page, predicts how many SQL statements Hibernate sends, then replays every real
// statement with the page code that triggered it, its bind values and its row count, and
// compares the count with the other strategies. Recorded by
// research/recorders/n-plus-one/record.sh (Hibernate ORM 7.4.18 on PostgreSQL 19).
{
  const ID = 'n-plus-one';

  const STRATEGIES = [
    ['lazy', 'Lazy loop', 'the page as written: a derived query, then walk the associations'],
    ['join-fetch', 'JOIN FETCH', 'JPQL that fetches lines and products in the same query'],
    ['entity-graph', '@EntityGraph', 'attribute paths on a derived query'],
    ['batch', 'Batch fetching', 'still lazy, with default_batch_fetch_size=16'],
    ['projection', 'DTO projection', 'select only the three columns the page shows'],
  ];
  const AREA = { 411045: 'Baner', 560102: 'HSR Layout' };

  // What kind of statement this is, in words.
  function explainSql(q, params, rows, trigger, run) {
    const s = q.toLowerCase();
    if (/ join /.test(s) && /order_number,p1_0\.name/.test(s)) return `One statement selects only the three columns the page shows: ${rows} rows, one per line. No entities are created and nothing is left to load lazily.`;
    if (/ join /.test(s)) return `One statement joins orders, lines and products: ${rows} rows, one per line, for ${run.orders} orders. Hibernate turns them back into ${run.orders} \`Order\` entities${/left join/.test(s) ? '. The entity graph uses left joins, so an order without lines would still be listed' : '. A fetch join is an inner join, so an order without lines would drop out'}.`;
    if (/from orders/.test(s)) return `The repository query loads the customer's ${rows} orders. Their lines are lazy collections and nothing else is loaded yet.`;
    if (/from order_line/.test(s) && /any \(\?\)/.test(s)) return `Batch fetching: touching one order's lines loaded the lines of ${params.split(',').length} orders in one statement (${rows} rows), using \`= any (?)\` with an array of order ids.`;
    if (/from order_line/.test(s)) return `The page touched the lines of ${trigger.replace(/^o\.getLines\(\) for /, '')}. The collection is lazy, so Hibernate loads it now: one statement per order, ${rows} rows each.`;
    if (/from product/.test(s) && /any \(\?\)/.test(s)) return `Batch fetching for products: one statement loads every product proxy the page has met so far (${rows} products).`;
    if (/from product/.test(s)) return `The page read the name of ${trigger.replace(/^l\.getProduct\(\)\.getName\(\) for /, '')} for the first time, so Hibernate loads that product. Later lines with the same product come from the persistence context, without SQL.`;
    return 'Hibernate sent this statement.';
  }
  const code = (s) => `<code>${U.esc(s)}</code>`;

  Widgets.register(ID, {
    title: 'N+1 query visualiser',
    source: 'Recorded from a real run: Hibernate ORM 7.4.18 on PostgreSQL 19.0, Spring Boot 4.2.1',
    mount(el, ctx) {
      const { h } = ctx;
      const data = ctx.data;
      if (!data || !Array.isArray(data.runs) || !Array.isArray(data.sql) || !data.runs.length) {
        el.append(h('p', { class: 'muted', text: 'The recorded SQL is missing from this build, so the visualiser cannot start.' }));
        return { destroy() {} };
      }
      const uid = U.uid('np');
      const saved = ctx.load() || {};
      const customers = Object.keys(data.seed || {}).filter((c) => data.runs.some((r) => r.customer === c));
      let customer = customers.includes(saved.customer) ? saved.customer : customers[0];
      let strategy = STRATEGIES.some((s) => s[0] === saved.strategy) ? saved.strategy : 'lazy';
      const ran = new Set(Array.isArray(saved.ran) ? saved.ran : []);
      let stepper = null;
      const runOf = (c, s) => data.runs.find((r) => r.customer === c && r.strategy === s);
      const totalRows = (r) => r.statements.reduce((n, st) => n + st[2], 0);
      const persist = () => ctx.save({ customer, strategy, ran: [...ran] });

      // ---- customer and strategy
      const custSeg = h('div', { class: 'seg w-np-seg', role: 'group', 'aria-label': 'Customer' });
      const drawCustomers = () => custSeg.replaceChildren(
        ...customers.map((c) => {
          const s = data.seed[c];
          return h('button', { type: 'button', 'aria-pressed': c === customer ? 'true' : 'false', on: { click: () => { customer = c; persist(); drawCustomers(); clearReveal(); drawChart(); } } }, `${s.name}: ${s.orders} orders, ${s.lines} lines`);
        }),
      );
      const custNote = h('p', { class: 'small muted w-np-cust' });
      const stratList = h('div', { class: 'w-np-strats', role: 'radiogroup', 'aria-label': 'Fetch strategy' },
        STRATEGIES.map(([id, label, sub]) => h('label', { class: 'w-np-strat' }, h('input', { type: 'radio', name: `${uid}-s`, value: id, checked: id === strategy, on: { change: () => { strategy = id; persist(); drawCode(); clearReveal(); } } }), h('span', null, h('strong', { text: label }), h('span', { class: 'small muted', text: sub })))),
      );
      const codeBox = h('div', { class: 'w-np-code' });
      function drawCode() {
        const blocks = [];
        const add = (title, lang, text) => blocks.push(h('div', { class: 'code', 'data-lang': lang }, h('div', { class: 'code-head' }, h('span', { class: 'code-title', text: title }), h('button', { type: 'button', class: 'copy-btn', 'data-copy': '', 'aria-label': `Copy ${title}`, text: 'Copy' })), h('pre', { tabindex: '0' }, h('code', { class: `lang-${lang}`, text }))));
        if (strategy === 'batch') add('command-line argument (or application.properties)', 'properties', 'spring.jpa.properties.hibernate.default_batch_fetch_size=16');
        const repo = { lazy: 'lazy', batch: 'lazy', 'join-fetch': 'join-fetch', 'entity-graph': 'entity-graph', projection: 'projection' }[strategy];
        add('OrderRepository.java (excerpt)', 'java', data.snippets[repo] || '');
        if (strategy !== 'projection') add('OrderHistoryApp.java: the page', 'java', data.snippets.render || '');
        else blocks.push(h('p', { class: 'small muted', text: 'The page groups the rows by order number; there are no entities to walk.' }));
        codeBox.replaceChildren(...blocks);
        if (typeof Highlight !== 'undefined') Highlight.apply(codeBox);
        const s = data.seed[customer];
        custNote.textContent = `${s.name} (${AREA[s.pin_code] || ''} ${s.pin_code}) has ${s.orders} orders with ${s.lines} lines over ${s.products} products. The page shows every order with its lines.`;
      }

      // ---- predict
      const guess = h('input', { type: 'number', id: `${uid}-guess`, min: '1', max: '999', step: '1', inputmode: 'numeric', class: 'w-np-guess' });
      guess.addEventListener('input', clearReveal);
      guess.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          runPage();
        }
      });
      const runBtn = h('button', { type: 'button', class: 'btn btn-primary' }, ctx.icon('play'), 'Run the page');
      const feedback = h('div', { class: 'w-np-feedback', 'aria-live': 'polite' });
      const chart = h('div', { class: 'w-np-chart' });
      const reveal = h('section', { class: 'w-np-reveal', hidden: true, 'aria-labelledby': `${uid}-rev` }, h('h4', { id: `${uid}-rev`, text: '3. Replay every statement' }));

      function clearReveal() {
        feedback.replaceChildren();
        feedback.className = 'w-np-feedback';
        reveal.hidden = true;
        if (stepper) {
          stepper.destroy();
          stepper.remove();
          stepper = null;
        }
      }

      function drawChart() {
        const rows = STRATEGIES.map(([id, label]) => ({ id, label, run: runOf(customer, id), known: ran.has(`${customer}:${id}`) }));
        const max = Math.max(1, ...rows.filter((r) => r.known && r.run).map((r) => r.run.statements.length));
        chart.replaceChildren(
          h('h4', { text: `Statements per strategy for ${data.seed[customer].name}` }),
          h('table', { class: 'w-np-bars' }, h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Strategy' }), h('th', { scope: 'col', text: 'Statements' }), h('th', { scope: 'col', text: 'Rows read' }))), h('tbody', null,
            rows.map((r) => h('tr', { class: r.id === strategy ? 'is-current' : '' },
              h('th', { scope: 'row', text: r.label }),
              h('td', null, r.known && r.run ? h('span', { class: 'w-np-bar-wrap' }, h('span', { class: 'w-np-bar', style: `width:${Math.max(3, (r.run.statements.length / max) * 100)}%`, 'aria-hidden': 'true' }), h('span', { class: 'w-np-num', text: String(r.run.statements.length) })) : h('span', { class: 'muted small', text: 'run it to see' })),
              h('td', { class: 'w-np-num', text: r.known && r.run ? String(totalRows(r.run)) : '' }),
            )))),
        );
      }

      function buildStepper(run) {
        const counter = h('span', { class: 'w-np-count', text: '0' });
        const lines = run.statements.map(([ref, params, rows, trigger], i) => h('div', { class: 'w-np-line', hidden: true }, h('span', { class: 'w-np-n', text: String(i + 1).padStart(2) }), ` ${data.sql[ref]}`, h('span', { class: 'w-np-sqlmeta', text: `  -- binds: ${params || 'none'}; ${rows} row${rows === 1 ? '' : 's'}` })));
        const log = h('div', { class: 'sim-log w-np-log', tabindex: '0', role: 'region', 'aria-label': 'Statements sent so far' }, h('div', { class: 'muted w-np-empty', text: 'The statements appear as you step.' }), lines);
        const groups = new Map();
        for (const [ref] of run.statements) groups.set(ref, (groups.get(ref) || 0) + 1);
        const summary = h('details', { class: 'w-np-summary' }, h('summary', { text: run.statements.length === 1 ? 'The statement in full' : `All ${run.statements.length} statements, grouped` }), h('ul', null, [...groups].map(([ref, n]) => h('li', null, h('strong', { text: `${n} × ` }), h('code', { text: data.sql[ref] })))));
        const show = (i) => {
          counter.textContent = String(i + 1);
          log.querySelector('.w-np-empty').hidden = i >= 0;
          lines.forEach((ln, k) => {
            ln.hidden = k > i;
            ln.classList.toggle('on', k === i);
          });
          if (i >= 0) {
            const top = lines[i].offsetTop - log.offsetTop;
            if (top < log.scrollTop || top > log.scrollTop + log.clientHeight - 24) log.scrollTop = Math.max(0, top - log.clientHeight / 2);
          }
        };
        const steps = run.statements.map(([ref, params, rows, trigger], i) => ({
          title: `Statement ${i + 1} of ${run.statements.length}`,
          explainHtml: `<span class="w-np-trigger">Page code: ${code(trigger || 'the repository call')}</span> ${code(data.sql[ref])} <span class="w-np-binds">Binds: ${code(params || 'none')} · ${rows} row${rows === 1 ? '' : 's'}</span> ${ctx.inline(explainSql(data.sql[ref], params, rows, trigger || '', run))}`,
          run: () => show(i),
        }));
        stepper = ctx.stepper({ label: 'Replay of the recorded statements', intervalMs: run.statements.length > 20 ? 700 : 1400, onReset: () => show(-1), steps });
        const t = run.touches;
        const withSql = t.linesWithSql + t.productsWithSql;
        const touched = !(t.lines + t.products)
          ? 'The projection returns plain records, so the page touches no associations at all.'
          : withSql === 0
            ? `The page touched \`getLines()\` ${t.lines} times and \`getProduct().getName()\` ${t.products} times, and none of those touches needed SQL: the query had already loaded everything.`
            : `The page touched \`getLines()\` ${t.lines} times and \`getProduct().getName()\` ${t.products} times. ${withSql} of those touches needed SQL; the persistence context answered the rest.`;
        reveal.replaceChildren(
          reveal.firstChild,
          h('p', { class: 'small muted', text: 'Each step is one statement that reached PostgreSQL, with the page code that triggered it. Play, Step or the right arrow key moves on; R resets.' }),
          stepper,
          h('div', { class: 'w-np-counter' }, h('span', { class: 'small muted', text: 'Statements so far' }), counter, h('span', { class: 'small muted', text: `of ${run.statements.length}` })),
          log,
          h('p', { class: 'small', html: ctx.inline(touched) }),
          summary,
          h('p', { class: 'small muted', html: ctx.inline(`First line of the page, the same for every strategy: \`${run.firstLine}\``) }),
        );
        show(-1);
      }

      function runPage() {
        const value = guess.value.trim();
        const n = Number(value);
        if (!value || !Number.isInteger(n) || n < 1) {
          feedback.className = 'w-np-feedback warn';
          feedback.replaceChildren(h('p', { text: 'Enter your prediction first: a whole number of statements, 1 or more.' }));
          ctx.announce('Enter a whole number first.');
          guess.focus();
          return;
        }
        const run = runOf(customer, strategy);
        const real = run.statements.length;
        ran.add(`${customer}:${strategy}`);
        persist();
        const ok = n === real;
        const label = STRATEGIES.find((s) => s[0] === strategy)[1];
        const lazy = runOf(customer, 'lazy');
        feedback.className = `w-np-feedback ${ok ? 'ok' : 'bad'}`;
        feedback.replaceChildren(
          h('p', { class: ['w-np-verdict', ok ? 'ok' : 'bad'] }, ctx.icon(ok ? 'check' : 'close'), h('span', { html: ctx.inline(`**${ok ? 'Right' : 'Not quite'}.** ${label} sent **${real}** statement${real === 1 ? '' : 's'} for ${data.seed[customer].name}'s page; you predicted ${n}. It read ${totalRows(run)} rows in total.`) })),
          strategy !== 'lazy' && lazy ? h('p', { html: ctx.inline(`The lazy loop needed ${lazy.statements.length} statements for the same page.`) }) : h('p', { html: ctx.inline(`That is 1 query for the orders, 1 per order for its lines (${data.seed[customer].orders}) and 1 per distinct product (${data.seed[customer].products}): the N+1 pattern.`) }),
        );
        ctx.announce(`${ok ? 'Right' : 'Not quite'}: ${real} statements.`);
        drawChart();
        if (stepper) {
          stepper.destroy();
          stepper.remove();
        }
        buildStepper(run);
        reveal.hidden = false;
      }
      runBtn.addEventListener('click', runPage);

      const v = data.meta?.versions || {};
      el.append(
        h('p', { class: 'w-np-intro', html: ctx.inline('The Diwali order-history page lists a customer\'s orders with their lines and product names. Choose a customer and a fetch strategy, predict how many SQL statements Hibernate sends for the page, then replay every statement it really sent.') }),
        h('section', { class: 'w-np-setup', 'aria-labelledby': `${uid}-setup` }, h('h4', { id: `${uid}-setup`, text: '1. Choose the page' }), custSeg, custNote, stratList, codeBox),
        h('section', { class: 'w-np-predict', 'aria-labelledby': `${uid}-pred` }, h('h4', { id: `${uid}-pred`, text: '2. Predict' }), h('div', { class: 'w-np-ask' }, h('label', { for: `${uid}-guess`, text: 'How many SQL statements will the page send?' }), guess, runBtn), feedback),
        chart,
        reveal,
        h('p', { class: 'small muted w-np-meta', text: `Recorded ${data.meta?.recordedAt || ''} · Spring Boot ${v.springBoot || '?'} · Hibernate ${v.hibernate || '?'} · PostgreSQL ${v.postgresql || '?'} · ${v.java || 'Java'} · statements captured with datasource-proxy · research/recorders/n-plus-one` }),
      );
      drawCustomers();
      drawCode();
      drawChart();
      return {
        destroy() {
          if (stepper) stepper.destroy();
        },
      };
    },
  });
}
