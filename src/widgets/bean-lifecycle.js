// Bean lifecycle stepper (lesson 2.2). The learner first puts recorded log lines in order, then
// replays the real sequence: the order in which a Spring Boot 4.2.1 application called every
// lifecycle callback of the stockCache singleton (research/recordings/bean-lifecycle.json,
// written by research/recorders/bean-lifecycle/record.sh).
{
  const ID = 'bean-lifecycle';

  // The eight stages of the lesson's diagram (l2-2-lifecycle).
  const STAGES = [
    { label: 'Register bean definitions', sub: 'component scan, @Bean methods, auto-configuration' },
    { label: 'BeanFactoryPostProcessors', sub: 'edit definitions; no bean exists yet' },
    { label: 'Construct', sub: 'the constructor, with constructor injection' },
    { label: 'Field and setter injection, Aware callbacks', sub: '@Autowired setters, setBeanName' },
    { label: 'Initialise', sub: 'BPP before-init, @PostConstruct, afterPropertiesSet, initMethod' },
    { label: 'BPP after-init: proxies created here', sub: 'other beans receive the proxy' },
    { label: 'Ready', sub: 'all singletons exist, lifecycle start, events, runners' },
    { label: 'Close', sub: 'ContextClosedEvent, stop, destroy callbacks' },
  ];
  const STAGE_OF = {
    register: 0, bfpp: 1, construct: 2, inject: 3, aware: 3,
    'bpp-before': 4, 'post-construct': 4, 'after-properties-set': 4, 'init-method': 4, 'bpp-after': 5,
    'smart-init': 6, 'lifecycle-start': 6, 'context-refreshed': 6, 'app-started': 6, 'availability-correct': 6,
    runner: 6, advice: 6, 'app-ready': 6, 'availability-accepting-traffic': 6,
    close: 7, 'context-closed': 7, 'lifecycle-stop': 7, 'pre-destroy': 7, destroy: 7, 'destroy-method': 7,
  };
  const PHASE_STAGE = { register: 0, BFPP: 1, construct: 2, inject: 3, aware: 3, BPP: 4, init: 4, ready: 6, start: 6, event: 6, runner: 6, advice: 6, close: 7, stop: 7, destroy: 7 };

  // The lines the learner orders (a subset that covers every stage), in no particular order here:
  // the right order is always the recorded one.
  const ORDER_IDS = ['bfpp', 'construct', 'inject', 'aware', 'post-construct', 'after-properties-set', 'init-method', 'bpp-after', 'lifecycle-start', 'app-ready', 'pre-destroy', 'destroy-method'];

  // Why a line comes where it does (used to explain the first wrong step).
  const WHY = {
    bfpp: 'Factory post-processors run while there are only bean definitions, before any bean is created.',
    construct: 'Nothing can be injected into an object that does not exist yet, so the constructor (with constructor injection) comes first.',
    inject: 'Setter and field injection need the constructed object, and they come before every callback.',
    aware: 'Aware callbacks such as `setBeanName` follow injection and come before the init methods.',
    'post-construct': '`@PostConstruct` is the first of the three init methods: `CommonAnnotationBeanPostProcessor` calls it in the before-initialisation step.',
    'after-properties-set': '`afterPropertiesSet()` comes after `@PostConstruct` and before the declared `initMethod`.',
    'init-method': 'The `initMethod` named in `@Bean` is the last init callback.',
    'bpp-after': 'Proxies are created in `postProcessAfterInitialization`, after every init method has run on the raw object.',
    'lifecycle-start': '`SmartLifecycle.start()` waits until every singleton exists.',
    'app-ready': '`ApplicationReadyEvent` comes after the context refresh and after the runners.',
    'pre-destroy': 'At shutdown `@PreDestroy` is the first destroy callback, after lifecycle beans have stopped.',
    'destroy-method': 'The `destroyMethod` named in `@Bean` is the last destroy callback.',
  };

  // One explanation per recorded line. `s` is the recorded step; `d` gives facts from the recording.
  const EXPLAIN = {
    register: () => 'Spring has parsed `LifecycleApp` and Boot\'s auto-configuration and registered a *bean definition* for `stockCache`: a recipe that names the `@Bean` method and the scope. No object exists yet.',
    bfpp: (s) => `A \`BeanFactoryPostProcessor\` runs while there are only definitions: this Boot application has ${(/^(\d+)/.exec(s.text) || [])[1] || 'many'} of them (the plain Spring worked example in the lesson had 15, because Boot adds its own infrastructure and auto-configuration). It could still change any definition, and \`stockCache\` has not been created.`,
    construct: () => 'Instantiation: Spring calls the `@Bean` method, which runs the constructor with its constructor-injected dependency, `StockRepository`.',
    inject: () => 'Setter injection: the `@Autowired` setter receives the `StoreCode` bean.',
    aware: () => 'Aware callback: the bean learns its own name through `BeanNameAware.setBeanName`.',
    'bpp-before': () => 'Every `BeanPostProcessor` sees the raw object before initialisation. It is still a plain `StockCache`.',
    'post-construct': () => '`@PostConstruct` runs first among the init methods, inside the before-initialisation step. The object is still the raw one, so `@Transactional` or `@Async` would not apply in this method.',
    'after-properties-set': () => '`InitializingBean.afterPropertiesSet()` runs second.',
    'init-method': () => 'The `initMethod` from `@Bean(initMethod = "connect")` runs last of the three.',
    'bpp-after': () => 'After initialisation every post-processor may replace the bean. The auto-proxy creator wrapped it, because `AuditAspect` advises `units(..)`: from now on the container hands out `StockCache$$SpringCGLIB$$0`, not the object it constructed.',
    'smart-init': () => 'Every singleton now exists, so `SmartInitializingSingleton.afterSingletonsInstantiated()` runs. This is a safe place for start-up work that must go through proxies.',
    'lifecycle-start': () => '`SmartLifecycle` beans start in phase order; `StockSyncJob` uses phase 100. A poller or consumer started here sees a complete context.',
    'context-refreshed': () => 'The context publishes `ContextRefreshedEvent`: Spring Framework\'s refresh is complete.',
    'app-started': () => 'Boot\'s `SpringApplication` publishes `ApplicationStartedEvent` once the context is refreshed.',
    'availability-correct': () => 'Boot publishes the liveness state `CORRECT`: the application is alive. Actuator\'s liveness probe reads this state (lesson 3.5).',
    runner: (s) => `Boot calls \`ApplicationRunner\` beans after \`ApplicationStartedEvent\`. The runner was injected with \`${(/is (\S+)$/.exec(s.text) || [])[1] || 'the proxy'}\`: the proxy, not the object constructed earlier.`,
    advice: () => 'Calling `units(..)` goes through the proxy, so `AuditAspect`\'s `@Before` advice runs first. A call on `this` inside `StockCache` would skip it.',
    'app-ready': () => '`ApplicationReadyEvent`: start-up is over.',
    'availability-accepting-traffic': () => 'Readiness `ACCEPTING_TRAFFIC`: a Kubernetes readiness probe on this service would now pass.',
    close: () => '`main` calls `context.close()`, as Boot\'s shutdown hook does when the process receives `SIGTERM`.',
    'context-closed': () => 'Shutdown starts with `ContextClosedEvent`, while every bean is still usable.',
    'lifecycle-stop': () => '`SmartLifecycle` beans stop in reverse phase order, before any bean is destroyed.',
    'pre-destroy': () => 'Destroy callbacks run in a fixed order: `@PreDestroy` first.',
    destroy: () => 'Then `DisposableBean.destroy()`.',
    'destroy-method': () => 'Finally the `destroyMethod` named in `@Bean`. A prototype bean would get none of these callbacks, and `kill -9` skips them all.',
  };

  const stageOf = (s) => (s.id in STAGE_OF ? STAGE_OF[s.id] : s.phase === 'BPP' && /after/.test(s.text) ? 5 : PHASE_STAGE[s.phase] ?? 6);
  const line = (s) => `${s.phase.padEnd(9)} ${s.text}`;

  Widgets.register(ID, {
    title: 'Bean lifecycle stepper',
    source: 'Recorded from a real run: Spring Boot 4.2.1, Spring Framework 7.1.1, Java 25',
    mount(el, ctx) {
      const { h } = ctx;
      const data = ctx.data;
      if (!data || !Array.isArray(data.steps) || !data.steps.length) {
        el.append(h('p', { class: 'muted', text: 'The recorded lifecycle run is missing from this build, so the simulator cannot start.' }));
        return { destroy() {} };
      }
      const steps = data.steps;
      const byId = new Map(steps.map((s) => [s.id, s]));
      const correct = steps.filter((s) => ORDER_IDS.includes(s.id)).map((s) => s.id);
      const saved = ctx.load() || {};
      let tries = saved.tries || 0;
      let checked = false;
      let items = [];
      const v = data.meta?.versions || {};

      // ---- part 1: order the log lines
      const list = h('ol', { class: 'order-list w-bl-order', 'aria-label': 'Log lines to put in order' });
      const feedback = h('div', { class: 'w-bl-feedback', 'aria-live': 'polite' });
      const checkBtn = h('button', { type: 'button', class: 'btn btn-primary', text: 'Check my order' });
      const againBtn = h('button', { type: 'button', class: 'btn', text: 'Shuffle and try again', hidden: true });

      function shuffle() {
        let a = U.shuffle(correct, `${ID}:${tries}:${Date.now() % 997}`);
        if (a.every((x, i) => x === correct[i])) a = [...a.slice(1), a[0]];
        return a;
      }
      function move(k, d) {
        const j = k + d;
        if (checked || j < 0 || j >= items.length) return;
        [items[k], items[j]] = [items[j], items[k]];
        drawList();
        const btn = list.querySelectorAll('.order-item')[j]?.querySelectorAll('.w-bl-moves button')[d < 0 ? 0 : 1];
        (btn && !btn.disabled ? btn : list.querySelectorAll('.order-item')[j]?.querySelector('button:not([disabled])'))?.focus();
      }
      function drawList() {
        list.replaceChildren(
          ...items.map((id, k) => {
            const s = byId.get(id);
            const right = checked && id === correct[k];
            const li = h(
              'li',
              { class: ['order-item', checked && (right ? 'is-correct' : 'is-wrong')], draggable: checked ? 'false' : 'true', 'data-k': k },
              h('span', { class: 'oi-n', text: `${k + 1}.` }),
              h('code', { class: 'oi-text w-bl-line', text: line(s) }),
              checked ? h('span', { class: ['w-bl-mark', right ? 'ok' : 'bad'] }, ctx.icon(right ? 'check' : 'close'), right ? 'right' : 'wrong') : null,
              h(
                'span',
                { class: 'btn-row w-bl-moves' },
                h('button', { type: 'button', class: 'icon-btn w-bl-up', 'aria-label': `Move line ${k + 1} up: ${s.text}`, disabled: checked || k === 0, on: { click: () => move(k, -1) } }, ctx.icon('arrow')),
                h('button', { type: 'button', class: 'icon-btn w-bl-down', 'aria-label': `Move line ${k + 1} down: ${s.text}`, disabled: checked || k === items.length - 1, on: { click: () => move(k, 1) } }, ctx.icon('arrow')),
              ),
            );
            li.addEventListener('dragstart', (e) => {
              if (checked) return e.preventDefault();
              e.dataTransfer.setData('text/plain', String(k));
            });
            li.addEventListener('dragover', (e) => e.preventDefault());
            li.addEventListener('drop', (e) => {
              e.preventDefault();
              const from = +e.dataTransfer.getData('text/plain');
              if (checked || Number.isNaN(from) || from === k) return;
              const [x] = items.splice(from, 1);
              items.splice(k, 0, x);
              drawList();
            });
            return li;
          }),
        );
      }
      function start() {
        checked = false;
        items = shuffle();
        feedback.replaceChildren();
        checkBtn.hidden = false;
        againBtn.hidden = true;
        drawList();
      }
      function check() {
        checked = true;
        tries += 1;
        const firstWrong = items.findIndex((id, k) => id !== correct[k]);
        const solved = firstWrong === -1;
        ctx.save({ tries, solved: solved || !!saved.solved });
        drawList();
        checkBtn.hidden = true;
        againBtn.hidden = false;
        const parts = [];
        if (solved) {
          parts.push(h('p', { html: ctx.inline(`**Right.** All ${correct.length} lines are in the order Spring called them. Step through the run below to see the lines in between.`) }));
        } else {
          const theirs = byId.get(items[firstWrong]);
          const want = byId.get(correct[firstWrong]);
          parts.push(
            h('p', { html: ctx.inline(`**Not yet.** ${firstWrong > 0 ? `Lines 1 to ${firstWrong} are in the right order. ` : ''}The first wrong step is line ${firstWrong + 1}: Spring logged \`${want.text}\` there, not \`${theirs.text}\`.`) }),
            h('p', { html: ctx.inline(WHY[want.id] || '') }),
          );
        }
        parts.push(h('details', { class: 'w-bl-answer' }, h('summary', { text: 'Show the recorded order' }), h('ol', { class: 'w-bl-answer-list' }, correct.map((id) => h('li', null, h('code', { text: line(byId.get(id)) }))))));
        feedback.replaceChildren(...parts);
        feedback.classList.toggle('ok', solved);
        feedback.classList.toggle('bad', !solved);
        ctx.announce(solved ? 'Right: every line is in the recorded order.' : `Not yet. The first wrong step is line ${firstWrong + 1}.`);
        replay.hidden = false;
      }
      checkBtn.addEventListener('click', check);
      againBtn.addEventListener('click', () => {
        start();
        list.querySelector('button:not([disabled])')?.focus();
      });

      // ---- part 2: replay the recorded run
      const stageEls = STAGES.map((st, k) =>
        h('li', { class: 'w-bl-stage', 'data-k': k }, h('span', { class: 'w-bl-stage-n', 'aria-hidden': 'true', text: String(k + 1) }), h('span', { class: 'w-bl-stage-body' }, h('strong', { text: st.label }), h('span', { class: 'small muted', text: st.sub })), h('span', { class: 'w-bl-stage-state' })),
      );
      const stageList = h('ol', { class: 'w-bl-stages', 'aria-label': 'Lifecycle stages' }, stageEls);
      const logLines = steps.map((s) => h('div', { class: 'w-bl-log-line', hidden: true, text: `${String(s.n).padStart(2)} ${line(s)}` }));
      const empty = h('div', { class: 'muted', text: 'The log fills in as you step.' });
      const log = h('div', { class: 'sim-log w-bl-log', tabindex: '0', role: 'region', 'aria-label': 'Recorded log, up to the current step' }, empty, logLines);
      function show(i) {
        const cur = i >= 0 ? stageOf(steps[i]) : -1;
        stageEls.forEach((li, k) => {
          const state = k < cur ? 'done' : k === cur ? 'current' : '';
          li.classList.toggle('is-done', state === 'done');
          li.classList.toggle('is-current', state === 'current');
          if (state === 'current') li.setAttribute('aria-current', 'step');
          else li.removeAttribute('aria-current');
          li.querySelector('.w-bl-stage-state').replaceChildren(...(state === 'done' ? [ctx.icon('check'), 'done'] : state === 'current' ? ['now'] : []));
        });
        empty.hidden = i >= 0;
        logLines.forEach((x, k) => {
          x.hidden = k > i;
          x.classList.toggle('on', k === i);
        });
        if (i >= 0) {
          const target = logLines[i];
          const top = target.offsetTop - log.offsetTop;
          if (top < log.scrollTop || top > log.scrollTop + log.clientHeight - 24) log.scrollTop = Math.max(0, top - log.clientHeight / 2);
        } else log.scrollTop = 0;
      }
      const stepper = ctx.stepper({
        label: 'Replay of the recorded lifecycle',
        intervalMs: 1600,
        onReset: () => show(-1),
        steps: steps.map((s, i) => ({
          title: `Line ${s.n} of ${steps.length} · stage ${stageOf(s) + 1}: ${STAGES[stageOf(s)].label}`,
          explainHtml: `<code class="w-bl-now">${U.esc(line(s))}</code> ${ctx.inline((EXPLAIN[s.id] || (() => 'Spring logged this line at this point of the lifecycle.'))(s))}`,
          run: () => show(i),
        })),
      });
      const replay = h(
        'section',
        { class: 'w-bl-replay', 'aria-labelledby': `${ID}-replay-h`, hidden: true },
        h('h4', { id: `${ID}-replay-h`, text: '2. Step through the recorded run' }),
        h('p', { class: 'small muted', text: `All ${steps.length} lines the application logged, in order. Use Play, Step, or the right arrow key; R resets.` }),
        stepper,
        h('div', { class: 'w-bl-grid' }, stageList, log),
      );

      el.append(
        h('p', { class: 'w-bl-intro', html: ctx.inline('A Spring Boot application logged every lifecycle callback of one singleton, `stockCache`, from start-up to `context.close()`. Put these log lines in the order Spring called them, then check. Feedback names the first wrong step.') }),
        h('section', { class: 'w-bl-task', 'aria-labelledby': `${ID}-task-h` }, h('h4', { id: `${ID}-task-h`, text: '1. Put the log lines in order' }), h('p', { class: 'kbd-hint', text: 'Use the arrow buttons (or drag) to move a line, then press Check.' }), list, h('div', { class: 'btn-row' }, checkBtn, againBtn), feedback),
        replay,
        h('p', { class: 'small muted w-bl-meta', text: `Recorded ${data.meta?.recordedAt || ''} · Spring Boot ${v.springBoot || '?'} · Spring Framework ${v.springFramework || '?'} · ${v.java || 'Java'} · research/recorders/bean-lifecycle` }),
      );
      start();
      if (saved.tries) replay.hidden = false;
      show(-1);
      return {
        destroy() {
          stepper.destroy();
        },
      };
    },
  });
}
