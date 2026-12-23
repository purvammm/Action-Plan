/* Diagrams as inline SVG (global Diagram). Contract: docs/CONTENT-SCHEMA.md section 5.
   Diagram.render(spec) -> HTML: <div class="dg"> with a .dg-scroll container (its own horizontal scroll,
   min-width keeps text at 11 px or more), the <svg role="img"> (title + desc via aria-labelledby), a
   visually hidden structural description and a "Text description" <details>. Kinds: grid (default),
   sequence, stack. Every colour comes from CSS classes that use the --d-* tokens (no colour literals in
   the SVG), so both themes work. Invalid specs render an error box; nothing here throws.
   Also: Diagram.validate(spec) -> { errors, warnings }, Diagram.icon(name) -> a standalone 24 px icon,
   Diagram.icons (names), Diagram.text(spec) -> the text description HTML. */
var Diagram = (function () {
  'use strict';

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  function f(n) { return String(Math.round(n * 10) / 10); }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function fill(n, v) { var a = []; for (var i = 0; i < n; i += 1) a.push(v); return a; }
  function isInt(n) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n; }
  function plain(md) {
    if (md == null) return '';
    if (typeof MD !== 'undefined' && MD && typeof MD.text === 'function') { try { return MD.text(String(md)); } catch (e) { /* fall back */ } }
    return String(md).replace(/\{\{[a-z]+:([^}]*)\}\}/g, '$1').replace(/[*`]/g, '').replace(/\s+/g, ' ').trim();
  }
  var seq = 0;

  // ------------------------------------------------------------------ text measurement and wrapping
  // Approximate advance widths (in em) of a system sans-serif font: good enough to wrap labels.
  function cw(c) {
    if (c === ' ') return 0.28;
    if ('il.,:;|!\'`'.indexOf(c) >= 0) return 0.26;
    if ('fjrtI()[]{}-/\\"'.indexOf(c) >= 0) return 0.37;
    if ('mwMW@%'.indexOf(c) >= 0) return 0.86;
    if (c >= 'A' && c <= 'Z') return 0.67;
    if (c >= '0' && c <= '9') return 0.57;
    var k = c.charCodeAt(0);
    if (k > 0x2e7f) return 1;
    return k > 0x7f ? 0.62 : 0.56;
  }
  function tw(s, size, bold) { var w = 0; s = String(s); for (var i = 0; i < s.length; i += 1) w += cw(s[i]); return w * size * (bold ? 1.06 : 1); }
  // Splits one long word at soft points (after - / . _ : , or between camelCase parts), then hard-splits.
  function pieces(word, maxW, size, bold) {
    if (tw(word, size, bold) <= maxW) return [word];
    var out = [];
    var cur = '';
    for (var i = 0; i < word.length; i += 1) {
      var ch = word[i];
      if (cur && /[A-Z]/.test(ch) && /[a-z]/.test(word[i - 1])) { out.push(cur); cur = ''; }
      cur += ch;
      if (/[-/._:,]/.test(ch) && i < word.length - 1) { out.push(cur); cur = ''; }
    }
    if (cur) out.push(cur);
    var res = [];
    out.forEach(function (p) {
      while (p.length > 1 && tw(p, size, bold) > maxW) {
        var k = p.length - 1;
        while (k > 1 && tw(p.slice(0, k), size, bold) > maxW) k -= 1;
        res.push(p.slice(0, k));
        p = p.slice(k);
      }
      res.push(p);
    });
    return res;
  }
  // -> { lines, cut (true when text was shortened with "…"), w (widest line) }
  function wrap(text, maxW, size, maxLines, bold) {
    var words = String(text == null ? '' : text).split(/\s+/).filter(Boolean);
    var toks = [];
    words.forEach(function (w, wi) { pieces(w, maxW, size, bold).forEach(function (p, pi) { toks.push({ t: p, sp: wi > 0 && pi === 0 }); }); });
    var lines = [];
    var cur = '';
    toks.forEach(function (tk) {
      var cand = cur ? cur + (tk.sp ? ' ' : '') + tk.t : tk.t;
      if (!cur || tw(cand, size, bold) <= maxW) cur = cand;
      else { lines.push(cur); cur = tk.t; }
    });
    if (cur) lines.push(cur);
    var cut = false;
    if (lines.length > maxLines) {
      cut = true;
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      while (last.length > 1 && tw(last + '…', size, bold) > maxW) last = last.slice(0, -1);
      lines[maxLines - 1] = last.replace(/[\s\-/.,:;]+$/, '') + '…';
    }
    var w = 0;
    lines.forEach(function (l) { w = Math.max(w, tw(l, size, bold)); });
    return { lines: lines.length ? lines : [''], cut: cut, w: w };
  }
  function textEl(lines, x, y, lh, cls, anchor, full) {
    var s = '<text class="' + cls + '" x="' + f(x) + '" y="' + f(y) + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + '>';
    if (full) s += '<title>' + esc(full) + '</title>';
    lines.forEach(function (l, i) { s += '<tspan x="' + f(x) + '"' + (i ? ' dy="' + lh + '"' : '') + '>' + esc(l) + '</tspan>'; });
    return s + '</text>';
  }

  // ------------------------------------------------------------------ icons (24 x 24, stroke 1.6, neutral glyphs)
  // Parts: "p d" path, "c cx cy r", "e cx cy rx ry", "r x y w h rx". Prefix F = filled with the tile colour
  // (hides what is behind it), D = filled with the icon colour (small dots).
  var ICONS = {
    user: 'c 12 8 3.6|p M5 20.5c0-3.9 3.1-7 7-7s7 3.1 7 7',
    users: 'c 9 8.5 3.2|p M3 20c0-3.4 2.7-6 6-6s6 2.6 6 6|p M15.5 5.6a3 3 0 0 1 0 5.8|p M17.5 14.2c2.1.7 3.5 2.9 3.5 5.8',
    internet: 'c 12 12 9|p M3 12h18|p M12 3c2.6 2.5 4 5.6 4 9s-1.4 6.5-4 9c-2.6-2.5-4-5.6-4-9s1.4-6.5 4-9z',
    laptop: 'r 5 5 14 10 1.5|p M2.5 18.5h19',
    phone: 'r 7 2.5 10 19 2.2|p M10.8 18.5h2.4',
    server: 'r 4 4 16 7 1.5|r 4 13 16 7 1.5|Dc 7.5 7.5 1|Dc 7.5 16.5 1|p M11 7.5h5|p M11 16.5h5',
    instance: 'r 6 6 12 12 2|r 9.5 9.5 5 5 1|p M9.5 2.5v3.5M14.5 2.5v3.5M9.5 18v3.5M14.5 18v3.5M2.5 9.5H6M2.5 14.5H6M18 9.5h3.5M18 14.5h3.5',
    asg: 'Fr 3 10 10 10 2|Fr 7 7 10 10 2|Fr 11 4 10 10 2|p M16 6.8v4.4M13.8 9h4.4',
    lb: 'p M7.4 12H11|p M11 12l7.5-6.5M11 12h7.5M11 12l7.5 6.5|c 5 12 2.4|Fc 19.5 5.5 1.7|Fc 19.5 12 1.7|Fc 19.5 18.5 1.7',
    gateway: 'p M4 21V11a8 8 0 0 1 16 0v10|p M2.5 21h19|p M9 15.5h6M13 13.5l2 2-2 2',
    nat: 'p M4 8h14M15 5l3 3-3 3|p M20 16H6M9 13l-3 3 3 3',
    endpoint: 'p M9 2.5v5M15 2.5v5|p M6.5 7.5h11v3.5a5.5 5.5 0 0 1-11 0z|p M12 16.5v5',
    router: 'c 12 12 8.5|p M7.5 12h9M14.5 10l2 2-2 2M9.5 10l-2 2 2 2|p M12 7.5v9M10 9.5l2-2 2 2M10 14.5l2 2 2-2',
    firewall: 'r 3 5 18 14 1.5|p M3 9.7h18M3 14.3h18M9 5v4.7M15 5v4.7M6 9.7v4.6M12 9.7v4.6M18 9.7v4.6M9 14.3V19M15 14.3V19',
    shield: 'p M12 2.8l7.5 3v5.4c0 4.6-3.1 8.6-7.5 10.2-4.4-1.6-7.5-5.6-7.5-10.2V5.8z|p M8.8 12.2l2.2 2.2 4.4-4.6',
    bucket: 'e 12 6 8 2.6|p M4 6l1.9 13.1A2 2 0 0 0 7.9 21h8.2a2 2 0 0 0 2-1.9L20 6',
    db: 'e 12 5.8 7.5 2.8|p M4.5 5.8v12.4c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V5.8|p M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8',
    table: 'r 3 4.5 18 15 2|p M3 9.5h18M3 14.5h18M9.5 9.5v10',
    cache: 'p M13.5 2.5L5 13.5h6.5l-1 8 8.5-11h-6.5z',
    queue: 'r 2.5 6.5 5 8 1.2|r 9.5 6.5 5 8 1.2|r 16.5 6.5 5 8 1.2|p M4 19h15.5M17.5 17l2 2-2 2',
    topic: 'p M3.5 9.5v5h3.5l7 4.5v-14l-7 4.5z|p M17.5 9a4 4 0 0 1 0 6|p M19.8 6.5a7.5 7.5 0 0 1 0 11',
    bus: 'p M2.5 12h19|p M6.5 4.5v5.3M12 14.2v5.3M17.5 4.5v5.3|Fc 6.5 12 2.2|Fc 12 12 2.2|Fc 17.5 12 2.2',
    stream: 'p M3 7.5c3-2.4 6 2.4 9 0s6-2.4 9 0|p M3 12c3-2.4 6 2.4 9 0s6-2.4 9 0|p M3 16.5c3-2.4 6 2.4 9 0s6-2.4 9 0',
    'function': 'p M14.5 3.5c-2.1-.6-3.7.4-4.1 2.6L8.6 17.9c-.4 2.2-2 3.2-4.1 2.6|p M6.5 9.5h7|p M17 8.5c-1.6 1.9-1.6 5.1 0 7|p M20.5 8.5c1.6 1.9 1.6 5.1 0 7',
    container: 'p M12 2.8l8 4.5v9.4L12 21.2l-8-4.5V7.3z|p M4.2 7.4L12 12l7.8-4.6M12 12v9',
    cluster: 'Fr 3 3 8 8 2|Fr 13 3 8 8 2|Fr 3 13 8 8 2|Fr 13 13 8 8 2',
    api: 'p M8.5 4C6.6 4 6 5 6 6.8v2.4c0 1.4-.8 2.3-2 2.8 1.2.5 2 1.4 2 2.8v2.4C6 19 6.6 20 8.5 20|p M15.5 4c1.9 0 2.5 1 2.5 2.8v2.4c0 1.4.8 2.3 2 2.8-1.2.5-2 1.4-2 2.8v2.4c0 1.8-.6 2.8-2.5 2.8|Dc 12 12 1.2',
    cdn: 'p M12 9V5.3M12 15v3.7M9 12H5.3M15 12h3.7|Fc 12 12 3|c 12 3.5 1.8|c 12 20.5 1.8|c 3.5 12 1.8|c 20.5 12 1.8',
    dns: 'p M12 2.5v19|p M5.5 5.5h10.5l2.5 2.5-2.5 2.5H5.5z|p M18.5 13H8l-2.5 2.5L8 18h10.5z|p M9 21.5h6',
    key: 'c 8 15.5 4.2|p M11 12.5l9-9M16.5 7l2.8 2.8M14.2 9.3l2 2',
    secret: 'r 3 4 18 16 2.5|c 12 12 4|p M12 6.2v1.6M12 16.2v1.6M6.2 12h1.6M16.2 12h1.6|Dc 12 12 1',
    cert: 'r 3 4 18 12.5 1.5|p M6.5 8h11M6.5 11.5h6|p M15 17.4l-.7 4.1 2.2-1.1 2.2 1.1-.7-4.1|Fc 16.5 15 2.8',
    lock: 'r 5 10.5 14 10.5 2.2|p M8 10.5V7.5a4 4 0 0 1 8 0v3|p M12 14.5v2.5',
    'user-pool': 'c 8 8 3.2|p M2.5 19.5c0-3.3 2.5-6 5.5-6s5.5 2.7 5.5 6|p M16 7h5.5M16 11h5.5M16 15h5.5',
    monitor: 'r 3 3.5 18 13 1.8|p M6.5 13l3-3.5 3 2.5 5-5.5|p M9 21h6M12 16.5V21',
    log: 'p M6 2.8h8.5L19 7.3v13.9H6z|p M14.2 2.8v4.7H19|p M9 12h7M9 15h7M9 18h4.5',
    trace: 'p M6.5 7.3l4 3.9M13.8 11.5l3.4-2.4M12.9 14.4l1.7 3.3|Fc 5 6 2|Fc 12 12.5 2|Fc 19 8 2|Fc 15.5 19.5 2',
    alarm: 'p M6 17v-6a6 6 0 0 1 12 0v6l1.5 2h-15z|p M10 21.5a2.2 2.2 0 0 0 4 0|p M12 3v2',
    workflow: 'p M12 2.8l3.6 3.6L12 10 8.4 6.4z|r 2.5 15.5 7 5.5 1.2|r 14.5 15.5 7 5.5 1.2|p M8.4 6.4H6v9.1M15.6 6.4H18v9.1',
    pipeline: 'p M3 7l4 5-4 5M10 7l4 5-4 5M17 7l4 5-4 5',
    repo: 'p M7 7v10M17 9c0 4.5-6.5 3.5-9.4 8.4|c 7 5 2|c 7 19 2|c 17 7 2',
    file: 'p M6 2.8h8.5L19 7.3v13.9H6z|p M14.2 2.8v4.7H19',
    disk: 'c 12 12 9|c 12 12 2.6|p M16.5 6.2a7 7 0 0 1 1.8 2.6',
    backup: 'p M4.5 12a7.5 7.5 0 1 0 2.2-5.3|p M4 3.8v4.4h4.4|p M12 8v4.2l2.8 1.8',
    building: 'p M4.5 21V3.5h9.5V21|p M14 8.5h5.5V21|p M2.5 21h19|p M7.5 7.5h3.5M7.5 11h3.5M7.5 14.5h3.5|Dc 16.8 12 1|Dc 16.8 15.5 1',
    account: 'r 3 5 18 14 2.2|c 8.7 11 2.4|p M5.6 16.6c.6-1.8 1.7-2.8 3.1-2.8s2.5 1 3.1 2.8|p M14.5 10h4M14.5 13.5h4',
    org: 'r 9 2.5 6 5 1.2|r 2.5 16.5 6 5 1.2|r 15.5 16.5 6 5 1.2|p M12 7.5v4.5M5.5 16.5V12h13v4.5',
    region: 'p M12 21.5s-6.8-6-6.8-11.6a6.8 6.8 0 0 1 13.6 0c0 5.6-6.8 11.6-6.8 11.6z|c 12 9.8 2.4',
    mail: 'r 3 5 18 14 2.2|p M3.8 6.4L12 12.8l8.2-6.4',
    cost: 'c 12 12 9|p M14.8 8.6c-.6-.9-1.6-1.4-2.8-1.4-1.6 0-2.8.9-2.8 2.1 0 2.9 5.6 1.6 5.6 4.5 0 1.3-1.2 2.2-2.8 2.2-1.2 0-2.3-.6-2.9-1.5M12 5.6v1.6M12 16v1.6',
    box: 'r 4 4 16 16 3'
  };
  var iconCache = {};
  function iconBody(name) {
    var key = ICONS[name] ? name : 'box';
    if (iconCache[key]) return iconCache[key];
    var html = ICONS[key].split('|').map(function (part) {
      var cls = '';
      if (part[0] === 'F' || part[0] === 'D') { cls = part[0] === 'F' ? ' class="f"' : ' class="d"'; part = part.slice(1); }
      var k = part[0];
      var a = part.slice(2).trim();
      if (k === 'p') return '<path' + cls + ' d="' + a + '"/>';
      var n = a.split(/[\s,]+/);
      if (k === 'c') return '<circle' + cls + ' cx="' + n[0] + '" cy="' + n[1] + '" r="' + n[2] + '"/>';
      if (k === 'e') return '<ellipse' + cls + ' cx="' + n[0] + '" cy="' + n[1] + '" rx="' + n[2] + '" ry="' + n[3] + '"/>';
      if (k === 'r') return '<rect' + cls + ' x="' + n[0] + '" y="' + n[1] + '" width="' + n[2] + '" height="' + n[3] + '"' + (n[4] ? ' rx="' + n[4] + '"' : '') + '/>';
      return '';
    }).join('');
    iconCache[key] = html;
    return html;
  }
  function icon(name) {
    return '<svg class="dg-icon-svg" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><g class="dg-icon">' + iconBody(name) + '</g></svg>';
  }

  // ------------------------------------------------------------------ validation
  var KINDS = { grid: 1, sequence: 1, stack: 1 };
  var GROUP_KINDS = { account: 1, region: 1, az: 1, vpc: 1, 'public': 1, 'private': 1, isolated: 1, onprem: 1, boundary: 1, plain: 1 };
  var TONES = { 'default': 1, accent: 1, muted: 1, ok: 1, bad: 1 };
  var STYLES = { solid: 1, dashed: 1, dotted: 1 };
  var DIRS = { '->': 1, '<->': 1, '--': 1, '<-': 1 };
  function cellIn(a, w, h) { return Array.isArray(a) && a.length === 2 && isInt(a[0]) && isInt(a[1]) && a[0] >= 0 && a[1] >= 0 && a[0] < w && a[1] < h; }
  function validate(spec) {
    var errors = [];
    var warnings = [];
    if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return { errors: ['the diagram is not an object'], warnings: warnings };
    var kind = spec.kind || 'grid';
    if (!spec.id) warnings.push('missing id');
    if (!spec.title) warnings.push('missing title');
    if (!spec.desc) warnings.push('missing desc (the text description for screen readers)');
    if (!KINDS[kind]) { errors.push('unknown diagram kind "' + kind + '" (use grid, sequence or stack)'); return { errors: errors, warnings: warnings }; }
    if (kind === 'grid') {
      var w = spec.w;
      var h = spec.h;
      var okSize = isInt(w) && w > 0 && isInt(h) && h > 0;
      if (!okSize) errors.push('a grid diagram needs w and h (whole numbers of cells)');
      else if (w > 24 || h > 40) errors.push('the grid is too large (' + w + 'x' + h + ')');
      var ids = {};
      var cells = {};
      if (!Array.isArray(spec.nodes) || !spec.nodes.length) errors.push('a grid diagram needs nodes');
      else spec.nodes.forEach(function (n, i) {
        if (!n || typeof n !== 'object') { errors.push('nodes[' + i + '] is not an object'); return; }
        var name = typeof n.id === 'string' && n.id ? n.id : '#' + i;
        if (typeof n.id !== 'string' || !n.id) errors.push('nodes[' + i + '] needs an id');
        else if (ids[n.id]) errors.push('duplicate node id "' + n.id + '"');
        else ids[n.id] = 1;
        if (n.label == null || n.label === '') warnings.push('node "' + name + '" has no label');
        if (okSize && !cellIn(n.at, w, h)) errors.push('node "' + name + '" needs at: [column, row] inside the ' + w + 'x' + h + ' grid');
        else if (okSize) {
          var key = n.at[0] + ',' + n.at[1];
          if (cells[key]) errors.push('nodes "' + cells[key] + '" and "' + name + '" are in the same cell [' + key + ']');
          else cells[key] = name;
        }
        if (n.icon && n.icon !== 'none' && !ICONS[n.icon]) warnings.push('unknown icon "' + n.icon + '" (drawn as box)');
        if (n.tone && !TONES[n.tone]) warnings.push('unknown tone "' + n.tone + '" on node "' + name + '"');
      });
      if (spec.edges != null && !Array.isArray(spec.edges)) errors.push('edges must be an array');
      else (spec.edges || []).forEach(function (e, i) {
        if (!e || typeof e !== 'object') { errors.push('edges[' + i + '] is not an object'); return; }
        if (!ids[e.from] || !ids[e.to]) errors.push('edges[' + i + '] references an unknown node: ' + e.from + ' -> ' + e.to);
        else if (e.from === e.to) warnings.push('edges[' + i + '] connects "' + e.from + '" to itself (not drawn)');
        if (e.style && !STYLES[e.style]) warnings.push('edges[' + i + '] has unknown style "' + e.style + '"');
        if (e.dir && !DIRS[e.dir]) warnings.push('edges[' + i + '] has unknown dir "' + e.dir + '"');
      });
      if (spec.groups != null && !Array.isArray(spec.groups)) errors.push('groups must be an array');
      else (spec.groups || []).forEach(function (g, i) {
        if (!g || typeof g !== 'object') { errors.push('groups[' + i + '] is not an object'); return; }
        if (okSize && !(cellIn(g.from, w, h) && cellIn(g.to, w, h))) errors.push('groups[' + i + '] needs from/to cells inside the grid');
        if (!g.label) warnings.push('groups[' + i + '] has no label');
        if (g.kind && !GROUP_KINDS[g.kind]) warnings.push('groups[' + i + '] has unknown kind "' + g.kind + '" (drawn as plain)');
      });
    } else if (kind === 'sequence') {
      var na = Array.isArray(spec.actors) ? spec.actors.length : 0;
      if (!na) errors.push('a sequence diagram needs actors');
      if (!Array.isArray(spec.steps)) errors.push('a sequence diagram needs steps');
      else spec.steps.forEach(function (s, i) {
        if (!s || typeof s !== 'object') { errors.push('steps[' + i + '] is not an object'); return; }
        if (s.note != null) {
          var at = Array.isArray(s.at) ? s.at : [s.at, s.at];
          if (!(isInt(at[0]) && isInt(at[1]) && at[0] >= 0 && at[1] >= 0 && at[0] < na && at[1] < na)) errors.push('steps[' + i + '] note needs at: an actor index (or [first, last])');
          return;
        }
        if (!(isInt(s.from) && isInt(s.to) && s.from >= 0 && s.to >= 0 && s.from < na && s.to < na)) errors.push('steps[' + i + '] needs from/to actor indexes');
        if (!s.label) warnings.push('steps[' + i + '] has no label');
      });
    } else {
      if (!Array.isArray(spec.columns) || !spec.columns.length) errors.push('a stack diagram needs columns');
      else spec.columns.forEach(function (c, i) {
        if (!c || typeof c !== 'object') { errors.push('columns[' + i + '] is not an object'); return; }
        if (!c.title) warnings.push('columns[' + i + '] has no title');
        if (!Array.isArray(c.layers)) errors.push('columns[' + i + '] needs layers');
        else c.layers.forEach(function (l, j) {
          if (!l || typeof l !== 'object') { errors.push('columns[' + i + '].layers[' + j + '] is not an object'); return; }
          if (!l.label) warnings.push('columns[' + i + '].layers[' + j + '] has no label');
          if (l.owner != null && !(spec.legend && Object.prototype.hasOwnProperty.call(spec.legend, l.owner))) warnings.push('owner "' + l.owner + '" is not in the legend');
        });
      });
    }
    return { errors: errors, warnings: warnings };
  }

  // ------------------------------------------------------------------ grid: layout
  var PAD = 12;
  var CW = 150;        // natural cell width
  var CH = 110;        // natural cell content height (grows with long labels)
  var BS = 8;          // band per nested group on the left, right and bottom
  var INSET = 3;
  var TILE = 44;
  var LLH = 17;        // node label line height (14 px text)
  var SLH = 15;        // sub line height (12 px text)
  var TEXTW = 134;
  function layoutGrid(spec) {
    var Wc = spec.w;
    var Hc = spec.h;
    var groups = (spec.groups || []).map(function (g, i) {
      return { i: i, label: plain(g.label), kind: GROUP_KINDS[g.kind] ? g.kind : 'plain',
        c0: Math.min(g.from[0], g.to[0]), c1: Math.max(g.from[0], g.to[0]), r0: Math.min(g.from[1], g.to[1]), r1: Math.max(g.from[1], g.to[1]) };
    });
    groups.forEach(function (g) {
      g.kL = 0; g.kR = 0; g.kT = 0; g.kB = 0; g.parents = [];
      groups.forEach(function (o) {
        if (o === g) return;
        var same = o.c0 === g.c0 && o.c1 === g.c1 && o.r0 === g.r0 && o.r1 === g.r1;
        if (!(o.c0 <= g.c0 && o.c1 >= g.c1 && o.r0 <= g.r0 && o.r1 >= g.r1 && (!same || o.i < g.i))) return;
        g.parents.push(o);
        if (o.c0 === g.c0) g.kL += 1;
        if (o.c1 === g.c1) g.kR += 1;
        if (o.r0 === g.r0) g.kT += 1;
        if (o.r1 === g.r1) g.kB += 1;
      });
      g.depth = g.parents.length;
    });
    var bL = fill(Wc, 0);
    var bR = fill(Wc, 0);
    var bT = fill(Hc, 0);
    var bB = fill(Hc, 0);
    groups.forEach(function (g) {
      bL[g.c0] = Math.max(bL[g.c0], g.kL + 1); bR[g.c1] = Math.max(bR[g.c1], g.kR + 1);
      bT[g.r0] = Math.max(bT[g.r0], g.kT + 1); bB[g.r1] = Math.max(bB[g.r1], g.kB + 1);
    });
    var colX = [PAD];
    for (var c = 0; c < Wc; c += 1) colX.push(colX[c] + CW + (bL[c] + bR[c]) * BS);
    var bandH = fill(Hc, 22);
    groups.forEach(function (g) {
      g.x0 = colX[g.c0] + INSET + g.kL * BS;
      g.x1 = colX[g.c1 + 1] - INSET - g.kR * BS;
      g.lab = wrap(g.label, g.x1 - g.x0 - 18, 12, 2, true);
      if (g.lab.lines.length > 1) bandH[g.r0] = 36;
    });
    var nodes = spec.nodes.map(function (n) {
      var ic = n.icon && n.icon !== 'none' ? (ICONS[n.icon] ? n.icon : 'box') : null;
      var label = plain(n.label);
      var sub = n.sub != null && n.sub !== '' ? plain(n.sub) : '';
      var lab = wrap(label, ic ? TEXTW : TEXTW - 22, 14, ic ? 2 : 3, true);
      var subL = sub ? wrap(sub, ic ? TEXTW : TEXTW - 22, 12, 2, false) : { lines: [], w: 0 };
      var textH = lab.lines.length * LLH + subL.lines.length * SLH;
      var tw0 = Math.max(lab.w, subL.w);
      return { id: n.id, label: label, sub: sub, icon: ic, tone: TONES[n.tone] ? n.tone : 'default', c: n.at[0], r: n.at[1],
        lab: lab, subL: subL, tw: tw0, h: ic ? TILE + 6 + textH + 4 : textH + 20, bw: ic ? TILE : clamp(tw0 + 24, 84, CW - 12) };
    });
    var maxH = fill(Hc, 0);
    var hasIcon = fill(Hc, false);
    nodes.forEach(function (n) { maxH[n.r] = Math.max(maxH[n.r], n.h); if (n.icon) hasIcon[n.r] = true; });
    var rowY = [PAD];
    for (var r = 0; r < Hc; r += 1) rowY.push(rowY[r] + Math.max(CH, maxH[r] + 28) + bT[r] * bandH[r] + bB[r] * BS);
    groups.forEach(function (g) {
      g.y0 = rowY[g.r0] + INSET + g.kT * bandH[g.r0];
      g.y1 = rowY[g.r1 + 1] - INSET - g.kB * BS;
    });
    nodes.forEach(function (n) {
      var cl = colX[n.c] + bL[n.c] * BS;
      var cr = colX[n.c + 1] - bR[n.c] * BS;
      var ct = rowY[n.r] + bT[n.r] * bandH[n.r];
      var cb = rowY[n.r + 1] - bB[n.r] * BS;
      var rowTop = ct + (cb - ct - maxH[n.r]) / 2;
      n.cx = (cl + cr) / 2;
      if (n.icon) {
        n.top = rowTop; n.axis = rowTop + TILE / 2; n.bot = rowTop + n.h;
        n.L = { x: n.cx - TILE / 2, y: n.axis }; n.R = { x: n.cx + TILE / 2, y: n.axis };
        n.T = { x: n.cx, y: n.top }; n.B = { x: n.cx, y: n.bot };
        var half = Math.max(TILE / 2, n.tw / 2) + 2;
        n.boxes = [{ x0: n.cx - TILE / 2, x1: n.cx + TILE / 2, y0: n.top, y1: n.top + TILE }, { x0: n.cx - half, x1: n.cx + half, y0: n.top + TILE, y1: n.bot }];
      } else {
        n.axis = hasIcon[n.r] ? rowTop + TILE / 2 : (ct + cb) / 2;
        n.top = n.axis - n.h / 2; n.bot = n.axis + n.h / 2;
        n.L = { x: n.cx - n.bw / 2, y: n.axis }; n.R = { x: n.cx + n.bw / 2, y: n.axis };
        n.T = { x: n.cx, y: n.top }; n.B = { x: n.cx, y: n.bot };
        n.boxes = [{ x0: n.cx - n.bw / 2, x1: n.cx + n.bw / 2, y0: n.top, y1: n.bot }];
      }
      n.x0 = Math.min.apply(null, n.boxes.map(function (b) { return b.x0; }));
      n.x1 = Math.max.apply(null, n.boxes.map(function (b) { return b.x1; }));
    });
    return { Wc: Wc, Hc: Hc, groups: groups, nodes: nodes, colX: colX, rowY: rowY, W: colX[Wc] + PAD, H: rowY[Hc] + PAD };
  }

  // ------------------------------------------------------------------ grid: edge routing
  // Candidates: straight, L-shapes, Z-shapes through the gutters between columns or rows, and U-shapes
  // around nodes in the way. The cheapest wins: crossing a node costs most, then overlapping an earlier
  // edge, then bends and length.
  function P(x, y) { return { x: x, y: y }; }
  function hitBox(p, q, b, pad) {
    var x0 = Math.min(p.x, q.x); var x1 = Math.max(p.x, q.x); var y0 = Math.min(p.y, q.y); var y1 = Math.max(p.y, q.y);
    return x0 < b.x1 + pad && x1 > b.x0 - pad && y0 < b.y1 + pad && y1 > b.y0 - pad;
  }
  function overlaps(p, q, s) {
    if (Math.abs(p.y - q.y) < 0.5 && Math.abs(s.a.y - s.b.y) < 0.5 && Math.abs(p.y - s.a.y) < 4) {
      return Math.min(Math.max(p.x, q.x), Math.max(s.a.x, s.b.x)) - Math.max(Math.min(p.x, q.x), Math.min(s.a.x, s.b.x)) > 6;
    }
    if (Math.abs(p.x - q.x) < 0.5 && Math.abs(s.a.x - s.b.x) < 0.5 && Math.abs(p.x - s.a.x) < 4) {
      return Math.min(Math.max(p.y, q.y), Math.max(s.a.y, s.b.y)) - Math.max(Math.min(p.y, q.y), Math.min(s.a.y, s.b.y)) > 6;
    }
    return false;
  }
  function clean(pts) {
    var out = [];
    pts.forEach(function (p) {
      var l = out[out.length - 1];
      if (l && Math.abs(l.x - p.x) < 0.5 && Math.abs(l.y - p.y) < 0.5) return;
      out.push(p);
    });
    for (var i = out.length - 2; i > 0; i -= 1) {
      var a = out[i - 1]; var b = out[i]; var c = out[i + 1];
      if ((Math.abs(a.x - b.x) < 0.5 && Math.abs(b.x - c.x) < 0.5) || (Math.abs(a.y - b.y) < 0.5 && Math.abs(b.y - c.y) < 0.5)) out.splice(i, 1);
    }
    return out;
  }
  function candidates(L, a, b) {
    var C = [];
    var right = b.c > a.c;
    var down = b.r > a.r;
    var sa = right ? a.R : a.L;
    var sb = right ? b.L : b.R;
    var va = down ? a.B : a.T;
    var vb = down ? b.T : b.B;
    var inRow = function (r, k) { return L.nodes.filter(function (n) { return n.r === r; }).map(k); };
    var inCol = function (c, k) { return L.nodes.filter(function (n) { return n.c === c; }).map(k); };
    if (a.r === b.r) {
      C.push([right ? a.R : a.L, right ? b.L : b.R]);
      var yUp = Math.max(L.rowY[a.r] + 2, Math.min.apply(null, inRow(a.r, function (n) { return n.top; })) - 10);
      var yDn = Math.min(L.rowY[a.r + 1] - 2, Math.max.apply(null, inRow(a.r, function (n) { return n.bot; })) + 10);
      C.push([a.T, P(a.cx, yUp), P(b.cx, yUp), b.T]);
      C.push([a.B, P(a.cx, yDn), P(b.cx, yDn), b.B]);
    } else if (a.c === b.c) {
      C.push([down ? a.B : a.T, down ? b.T : b.B]);
      var xL = Math.max(L.colX[a.c] + 2, Math.min.apply(null, inCol(a.c, function (n) { return n.x0; })) - 10);
      var xR = Math.min(L.colX[a.c + 1] - 2, Math.max.apply(null, inCol(a.c, function (n) { return n.x1; })) + 10);
      C.push([a.L, P(xL, a.axis), P(xL, b.axis), b.L]);
      C.push([a.R, P(xR, a.axis), P(xR, b.axis), b.R]);
    } else {
      C.push([sa, P(vb.x, sa.y), vb]);
      C.push([va, P(va.x, sb.y), sb]);
      var c0 = Math.min(a.c, b.c); var c1 = Math.max(a.c, b.c);
      for (var k = c0 + 1; k <= c1; k += 1) C.push([sa, P(L.colX[k], sa.y), P(L.colX[k], sb.y), sb]);
      var r0 = Math.min(a.r, b.r); var r1 = Math.max(a.r, b.r);
      for (var j = r0 + 1; j <= r1; j += 1) C.push([va, P(va.x, L.rowY[j]), P(vb.x, L.rowY[j]), vb]);
    }
    return C.map(clean).filter(function (p) { return p.length >= 2; });
  }
  function routeCost(L, pts, a, b, placed) {
    var s = 0;
    var len = 0;
    for (var i = 0; i < pts.length - 1; i += 1) {
      var p = pts[i]; var q = pts[i + 1];
      len += Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
      for (var k = 0; k < L.nodes.length; k += 1) {
        var n = L.nodes[k];
        if ((n === a && i === 0) || (n === b && i === pts.length - 2)) continue;
        var pad = n === a || n === b ? -1 : 4;
        for (var m = 0; m < n.boxes.length; m += 1) if (hitBox(p, q, n.boxes[m], pad)) { s += 1000; break; }
      }
      for (var t = 0; t < placed.length; t += 1) if (overlaps(p, q, placed[t])) s += 150;
    }
    return s + (pts.length - 2) * 30 + len * 0.05;
  }
  function pathD(pts) {
    var d = 'M' + f(pts[0].x) + ' ' + f(pts[0].y);
    for (var i = 1; i < pts.length; i += 1) {
      var p = pts[i];
      if (i < pts.length - 1) {
        var a = pts[i - 1]; var c = pts[i + 1];
        var la = Math.abs(p.x - a.x) + Math.abs(p.y - a.y);
        var lc = Math.abs(c.x - p.x) + Math.abs(c.y - p.y);
        var r = Math.min(8, la / 2, lc / 2);
        var s1 = P(p.x + Math.sign(a.x - p.x) * r, p.y + Math.sign(a.y - p.y) * r);
        var s2 = P(p.x + Math.sign(c.x - p.x) * r, p.y + Math.sign(c.y - p.y) * r);
        d += ' L' + f(s1.x) + ' ' + f(s1.y) + ' Q' + f(p.x) + ' ' + f(p.y) + ' ' + f(s2.x) + ' ' + f(s2.y);
      } else d += ' L' + f(p.x) + ' ' + f(p.y);
    }
    return d;
  }

  // ------------------------------------------------------------------ grid: drawing
  var TONE_WORDS = { accent: ' (highlighted)', muted: ' (dimmed)', ok: ' (marked as working)', bad: ' (marked as a problem)' };
  function edgeWords(e, A, B) {
    var a = esc(A.label); var b = esc(B.label);
    var dir = DIRS[e.dir] ? e.dir : '->';
    var s = dir === '<->' ? 'Between ' + a + ' and ' + b + ' (both directions)' : dir === '--' ? a + ' linked with ' + b : dir === '<-' ? b + ' to ' + a : a + ' to ' + b;
    if (e.label) s += ': ' + esc(plain(e.label));
    if (e.style === 'dashed' || e.style === 'dotted') s += ' (' + e.style + ' line)';
    return s;
  }
  function gridText(spec, L) {
    var byId = {};
    L.nodes.forEach(function (n) { byId[n.id] = n; });
    var s = '';
    if (L.groups.length) {
      s += '<p class="dg-text-h">Areas</p><ul>' + L.groups.map(function (g) {
        var inside = L.nodes.filter(function (n) { return n.c >= g.c0 && n.c <= g.c1 && n.r >= g.r0 && n.r <= g.r1; }).map(function (n) { return n.label; });
        var parent = g.parents.slice().sort(function (x, y) { return y.depth - x.depth; })[0];
        return '<li>' + esc(g.label || 'Area') + (parent ? ', inside ' + esc(parent.label) : '') + ': ' + (inside.length ? esc(inside.join(', ')) : 'nothing drawn inside') + '</li>';
      }).join('') + '</ul>';
    }
    s += '<p class="dg-text-h">Items</p><ul>' + L.nodes.map(function (n) {
      return '<li>' + esc(n.label) + (n.sub ? ' (' + esc(n.sub) + ')' : '') + (TONE_WORDS[n.tone] || '') + '</li>';
    }).join('') + '</ul>';
    var edges = (spec.edges || []).filter(function (e) { return byId[e.from] && byId[e.to] && e.from !== e.to; });
    if (edges.length) s += '<p class="dg-text-h">Connections</p><ul>' + edges.map(function (e) { return '<li>' + edgeWords(e, byId[e.from], byId[e.to]) + '</li>'; }).join('') + '</ul>';
    return s;
  }
  function nodeSvg(n) {
    var s = '<g class="dg-node dg-tone-' + n.tone + (n.icon ? '' : ' dg-boxnode') + '">';
    var ty;
    if (n.icon) {
      s += '<rect class="dg-tile" x="' + f(n.cx - TILE / 2) + '" y="' + f(n.top) + '" width="' + TILE + '" height="' + TILE + '" rx="11"/>';
      s += '<g class="dg-icon" transform="translate(' + f(n.cx - 12) + ' ' + f(n.top + 10) + ')">' + iconBody(n.icon) + '</g>';
      ty = n.top + TILE + 6 + 13;
    } else {
      s += '<rect class="dg-tile" x="' + f(n.cx - n.bw / 2) + '" y="' + f(n.top) + '" width="' + f(n.bw) + '" height="' + f(n.h) + '" rx="10"/>';
      ty = n.top + 10 + 13;
    }
    s += textEl(n.lab.lines, n.cx, ty, LLH, 'dg-label', 'middle', n.lab.cut ? n.label : '');
    if (n.subL.lines.length) s += textEl(n.subL.lines, n.cx, ty + (n.lab.lines.length - 1) * LLH + SLH + 1, SLH, 'dg-sub', 'middle', n.subL.cut ? n.sub : '');
    if (n.tone === 'ok' || n.tone === 'bad') {
      var bx = n.icon ? n.cx + TILE / 2 - 3 : n.cx + n.bw / 2 - 4;
      var by = n.top + 3;
      s += '<g class="dg-mark dg-mark-' + n.tone + '"><circle cx="' + f(bx) + '" cy="' + f(by) + '" r="7.5"/><path d="' +
        (n.tone === 'ok' ? 'M' + f(bx - 3.4) + ' ' + f(by + 0.2) + 'l2.3 2.3 4.4-4.6' : 'M' + f(bx - 2.7) + ' ' + f(by - 2.7) + 'l5.4 5.4m0-5.4l-5.4 5.4') + '"/></g>';
    }
    return s + '</g>';
  }
  function renderGrid(spec, uid) {
    var L = layoutGrid(spec);
    var byId = {};
    L.nodes.forEach(function (n) { byId[n.id] = n; });
    var body = '';
    L.groups.slice().sort(function (a, b) { return a.depth - b.depth || a.i - b.i; }).forEach(function (g) {
      body += '<g class="dg-group dg-g-' + g.kind + '"><rect class="dg-grect" x="' + f(g.x0) + '" y="' + f(g.y0) + '" width="' + f(Math.max(10, g.x1 - g.x0)) +
        '" height="' + f(Math.max(10, g.y1 - g.y0)) + '" rx="12"/>' + textEl(g.lab.lines, g.x0 + 10, g.y0 + 15, 14, 'dg-glabel', null, g.lab.cut ? g.label : '') + '</g>';
    });
    var placed = [];
    var lines = '';
    var chips = '';
    (spec.edges || []).forEach(function (e) {
      var a = byId[e.from]; var b = byId[e.to];
      if (!a || !b || a === b) return;
      var best = null; var bestCost = Infinity;
      candidates(L, a, b).forEach(function (pts) { var c = routeCost(L, pts, a, b, placed); if (c < bestCost) { bestCost = c; best = pts; } });
      if (!best) return;
      for (var i = 0; i < best.length - 1; i += 1) placed.push({ a: best[i], b: best[i + 1] });
      var dir = DIRS[e.dir] ? e.dir : '->';
      var style = STYLES[e.style] ? e.style : 'solid';
      var mk = (dir === '->' || dir === '<->' ? ' marker-end="url(#' + uid + '-ah)"' : '') + (dir === '<->' || dir === '<-' ? ' marker-start="url(#' + uid + '-at)"' : '');
      lines += '<path class="dg-edge dg-edge-' + style + '" d="' + pathD(best) + '"' + mk + '/>';
      if (e.label) {
        var li = 0; var ll = -1;
        for (var k = 0; k < best.length - 1; k += 1) { var sl = Math.abs(best[k].x - best[k + 1].x) + Math.abs(best[k].y - best[k + 1].y); if (sl > ll) { ll = sl; li = k; } }
        var mx = (best[li].x + best[li + 1].x) / 2; var my = (best[li].y + best[li + 1].y) / 2;
        var lab = wrap(plain(e.label), Math.max(70, Math.min(120, ll - 14)), 12, 2, false);
        var cwid = lab.w + 12; var chh = lab.lines.length * 14 + 6;
        chips += '<g class="dg-elabel-g"><rect class="dg-chip" x="' + f(mx - cwid / 2) + '" y="' + f(my - chh / 2) + '" width="' + f(cwid) + '" height="' + f(chh) + '" rx="6"/>' +
          textEl(lab.lines, mx, my - chh / 2 + 3 + 11, 14, 'dg-elabel', 'middle', lab.cut ? plain(e.label) : '') + '</g>';
      }
    });
    body += lines;
    L.nodes.forEach(function (n) { body += nodeSvg(n); });
    body += chips;
    var defs = '<defs><marker id="' + uid + '-ah" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">' +
      '<path class="dg-ah" d="M0.6 1L9 5L0.6 9Z"/></marker><marker id="' + uid + '-at" viewBox="0 0 10 10" refX="1.4" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">' +
      '<path class="dg-ah" d="M9.4 1L1 5L9.4 9Z"/></marker></defs>';
    return { w: L.W, h: L.H, defs: defs, body: body, text: gridText(spec, L) };
  }

  // ------------------------------------------------------------------ sequence
  function renderSequence(spec, uid) {
    var actors = spec.actors.map(function (a) {
      return a && typeof a === 'object' ? { label: plain(a.label || a.name || ''), sub: a.sub ? plain(a.sub) : '' } : { label: plain(a), sub: '' };
    });
    var n = actors.length;
    var steps = spec.steps.filter(function (s) { return s && typeof s === 'object'; });
    var gap = fill(Math.max(0, n - 1), 150);
    steps.forEach(function (s) {
      if (s.note != null) return;
      var a = Math.min(s.from, s.to); var b = Math.max(s.from, s.to);
      var lw = tw(plain(s.label), 12);
      if (b - a === 1) gap[a] = clamp(Math.max(gap[a], lw + 56), 150, 270);
      else if (a === b && a < n - 1) gap[a] = clamp(Math.max(gap[a], lw + 76), 150, 270);
    });
    var headW = actors.map(function (a, i) {
      var avail = Math.min(i > 0 ? gap[i - 1] : 170, i < n - 1 ? gap[i] : 170) - 14;
      a.lab = wrap(a.label, avail - 16, 13, 2, true);
      a.subL = a.sub ? wrap(a.sub, avail - 16, 12, 1, false) : null;
      a.bw = clamp(Math.max(a.lab.w, a.subL ? a.subL.w : 0) + 24, 84, avail);
      return a.bw;
    });
    var x = [];
    var cur = PAD + Math.max(70, headW[0] / 2 + 2);
    for (var i = 0; i < n; i += 1) { x.push(cur); if (i < n - 1) cur += gap[i]; }
    var selfLast = steps.some(function (s) { return s.note == null && s.from === n - 1 && s.to === n - 1; });
    var W = x[n - 1] + Math.max(70, headW[n - 1] / 2 + 2, selfLast ? 160 : 0) + PAD;
    var headH = 0;
    actors.forEach(function (a) { headH = Math.max(headH, a.lab.lines.length * 16 + (a.subL ? 14 : 0) + 16); });
    var head = '';
    actors.forEach(function (a, k) {
      head += '<g class="dg-actor"><rect class="dg-tile" x="' + f(x[k] - a.bw / 2) + '" y="' + PAD + '" width="' + f(a.bw) + '" height="' + headH + '" rx="10"/>';
      var bl = PAD + (headH - (a.lab.lines.length * 16 + (a.subL ? 14 : 0))) / 2 + 12;
      head += textEl(a.lab.lines, x[k], bl, 16, 'dg-label dg-actor-label', 'middle', a.lab.cut ? a.label : '');
      if (a.subL) head += textEl(a.subL.lines, x[k], bl + (a.lab.lines.length - 1) * 16 + 15, 14, 'dg-sub', 'middle', '');
      head += '</g>';
    });
    var y = PAD + headH + 22;
    var num = 0;
    var body = '';
    var text = '';
    steps.forEach(function (s) {
      if (s.note != null) {
        var at = Array.isArray(s.at) ? s.at : [s.at, s.at];
        var a0 = Math.min(at[0], at[1]); var a1 = Math.max(at[0], at[1]);
        var x0 = clamp(x[a0] - (a0 === a1 ? 72 : 64), PAD, W - PAD - 60); var x1 = clamp(x[a1] + (a0 === a1 ? 72 : 64), x0 + 60, W - PAD);
        var nt = wrap(plain(s.note), x1 - x0 - 20, 12, 5, false);
        var nh = nt.lines.length * 15 + 14;
        body += '<g class="dg-note-g"><rect class="dg-note" x="' + f(x0) + '" y="' + f(y) + '" width="' + f(x1 - x0) + '" height="' + f(nh) + '" rx="8"/>' +
          textEl(nt.lines, (x0 + x1) / 2, y + 7 + 12, 15, 'dg-note-text', 'middle', nt.cut ? plain(s.note) : '') + '</g>';
        text += '<li>Note' + (a0 === a1 ? ' at ' + esc(actors[a0].label) : ' across ' + esc(actors[a0].label) + ' to ' + esc(actors[a1].label)) + ': ' + esc(plain(s.note)) + '</li>';
        y += nh + 16;
        return;
      }
      num += 1;
      var xa = x[s.from]; var xb = x[s.to];
      var self = s.from === s.to;
      var dirn = self ? 1 : xb > xa ? 1 : -1;
      var style = STYLES[s.style] ? s.style : 'solid';
      var label = plain(s.label);
      var avail = self ? (s.from < n - 1 ? gap[s.from] : 160) - 40 : Math.abs(xb - xa) - 40;
      var lt = wrap(label, Math.max(80, avail), 12, 3, false);
      var ay = y + lt.lines.length * 15 + 8;
      var lx = self ? xa + 22 : (xa + xb) / 2 + dirn * 8;
      body += textEl(lt.lines, lx, y + 11, 15, 'dg-elabel dg-step-label', self ? 'start' : 'middle', lt.cut ? label : '');
      if (self) {
        body += '<path class="dg-edge dg-edge-' + style + '" d="M' + f(xa + 23) + ' ' + f(ay) + ' H' + f(xa + 50) + ' V' + f(ay + 18) + ' H' + f(xa + 4) + '" marker-end="url(#' + uid + '-ah)"/>';
      } else {
        body += '<path class="dg-edge dg-edge-' + style + '" d="M' + f(xa + dirn * 23) + ' ' + f(ay) + ' H' + f(xb - dirn * 2) + '" marker-end="url(#' + uid + '-ah)"/>';
      }
      body += '<g class="dg-num"><circle cx="' + f(xa + dirn * 13) + '" cy="' + f(ay) + '" r="9.5"/>' +
        '<text class="dg-num-text" x="' + f(xa + dirn * 13) + '" y="' + f(ay + 4) + '" text-anchor="middle">' + num + '</text></g>';
      text += '<li>Step ' + num + ': ' + esc(actors[s.from].label) + (self ? ' to itself' : ' to ' + esc(actors[s.to].label)) + (label ? ': ' + esc(label) : '') +
        (style !== 'solid' ? ' (' + style + ' arrow)' : '') + '</li>';
      y = ay + (self ? 18 : 0) + 20;
    });
    var lifeEnd = y + 2;
    var lifes = '';
    x.forEach(function (xi) { lifes += '<path class="dg-life" d="M' + f(xi) + ' ' + f(PAD + headH) + ' V' + f(lifeEnd) + '"/>'; });
    var defs = '<defs><marker id="' + uid + '-ah" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">' +
      '<path class="dg-ah" d="M0.6 1L9 5L0.6 9Z"/></marker></defs>';
    return { w: W, h: lifeEnd + PAD, defs: defs, body: lifes + head + body,
      text: '<p class="dg-text-h">Participants</p><ul>' + actors.map(function (a) { return '<li>' + esc(a.label) + (a.sub ? ' (' + esc(a.sub) + ')' : '') + '</li>'; }).join('') +
        '</ul>' + (text ? '<p class="dg-text-h">In order</p><ul>' + text + '</ul>' : '') };
  }

  // ------------------------------------------------------------------ stack (the stacked-blocks motif)
  var PATS = ['hatch', 'solid', 'dots', 'cross', 'lines'];
  var PAT_WORDS = { hatch: 'striped', solid: 'solid', dots: 'dotted', cross: 'cross-hatched', lines: 'lined' };
  var OWN_COLS = ['customer', 'aws', 'o1', 'o2', 'o3'];
  function patternDef(id, pat, col) {
    var bg = function (s) { return '<rect class="dg-pbg dg-ob-' + col + '" width="' + s + '" height="' + s + '"/>'; };
    if (pat === 'hatch') return '<pattern id="' + id + '" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' + bg(7) + '<rect class="dg-pfg" width="2.6" height="7"/></pattern>';
    if (pat === 'dots') return '<pattern id="' + id + '" width="6" height="6" patternUnits="userSpaceOnUse">' + bg(6) + '<circle class="dg-pfg" cx="3" cy="3" r="1.4"/></pattern>';
    if (pat === 'cross') return '<pattern id="' + id + '" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' + bg(7) + '<rect class="dg-pfg" y="2.7" width="7" height="1.6"/><rect class="dg-pfg" x="2.7" width="1.6" height="7"/></pattern>';
    if (pat === 'lines') return '<pattern id="' + id + '" width="6" height="5" patternUnits="userSpaceOnUse">' + bg(6) + '<rect class="dg-pfg" width="6" height="1.8"/></pattern>';
    return '';
  }
  function strip(x, y, h, w, fillAttr, cls) {
    var r = Math.min(7, h / 2);
    return '<path class="dg-strip ' + cls + '"' + fillAttr + ' d="M' + f(x + r) + ' ' + f(y) + 'H' + f(x + w) + 'V' + f(y + h) + 'H' + f(x + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + f(x) + ' ' + f(y + h - r) +
      'V' + f(y + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + f(x + r) + ' ' + f(y) + 'Z"/>';
  }
  function renderStack(spec, uid) {
    var cols = spec.columns;
    var legend = spec.legend && typeof spec.legend === 'object' ? spec.legend : {};
    var owners = Object.keys(legend);
    cols.forEach(function (c) { (c.layers || []).forEach(function (l) { var o = l && l.owner != null ? String(l.owner) : ''; if (o && owners.indexOf(o) < 0) owners.push(o); }); });
    var st = {};
    var usedIdx = {};
    owners.forEach(function (o) { if (o === 'customer' || o === 'aws') { var k = o === 'customer' ? 0 : 1; st[o] = k; usedIdx[k] = 1; } });
    var nextIdx = 0;
    owners.forEach(function (o) { if (st[o] === undefined) { while (usedIdx[nextIdx]) nextIdx += 1; st[o] = nextIdx; usedIdx[nextIdx] = 1; } });
    function ownLabel(o) { return legend[o] != null ? plain(legend[o]) : o ? o.charAt(0).toUpperCase() + o.slice(1) : 'Unassigned'; }
    function styleOf(o) { var k = st[o] === undefined ? 4 : st[o] % 5; return { pat: PATS[k], col: OWN_COLS[k], id: uid + '-p' + k }; }
    var m = cols.length;
    var colW = m <= 2 ? 200 : m === 3 ? 172 : 150;
    var GX = 18;
    var W = Math.max(PAD * 2 + m * colW + (m - 1) * GX, 260);
    var x0 = (W - (m * colW + (m - 1) * GX)) / 2;
    var titles = cols.map(function (c) { return wrap(plain(c.title), colW - 8, 14, 2, true); });
    var titleH = Math.max.apply(null, titles.map(function (t) { return t.lines.length; })) * 18;
    var Lmax = Math.max.apply(null, cols.map(function (c) { return (c.layers || []).length; }).concat([1]));
    var cells = cols.map(function (c) {
      var ls = c.layers || [];
      var off = Lmax - ls.length;
      return fill(Lmax, null).map(function (z, t) {
        var l = ls[t - off];
        if (!l) return null;
        return { l: l, lab: wrap(plain(l.label), colW - 36, 13, 3, false), sub: l.sub ? wrap(plain(l.sub), colW - 36, 12, 2, false) : null, owner: l.owner != null ? String(l.owner) : '' };
      });
    });
    var rowH = fill(Lmax, 40);
    cells.forEach(function (col) { col.forEach(function (cell, t) { if (cell) rowH[t] = Math.max(rowH[t], cell.lab.lines.length * 16 + (cell.sub ? cell.sub.lines.length * 14 : 0) + 20); }); });
    var y0 = PAD + titleH + 10;
    var body = '';
    var defs = '';
    var madePat = {};
    owners.forEach(function (o) { var s = styleOf(o); if (!madePat[s.id]) { madePat[s.id] = 1; defs += patternDef(s.id, s.pat, s.col); } });
    cols.forEach(function (c, ci) {
      var cx = x0 + ci * (colW + GX);
      body += textEl(titles[ci].lines, cx + colW / 2, PAD + 14, 18, 'dg-col-title', 'middle', titles[ci].cut ? plain(c.title) : '');
      var yy = y0;
      cells[ci].forEach(function (cell, t) {
        var bh = rowH[t] - 6;
        if (cell) {
          var s = styleOf(cell.owner);
          body += '<g class="dg-layer dg-ow-' + s.col + '"><rect class="dg-block" x="' + f(cx) + '" y="' + f(yy) + '" width="' + colW + '" height="' + f(bh) + '" rx="7"/>' +
            strip(cx, yy, bh, 12, s.pat === 'solid' ? '' : ' fill="url(#' + s.id + ')"', s.pat === 'solid' ? 'dg-ob-' + s.col : 'dg-strip-pat');
          var by = yy + (bh - (cell.lab.lines.length * 16 + (cell.sub ? cell.sub.lines.length * 14 : 0))) / 2 + 12;
          body += textEl(cell.lab.lines, cx + 12 + (colW - 12) / 2, by, 16, 'dg-block-label', 'middle', cell.lab.cut ? plain(cell.l.label) : '');
          if (cell.sub) body += textEl(cell.sub.lines, cx + 12 + (colW - 12) / 2, by + cell.lab.lines.length * 16 - 2, 14, 'dg-sub', 'middle', '');
          body += '</g>';
        }
        yy += rowH[t];
      });
    });
    var gy = y0 + rowH.reduce(function (a, b) { return a + b; }, 0) - 2;
    body += '<path class="dg-ground" d="M' + f(x0 - 6) + ' ' + f(gy) + 'H' + f(x0 + m * colW + (m - 1) * GX + 6) + '"/>';
    var lx = PAD; var ly = gy + 18; var leg = '';
    owners.forEach(function (o) {
      var s = styleOf(o);
      var lab = ownLabel(o);
      var iw = 30 + 8 + tw(lab, 13) + 22;
      if (lx > PAD && lx + iw > W - PAD) { lx = PAD; ly += 26; }
      leg += '<g class="dg-legend-item dg-ow-' + s.col + '"><rect class="dg-block" x="' + f(lx) + '" y="' + f(ly) + '" width="30" height="18" rx="4"/>' +
        strip(lx, ly, 18, 10, s.pat === 'solid' ? '' : ' fill="url(#' + s.id + ')"', s.pat === 'solid' ? 'dg-ob-' + s.col : 'dg-strip-pat') +
        '<text class="dg-legend-text" x="' + f(lx + 38) + '" y="' + f(ly + 13.5) + '">' + esc(lab) + '</text></g>';
      lx += iw;
    });
    var H = (owners.length ? ly + 18 : gy) + PAD + 4;
    var text = '<p class="dg-text-h">Columns (top layer first)</p><ul>' + cols.map(function (c) {
      return '<li>' + esc(plain(c.title)) + ': ' + (c.layers || []).map(function (l) { return esc(plain(l.label)) + (l.owner != null ? ' (' + esc(ownLabel(String(l.owner))) + ')' : ''); }).join('; ') + '</li>';
    }).join('') + '</ul>';
    if (owners.length) text += '<p>Legend: ' + owners.map(function (o) { return esc(ownLabel(o)) + ' (' + PAT_WORDS[styleOf(o).pat] + ' blocks)'; }).join(', ') + '.</p>';
    return { w: W, h: H, defs: defs ? '<defs>' + defs + '</defs>' : '', body: '<g class="dg-legend">' + leg + '</g>' + body, text: text };
  }

  // ------------------------------------------------------------------ public API
  function errorBox(spec, errors) {
    var id = spec && typeof spec === 'object' && spec.id ? String(spec.id) : '';
    var title = spec && typeof spec === 'object' && spec.title ? plain(spec.title) : '';
    var desc = spec && typeof spec === 'object' && spec.desc ? plain(spec.desc) : '';
    return '<div class="dg dg-error" role="note"><p class="dg-error-head"><strong>This diagram could not be drawn</strong>' + (id ? ' (' + esc(id) + ')' : '') + '.</p>' +
      '<ul class="dg-error-list">' + errors.slice(0, 6).map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>' +
      (title || desc ? '<p class="dg-error-desc">' + esc(title) + (title && desc ? ': ' : '') + esc(desc) + '</p>' : '') + '</div>';
  }
  function build(spec) {
    var kind = spec.kind || 'grid';
    seq += 1;
    var uid = 'dg' + seq + (spec.id ? '-' + String(spec.id).replace(/[^A-Za-z0-9_-]+/g, '-').slice(0, 40) : '');
    var r = kind === 'sequence' ? renderSequence(spec, uid) : kind === 'stack' ? renderStack(spec, uid) : renderGrid(spec, uid);
    return { kind: kind, uid: uid, r: r };
  }
  function render(spec) {
    try {
      var v = validate(spec);
      if (v.errors.length) return errorBox(spec, v.errors);
      var b = build(spec);
      var r = b.r;
      var uid = b.uid;
      var W = Math.ceil(r.w);
      var H = Math.ceil(r.h);
      var title = plain(spec.title) || 'Diagram';
      var desc = plain(spec.desc);
      var svg = '<svg class="dg-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-labelledby="' + uid + '-t' +
        (desc ? ' ' + uid + '-d' : '') + '" focusable="false" style="min-width:' + Math.ceil(W * 11 / 12) + 'px;max-width:' + W + 'px">' +
        '<title id="' + uid + '-t">' + esc(title) + '</title>' + (desc ? '<desc id="' + uid + '-d">' + esc(desc) + '</desc>' : '') + r.defs + r.body + '</svg>';
      return '<div class="dg dg-' + b.kind + '" data-diagram="' + esc(spec.id || '') + '">' +
        '<div class="dg-scroll" tabindex="0" role="group" aria-label="' + esc('Diagram: ' + title) + '">' + svg + '</div>' +
        '<p class="dg-hint" aria-hidden="true">Swipe or scroll sideways to see the whole diagram.</p>' +
        '<div class="visually-hidden">' + r.text + '</div>' +
        '<details class="dg-details"><summary>Text description</summary><div class="dg-text">' + (desc ? '<p>' + esc(desc) + '</p>' : '') + r.text + '</div></details></div>';
    } catch (e) {
      if (typeof console !== 'undefined' && console.error) console.error('Diagram.render failed', e);
      return errorBox(spec, ['unexpected problem: ' + String(e && e.message || e)]);
    }
  }
  function text(spec) {
    try {
      if (validate(spec).errors.length) return '';
      return build(spec).r.text;
    } catch (e) { return ''; }
  }

  return { render: render, validate: validate, text: text, icon: icon, icons: Object.keys(ICONS),
    groupKinds: Object.keys(GROUP_KINDS), tones: Object.keys(TONES), wrap: wrap, textWidth: tw };
})();
