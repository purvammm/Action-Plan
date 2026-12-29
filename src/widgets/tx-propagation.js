// Transaction propagation simulator (lesson 6.5). The learner picks a scenario, reads the code,
// predicts the rows left and what the caller sees, then replays the real run: the call stack
// with its proxies, every decision of Spring's transaction manager, the SQL Hibernate sent and
// the rows left in PostgreSQL. Recorded by research/recorders/tx-propagation/record.sh.
{
  const ID = 'tx-propagation';

  const SCENARIOS = [
    { group: 'REQUIRED (the default)', items: [['required-joins', 'Both methods succeed'], ['required-inner-fails', 'The inner method throws, the caller catches it']] },
    { group: 'REQUIRES_NEW', items: [['requires-new-inner-fails', 'The audit method throws, the caller catches it'], ['requires-new-outer-fails', 'The audit commits, then PaySetu times out']] },
    { group: 'Self-invocation', items: [['self-invocation', 'A REQUIRES_NEW method called on this']] },
    { group: 'Checked exceptions', items: [['checked-default', 'A checked exception with the default rules'], ['checked-rollback-for', 'The same exception with rollbackFor']] },
    { group: 'NESTED', items: [['nested-jpa', 'NESTED under JpaTransactionManager'], ['nested-jpa-allowed', 'NESTED with nestedTransactionAllowed = true'], ['nested-jdbc', 'NESTED under JdbcTransactionManager']] },
  ];
  const TABLES = {
    'required-joins': ['orders', 'loyalty_points'],
    'required-inner-fails': ['orders', 'loyalty_points'],
    'requires-new-inner-fails': ['orders', 'audit_log'],
    'requires-new-outer-fails': ['orders', 'audit_log'],
    'self-invocation': ['orders', 'audit_log'],
    'checked-default': ['orders'],
    'checked-rollback-for': ['orders'],
    'nested-jpa': ['orders', 'coupon_redemption'],
    'nested-jpa-allowed': ['orders', 'coupon_redemption'],
    'nested-jdbc': ['orders', 'coupon_redemption'],
  };
  const SNIPPET_TITLE = {
    loyalty: 'LoyaltyService', audit: 'AuditService', coupon: 'CouponService', 'tx-config': 'TxConfig (the second run sets nested-allowed=true)',
    'nested-jdbc': 'JdbcCheckoutService', 'nested-jdbc-coupon': 'JdbcCouponService',
  };
  const OUTCOMES = [
    ['normal', 'It returns normally'],
    ['thrown', 'It gets the exception the code threw'],
    ['unexpected', 'It gets UnexpectedRollbackException'],
  ];
  const WHY = {
    'required-joins': 'One physical transaction: `awardPoints` joined it, so the order and the loyalty row were flushed and committed together, on one connection.',
    'required-inner-fails': 'The participant marked the shared transaction rollback-only. The caller caught the exception and returned, the commit found the mark, and Spring threw `UnexpectedRollbackException`. Hibernate never sent the order\'s INSERT.',
    'requires-new-inner-fails': 'The audit write ran in its own transaction, on a second connection, and rolled back alone. The order\'s transaction was suspended meanwhile, then resumed and committed.',
    'requires-new-outer-fails': 'The audit row committed in its own transaction before PaySetu timed out. The order\'s transaction rolled back afterwards, but it cannot undo a commit that has already happened.',
    'self-invocation': 'The call on `this` never reached a proxy, so `REQUIRES_NEW` was ignored and no rollback rule saw its exception. The audit row joined the order\'s transaction and both committed.',
    'checked-default': 'By default a checked exception commits: Spring rolls back only for `RuntimeException` and `Error`. The caller got the exception, and the order is in the table.',
    'checked-rollback-for': '`rollbackFor = PaymentDeclinedException.class` added a rollback rule, so the same exception rolled the order back.',
    'nested-jpa': '`JpaTransactionManager` refuses `NESTED` by default, before the coupon method even starts. The caller caught `NestedTransactionNotSupportedException` and the order committed.',
    'nested-jpa-allowed': 'With `nestedTransactionAllowed = true` the manager tries to create a savepoint, but the JPA dialect cannot, because a persistence context cannot roll back to a savepoint. The coupon method never ran.',
    'nested-jdbc': 'Under `JdbcTransactionManager`, `NESTED` is a real savepoint. The coupon insert was rolled back to the savepoint, and the order, inserted before it, committed with the outer transaction.',
  };

  const short = (s) => String(s || '').replace(/in\.rasoirush\.order\./g, '');
  const code = (s) => `<code>${U.esc(s)}</code>`;

  // Plain-words explanation of one decision logged by the transaction manager.
  function explainTx(text, ctx, sc) {
    const mgr = /jdbcTransactionManager/.test(text) || sc.id === 'nested-jdbc' ? 'JdbcTransactionManager' : 'JpaTransactionManager';
    let m;
    if ((m = /^Creating new transaction with name \[([^\]]+)\]: (.*)$/.exec(text))) {
      return `The proxy's \`TransactionInterceptor\` found no transaction, so \`${mgr}\` starts a new physical transaction for \`${short(m[1])}\`.${/-in\.rasoirush/.test(m[2]) ? ' The attribute carries the rollback rule `-PaymentDeclinedException` from `rollbackFor`.' : ''}`;
    }
    if (/^Opened new EntityManager/.test(text)) return 'It opens a new `EntityManager`, the persistence context of this transaction, with its own JDBC connection.';
    if (/^Exposing JPA transaction as JDBC/.test(text)) return 'The same connection is exposed to JDBC code, so `JdbcClient` inside this transaction uses it too.';
    if (/^Found thread-bound EntityManager/.test(text)) return 'The next proxy finds the caller\'s `EntityManager` bound to the thread: a transaction is already active.';
    if (/^Participating in existing transaction/.test(text)) return '`REQUIRED`: the method joins the existing transaction. Two logical transactions share one physical transaction and one connection.';
    if ((m = /^Suspending current transaction, creating new transaction with name \[([^\]]+)\]/.exec(text))) return `\`REQUIRES_NEW\`: the current transaction is suspended (unbound from the thread, still open, still holding its connection) and an independent one starts for \`${short(m[1])}\`.`;
    if (/^Participating transaction failed/.test(text)) return 'The participant threw, so its interceptor marks the whole shared transaction rollback-only. Catching the exception later does not remove the mark.';
    if (/rollback-only$/.test(text)) return 'Hibernate\'s transaction is now marked rollback-only too.';
    if (/^Initiating transaction commit/.test(text)) return 'The method returned without an exception that needs a rollback, so its proxy asks the manager to commit.';
    if (/^Committing JPA transaction/.test(text)) return 'Hibernate flushes the persistence context (the INSERTs go out now) and commits, unless the transaction is rollback-only: then it rolls back instead.';
    if (/^Initiating transaction rollback/.test(text)) return 'The method threw an exception that matches a rollback rule, so its proxy rolls back.';
    if (/^Rolling back JPA transaction/.test(text)) return 'Hibernate rolls back and discards the persistence context: entities that were never flushed never reach the database.';
    if (/^Closing JPA EntityManager/.test(text)) return 'The `EntityManager` is closed and its connection goes back to the pool.';
    if (/^Resuming suspended transaction/.test(text)) return 'The inner transaction is finished, so the suspended one is bound to the thread again.';
    if (/^Creating nested transaction/.test(text)) return sc.id === 'nested-jdbc' ? '`NESTED`: `JdbcTransactionManager` sets a JDBC savepoint inside the current transaction.' : '`NESTED`: the manager tries to create a savepoint inside the current transaction.';
    if (/^Rolling back transaction to savepoint/.test(text)) return 'Only the work done since the savepoint is undone; the outer transaction carries on.';
    if (/^Acquired Connection/.test(text)) return '`JdbcTransactionManager` takes a connection from the pool for this transaction.';
    if (/^Switching JDBC Connection .* to manual commit/.test(text)) return 'It switches the connection to manual commit (`autoCommit` off): the transaction begins.';
    if (/^Committing JDBC transaction/.test(text)) return 'It commits on the connection: everything since the start, minus the work rolled back to the savepoint.';
    if (/^Releasing JDBC Connection/.test(text)) return 'The connection goes back to the pool.';
    return 'The transaction manager logged this decision.';
  }

  // Replays the transaction manager's log up to event `upTo` into a list of physical transactions.
  function simulate(sc, upTo) {
    const txs = [];
    const bound = [];
    const top = () => bound[bound.length - 1];
    let lastEnter = null;
    for (let i = 0; i <= upTo && i < sc.events.length; i++) {
      const e = sc.events[i];
      const t = top();
      if (e.k === 'tx') {
        let m;
        if ((m = /^Creating new transaction with name \[([^\]]+)\]/.exec(e.text)) || (m = /^Suspending current transaction, creating new transaction with name \[([^\]]+)\]/.exec(e.text))) {
          if (t && /^Suspending/.test(e.text)) t.state = 'suspended';
          const n = { n: txs.length + 1, name: short(m[1]), state: 'active', em: null, conn: null, joined: [], savepoint: null, sql: [], jdbc: /jdbcTransactionManager/.test(e.text) };
          txs.push(n);
          bound.push(n);
        } else if (t) {
          if ((m = /SessionImpl\(#(\d+)/.exec(e.text)) && /^Opened new EntityManager/.test(e.text)) t.em = +m[1];
          if (/^Participating transaction failed/.test(e.text)) t.state = 'rollback-only';
          if (/^Initiating transaction commit/.test(e.text) && t.state !== 'rollback-only') t.state = 'committing';
          if (/^Initiating transaction rollback/.test(e.text) || /^Rolling back JPA transaction/.test(e.text)) t.state = 'rolling back';
          if (/^Creating nested transaction/.test(e.text)) t.savepoint = 'requested';
          if (/^Rolling back transaction to savepoint/.test(e.text)) t.savepoint = 'rolled back to the savepoint';
          if (/^Closing JPA EntityManager|^Releasing JDBC Connection/.test(e.text)) {
            t.state = t.state === 'rolling back' || t.state === 'rollback-only' ? 'rolled back' : 'committed';
            bound.pop();
          }
          if (/^Resuming suspended transaction/.test(e.text) && top()) top().state = 'active';
        }
      } else if (e.k === 'enter') {
        lastEnter = e;
        if (t) {
          t.conn ??= e.conn;
          if (t.name !== short(e.text) && !t.joined.includes(e.text)) t.joined.push(e.text);
        }
      } else if (e.k === 'sql' && t) t.sql.push(e.text);
      else if (e.k === 'do' && t && /JdbcClient/.test(e.text)) t.sql.push(e.text.replace(/ with JdbcClient$/, ' (JdbcClient)'));
      else if (e.k === 'catch' && t && /savepoint|nested/i.test(e.text) && t.savepoint === 'requested') t.savepoint = 'refused';
    }
    return { txs, lastEnter };
  }

  Widgets.register(ID, {
    title: 'Transaction propagation simulator',
    source: 'Recorded from a real run: Spring Boot 4.2.1, Spring Framework 7.1.1, Hibernate ORM 7.4.18 on PostgreSQL 19.0',
    mount(el, ctx) {
      const { h } = ctx;
      const data = ctx.data;
      if (!data || !Array.isArray(data.scenarios) || !data.scenarios.length) {
        el.append(h('p', { class: 'muted', text: 'The recorded transaction runs are missing from this build, so the simulator cannot start.' }));
        return { destroy() {} };
      }
      const uid = U.uid('tx');
      const byId = new Map(data.scenarios.map((s) => [s.id, s]));
      const saved = ctx.load() || {};
      let current = byId.has(saved.scenario) ? saved.scenario : 'required-inner-fails';
      let stepper = null;

      const select = h('select', { id: `${uid}-sc` }, SCENARIOS.map((g) => h('optgroup', { label: g.group }, g.items.filter(([id]) => byId.has(id)).map(([id, label]) => h('option', { value: id, text: label, selected: id === current })))));
      const codeBox = h('div', { class: 'w-tx-code' });
      const predictBox = h('div', { class: 'w-tx-predict-rows' });
      const runBtn = h('button', { type: 'button', class: 'btn btn-primary' }, ctx.icon('play'), 'Run it');
      const feedback = h('div', { class: 'w-tx-feedback', 'aria-live': 'polite' });
      const stackBox = h('div', { class: 'w-tx-panel w-tx-stack' });
      const txBox = h('div', { class: 'w-tx-panel w-tx-txs' });
      const logBox = h('div', { class: 'sim-log w-tx-log', tabindex: '0', role: 'region', 'aria-label': 'Recorded events, up to the current step' });
      const rowsBox = h('div', { class: 'w-tx-panel w-tx-rows', hidden: true });
      const reveal = h('section', { class: 'w-tx-reveal', hidden: true, 'aria-labelledby': `${uid}-rev` }, h('h4', { id: `${uid}-rev`, text: '3. Step through the recorded run' }));

      const sc = () => byId.get(current);
      const expectedOutcome = (s) => (s.outcome === 'returned normally' ? 'normal' : /^UnexpectedRollbackException/.test(s.outcome) ? 'unexpected' : 'thrown');

      function drawCode() {
        const s = sc();
        codeBox.replaceChildren(
          ...s.snippets.map((id) => {
            const title = SNIPPET_TITLE[id] || 'CheckoutService';
            return h('div', { class: 'code', 'data-lang': 'java' }, h('div', { class: 'code-head' }, h('span', { class: 'code-title', text: `${title}.java (excerpt)` }), h('button', { type: 'button', class: 'copy-btn', 'data-copy': '', 'aria-label': `Copy the ${title} excerpt`, text: 'Copy' })), h('pre', { tabindex: '0' }, h('code', { class: 'lang-java', text: data.snippets[id] || '' })));
          }),
          h('p', { class: 'small muted', html: ctx.inline('Each method starts with `Trace.enter(...)`, which records the call stack; those recorder lines are left out here. The caller is a Spring Boot `ApplicationRunner` that holds the injected `CheckoutService`.') }),
        );
        if (typeof Highlight !== 'undefined') Highlight.apply(codeBox);
      }
      function drawPredict() {
        const s = sc();
        const tables = TABLES[s.id] || ['orders'];
        predictBox.replaceChildren(
          ...tables.map((t) =>
            h('fieldset', { class: 'w-tx-fs', 'data-table': t }, h('legend', { html: ctx.inline(`Is a row left in \`${t}\`?`) }), h('div', { class: 'w-tx-choices' }, [['1', 'Yes, one row'], ['0', 'No row']].map(([v, label]) => h('label', { class: 'w-tx-choice' }, h('input', { type: 'radio', name: `${uid}-${t}`, value: v, on: { change: clearReveal } }), h('span', { text: label }))))),
          ),
          h('fieldset', { class: 'w-tx-fs', 'data-table': 'caller' }, h('legend', { text: 'What does the caller see?' }), h('div', { class: 'w-tx-choices w-tx-outcomes' }, OUTCOMES.map(([v, label]) => h('label', { class: 'w-tx-choice' }, h('input', { type: 'radio', name: `${uid}-caller`, value: v, on: { change: clearReveal } }), h('span', { text: label }))))),
        );
      }
      const answer = (name) => predictBox.querySelector(`input[name="${uid}-${name}"]:checked`)?.value ?? null;

      function clearReveal() {
        feedback.replaceChildren();
        feedback.className = 'w-tx-feedback';
        reveal.hidden = true;
        if (stepper) {
          stepper.destroy();
          stepper.remove();
          stepper = null;
        }
      }
      select.addEventListener('change', () => {
        current = select.value;
        ctx.save({ scenario: current });
        clearReveal();
        drawCode();
        drawPredict();
      });

      function drawStack(e) {
        if (!e) {
          stackBox.replaceChildren(h('h5', { text: 'Call stack' }), h('p', { class: 'small muted', text: 'Recorded at each method entry. Step to the first one.' }));
          return;
        }
        const frames = [...e.stack].map((f) => {
          const kind = /\$\$SpringCGLIB\$\$/.test(f) ? 'proxy' : /TransactionInterceptor/.test(f) ? 'interceptor' : 'method';
          return h('li', { class: `w-tx-frame is-${kind}` }, h('code', { text: f.replace(/^o\.s\.transaction\.interceptor\./, '') }), kind !== 'method' ? h('span', { class: 'w-tx-tag', text: kind === 'proxy' ? 'proxy' : 'transaction advice' }) : null);
        });
        frames.push(h('li', { class: 'w-tx-frame is-caller' }, h('code', { text: 'ApplicationRunner (the caller)' })));
        const direct = e.stack.length > 1 && !/TransactionInterceptor/.test(e.stack[1]);
        stackBox.replaceChildren(
          ...[
          h('h5', null, 'Call stack when ', h('code', { text: e.text }), ' started'),
          h('ol', { class: 'w-tx-frames', 'aria-label': 'Stack frames, innermost first' }, frames),
          h('p', { class: 'small' }, h('strong', { text: 'Sees transaction: ' }), h('code', { text: e.tx || 'none' }), e.conn ? ` on connection ${e.conn}` : ''),
          direct ? h('p', { class: 'small w-tx-warn', html: ctx.inline('No proxy and no transaction advice between the caller and this method: a call on `this`.') }) : null,
          ].filter(Boolean),
        );
      }
      const STATE_CLASS = { active: 'active', suspended: 'suspended', 'rollback-only': 'bad', committing: 'active', 'rolling back': 'bad', committed: 'ok', 'rolled back': 'bad' };
      function drawTxs(txs) {
        txBox.replaceChildren(
          h('h5', { text: 'Physical transactions' }),
          txs.length
            ? h(
                'ol',
                { class: 'w-tx-list' },
                txs.map((t) =>
                  h(
                    'li',
                    { class: `w-tx-tx is-${STATE_CLASS[t.state] || 'active'}` },
                    h('div', { class: 'w-tx-tx-head' }, h('strong', { text: `Transaction ${t.n}` }), h('span', { class: 'w-tx-state', text: t.state })),
                    h('code', { class: 'w-tx-name', text: t.name }),
                    h('div', { class: 'small muted', text: [t.jdbc ? 'JdbcTransactionManager' : t.em ? `EntityManager #${t.em}` : null, t.conn ? `connection ${t.conn}` : null].filter(Boolean).join(' · ') }),
                    t.joined.length ? h('div', { class: 'small', text: `joined by ${t.joined.join(', ')}` }) : null,
                    t.savepoint ? h('div', { class: 'small', text: `savepoint: ${t.savepoint}` }) : null,
                    t.sql.length ? h('ul', { class: 'w-tx-sql' }, t.sql.map((q) => h('li', null, h('code', { text: q })))) : null,
                  ),
                ),
              )
            : h('p', { class: 'small muted', text: 'None yet.' }),
        );
      }
      function drawRows(s) {
        rowsBox.replaceChildren(
          h('h5', { text: 'Rows left in PostgreSQL' }),
          h('table', { class: 'w-tx-table' }, h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Table' }), h('th', { scope: 'col', text: 'Rows' }))), h('tbody', null, Object.entries(s.rows).map(([t, rows]) => h('tr', { class: (TABLES[s.id] || []).includes(t) ? '' : 'w-tx-dim' }, h('th', { scope: 'row' }, h('code', { text: t })), h('td', null, rows.length ? rows.map((r) => h('div', null, h('code', { text: r }))) : h('span', { class: 'muted', text: 'none' })))))),
          h('p', { class: 'small' }, h('strong', { text: 'The caller got: ' }), h('code', { text: s.outcome })),
        );
      }

      function buildStepper(s) {
        const lines = s.events.map((e) => h('div', { class: `w-tx-line k-${e.k}` }, h('span', { class: 'w-tx-k', text: { tx: '[tx]  ', sql: '[sql] ', do: '[do]  ', enter: '[in]  ', call: '[call]', throw: '[!]   ', catch: '[ok]  ', result: '[=]   ' }[e.k] || '' }), ` ${e.text}`));
        logBox.replaceChildren(h('div', { class: 'muted w-tx-empty', text: 'The events fill in as you step.' }), ...lines);
        const show = (i) => {
          const { txs, lastEnter } = simulate(s, i);
          drawStack(i >= 0 ? lastEnter : null);
          drawTxs(i >= 0 ? txs : []);
          logBox.querySelector('.w-tx-empty').hidden = i >= 0;
          lines.forEach((ln, k) => {
            ln.hidden = i < 0 || k > i;
            ln.classList.toggle('on', k === i);
          });
          if (i >= 0) {
            const on = lines[Math.min(i, lines.length - 1)];
            const top = on.offsetTop - logBox.offsetTop;
            if (top < logBox.scrollTop || top > logBox.scrollTop + logBox.clientHeight - 24) logBox.scrollTop = Math.max(0, top - logBox.clientHeight / 2);
          }
          rowsBox.hidden = i < s.events.length - 1;
        };
        const steps = s.events.map((e, i) => {
          let title;
          let text;
          if (e.k === 'tx') {
            title = 'Transaction manager';
            text = explainTx(e.text, ctx, s);
          } else if (e.k === 'call') {
            title = 'The caller';
            text = `The caller calls \`${e.text.replace(/^caller -> /, '')}\` on the bean it was given: the CGLIB proxy, not the object itself.`;
          } else if (e.k === 'enter') {
            const direct = e.stack.length > 1 && !/TransactionInterceptor/.test(e.stack[1]);
            title = `${e.text} starts`;
            text = direct ? `A call on \`this\`: no proxy and no transaction advice in between, so this method's \`@Transactional\` settings are ignored and it runs in \`${e.tx}\`.` : `The real method runs inside transaction \`${e.tx || 'none'}\`${e.conn ? ` on connection ${e.conn}` : ''}. The stack shows the proxy and the transaction advice it passed through.`;
          } else if (e.k === 'do') {
            title = 'The code runs';
            text = /JdbcClient/.test(e.text) ? 'JDBC sends this INSERT at once, inside the current transaction.' : 'With JPA, `persist` only queues the entity in the persistence context; the INSERT waits for the flush at commit.';
          } else if (e.k === 'throw') {
            title = 'An exception';
            text = /PaymentDeclined/.test(e.text) ? 'The method throws a checked exception. What happens next depends on the rollback rules of this method\'s transaction attribute.' : 'The method throws an unchecked exception.';
          } else if (e.k === 'catch') {
            title = 'The caller catches it';
            text = /NestedTransactionNotSupported/.test(e.text) ? 'The transaction manager refused the nested transaction before the method ran, and the caller caught the exception.' : 'The calling method catches the exception and carries on.';
          } else if (e.k === 'sql') {
            title = 'SQL sent to PostgreSQL';
            text = 'Hibernate flushes the queued entity: this is the moment the INSERT reaches the database.';
          } else {
            title = 'The result';
            text = WHY[s.id] || '';
          }
          const head = e.k === 'result' ? code(e.text) : e.k === 'enter' || e.k === 'call' ? '' : code(e.text);
          return { title, explainHtml: `${head} ${ctx.inline(text)}`.trim(), run: () => show(i) };
        });
        stepper = ctx.stepper({ label: 'Replay of the recorded transaction run', intervalMs: 1700, onReset: () => show(-1), steps });
        reveal.replaceChildren(reveal.firstChild, h('p', { class: 'small muted', text: 'Every event in the order it happened on the calling thread. Play, Step or the right arrow key moves on; R resets.' }), stepper, h('div', { class: 'w-tx-grid' }, h('div', { class: 'w-tx-col' }, stackBox, txBox), h('div', { class: 'w-tx-col' }, logBox, rowsBox)));
        drawRows(s);
        show(-1);
      }

      function run() {
        const s = sc();
        const tables = TABLES[s.id] || ['orders'];
        const answers = tables.map((t) => answer(t));
        const outcome = answer('caller');
        if (answers.some((a) => a === null) || outcome === null) {
          feedback.className = 'w-tx-feedback warn';
          feedback.replaceChildren(h('p', { text: 'Answer every question first: commit to a prediction before you see the run.' }));
          ctx.announce('Answer every question first.');
          return;
        }
        const items = tables.map((t, k) => {
          const real = s.rows[t].length > 0;
          const ok = (answers[k] === '1') === real;
          return { ok, html: ctx.inline(`\`${t}\`: ${ok ? 'right' : 'not quite'}. ${real ? `One row is left: \`${s.rows[t][0]}\`.` : 'No row is left.'}`) };
        });
        const realOutcome = expectedOutcome(s);
        const okOutcome = outcome === realOutcome;
        items.push({ ok: okOutcome, html: ctx.inline(`Caller: ${okOutcome ? 'right' : 'not quite'}. It got \`${s.outcome}\`.`) });
        const all = items.every((x) => x.ok);
        feedback.className = `w-tx-feedback ${all ? 'ok' : 'bad'}`;
        feedback.replaceChildren(...items.map((x) => h('p', { class: ['w-tx-verdict', x.ok ? 'ok' : 'bad'] }, ctx.icon(x.ok ? 'check' : 'close'), h('span', { html: x.html }))), h('p', { html: ctx.inline(WHY[s.id] || '') }));
        ctx.announce(all ? 'All predictions right.' : `${items.filter((x) => x.ok).length} of ${items.length} predictions right.`);
        if (stepper) {
          stepper.destroy();
          stepper.remove();
        }
        buildStepper(s);
        reveal.hidden = false;
      }
      runBtn.addEventListener('click', run);

      const v = data.meta?.versions || {};
      el.append(
        h('p', { class: 'w-tx-intro', html: ctx.inline('`CheckoutService` places Ananya\'s order `RR-PNQ-2027-000123` with help from other beans. Pick a scenario, read the code, predict what is left in the tables and what the caller sees, then replay the run recorded on PostgreSQL.') }),
        h('section', { class: 'w-tx-setup', 'aria-labelledby': `${uid}-setup` }, h('h4', { id: `${uid}-setup`, text: '1. Pick a scenario' }), h('div', { class: 'field' }, h('label', { for: `${uid}-sc`, text: 'Scenario' }), select), codeBox),
        h('section', { class: 'w-tx-predict', 'aria-labelledby': `${uid}-pred` }, h('h4', { id: `${uid}-pred`, text: '2. Predict' }), predictBox, h('div', { class: 'btn-row' }, runBtn), feedback),
        reveal,
        h('p', { class: 'small muted w-tx-meta', text: `Recorded ${data.meta?.recordedAt || ''} · Spring Boot ${v.springBoot || '?'} · Spring Framework ${v.springFramework || '?'} · Hibernate ${v.hibernate || '?'} · PostgreSQL ${v.postgresql || '?'} · ${v.java || 'Java'} · research/recorders/tx-propagation` }),
      );
      drawCode();
      drawPredict();
      return {
        destroy() {
          if (stepper) stepper.destroy();
        },
      };
    },
  });
}
