// JVM container memory calculator (lesson 12.3). The learner sets the pod's limit and the JVM's
// settings, predicts whether the pod survives its peak, then steps through the budget: the heap that
// JDK 25's ergonomics would choose, every area outside the heap, the total, the headroom and the
// OOMKilled risk. Arithmetic only; the model and every default are documented, with sources and
// measurements, in research/models/jvm-memory.md.
{
  const ID = 'jvm-memory';
  const SMALL_HEAP_FLOOR = 124.8; // MaxHeapSize's default, ScaleForWordSize(96 MB) on 64-bit HotSpot, in MiB
  const MIN_RAM_PERCENTAGE = 50;
  const STACK_MEASURED = 0.13; // MiB per busy platform thread: 200 threads committed 26 MB in the lesson's NMT run

  const DEFAULTS = { limit: 1024, cpus: 2, mode: 'pct', pct: 25, xmx: 512, gc: 'auto', outside: 'items', nmt: 330, threads: 240, xss: 1024, stack: 'measured', meta: 38, code: 18, direct: 48, directCap: 0, other: 50 };
  const TYPICAL = { threads: 240, xss: 1024, stack: 'measured', meta: 38, code: 18, direct: 48, other: 50 };
  const PRESETS = [
    { id: 'ipl', label: 'IPL final night: 1 GiB at 75 %, 330 MB outside the heap', v: { limit: 1024, cpus: 2, mode: 'pct', pct: 75, gc: 'auto', outside: 'nmt', nmt: 330 } },
    { id: 'fix', label: 'The fix: 60 % with the same 330 MB', v: { limit: 1024, cpus: 2, mode: 'pct', pct: 60, gc: 'auto', outside: 'nmt', nmt: 330 } },
    { id: 'recorded', label: 'The recorded service, area by area, at 60 %', v: { limit: 1024, cpus: 2, mode: 'pct', pct: 60, gc: 'auto', outside: 'items', ...TYPICAL, directCap: 64 } },
    { id: 'defaults', label: 'No flags at all: JDK defaults', v: { limit: 1024, cpus: 2, mode: 'pct', pct: 25, gc: 'auto', outside: 'items', ...TYPICAL, directCap: 0 } },
    { id: 'tiny', label: 'A tiny pod: 256 MiB, 1 CPU', v: { limit: 256, cpus: 1, mode: 'pct', pct: 25, gc: 'auto', outside: 'items', ...TYPICAL, directCap: 0 } },
  ];
  const GC_NAME = { g1: 'G1', parallel: 'Parallel', serial: 'Serial' };
  const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString('en-GB', { maximumFractionDigits: 1 });
  const pow2ceil = (x) => 2 ** Math.ceil(Math.log2(Math.max(x, 1e-9)));

  // ---- the model: real arithmetic, see research/models/jvm-memory.md
  function defaultCollector(limit, cpus) {
    // JDK 25 ergonomics: G1 on server-class machines (2 or more CPUs and at least 1792 MB), Serial otherwise.
    return cpus >= 2 && limit >= 1792 ? 'g1' : 'serial';
  }
  function maxHeap(v, gc) {
    let raw;
    let branch;
    if (v.mode === 'xmx') {
      raw = v.xmx;
      branch = 'xmx';
    } else {
      const reasonableMin = (v.limit * MIN_RAM_PERCENTAGE) / 100;
      if (reasonableMin < SMALL_HEAP_FLOOR) {
        raw = reasonableMin;
        branch = 'small';
      } else {
        const pct = (v.limit * v.pct) / 100;
        raw = Math.max(pct, SMALL_HEAP_FLOOR);
        branch = pct >= SMALL_HEAP_FLOOR ? 'pct' : 'floor';
      }
    }
    const region = gc === 'g1' ? Math.min(32, Math.max(1, pow2ceil(raw / 2048))) : 0;
    const align = Math.max(2, region);
    return { raw, branch, align, region, heap: Math.ceil(raw / align - 1e-9) * align };
  }
  function gcStructures(gc, heap, cpus) {
    const gb = heap / 1024;
    if (gc === 'g1') return 32 + 2 * cpus + 20.3 * gb;
    if (gc === 'parallel') return 3 * cpus + 19.4 * gb;
    return 3.33 * gb;
  }
  function budget(input) {
    const v = { ...DEFAULTS, ...input };
    const gc = v.gc === 'auto' ? defaultCollector(v.limit, v.cpus) : v.gc;
    const h = maxHeap(v, gc);
    const heap = h.heap;
    const gcMem = gcStructures(gc, heap, v.cpus);
    const perThread = v.stack === 'worst' ? v.xss / 1024 : STACK_MEASURED;
    const stacks = v.threads * perThread;
    const directLimit = v.directCap > 0 ? v.directCap : heap;
    const directOom = v.direct > directLimit;
    const direct = Math.min(v.direct, directLimit);
    const parts = v.outside === 'nmt' ? [
      { id: 'heap', label: 'Java heap', mb: heap },
      { id: 'nmt', label: 'Outside the heap, measured with NMT', mb: v.nmt },
    ] : [
      { id: 'heap', label: 'Java heap', mb: heap },
      { id: 'gc', label: `GC structures (${GC_NAME[gc]})`, mb: gcMem },
      { id: 'threads', label: 'Thread stacks', mb: stacks },
      { id: 'meta', label: 'Metaspace and class space', mb: v.meta },
      { id: 'code', label: 'Code cache', mb: v.code },
      { id: 'direct', label: 'Direct buffers', mb: direct },
      { id: 'other', label: 'Other native memory', mb: v.other },
    ];
    const total = parts.reduce((a, p) => a + p.mb, 0);
    const nonHeap = total - heap;
    const headroom = v.limit - total;
    const share = total / v.limit;
    const risk = share >= 1 ? 'over' : share >= 0.9 ? 'tight' : 'fits';
    return { v, gc, gcDefault: v.gc === 'auto', heapInfo: h, heap, gcMem, perThread, stacks, direct, directLimit, directOom, parts, total, nonHeap, headroom, share, risk };
  }

  const RISK = {
    over: { label: 'OOMKilled once the heap fills', short: 'over the limit' },
    tight: { label: 'Tight: within 10 % of the limit', short: 'tight' },
    fits: { label: 'Fits, with headroom', short: 'fits' },
  };

  function heapExplain(b) {
    const v = b.v;
    const h = b.heapInfo;
    const aligned = h.heap !== h.raw ? `, rounded up to a multiple of ${h.align} MiB${h.region ? ` (G1 region size ${h.region} MiB)` : ''}: **${fmt(h.heap)} MiB**` : `: **${fmt(h.heap)} MiB**`;
    if (h.branch === 'xmx') return `\`-Xmx${v.xmx}m\` fixes the maximum heap whatever the limit${aligned}. It does not follow the pod when the limit changes.`;
    if (h.branch === 'small') return `${MIN_RAM_PERCENTAGE} % of ${fmt(v.limit)} MiB (\`MinRAMPercentage\`) is ${fmt(h.raw)} MiB, below HotSpot's small-heap threshold of about 125 MiB, so the JVM uses ${MIN_RAM_PERCENTAGE} % and ignores \`MaxRAMPercentage\`${aligned}.`;
    if (h.branch === 'floor') return `${fmt(v.pct)} % of ${fmt(v.limit)} MiB is only ${fmt((v.limit * v.pct) / 100)} MiB, so HotSpot raises it to its default minimum for the maximum heap, about 125 MiB${aligned}.`;
    return `\`MaxRAMPercentage\` ${fmt(v.pct)} %${v.pct === 25 ? ' (the JDK default)' : ''} of ${fmt(v.limit)} MiB is ${fmt(h.raw)} MiB${aligned}.`;
  }

  function stepTexts(b) {
    const v = b.v;
    const gcWhy = b.gcDefault ? (b.gc === 'g1' ? `JDK 25 picks G1 by default here: ${v.cpus} CPUs and at least 1,792 MB.` : `JDK 25 picks Serial by default here: ${v.cpus < 2 ? 'fewer than 2 CPUs' : 'less than 1,792 MB'}.`) : `You chose ${GC_NAME[b.gc]}.`;
    const gcFormula = b.gc === 'g1' ? 'about 32 MB, plus 2 MB per CPU, plus 20 MB per GB of heap' : b.gc === 'parallel' ? 'about 3 MB per CPU plus 19 MB per GB of heap' : 'about 3.3 MB per GB of heap';
    const limitStep = { id: 'limit', title: 'The container limit', text: `The kernel charges the container for every page the JVM touches, heap or not, and kills the process with SIGKILL when the total crosses ${fmt(v.limit)} MiB. Kubernetes reports that as \`OOMKilled\`, exit code 137, with no Java stack trace.` };
    if (v.outside === 'nmt') {
      return [
        limitStep,
        { id: 'heap', title: 'Java heap', text: `${heapExplain(b)} Under load the heap grows to that maximum, so the budget counts all of it.` },
        { id: 'nmt', title: 'Outside the heap, measured', text: `Native Memory Tracking on a canary at peak load: **${fmt(v.nmt)} MB** committed outside the heap (threads, metaspace, code cache, GC structures, buffers). A measured number beats any estimate; remember that native libraries\' \`malloc\` comes on top.` },
        { id: 'total', title: 'Total and headroom', text: totalText(b) },
      ];
    }
    return [
      { id: 'limit', title: 'The container limit', text: `The kernel charges the container for every page the JVM touches, heap or not, and kills the process with SIGKILL when the total crosses ${fmt(v.limit)} MiB. Kubernetes reports that as \`OOMKilled\`, exit code 137, with no Java stack trace.` },
      { id: 'heap', title: 'Java heap', text: `${heapExplain(b)} Under load the heap grows to that maximum, so the budget counts all of it.` },
      { id: 'gc', title: 'GC structures', text: `${gcWhy} Its marking bitmaps, card table and remembered sets take ${gcFormula} (measured with NMT on JDK 25): **${fmt(b.gcMem)} MB**.` },
      { id: 'threads', title: 'Thread stacks', text: v.stack === 'worst' ? `${v.threads} platform threads that can each touch all of \`-Xss\` (${v.xss} KiB): **${fmt(b.stacks)} MB**. A worst case: a thread commits only the stack it really uses.` : `${v.threads} platform threads at about ${STACK_MEASURED} MB each, the stack that 200 busy request threads really committed in the lesson's run (26 MB): **${fmt(b.stacks)} MB**. Each could still grow to \`-Xss\` (${v.xss} KiB). Virtual threads keep their stacks on the heap instead.` },
      { id: 'meta', title: 'Metaspace and class space', text: `Class metadata for every loaded class: **${fmt(v.meta)} MB**. \`MaxMetaspaceSize\` is unlimited by default, so it grows with the frameworks you add; take the number from NMT on your own service.` },
      { id: 'code', title: 'Code cache', text: `JIT-compiled code: **${fmt(v.code)} MB** committed. The JDK reserves 240 MB for it but only commits what it fills.` },
      { id: 'direct', title: 'Direct buffers', text: b.directOom ? `You asked for ${fmt(v.direct)} MB of direct buffers, but the limit is ${fmt(b.directLimit)} MB${v.directCap > 0 ? ' (`MaxDirectMemorySize`)' : ' (the default: the maximum heap)'}. The next allocation fails inside the JVM with \`OutOfMemoryError: Cannot reserve ... bytes of direct buffer memory\`, a Java error you can see and alert on, so the budget counts **${fmt(b.direct)} MB**.` : `NIO, TLS and Netty buffers outside the heap: **${fmt(b.direct)} MB**. Their limit is ${v.directCap > 0 ? `\`MaxDirectMemorySize=${v.directCap}m\`` : `the default, the maximum heap (${fmt(b.directLimit)} MB), so buffers alone could almost double the process`}.` },
      { id: 'other', title: 'Other native memory', text: `Symbols, the class-data-sharing archive, compiler arenas and other JVM internals: **${fmt(v.other)} MB**. Memory that native libraries allocate with \`malloc\` (zlib, TLS, JNI) comes on top, and NMT cannot see it.` },
      { id: 'total', title: 'Total and headroom', text: totalText(b) },
    ];
  }
  function totalText(b) {
    const pct = Math.round(b.share * 100);
    const base = `Heap ${fmt(b.heap)} MB plus ${fmt(b.nonHeap)} MB outside it: **${fmt(b.total)} MB**, ${pct} % of the ${fmt(b.v.limit)} MiB limit.`;
    if (b.risk === 'over') return `${base} That is ${fmt(-b.headroom)} MB over: the pod is \`OOMKilled\` as soon as the heap fills, while the heap graph still looks healthy. Lower the heap percentage, cap direct memory, bound the thread pools or raise the limit.`;
    if (b.risk === 'tight') return `${base} Only ${fmt(b.headroom)} MB of headroom, above the 90 % alert line the lesson recommends: a little native growth, a few more threads or a malloc-heavy library puts it over.`;
    return `${base} ${fmt(b.headroom)} MB of headroom. Confirm it with NMT under peak load before you trust it${b.heap < 300 && b.v.mode === 'pct' && b.v.pct === 25 ? ', and check that the small default heap holds your live set after a full GC' : ''}.`;
  }

  Widgets.register(ID, {
    title: 'JVM container memory calculator',
    source: 'Simulated with a documented model: JDK 25 heap ergonomics and NMT-measured defaults (research/models/jvm-memory.md)',
    model: { budget, maxHeap, defaultCollector, gcStructures },
    mount(el, ctx) {
      const { h } = ctx;
      const uid = U.uid('jvm');
      const saved = ctx.load() || {};
      let v = { ...DEFAULTS, ...(saved.v || {}) };
      let stepper = null;

      const fields = {};
      const num = (key, label, hint, attrs) => {
        const id = `${uid}-${key}`;
        const input = h('input', { type: 'number', id, inputmode: 'decimal', value: String(v[key]), 'aria-describedby': `${id}-hint`, ...attrs });
        input.addEventListener('change', () => {
          const x = Number(input.value);
          const min = Number(attrs.min);
          const max = Number(attrs.max);
          v[key] = Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : DEFAULTS[key];
          input.value = String(v[key]);
          changed();
        });
        fields[key] = input;
        return h('div', { class: 'field w-jvm-field', 'data-k': key }, h('label', { for: id, text: label }), input, h('span', { class: 'hint', id: `${id}-hint`, html: ctx.inline(hint) }));
      };
      const sel = (key, label, hint, options) => {
        const id = `${uid}-${key}`;
        const s = h('select', { id, 'aria-describedby': `${id}-hint` }, options.map(([val, text]) => h('option', { value: val, text, selected: v[key] === val })));
        s.addEventListener('change', () => {
          v[key] = s.value;
          changed();
        });
        fields[key] = s;
        return h('div', { class: 'field w-jvm-field', 'data-k': key }, h('label', { for: id, text: label }), s, h('span', { class: 'hint', id: `${id}-hint`, html: ctx.inline(hint) }));
      };

      const presetRow = h('div', { class: 'chip-row w-jvm-presets', role: 'group', 'aria-label': 'Ready-made pods' }, PRESETS.map((p) => h('button', { type: 'button', class: 'chip', 'data-p': p.id, 'aria-pressed': 'false', text: p.label, on: { click: () => applyPreset(p) } })));
      const pod = h('fieldset', { class: 'w-jvm-group' }, h('legend', { text: 'The pod and the heap' }), num('limit', 'Container memory limit (MiB)', '`resources.limits.memory`; with `UseContainerSupport` (on by default) the JVM sizes itself from it.', { min: 64, max: 65536, step: 64 }), num('cpus', 'CPU limit', 'Decides JDK 25\'s default collector and the size of some GC structures.', { min: 1, max: 64, step: 1 }), sel('mode', 'Heap size set by', 'Prefer the percentage in images: the heap then follows the pod\'s limit.', [['pct', '-XX:MaxRAMPercentage'], ['xmx', '-Xmx (a fixed size)']]), num('pct', 'MaxRAMPercentage (%)', 'Typical: **25**, the JDK default.', { min: 1, max: 100, step: 1 }), num('xmx', '-Xmx (MiB)', 'Used when the heap is set by `-Xmx`.', { min: 16, max: 65536, step: 16 }), sel('gc', 'Garbage collector', 'JDK 25 picks Serial below 2 CPUs or 1,792 MB, G1 otherwise.', [['auto', 'The JDK 25 default for this pod'], ['g1', 'G1'], ['parallel', 'Parallel'], ['serial', 'Serial']]));
      const outside = h('fieldset', { class: 'w-jvm-group' }, h('legend', { text: 'Outside the heap' }), sel('outside', 'How you know it', 'A measured number from your own service beats any estimate.', [['items', 'Estimate it area by area'], ['nmt', 'One number measured with NMT']]), num('nmt', 'Committed outside the heap at peak (MB)', 'Typical: **330**, what NMT showed on the canary pod in lesson 12.3\'s design task.', { min: 0, max: 65536, step: 1 }), num('threads', 'Platform threads', 'Typical: **240**, 200 Tomcat request threads (`server.tomcat.threads.max`, Boot default) plus about 40 the recorded service ran after start-up.', { min: 0, max: 10000, step: 10 }), num('xss', 'Thread stack size, -Xss (KiB)', 'Typical: **1024**, the JDK default on Linux x64.', { min: 136, max: 16384, step: 128 }), sel('stack', 'Stack each thread really uses', 'A thread commits only the stack it touches.', [['measured', `About ${STACK_MEASURED} MB each (measured in the lesson)`], ['worst', 'All of -Xss (the worst case)']]), num('meta', 'Metaspace and class space (MB)', 'Typical: **38**, committed by the recorded Boot 4.2.1 order-service (NMT).', { min: 0, max: 4096, step: 1 }), num('code', 'Code cache (MB)', 'Typical: **18**, recorded; the JDK reserves up to 240 MB.', { min: 0, max: 2048, step: 1 }), num('direct', 'Direct buffers in use (MB)', 'Typical: **48**, the recorded match-night load (TLS and NIO buffers).', { min: 0, max: 65536, step: 1 }), num('directCap', 'MaxDirectMemorySize (MB, 0 = JDK default)', 'The default limit is the maximum heap.', { min: 0, max: 65536, step: 1 }), num('other', 'Other native memory (MB)', 'Typical: **50**, symbols, CDS archive, compiler arenas and other JVM internals in a re-run of the recorded service. Native libraries\' `malloc` comes on top.', { min: 0, max: 8192, step: 1 }));

      const predictBox = h('fieldset', { class: 'w-jvm-fs' }, h('legend', { text: 'Under peak load, with the heap full, what happens to this pod?' }), h('div', { class: 'w-jvm-choices' }, Object.entries(RISK).map(([val, r]) => h('label', { class: 'w-jvm-choice' }, h('input', { type: 'radio', name: `${uid}-risk`, value: val, on: { change: clearReveal } }), h('span', { text: r.label })))));
      const heapGuess = h('input', { type: 'number', id: `${uid}-guess`, inputmode: 'numeric', min: '0', max: '65536', step: '1', placeholder: 'optional' });
      heapGuess.addEventListener('input', clearReveal);
      const runBtn = h('button', { type: 'button', class: 'btn btn-primary' }, ctx.icon('play'), 'Work it out');
      const feedback = h('div', { class: 'w-jvm-feedback', 'aria-live': 'polite' });
      const chart = h('div', { class: 'w-jvm-chart' });
      const table = h('div', { class: 'w-jvm-table-wrap', tabindex: '0', role: 'region', 'aria-label': 'The budget as a table' });
      const reveal = h('section', { class: 'w-jvm-reveal', hidden: true, 'aria-labelledby': `${uid}-rev` }, h('h4', { id: `${uid}-rev`, text: '3. Step through the budget' }));

      function syncFields() {
        for (const [k, f] of Object.entries(fields)) f.value = String(v[k]);
        el.querySelector('[data-k="pct"]').hidden = v.mode !== 'pct';
        el.querySelector('[data-k="xmx"]').hidden = v.mode !== 'xmx';
        el.querySelector('[data-k="nmt"]').hidden = v.outside !== 'nmt';
        for (const k of ['threads', 'xss', 'stack', 'meta', 'code', 'direct', 'directCap', 'other']) el.querySelector(`[data-k="${k}"]`).hidden = v.outside === 'nmt';
        for (const b of presetRow.querySelectorAll('button')) {
          const p = PRESETS.find((x) => x.id === b.dataset.p);
          b.setAttribute('aria-pressed', Object.entries(p.v).every(([k, x]) => v[k] === x) ? 'true' : 'false');
        }
      }
      function applyPreset(p) {
        v = { ...DEFAULTS, ...p.v };
        changed();
        ctx.announce(`${p.label} loaded.`);
      }
      function changed() {
        ctx.save({ v });
        syncFields();
        clearReveal();
      }
      function clearReveal() {
        feedback.replaceChildren();
        feedback.className = 'w-jvm-feedback';
        reveal.hidden = true;
        if (stepper) {
          stepper.destroy();
          stepper.remove();
          stepper = null;
        }
      }

      const COLORS = { nmt: 'w-jvm-c-threads', heap: 'w-jvm-c-heap', gc: 'w-jvm-c-gc', threads: 'w-jvm-c-threads', meta: 'w-jvm-c-meta', code: 'w-jvm-c-code', direct: 'w-jvm-c-direct', other: 'w-jvm-c-other' };
      function drawChart(b, upTo) {
        const shown = b.parts.slice(0, Math.max(0, upTo));
        const sum = shown.reduce((a, p) => a + p.mb, 0);
        const scaleMax = Math.max(b.v.limit, b.total) * 1.04;
        const W = 640;
        const H = 74;
        const x = (mb) => (mb / scaleMax) * W;
        const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, class: 'w-jvm-svg', role: 'img', 'aria-label': `Stacked bar: ${shown.map((p) => `${p.label} ${fmt(p.mb)} MB`).join(', ') || 'nothing yet'}; total ${fmt(sum)} MB against a limit of ${fmt(b.v.limit)} MiB.` });
        svg.append(h('rect', { x: 0, y: 14, width: W, height: 34, rx: 8, class: 'w-jvm-track' }));
        let at = 0;
        shown.forEach((p) => {
          const w = Math.max(0, x(p.mb));
          svg.append(h('rect', { x: x(at), y: 14, width: w, height: 34, class: `w-jvm-seg ${COLORS[p.id]}` }));
          if (p.id === 'heap' && w > 90) svg.append(h('text', { x: x(at) + 8, y: 36, class: 'w-jvm-seg-label' }, `heap ${fmt(p.mb)} MiB`));
          at += p.mb;
        });
        const lx = x(b.v.limit);
        svg.append(h('line', { x1: lx, x2: lx, y1: 4, y2: 60, class: 'w-jvm-limit' }));
        svg.append(h('text', { x: Math.min(lx, W - 4), y: 72, 'text-anchor': lx > W - 120 ? 'end' : 'middle', class: 'w-jvm-limit-label' }, `limit ${fmt(b.v.limit)} MiB`));
        const legend = h('ul', { class: 'w-jvm-legend' }, b.parts.map((p, i) => h('li', { class: i < upTo ? '' : 'w-jvm-dim' }, h('span', { class: `w-jvm-key ${COLORS[p.id]}`, 'aria-hidden': 'true' }), `${p.label}: `, h('strong', { class: 'num', text: i < upTo ? `${fmt(p.mb)} MB` : '?' }))));
        chart.replaceChildren(h('div', { class: 'w-jvm-svg-wrap' }, svg), legend, h('p', { class: 'small w-jvm-sum' }, h('strong', { text: 'So far: ' }), `${fmt(sum)} MB of ${fmt(b.v.limit)} MiB (${Math.round((sum / b.v.limit) * 100)} %)`));
      }
      function drawTable(b) {
        const rows = b.parts.map((p) => h('tr', null, h('th', { scope: 'row', text: p.label }), h('td', { class: 'num', text: `${fmt(p.mb)} MB` }), h('td', { class: 'num', text: `${Math.round((p.mb / b.v.limit) * 100)} %` })));
        rows.push(h('tr', { class: 'w-jvm-total' }, h('th', { scope: 'row', text: 'Total' }), h('td', { class: 'num', text: `${fmt(b.total)} MB` }), h('td', { class: 'num', text: `${Math.round(b.share * 100)} %` })));
        rows.push(h('tr', null, h('th', { scope: 'row', text: 'Headroom' }), h('td', { class: 'num', text: `${fmt(b.headroom)} MB` }), h('td', { class: 'num', text: `${Math.round((b.headroom / b.v.limit) * 100)} %` })));
        table.replaceChildren(h('table', { class: 'w-jvm-table' }, h('caption', { class: 'sr-only', text: 'The budget, area by area' }), h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Area' }), h('th', { scope: 'col', text: 'Committed' }), h('th', { scope: 'col', text: 'Of the limit' }))), h('tbody', null, rows)));
      }

      function run() {
        const choice = predictBox.querySelector(`input[name="${uid}-risk"]:checked`)?.value ?? null;
        if (!choice) {
          feedback.className = 'w-jvm-feedback warn';
          feedback.replaceChildren(h('p', { text: 'Choose what happens to the pod first: commit to a prediction before you see the arithmetic.' }));
          ctx.announce('Choose a prediction first.');
          return;
        }
        const b = budget(v);
        const okRisk = choice === b.risk;
        const items = [{ ok: okRisk, html: ctx.inline(`Risk: ${okRisk ? 'right' : 'not quite'}. The total is **${fmt(b.total)} MB**, ${Math.round(b.share * 100)} % of the limit: ${RISK[b.risk].short}.`) }];
        const guess = heapGuess.value.trim() === '' ? null : Number(heapGuess.value);
        if (guess !== null && Number.isFinite(guess)) {
          const okHeap = Math.abs(guess - b.heap) <= 2;
          items.push({ ok: okHeap, html: ctx.inline(`Maximum heap: ${okHeap ? 'right' : 'not quite'}. HotSpot picks **${fmt(b.heap)} MiB**${okHeap ? '' : `, not ${fmt(guess)}`}.`) });
        }
        const all = items.every((x) => x.ok);
        feedback.className = `w-jvm-feedback ${all ? 'ok' : 'bad'}`;
        feedback.replaceChildren(...items.map((x) => h('p', { class: ['w-jvm-verdict', x.ok ? 'ok' : 'bad'] }, ctx.icon(x.ok ? 'check' : 'close'), h('span', { html: x.html }))), h('p', { html: ctx.inline(totalText(b)) }));
        ctx.announce(all ? 'Prediction right.' : 'Prediction not quite right.');
        const texts = stepTexts(b);
        const steps = texts.map((t, i) => ({ title: t.title, explain: t.text, run: () => drawChart(b, i === 0 ? 0 : Math.min(b.parts.length, i)) }));
        if (stepper) {
          stepper.destroy();
          stepper.remove();
        }
        stepper = ctx.stepper({ label: 'The memory budget, one area at a time', intervalMs: 1500, onReset: () => drawChart(b, 0), steps });
        drawTable(b);
        reveal.replaceChildren(reveal.firstChild, h('p', { class: 'small muted', text: 'Each step adds one area to the bar. Play, Step or the right arrow key moves on; R resets.' }), stepper, chart, h('details', { class: 'acc w-jvm-details' }, h('summary', { text: 'The whole budget as a table' }), h('div', { class: 'acc-body' }, table)));
        drawChart(b, 0);
        reveal.hidden = false;
      }
      runBtn.addEventListener('click', run);

      el.append(
        h('p', { class: 'w-jvm-intro', html: ctx.inline('Size order-service\'s pod. Start from a ready-made pod or enter your own numbers, ideally from Native Memory Tracking (`jcmd <pid> VM.native_memory summary`). Values marked *Typical* are the JDK default or what the lesson\'s recorded service used. Predict first, then step through the arithmetic.') }),
        h('section', { class: 'w-jvm-setup', 'aria-labelledby': `${uid}-s1` }, h('h4', { id: `${uid}-s1`, text: '1. Describe the pod' }), presetRow, h('div', { class: 'w-jvm-groups' }, pod, outside)),
        h('section', { class: 'w-jvm-predict', 'aria-labelledby': `${uid}-s2` }, h('h4', { id: `${uid}-s2`, text: '2. Predict' }), predictBox, h('div', { class: 'field w-jvm-guess' }, h('label', { for: `${uid}-guess`, text: 'And the maximum heap HotSpot picks, in MiB (optional)' }), heapGuess), h('div', { class: 'btn-row' }, runBtn), feedback),
        reveal,
        h('p', { class: 'small muted w-jvm-meta', html: ctx.inline('Heap rules from HotSpot\'s JDK 25 source, checked with `-XX:+PrintFlagsFinal` on JDK 25.0.5; GC structures measured with NMT. The model counts committed memory, an upper bound for what the kernel charges for these areas. Units: NMT prints MB for 1,048,576 bytes, the MiB of Kubernetes and of the JVM flags, so 1 MB here equals 1 MiB. Sources: research/models/jvm-memory.md.') }),
      );
      syncFields();
      return {
        destroy() {
          if (stepper) stepper.destroy();
        },
      };
    },
  });
}
