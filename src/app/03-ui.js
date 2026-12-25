/* SD.ui: components (docs/APP-API.md §3). Builders return SafeHtml (usable in html`` or as innerHTML);
   behaviour (copy buttons, tabs, dialogs, toasts) is wired once by SD.ui.install() with event delegation. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const ui = (SD.ui = SD.ui || {});
  const U = SD.util;
  const { html, raw, esc, uid, clamp } = U;
  const icon = (n, o) => ui.icon(n, o);

  /** Extra attributes from an object: { 'data-x': 1, disabled: true } (values escaped; false/null skipped). */
  function attrs(o) {
    if (!o) return '';
    return Object.keys(o)
      .filter((k) => o[k] != null && o[k] !== false)
      .map((k) => (o[k] === true ? ` ${k}` : ` ${k}="${esc(o[k])}"`))
      .join('');
  }
  ui.attrs = (o) => raw(attrs(o));

  // ------------------------------------------------------------ buttons, badges, chips
  /** button({ label, kind: primary|secondary|ghost|danger, size: sm|lg, icon, iconRight, iconOnly, href, act, type, disabled, attrs, cls, testid, title, external }) */
  ui.button = function (o) {
    o = typeof o === 'string' ? { label: o } : o || {};
    const cls = ['btn', `btn-${o.kind || 'secondary'}`];
    if (o.size) cls.push(`btn-${o.size}`);
    if (o.iconOnly) cls.push('btn-icon');
    if (o.block) cls.push('btn-block');
    if (o.cls) cls.push(o.cls);
    const a = Object.assign({}, o.attrs || {});
    if (o.act) a['data-act'] = o.act;
    if (o.testid) a['data-testid'] = o.testid;
    if (o.title || o.iconOnly) a.title = o.title || o.label;
    if (o.iconOnly) a['aria-label'] = o.label;
    if (o.pressed != null) a['aria-pressed'] = o.pressed ? 'true' : 'false';
    const inner = html`${o.icon ? icon(o.icon, { size: o.size === 'sm' ? 16 : 18 }) : ''}${o.iconOnly ? '' : html`<span class="btn-label">${o.label}</span>`}${o.iconRight ? icon(o.iconRight, { size: 16 }) : ''}`;
    if (o.href) {
      if (o.external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      if (o.disabled) { a['aria-disabled'] = 'true'; a.tabindex = '-1'; }
      return html`<a class="${cls.join(' ')}" href="${o.href}"${raw(attrs(a))}>${inner}</a>`;
    }
    a.type = o.type || 'button';
    if (o.disabled) a.disabled = true;
    return html`<button class="${cls.join(' ')}"${raw(attrs(a))}>${inner}</button>`;
  };
  /** badge(text, tone: neutral|accent|blue|ok|warn|danger|outline, { icon, title }) */
  ui.badge = function (text, tone, o) {
    o = o || {};
    return html`<span class="badge badge-${tone || 'neutral'}${o.cls ? ' ' + o.cls : ''}"${raw(o.title ? ` title="${esc(o.title)}"` : '')}>${o.icon ? icon(o.icon, { size: 14 }) : ''}${text}</span>`;
  };
  /** chip(text, { pressed, act, value, icon, count }) — a toggle filter chip (aria-pressed). */
  ui.chip = function (text, o) {
    o = o || {};
    return html`<button type="button" class="chip" aria-pressed="${o.pressed ? 'true' : 'false'}"${raw(attrs({ 'data-act': o.act, 'data-value': o.value }))}>${o.icon ? icon(o.icon, { size: 14 }) : ''}<span>${text}</span>${o.count != null ? html`<span class="chip-count">${o.count}</span>` : ''}</button>`;
  };
  ui.kbd = (k) => html`<kbd class="kbd">${k}</kbd>`;

  const KINDS = {
    lesson: ['Lesson', 'learn', 'neutral'], concept: ['Lesson', 'learn', 'neutral'],
    walkthrough: ['Walkthrough', 'layers', 'blue'], mc: ['Machine coding', 'code', 'accent'],
    lab: ['Lab', 'terminal', 'ok'], review: ['Review', 'reset', 'warn'], checkpoint: ['Checkpoint', 'flag', 'danger'],
  };
  /** Badge for a session or page kind (lesson, walkthrough, mc, lab, review, checkpoint). */
  ui.kindBadge = function (kind) {
    const k = KINDS[kind] || [kind || 'Session', 'circle', 'neutral'];
    return ui.badge(k[0], `kind-${kind || 'other'}`, { icon: k[1] });
  };
  ui.kindLabel = (kind) => (KINDS[kind] ? KINDS[kind][0] : kind);

  // ------------------------------------------------------------ progress
  /** progressBar(percent 0–100, { label, size: sm|lg, tone, showValue, cls, testid }) */
  ui.progressBar = function (p, o) {
    o = o || {};
    const v = clamp(Math.round(Number(p) || 0), 0, 100);
    return html`<div class="progress${o.size ? ' progress-' + o.size : ''}${o.tone ? ' progress-' + o.tone : ''}${o.cls ? ' ' + o.cls : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${o.label || 'Progress'}"${raw(o.testid ? ` data-testid="${esc(o.testid)}"` : '')}><span class="progress-fill" style="width:${v}%"></span></div>${o.showValue ? html`<span class="progress-value">${v}%</span>` : ''}`;
  };
  /** ring(percent 0–100, { size, stroke, label, text, sub, tone }) — a progress ring with a centred value. */
  ui.ring = function (p, o) {
    o = o || {};
    const size = o.size || 76;
    const sw = o.stroke || Math.max(5, Math.round(size / 11));
    const r = (size - sw) / 2;
    const c = 2 * Math.PI * r;
    const v = clamp(Number(p) || 0, 0, 100);
    const text = o.text != null ? o.text : `${Math.round(v)}%`;
    return html`<div class="ring${o.tone ? ' ring-' + o.tone : ''}" style="--ring-size:${size}px" role="img" aria-label="${o.label ? o.label + ': ' : ''}${Math.round(v)}%">
      <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true" focusable="false">
        <circle class="ring-track" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}"></circle>
        <circle class="ring-fill" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - v / 100)).toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"></circle>
      </svg><span class="ring-text" aria-hidden="true"><span class="ring-value">${text}</span>${o.sub ? html`<span class="ring-sub">${o.sub}</span>` : ''}</span></div>`;
  };
  /** Progress drawn as a blueprint: solid line for done, dashed for planned, ticks for milestones.
      blueprint({ done, total, label, marks: [{ at: 0–1, label }] }) */
  ui.blueprint = function (o) {
    const total = Math.max(1, o.total || 1);
    const v = clamp((o.done || 0) / total, 0, 1);
    const marks = (o.marks || []).map((m) => html`<span class="bp-mark${m.done ? ' is-done' : ''}" style="left:${(clamp(m.at, 0, 1) * 100).toFixed(2)}%"><span class="bp-mark-label">${m.label}</span></span>`);
    return html`<div class="bp" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${o.done || 0}" aria-label="${o.label || 'Progress'}" aria-valuetext="${o.done || 0} of ${total}">
      <span class="bp-track" aria-hidden="true"><span class="bp-done" style="width:${(v * 100).toFixed(2)}%"></span>${marks}</span></div>`;
  };

  // ------------------------------------------------------------ content blocks
  const CALLOUT = { tip: ['Tip', 'tip'], watch: ['Watch out', 'alert'], interview: ['Interview', 'interview'], prod: ['In production', 'server'], note: ['Note', 'info'] };
  /** callout(kind: tip|watch|interview|prod|note, html, { title }) — same markup as content callouts. */
  ui.callout = function (kind, body, o) {
    const k = CALLOUT[kind] || CALLOUT.note;
    const title = (o && o.title) || k[0];
    return html`<aside class="callout callout-${CALLOUT[kind] ? kind : 'note'}" role="note"><p class="callout-title">${title}</p>${raw(body)}</aside>`;
  };
  /** tabs({ id, label, tabs: [{ id, label, html, icon }], selected }) → markup; tabs(el) → ensures ARIA on existing markup. */
  ui.tabs = function (o) {
    if (o && o.nodeType === 1) { enhanceTabs(o); return o; }
    const id = o.id || uid('tabs');
    const sel = o.selected || (o.tabs[0] && o.tabs[0].id);
    return html`<div class="tabs" data-tabs="${id}">
      <div class="tablist" role="tablist" aria-label="${o.label || 'Tabs'}">${o.tabs.map((t) => html`<button type="button" class="tab" role="tab" id="${id}-tab-${t.id}" aria-controls="${id}-panel-${t.id}" aria-selected="${t.id === sel ? 'true' : 'false'}" tabindex="${t.id === sel ? '0' : '-1'}" data-tab="${t.id}">${t.icon ? icon(t.icon, { size: 16 }) : ''}${t.label}</button>`)}</div>
      ${o.tabs.map((t) => html`<div class="tabpanel" role="tabpanel" id="${id}-panel-${t.id}" aria-labelledby="${id}-tab-${t.id}" data-label="${U.textOf(String(t.label))}" tabindex="0"${raw(t.id === sel ? '' : ' hidden')}>${raw(t.html)}</div>`)}
    </div>`;
  };
  function enhanceTabs(el) {
    const tabs = U.$$('[role="tab"]', el);
    tabs.forEach((t) => {
      const panel = t.getAttribute('aria-controls') && document.getElementById(t.getAttribute('aria-controls'));
      const on = t.getAttribute('aria-selected') === 'true';
      t.tabIndex = on ? 0 : -1;
      if (panel) panel.hidden = !on;
    });
  }
  function selectTab(tab, focus) {
    const list = tab.closest('[role="tablist"]');
    if (!list) return;
    U.$$('[role="tab"]', list).forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      const p = document.getElementById(t.getAttribute('aria-controls'));
      if (p) p.hidden = !on;
    });
    if (focus) tab.focus();
    tab.dispatchEvent(new CustomEvent('sd:tab', { bubbles: true, detail: { tab: tab.dataset.tab } }));
  }
  ui.selectTab = selectTab;
  /** accordion([{ title, html, open, id }], { cls }) → <details> list (native, keyboard accessible). */
  ui.accordion = function (items, o) {
    o = o || {};
    return html`<div class="accordion${o.cls ? ' ' + o.cls : ''}">${items.map((it) => html`<details class="acc-item"${raw(it.open ? ' open' : '')}${raw(it.id ? ` id="${esc(it.id)}"` : '')}><summary class="acc-summary"><span class="acc-title">${it.title}</span>${it.meta ? html`<span class="acc-meta">${it.meta}</span>` : ''}${icon('chevron-down', { cls: 'acc-chevron', size: 18 })}</summary><div class="acc-body">${raw(it.html)}</div></details>`)}</div>`;
  };

  /** Code block with highlighting: codeBlock(code, lang, { lines, highlight: [n], title, copy, maxHeight, wrap, testid }) */
  ui.codeBlock = function (code, lang, o) {
    o = o || {};
    const l = SD.highlight.norm(lang);
    const hl = new Set((o.highlight || []).map(Number));
    const lines = SD.highlight.lines(String(code == null ? '' : code).replace(/\n$/, ''), l);
    // Each line is a block with its newline inside, so copying keeps the line breaks and no blank lines appear.
    const body = lines.map((h, i) => `<span class="line${hl.has(i + 1) ? ' is-hl' : ''}">${h}${i < lines.length - 1 ? '\n' : ''}</span>`).join('');
    const style = o.maxHeight ? ` style="max-height:${esc(o.maxHeight)}"` : '';
    return html`<figure class="codeblock${o.lines ? ' has-lines' : ''}${o.wrap ? ' is-wrap' : ''}" data-lang="${l}"${raw(o.testid ? ` data-testid="${esc(o.testid)}"` : '')}>
      <figcaption class="codeblock-head"><span class="codeblock-lang">${SD.highlight.label(l)}</span>${o.title ? html`<span class="codeblock-title">${o.title}</span>` : ''}${o.copy === false ? '' : html`<button type="button" class="btn btn-ghost btn-sm codeblock-copy" data-act="copy-code" aria-label="Copy code">${icon('copy', { size: 16 })}<span class="btn-label">Copy</span></button>`}</figcaption>
      <pre class="code" data-lang="${l}" tabindex="0"${raw(style)}><code>${raw(body)}</code></pre></figure>`;
  };
  ui.highlight = (code, lang) => raw(SD.highlight.html(code, lang));
  /** terminal(blocks | consoleText, { title, prompt }) — blocks: [{ cmd, out, prompt }]. Prompt, command and output are separate. */
  ui.terminal = function (blocks, o) {
    o = o || {};
    let parts = [];
    if (typeof blocks === 'string') {
      parts = blocks.replace(/\s+$/, '').split('\n').map((line) => {
        const m = /^(\$|PS>|PS [^>]*>)\s(.*)$/.exec(line);
        return m ? html`<span class="t-line"><span class="t-prompt">${m[1]} </span><span class="t-cmd">${m[2]}</span></span>` : html`<span class="t-out">${line}</span>`;
      });
    } else {
      for (const b of blocks || []) {
        if (b.cmd != null) parts.push(html`<span class="t-line"><span class="t-prompt">${b.prompt || o.prompt || '$'} </span><span class="t-cmd">${b.cmd}</span></span>`);
        if (b.out) parts.push(...String(b.out).replace(/\s+$/, '').split('\n').map((l) => html`<span class="t-out">${l}</span>`));
      }
    }
    const pre = raw(`<pre class="terminal" data-lang="console" tabindex="0"><code>${parts.map(String).join('\n')}</code></pre>`);
    return terminalFrame(pre, o.title);
  };
  function terminalFrame(pre, title) {
    return html`<figure class="terminal-block"><figcaption class="terminal-head"><span class="terminal-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="terminal-title">${title || 'Terminal'}</span><button type="button" class="btn btn-ghost btn-sm terminal-copy" data-act="copy-cmds" aria-label="Copy commands">${icon('copy', { size: 16 })}<span class="btn-label">Copy commands</span></button></figcaption>${pre}</figure>`;
  }
  ui._terminalFrame = terminalFrame;

  /** pageHead({ crumbs: [{ label, href }], eyebrow, title, lead, actions, meta, testid }) — the page header band (blueprint grid). */
  ui.pageHead = function (o) {
    const crumbs = o.crumbs && o.crumbs.length
      ? html`<nav class="crumbs" aria-label="Breadcrumb"><ol>${o.crumbs.map((c, i) => html`<li>${c.href && i < o.crumbs.length - 1 ? html`<a href="${c.href}">${c.label}</a>` : html`<span aria-current="page">${c.label}</span>`}</li>`)}</ol></nav>`
      : '';
    return html`<header class="page-head${o.cls ? ' ' + o.cls : ''}"${raw(o.testid ? ` data-testid="${esc(o.testid)}"` : '')}>
      ${crumbs}
      <div class="page-head-row">
        <div class="page-head-text">
          ${o.eyebrow ? html`<p class="eyebrow">${o.eyebrow}</p>` : ''}
          <h1 class="page-title" id="page-title" tabindex="-1">${o.title}</h1>
          ${o.lead ? html`<p class="lead">${o.lead}</p>` : ''}
        </div>
        ${o.actions ? html`<div class="page-actions">${o.actions}</div>` : ''}
      </div>
      ${o.meta ? html`<div class="page-meta">${o.meta}</div>` : ''}
      <span class="page-head-dim" aria-hidden="true"></span>
    </header>`;
  };
  const EMPTY_ART = '<svg class="empty-art" viewBox="0 0 168 100" aria-hidden="true" focusable="false">' +
    '<path d="M0 12.5h168M0 37.5h168M0 62.5h168M0 87.5h168M12.5 0v100M37.5 0v100M62.5 0v100M87.5 0v100M112.5 0v100M137.5 0v100M162.5 0v100" stroke="currentColor" stroke-width=".6" opacity=".18"/>' +
    '<rect x="40" y="22" width="88" height="46" rx="9" fill="var(--surface)" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 4"/>' +
    '<path d="M60 40h48M60 50h28" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity=".5"/>' +
    '<path d="M40 82h88M40 77v10M128 77v10" stroke="currentColor" stroke-width="1.2" opacity=".7"/>' +
    '<circle cx="128" cy="22" r="5" fill="currentColor"/></svg>';
  /** empty(msg | { title, body, action, compact, cls: "empty-row" }) — an empty state with the blueprint motif. */
  ui.empty = function (o) {
    o = typeof o === 'string' || o instanceof U.SafeHtml ? { body: o } : o || {};
    return html`<div class="empty${o.compact ? ' empty-compact' : ''}${o.cls ? ' ' + o.cls : ''}"${raw(o.testid ? ` data-testid="${esc(o.testid)}"` : '')}>${o.compact ? '' : raw(EMPTY_ART)}<div class="empty-text">${o.title ? html`<p class="empty-title">${o.title}</p>` : ''}${o.body ? html`<p class="empty-body">${o.body}</p>` : ''}${o.action ? html`<div class="empty-action">${o.action}</div>` : ''}</div></div>`;
  };
  /** statTile({ label, value, sub, icon, tone, href, testid }) */
  ui.statTile = function (o) {
    const inner = html`<span class="stat-top">${o.icon ? html`<span class="stat-icon">${icon(o.icon, { size: 18 })}</span>` : ''}<span class="stat-label">${o.label}</span></span><span class="stat-value">${o.value}</span>${o.sub ? html`<span class="stat-sub">${o.sub}</span>` : ''}`;
    const a = raw(o.testid ? ` data-testid="${esc(o.testid)}"` : '');
    const cls = `stat${o.tone ? ' stat-' + o.tone : ''}`;
    return o.href ? html`<a class="${cls} stat-link" href="${o.href}"${a}>${inner}</a>` : html`<div class="${cls}"${a}>${inner}</div>`;
  };
  /** Decorative dimension line (blueprint motif): dimension('Session 12 of 90'). */
  ui.dimension = (label) => html`<span class="dimline" aria-hidden="true"><span class="dimline-label">${label}</span></span>`;
  /** Heatmap legend for the 5 levels. */
  ui.heatmapScale = function (labels) {
    const L = labels || ['None', '1–14 min', '15–29 min', '30–59 min', '60+ min'];
    return html`<div class="heat-scale" role="group" aria-label="Activity scale"><span class="heat-scale-text">Less</span>${L.map((l, i) => html`<span class="heat-cell heat-${i}" title="${l}"><span class="visually-hidden">${l}</span></span>`)}<span class="heat-scale-text">More</span></div>`;
  };

  // ------------------------------------------------------------ forms
  /** segmented({ name, label, options: [{ value, label, icon, hint }], value, testid, hideLabel }) — a radio group styled as a segmented control. */
  ui.segmented = function (o) {
    const id = o.id || uid('seg');
    return html`<fieldset class="segmented${o.size ? ' segmented-' + o.size : ''}${o.cls ? ' ' + o.cls : ''}"${raw(o.testid ? ` data-testid="${esc(o.testid)}"` : '')}>
      <legend class="${o.hideLabel === false ? 'field-label' : 'visually-hidden'}">${o.label}</legend>
      <div class="seg-row">${o.options.map((op) => html`<label class="seg"${raw(op.hint ? ` title="${esc(op.hint)}"` : '')}><input type="radio" name="${o.name}" value="${op.value}" id="${id}-${op.value}"${raw(String(op.value) === String(o.value) ? ' checked' : '')}${raw(op.disabled ? ' disabled' : '')}><span class="seg-face">${op.icon ? icon(op.icon, { size: 16 }) : ''}<span>${op.label}</span></span></label>`)}</div>
    </fieldset>`;
  };
  /** field({ id, label, type, value, hint, placeholder, rows, options: [{ value, label }], attrs, required, cls, labelHidden }) */
  ui.field = function (o) {
    const id = o.id || uid('f');
    const hintId = o.hint ? `${id}-hint` : null;
    const a = Object.assign({ id, name: o.name || id, 'aria-describedby': hintId, placeholder: o.placeholder, required: o.required }, o.attrs || {});
    let control;
    if (o.type === 'textarea') {
      control = html`<textarea class="textarea"${raw(attrs(Object.assign({ rows: o.rows || 3 }, a)))}>${o.value == null ? '' : o.value}</textarea>`;
    } else if (o.type === 'select') {
      control = html`<select class="select"${raw(attrs(a))}>${(o.options || []).map((op) => html`<option value="${op.value}"${raw(String(op.value) === String(o.value) ? ' selected' : '')}>${op.label}</option>`)}</select>`;
    } else {
      control = html`<input class="input" type="${o.type || 'text'}"${raw(attrs(Object.assign({ value: o.value == null ? '' : o.value }, a)))}>`;
    }
    return html`<div class="field${o.cls ? ' ' + o.cls : ''}"><label class="field-label${o.labelHidden ? ' visually-hidden' : ''}" for="${id}">${o.label}${o.optional ? html` <span class="field-optional">(optional)</span>` : ''}</label>${control}${o.hint ? html`<p class="field-hint" id="${hintId}">${o.hint}</p>` : ''}</div>`;
  };
  /** switchField({ id, label, checked, hint, testid }) — a checkbox with role="switch". */
  ui.switchField = function (o) {
    const id = o.id || uid('sw');
    return html`<div class="switch-field"><label class="switch" for="${id}"><input type="checkbox" role="switch" id="${id}" name="${o.name || id}"${raw(o.checked ? ' checked' : '')}${raw(o.testid ? ` data-testid="${esc(o.testid)}"` : '')}${raw(o.hint ? ` aria-describedby="${id}-hint"` : '')}><span class="switch-track" aria-hidden="true"><span class="switch-thumb"></span></span><span class="switch-label">${o.label}</span></label>${o.hint ? html`<p class="field-hint" id="${id}-hint">${o.hint}</p>` : ''}</div>`;
  };
  /** table({ columns: [{ key, label, align, render(row) → html }], rows, caption, maxHeight, testid, empty }) — sticky header in its own scroll container. */
  ui.table = function (o) {
    if (!o.rows.length && o.empty) return ui.empty({ body: o.empty, compact: true });
    const style = o.maxHeight ? ` style="max-height:${esc(o.maxHeight)}"` : '';
    return html`<div class="table-wrap${o.cls ? ' ' + o.cls : ''}" tabindex="0" role="region" aria-label="${o.caption || 'Table'}"${raw(style)}${raw(o.testid ? ` data-testid="${esc(o.testid)}"` : '')}><table>${o.caption ? html`<caption class="visually-hidden">${o.caption}</caption>` : ''}<thead><tr>${o.columns.map((c) => html`<th scope="col"${raw(c.align ? ` style="text-align:${c.align}"` : '')}>${c.label}</th>`)}</tr></thead><tbody>${o.rows.map((r) => html`<tr>${o.columns.map((c) => html`<td${raw(c.align ? ` style="text-align:${c.align}"` : '')}>${c.render ? c.render(r) : r[c.key]}</td>`)}</tr>`)}</tbody></table></div>`;
  };

  // ------------------------------------------------------------ announcements, banners, toasts
  /** Screen-reader announcement through a polite live region. */
  ui.announce = function (msg) {
    const el = document.getElementById('sd-live');
    if (!el) return;
    el.textContent = '';
    setTimeout(() => { el.textContent = msg; }, 30);
  };
  const BANNER_ICON = { info: 'info', ok: 'check-circle', warn: 'alert', danger: 'alert' };
  /** banner({ id, tone: info|ok|warn|danger, title, html, actions: [{ label, kind, onClick }], dismissible }) → { el, close } */
  ui.banner = function (o) {
    const box = document.getElementById('banners');
    if (!box) return { el: null, close() {} };
    ui.closeBanner(o.id);
    const el = document.createElement('div');
    el.className = `banner banner-${o.tone || 'info'}`;
    el.dataset.banner = o.id || uid('banner');
    el.dataset.testid = `banner-${o.id || 'notice'}`;
    el.setAttribute('role', o.tone === 'danger' ? 'alert' : 'status');
    el.innerHTML = String(html`<span class="banner-icon">${icon(BANNER_ICON[o.tone] || 'info', { size: 20 })}</span>
      <div class="banner-text">${o.title ? html`<strong>${o.title}</strong> ` : ''}${raw(o.html || '')}</div>
      <div class="banner-actions">${(o.actions || []).map((a, i) => ui.button({ label: a.label, kind: a.kind || (i === 0 ? 'primary' : 'secondary'), size: 'sm', attrs: { 'data-banner-action': i } }))}
      ${o.dismissible === false ? '' : ui.button({ label: 'Dismiss', iconOnly: true, icon: 'x', kind: 'ghost', size: 'sm', cls: 'banner-close', attrs: { 'data-banner-close': '' } })}</div>`);
    const close = () => { el.remove(); document.body.classList.toggle('has-banners', !!box.children.length); };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-banner-action]');
      if (b) { const a = o.actions[Number(b.dataset.bannerAction)]; if (a && a.onClick) a.onClick(close); return; }
      if (e.target.closest('[data-banner-close]')) { close(); if (o.onDismiss) o.onDismiss(); }
    });
    box.appendChild(el);
    document.body.classList.add('has-banners');
    return { el, close };
  };
  ui.closeBanner = function (id) {
    if (!id) return;
    const el = document.querySelector(`[data-banner="${CSS.escape(id)}"]`);
    if (el) el.remove();
    const box = document.getElementById('banners');
    if (box) document.body.classList.toggle('has-banners', !!box.children.length);
  };
  const TOAST_ICON = { neutral: 'info', ok: 'check-circle', warn: 'alert', danger: 'alert', info: 'info' };
  /** toast(message, tone: neutral|ok|warn|danger, { action: { label, onClick }, timeout }) → { close } */
  ui.toast = function (msg, tone, o) {
    o = o || {};
    tone = tone || 'neutral';
    const box = document.getElementById('toasts');
    if (!box) return { close() {} };
    while (box.children.length >= 3) box.firstElementChild.remove();
    const el = document.createElement('div');
    el.className = `toast toast-${tone}`;
    el.dataset.testid = 'toast';
    if (tone === 'danger') el.setAttribute('role', 'alert');
    el.innerHTML = String(html`<span class="toast-icon">${icon(TOAST_ICON[tone] || 'info', { size: 18 })}</span><span class="toast-msg">${msg}</span>${o.action ? html`<button type="button" class="btn btn-sm btn-ghost toast-action" data-toast-action>${o.action.label}</button>` : ''}<button type="button" class="toast-close" data-toast-close aria-label="Dismiss">${icon('x', { size: 16 })}</button>`);
    let timer = null;
    const close = () => { clearTimeout(timer); el.classList.add('is-leaving'); setTimeout(() => el.remove(), 160); };
    const arm = () => { clearTimeout(timer); timer = setTimeout(close, o.timeout || (o.action ? 9000 : 4500)); };
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-toast-action]')) { close(); o.action.onClick(); }
      else if (e.target.closest('[data-toast-close]')) close();
    });
    el.addEventListener('mouseenter', () => clearTimeout(timer));
    el.addEventListener('mouseleave', arm);
    el.addEventListener('focusin', () => clearTimeout(timer));
    el.addEventListener('focusout', arm);
    box.appendChild(el);
    arm();
    return { close, el };
  };

  // ------------------------------------------------------------ dialogs
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),summary';
  ui.focusables = (el) => U.$$(FOCUSABLE, el).filter((x) => !x.hidden && x.offsetParent !== null && !x.closest('[hidden],[inert]'));
  /** dialog({ title, body (html | Node), actions: [{ label, value, kind, disabled, testid }], size: sm|lg, sheet, dismissible, backdropClose,
      onOpen(el, close), initialFocus, testid }) → Promise(value | null). Focus is trapped and restored; Escape closes. */
  ui.dialog = function (o) {
    return new Promise((resolve) => {
      const prev = document.activeElement;
      const d = document.createElement('dialog');
      const id = uid('dlg');
      const dismissible = o.dismissible !== false;
      d.className = `dialog${o.size ? ' dialog-' + o.size : ''}${o.sheet ? ' dialog-sheet' : ''}${o.cls ? ' ' + o.cls : ''}`;
      d.setAttribute('aria-labelledby', `${id}-title`);
      if (o.testid) d.dataset.testid = o.testid;
      const actions = o.actions || [];
      d.innerHTML = String(html`<div class="dialog-card">
        <header class="dialog-head"><h2 class="dialog-title" id="${id}-title">${o.title}</h2>${dismissible ? html`<button type="button" class="btn btn-ghost btn-icon btn-sm dialog-x" data-dialog-close aria-label="Close" title="Close">${icon('x', { size: 18 })}</button>` : ''}</header>
        <div class="dialog-body"></div>
        ${actions.length ? html`<footer class="dialog-foot">${actions.map((a, i) => ui.button({ label: a.label, kind: a.kind || (i === actions.length - 1 ? 'primary' : 'secondary'), icon: a.icon, disabled: a.disabled, testid: a.testid, attrs: { 'data-dialog-action': i } }))}</footer>` : ''}
      </div>`);
      const body = d.querySelector('.dialog-body');
      if (o.body && o.body.nodeType) body.appendChild(o.body); else body.innerHTML = String(o.body == null ? '' : o.body);
      let done = false;
      const close = (value) => {
        if (done) return;
        done = true;
        if (o.onClose) o.onClose(value);
        try { d.close(); } catch (e) { /* already closed */ }
        d.remove();
        if (prev && prev.focus && document.contains(prev)) prev.focus({ preventScroll: true });
        resolve(value === undefined ? null : value);
      };
      d.addEventListener('cancel', (e) => { e.preventDefault(); if (dismissible) close(null); });
      d.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-dialog-action]');
        if (b && !b.disabled) {
          const a = actions[Number(b.dataset.dialogAction)];
          if (a.onClick) { const r = await a.onClick(d, close); if (r === false) return; }
          close(a.value);
          return;
        }
        if (e.target.closest('[data-dialog-close]')) { close(null); return; }
        if (e.target === d && dismissible && o.backdropClose !== false) close(null);
      });
      d.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab') return;
        const f = ui.focusables(d);
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      });
      document.body.appendChild(d);
      d.showModal();
      if (o.onOpen) o.onOpen(d, close);
      const target = (o.initialFocus && d.querySelector(o.initialFocus)) || body.querySelector('input,select,textarea') || d.querySelector('.dialog-foot .btn-primary') || d.querySelector('[data-dialog-close]');
      if (target) target.focus();
    });
  };
  /** confirm(message, { title, ok, cancel, danger }) → Promise<boolean> */
  ui.confirm = function (message, o) {
    o = o || {};
    return ui.dialog({
      title: o.title || 'Are you sure?',
      size: 'sm',
      body: html`<p>${message}</p>`,
      actions: [{ label: o.cancel || 'Cancel', value: false }, { label: o.ok || 'Confirm', value: true, kind: o.danger ? 'danger' : 'primary', testid: 'confirm-ok' }],
    }).then((v) => v === true);
  };

  /** celebrate({ title, body, action: { label, href } }) — a small "plan drawn" celebration (static under reduced motion). */
  ui.celebrate = function (o) {
    const art = '<svg class="celebrate-art" viewBox="0 0 200 110" aria-hidden="true" focusable="false">' +
      '<path class="draw" d="M14 92h172" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
      '<path class="draw d2" d="M30 92V52h40v40M80 92V30h40v62M130 92V44h40v48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path class="draw d3" d="M50 40l50-24 50 18" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round"/>' +
      '<circle cx="100" cy="16" r="5" fill="currentColor"/></svg>';
    return ui.dialog({
      title: o.title, size: 'sm', cls: 'celebrate', testid: 'celebrate',
      body: html`${raw(art)}${o.body ? html`<p>${o.body}</p>` : ''}`,
      actions: [o.action ? { label: o.action.label, value: 'go', kind: 'primary' } : { label: 'Close', value: null, kind: 'primary' }],
    }).then((v) => { if (v === 'go' && o.action && o.action.href) SD.router.go(o.action.href); return v; });
  };

  // ------------------------------------------------------------ global behaviour (installed once)
  ui.install = function () {
    if (ui._installed) return;
    ui._installed = true;
    U.on(document, 'click', '[data-act="copy-code"]', async (e, b) => {
      const code = b.closest('.codeblock').querySelector('pre code');
      flash(b, await U.copy(code.textContent));
    });
    U.on(document, 'click', '[data-act="copy-cmds"]', async (e, b) => {
      const cmds = U.$$('.t-cmd', b.closest('.terminal-block')).map((c) => c.textContent);
      flash(b, await U.copy(cmds.join('\n')));
    });
    U.on(document, 'click', '[data-copy]', async (e, b) => flash(b, await U.copy(b.dataset.copy)));
    U.on(document, 'click', '[role="tab"]', (e, t) => selectTab(t, false));
    U.on(document, 'keydown', '[role="tab"]', (e, t) => {
      const list = t.closest('[role="tablist"]');
      const tabs = U.$$('[role="tab"]', list);
      const i = tabs.indexOf(t);
      let j = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = tabs.length - 1;
      if (j == null) return;
      e.preventDefault();
      selectTab(tabs[j], true);
    });
  };
  function flash(btn, ok) {
    const label = btn.querySelector('.btn-label');
    const old = label ? label.textContent : null;
    btn.classList.add(ok ? 'is-copied' : 'is-failed');
    if (label) label.textContent = ok ? 'Copied' : 'Copy failed';
    ui.announce(ok ? 'Copied to the clipboard' : 'Copy failed: select the text and copy it by hand');
    setTimeout(() => { btn.classList.remove('is-copied', 'is-failed'); if (label) label.textContent = old; }, 1600);
  }
})(typeof window !== 'undefined' ? window : globalThis);
