/* Markdown subset renderer (global MD). Contract: docs/CONTENT-SCHEMA.md sections 3 and 14.
   Content is data, not HTML: every character of the source is escaped and only the subset below
   becomes markup.
     Blocks:  paragraphs, ### / #### headings (with ids), - and 1. lists (nesting by indentation),
              GitHub pipe tables, fenced code (highlighted by HL), > quotes, --- rules.
     Inline:  **bold**, *italic*, `code`, [text](https://…) (new tab), [text](#/…) (internal),
              backslash escapes, hard breaks (two trailing spaces or a trailing backslash).
     Tokens:  {{price:id}} {{cost:expr}} {{fact:key}} {{lesson:id}} {{term:name}} {{kbd:Ctrl+K}}
   API:
     MD.render(md, ctx?, opts?) -> '<div class="md">…</div>'
          opts: { idPrefix: 'm03-l2' (heading ids "<prefix>-<slug>", default "h"),
                  used: {} (share between calls so ids stay unique on one page),
                  tight: true (a single paragraph is returned without <p>) }
     MD.inline(md, ctx?) -> html without block elements (for one-line fields)
     MD.text(md) -> plain text on one line (search index, aria labels)
     MD.headings(md, opts?) -> [{ id, text, level }] with the same ids MD.render gives
     MD.courseContext() -> a ctx that reads COURSE directly
   ctx (App.mdContext()) may provide any of these; a missing function falls back to COURSE:
     price(id)  -> price record { usd, unit, label, region, checked, url }   (or a trusted HTML string)
     cost(expr) -> { usd, ids } as Tokens.evalCost returns                    (or a number, or HTML string)
     fact(key)  -> a value, or { value, checked, src }
     lesson(id) -> { num, title, href? } (a lesson object works)             (or a trusted HTML string)
     term(name) -> { term, def }                                              (or a trusted HTML string)
     link(hash) -> href for an internal route (optional rewrite)
   Without ctx (MD.render(md)), tokens read COURSE (facts, modules, glossary) directly when it is loaded,
   with the same links and source notes; opts.plain: true renders them as plain text instead.
   Unknown tokens render visibly as "[unknown …]"; nothing here throws on bad input. */
var MD = (function () {
  'use strict';

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var PUNCT = '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~';
  var TOKEN_AT = /\{\{([a-z][a-z-]*):([^{}]*)\}\}/y;
  var KINDS = { price: 1, cost: 1, fact: 1, lesson: 1, term: 1, kbd: 1 };
  var ID_RE = /[a-z][a-z0-9.\-]*[a-z0-9]|[a-z]/g;
  // A small "opens elsewhere" arrow as SVG (text arrows are missing from some fonts).
  var EXT_ICON = '<svg class="md-ext-icon" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true" focusable="false"><path d="M4.5 2.5h5v5M9.5 2.5L3 9"/></svg>';

  function course() { return typeof COURSE !== 'undefined' && COURSE ? COURSE : null; }
  function lib() { return typeof Tokens !== 'undefined' && Tokens ? Tokens : null; }
  function hl() { return typeof HL !== 'undefined' && HL ? HL : null; }

  function fmtDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    if (!m) return String(s || '');
    return parseInt(m[3], 10) + ' ' + MON[parseInt(m[2], 10) - 1] + ' ' + m[1];
  }
  function formatUsd(v) {
    var T = lib();
    if (T && T.formatUsd) return T.formatUsd(v);
    return typeof v === 'number' && isFinite(v) ? 'USD ' + v : 'USD ?';
  }
  function defaultRegion() { var C = course(); return (C && C.facts && C.facts.region) || 'ap-south-1'; }
  function isHttps(u) { return typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/i.test(u); }

  // ------------------------------------------------------------------ source preparation
  function indentOf(line) { var m = /^ */.exec(line); return m[0].length; }
  function prepare(src) {
    var s = String(src == null ? '' : src).replace(/\r\n?/g, '\n');
    var lines = s.split('\n').map(function (l) {
      var m = /^[ \t]+/.exec(l);
      return m ? m[0].replace(/\t/g, '    ') + l.slice(m[0].length) : l;
    });
    // Template literals often start with a newline and carry the code's indentation: remove the
    // common indentation, but only when the first line is blank or indented itself (so a nested
    // list such as "- a\n  - b" keeps its structure).
    if (lines.length && (!lines[0].trim() || /^ /.test(lines[0]))) {
      var min = Infinity;
      lines.forEach(function (l) { if (l.trim()) min = Math.min(min, indentOf(l)); });
      if (isFinite(min) && min > 0) lines = lines.map(function (l) { return l.slice(Math.min(min, indentOf(l))); });
    }
    return lines;
  }

  // ------------------------------------------------------------------ block parser
  var FENCE_RE = /^( {0,3})(`{3,}|~{3,})[ \t]*([^\s`]*)[^`]*$/;
  var HEAD_RE = /^ {0,3}(#{1,6})[ \t]+(.*?)[ \t]*$/;
  var HR_RE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
  var QUOTE_RE = /^ {0,3}> ?/;
  var LIST_RE = /^( *)([-*+]|\d{1,9}[.)])(?:([ \t]+)(.*))?$/;
  var SEP_RE = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;

  function isBlank(l) { return !l || !l.trim(); }

  function splitCells(line) {
    var s = line.trim();
    var cells = [];
    var cur = '';
    var i = 0;
    if (s[0] === '|') i = 1;
    var end = s.length;
    if (end > i && s[end - 1] === '|' && s[end - 2] !== '\\') end -= 1;
    while (i < end) {
      var c = s[i];
      if (c === '\\' && s[i + 1] === '|') { cur += '|'; i += 2; continue; }
      if (c === '\\' && i + 1 < end) { cur += c + s[i + 1]; i += 2; continue; }
      if (c === '`') {
        var run = countRun(s, i, '`');
        var close = findBacktickClose(s, i + run, run, end);
        if (close >= 0) { cur += s.slice(i, close + run); i = close + run; continue; }
        cur += s.slice(i, i + run); i += run; continue;
      }
      if (c === '|') { cells.push(cur.trim()); cur = ''; i += 1; continue; }
      cur += c; i += 1;
    }
    cells.push(cur.trim());
    return cells;
  }
  function hasPipe(line) { return /(^|[^\\])\|/.test(line); }
  function tableStart(lines, i) {
    if (i + 1 >= lines.length || !hasPipe(lines[i]) || !SEP_RE.test(lines[i + 1])) return false;
    var head = splitCells(lines[i]);
    var sep = splitCells(lines[i + 1]);
    return head.length === sep.length && head.length > 0;
  }
  function listItemInfo(line) {
    var m = LIST_RE.exec(line);
    if (!m) return null;
    if (m[3] === undefined && m[0].trim() !== m[2]) return null;
    var ordered = /\d/.test(m[2]);
    return { indent: m[1].length, marker: m[2], ordered: ordered, num: ordered ? parseInt(m[2], 10) : 1,
      content: m[4] || '', contentIndent: m[1].length + m[2].length + Math.min((m[3] || ' ').length, 4) };
  }
  // Can this line interrupt a paragraph?
  function startsBlock(lines, i) {
    var l = lines[i];
    if (FENCE_RE.test(l) || HEAD_RE.test(l) || QUOTE_RE.test(l) || HR_RE.test(l)) return true;
    if (tableStart(lines, i)) return true;
    var li = listItemInfo(l);
    if (li && li.content.trim() && (!li.ordered || li.num === 1)) return true;
    return false;
  }

  function parseLines(lines) {
    var out = [];
    var i = 0;
    var n = lines.length;
    while (i < n) {
      var line = lines[i];
      if (isBlank(line)) { i += 1; continue; }
      var m = FENCE_RE.exec(line);
      if (m) {
        var fch = m[2][0];
        var flen = m[2].length;
        var ind = m[1].length;
        var body = [];
        i += 1;
        while (i < n) {
          var cm = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(lines[i]);
          if (cm && cm[1][0] === fch && cm[1].length >= flen) { i += 1; break; }
          body.push(ind ? lines[i].slice(Math.min(ind, indentOf(lines[i]))) : lines[i]);
          i += 1;
        }
        out.push({ t: 'code', lang: m[3].replace(/^\{\.?|\}$/g, '').toLowerCase(), code: body.join('\n') });
        continue;
      }
      m = HEAD_RE.exec(line);
      if (m && m[2].replace(/[ \t]+#+$/, '').replace(/^#+$/, '').trim()) {
        out.push({ t: 'h', level: m[1].length <= 3 ? 3 : 4, src: m[2].replace(/[ \t]+#+$/, '') });
        i += 1;
        continue;
      }
      if (HR_RE.test(line)) { out.push({ t: 'hr' }); i += 1; continue; }
      if (QUOTE_RE.test(line)) {
        var q = [];
        while (i < n && !isBlank(lines[i])) {
          if (QUOTE_RE.test(lines[i])) q.push(lines[i].replace(QUOTE_RE, ''));
          else if (q.length && !startsBlock(lines, i)) q.push(lines[i]);
          else break;
          i += 1;
        }
        out.push({ t: 'quote', children: parseLines(q) });
        continue;
      }
      if (tableStart(lines, i)) {
        var head = splitCells(lines[i]);
        var align = splitCells(lines[i + 1]).map(function (c) {
          var l = c[0] === ':';
          var r = c[c.length - 1] === ':';
          return l && r ? 'center' : r ? 'right' : l ? 'left' : '';
        });
        var rows = [];
        i += 2;
        while (i < n && !isBlank(lines[i]) && hasPipe(lines[i])) {
          var cells = splitCells(lines[i]);
          while (cells.length < head.length) cells.push('');
          rows.push(cells.slice(0, head.length));
          i += 1;
        }
        out.push({ t: 'table', head: head, align: align, rows: rows });
        continue;
      }
      var li = listItemInfo(line);
      if (li) {
        var res = parseList(lines, i, li);
        out.push(res.node);
        i = res.next;
        continue;
      }
      var buf = [line];
      i += 1;
      while (i < n && !isBlank(lines[i]) && !startsBlock(lines, i)) { buf.push(lines[i]); i += 1; }
      out.push({ t: 'p', src: buf.map(function (l) { return l.replace(/^ +/, ''); }).join('\n') });
    }
    return out;
  }

  function parseList(lines, i, first) {
    var base = first.indent;
    var items = [];
    var cur = null;
    var loose = false;
    var n = lines.length;
    var prevBlank = false;
    while (i < n) {
      var line = lines[i];
      if (isBlank(line)) {
        var j = i + 1;
        while (j < n && isBlank(lines[j])) j += 1;
        if (j >= n) { i = j; break; }
        var nx = listItemInfo(lines[j]);
        var nind = indentOf(lines[j]);
        if (nx && nx.indent >= base && nx.indent <= base + 1 && nx.ordered === first.ordered) { loose = true; i = j; prevBlank = true; continue; }
        if (cur && nind > base) { for (var k = i; k < j; k += 1) cur.lines.push(''); i = j; prevBlank = true; continue; }
        break;
      }
      var info = listItemInfo(line);
      if (info && info.indent >= base && info.indent <= base + 1) {
        if (info.ordered !== first.ordered) break;
        cur = { lines: [info.content], contentIndent: info.contentIndent };
        items.push(cur);
        prevBlank = false;
        i += 1;
        continue;
      }
      var ind = indentOf(line);
      if (cur && ind > base) {
        cur.lines.push(line.slice(Math.min(ind, cur.contentIndent)));
        prevBlank = false;
        i += 1;
        continue;
      }
      if (cur && !prevBlank && !startsBlock(lines, i) && !info) {
        cur.lines.push(line.replace(/^ +/, ''));
        i += 1;
        continue;
      }
      break;
    }
    var node = { t: 'list', ordered: first.ordered, start: first.num, loose: loose, items: items.map(function (it) {
      return { children: parseLines(it.lines) };
    }) };
    return { node: node, next: i };
  }

  // ------------------------------------------------------------------ inline parser
  function countRun(s, i, ch) { var j = i; while (s[j] === ch) j += 1; return j - i; }
  function findBacktickClose(s, from, run, end) {
    var lim = end === undefined ? s.length : end;
    var j = from;
    while (j < lim) {
      if (s[j] === '`') {
        var r = countRun(s, j, '`');
        if (r === run) return j;
        j += r;
      } else j += 1;
    }
    return -1;
  }
  function tokenAt(s, i) {
    TOKEN_AT.lastIndex = i;
    var m = TOKEN_AT.exec(s);
    return m && m.index === i ? m : null;
  }
  function parseLinkAt(s, i) {
    var depth = 0;
    var j = i;
    for (; j < s.length; j += 1) {
      var c = s[j];
      if (c === '\\') { j += 1; continue; }
      if (c === '`') { var r = countRun(s, j, '`'); var cl = findBacktickClose(s, j + r, r); if (cl >= 0) { j = cl + r - 1; continue; } j += r - 1; continue; }
      if (c === '[') depth += 1;
      else if (c === ']') { depth -= 1; if (depth === 0) break; }
    }
    if (j >= s.length || s[j + 1] !== '(') return null;
    var k = j + 2;
    var pd = 0;
    for (; k < s.length; k += 1) {
      var ch = s[k];
      if (ch === '\\') { k += 1; continue; }
      if (ch === '\n') return null;
      if (ch === '(') pd += 1;
      else if (ch === ')') { if (pd === 0) break; pd -= 1; }
    }
    if (k >= s.length) return null;
    var inside = s.slice(j + 2, k).trim();
    var url = inside;
    var title = '';
    var tm = /^(\S+)\s+"([^"]*)"$/.exec(inside);
    if (tm) { url = tm[1]; title = tm[2]; }
    if (/^<[^<>]*>$/.test(url)) url = url.slice(1, -1);
    if (!url || /\s/.test(url)) return null;
    return { text: s.slice(i + 1, j), href: url, title: title, end: k + 1 };
  }
  function findEmphClose(s, from, d) {
    var j = from;
    while (j < s.length) {
      var c = s[j];
      if (c === '\\') { j += 2; continue; }
      if (c === '`') { var r0 = countRun(s, j, '`'); var cl = findBacktickClose(s, j + r0, r0); j = cl >= 0 ? cl + r0 : j + r0; continue; }
      if (c === '{' && s[j + 1] === '{') { var tk = tokenAt(s, j); if (tk) { j += tk[0].length; continue; } }
      if (c === '[') { var lk = parseLinkAt(s, j); if (lk) { j = lk.end; continue; } }
      if (c === '*') {
        // d = 1 (em), 2 (strong) or 3 (strong + em). A closing run uses its first stars, so an
        // enclosing delimiter can close with the rest of the run ("*a **b***").
        var r = countRun(s, j, '*');
        var prev = s[j - 1];
        var canClose = j > from && prev !== undefined && !/\s/.test(prev);
        var nx = s[j + r];
        var canOpen = nx !== undefined && !/\s/.test(nx);
        if (canClose && r >= d) return j;
        if (canOpen && !canClose) {
          // a nested opener: skip to its closer
          var inner = r >= 2 && d !== 2 ? 2 : 1;
          var sc = findEmphClose(s, j + inner, inner);
          if (sc >= 0) { j = sc + inner; continue; }
        } else if (canOpen && canClose && r === 1 && d === 2) {
          var ec = findEmphClose(s, j + 1, 1);
          if (ec >= 0) { j = ec + 1; continue; }
        }
        j += r;
        continue;
      }
      j += 1;
    }
    return -1;
  }

  function parseInline(s, inLink) {
    var out = [];
    var buf = '';
    var i = 0;
    var n = s.length;
    function flush() { if (buf) { out.push({ t: 'text', v: buf }); buf = ''; } }
    while (i < n) {
      var c = s[i];
      if (c === '\\' && i + 1 < n) {
        var nx = s[i + 1];
        if (nx === '\n') { flush(); out.push({ t: 'br' }); i += 2; while (s[i] === ' ') i += 1; continue; }
        if (PUNCT.indexOf(nx) >= 0) { buf += nx; i += 2; continue; }
        buf += c;
        i += 1;
        continue;
      }
      if (c === '`') {
        var run = countRun(s, i, '`');
        var close = findBacktickClose(s, i + run, run);
        if (close >= 0) {
          flush();
          var code = s.slice(i + run, close).replace(/\n/g, ' ');
          if (code.length > 2 && code[0] === ' ' && code[code.length - 1] === ' ' && code.trim()) code = code.slice(1, -1);
          out.push({ t: 'code', v: code });
          i = close + run;
          continue;
        }
        buf += s.slice(i, i + run);
        i += run;
        continue;
      }
      if (c === '{' && s[i + 1] === '{') {
        var tm = tokenAt(s, i);
        if (tm) { flush(); out.push({ t: 'token', kind: tm[1], arg: tm[2].trim(), raw: tm[0] }); i += tm[0].length; continue; }
      }
      if (c === '[' && !inLink) {
        var link = parseLinkAt(s, i);
        if (link) { flush(); out.push({ t: 'link', href: link.href, title: link.title, c: parseInline(link.text, true) }); i = link.end; continue; }
      }
      if (c === '*') {
        var r = countRun(s, i, '*');
        var next = s[i + r];
        if (next !== undefined && !/\s/.test(next)) {
          if (r >= 3) {
            var cl3 = findEmphClose(s, i + 3, 3);
            if (cl3 >= 0) { flush(); out.push({ t: 'strong', c: [{ t: 'em', c: parseInline(s.slice(i + 3, cl3), inLink) }] }); i = cl3 + 3; continue; }
          }
          if (r >= 2) {
            var cl2 = findEmphClose(s, i + 2, 2);
            if (cl2 >= 0) { flush(); out.push({ t: 'strong', c: parseInline(s.slice(i + 2, cl2), inLink) }); i = cl2 + 2; continue; }
            buf += s.slice(i, i + r - 1);
            i += r - 1;
            continue;
          }
          var cl1 = findEmphClose(s, i + 1, 1);
          if (cl1 >= 0) { flush(); out.push({ t: 'em', c: parseInline(s.slice(i + 1, cl1), inLink) }); i = cl1 + 1; continue; }
        }
        buf += s.slice(i, i + r);
        i += r;
        continue;
      }
      if (c === '\n') {
        if (/ {2,}$/.test(buf)) { buf = buf.replace(/ +$/, ''); flush(); out.push({ t: 'br' }); }
        else { buf = buf.replace(/ +$/, '') + ' '; }
        i += 1;
        while (s[i] === ' ') i += 1;
        continue;
      }
      buf += c;
      i += 1;
    }
    flush();
    return out;
  }

  // ------------------------------------------------------------------ data lookups (ctx first, then COURSE)
  function lookupPrice(id, ctx) {
    if (ctx && typeof ctx.price === 'function') {
      try { var r = ctx.price(id); if (r != null) return r; } catch (e) { /* fall through to COURSE */ }
    }
    var C = course();
    return C && C.facts && C.facts.prices ? C.facts.prices[id] : undefined;
  }
  function computeCost(expr, ctx) {
    if (ctx && typeof ctx.cost === 'function') {
      try { var r = ctx.cost(expr); if (r != null) return r; } catch (e) { return { error: String(e && e.message || e) }; }
    }
    var T = lib();
    if (!T || !T.evalCost) return { error: 'cost expressions need src/lib/tokens.js' };
    var table = {};
    (expr.match(ID_RE) || []).forEach(function (id) { var p = lookupPrice(id, ctx); if (p && typeof p === 'object') table[id] = p; });
    try { return T.evalCost(expr, table); } catch (e) { return { error: String(e && e.message || e) }; }
  }
  function lookupFact(key, ctx) {
    var v;
    if (ctx && typeof ctx.fact === 'function') { try { v = ctx.fact(key); } catch (e) { v = undefined; } }
    if (v === undefined) {
      var C = course();
      var T = lib();
      if (C && C.facts) v = T && T.getFact ? T.getFact(C.facts, key) : undefined;
    }
    return v;
  }
  function findLesson(id, ctx) {
    if (ctx && typeof ctx.lesson === 'function') { try { var r = ctx.lesson(id); if (r) return r; } catch (e) { /* COURSE */ } }
    var C = course();
    if (!C || !C.modules) return null;
    for (var i = 0; i < C.modules.length; i += 1) {
      var ls = C.modules[i].lessons || [];
      for (var j = 0; j < ls.length; j += 1) if (ls[j] && ls[j].id === id) return ls[j];
    }
    return null;
  }
  var termIndex = null;
  var termIndexFor = null;
  var termIndexLen = -1;
  function findTerm(name, ctx) {
    if (ctx && typeof ctx.term === 'function') { try { var r = ctx.term(name); if (r) return r; } catch (e) { /* COURSE */ } }
    var C = course();
    if (!C || !C.glossary || !C.glossary.length) return null;
    if (termIndexFor !== C.glossary || termIndexLen !== C.glossary.length) {
      termIndex = {};
      C.glossary.forEach(function (g) {
        if (!g || !g.term) return;
        var k = String(g.term).toLowerCase();
        if (!termIndex[k]) termIndex[k] = g;
        (g.aka || []).forEach(function (a) { var ak = String(a).toLowerCase(); if (!termIndex[ak]) termIndex[ak] = g; });
      });
      termIndexFor = C.glossary;
      termIndexLen = C.glossary.length;
    }
    return termIndex[String(name).toLowerCase()] || null;
  }
  function lessonHref(id, lesson) {
    if (lesson && typeof lesson.href === 'string') return lesson.href;
    var m = /^(m\d+)-l(\d+)$/.exec(id);
    return m ? '#/learn/' + m[1] + '/l' + m[2] : '#/learn';
  }
  function routeHref(hash, ctx) {
    if (ctx && typeof ctx.link === 'function') {
      try { var r = ctx.link(hash); if (typeof r === 'string' && r) return r; } catch (e) { /* keep hash */ }
    }
    return hash;
  }
  function displayValue(x) {
    if (Array.isArray(x)) return x.map(displayValue).join(', ');
    if (typeof x === 'number') return Math.abs(x) >= 10000 && x % 1 === 0 ? x.toLocaleString('en-GB') : String(x);
    if (typeof x === 'boolean') return x ? 'yes' : 'no';
    if (x && typeof x === 'object') return 'value' in x ? displayValue(x.value) : JSON.stringify(x);
    return String(x);
  }
  function splitKeys(arg) {
    if (arg === '+') return ['+'];
    return arg.split(/\+(?!$)/).map(function (k) { return k.trim(); }).filter(function (k) { return k; });
  }

  // ------------------------------------------------------------------ token rendering
  // mode: 'rich' (HTML with links), 'plain' (escaped text, no links) or 'text' (raw text)
  function unknown(label, mode, title) {
    var t = '[unknown ' + label + ']';
    if (mode === 'text') return t;
    return '<span class="md-unknown"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + esc(t) + '</span>';
  }
  function out(str, mode) { return mode === 'text' ? str : esc(str); }

  function renderToken(tok, ctx, mode) {
    var kind = tok.kind;
    var arg = tok.arg;
    if (!KINDS[kind]) {
      if (kind === 'resolve') return out(tok.raw, mode);
      return unknown('token: ' + tok.raw, mode);
    }
    try {
      if (kind === 'kbd') {
        var keys = splitKeys(arg);
        if (!keys.length) return unknown('kbd', mode);
        if (mode === 'text') return keys.join('+');
        return '<span class="md-keys">' + keys.map(function (k) { return '<kbd class="kbd">' + esc(k) + '</kbd>'; }).join('<span class="md-keys-plus">+</span>') + '</span>';
      }
      if (kind === 'price') return priceToken(arg, ctx, mode);
      if (kind === 'cost') return costToken(arg, ctx, mode);
      if (kind === 'fact') return factToken(arg, ctx, mode);
      if (kind === 'lesson') return lessonToken(arg, ctx, mode);
      if (kind === 'term') return termToken(arg, ctx, mode);
    } catch (e) {
      return unknown(kind + ': ' + arg, mode, String(e && e.message || e));
    }
    return unknown(kind + ': ' + arg, mode);
  }

  function priceToken(id, ctx, mode) {
    var p = lookupPrice(id, ctx);
    if (typeof p === 'string') return mode === 'rich' ? p : out(p.replace(/<[^>]*>/g, ''), mode);
    if (!p || typeof p !== 'object' || typeof p.usd !== 'number') return unknown('price: ' + id, mode);
    var amount = formatUsd(p.usd) + (p.unit ? ' ' + p.unit : '');
    if (mode !== 'rich') return out(amount, mode);
    var note = '(' + (p.region || defaultRegion()) + (p.checked ? ', checked ' + fmtDate(p.checked) : '') + ')';
    var label = p.label || id;
    var src = isHttps(p.url)
      ? '<a class="md-src" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer" title="' + esc('Official pricing page: ' + label) + '">' + esc(note) +
        '<span class="visually-hidden"> source: ' + esc(label) + ' pricing page (opens in a new tab)</span></a>'
      : '<span class="md-src">' + esc(note) + '</span>';
    return '<span class="md-price" data-price="' + esc(id) + '">' + esc(amount) + ' ' + src + '</span>';
  }

  function costToken(expr, ctx, mode) {
    var res = computeCost(expr, ctx);
    if (typeof res === 'string') return mode === 'rich' ? res : out(res.replace(/<[^>]*>/g, ''), mode);
    if (typeof res === 'number') res = { usd: res, ids: [] };
    if (!res || res.error || typeof res.usd !== 'number' || !isFinite(res.usd)) return unknown('cost: ' + expr, mode, res && res.error);
    var amount = formatUsd(res.usd);
    if (mode !== 'rich') return out(amount, mode);
    var used = [];
    (res.ids || []).forEach(function (id) { var p = lookupPrice(id, ctx); if (p && typeof p === 'object') used.push({ id: id, p: p }); });
    var formula = expr.replace(ID_RE, function (id) {
      var p = lookupPrice(id, ctx);
      return p && typeof p === 'object' && typeof p.usd === 'number' ? String(p.usd) : id;
    }).replace(/\*/g, '×').replace(/\//g, '÷').replace(/\s+/g, ' ').trim();
    var title = 'USD ' + formula + ' = ' + amount;
    var html = '<span class="md-cost" title="' + esc(title) + '">' + esc(amount);
    if (used.length) {
      var regions = [];
      var dates = [];
      used.forEach(function (u) {
        var r = u.p.region || defaultRegion();
        if (regions.indexOf(r) < 0) regions.push(r);
        if (u.p.checked && dates.indexOf(u.p.checked) < 0) dates.push(u.p.checked);
      });
      var seen = {};
      var links = [];
      used.forEach(function (u) {
        var key = u.p.url || u.id;
        if (seen[key]) return;
        seen[key] = 1;
        var label = u.p.label || u.id;
        links.push(isHttps(u.p.url)
          ? '<a href="' + esc(u.p.url) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '<span class="visually-hidden"> pricing page (opens in a new tab)</span></a>'
          : esc(label));
      });
      var shown = links.slice(0, 3).join(', ') + (links.length > 3 ? ' and ' + (links.length - 3) + ' more' : '');
      html += ' <span class="md-src">(' + esc(regions.join(', ')) + (dates.length ? ', checked ' + esc(dates.map(fmtDate).join(', ')) : '') + ': ' + shown + ')</span>';
    }
    return html + '</span>';
  }

  function factToken(key, ctx, mode) {
    var v = lookupFact(key, ctx);
    if (v === undefined || v === null || (typeof v === 'object' && !Array.isArray(v) && !('value' in v))) return unknown('fact: ' + key, mode);
    var text = typeof v === 'object' && !Array.isArray(v) && typeof v.display === 'string' ? v.display : displayValue(v);
    if (mode !== 'rich') return out(text, mode);
    var tip = v && typeof v === 'object' && v.checked ? 'Checked ' + fmtDate(v.checked) + (typeof v.src === 'string' ? ' · ' + v.src : '') : '';
    return '<span class="md-fact"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + esc(text) + '</span>';
  }

  function lessonToken(id, ctx, mode) {
    var l = findLesson(id, ctx);
    if (typeof l === 'string') return mode === 'rich' ? l : out(l.replace(/<[^>]*>/g, ''), mode);
    if (!l || typeof l !== 'object' || !l.title) return unknown('lesson: ' + id, mode);
    var text = (l.num ? l.num + ' ' : '') + l.title;
    if (mode !== 'rich') return out(text, mode);
    return '<a class="md-lesson" href="' + esc(routeHref(lessonHref(id, l), ctx)) + '">' + esc(text) + '</a>';
  }

  function termToken(name, ctx, mode) {
    var g = findTerm(name, ctx);
    if (typeof g === 'string') return mode === 'rich' ? g : out(g.replace(/<[^>]*>/g, ''), mode);
    // A term the glossary does not define yet reads as plain text; the validator (--final) requires every term.
    if (!g || typeof g !== 'object') return mode === 'rich' ? '<span class="md-term-missing">' + esc(name) + '</span>' : out(name, mode);
    if (mode !== 'rich') return out(name, mode);
    var canonical = g.term || name;
    var def = g.def ? toText(parseLines(prepare(g.def))) : '';
    if (def.length > 240) def = def.slice(0, 237).replace(/\s+\S*$/, '') + '…';
    return '<a class="md-term" href="' + esc(routeHref('#/reference/glossary?term=' + encodeURIComponent(canonical), ctx)) + '" data-term="' + esc(canonical) + '"' +
      (def ? ' title="' + esc(def) + '"' : '') + '>' + esc(name) + '</a>';
  }

  // ------------------------------------------------------------------ serialisers
  function safeHref(url) {
    var u = String(url).trim();
    if (/^#/.test(u)) return { href: u, kind: 'internal' };
    if (/^https?:\/\/[^\s"'<>]+$/i.test(u)) return { href: u, kind: 'external' };
    if (/^mailto:[^\s"'<>]+$/i.test(u)) return { href: u, kind: 'mail' };
    return null;
  }

  function inlineHtml(nodes, ctx, mode) {
    var s = '';
    for (var i = 0; i < nodes.length; i += 1) {
      var nd = nodes[i];
      switch (nd.t) {
        case 'text': s += esc(nd.v); break;
        case 'code': s += '<code class="md-code">' + esc(nd.v) + '</code>'; break;
        case 'strong': s += '<strong>' + inlineHtml(nd.c, ctx, mode) + '</strong>'; break;
        case 'em': s += '<em>' + inlineHtml(nd.c, ctx, mode) + '</em>'; break;
        case 'br': s += '<br>'; break;
        case 'token': s += renderToken(nd, ctx, mode); break;
        case 'link': {
          var inner = inlineHtml(nd.c, ctx, 'plain');
          var h = safeHref(nd.href);
          if (!h) { s += '<span class="md-badlink" title="' + esc('Link not shown: ' + nd.href) + '">' + inner + '</span>'; break; }
          var title = nd.title ? ' title="' + esc(nd.title) + '"' : '';
          if (h.kind === 'internal') s += '<a class="md-link" href="' + esc(routeHref(h.href, ctx)) + '"' + title + '>' + inner + '</a>';
          else if (h.kind === 'mail') s += '<a class="md-link" href="' + esc(h.href) + '"' + title + '>' + inner + '</a>';
          else s += '<a class="md-link md-ext" href="' + esc(h.href) + '" target="_blank" rel="noopener noreferrer"' + title + '>' + inner +
            EXT_ICON + '<span class="visually-hidden"> (opens in a new tab)</span></a>';
          break;
        }
        default: break;
      }
    }
    return s;
  }

  function inlineText(nodes, ctx) {
    var s = '';
    nodes.forEach(function (nd) {
      if (nd.t === 'text' || nd.t === 'code') s += nd.v;
      else if (nd.t === 'strong' || nd.t === 'em' || nd.t === 'link') s += inlineText(nd.c, ctx);
      else if (nd.t === 'br') s += ' ';
      else if (nd.t === 'token') s += renderToken(nd, ctx, 'text');
    });
    return s;
  }

  function slug(text) {
    var s = String(text || '').toLowerCase();
    if (s.normalize) s = s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    s = s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64).replace(/-+$/, '');
    return s || 'section';
  }
  function headingId(text, opts) {
    var prefix = String((opts && opts.idPrefix) || 'h').replace(/[^A-Za-z0-9_-]+/g, '-');
    var used = (opts && opts.used) || {};
    var base = prefix + '-' + slug(text);
    var id = base;
    var k = 1;
    while (used[id]) { k += 1; id = base + '-' + k; }
    used[id] = true;
    return id;
  }

  function blocksHtml(nodes, ctx, mode, opts, tightFirst) {
    var s = '';
    nodes.forEach(function (nd, idx) {
      switch (nd.t) {
        case 'p':
          s += tightFirst && idx === 0 ? inlineHtml(parseInline(nd.src), ctx, mode) : '<p>' + inlineHtml(parseInline(nd.src), ctx, mode) + '</p>';
          break;
        case 'h': {
          var inl = parseInline(nd.src);
          var id = headingId(inlineText(inl, null), opts);
          s += '<h' + nd.level + ' id="' + esc(id) + '">' + inlineHtml(inl, ctx, mode) + '</h' + nd.level + '>';
          break;
        }
        case 'hr': s += '<hr class="md-hr">'; break;
        case 'code': {
          var H = hl();
          var body = H ? H.highlight(nd.code, nd.lang || 'text') : esc(nd.code);
          s += '<pre class="md-pre" tabindex="0"><code class="hl"' + (nd.lang ? ' data-lang="' + esc(nd.lang) + '"' : '') + '>' + body + '</code></pre>';
          break;
        }
        case 'quote': s += '<blockquote class="md-quote">' + blocksHtml(nd.children, ctx, mode, opts) + '</blockquote>'; break;
        case 'list': {
          var tag = nd.ordered ? 'ol' : 'ul';
          s += '<' + tag + (nd.ordered && nd.start !== 1 ? ' start="' + nd.start + '"' : '') + '>';
          nd.items.forEach(function (it) {
            var tight = !nd.loose && it.children.length && it.children[0].t === 'p';
            s += '<li>' + blocksHtml(it.children, ctx, mode, opts, tight) + '</li>';
          });
          s += '</' + tag + '>';
          break;
        }
        case 'table': {
          var label = 'Table: ' + nd.head.map(function (c) { return inlineText(parseInline(c), null); }).join(', ');
          if (label.length > 90) label = label.slice(0, 87) + '…';
          var cls = function (a) { return a ? ' class="md-ta-' + a + '"' : ''; };
          s += '<div class="table-wrap md-table-wrap" role="region" tabindex="0" aria-label="' + esc(label) + '"><table class="tbl md-table"><thead><tr>';
          nd.head.forEach(function (c, ci) { s += '<th scope="col"' + cls(nd.align[ci]) + '>' + inlineHtml(parseInline(c), ctx, mode) + '</th>'; });
          s += '</tr></thead><tbody>';
          nd.rows.forEach(function (r) {
            s += '<tr>';
            r.forEach(function (c, ci) { s += '<td' + cls(nd.align[ci]) + '>' + inlineHtml(parseInline(c), ctx, mode) + '</td>'; });
            s += '</tr>';
          });
          s += '</tbody></table></div>';
          break;
        }
        default: break;
      }
    });
    return s;
  }

  function toText(nodes, ctx) {
    var parts = [];
    nodes.forEach(function (nd) {
      if (nd.t === 'p' || nd.t === 'h') parts.push(inlineText(parseInline(nd.src), ctx));
      else if (nd.t === 'code') parts.push(nd.code);
      else if (nd.t === 'quote') parts.push(toText(nd.children, ctx));
      else if (nd.t === 'list') nd.items.forEach(function (it) { parts.push(toText(it.children, ctx)); });
      else if (nd.t === 'table') {
        parts.push(nd.head.map(function (c) { return inlineText(parseInline(c), ctx); }).join(' '));
        nd.rows.forEach(function (r) { parts.push(r.map(function (c) { return inlineText(parseInline(c), ctx); }).join(' ')); });
      }
    });
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  // ------------------------------------------------------------------ public API
  function render(md, ctx, opts) {
    try {
      if (Array.isArray(md) && typeof Blocks !== 'undefined' && Blocks.render) return Blocks.render(md, ctx, opts);
      if (md == null || md === '') return '';
      opts = opts || {};
      if (!opts.used) opts = Object.assign({}, opts, { used: {} });
      var mode = opts.plain ? 'plain' : 'rich';
      var nodes = parseLines(prepare(md));
      var tight = !!opts.tight && nodes.length === 1 && nodes[0].t === 'p';
      return '<div class="md">' + blocksHtml(nodes, ctx, mode, opts, tight) + '</div>';
    } catch (e) {
      if (typeof console !== 'undefined' && console.error) console.error('MD.render failed', e);
      return '<div class="md"><p>' + esc(md) + '</p></div>';
    }
  }
  function inline(md, ctx) {
    try {
      if (md == null || md === '') return '';
      var s = String(md).replace(/\r\n?/g, '\n').trim();
      return inlineHtml(parseInline(s), ctx, 'rich');
    } catch (e) {
      return esc(md);
    }
  }
  function text(md, ctx) {
    try {
      if (md == null || md === '') return '';
      return toText(parseLines(prepare(md)), ctx || null);
    } catch (e) {
      return String(md);
    }
  }
  function headings(md, opts) {
    var res = [];
    try {
      if (md == null || md === '') return res;
      opts = opts || {};
      if (!opts.used) opts = Object.assign({}, opts, { used: {} });
      (function walkNodes(nodes) {
        nodes.forEach(function (nd) {
          if (nd.t === 'h') {
            var t = inlineText(parseInline(nd.src), null);
            res.push({ id: headingId(t, opts), text: t, level: nd.level });
          } else if (nd.t === 'quote') walkNodes(nd.children);
          else if (nd.t === 'list') nd.items.forEach(function (it) { walkNodes(it.children); });
        });
      })(parseLines(prepare(md)));
    } catch (e) { /* return what was found */ }
    return res;
  }
  function courseContext() {
    return {
      price: function (id) { var C = course(); return C && C.facts && C.facts.prices ? C.facts.prices[id] : undefined; },
      cost: null,
      fact: function (key) { var C = course(); var T = lib(); return C && T ? T.getFact(C.facts, key) : undefined; },
      lesson: function (id) { return findLesson(id, null); },
      term: function (name) { return findTerm(name, null); },
      link: function (hash) { return hash; }
    };
  }

  return { render: render, inline: inline, text: text, headings: headings, courseContext: courseContext,
    escape: esc, slug: slug, formatDate: fmtDate, headingId: headingId };
})();
