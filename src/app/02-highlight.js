/* A small syntax highlighter (no library): java, sql, bash/console, powershell, yaml, json, http, properties, lua, xml, text.
   SD.highlight.html(code, lang) → HTML string; SD.highlight.lines(code, lang) → [lineHTML]. Token classes are .tk-<x>:
   c comment, s string, k keyword, l literal, n number, t type, f function/command, a annotation, v variable,
   key property key, o option/flag, p punctuation, m meta, tag tag name, attr attribute name.
   No regex lookbehind (older Safari would fail to parse the whole script). */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const words = (s) => new Set(s.trim().split(/\s+/));
  const sticky = (re) => new RegExp(re.source, re.flags.replace(/[gy]/g, '') + 'y');
  const nextIsParen = (code, j) => { while (code[j] === ' ') j++; return code[j] === '('; };
  // Characters before position i on the same line.
  const linePrefix = (code, i) => code.slice(code.lastIndexOf('\n', i - 1) + 1, i);
  const atWordStart = (code, i) => i === 0 || /[\s(|;&=,]/.test(code[i - 1]);

  const JAVA_KW = words(`abstract assert boolean break byte case catch char class const continue default do double else enum
    extends final finally float for goto if implements import instanceof int interface long native new package private protected
    public return short static strictfp super switch synchronized this throw throws transient try void volatile while var record
    sealed permits yield when module exports requires opens uses provides with transitive`);
  const SQL_KW = words(`select from where insert into values update set delete create table index primary key foreign references
    not null unique default on conflict do nothing returning join left right inner outer full cross group by order having limit
    offset as and or in is like ilike between exists case when then else end begin commit rollback transaction isolation level
    serializable repeatable read committed uncommitted for skip locked nowait share explain analyze analyse buffers verbose costs
    with recursive union all distinct alter add column drop constraint check view materialized refresh concurrently partition
    range list hash of vacuum repack wait lsn grant revoke trigger function returns language plpgsql declare if loop while
    return raise notice cascade restrict truncate using asc desc nulls first last over window rows preceding following current
    row filter lateral fetch next only copy to stdin stdout format csv header sequence generated always identity stored
    extension schema database tablespace owner role user replica publication subscription lock mode exclusive access
    procedure call execute prepare deallocate show reset temporary temp unlogged include tablesample`);
  const SQL_TYPES = words(`int integer bigint smallint serial bigserial text varchar char character numeric decimal real double
    precision boolean bool date time timestamp timestamptz interval uuid json jsonb bytea inet cidr money tsvector tsquery
    vector point geometry geography array`);
  const BASH_KW = words('if then else elif fi for while until do done case esac function in select time return export local readonly declare unset shift exit');
  const PS_KW = words('if else elseif foreach for while do until switch function filter return param begin process end try catch finally throw trap break continue in exit');
  const LUA_KW = words('and break do else elseif end for function goto if in local not or repeat return then until while');
  const LUA_BUILTIN = words('redis KEYS ARGV tonumber tostring table string math type pairs ipairs pcall error cjson');

  const num = [/(?:0[xX][\da-fA-F_]+|0[bB][01_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)[lLfFdD]?\b/, (t, code, i) => (i > 0 && /[\w$]/.test(code[i - 1]) ? '' : 'n')];
  const ws = [/\s+/, ''];

  const LANGS = {
    java: [
      [/\/\/[^\n]*/, 'c'],
      [/\/\*[\s\S]*?(?:\*\/|$)/, 'c'],
      [/"""[\s\S]*?(?:"""|$)/, 's'],
      [/"(?:\\.|[^"\\\n])*"?/, 's'],
      [/'(?:\\.|[^'\\\n])+'?/, 's'],
      [/@[A-Za-z_][\w.]*/, 'a'],
      num,
      [/[A-Za-z_$][\w$]*/, (w, code, i) => {
        if (JAVA_KW.has(w)) return 'k';
        if (w === 'true' || w === 'false' || w === 'null') return 'l';
        if (/^[A-Z][A-Z0-9_]+$/.test(w)) return 'v';
        if (/^[A-Z]/.test(w)) return 't';
        return nextIsParen(code, i + w.length) ? 'f' : '';
      }],
      ws,
      [/->|::|[{}()[\];,.<>=!+\-*/%&|^~?:]/, 'p'],
    ],
    sql: [
      [/--[^\n]*/, 'c'],
      [/\/\*[\s\S]*?(?:\*\/|$)/, 'c'],
      [/'(?:''|[^'])*'?/, 's'],
      [/"(?:""|[^"])*"?/, 'v'],
      [/\$\d+|\$\$/, 'v'],
      num,
      [/[A-Za-z_][\w$]*/, (w, code, i) => {
        const lw = w.toLowerCase();
        if (lw === 'true' || lw === 'false') return 'l';
        if (SQL_TYPES.has(lw)) return 't';
        if (SQL_KW.has(lw)) return 'k';
        return nextIsParen(code, i + w.length) ? 'f' : '';
      }],
      ws,
      [/::|[(),;.=<>!+\-*/%|]/, 'p'],
    ],
    bash: [
      [/#[^\n]*/, (t, code, i) => (i === 0 || /\s/.test(code[i - 1]) ? 'c' : false)],
      [/'[^']*'?/, 's'],
      [/"(?:\\.|[^"\\])*"?/, 's'],
      [/\$\{[^}\n]*\}?|\$[A-Za-z_]\w*|\$[0-9@#?*$!-]/, 'v'],
      [/--?[A-Za-z][\w-]*/, (t, code, i) => (i > 0 && /[\s=]/.test(code[i - 1]) ? 'o' : false)],
      num,
      [/[A-Za-z_./~][\w./~:@%+-]*/, (w, code, i) => {
        if (BASH_KW.has(w) && atWordStart(code, i)) return 'k';
        let j = i - 1;
        while (j >= 0 && (code[j] === ' ' || code[j] === '\t')) j--;
        const prev = j < 0 ? '\n' : code[j];
        if ('\n|;&(`'.includes(prev)) return 'f';
        const before = code.slice(Math.max(0, j - 4), j + 1);
        if (/(?:^|\s)sudo$/.test(before)) return 'f';
        return '';
      }],
      ws,
      [/\|\||&&|[|&;<>()=\\]/, 'p'],
    ],
    powershell: [
      [/<#[\s\S]*?(?:#>|$)/, 'c'],
      [/#[^\n]*/, 'c'],
      [/'(?:''|[^'])*'?/, 's'],
      [/"(?:`.|[^"`])*"?/, 's'],
      [/\$\{[^}]*\}|\$[A-Za-z_][\w:]*/, 'v'],
      [/[A-Za-z]+-[A-Za-z][A-Za-z0-9]*/, (w, code, i) => (atWordStart(code, i) ? 'f' : false)],
      [/-[A-Za-z][\w]*/, (t, code, i) => (i > 0 && /\s/.test(code[i - 1]) ? 'o' : false)],
      num,
      [/[A-Za-z_][\w.]*/, (w) => (PS_KW.has(w.toLowerCase()) ? 'k' : /^\$?(true|false|null)$/i.test(w) ? 'l' : '')],
      ws,
      [/[{}()[\];,|=<>+\-*/%!.]/, 'p'],
    ],
    yaml: [
      [/#[^\n]*/, (t, code, i) => (i === 0 || /\s/.test(code[i - 1]) ? 'c' : false)],
      [/(?:---|\.\.\.)(?=\s|$)/, (t, code, i) => (linePrefix(code, i) === '' ? 'm' : false)],
      [/(?:"(?:\\.|[^"\\\n])*"|'(?:''|[^'\n])*'|[^\s#'"{}[\],:&*!|>-][^\n:#]*?|-[^\s\n:#][^\n:#]*?)(?=[ \t]*:(?:[ \t]|$|\n))/,
        (t, code, i) => (/^[ \t]*(?:-[ \t]+)*$/.test(linePrefix(code, i)) ? 'key' : false)],
      [/"(?:\\.|[^"\\\n])*"?/, 's'],
      [/'(?:''|[^'\n])*'?/, 's'],
      [/[&*][\w-]+/, 'a'],
      [/!{1,2}[\w/:-]*/, 'a'],
      [/[|>][+-]?(?=[ \t]*(?:\n|$))/, 'p'],
      [/-(?=[ \t]|\n|$)/, 'p'],
      [/[-+]?\d[\d_]*(?:\.\d+)?(?:e[-+]?\d+)?(?=[ \t]*(?:#|\n|$|,|\]|\}))/i, 'n'],
      [/(?:true|false|yes|no|on|off|null|~)(?=[ \t]*(?:#|\n|$|,|\]|\}))/i, (t, code, i) => (atWordStart(code, i) || code[i - 1] === ' ' ? 'l' : false)],
      [/[^\s#:,[\]{}]+/, ''],
      ws,
      [/[:,[\]{}]/, 'p'],
    ],
    json: [
      [/"(?:\\.|[^"\\])*"(?=\s*:)/, 'key'],
      [/"(?:\\.|[^"\\])*"?/, 's'],
      [/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, 'n'],
      [/\b(?:true|false|null)\b/, 'l'],
      [/\/\/[^\n]*/, 'c'],
      ws,
      [/[{}[\],:]/, 'p'],
    ],
    http: [
      [/(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|CONNECT|TRACE)(?= )/, (t, code, i) => (linePrefix(code, i) === '' ? 'k' : false)],
      [/HTTP\/[\d.]+/, 'm'],
      [/[A-Za-z][A-Za-z0-9-]*(?=:[ \t])/, (t, code, i) => (linePrefix(code, i) === '' ? 'key' : false)],
      [/\/[^\s]*/, (t, code, i) => (/^(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) $/.test(linePrefix(code, i)) ? 's' : false)],
      [/"(?:\\.|[^"\\])*"(?=\s*:)/, 'key'],
      [/"(?:\\.|[^"\\\n])*"?/, 's'],
      [/\b(?:true|false|null)\b/, 'l'],
      [/-?\d+(?:\.\d+)?/, (t, code, i) => (i > 0 && /[\w.-]/.test(code[i - 1]) ? '' : 'n')],
      [/[A-Za-z_][\w.-]*/, ''],
      ws,
      [/[{}[\],:;=]/, 'p'],
    ],
    lua: [
      [/--\[(=*)\[[\s\S]*?(?:\]\1\]|$)/, 'c'],
      [/--[^\n]*/, 'c'],
      [/\[(=*)\[[\s\S]*?(?:\]\1\]|$)/, 's'],
      [/"(?:\\.|[^"\\\n])*"?/, 's'],
      [/'(?:\\.|[^'\\\n])*'?/, 's'],
      num,
      [/[A-Za-z_]\w*/, (w, code, i) => {
        if (LUA_KW.has(w)) return 'k';
        if (w === 'true' || w === 'false' || w === 'nil') return 'l';
        if (LUA_BUILTIN.has(w)) return 'v';
        return nextIsParen(code, i + w.length) ? 'f' : '';
      }],
      ws,
      [/\.\.\.?|[=~<>]=|[{}()[\];,.#+\-*/%^=<>:]/, 'p'],
    ],
  };
  for (const k of Object.keys(LANGS)) LANGS[k] = LANGS[k].map(([re, cls]) => [sticky(re), cls]);

  // Line-based tokenisers for formats where rules are awkward.
  function propertiesTokens(code) {
    const out = [];
    code.split('\n').forEach((line, n) => {
      if (n) out.push(['', '\n']);
      const m = /^(\s*)([#!;].*)$/.exec(line);
      if (m) { out.push(['', m[1]], ['c', m[2]]); return; }
      const s = /^(\s*)(\[[^\]]*\])(.*)$/.exec(line);
      if (s) { out.push(['', s[1]], ['m', s[2]], ['', s[3]]); return; }
      const kv = /^(\s*)((?:\\.|[^=:\s])+)(\s*[=:]\s*|\s+)(.*)$/.exec(line);
      if (kv) { out.push(['', kv[1]], ['key', kv[2]], ['p', kv[3]], ['s', kv[4]]); return; }
      out.push(['', line]);
    });
    return out;
  }
  function xmlTokens(code) {
    const out = [];
    let i = 0;
    const push = (c, t) => { if (t) out.push([c, t]); };
    while (i < code.length) {
      const rest = code.slice(i);
      let m;
      if ((m = /^<!--[\s\S]*?(?:-->|$)/.exec(rest))) { push('c', m[0]); i += m[0].length; continue; }
      if ((m = /^<!\[CDATA\[[\s\S]*?(?:\]\]>|$)/.exec(rest))) { push('s', m[0]); i += m[0].length; continue; }
      if ((m = /^<\?[\s\S]*?(?:\?>|$)|^<![A-Za-z][^>]*>?/.exec(rest))) { push('m', m[0]); i += m[0].length; continue; }
      if ((m = /^<\/?[A-Za-z_][\w:.-]*/.exec(rest))) {
        push('tag', m[0]);
        i += m[0].length;
        // attributes until the tag closes
        while (i < code.length) {
          const r = code.slice(i);
          let a;
          if ((a = /^\/?>/.exec(r))) { push('tag', a[0]); i += a[0].length; break; }
          if ((a = /^\s+/.exec(r))) { push('', a[0]); i += a[0].length; continue; }
          if ((a = /^[A-Za-z_:][\w:.-]*/.exec(r))) { push('attr', a[0]); i += a[0].length; continue; }
          if ((a = /^=/.exec(r))) { push('p', a[0]); i += 1; continue; }
          if ((a = /^"[^"]*"?|^'[^']*'?/.exec(r))) { push('s', a[0]); i += a[0].length; continue; }
          push('', r[0]);
          i += 1;
        }
        continue;
      }
      if ((m = /^&[#\w]+;/.exec(rest))) { push('n', m[0]); i += m[0].length; continue; }
      m = /^[^<&]+/.exec(rest);
      const t = m ? m[0] : rest[0];
      push('', t);
      i += t.length;
    }
    return out;
  }

  const ALIAS = {
    sh: 'bash', shell: 'bash', zsh: 'bash', console: 'bash', terminal: 'bash', wsl: 'bash',
    ps: 'powershell', ps1: 'powershell', pwsh: 'powershell',
    yml: 'yaml', jsonc: 'json', html: 'xml', svg: 'xml', pom: 'xml',
    ini: 'properties', conf: 'properties', env: 'properties', cfg: 'properties',
    plaintext: 'text', txt: 'text', output: 'text', '': 'text',
  };
  const LABELS = {
    java: 'Java', sql: 'SQL', bash: 'Bash', powershell: 'PowerShell', yaml: 'YAML', json: 'JSON', http: 'HTTP',
    properties: 'Properties', lua: 'Lua', xml: 'XML', text: 'Text',
  };
  const norm = (lang) => {
    const l = String(lang || 'text').toLowerCase().trim();
    return ALIAS[l] || l;
  };

  /** Splits code into [class, text] tokens. Unknown languages give one plain token. */
  function tokens(code, lang) {
    code = String(code == null ? '' : code).replace(/\r\n?/g, '\n');
    const l = norm(lang);
    if (l === 'properties') return propertiesTokens(code);
    if (l === 'xml') return xmlTokens(code);
    const rules = LANGS[l];
    if (!rules) return [['', code]];
    const out = [];
    let i = 0;
    let plain = '';
    const n = code.length;
    outer: while (i < n) {
      for (let r = 0; r < rules.length; r++) {
        const re = rules[r][0];
        re.lastIndex = i;
        const m = re.exec(code);
        if (!m || !m[0].length) continue;
        const cls = rules[r][1];
        const c = typeof cls === 'function' ? cls(m[0], code, i) : cls;
        if (c === false) continue;
        if (plain) { out.push(['', plain]); plain = ''; }
        out.push([c, m[0]]);
        i += m[0].length;
        continue outer;
      }
      plain += code[i++];
    }
    if (plain) out.push(['', plain]);
    return out;
  }
  /** Highlighted HTML per line (spans never cross line breaks, so lines can be numbered or highlighted). */
  function lines(code, lang) {
    const res = [''];
    for (const [c, text] of tokens(code, lang)) {
      const parts = text.split('\n');
      for (let k = 0; k < parts.length; k++) {
        if (k > 0) res.push('');
        if (parts[k]) res[res.length - 1] += c ? `<span class="tk-${c}">${esc(parts[k])}</span>` : esc(parts[k]);
      }
    }
    return res;
  }
  const htmlOf = (code, lang) => lines(code, lang).join('\n');

  SD.highlight = { tokens, lines, html: htmlOf, norm, label: (l) => LABELS[norm(l)] || String(l || 'Text'), languages: Object.keys(LABELS) };
})(typeof window !== 'undefined' ? window : globalThis);
