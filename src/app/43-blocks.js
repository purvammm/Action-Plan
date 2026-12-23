/* Content blocks (global Blocks). Contract: docs/CONTENT-SCHEMA.md sections 4, 6 and 14.
   Blocks.render(blocks, ctx?, opts?) -> HTML for one md string, one block object or an array of them:
     md, table, callout, diagram, code, example, widget, steps. Objects without `type` are read by shape
     (tabs -> example, code -> code, md -> md), so lab steps can pass { lang, code, run } directly.
     opts: { idPrefix, used } are passed to MD.render so heading ids stay unique on a page (share `used`);
     opts.level: heading level of example titles (default 3).
   Blocks.renderExample(example, ctx?, opts?) -> title, intro, the tabs (ARIA tabs when more than one), after.
   Blocks.renderCode(code, ctx?, opts?) -> one code block or tab: { lang, code, label?, caption?, file?,
     run? | illustrative? (+ output?) }. Toolbar: language, run status, Copy. Real output comes from
     ctx.outputs or COURSE.outputs[run.id] ({ out, exit, ranAt, tools }).
   Blocks.headings(blocks, opts?) -> [{ id, text, level }] with the ids Blocks.render gives (same opts).
   Blocks.hydrate(rootEl, opts?) wires Copy (U.copyText, then App.toast when defined), tabs (arrow keys,
     Home, End), "Show all" for long outputs, and mounts widgets with Widgets.mount(id, el, { preset,
     onEvent }); opts.onWidgetEvent(widgetId, preset, event). Calling it again on the same root is safe.
   Blocks.unmount(rootEl) destroys the widget instances inside rootEl (the router calls it).
   Blocks.commandText(text) -> what Copy copies: commands without "$ " prompts and without output lines.
   Blocks.envLabel(run) -> 'AWS Emulator', 'local bash', 'Python 3.12', 'Java 25', 'Node.js 24' … */
var Blocks = (function () {
  'use strict';

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    return m ? parseInt(m[3], 10) + ' ' + MON[parseInt(m[2], 10) - 1] + ' ' + m[1] : String(s || '');
  }
  var COLLAPSE_AT = 30;
  var seq = 0;
  function nid(p) { seq += 1; return 'blk' + seq + '-' + p; }
  function course() { return typeof COURSE !== 'undefined' && COURSE ? COURSE : null; }
  function hasMD() { return typeof MD !== 'undefined' && MD && typeof MD.render === 'function'; }
  function md(src, ctx, opts) {
    if (src == null || src === '') return '';
    if (hasMD()) return MD.render(String(src), ctx, opts);
    return '<div class="md"><p>' + esc(src) + '</p></div>';
  }
  function inl(src, ctx) {
    if (src == null || src === '') return '';
    return hasMD() && MD.inline ? MD.inline(String(src), ctx) : esc(src);
  }
  function plain(src) {
    if (src == null) return '';
    return hasMD() && MD.text ? MD.text(String(src)) : String(src);
  }
  function hl(code, lang) { return typeof HL !== 'undefined' && HL && HL.highlight ? HL.highlight(code, lang) : esc(code); }
  function langLabel(lang) { return typeof HL !== 'undefined' && HL && HL.label ? HL.label(lang) : String(lang || 'Text'); }
  function fact(key) {
    var C = course();
    if (!C || !C.facts) return undefined;
    var cur = C.facts;
    key.split('.').forEach(function (k) { cur = cur == null ? undefined : cur[k]; });
    return cur && typeof cur === 'object' && 'value' in cur ? cur.value : cur;
  }

  // ------------------------------------------------------------------ small icons (stroke = currentColor)
  var ICO = {
    copy: 'M9 9.5A1.5 1.5 0 0 1 10.5 8h8A1.5 1.5 0 0 1 20 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 9 18.5zM15 8V5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H9',
    file: 'M6 2.8h8.5L19 7.3v13.9H6zM14.2 2.8v4.7H19',
    tip: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z',
    warn: 'M12 3.5l9.5 16.5h-19zM12 10v4.5M12 17.4v.2',
    interview: 'M4 5h16v11H9.5L5 19.5V16H4zM8 9.5h8M8 12.5h5',
    prod: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1',
    note: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5.5M12 7.5v.2',
    cost: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM14.8 8.6c-.6-.9-1.6-1.4-2.8-1.4-1.6 0-2.8.9-2.8 2.1 0 2.9 5.6 1.6 5.6 4.5 0 1.3-1.2 2.2-2.8 2.2-1.2 0-2.3-.6-2.9-1.5M12 5.6v1.6M12 16v1.6',
    sim: 'M4 5h16v11H4zM8 20h8M12 16v4M7.5 12.5l3-3 2.5 2 3.5-3.5'
  };
  function ico(name, cls) {
    return '<svg class="blk-ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="' + ICO[name] + '"/></svg>';
  }

  // ------------------------------------------------------------------ code blocks and example tabs
  function envLabel(run) {
    if (!run || typeof run !== 'object') return '';
    var env = run.env;
    var v;
    var s;
    if (env === 'emulator') s = 'AWS Emulator';
    else if (env === 'bash') s = 'local bash';
    else if (env === 'python') { v = /^(\d+\.\d+)/.exec(String(fact('versions.python') || '')); s = 'Python ' + (v ? v[1] : '3.12'); }
    else if (env === 'java') { v = /^(\d+)/.exec(String(fact('versions.jdk') || '')); s = 'Java ' + (v ? v[1] : '25'); }
    else if (env === 'node') { v = /^v?(\d+)/.exec(String(fact('versions.node') || '')); s = 'Node.js' + (v ? ' ' + v[1] : ''); }
    else s = env ? String(env) : '';
    if (run.emulator && env !== 'emulator') s += ' + AWS Emulator';
    return s;
  }
  function outputFor(run, ctx) {
    if (!run || !run.id) return null;
    var all = ctx && ctx.outputs && typeof ctx.outputs === 'object' ? ctx.outputs : course() && course().outputs;
    var o = all && Object.prototype.hasOwnProperty.call(all, run.id) ? all[run.id] : null;
    return o && typeof o === 'object' && typeof o.out === 'string' ? o : null;
  }
  // Terminal panel: "$ " lines are prompt + command, everything else is output.
  function termLines(text) {
    var lines = String(text).replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n');
    return lines.map(function (l) {
      if (/^\$ /.test(l)) return '<span class="blk-tl blk-tl-cmd"><span class="blk-tp">$ </span><span class="blk-tc">' + esc(l.slice(2)) + '</span></span>';
      return '<span class="blk-tl">' + esc(l) + '</span>';
    });
  }
  function outPanel(text, title, extra, tools, kind) {
    var lines = termLines(text);
    var id = nid('out');
    var many = lines.length > COLLAPSE_AT;
    var body = many ? lines.slice(0, COLLAPSE_AT).join('\n') + '<span class="blk-more-lines" hidden>\n' + lines.slice(COLLAPSE_AT).join('\n') + '</span>' : lines.join('\n');
    return '<div class="blk-out blk-out-' + kind + '">' +
      '<div class="blk-out-head"><span class="blk-out-title">' + esc(title) + '</span>' + (extra || '') + '</div>' +
      '<pre class="blk-term' + (many ? ' is-collapsed' : '') + '" id="' + id + '" tabindex="0" aria-label="' + esc(title) + '"><code>' + body + '</code></pre>' +
      (many ? '<div class="blk-more-row"><button type="button" class="btn btn-sm blk-more" data-blk-more aria-controls="' + id + '" aria-expanded="false" data-lines="' + lines.length + '">Show all ' + lines.length + ' lines</button></div>' : '') +
      (tools ? '<p class="blk-tools">' + esc(tools) + '</p>' : '') + '</div>';
  }
  function exitBadge(out, run) {
    var exit = out.exit;
    var want = run.expectExit;
    if (typeof exit !== 'number' || (exit === 0 && (want === undefined || want === 0))) return '';
    if (exit === 0) return '<span class="badge badge-bad blk-exit">exit code 0 (expected non-zero)</span>';
    var expected = want === 'nonzero' || want === exit;
    return expected ? '<span class="badge badge-muted blk-exit">exit code ' + exit + ' (expected)</span>' : '<span class="badge badge-warn blk-exit">exit code ' + exit + '</span>';
  }
  function renderCode(b, ctx, opts) {
    b = b && typeof b === 'object' ? b : { lang: 'text', code: String(b == null ? '' : b) };
    var lang = String(b.lang || 'text');
    var code = String(b.code == null ? '' : b.code).replace(/\r\n?/g, '\n').replace(/\n+$/, '');
    var status = '';
    var note = '';
    var out = '';
    var run = b.run && typeof b.run === 'object' ? b.run : null;
    if (run) {
      var o = outputFor(run, ctx);
      var env = envLabel(run);
      if (o) {
        status = '<span class="badge badge-ok blk-status">Real output</span><span class="blk-meta">' + esc(env) + (o.ranAt ? ' · ran ' + esc(fmtDate(o.ranAt)) : '') + '</span>';
        out = outPanel(o.out, 'Output', exitBadge(o, run), o.tools, 'real');
      } else {
        status = '<span class="badge badge-warn blk-status">Output not captured yet</span>' + (env ? '<span class="blk-meta">' + esc(env) + '</span>' : '');
        out = '<div class="blk-out blk-out-missing"><p>Output not captured yet.</p></div>';
      }
    } else if (b.illustrative) {
      status = '<span class="badge badge-muted blk-status">Illustrative (not run)</span>';
      note = '<p class="blk-reason"><span class="blk-reason-label">Not run:</span> ' + inl(b.illustrative, ctx) + '</p>';
      if (b.output != null && b.output !== '') out = outPanel(b.output, 'Expected output (not run)', '', '', 'expected');
    } else if (b.file) {
      status = '<span class="badge badge-muted blk-status">File</span>';
    }
    var file = b.file ? '<div class="blk-file">' + ico('file') + '<span class="blk-file-name">' + esc(b.file) + '</span></div>' : '';
    var label = langLabel(lang);
    return '<div class="blk blk-code' + (run ? ' blk-run' : b.illustrative ? ' blk-illustrative' : '') + '" data-lang="' + esc(lang) + '">' + file +
      '<div class="blk-bar"><span class="blk-lang">' + esc(label) + '</span>' + status +
      '<button type="button" class="btn btn-sm btn-ghost blk-copy" data-blk-copy aria-label="Copy ' + esc(b.file ? b.file : label + ' code') + '">' + ico('copy', 'icon') +
      '<span class="blk-copy-label">Copy</span></button></div>' + note +
      '<pre class="blk-pre" tabindex="0" aria-label="' + esc(b.file ? b.file : label + ' code') + '"><code class="hl" data-lang="' + esc(lang) + '">' + hl(code, lang) + '</code></pre>' +
      out + (b.caption ? '<p class="blk-caption">' + inl(b.caption, ctx) + '</p>' : '') + '</div>';
  }

  // What Copy copies: when any line starts with a prompt ("$ " or "PS …> "), only the commands (with their
  // continuation lines and heredoc bodies) are copied, without the prompts; otherwise the whole text.
  function commandText(text) {
    var lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n');
    var prompt = /^(?:\$|PS [^>\n]{0,80}>) /;
    if (!lines.some(function (l) { return prompt.test(l); })) return lines.join('\n');
    var out = [];
    var cont = false;
    var doc = null;
    lines.forEach(function (l) {
      if (doc) { out.push(l); if (l.replace(/^\t+/, '') === doc) doc = null; return; }
      var m = prompt.exec(l);
      if (!m && !cont) return;
      var c = m ? l.slice(m[0].length) : l;
      out.push(c);
      cont = /[\\`]$/.test(c);
      var h = /<<-?\s*(['"]?)([A-Za-z_][\w.-]*)\1/.exec(c);
      if (h) doc = h[2];
    });
    return out.join('\n');
  }

  // ------------------------------------------------------------------ worked examples (tabs)
  function tabLabel(t, i) { return t.label ? String(t.label) : t.file ? String(t.file) : t.lang ? langLabel(t.lang) : 'Variant ' + (i + 1); }
  function renderExample(ex, ctx, opts) {
    ex = ex && typeof ex === 'object' ? ex : {};
    opts = opts || {};
    var level = Math.max(2, Math.min(6, opts.level || 3));
    var id = nid('ex');
    var tabs = Array.isArray(ex.tabs) ? ex.tabs.filter(function (t) { return t && typeof t === 'object'; }) : [];
    var s = '<section class="blk blk-example"' + (ex.title ? ' aria-labelledby="' + id + '-h"' : '') + '>';
    if (ex.title) s += '<h' + level + ' class="blk-example-title" id="' + id + '-h">' + inl(ex.title, ctx) + '</h' + level + '>';
    if (ex.intro) s += '<div class="blk-example-intro">' + md(ex.intro, ctx, opts) + '</div>';
    if (tabs.length === 1) s += renderCode(tabs[0], ctx, opts);
    else if (tabs.length > 1) {
      s += '<div class="blk-tabs" data-blk-tabs><div class="tabs blk-tablist" role="tablist" aria-label="' + esc((ex.title ? plain(ex.title) + ': ' : '') + 'variants') + '">';
      tabs.forEach(function (t, i) {
        s += '<button type="button" class="tab" role="tab" id="' + id + '-t' + i + '" aria-controls="' + id + '-p' + i + '" aria-selected="' + (i === 0 ? 'true' : 'false') +
          '" tabindex="' + (i === 0 ? '0' : '-1') + '">' + esc(tabLabel(t, i)) + '</button>';
      });
      s += '</div>';
      tabs.forEach(function (t, i) {
        s += '<div class="tabpanel blk-tabpanel" role="tabpanel" id="' + id + '-p' + i + '" aria-labelledby="' + id + '-t' + i + '"' + (i ? ' hidden' : '') + '>' +
          '<p class="blk-tabpanel-label">' + esc(tabLabel(t, i)) + '</p>' + renderCode(t, ctx, opts) + '</div>';
      });
      s += '</div>';
    }
    if (ex.after) s += '<div class="blk-example-after">' + md(ex.after, ctx, opts) + '</div>';
    return s + '</section>';
  }

  // ------------------------------------------------------------------ other block types
  function tableHtml(b, ctx) {
    var head = Array.isArray(b.head) ? b.head : [];
    var rows = Array.isArray(b.rows) ? b.rows : [];
    var n = head.length || rows.reduce(function (m, r) { return Math.max(m, Array.isArray(r) ? r.length : 0); }, 0);
    var cap = b.caption ? nid('cap') : '';
    var s = '<div class="blk blk-table">' + (cap ? '<p class="blk-table-cap" id="' + cap + '">' + inl(b.caption, ctx) + '</p>' : '') +
      '<div class="table-wrap" role="region" tabindex="0" ' + (cap ? 'aria-labelledby="' + cap + '"' : 'aria-label="' + esc('Table: ' + head.map(plain).join(', ').slice(0, 90)) + '"') +
      '><table class="tbl"' + (cap ? ' aria-labelledby="' + cap + '"' : '') + '>';
    if (head.length) s += '<thead><tr>' + head.map(function (h) { return '<th scope="col">' + inl(h, ctx) + '</th>'; }).join('') + '</tr></thead>';
    s += '<tbody>' + rows.map(function (r) {
      var cells = Array.isArray(r) ? r.slice(0, n) : [r];
      while (cells.length < n) cells.push('');
      return '<tr>' + cells.map(function (c) { return '<td>' + inl(c == null ? '' : String(c), ctx) + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table></div></div>';
    return s;
  }
  var CALLOUTS = { tip: 'Tip', warn: 'Watch out', interview: 'Interview', prod: 'In production', note: 'Note', cost: 'Cost' };
  function calloutHtml(b, ctx, opts) {
    var kind = CALLOUTS[b.kind] ? b.kind : 'note';
    return '<div class="blk blk-callout blk-callout-' + kind + '" role="note"><p class="blk-callout-head">' + ico(kind) + '<span class="blk-callout-label">' + CALLOUTS[kind] +
      (b.title ? ':' : '') + '</span>' + (b.title ? ' <span class="blk-callout-title">' + inl(b.title, ctx) + '</span>' : '') + '</p>' +
      '<div class="blk-callout-body">' + md(b.md, ctx, opts) + '</div></div>';
  }
  function diagramHtml(b, ctx) {
    var title = plain(b.title);
    var inner = typeof Diagram !== 'undefined' && Diagram && Diagram.render ? Diagram.render(b)
      : '<div class="dg dg-error" role="note"><p>' + esc(title) + (b.desc ? ': ' + esc(plain(b.desc)) : '') + '</p></div>';
    return '<figure class="blk blk-diagram"' + (b.id ? ' id="fig-' + esc(String(b.id).replace(/[^A-Za-z0-9_-]+/g, '-')) + '"' : '') + '>' +
      '<figcaption class="blk-figcap blk-figcap-top">' + (title ? '<span class="blk-figcap-title">' + esc(title) + '</span>' : '') +
      (b.caption ? ' <span class="blk-figcap-text">' + inl(b.caption, ctx) + '</span>' : '') + '</figcaption>' + inner + '</figure>';
  }
  function widgetInfo(id) {
    var C = typeof WidgetCatalog !== 'undefined' && WidgetCatalog && WidgetCatalog.CATALOG;
    return C && Object.prototype.hasOwnProperty.call(C, id) ? C[id] : null;
  }
  function widgetHtml(b, ctx) {
    var id = String(b.widget || '');
    var preset = b.preset != null ? String(b.preset) : '';
    var w = widgetInfo(id);
    var title = w && w.title ? w.title : id || 'Simulator';
    var presetText = w && w.presets && preset && w.presets[preset] ? w.presets[preset] : '';
    var cap = b.caption ? inl(b.caption, ctx) : presetText ? esc(presetText) : '';
    return '<figure class="blk blk-widget-fig"><div class="blk-widget-head">' + ico('sim') + '<span class="blk-widget-title">' + esc(title) + '</span>' +
      (w && w.simulated ? '<span class="badge badge-info blk-sim">Simulation</span>' : '') + '</div>' +
      '<div class="blk-widget" data-widget="' + esc(id) + '"' + (preset ? ' data-preset="' + esc(preset) + '"' : '') + '><p class="blk-widget-fallback">Interactive: ' + esc(title) +
      '. It starts when the page has loaded.</p></div>' + (cap ? '<figcaption class="blk-figcap">' + cap + '</figcaption>' : '') + '</figure>';
  }
  function stepsHtml(b, ctx, opts) {
    var items = Array.isArray(b.items) ? b.items : [];
    var o = Object.assign({}, opts || {}, { tight: true });
    return '<ol class="blk blk-steps">' + items.map(function (it) { return '<li class="blk-step"><div class="blk-step-body">' + md(it, ctx, o) + '</div></li>'; }).join('') + '</ol>';
  }

  // ------------------------------------------------------------------ dispatch
  function typeOf(b) {
    if (b.type) return String(b.type);
    if (Array.isArray(b.tabs)) return 'example';
    if (typeof b.code === 'string') return 'code';
    if (b.md != null) return 'md';
    return '';
  }
  function renderBlock(b, ctx, opts) {
    if (b == null || b === false || b === '') return '';
    if (typeof b !== 'object') return md(String(b), ctx, opts);
    var type = typeOf(b);
    try {
      switch (type) {
        case 'md': return md(b.md, ctx, opts);
        case 'table': return tableHtml(b, ctx);
        case 'callout': return calloutHtml(b, ctx, opts);
        case 'diagram': return diagramHtml(b, ctx);
        case 'code': return renderCode(b, ctx, opts);
        case 'example': return renderExample(b, ctx, opts);
        case 'widget': return widgetHtml(b, ctx);
        case 'steps': return stepsHtml(b, ctx, opts);
        default: return '<div class="blk blk-unknown" role="note">Unknown block type "' + esc(type || '(none)') + '": this part of the page could not be shown.</div>';
      }
    } catch (e) {
      if (typeof console !== 'undefined' && console.error) console.error('Blocks: a ' + type + ' block failed', e);
      return '<div class="blk blk-unknown" role="note">This ' + esc(type) + ' block could not be shown.</div>';
    }
  }
  function withUsed(opts) { var o = Object.assign({}, opts || {}); if (!o.used) o.used = {}; return o; }
  function render(blocks, ctx, opts) {
    var o = withUsed(opts);
    if (Array.isArray(blocks)) return blocks.map(function (b) { return renderBlock(b, ctx, o); }).join('');
    return renderBlock(blocks, ctx, o);
  }
  // The md sources in the order render() passes them to MD (so the heading ids match).
  function mdSources(b, out) {
    if (b == null || b === false || b === '') return;
    if (typeof b !== 'object') { out.push(String(b)); return; }
    var type = typeOf(b);
    if (type === 'md' || type === 'callout') { if (b.md != null && b.md !== '') out.push(String(b.md)); }
    else if (type === 'steps') (b.items || []).forEach(function (it) { if (it != null && it !== '') out.push(String(it)); });
    else if (type === 'example') { if (b.intro) out.push(String(b.intro)); if (b.after) out.push(String(b.after)); }
  }
  function headings(blocks, opts) {
    var o = withUsed(opts);
    var srcs = [];
    (Array.isArray(blocks) ? blocks : [blocks]).forEach(function (b) { mdSources(b, srcs); });
    var res = [];
    if (typeof MD === 'undefined' || !MD || !MD.headings) return res;
    srcs.forEach(function (s) { res = res.concat(MD.headings(s, o)); });
    return res;
  }

  // ------------------------------------------------------------------ hydrate: copy, tabs, long output, widgets
  var instances = [];
  var wiredRoots = typeof WeakSet === 'function' ? new WeakSet() : null;
  function byId(root, id) { return root.querySelector('[id="' + String(id).replace(/["\\]/g, '') + '"]'); }
  function toast(msg, kind) {
    if (typeof App !== 'undefined' && App && typeof App.toast === 'function') { try { App.toast(msg, { kind: kind }); } catch (e) { /* toasts are optional */ } }
  }
  function copyFrom(btn) {
    var box = btn.closest('.blk-code');
    var code = box && box.querySelector('pre.blk-pre code');
    if (!code) return;
    var text = commandText(code.textContent);
    var label = btn.querySelector('.blk-copy-label') || btn;
    function done(ok) {
      label.textContent = ok ? 'Copied' : 'Copy failed';
      clearTimeout(btn.__blkT);
      btn.__blkT = setTimeout(function () { label.textContent = 'Copy'; }, 1600);
      toast(ok ? 'Copied to the clipboard' : 'Could not copy. Select the code and press Ctrl+C.', ok ? 'ok' : 'warn');
    }
    var p;
    try {
      p = typeof U !== 'undefined' && U && U.copyText ? U.copyText(text)
        : navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text) : Promise.reject(new Error('no clipboard'));
    } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).then(function () { done(true); }, function () { done(false); });
  }
  function selectTab(tab, focus) {
    var list = tab.closest('[role="tablist"]');
    var box = tab.closest('.blk-tabs');
    if (!list || !box) return;
    Array.prototype.forEach.call(list.querySelectorAll('[role="tab"]'), function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.setAttribute('tabindex', on ? '0' : '-1');
      var p = byId(box, t.getAttribute('aria-controls'));
      if (p) p.hidden = !on;
    });
    if (focus) tab.focus();
  }
  function toggleMore(btn) {
    var root = btn.closest('.blk-out') || document;
    var pre = byId(root, btn.getAttribute('aria-controls'));
    if (!pre) return;
    var open = btn.getAttribute('aria-expanded') === 'true';
    var rest = pre.querySelector('.blk-more-lines');
    if (rest) rest.hidden = open;
    pre.classList.toggle('is-collapsed', open);
    btn.setAttribute('aria-expanded', open ? 'false' : 'true');
    btn.textContent = open ? 'Show all ' + btn.getAttribute('data-lines') + ' lines' : 'Show fewer lines';
  }
  function onClick(e) {
    if (e.__blk) return;
    var t = e.target && e.target.closest ? e.target.closest('[data-blk-copy], [data-blk-more], .blk-tabs [role="tab"]') : null;
    if (!t || !this.contains(t)) return;
    e.__blk = true;
    if (t.hasAttribute('data-blk-copy')) copyFrom(t);
    else if (t.hasAttribute('data-blk-more')) toggleMore(t);
    else selectTab(t, false);
  }
  function onKey(e) {
    if (e.__blk) return;
    var t = e.target;
    if (!t || !t.getAttribute || t.getAttribute('role') !== 'tab' || !t.closest('.blk-tabs')) return;
    var tabs = Array.prototype.slice.call(t.closest('[role="tablist"]').querySelectorAll('[role="tab"]'));
    var i = tabs.indexOf(t);
    var j = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i - 1 + tabs.length) % tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
    if (j < 0) return;
    e.preventDefault();
    e.__blk = true;
    selectTab(tabs[j], true);
  }
  function markOverflow(root) {
    if (!root || !root.querySelectorAll) return;
    Array.prototype.forEach.call(root.querySelectorAll('.dg-scroll'), function (el) {
      if (!el.classList || typeof el.scrollWidth !== 'number') return;
      var over = el.scrollWidth > el.clientWidth + 1;
      el.classList.toggle('dg-overflow', over);
      // only a drawing that scrolls needs a keyboard stop (arrow keys scroll it)
      if (over) el.setAttribute('tabindex', '0'); else el.removeAttribute('tabindex');
    });
  }
  var resizeWired = false;
  function wireResize() {
    if (resizeWired || typeof window === 'undefined' || !window.addEventListener) return;
    resizeWired = true;
    var t = null;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () { markOverflow(document); }, 150); });
  }
  function hydrate(root, opts) {
    if (!root || !root.querySelectorAll) return;
    opts = opts || {};
    markOverflow(root);
    wireResize();
    var wired = wiredRoots ? wiredRoots.has(root) : root.__blkWired;
    if (!wired) {
      root.addEventListener('click', onClick);
      root.addEventListener('keydown', onKey);
      if (wiredRoots) wiredRoots.add(root); else root.__blkWired = true;
    }
    var els = Array.prototype.slice.call(root.querySelectorAll('.blk-widget[data-widget]'));
    if (root.matches && root.matches('.blk-widget[data-widget]')) els.unshift(root);
    els.forEach(function (el) {
      if (el.getAttribute('data-mounted') === '1' || typeof Widgets === 'undefined' || !Widgets || !Widgets.mount) return;
      var id = el.getAttribute('data-widget');
      var preset = el.getAttribute('data-preset') || undefined;
      el.setAttribute('data-mounted', '1');
      el.innerHTML = '';
      var inst = null;
      try {
        inst = Widgets.mount(id, el, { preset: preset, onEvent: function (ev) { if (typeof opts.onWidgetEvent === 'function') opts.onWidgetEvent(id, preset, ev); } });
      } catch (e) { if (typeof console !== 'undefined' && console.error) console.error(e); }
      instances.push({ el: el, inst: inst });
    });
  }
  function unmount(root) {
    instances = instances.filter(function (x) {
      if (root && x.el !== root && !(root.contains && root.contains(x.el))) return true;
      try { if (x.inst && typeof x.inst.destroy === 'function') x.inst.destroy(); } catch (e) { if (typeof console !== 'undefined' && console.error) console.error(e); }
      x.el.removeAttribute('data-mounted');
      return false;
    });
  }

  return { render: render, renderBlock: renderBlock, renderExample: renderExample, renderCode: renderCode, headings: headings,
    hydrate: hydrate, unmount: unmount, commandText: commandText, envLabel: envLabel, mounted: function () { return instances.length; } };
})();
