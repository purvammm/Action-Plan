// Auto-configuration explorer (lesson 3.2). The learner sets the classpath, three properties and
// two user beans of checkout-app (the PaySetu starter app of the lesson's worked example),
// predicts which auto-configurations apply, and compares the prediction with the condition
// evaluation report that Spring Boot 4.2.1 produced for exactly that combination. Every
// combination was started for real by research/recorders/autoconfig-explorer/record.sh.
{
  const ID = 'autoconfig-explorer';

  // Text for each recorded toggle (the recording says what each value did to the command line).
  const TOGGLE_TEXT = {
    micrometer: { legend: 'Micrometer on the classpath', values: ['Not on the classpath', '`micrometer-core` only: the library, no Boot module', '`spring-boot-starter-micrometer-metrics`: Boot\'s metrics module, which creates a `MeterRegistry`'] },
    jackson: { title: 'Jackson on the classpath', label: '`spring-boot-starter-jackson`: Jackson 3 and Boot\'s `JacksonAutoConfiguration`' },
    baseUrl: { label: '`rasoi.paysetu.base-url=https://sandbox.paysetu.example/v1`' },
    disabled: { label: '`rasoi.paysetu.enabled=false`' },
    excluded: { label: '`spring.autoconfigure.exclude=in.rasoirush.paysetu.autoconfigure.PaySetuAutoConfiguration`' },
    fakeClient: { label: '`@Bean PaySetuClient fakePaySetuClient()`, in a `@Profile("dev")` configuration' },
    ownMapper: { label: '`@Bean JsonMapper catalogueJsonMapper()`, in a `@Profile("own-mapper")` configuration', needs: 'Needs Jackson on the classpath.' },
  };
  const GROUPS = [
    { legend: 'Classpath', ids: ['micrometer', 'jackson'] },
    { legend: 'Properties (command-line arguments)', ids: ['baseUrl', 'disabled', 'excluded'] },
    { legend: 'Your beans', ids: ['fakeClient', 'ownMapper'] },
  ];
  // The lesson's checkout-app: no Micrometer, no Jackson, base-url set, nothing else.
  const DEFAULTS = { micrometer: 0, jackson: 0, baseUrl: 1, disabled: 0, excluded: 0, fakeClient: 0, ownMapper: 0 };

  // Report entries the learner predicts (indexes into data.sources); index 0 is context only.
  const ROWS = [
    { src: 1, what: 'Boot\'s own `JsonMapper` bean', conditions: 1 },
    { src: 2, what: 'the starter\'s auto-configuration class', conditions: 1 },
    { src: 3, what: 'the `HttpPaySetuClient` bean', conditions: 2 },
    { src: 4, what: 'the nested configuration for metrics', conditions: 1 },
    { src: 5, what: 'the `PaySetuMetrics` bean', conditions: 1 },
  ];
  const EFFECTS = ['`PaySetuClient` the app received', '`paySetuMetrics` bean', '`JsonMapper` beans', '`MeterRegistry` beans'];

  const code = (s) => `<code>${U.esc(s)}</code>`;

  Widgets.register(ID, {
    title: 'Auto-configuration explorer',
    source: 'Recorded from a real run: condition evaluation reports of Spring Boot 4.2.1, one start per combination',
    mount(el, ctx) {
      const { h } = ctx;
      const data = ctx.data;
      if (!data || !data.runs || !Array.isArray(data.toggles) || !Array.isArray(data.sources)) {
        el.append(h('p', { class: 'muted', text: 'The recorded condition reports are missing from this build, so the explorer cannot start.' }));
        return { destroy() {} };
      }
      const uid = U.uid('ac');
      const toggles = data.toggles;
      const str = (i) => data.strings[i];
      const saved = ctx.load() || {};
      const state = { ...DEFAULTS, ...(saved.combo || {}) };
      let stepper = null;
      let revealed = false;

      const keyOf = () => toggles.map((t) => state[t.id] || 0).join('');
      const valid = (t) => !t.requires || Object.entries(t.requires).every(([id, want]) => state[id] === want);
      const run = () => data.runs[keyOf()];

      // ---- the toggles
      const inputs = {};
      const groupEls = GROUPS.map((g) =>
        h(
          'fieldset',
          { class: 'w-ac-group' },
          h('legend', { text: g.legend }),
          g.ids.map((id) => {
            const t = toggles.find((x) => x.id === id);
            if (!t) return null;
            const text = TOGGLE_TEXT[id] || { label: id };
            if (t.values.length > 2) {
              return h(
                'div',
                { class: 'w-ac-radios', role: 'radiogroup', 'aria-label': text.legend || id },
                h('p', { class: 'w-ac-sub', text: text.legend || id }),
                t.values.map((_, v) => {
                  const input = h('input', { type: 'radio', name: `${uid}-${id}`, value: String(v), checked: state[id] === v });
                  input.addEventListener('change', () => change(id, v));
                  (inputs[id] ||= []).push(input);
                  return h('label', { class: 'check w-ac-check' }, input, h('span', { html: ctx.inline(text.values?.[v] || String(v)) }));
                }),
              );
            }
            const input = h('input', { type: 'checkbox', checked: state[id] === 1 });
            input.addEventListener('change', () => change(id, input.checked ? 1 : 0));
            inputs[id] = [input];
            const hint = text.needs ? h('span', { class: 'w-ac-needs small muted', text: text.needs }) : null;
            const label = h('label', { class: 'check w-ac-check' }, input, h('span', null, h('span', { html: ctx.inline(text.label) }), hint));
            return text.title ? h('div', null, h('p', { class: 'w-ac-sub', text: text.title }), label) : label;
          }),
        ),
      );
      const cmd = h('pre', { class: 'sim-log w-ac-cmd', tabindex: '0', role: 'region', 'aria-label': 'The command this combination ran' });

      function syncInputs() {
        for (const t of toggles) {
          const list = inputs[t.id] || [];
          const ok = valid(t);
          if (!ok && state[t.id]) state[t.id] = 0;
          list.forEach((input, v) => {
            input.disabled = !ok;
            if (input.type === 'radio') input.checked = state[t.id] === v;
            else input.checked = state[t.id] === 1;
          });
          const needs = list[0]?.closest('label')?.querySelector('.w-ac-needs');
          if (needs) needs.hidden = ok;
        }
        const values = toggles.map((t) => t.values[state[t.id] || 0]);
        const drop = values.flatMap((v) => v.dropJars || []);
        const args = values.flatMap((v) => v.args || []);
        const profiles = values.map((v) => v.profile).filter(Boolean);
        if (profiles.length) args.push(`--spring.profiles.active=${profiles.join(',')}`);
        cmd.textContent = ['$ java -cp "checkout-app/target/classes:<runtime jars>" \\', '    in.rasoirush.checkout.CheckoutApplication' + (args.length ? ' \\' : ''), ...args.map((a, i) => `    ${a}${i < args.length - 1 ? ' \\' : ''}`), drop.length ? `# jars left out of the classpath for this start: ${drop.join(', ')}` : '# every jar of the build is on the classpath'].join('\n');
      }
      function change(id, v) {
        state[id] = v;
        syncInputs();
        ctx.save({ combo: { ...state } });
        clearReveal();
      }

      // ---- the predictions
      const rowEls = ROWS.map((r, k) => {
        const name = data.sources[r.src];
        const radios = ['1', '0'].map((v) =>
          h('label', { class: 'w-ac-choice' }, h('input', { type: 'radio', name: `${uid}-p${k}`, value: v, on: { change: () => { clearReveal(); } } }), h('span', { text: v === '1' ? 'Applies' : 'Does not apply' })),
        );
        const result = h('div', { class: 'w-ac-result', hidden: true });
        const row = h('fieldset', { class: 'w-ac-row' }, h('legend', { class: 'w-ac-row-name' }, h('code', { text: name }), h('span', { class: 'small muted', html: ` ${ctx.inline(r.what)}` })), h('div', { class: 'w-ac-choices' }, radios), result);
        return { row, result, radios };
      });
      const predicted = (k) => {
        const c = rowEls[k].radios.map((l) => l.querySelector('input')).find((i) => i.checked);
        return c ? c.value === '1' : null;
      };
      const checkBtn = h('button', { type: 'button', class: 'btn btn-primary', text: 'Check against the real report' });
      const message = h('div', { class: 'w-ac-message', 'aria-live': 'polite' });
      const summary = h('div', { class: 'w-ac-summary', hidden: true });
      const replay = h('section', { class: 'w-ac-replay', hidden: true, 'aria-labelledby': `${uid}-replay` }, h('h4', { id: `${uid}-replay`, text: '3. Step through Boot\'s decisions for this start' }));

      // What the report says about one entry: state and the quoted condition lines.
      function outcome(src) {
        const r = run();
        const e = r.e[src];
        const name = data.sources[src];
        if (e) return { state: e[0] ? 'match' : 'nomatch', failed: e[1].map(str), matched: e[2].map(str) };
        const excluded = r.x.map(str);
        if (name.startsWith('PaySetuAutoConfiguration') && excluded.includes('PaySetuAutoConfiguration')) return { state: 'excluded', failed: [], matched: [] };
        return { state: 'absent', failed: [], matched: [] };
      }
      function absentReason(src) {
        const name = data.sources[src];
        if (name.startsWith('Jackson')) return 'Not in the report: `spring-boot-jackson` is not on the classpath, so `JacksonAutoConfiguration` was never a candidate and Boot wrote nothing about it. A missing entry means a missing module.';
        if (src === 3 || src === 4) return 'Not in the report: its enclosing class `PaySetuAutoConfiguration` did not match, so Boot never looked inside it.';
        if (src === 5) return 'Not in the report: `MetricsConfiguration` did not match (or was never evaluated), so Boot never evaluated its bean method.';
        return 'Not in the report.';
      }
      const STATE_TEXT = { match: 'Matched: a positive match in the report', nomatch: 'Did not match: a negative match in the report', excluded: 'Excluded: listed under Exclusions, never evaluated', absent: 'Not in the report at all' };
      function quoteHtml(src, o, conditions) {
        const parts = [];
        if (o.state === 'match') parts.push(`<p class="w-ac-q-head">Matched:</p><ul class="w-ac-quote">${o.matched.map((m) => `<li>${code(m)}</li>`).join('')}</ul>`);
        if (o.state === 'nomatch') {
          parts.push(`<p class="w-ac-q-head">Did not match (the deciding condition):</p><ul class="w-ac-quote">${o.failed.map((m) => `<li>${code(m)}</li>`).join('')}</ul>`);
          if (o.matched.length) parts.push(`<p class="w-ac-q-head">Matched before it:</p><ul class="w-ac-quote">${o.matched.map((m) => `<li>${code(m)}</li>`).join('')}</ul>`);
          if (o.failed.length + o.matched.length < conditions) parts.push(`<p class="small">${ctx.inline('Boot evaluates the conditions in order and stops at the first one that fails, so the later condition is not in the report.')}</p>`);
        }
        if (o.state === 'excluded') parts.push(`<p>${ctx.inline('Listed under **Exclusions**: `PaySetuAutoConfiguration`. Exclusions are removed before any condition is evaluated, so nothing inside the class appears either.')}</p>`);
        if (o.state === 'absent') parts.push(`<p>${ctx.inline(absentReason(src))}</p>`);
        return parts.join('');
      }

      function clearReveal() {
        if (!revealed) return;
        revealed = false;
        rowEls.forEach((r) => {
          r.result.hidden = true;
          r.row.classList.remove('is-right', 'is-wrong', 'is-current');
        });
        summary.hidden = true;
        replay.hidden = true;
        message.replaceChildren();
        if (stepper) {
          stepper.destroy();
          stepper.remove();
          stepper = null;
        }
      }

      function check() {
        const answers = ROWS.map((_, k) => predicted(k));
        if (answers.some((a) => a === null)) {
          message.replaceChildren(h('p', { class: 'w-ac-warn', text: 'Choose Applies or Does not apply for every entry first: the point is to commit before you see the report.' }));
          ctx.announce('Choose an answer for every entry first.');
          return;
        }
        const r = run();
        if (!r) {
          message.replaceChildren(h('p', { class: 'w-ac-warn', text: 'This combination is not in the recording.' }));
          return;
        }
        revealed = true;
        let right = 0;
        ROWS.forEach((row, k) => {
          const o = outcome(row.src);
          const applies = o.state === 'match';
          const ok = answers[k] === applies;
          if (ok) right++;
          const re = rowEls[k];
          re.row.classList.toggle('is-right', ok);
          re.row.classList.toggle('is-wrong', !ok);
          re.result.replaceChildren(
            h('p', { class: ['w-ac-verdict', ok ? 'ok' : 'bad'] }, ctx.icon(ok ? 'check' : 'close'), h('strong', { text: ok ? 'Right. ' : 'Not quite. ' }), h('span', { text: `${STATE_TEXT[o.state]}${ok ? '' : `, so it ${applies ? 'applies' : 'does not apply'}`}.` })),
            h('div', { html: quoteHtml(row.src, o, row.conditions) }),
          );
          re.result.hidden = false;
        });
        const [pos, neg, exc, unc] = r.c;
        summary.replaceChildren(
          h('h4', { text: 'What checkout-app got from this start' }),
          h('ul', { class: 'w-ac-effects' }, r.f.map((ref, i) => h('li', null, h('span', { html: ctx.inline(EFFECTS[i]) }), ': ', h('code', { text: str(ref) })))),
          h('p', { class: 'small muted', text: `The full report of this start had ${pos} positive matches, ${neg} negative matches, ${exc} exclusion${exc === 1 ? '' : 's'} and ${unc} unconditional classes.` }),
        );
        summary.hidden = false;
        message.replaceChildren(h('p', { class: ['w-ac-score', right === ROWS.length ? 'ok' : 'bad'], html: ctx.inline(`**${right} of ${ROWS.length} right.** ${right === ROWS.length ? 'Your model of the conditions matches the real report.' : 'Read the quoted condition under each entry you missed: it is the one Boot used.'}`) }));
        ctx.announce(`${right} of ${ROWS.length} predictions match the real report.`);
        buildStepper();
        replay.hidden = false;
      }
      checkBtn.addEventListener('click', check);

      // ---- the replay of Boot's decisions
      function buildStepper() {
        const r = run();
        const on = (id) => state[id] === 1;
        const steps = [];
        const jacksonCandidate = !!r.e[0] || !!r.e[1];
        const metricsModule = state.micrometer === 2;
        steps.push({
          title: 'Find the candidates',
          explainHtml: ctx.inline(`Boot reads \`META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports\` from every jar on the classpath. The PaySetu starter lists \`PaySetuAutoConfiguration\`. ${jacksonCandidate ? '`spring-boot-jackson` lists `JacksonAutoConfiguration`.' : '`spring-boot-jackson` is not on the classpath, so `JacksonAutoConfiguration` is not even a candidate.'} ${metricsModule ? 'Boot\'s metrics module lists the auto-configurations that create a `MeterRegistry`; `PaySetuAutoConfiguration` is ordered after them (`afterName`).' : 'Without Boot\'s metrics module nothing creates a `MeterRegistry`.'}`),
          row: -1,
        });
        steps.push({
          title: 'Remove exclusions',
          explainHtml: ctx.inline(on('excluded') ? '`spring.autoconfigure.exclude` names `PaySetuAutoConfiguration`, so Boot removes it before evaluating any condition. It appears only under Exclusions.' : 'No exclusions: every candidate goes on to the fast filter and its conditions.'),
          row: on('excluded') ? 1 : -1,
        });
        const mine = [on('fakeClient') && '`fakePaySetuClient` (a `PaySetuClient`)', on('ownMapper') && '`catalogueJsonMapper` (a `JsonMapper`)'].filter(Boolean);
        steps.push({
          title: 'Your configuration is already registered',
          explainHtml: ctx.inline(`\`@EnableAutoConfiguration\` imports through a \`DeferredImportSelector\`, so your own bean definitions are registered before any auto-configuration is evaluated. ${mine.length ? `This start defines ${mine.join(' and ')}.` : 'This start defines no `PaySetuClient` and no `JsonMapper` of its own.'}`),
          row: -1,
        });
        const describe = (src, rowIndex) => {
          const o = outcome(src);
          const name = data.sources[src];
          let text;
          if (o.state === 'match') text = `${code(name)} matched. ${o.matched.map(code).join(' ')}`;
          else if (o.state === 'nomatch') text = `${code(name)} did not match. Deciding condition: ${o.failed.map(code).join(' ')}${o.matched.length ? ` Matched before it: ${o.matched.map(code).join(' ')}` : ''}`;
          else if (o.state === 'excluded') text = `${code(name)} was excluded, so Boot never evaluated it.`;
          else text = ctx.inline(absentReason(src));
          return { title: `Evaluate ${name}`, explainHtml: text, row: rowIndex };
        };
        if (jacksonCandidate) steps.push(describe(0, 0));
        ROWS.forEach((row, k) => {
          if (row.src === 1 && !jacksonCandidate) steps.push({ title: `Evaluate ${data.sources[1]}`, explainHtml: ctx.inline(absentReason(1)), row: 0 });
          else steps.push(describe(row.src, k));
        });
        steps.push({
          title: 'The result',
          explainHtml: r.f.map((ref, i) => `${ctx.inline(EFFECTS[i])}: ${code(str(ref))}`).join('<br>'),
          row: -1,
        });
        const highlight = (k) => rowEls.forEach((re, j) => re.row.classList.toggle('is-current', j === k));
        stepper = ctx.stepper({
          label: 'Replay of the condition evaluation',
          intervalMs: 1800,
          onReset: () => highlight(-1),
          steps: steps.map((s) => ({ title: s.title, explainHtml: s.explainHtml, run: () => highlight(s.row) })),
        });
        replay.append(stepper);
      }

      const v = data.meta?.versions || {};
      el.append(
        h('p', { class: 'w-ac-intro', html: ctx.inline('`checkout-app` uses the `paysetu-spring-boot-starter` from the worked example. Set what is on the classpath, which properties are passed and which beans you define. Then predict which of the five report entries below apply, and check against the report Boot really produced for that combination.') }),
        h('section', { class: 'w-ac-setup', 'aria-labelledby': `${uid}-setup` }, h('h4', { id: `${uid}-setup`, text: '1. Set up the start' }), h('div', { class: 'w-ac-groups' }, groupEls), cmd),
        h('section', { class: 'w-ac-predict', 'aria-labelledby': `${uid}-predict` }, h('h4', { id: `${uid}-predict`, text: '2. Predict: which auto-configurations apply?' }), h('div', { class: 'w-ac-rows' }, rowEls.map((r) => r.row)), h('div', { class: 'btn-row' }, checkBtn), message),
        summary,
        replay,
        h('p', { class: 'small muted w-ac-meta', text: `${data.meta?.starts || Object.keys(data.runs).length} real starts recorded ${data.meta?.recordedAt || ''} · Spring Boot ${v.springBoot || '?'} · ${v.java || 'Java'} · research/recorders/autoconfig-explorer` }),
      );
      syncInputs();
      return {
        destroy() {
          if (stepper) stepper.destroy();
        },
      };
    },
  });
}
