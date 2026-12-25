/* SD.widgets (registry, ARCHITECTURE §8) and SD.embeds.hydrate(root): turns content HTML into live parts —
   diagrams (SDDiagram.render, re-rendered on resize), widgets, highlighted code blocks with copy buttons,
   terminal blocks (copy commands only), keyboard-scrollable tables, external links, callout icons and
   glossary tooltips. Everything mounted here is destroyed by SD.embeds.cleanup(root) (the router calls it). */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const { html, raw, $$ } = U;
  const registry = new Map();
  const live = new Set(); // { el, destroy }

  function track(el, destroy) { const e = { el, destroy }; live.add(e); return e; }

  // ------------------------------------------------------------------ widgets
  const widgets = {
    /** register(name, { title, label, mount(el, config, ctx) → { destroy } }) */
    register(name, def) {
      if (!def || typeof def.mount !== 'function') throw new Error(`Widget "${name}" needs a mount(el, config, ctx) function`);
      registry.set(name, def);
    },
    has: (name) => registry.has(name),
    get: (name) => registry.get(name),
    list: () => Array.from(registry.entries()).map(([name, d]) => ({ name, title: d.title || name, label: d.label || '' })),
    /** Mounts a widget into el. ctx: { lessonId, onCommit, frame: false (no title bar) }. Returns { el, destroy }. */
    mount(el, name, config, ctx) {
      const def = registry.get(name);
      const c = ctx || {};
      if (!def) {
        el.classList.add('widget-missing');
        el.innerHTML = String(html`<div class="embed-box" role="note">${SD.ui.icon('layers', { size: 20 })}<div><p class="embed-box-title">Simulator not available in this build</p><p class="embed-box-text">The “${name}” widget is not part of this file.</p></div></div>`);
        return { el, destroy() {} };
      }
      const key = (config && config.id) || name;
      const full = {
        lessonId: c.lessonId || null,
        store: SD.store,
        reducedMotion: SD.ui.reducedMotion ? SD.ui.reducedMotion() : false,
        theme: SD.ui.theme ? SD.ui.theme() : 'light',
        onCommit: c.onCommit || null,
        /** Records a prediction result under predictions[widgetId]. */
        log(right) {
          const k = c.lessonId ? `${key}@${c.lessonId}` : key;
          SD.store.update((d) => { const p = d.predictions[k] || (d.predictions[k] = { right: 0, wrong: 0 }); if (right) p.right++; else p.wrong++; }, { prediction: k });
        },
      };
      let body = el;
      if (c.frame !== false) {
        el.classList.add('widget');
        el.innerHTML = String(html`<div class="widget-head"><p class="widget-title">${def.title || name}</p>${def.label ? SD.ui.badge(def.label, 'blue', { icon: 'bolt' }) : ''}</div><div class="widget-body"></div>`);
        body = el.querySelector('.widget-body');
      }
      el.dataset.widgetName = name;
      let handle = null;
      try {
        handle = def.mount(body, config || {}, full) || null;
      } catch (e) {
        console.error(`Widget "${name}" failed to mount`, e);
        body.innerHTML = String(html`<div class="embed-box is-error" role="alert"><p class="embed-box-title">This simulator could not start</p><p class="embed-box-text">${String(e && e.message || e)}</p></div>`);
      }
      const entry = track(el, () => { if (handle && typeof handle.destroy === 'function') { try { handle.destroy(); } catch (e) { console.error(e); } } });
      return { el, handle, destroy() { live.delete(entry); entry.destroy(); } };
    },
  };

  // ------------------------------------------------------------------ hydration steps
  function diagramFallback(spec) {
    return html`<div class="embed-box diagram-fallback" role="img" aria-label="${spec.title || 'Diagram'}: ${spec.alt || ''}">${SD.ui.icon('layers', { size: 20 })}<div><p class="embed-box-title">${spec.title || 'Diagram'}</p><p class="embed-box-text">${spec.alt || ''}</p></div></div>`;
  }
  function hydrateDiagram(el) {
    el.dataset.ready = '1';
    const id = el.dataset.diagram;
    const spec = SD.C && SD.C.diagrams && SD.C.diagrams[id];
    if (!spec) {
      el.innerHTML = String(html`<div class="embed-box is-missing" role="note"><p class="embed-box-title">Diagram not in this build</p><p class="embed-box-text">“${id}”</p></div>`);
      return;
    }
    const D = root.SDDiagram;
    el.innerHTML = String(html`<figure class="diagram" data-kind="${spec.kind || ''}"><p class="diagram-title" aria-hidden="true">${spec.title || ''}</p>
      <div class="diagram-scroll"><div class="diagram-svg"></div></div>${spec.caption ? html`<figcaption class="diagram-caption">${raw(spec.caption)}</figcaption>` : ''}</figure>`);
    const box = el.querySelector('.diagram-svg');
    const scroller = el.querySelector('.diagram-scroll');
    if (!D || typeof D.render !== 'function') { box.innerHTML = String(diagramFallback(spec)); return; }
    let last = 0;
    const draw = () => {
      const w = Math.round(box.clientWidth || scroller.clientWidth || el.clientWidth || 640);
      if (last && Math.abs(w - last) < 8) return;
      last = w;
      try {
        box.innerHTML = D.render(spec, { width: w });
        const svg = box.querySelector('svg');
        const min = svg && Number(svg.getAttribute('data-min-width'));
        if (svg && min > w) {
          svg.style.minWidth = `${min}px`;
          scroller.classList.add('is-scroll');
          scroller.setAttribute('tabindex', '0');
          scroller.setAttribute('role', 'region');
          scroller.setAttribute('aria-label', `${spec.title || 'Diagram'} (scrolls sideways)`);
        } else {
          scroller.classList.remove('is-scroll');
          scroller.removeAttribute('tabindex');
          scroller.removeAttribute('role');
          scroller.removeAttribute('aria-label');
        }
        const t = el.querySelector('.diagram-title');
        if (t) t.hidden = !!box.querySelector('.d-title');
      } catch (e) {
        console.error(`Diagram "${id}" failed to render`, e);
        box.innerHTML = String(diagramFallback(spec));
      }
    };
    draw();
    if ('ResizeObserver' in root) {
      const ro = new ResizeObserver(U.debounce(draw, 120));
      ro.observe(scroller);
      track(el, () => ro.disconnect());
    }
  }
  function hydrateWidget(el) {
    el.dataset.ready = '1';
    let config = {};
    try { config = JSON.parse(el.dataset.config || '{}'); } catch (e) { config = {}; }
    const lesson = el.closest('[data-lesson-id]');
    widgets.mount(el, el.dataset.widget, config, { lessonId: lesson ? lesson.dataset.lessonId : null });
  }
  function enhanceCode(pre) {
    const code = pre.querySelector('code');
    const text = (code || pre).textContent;
    const lang = pre.dataset.lang || 'text';
    const hl = (pre.dataset.highlight || '').split(/[\s,]+/).filter(Boolean).map(Number);
    const wrap = document.createElement('div');
    wrap.innerHTML = String(SD.ui.codeBlock(text, lang, { highlight: hl, lines: pre.dataset.lines === '1' || text.split('\n').length > 14 }));
    const fig = wrap.firstElementChild;
    pre.replaceWith(fig);
  }
  function enhanceTerminal(pre) {
    pre.setAttribute('tabindex', '0');
    const wrap = document.createElement('div');
    wrap.innerHTML = String(SD.ui._terminalFrame(raw('<span class="terminal-slot"></span>'), 'Terminal'));
    const fig = wrap.firstElementChild;
    pre.replaceWith(fig);
    fig.querySelector('.terminal-slot').replaceWith(pre);
    if (!pre.querySelector('.t-cmd')) { const b = fig.querySelector('.terminal-copy'); if (b) b.remove(); }
  }
  function enhanceTable(w) {
    w.dataset.ready = '1';
    w.setAttribute('tabindex', '0');
    w.setAttribute('role', 'region');
    if (!w.getAttribute('aria-label')) {
      const heads = $$('th', w).slice(0, 3).map((th) => th.textContent.trim()).filter(Boolean);
      w.setAttribute('aria-label', heads.length ? `Table: ${heads.join(', ')}` : 'Table');
    }
  }
  function enhanceLink(a) {
    a.dataset.ext = '1';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.classList.add('ext');
    if (!a.querySelector('.visually-hidden')) a.insertAdjacentHTML('beforeend', '<span class="visually-hidden"> (opens in a new tab)</span>');
  }
  const CALLOUT_ICON = { tip: 'tip', watch: 'alert', interview: 'interview', prod: 'server', note: 'info' };
  function enhanceCallout(c) {
    const t = c.querySelector('.callout-title');
    if (!t || t.querySelector('.icon')) return;
    const kind = (Array.from(c.classList).find((k) => k.startsWith('callout-')) || 'callout-note').slice(8);
    t.insertAdjacentHTML('afterbegin', String(SD.ui.icon(CALLOUT_ICON[kind] || 'info', { size: 18 })));
  }
  let termDefs = null;
  function enhanceTerm(a) {
    a.dataset.ready = '1';
    if (!termDefs) termDefs = new Map(((SD.C && SD.C.glossary) || []).map((g) => [g.id, U.textOf(g.def)]));
    const id = (a.getAttribute('href') || '').split('/').pop();
    const def = termDefs.get(id);
    if (def && !a.title) a.title = def.length > 220 ? `${def.slice(0, 217)}…` : def;
  }

  const enhancers = [];
  const embeds = {
    /** Hydrates everything inside root (safe to call twice: finished parts are skipped). */
    hydrate(rootEl) {
      if (!rootEl) return;
      $$('.sd-embed[data-diagram]:not([data-ready])', rootEl).forEach(hydrateDiagram);
      $$('.sd-embed[data-widget]:not([data-ready])', rootEl).forEach(hydrateWidget);
      $$('pre.code', rootEl).filter((p) => !p.closest('.codeblock')).forEach(enhanceCode);
      $$('pre.terminal', rootEl).filter((p) => !p.closest('.terminal-block')).forEach(enhanceTerminal);
      $$('.table-wrap:not([data-ready])', rootEl).forEach(enhanceTable);
      $$('a[href^="http"]:not([data-ext])', rootEl).forEach(enhanceLink);
      $$('.callout', rootEl).forEach(enhanceCallout);
      $$('a.sd-term:not([data-ready])', rootEl).forEach(enhanceTerm);
      for (const fn of enhancers) { try { fn(rootEl); } catch (e) { console.error(e); } }
    },
    /** Adds a hydration step for content parts another build step owns: add(root => …). */
    add(fn) { enhancers.push(fn); },
    /** Destroys widgets and observers mounted inside rootEl (or detached from the page). */
    cleanup(rootEl) {
      for (const e of Array.from(live)) {
        if (!rootEl || rootEl.contains(e.el) || !document.contains(e.el)) {
          live.delete(e);
          try { e.destroy(); } catch (err) { console.error(err); }
        }
      }
    },
    /** Renders a diagram by id into el (outside content HTML). */
    diagram(el, id) {
      el.classList.add('sd-embed');
      el.dataset.diagram = id;
      hydrateDiagram(el);
    },
    count: () => live.size,
  };

  SD.widgets = widgets;
  SD.embeds = embeds;
})(typeof window !== 'undefined' ? window : globalThis);
