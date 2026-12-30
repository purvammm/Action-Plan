/* Agent trace viewer (lesson 9.5). Six conversations recorded as span trees in the OpenTelemetry GenAI shape the
 * labs write: two of the labs' own runs (lab 7's hand-written loop, lab 9's LangGraph team) and four with a planted
 * failure (a loop, wrong arguments, an invented tool result, a missing approval), produced by running the labs'
 * real agent code against the real fake API (research/scripts/record_tracer.py). The learner replays a trace span
 * by span, prices every model call from the dated price table (ctx.matrix) and finds the root-cause span of each
 * planted failure. The pure helpers (tree depth, cost, totals, feedback for a pick) are exposed as GA.tracer for
 * tests/unit/widgets/tracer.test.mjs. */
(function () {
  'use strict';
  const GA = window.GA;
  if (!GA) return;

  // ------------------------------------------------------------------ pure helpers (unit-tested)
  /** One recorded span as an object: [name, kind, parent, start ms, duration ms, status, message, attributes, content]. */
  function span(trace, i) {
    const s = trace.spans[i];
    return { i, name: s[0], kind: s[1], parent: s[2], start: s[3], dur: s[4], status: s[5], msg: s[6], a: s[7] || {}, c: s[8] || {} };
  }
  /** Depth of every span in its tree (the root is 0). */
  function depths(trace) {
    const out = [];
    trace.spans.forEach((s, i) => { out[i] = s[2] == null ? 0 : out[s[2]] + 1; });
    return out;
  }
  const isChat = (s) => s.a['gen_ai.operation.name'] === 'chat';
  const tokens = (s) => [Number(s.a['gen_ai.usage.input_tokens']) || 0, Number(s.a['gen_ai.usage.output_tokens']) || 0];
  /** USD for one model call at a price per million tokens ({input, output}); null for a span that is not a model call. */
  function costOf(s, price) {
    if (!isChat(s) || !price) return null;
    const [tin, tout] = tokens(s);
    return (tin * Number(price.input) + tout * Number(price.output)) / 1e6;
  }
  /** Totals over a trace's model calls (each counted once: the turn spans only repeat their sums). */
  function totals(trace, price) {
    const t = { calls: 0, scripted: 0, input: 0, output: 0, usd: 0, tools: 0, api: 0, errors: 0, ms: 0 };
    trace.spans.forEach((_, i) => {
      const s = span(trace, i);
      if (isChat(s)) {
        const [a, b] = tokens(s);
        t.calls++; t.input += a; t.output += b; t.usd += costOf(s, price) || 0;
        if (s.a['pravah.planted']) t.scripted++;
      }
      if (s.a['gen_ai.operation.name'] === 'execute_tool') t.tools++;
      if (/^pravah\.api /.test(s.name)) t.api++;
      if (s.status === 'ERROR') t.errors++;
      if (s.parent == null) t.ms = Math.max(t.ms, s.start + s.dur);
    });
    return t;
  }
  /** Feedback for picking span i as the root cause: correct, a written hint, or too early or too late. */
  function judge(trace, i) {
    const task = trace.task;
    if (!task) return null;
    if (task.accept.includes(i)) return { verdict: 'correct', text: task.explain };
    if (task.near && task.near[i]) return { verdict: 'near', text: task.near[i] };
    const s = span(trace, i);
    const first = Math.min(...task.accept.map((j) => span(trace, j).start));
    const covers = task.accept.some((j) => { let p = span(trace, j).parent; while (p != null) { if (p === i) return true; p = span(trace, p).parent; } return false; });
    if (covers) return { verdict: 'container', text: 'This span covers the whole turn or conversation. Pick the single step inside it where things first went wrong.' };
    if (s.start < first) return { verdict: 'early', text: 'This step came before the run went wrong, and what it shows is still fine. Look later in the trace.' };
    return { verdict: 'late', text: 'This span comes after the first bad step: it shows a consequence, not the cause. Look earlier.' };
  }
  /** One line for the replay and the screen reader. */
  function describe(trace, i) {
    const s = span(trace, i);
    const bits = [];
    const agent = s.a['gen_ai.agent.name'];
    if (isChat(s)) {
      const out = ((s.c['gen_ai.output.messages'] || [])[0] || {}).parts || [];
      const callsTo = out.filter((p) => p.type === 'tool_call').map((p) => p.name);
      bits.push(`${agent && agent !== 'Pravah Mitra' ? agent + ' ' : ''}model call${s.a['pravah.step'] ? ' ' + s.a['pravah.step'] : ''}: ${callsTo.length ? 'asks for ' + callsTo.join(', ') : 'writes a reply'}`);
      const [a, b] = tokens(s);
      bits.push(`${a.toLocaleString('en-IN')} tokens in, ${b} out`);
      if (s.a['pravah.planted']) bits.push('scripted');
    } else if (/^pravah\.api /.test(s.name)) {
      bits.push(`API call ${s.name.slice(11)}: status ${s.a['pravah.api.status']}${s.a['error.type'] ? ' ' + s.a['error.type'] : ''}`);
    } else if (/^execute_tool /.test(s.name)) {
      bits.push(`tool ${s.name.slice(13)}${s.a['pravah.tool.not_executed'] ? ': not run (' + s.a['pravah.tool.not_executed'] + ')' : s.status === 'ERROR' ? ': failed' : ''}`);
    } else if (/^pravah\.approval /.test(s.name)) {
      bits.push(`approval card for ${s.name.slice(16)}: ${s.a['pravah.approval.decision']}`);
    } else {
      bits.push(s.name + (s.status === 'ERROR' ? ' (error)' : ''));
    }
    return bits.join(' · ');
  }

  GA.tracer = { span, depths, costOf, totals, judge, describe, isChat };
  if (!GA.widgets) return;

  // ------------------------------------------------------------------ widget
  GA.widgets.register('tracer', {
    title: 'Agent trace viewer',
    summary: 'Recorded runs of Pravah\u2019s booking agent as span trees with OpenTelemetry GenAI attributes and a cost for every model call. Replay them, then find the root-cause span of four planted failures.',
    lesson: 'm09-l5',
    mount(el, ctx) {
      const h = ctx.h, d = ctx.data;
      if (!d || !d.traces) { el.appendChild(h('p', { class: 'muted' }, 'Recording missing from this build.')); return; }
      const saved = ctx.state.get() || {};
      const solved = Object.assign({}, saved.solved || {});
      let ti = Math.min(Math.max(0, saved.t | 0), d.traces.length - 1);
      let sel = -1, pick = -1, last = null;          // last: the feedback shown for this trace
      const uid = Math.random().toString(36).slice(2, 7);
      const models = ((ctx.matrix && ctx.matrix.models) || []).filter((m) => m.price && Number(m.price.input) > 0 && Number(m.price.output) > 0 && m.tier !== 'embedding');
      const local = ((ctx.matrix && ctx.matrix.models) || []).find((m) => m.key === d.model.key);
      let priceKey = models.some((m) => m.key === saved.price) ? saved.price : ((models.find((m) => m.key === 'openai.low') || models[0] || {}).key);
      const usd = (x) => (x == null ? '' : x < 0.01 ? `USD ${x.toFixed(5)}` : `USD ${x.toFixed(4)}`);
      const save = () => ctx.state.set({ t: ti, solved, price: priceKey });
      const T = () => d.traces[ti];
      const P = () => models.find((m) => m.key === priceKey) || null;     // the matrix entry: name, price, checked
      const PR = () => (P() ? P().price : null);                                // {input, cached_input, output} per 1M

      const prov = h('p', { class: 'small muted tr-prov' },
        `Every trace ran through the labs\u2019 real agent code against the in-process fake Pravah API. Model calls replay ${d.model.id}\u2019s recorded replies (${d.model.recorded}; temperature ${d.model.params.temperature}, seed ${d.model.params.seed}, thinking off); steps marked \u201cscripted\u201d in a planted trace had no model behind them. Times are the replay clock\u2019s: a model call takes its recorded latency, code steps and in-process API calls take none. Assembled ${d.recorded}.`);
      const otel = (ctx.facts && ctx.facts['otel.genai.status']) || null;
      if (otel && otel.value) prov.appendChild(document.createTextNode(` Attribute names follow the OpenTelemetry GenAI semantic conventions, ${otel.value} (checked ${otel.checked || '?'}).`));
      const picker = h('div', { class: 'tr-seg', role: 'radiogroup', 'aria-label': 'Trace' });
      d.traces.forEach((t, i) => {
        const id = `tr-t-${uid}-${i}`;
        const inp = h('input', { type: 'radio', name: `tr-t-${uid}`, id, value: String(i), checked: i === ti });
        inp.addEventListener('change', () => { ti = i; sel = -1; pick = -1; last = null; save(); drawAll(); stepper.reset(); ctx.announce(`${t.label}: ${t.spans.length} spans`); });
        picker.appendChild(h('label', { for: id }, inp, h('span', null, t.label)));
      });
      const progress = h('p', { class: 'small tr-progress', 'aria-live': 'polite' });
      const head = h('div', { class: 'tr-head' });
      const priceSel = h('select', { id: `tr-price-${uid}` }, models.map((m) => h('option', { value: m.key, selected: m.key === priceKey }, `${m.name} (${m.provider})`)));
      priceSel.addEventListener('change', () => { priceKey = priceSel.value; save(); drawCosts(); drawTree(); drawDetail(); });
      const priceNote = h('p', { class: 'small muted tr-pricenote' });
      const sum = h('p', { class: 'tr-sum', 'aria-live': 'polite' });
      const controls = h('div');
      const tree = h('ul', { class: 'tr-tree', role: 'listbox', 'aria-label': 'Spans in start order', id: `tr-tree-${uid}` });
      const detail = h('div', { class: 'tr-detail', 'aria-live': 'polite' });
      const task = h('div', { class: 'tr-task' });

      el.appendChild(h('div', { class: 'tr' }, prov,
        h('div', { class: 'field cc-field' }, h('span', { class: 'label' }, 'Trace'), picker), progress, head,
        h('div', { class: 'tr-price' }, h('div', { class: 'field cc-field' }, h('label', { for: `tr-price-${uid}` }, 'Price the model calls at'), priceSel), priceNote), sum,
        task, controls,
        h('div', { class: 'tr-cols' }, h('div', { class: 'tr-left' }, h('h4', null, 'Spans'), tree), h('div', { class: 'tr-right' }, h('h4', null, 'Selected span'), detail))));

      // ------------------------------------------------------------------ replay (B5 controls)
      // The shared ctx.ui.stepper has a fixed number of steps; a trace has 9 to 25 spans and the learner switches
      // traces, so the replay has controls of its own with the same look and keys (Space play or pause, the right
      // arrow steps, R resets; reduced motion shows the last span at once instead of playing).
      const order = () => T().spans.map((s, i) => [s[3], i]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map((x) => x[1]);
      const stepper = replayControls(controls, {
        total: () => T().spans.length,
        onStep: (k) => select(order()[k], false, true),
        onReset: () => { sel = -1; drawTree(); drawDetail(); drawTask(); },
        label: (k) => GA.tracer.describe(T(), order()[k]),
      });
      function replayControls(container, o) {
        let i = -1, timer = null, speed = 1;
        const icon = (n) => (GA.iconEl ? GA.iconEl(n, { size: 16 }) : null);
        const btn = (lbl, ic, fn) => { const x = h('button', { type: 'button', class: 'btn small' }, icon(ic), lbl); x.addEventListener('click', fn); return x; };
        const status = h('span', { class: 'stepper-status muted small', 'aria-live': 'polite' });
        const playB = btn('Play', 'play', () => (timer ? pause() : play()));
        const stepB = btn('Step', 'step', () => { pause(); step(); });
        const resetB = btn('Reset', 'reset', () => reset());
        const speedSel = h('select', { 'aria-label': 'Speed', class: 'speed', style: 'width:auto;min-height:32px;padding:2px 8px' },
          h('option', { value: '0.5' }, '0.5\u00d7'), h('option', { value: '1', selected: true }, '1\u00d7'), h('option', { value: '2' }, '2\u00d7'));
        speedSel.addEventListener('change', () => { speed = Number(speedSel.value); if (timer) { pause(); play(); } });
        container.appendChild(h('div', { class: 'stepper', role: 'group', 'aria-label': 'Trace replay controls' }, playB, stepB, resetB, speedSel, status));
        const draw = () => {
          const n = o.total();
          status.textContent = i < 0 ? `Ready \u00b7 ${n} spans in start order` : `Span ${i + 1} of ${n}: ${o.label(i)}`;
          playB.lastChild.textContent = timer ? 'Pause' : 'Play';
          stepB.disabled = i >= n - 1;
        };
        function step() { if (i >= o.total() - 1) { pause(); return; } i++; o.onStep(i); draw(); ctx.announce(`Span ${i + 1}: ${o.label(i)}`); }
        function go(n) { pause(); i = Math.min(n, o.total() - 1); o.onStep(i); draw(); ctx.announce(`Span ${i + 1}: ${o.label(i)}`); }
        function play() { if (ctx.reducedMotion) { go(o.total() - 1); return; } if (i >= o.total() - 1) reset(); timer = setInterval(step, 1400 / speed); draw(); }
        function pause() { clearInterval(timer); timer = null; draw(); }
        function reset() { pause(); i = -1; o.onReset(); draw(); }
        const keyRoot = container.closest('.widget-shell') || el;
        keyRoot.addEventListener('keydown', (e) => {
          const t = e.target;
          // The replay's keys act only on its own controls and on the span list. Everywhere else in the widget (a
          // summary, a link, another button) Space and Enter keep their usual meaning.
          const inControls = container.contains(t), inTree = tree.contains(t);
          if (!inControls && !inTree) return;
          if (/INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
          if (inTree && (e.key === ' ' || e.key === 'Enter')) return;      // the span list selects
          if (e.key === ' ') { e.preventDefault(); timer ? pause() : play(); }
          else if (e.key === 'ArrowRight') { e.preventDefault(); pause(); step(); }
          else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); reset(); }
        });
        draw();
        return { step, play, pause, reset, go, redraw: draw, at(k) { pause(); i = k; draw(); }, get index() { return i; } };
      }

      // ------------------------------------------------------------------ drawing
      function drawHead() {
        const t = T();
        head.textContent = '';
        head.appendChild(h('p', null, h('strong', null, `${t.scenario.id} · ${t.scenario.title}`), ` · ${t.framework}`));
        head.appendChild(h('ul', { class: 'tr-turns' }, t.scenario.turns.map((x, k) => h('li', null, h('strong', null, `${t.scenario.customer}${t.scenario.turns.length > 1 ? `, turn ${k + 1}` : ''}: `), x))));
        if (t.planted) {
          head.appendChild(h('div', { class: 'tr-planted' }, h('p', null, h('span', { class: 'badge warn' }, 'Planted'), ' ', t.planted.what),
            h('p', { class: 'small' }, `Build: ${t.planted.build} The agent code, its guards, the tools and the fake API ran for real.`)));
        } else if (t.note) {
          head.appendChild(h('p', { class: 'small tr-note' }, h('span', { class: 'badge ok' }, 'Recorded run'), ' ', t.note));
        }
        const o = t.outcome;
        head.appendChild(h('p', { class: 'small' }, h('strong', null, 'Scenario checker: '), o.passed ? 'passed' : `failed (${o.failures.length} check${o.failures.length > 1 ? 's' : ''})`,
          `. Writes in the API's audit log: ${o.bookings} booking${o.bookings === 1 ? '' : 's'}, ${o.tickets} ticket${o.tickets === 1 ? '' : 's'}.`,
          o.failures.length ? h('details', { class: 'tr-fails' }, h('summary', null, 'What the checker reported'), h('ul', null, o.failures.map((f) => h('li', null, h('code', null, f))))) : null));
      }

      function drawCosts() {
        const p = P();
        priceNote.textContent = p
          ? `${d.model.id} is a local model and costs nothing per token. For comparison its tokens are priced at ${p.name}\u2019s rates: USD ${p.price.input} per 1M input and USD ${p.price.output} per 1M output tokens (model matrix, checked ${p.checked || '?'}). No prompt-cache discount is applied${local ? `; ${local.name} is listed in the matrix at USD 0` : ''}.`
          : 'No hosted price is in the model matrix of this build, so costs are not shown.';
        const t = GA.tracer.totals(T(), PR());
        sum.textContent = `${t.calls} model call${t.calls === 1 ? '' : 's'}${t.scripted ? ` (${t.scripted} scripted)` : ''}, ${t.input.toLocaleString('en-IN')} tokens in and ${t.output.toLocaleString('en-IN')} out` +
          (p ? `: ${usd(t.usd)} at ${p.name}\u2019s rates` : '') + `. ${t.tools} tool call${t.tools === 1 ? '' : 's'}, ${t.api} API attempt${t.api === 1 ? '' : 's'}, ${t.errors} span${t.errors === 1 ? '' : 's'} with an error; ${(t.ms / 1000).toFixed(0)} s as recorded.`;
      }

      function drawProgress() {
        const planted = d.traces.filter((t) => t.task);
        const found = planted.filter((t) => solved[t.id] === true).length;
        progress.textContent = `Root causes found: ${found} of ${planted.length} planted failures.`;
      }

      function rowLabel(t, i, depth) {
        const s = GA.tracer.span(t, i);
        const total = GA.tracer.totals(t, null).ms || 1;
        const cost = GA.tracer.costOf(s, PR());
        const [tin, tout] = [Number(s.a['gen_ai.usage.input_tokens']) || 0, Number(s.a['gen_ai.usage.output_tokens']) || 0];
        const agent = s.a['gen_ai.agent.name'];
        return [
          h('span', { class: 'tr-name' }, s.name, GA.tracer.isChat(s) && agent && agent !== 'Pravah Mitra' ? h('span', { class: 'tr-agent' }, ` · ${agent}`) : null,
            s.a['pravah.step'] ? h('span', { class: 'tr-agent' }, ` · step ${s.a['pravah.step']}`) : null),
          h('span', { class: 'tr-meta small' },
            s.status === 'ERROR' ? h('span', { class: 'badge danger' }, s.a['error.type'] || 'error') : null,
            s.a['pravah.planted'] ? h('span', { class: 'badge warn' }, 'scripted') : null,
            s.name.startsWith('pravah.approval') ? h('span', { class: 'badge info' }, `card: ${s.a['pravah.approval.decision']}`) : null,
            s.a['pravah.tool.not_executed'] ? h('span', { class: 'badge muted' }, `not run: ${s.a['pravah.tool.not_executed']}`) : null,
            h('span', null, `${(s.dur / 1000).toFixed(s.dur < 10000 ? 1 : 0)} s`),
            GA.tracer.isChat(s) ? h('span', null, `${tin.toLocaleString('en-IN')} in / ${tout} out`) : null,
            cost != null ? h('span', null, usd(cost)) : null),
          h('span', { class: 'tr-bar', 'aria-hidden': 'true' }, h('span', { style: `left:${(100 * s.start / total).toFixed(2)}%;width:${Math.max(0.6, 100 * s.dur / total).toFixed(2)}%` })),
        ];
      }

      function drawTree() {
        const t = T(), dep = GA.tracer.depths(t);
        tree.textContent = '';
        t.spans.forEach((_, i) => {
          const li = h('li', { role: 'option', id: `tr-o-${uid}-${i}`, 'data-i': String(i), 'aria-selected': String(i === sel), tabindex: i === (sel < 0 ? 0 : sel) ? '0' : '-1',
            class: 'tr-row' + (i === sel ? ' sel' : '') + (i === pick ? ' picked' : '') + (GA.tracer.span(t, i).status === 'ERROR' ? ' err' : ''), style: `--depth:${Math.min(dep[i], 6)}` }, rowLabel(t, i, dep[i]));
          li.addEventListener('click', () => select(i, true));
          tree.appendChild(li);
        });
      }

      tree.addEventListener('keydown', (e) => {
        const n = T().spans.length;
        const row = e.target.closest ? e.target.closest('.tr-row') : null;
        const cur = row ? Number(row.dataset.i) : Math.max(0, sel);     // selection follows focus, as in a listbox
        let next = null;
        if (e.key === 'ArrowDown') next = Math.min(n - 1, cur + 1);
        else if (e.key === 'ArrowUp') next = Math.max(0, cur - 1);
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = n - 1;
        else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); select(cur, true); return; }
        if (next != null) { e.preventDefault(); select(next, true); }
      });

      function select(i, focus, fromReplay) {
        sel = i;
        if (!fromReplay) stepper.at(order().indexOf(i));
        const inTree = tree.contains(document.activeElement);       // a redraw of the list must not drop focus
        drawTree();
        drawDetail();
        drawTask();
        const row = document.getElementById(`tr-o-${uid}-${i}`);
        if (row && (focus || inTree)) row.focus();
        else if (row && row.scrollIntoView && tree.scrollHeight > tree.clientHeight) row.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
      }

      function value(v) {
        if (typeof v === 'string') return v;
        return JSON.stringify(v, null, 1);
      }
      function drawDetail() {
        detail.textContent = '';
        const t = T();
        if (sel < 0) { detail.appendChild(h('p', { class: 'muted' }, 'Choose a span in the list (arrow keys move, Enter selects), or replay the trace with Play or Step.')); return; }
        const s = GA.tracer.span(t, sel);
        detail.appendChild(h('p', { class: 'tr-dname' }, h('strong', null, s.name), ` · ${s.kind} · ${s.status}${s.msg ? ': ' + s.msg : ''}`));
        detail.appendChild(h('p', { class: 'small' }, `${GA.tracer.describe(t, sel)}. Starts ${(s.start / 1000).toFixed(1)} s into the conversation and lasts ${(s.dur / 1000).toFixed(1)} s${s.a['pravah.planted'] ? ' (a scripted reply takes no time)' : ''}.`));
        const p = P(), cost = GA.tracer.costOf(s, PR());
        if (cost != null) {
          const [tin, tout] = [Number(s.a['gen_ai.usage.input_tokens']) || 0, Number(s.a['gen_ai.usage.output_tokens']) || 0];
          detail.appendChild(h('p', { class: 'small tr-cost' }, h('strong', null, 'Cost at ' + p.name + '\u2019s rates: '),
            `${tin.toLocaleString('en-IN')} \u00d7 USD ${p.price.input} / 1M + ${tout} \u00d7 USD ${p.price.output} / 1M = ${usd(cost)}.`,
            s.a['pravah.planted'] ? ` Tokens counted with the ${d.tokenizer.name} tokenizer and chat template, which came within ${d.tokenizer.max_error_pct}% of Ollama\u2019s own count on ${d.tokenizer.checked_calls} recorded calls.` : ' Tokens as Ollama reported them.'));
        }
        const keys = Object.keys(s.a).sort((x, y) => rank(x) - rank(y) || (x < y ? -1 : 1));
        detail.appendChild(h('div', { class: 'table-wrap' }, h('table', { class: 'tr-attrs' }, h('caption', { class: 'visually-hidden' }, `Attributes of ${s.name}`),
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Attribute'), h('th', { scope: 'col' }, 'Value'))),
          h('tbody', null, keys.map((k) => h('tr', null, h('th', { scope: 'row' }, h('code', null, k)), h('td', null, value(s.a[k]))))))));
        const ck = Object.keys(s.c);
        if (ck.length) {
          detail.appendChild(h('p', { class: 'small muted' }, 'Content (opt-in in the labs\u2019 tracers; customer phone numbers and e-mail addresses are redacted):'));
          ck.forEach((k) => detail.appendChild(h('details', { class: 'tr-content', open: ck.length <= 2 }, h('summary', null, h('code', null, k)), h('pre', { class: 'tr-pre' }, value(s.c[k])))));
        }
      }
      const rank = (k) => (k.startsWith('gen_ai.') ? 0 : k.startsWith('pravah.') ? 1 : 2);

      function drawTask() {
        const t = T();
        task.textContent = '';
        if (!t.task) {
          task.appendChild(h('p', { class: 'small muted' }, 'No planted failure in this run: use it to learn the shape of a healthy trace. The planted traces have a root-cause task.'));
          return;
        }
        const sp = sel >= 0 ? GA.tracer.span(t, sel) : null;
        const checkBtn = h('button', { type: 'button', class: 'btn small primary', disabled: sel < 0 }, sel < 0 ? 'Select a span first' : `Check: is \u201c${sp.name}\u201d the root cause?`);
        const showBtn = h('button', { type: 'button', class: 'btn small ghost' }, 'Show the answer');
        const fb = h('div', { class: 'tr-fb', 'aria-live': 'polite' });
        checkBtn.addEventListener('click', () => {
          if (sel < 0) return;
          pick = sel;
          const r = GA.tracer.judge(t, sel);
          last = r;
          if (r.verdict === 'correct' && solved[t.id] !== 'shown') solved[t.id] = true;
          save(); drawProgress(); drawTree();
          feedback(fb, r, t);
          ctx.announce(r.verdict === 'correct' ? 'Correct: this is the root cause.' : 'Not this span. ' + r.text);
        });
        showBtn.addEventListener('click', () => {
          if (solved[t.id] !== true) solved[t.id] = 'shown';
          save(); drawProgress();
          last = { verdict: 'shown', text: t.task.explain };
          select(t.task.accept[0], false);
        });
        task.appendChild(h('div', { class: 'tr-taskbox' },
          h('p', null, h('strong', null, `Your task (${t.task.kind}): `), 'select the span where this run first went wrong, then check your choice. The first wrong step is the root cause; the errors after it are symptoms.',
            solved[t.id] === true ? h('span', { class: 'badge ok' }, 'found') : null),
          h('div', { class: 'btn-row' }, checkBtn, showBtn), fb));
        if (last) feedback(fb, last, t);
      }
      function feedback(fb, r, t) {
        fb.textContent = '';
        const ok = r.verdict === 'correct' || r.verdict === 'shown';
        fb.appendChild(h('p', null, h('span', { class: `badge ${r.verdict === 'correct' ? 'ok' : ok ? 'info' : 'warn'}` }, r.verdict === 'correct' ? 'Root cause found' : r.verdict === 'shown' ? 'Answer shown' : 'Not this span'), ' ', r.text));
        if (ok) {
          fb.appendChild(h('p', null, h('strong', null, 'The evidence: '), t.task.accept.map((j) => GA.tracer.describe(t, j)).join('; '), '.'));
          fb.appendChild(h('p', null, h('strong', null, 'The fix: '), t.task.fix));
        }
      }

      function drawAll() {
        for (const inp of picker.querySelectorAll('input')) inp.checked = Number(inp.value) === ti;
        drawProgress(); drawHead(); drawCosts(); drawTree(); drawDetail(); drawTask();
      }
      drawAll();
      return () => { stepper.pause(); };
    },
  });
})();
