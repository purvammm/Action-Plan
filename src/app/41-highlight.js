/* Small syntax highlighter (global HL). No external library. Contract: docs/CONTENT-SCHEMA.md sections 4 and 14.
   HL.highlight(code, lang) -> HTML (escaped text with <span class="hl-…"> tokens; no <pre>/<code> wrapper).
   Classes: hl-kw (keyword), hl-str (string), hl-num (number, literal), hl-com (comment), hl-fn (command,
   function, key), hl-type (type, flag, annotation, tag), hl-var (variable), hl-op (operator,
   punctuation), hl-prompt (a "$ " prompt).
   Languages: bash (sh, shell, zsh), console (prompt lines are bash, other lines are output), powershell,
   json, yaml, java, python, javascript, typescript, sql, xml (html), dockerfile, hcl (terraform), ini
   (toml, properties, env), text. Unknown languages are escaped only.
   Engine: each language is a list of rules joined into one global regex (one capturing group per rule,
   rule sources use only non-capturing groups), so the regex engine skips plain text natively. A rule's
   class may be a function (text, state, code, index) returning a class, null (plain) or { html, end }.
   Safe (every character is escaped), linear, and it never throws (it falls back to escaped text).
   Other exports: HL.normalize(lang) -> canonical id, HL.label(lang) -> display name, HL.languages. */
var HL = (function () {
  'use strict';

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function escAttr(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  // The output is element content only (inside <code>), so & < > are the characters to escape.
  var ESC_TEST = /[&<>]/;
  function esc(s) { return ESC_TEST.test(s) ? s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : s; }
  function span(cls, text) { return cls ? '<span class="' + cls + '">' + esc(text) + '</span>' : esc(text); }
  function set(words) { var o = Object.create(null); words.split(/\s+/).forEach(function (w) { if (w) o[w] = 1; }); return o; }
  var MAX_LEN = 2000000;

  // ------------------------------------------------------------------ engine
  function lang(rules, init) {
    return { src: rules.map(function (r) { return '(' + r[1] + ')'; }).join('|'), rules: rules, init: init, re: null };
  }
  function run(L, code) {
    if (!L.re) L.re = new RegExp(L.src, 'gm');
    var re = L.re;
    var rules = L.rules;
    var n = rules.length;
    var st = L.init ? L.init() : {};
    var out = '';
    var last = 0;
    var m;
    re.lastIndex = 0;
    while ((m = re.exec(code)) !== null) {
      var start = m.index;
      var text = m[0];
      if (!text) { re.lastIndex = start + 1; continue; }
      var g = 1;
      while (g <= n && m[g] === undefined) g += 1;
      var rule = rules[g - 1];
      if (start > last) out += esc(code.slice(last, start));
      var cls = rule[0];
      if (typeof cls === 'function') cls = cls(text, st, code, start);
      if (cls && typeof cls === 'object') {
        out += cls.html;
        last = Math.max(cls.end, start + 1);
      } else {
        out += span(cls, text);
        last = start + text.length;
      }
      re.lastIndex = last; // also restores the position after a nested highlight used this regex
    }
    if (last < code.length) out += esc(code.slice(last));
    return out;
  }
  function nextChar(code, i) {
    while (i < code.length && (code[i] === ' ' || code[i] === '\t')) i += 1;
    return code[i];
  }
  function prevIsSpace(code, i) { return i === 0 || /[\s;(|&]/.test(code[i - 1]); }
  // Wraps variables inside a double-quoted string.
  function interp(text, varRe) {
    var out = '';
    var last = 0;
    var m;
    varRe.lastIndex = 0;
    while ((m = varRe.exec(text)) !== null) {
      if (!m[0]) { varRe.lastIndex += 1; continue; }
      out += esc(text.slice(last, m.index)) + span('hl-var', m[0]);
      last = m.index + m[0].length;
    }
    return out + esc(text.slice(last));
  }
  function strWithVars(varRe) {
    return function (t, st, code, i) { st.cmd = false; return { html: '<span class="hl-str">' + interp(t, varRe) + '</span>', end: i + t.length }; };
  }
  // Leading whitespace stays plain; the rest gets cls.
  function lead(cls) {
    return function (t, st, code, i) {
      var ws = /^[ \t]*/.exec(t)[0];
      return { html: esc(ws) + span(cls, t.slice(ws.length)), end: i + t.length };
    };
  }
  // Finds the body of a heredoc that starts after index `from` and ends at a line equal to delim.
  function heredocEnd(code, from, delim, dash) {
    var i = from;
    var n = code.length;
    while (i < n) {
      var e = code.indexOf('\n', i);
      if (e < 0) e = n;
      var line = code.slice(i, e).replace(/\r$/, '');
      if ((dash ? line.replace(/^\t+/, '') : line) === delim) return { body: i, term: e };
      i = e + 1;
    }
    return { body: n, term: n };
  }

  // ------------------------------------------------------------------ bash
  var SH_KW = set('if then else elif fi case esac for select while until do done in function time ! [[ ]] { } coproc');
  var SH_KEEP_CMD = set('if then else elif do while until ! { time');
  var SH_PREFIX = set('sudo env exec nohup xargs watch command builtin nice timeout');
  var SH_VAR_IN = /\$\{[^}\n]*\}|\$\([^()\n]*\)|\$[A-Za-z_][A-Za-z0-9_]*|\$[0-9#?$!*@-]/g;
  var EXT_LANG = { json: 'json', yaml: 'yaml', yml: 'yaml', py: 'python', java: 'java', js: 'javascript', mjs: 'javascript',
    ts: 'typescript', sql: 'sql', xml: 'xml', html: 'xml', sh: 'bash', bash: 'bash', tf: 'hcl', hcl: 'hcl', toml: 'ini', ini: 'ini',
    properties: 'ini', env: 'ini', cfg: 'ini', conf: 'ini', txt: 'text', md: 'text' };
  var bash = lang([
    [function (t, st) { st.cmd = true; return 'hl-prompt'; }, '^\\$ '],
    [function (t, st, code, i) {
      // heredoc start: remember the delimiter; the body starts after the next newline
      var d = t.replace(/^<<-?[ \t]*/, '');
      var delim = d.replace(/^\\/, '').replace(/^(['"])(.*)\1$/, '$2');
      var ls = code.lastIndexOf('\n', i - 1) + 1;
      var le = code.indexOf('\n', i);
      var line = code.slice(ls, le < 0 ? code.length : le);
      var fm = /(?:>|\btee\s+(?:-a\s+)?)\s*["']?[^\s"'<>|;&]*\.([A-Za-z0-9]+)["']?/.exec(line);
      st.heredoc = { delim: delim, dash: /^<<-/.test(t), lang: fm ? EXT_LANG[fm[1].toLowerCase()] || 'text' : '' };
      return 'hl-op';
    }, '<<-?[ \\t]*(?:\'[A-Za-z_][\\w.-]*\'|"[A-Za-z_][\\w.-]*"|\\\\?[A-Za-z_][\\w.-]*)'],
    [function (t, st, code, i) {
      var h = st.heredoc;
      st.cmd = true;
      if (!h) return null;
      st.heredoc = null;
      var r = heredocEnd(code, i + 1, h.delim, h.dash);
      var body = code.slice(i + 1, r.body);
      var bl = h.lang || (/^\s*[{[]/.test(body) ? 'json' : 'text');
      return { html: '\n' + (body ? highlight(body, bl) : '') + (r.term > r.body ? span('hl-kw', code.slice(r.body, r.term)) : ''), end: r.term };
    }, '\\n'],
    [null, '\\\\[\\s\\S]'],
    [function (t, st, code, i) {
      if (prevIsSpace(code, i)) return 'hl-com';
      return { html: '#', end: i + 1 };
    }, '#[^\\n]*'],
    [strWithVars(SH_VAR_IN), '"(?:[^"\\\\]|\\\\[\\s\\S])*"'],
    [function (t, st) { st.cmd = false; return 'hl-str'; }, '\\$\'(?:[^\'\\\\]|\\\\[\\s\\S])*\'|\'[^\']*\''],
    [function (t, st) { st.cmd = false; return 'hl-var'; }, '\\$\\{[^}\\n]*\\}|\\$[A-Za-z_][A-Za-z0-9_]*|\\$[0-9#?$!*@-]'],
    [function (t, st) { st.cmd = t !== ')' && t !== '))'; return 'hl-op'; }, '\\$\\(\\(?|\\(\\(?|\\)\\)?|`'],
    [function (t, st) { if (/^(?:&&|\|\||;;|[;|&])$/.test(t)) st.cmd = true; return 'hl-op'; },
      '\\|\\||&&|;;|&>>?|[0-9]*>>?(?:&[0-9-])?|<<<|<(?:&[0-9-])?|[;|&]'],
    [function (t, st, code, i) {
      if (!prevIsSpace(code, i)) return null;
      st.cmd = false;
      return 'hl-type';
    }, '--?[A-Za-z][A-Za-z0-9_-]*'],
    [function (t, st, code, i) {
      if (st.cmd) {
        var eq = /^[A-Za-z_][A-Za-z0-9_]*=/.exec(t);
        if (eq) return { html: span('hl-var', eq[0].slice(0, -1)) + span('hl-op', '=') + esc(t.slice(eq[0].length)), end: i + t.length };
        if (SH_KW[t]) { st.cmd = !!SH_KEEP_CMD[t]; return 'hl-kw'; }
        st.cmd = !!SH_PREFIX[t];
        return 'hl-fn';
      }
      if (t === 'in' || t === 'do' || t === 'then' || t === 'done' || t === 'fi' || t === 'esac') return 'hl-kw';
      if (/^-?\d+(?:\.\d+)?$/.test(t)) return 'hl-num';
      return null;
    }, '[^\\s|;&<>()"\'`$\\\\#][^\\s|;&<>()"\'`$\\\\]*']
  ], function () { return { cmd: true, heredoc: null }; });

  // ------------------------------------------------------------------ console (prompt lines are bash, the rest is output)
  function consoleHl(code) {
    var lines = code.split('\n');
    var cont = false;
    return lines.map(function (line) {
      var m = /^(\$ |PS [^>\n]{0,80}> )/.exec(line);
      if (m) {
        cont = /\\\r?$/.test(line);
        var rest = line.slice(m[1].length);
        return span('hl-prompt', m[1]) + (m[1][0] === 'P' ? run(powershell, rest) : run(bash, rest));
      }
      if (cont) { cont = /\\\r?$/.test(line); return run(bash, line); }
      return esc(line);
    }).join('\n');
  }

  // ------------------------------------------------------------------ powershell
  var PS_KW = set('if else elseif foreach for while do until switch function filter param return try catch finally throw trap break continue begin process end in exit class enum using');
  var PS_VAR_IN = /\$\{[^}\n]*\}|\$\([^()\n]*\)|\$[A-Za-z_][\w]*(?::[\w]+)?/g;
  var powershell = lang([
    ['hl-com', '<#[\\s\\S]*?#>'],
    ['hl-com', '#[^\\n]*'],
    ['hl-str', '@"\\r?\\n[\\s\\S]*?\\n"@|@\'\\r?\\n[\\s\\S]*?\\n\'@'],
    [strWithVars(PS_VAR_IN), '"(?:[^"`]|`[\\s\\S])*"'],
    [function (t, st) { st.cmd = false; return 'hl-str'; }, '\'(?:[^\']|\'\')*\''],
    [function (t, st) { st.cmd = false; return 'hl-var'; }, '\\$\\{[^}\\n]*\\}|\\$[A-Za-z_][\\w]*(?::[\\w]+)?|\\$[?^$_]'],
    ['hl-type', '\\[[A-Za-z][\\w.]*(?:\\[\\])?\\]'],
    [null, '`\\r?\\n'],
    [function (t, st) { st.cmd = true; return t === '|' ? 'hl-op' : null; }, '[\\n|;{(]'],
    ['hl-op', '-(?:eq|ne|gt|ge|lt|le|like|notlike|match|notmatch|contains|notcontains|in|notin|replace|split|join|and|or|not|xor|is|isnot|as|f)\\b'],
    [function (t, st, code, i) { if (!prevIsSpace(code, i)) return null; st.cmd = false; return 'hl-type'; }, '--?[A-Za-z][\\w-]*'],
    [function (t, st) { st.cmd = false; return 'hl-fn'; }, '\\b[A-Z][a-z]+-[A-Z][A-Za-z0-9]*\\b'],
    ['hl-num', '\\b\\d+(?:\\.\\d+)?(?:[kKmMgGtT][bB])?\\b'],
    [function (t, st) {
      if (PS_KW[t.toLowerCase()]) { st.cmd = true; return 'hl-kw'; }
      if (/^(?:true|false|null)$/i.test(t)) return 'hl-kw';
      if (st.cmd) { st.cmd = false; return 'hl-fn'; }
      return null;
    }, '[A-Za-z_][\\w.-]*'],
    ['hl-op', '[=+*/%<>!]+']
  ], function () { return { cmd: true }; });

  // ------------------------------------------------------------------ json
  var json = lang([
    ['hl-com', '//[^\\n]*|/\\*[\\s\\S]*?\\*/'],
    ['hl-fn', '"(?:[^"\\\\\\n]|\\\\.)*"(?=\\s*:)'],
    ['hl-str', '"(?:[^"\\\\\\n]|\\\\.)*"'],
    ['hl-num', '-?\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b'],
    ['hl-kw', '\\b(?:true|false|null)\\b'],
    ['hl-op', '[{}\\[\\],:]']
  ]);

  // ------------------------------------------------------------------ yaml
  var YAML_LIT = /^(?:true|false|yes|no|on|off|null|True|False|TRUE|FALSE|Yes|No|Null|NULL|~)$/;
  var yaml = lang([
    ['hl-kw', '^(?:---|\\.\\.\\.)(?=[ \\t]*$)'],
    [function (t, st, code, i) {
      var ws = /^[ \t]*/.exec(t)[0];
      return { html: esc(ws) + span('hl-com', t.slice(ws.length)), end: i + t.length };
    }, '(?:^|[ \\t])#[^\\n]*'],
    [function (t, st, code, i) {
      var m = /^([ \t]*)((?:-[ \t]+)*)([\s\S]*)$/.exec(t);
      return { html: esc(m[1]) + (m[2] ? span('hl-op', m[2]) : '') + span('hl-fn', m[3]), end: i + t.length };
    }, '^[ \\t]*(?:-[ \\t]+)*(?:"[^"\\n]*"|\'[^\'\\n]*\'|[^\\s#\'"\\-:?,\\[\\]{}][^\\n:#]*?|-[^\\s][^\\n:#]*?)(?=:(?:[ \\t]|$))'],
    [function (t, st, code, i) {
      var ws = /^[ \t]*/.exec(t)[0];
      return { html: esc(ws) + span('hl-op', t.slice(ws.length)), end: i + t.length };
    }, '^[ \\t]*-(?=[ \\t]|$)'],
    [function (t, st, code, i) {
      var m = /^(:[ \t]+)([\s\S]*)$/.exec(t);
      var v = m[2];
      var cls = YAML_LIT.test(v) ? 'hl-kw' : /^[-+]?(?:\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?|0x[\da-fA-F]+)$/.test(v) ? 'hl-num' : null;
      return { html: span('hl-op', ':') + esc(m[1].slice(1)) + span(cls, v), end: i + t.length };
    }, ':[ \\t]+(?:[-+]?\\d[\\d_]*(?:\\.\\d+)?(?:[eE][+-]?\\d+)?|0x[\\da-fA-F]+|[A-Za-z]+|~)(?=[ \\t]*(?:#|$))'],
    ['hl-str', '"(?:[^"\\\\\\n]|\\\\.)*"|\'(?:[^\'\\n]|\'\')*\''],
    ['hl-type', '![A-Za-z!][\\w!:.-]*|!(?=[ \\t])'],
    ['hl-var', '[&*][A-Za-z_][\\w-]*'],
    ['hl-op', '[|>][+-]?[0-9]?(?=[ \\t]*(?:#|$))|:(?=[ \\t]|$)']
  ]);

  // ------------------------------------------------------------------ C-like helpers
  function ident(kw, types, extra) {
    return function (t, st, code, i) {
      if (st.next) { var nx = st.next; st.next = null; return nx; }
      if (extra) { var e = extra(t, st, code, i); if (e !== undefined) return e; }
      if (kw[t]) return 'hl-kw';
      if (types && types[t]) return 'hl-type';
      if (nextChar(code, i + t.length) === '(') return 'hl-fn';
      if (/^[A-Z]/.test(t)) return /^[A-Z0-9_]+$/.test(t) && t.length > 1 ? 'hl-var' : 'hl-type';
      return null;
    };
  }
  var NUM_C = '\\b(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\\d[\\d_]*(?:\\.\\d[\\d_]*)?(?:[eE][+-]?\\d+)?)[lLfFdDn]?\\b';

  // ------------------------------------------------------------------ java
  var JAVA_KW = set('abstract assert break case catch class const continue default do else enum extends final finally for goto if implements import instanceof interface native new package private protected public return static strictfp super switch synchronized this throw throws transient try volatile while var record sealed permits non-sealed yield module requires exports true false null');
  var JAVA_TYPES = set('boolean byte char short int long float double void');
  var java = lang([
    ['hl-com', '/\\*[\\s\\S]*?\\*/|//[^\\n]*'],
    ['hl-str', '"""[\\s\\S]*?"""'],
    ['hl-str', '"(?:[^"\\\\\\n]|\\\\.)*"|\'(?:[^\'\\\\\\n]|\\\\.)+\''],
    ['hl-type', '@[A-Za-z_][\\w.]*'],
    ['hl-num', NUM_C],
    [ident(JAVA_KW, JAVA_TYPES), '[A-Za-z_$][\\w$]*'],
    ['hl-op', '->|::|[+\\-*/%=<>!&|^~?:]+']
  ], function () { return {}; });

  // ------------------------------------------------------------------ python
  var PY_KW = set('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case True False None');
  var PY_BUILTIN = set('print len range dict list str int float bool set tuple open enumerate zip map filter sorted reversed sum min max abs any all isinstance issubclass getattr setattr hasattr super type repr round input iter next format vars id hash object bytes bytearray frozenset divmod pow exit');
  var python = lang([
    ['hl-com', '#[^\\n]*'],
    ['hl-str', '(?:[rRbBuUfF]{1,2})?(?:"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\')'],
    ['hl-str', '(?:[rRbBuUfF]{1,2})?(?:"(?:[^"\\\\\\n]|\\\\.)*"|\'(?:[^\'\\\\\\n]|\\\\.)*\')'],
    ['hl-type', '^[ \\t]*@[A-Za-z_][\\w.]*'],
    ['hl-num', '\\b(?:0[xXoObB][\\da-fA-F_]+|\\d[\\d_]*(?:\\.\\d*)?(?:[eE][+-]?\\d+)?j?)\\b'],
    [ident(PY_KW, null, function (t, st) {
      if (t === 'def') { st.next = 'hl-fn'; return 'hl-kw'; }
      if (t === 'class') { st.next = 'hl-type'; return 'hl-kw'; }
      if (t === 'self' || t === 'cls') return 'hl-var';
      if (PY_BUILTIN[t]) return 'hl-fn';
      return undefined;
    }), '[A-Za-z_]\\w*'],
    ['hl-op', '->|[+\\-*/%=<>!&|^~@:]+']
  ], function () { return {}; });

  // ------------------------------------------------------------------ javascript / typescript
  var JS_KW = 'break case catch class const continue debugger default delete do else export extends finally for from function if import in instanceof let new of return super switch this throw try typeof var void while with yield async await static get set true false null undefined NaN Infinity';
  var TS_KW = JS_KW + ' type interface enum implements private public protected readonly abstract declare namespace as keyof satisfies is infer override';
  var TS_TYPES = set('string number boolean any unknown never object symbol bigint void');
  function jsLang(kw, types) {
    return lang([
      ['hl-com', '/\\*[\\s\\S]*?\\*/|//[^\\n]*'],
      ['hl-str', '`(?:[^`\\\\]|\\\\[\\s\\S])*`|"(?:[^"\\\\\\n]|\\\\.)*"|\'(?:[^\'\\\\\\n]|\\\\.)*\''],
      ['hl-type', '@[A-Za-z_][\\w.]*'],
      ['hl-num', NUM_C],
      [ident(set(kw), types), '[A-Za-z_$][\\w$]*'],
      ['hl-op', '=>|\\.\\.\\.|[+\\-*/%=<>!&|^~?:]+']
    ], function () { return {}; });
  }
  var javascript = jsLang(JS_KW, null);
  var typescript = jsLang(TS_KW, TS_TYPES);

  // ------------------------------------------------------------------ sql
  var SQL_KW = set('select from where and or not insert into values update set delete create table index view primary key foreign references on join left right inner outer full cross group by order having limit offset as distinct union all exists in is null like ilike between case when then else end begin commit rollback transaction alter add drop column constraint default unique check returning with recursive grant revoke if replace cascade truncate explain analyze asc desc partition over window using natural lateral fetch first next rows only row do nothing conflict sequence schema database function returns language trigger execute procedure declare true false any some to type temp temporary materialized refresh vacuum copy');
  var SQL_TYPES = set('int integer bigint smallint numeric decimal real double precision float varchar char character text boolean bool date time timestamp timestamptz interval uuid json jsonb bytea serial bigserial money citext inet');
  var sql = lang([
    ['hl-com', '--[^\\n]*|/\\*[\\s\\S]*?\\*/'],
    ['hl-str', '\'(?:[^\']|\'\')*\'|\\$\\$[\\s\\S]*?\\$\\$'],
    ['hl-var', '"(?:[^"]|"")*"|`[^`\\n]*`'],
    ['hl-op', '::'],
    ['hl-var', '\\$\\d+|:[A-Za-z_]\\w*|\\?'],
    ['hl-num', '\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b'],
    [function (t, st, code, i) {
      var l = t.toLowerCase();
      if (SQL_KW[l]) return 'hl-kw';
      if (SQL_TYPES[l]) return 'hl-type';
      if (nextChar(code, i + t.length) === '(') return 'hl-fn';
      return null;
    }, '[A-Za-z_][\\w$]*'],
    ['hl-op', '[+\\-*/%=<>!|&^~]+']
  ]);

  // ------------------------------------------------------------------ xml / html
  var ATTR_RE = /([^\s=/>]+)(\s*=\s*)?("[^"]*"|'[^']*'|[^\s>]+)?|(\s+)|([\s\S])/g;
  function tagHtml(t, st, code, i) {
    var m = /^(<\/?|<\?)([^\s/>?]*)([\s\S]*?)(\/?>|\?>)$/.exec(t);
    if (!m) return { html: esc(t), end: i + t.length };
    var inner = m[3];
    var html = span('hl-op', m[1]) + span('hl-kw', m[2]);
    var a;
    ATTR_RE.lastIndex = 0;
    while (ATTR_RE.lastIndex < inner.length && (a = ATTR_RE.exec(inner)) !== null) {
      if (!a[0]) { ATTR_RE.lastIndex += 1; continue; }
      if (a[4] || a[5]) { html += esc(a[0]); continue; }
      html += span('hl-type', a[1]);
      if (a[2]) html += span('hl-op', a[2]);
      if (a[3]) html += span('hl-str', a[3]);
    }
    return { html: html + span('hl-op', m[4]), end: i + t.length };
  }
  var xml = lang([
    ['hl-com', '<!--[\\s\\S]*?-->'],
    ['hl-str', '<!\\[CDATA\\[[\\s\\S]*?\\]\\]>'],
    ['hl-com', '<![A-Za-z][^>]*>'],
    [tagHtml, '<\\?[\\s\\S]*?\\?>'],
    [tagHtml, '</?[A-Za-z_][\\w:.-]*(?:[^<>"\']|"[^"]*"|\'[^\']*\')*/?>'],
    ['hl-num', '&(?:[A-Za-z]+|#\\d+|#x[\\da-fA-F]+);']
  ]);

  // ------------------------------------------------------------------ dockerfile
  var DOCKER = set('FROM RUN CMD LABEL MAINTAINER EXPOSE ENV ADD COPY ENTRYPOINT VOLUME USER WORKDIR ARG ONBUILD STOPSIGNAL HEALTHCHECK SHELL');
  var dockerfile = lang([
    [lead('hl-com'), '^[ \\t]*#[^\\n]*'],
    [function (t, st, code, i) {
      var ws = /^[ \t]*/.exec(t)[0];
      var w = t.slice(ws.length);
      return { html: esc(ws) + span(DOCKER[w.toUpperCase()] ? 'hl-kw' : null, w), end: i + t.length };
    }, '^[ \\t]*[A-Za-z]+(?=[ \\t]|$)'],
    ['hl-kw', ' AS (?=\\S)'],
    [null, '\\\\\\r?\\n'],
    ['hl-str', '"(?:[^"\\\\\\n]|\\\\.)*"|\'[^\'\\n]*\''],
    ['hl-var', '\\$\\{[^}\\n]*\\}|\\$[A-Za-z_]\\w*'],
    [function (t, st, code, i) { return prevIsSpace(code, i) ? 'hl-type' : null; }, '--[A-Za-z][\\w-]*'],
    ['hl-num', '\\b\\d+(?:/(?:tcp|udp))?\\b'],
    ['hl-op', '&&|\\|\\||[|;=]']
  ]);

  // ------------------------------------------------------------------ hcl (terraform)
  var HCL_KW = set('resource data variable output provider module locals terraform backend required_providers required_version for in if dynamic content each count for_each depends_on lifecycle moved import check true false null');
  var HCL_TYPES = set('string number bool list map object set tuple any');
  var HCL_VAR_IN = /\$\{[^}\n]*\}|%\{[^}\n]*\}/g;
  var hcl = lang([
    ['hl-com', '#[^\\n]*|//[^\\n]*|/\\*[\\s\\S]*?\\*/'],
    [function (t, st, code, i) {
      var delim = t.replace(/^<<-?/, '');
      var nl = code.indexOf('\n', i);
      if (nl < 0) return 'hl-op';
      var r = heredocEnd(code, nl + 1, delim, false);
      var body = code.slice(i + t.length, r.body);
      if (!/\S/.test(code.slice(r.body, r.term))) return 'hl-op';
      var term = code.slice(r.body, r.term);
      return { html: span('hl-op', t) + span('hl-str', body) + esc(/^\s*/.exec(term)[0]) + span('hl-op', term.trim()), end: r.term };
    }, '<<-?[A-Za-z_][A-Za-z0-9_]*'],
    [strWithVars(HCL_VAR_IN), '"(?:[^"\\\\\\n]|\\\\.)*"'],
    ['hl-num', '\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b'],
    [function (t, st, code, i) {
      if (HCL_KW[t]) return 'hl-kw';
      if (HCL_TYPES[t]) return 'hl-type';
      var nc = nextChar(code, i + t.length);
      if (nc === '(') return 'hl-fn';
      if (nc === '=' && code[code.indexOf('=', i + t.length) + 1] !== '=') return 'hl-fn';
      return null;
    }, '[A-Za-z_][\\w-]*'],
    ['hl-op', '=>|==|!=|<=|>=|&&|\\|\\||[=!<>?:+\\-*/%]']
  ]);

  // ------------------------------------------------------------------ ini / toml / properties / .env
  var ini = lang([
    [lead('hl-com'), '^[ \\t]*[#;][^\\n]*'],
    [function (t, st, code, i) { var ws = /^[ \t]*/.exec(t)[0]; return { html: esc(ws) + span('hl-com', t.slice(ws.length)), end: i + t.length }; }, '[ \\t]#[^\\n]*'],
    [lead('hl-type'), '^[ \\t]*\\[\\[?[^\\]\\n]*\\]\\]?'],
    [lead('hl-fn'), '^[ \\t]*(?:export[ \\t]+)?[A-Za-z0-9_.$"-]+(?:[ \\t]*\\.[ \\t]*[A-Za-z0-9_"-]+)*(?=[ \\t]*[=:])'],
    ['hl-str', '"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:[^"\\\\\\n]|\\\\.)*"|\'[^\'\\n]*\''],
    ['hl-var', '\\$\\{[^}\\n]*\\}'],
    [function (t, st, code, i) {
      var m = /^([=:][ \t]*)([\s\S]*)$/.exec(t);
      var v = m[2];
      var cls = /^(?:true|false|yes|no|on|off)$/i.test(v) ? 'hl-kw' : /^[-+]?\d[\d_]*(?:\.\d+)?$/.test(v) ? 'hl-num' : null;
      return { html: span('hl-op', m[1].charAt(0)) + esc(m[1].slice(1)) + span(cls, v), end: i + t.length };
    }, '[=:][ \\t]*(?:[-+]?\\d[\\d_]*(?:\\.\\d+)?|[A-Za-z]+)(?=[ \\t]*(?:[#;]|$))'],
    ['hl-op', '[=:]']
  ]);

  // ------------------------------------------------------------------ registry
  var ENGINES = { bash: bash, powershell: powershell, json: json, yaml: yaml, java: java, python: python, javascript: javascript,
    typescript: typescript, sql: sql, xml: xml, dockerfile: dockerfile, hcl: hcl, ini: ini };
  var ALIAS = {
    bash: 'bash', sh: 'bash', shell: 'bash', zsh: 'bash', ksh: 'bash', shellscript: 'bash',
    console: 'console', 'shell-session': 'console', 'sh-session': 'console', terminal: 'console',
    powershell: 'powershell', ps: 'powershell', ps1: 'powershell', pwsh: 'powershell',
    json: 'json', jsonc: 'json', json5: 'json', geojson: 'json',
    yaml: 'yaml', yml: 'yaml',
    java: 'java',
    python: 'python', py: 'python', python3: 'python',
    javascript: 'javascript', js: 'javascript', mjs: 'javascript', cjs: 'javascript', node: 'javascript', jsx: 'javascript',
    typescript: 'typescript', ts: 'typescript', tsx: 'typescript',
    sql: 'sql', psql: 'sql', postgres: 'sql', postgresql: 'sql', plsql: 'sql', mysql: 'sql',
    xml: 'xml', html: 'xml', svg: 'xml', xhtml: 'xml', pom: 'xml',
    dockerfile: 'dockerfile', docker: 'dockerfile', containerfile: 'dockerfile',
    hcl: 'hcl', terraform: 'hcl', tf: 'hcl',
    ini: 'ini', toml: 'ini', properties: 'ini', conf: 'ini', cfg: 'ini', env: 'ini', dotenv: 'ini', editorconfig: 'ini',
    text: 'text', txt: 'text', plain: 'text', plaintext: 'text', output: 'text', log: 'text', none: 'text'
  };
  var LABELS = { bash: 'Bash', sh: 'Shell', shell: 'Shell', zsh: 'Zsh', console: 'Terminal', 'shell-session': 'Terminal', terminal: 'Terminal',
    powershell: 'PowerShell', ps1: 'PowerShell', pwsh: 'PowerShell', json: 'JSON', jsonc: 'JSON', yaml: 'YAML', yml: 'YAML', java: 'Java',
    python: 'Python', py: 'Python', javascript: 'JavaScript', js: 'JavaScript', mjs: 'JavaScript', node: 'JavaScript',
    typescript: 'TypeScript', ts: 'TypeScript', sql: 'SQL', psql: 'SQL', postgres: 'SQL', postgresql: 'SQL', xml: 'XML', html: 'HTML', svg: 'SVG',
    pom: 'XML', dockerfile: 'Dockerfile', docker: 'Dockerfile', hcl: 'HCL', terraform: 'Terraform', tf: 'Terraform', ini: 'INI', toml: 'TOML',
    properties: 'Properties', env: '.env', dotenv: '.env', conf: 'Config', cfg: 'Config', text: 'Text', txt: 'Text', plain: 'Text', output: 'Output', log: 'Log' };

  function normalize(l) {
    var k = String(l == null ? '' : l).trim().toLowerCase();
    return ALIAS[k] || (k ? k : 'text');
  }
  function label(l) {
    var k = String(l == null ? '' : l).trim().toLowerCase();
    if (LABELS[k]) return LABELS[k];
    if (!k) return 'Text';
    return k.charAt(0).toUpperCase() + k.slice(1);
  }
  function highlight(code, l) {
    var s = code == null ? '' : String(code);
    try {
      if (s.length > MAX_LEN) return esc(s);
      var id = normalize(l);
      if (id === 'console') return consoleHl(s);
      var L = ENGINES[id];
      return L ? run(L, s) : esc(s);
    } catch (e) {
      if (typeof console !== 'undefined' && console.error) console.error('HL.highlight failed', e);
      return esc(s);
    }
  }

  return { highlight: highlight, normalize: normalize, label: label, escape: escAttr,
    languages: ['bash', 'console', 'powershell', 'json', 'yaml', 'java', 'python', 'javascript', 'typescript', 'sql', 'xml', 'dockerfile', 'hcl', 'ini', 'text'] };
})();
