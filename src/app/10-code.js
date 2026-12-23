/* Code blocks (B7): a small built-in syntax highlighter (no external library), copy buttons,
 * optional line highlights and terminal blocks that separate prompt, command and output.
 *   App.code.highlight(code, lang) -> HTML (escaped; token spans .tk-key|str|num|com|kw|fn|var|op|out|prompt)
 *   App.code.enhance(root)          highlights every .code block (div.code > pre > code.lang-x) and adds a copy button;
 *                                   data-file="path" labels the block, data-hl="2,4-6" highlights lines
 *   App.code.block({code, lang, file, hl}) -> Node
 *   App.code.terminal({cmd, out, note, prompt, lang, exit, label} | {steps: [...]}) -> Node; copy copies commands only
 *   App.code.copy(text) -> Promise<boolean>
 * Languages: yaml, bash/sh/console, dockerfile, json, java, python, go, text; simple support for diff, ini/toml/properties,
 * xml/html, sql, js, hcl, promql, cel, nginx and powershell. Owned by shell-core. */
'use strict';
(function () {
  const App = window.App;
  const h = App.h;
  const ui = App.ui;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  /** A token span; multi-line tokens are split per line so lines can be wrapped later. */
  const tok = (cls, text) => (cls ? String(text).split('\n').map((t) => (t ? `<span class="tk-${cls}">${esc(t)}</span>` : '')).join('\n') : esc(text));

  // ------------------------------------------------------------------ generic sticky-regex lexer
  function lexer(rules) {
    const compiled = rules.map(([re, cls]) => [new RegExp(re.source, re.flags.replace('g', '') + 'y'), cls]);
    return function run(src) {
      let out = '', plain = '', i = 0;
      const n = src.length;
      while (i < n) {
        let hit = false;
        for (let r = 0; r < compiled.length; r++) {
          const re = compiled[r][0];
          re.lastIndex = i;
          const m = re.exec(src);
          if (m && m[0].length) {
            const c = compiled[r][1];
            if (c == null) plain += m[0];
            else { if (plain) { out += esc(plain); plain = ''; } out += typeof c === 'function' ? c(m) : tok(c, m[0]); }
            i += m[0].length;
            hit = true;
            break;
          }
        }
        if (!hit) plain += src[i++];
      }
      if (plain) out += esc(plain);
      return out;
    };
  }
  const words = (list) => new RegExp('\\b(?:' + list.split(' ').join('|') + ')\\b');
  const NUM = /-?\b(?:0[xX][0-9a-fA-F_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?[lLfFdD]?)\b/;
  const DQ = /"(?:[^"\\\n]|\\.)*"/;
  const SQ = /'(?:[^'\\\n]|\\.)*'/;

  // ------------------------------------------------------------------ bash / sh
  const BASH_KW = new Set('if then else elif fi for while until do done case esac in function select return export local readonly declare unset source time'.split(' '));
  const CMD_PREFIX = new Set(['sudo', 'time', 'exec', 'xargs', 'nohup', 'watch', 'env', 'then', 'do', 'else', '!', 'command']);
  function bash(src, opts) {
    let out = '';
    let i = 0;
    const n = src.length;
    let cmdStart = true;
    let heredoc = null; // {delim, strip, yaml}
    let lineStartIdx = 0;
    while (i < n) {
      const c = src[i];
      if (c === '\n') {
        out += '\n';
        i++;
        if (heredoc) {
          // body lines up to the delimiter
          let body = '';
          while (i < n) {
            let j = src.indexOf('\n', i);
            if (j < 0) j = n;
            const line = src.slice(i, j);
            if ((heredoc.strip ? line.replace(/^\t+/, '') : line).trim() === heredoc.delim) {
              out += (body ? (heredoc.yaml ? yaml(body.replace(/\n$/, '')) : tok('str', body.replace(/\n$/, ''))) + '\n' : '') + tok('kw', line);
              i = j;
              body = null;
              break;
            }
            body += line + (j < n ? '\n' : '');
            i = j + 1;
          }
          if (body) out += heredoc.yaml ? yaml(body) : tok('str', body);
          heredoc = null;
        }
        if (!/\\\s*$/.test(src.slice(lineStartIdx, i - 1))) cmdStart = true;
        lineStartIdx = i;
        continue;
      }
      if (c === ' ' || c === '\t') { out += c; i++; continue; }
      const rest = src.slice(i, i + 400);
      let m;
      if (c === '#' && (i === 0 || /\s/.test(src[i - 1]))) { const j = src.indexOf('\n', i); const end = j < 0 ? n : j; out += tok('com', src.slice(i, end)); i = end; continue; }
      if ((m = /^<<(-?)\s*(['"]?)([A-Za-z_][\w]*)\2/.exec(rest))) {
        const line = src.slice(lineStartIdx, src.indexOf('\n', i) < 0 ? n : src.indexOf('\n', i));
        heredoc = { delim: m[3], strip: m[1] === '-', yaml: /kubectl|kustomize|helm|yaml|yml|kind\b/.test(line) };
        out += tok('op', '<<' + m[1]) + tok('kw', m[0].slice(2 + m[1].length));
        i += m[0].length;
        continue;
      }
      if (c === "'") { m = /^'[^']*'?/.exec(src.slice(i)); out += tok('str', m[0]); i += m[0].length; cmdStart = false; continue; }
      if (c === '"') { m = /^"(?:[^"\\]|\\[\s\S])*"?/.exec(src.slice(i)); out += tok('str', m[0]); i += m[0].length; cmdStart = false; continue; }
      if (c === '$') {
        if (src[i + 1] === '(') { out += tok('op', '$('); i += 2; cmdStart = true; continue; }
        if ((m = /^\$(?:\{[^}\n]*\}|[A-Za-z_]\w*|[0-9?$!#@*-])/.exec(rest))) { out += tok('var', m[0]); i += m[0].length; cmdStart = false; continue; }
      }
      if ((m = /^(?:\|\||&&|;;|[|;&])/.exec(rest))) { out += tok('op', m[0]); i += m[0].length; cmdStart = true; continue; }
      if ((m = /^(?:\d?>>?&?\d?|<(?!<)|\(|\)|\{(?=\s)|\}|`)/.exec(rest))) { out += tok('op', m[0]); i += m[0].length; if (m[0] === '(' || m[0] === '{' || m[0] === '`') cmdStart = true; continue; }
      if (c === '\\' && src[i + 1] === '\n') { out += tok('op', '\\'); i++; continue; }
      m = /^(?:[^\s|&;<>()'"`$#\\{}]|\\.|#)+/.exec(rest);
      if (!m) { out += esc(c); i++; continue; }
      const w = m[0];
      if (cmdStart) {
        if (/^[A-Za-z_]\w*=/.test(w)) { const k = w.indexOf('='); out += tok('var', w.slice(0, k)) + tok('op', '=') + esc(w.slice(k + 1)); }
        else if (BASH_KW.has(w)) { out += tok('kw', w); cmdStart = !['in', 'function', 'export', 'local', 'readonly', 'declare', 'unset', 'source', 'return', 'select'].includes(w) ? true : false; i += w.length; continue; }
        else { out += tok('fn', w); cmdStart = CMD_PREFIX.has(w); i += w.length; continue; }
        i += w.length;
        continue;
      }
      if (/^--?[A-Za-z0-9][\w.-]*(=.*)?$/.test(w) && w !== '-') {
        const k = w.indexOf('=');
        out += k > 0 ? tok('key', w.slice(0, k)) + tok('op', '=') + esc(w.slice(k + 1)) : tok('key', w);
      } else if (/^-?\d+(\.\d+)?[a-zA-Z%]{0,3}$/.test(w)) out += tok('num', w);
      else out += esc(w);
      i += w.length;
    }
    void opts;
    return out;
  }

  // ------------------------------------------------------------------ console: "$ cmd" lines are commands, the rest is output
  const PROMPT_RE = /^(\s*)((?:[\w.@~:/-]*[$#%>]|PS[^>\n]*>|❯)\s)(.*)$/;
  function consoleHl(src) {
    const lines = src.split('\n');
    if (!lines.some((l) => /^\s*(\$|PS[^>]*>|❯)\s/.test(l))) return bash(src);
    let cont = false;
    return lines.map((l) => {
      const m = !cont && /^\s*(\$|PS[^>]*>|❯)\s/.test(l) ? PROMPT_RE.exec(l) : null;
      if (m) { cont = /\\\s*$/.test(m[3]); return esc(m[1]) + `<span class="tk-prompt" aria-hidden="true">${esc(m[2])}</span>` + bash(m[3]); }
      if (cont) { cont = /\\\s*$/.test(l); return bash(l); }
      return tok('out', l);
    }).join('\n');
  }
  /** The commands of a console block (prompt removed), for copying. */
  function consoleCommands(src) {
    const lines = src.split('\n');
    if (!lines.some((l) => /^\s*(\$|PS[^>]*>|❯)\s/.test(l))) return src;
    const out = [];
    let cont = false;
    for (const l of lines) {
      const m = /^\s*(?:\$|PS[^>]*>|❯)\s(.*)$/.exec(l);
      if (!cont && m) { out.push(m[1]); cont = /\\\s*$/.test(m[1]); }
      else if (cont) { out.push(l); cont = /\\\s*$/.test(l); }
    }
    return out.join('\n');
  }

  // ------------------------------------------------------------------ YAML (line based, block scalars aware)
  const YAML_SCALAR = /^(?:true|false|yes|no|on|off|null|~|True|False|TRUE|FALSE|Null|NULL|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|0x[0-9a-fA-F]+|\.inf|-\.inf|\.nan)$/;
  function yamlValue(v) {
    // value text after "key:" or "- " (may include a trailing comment)
    let out = '';
    let i = 0;
    const n = v.length;
    while (i < n) {
      const c = v[i];
      if (c === '#' && (i === 0 || /\s/.test(v[i - 1]))) { out += tok('com', v.slice(i)); break; }
      if (c === '"') { const m = /^"(?:[^"\\]|\\.)*"?/.exec(v.slice(i)); out += tok('str', m[0]); i += m[0].length; continue; }
      if (c === "'") { const m = /^'(?:[^']|'')*'?/.exec(v.slice(i)); out += tok('str', m[0]); i += m[0].length; continue; }
      if ((c === '&' || c === '*') && /[\w-]/.test(v[i + 1] || '')) { const m = /^[&*][\w.-]+/.exec(v.slice(i)); out += tok('var', m[0]); i += m[0].length; continue; }
      if (c === '!' && (i === 0 || /\s/.test(v[i - 1]))) { const m = /^!!?[\w/.-]*/.exec(v.slice(i)); out += tok('kw', m[0]); i += m[0].length; continue; }
      if (/[[\]{},]/.test(c)) { out += tok('op', c); i++; continue; }
      if (/\s/.test(c)) { out += c; i++; continue; }
      // plain scalar up to the next comment, flow indicator or end
      const m = /^(?:[^\s#,[\]{}]|#(?!\s)|\s+(?!#|\s*$)(?=[^\s,[\]{}]))+/.exec(v.slice(i)) || [c];
      const w = m[0];
      out += YAML_SCALAR.test(w.trim()) ? tok('num', w) : esc(w);
      i += w.length;
    }
    return out;
  }
  function yaml(src) {
    const lines = src.split('\n');
    let block = -1; // indent of the line that opened a block scalar (| or >)
    return lines.map((line) => {
      const ind = /^\s*/.exec(line)[0].length;
      if (block >= 0) {
        if (!line.trim() || ind > block) return tok('str', line);
        block = -1;
      }
      if (/^\s*#/.test(line)) return tok('com', line);
      if (/^(?:---|\.\.\.)(\s|$)/.test(line)) return tok('op', line.slice(0, 3)) + yamlValue(line.slice(3));
      const m = /^(\s*)((?:-\s+)*)(?:("(?:[^"\\]|\\.)*"|'[^']*'|[^\s#'"{[\]},&*!|>%@`][^#]*?|[\w.-]+)(\s*:)(?=\s|$))?(.*)$/.exec(line);
      if (!m) return esc(line);
      const [, sp, dashes, key, colon, rest] = m;
      let out = esc(sp) + (dashes ? tok('op', dashes) : '');
      if (key != null && colon) out += tok('key', key) + tok('op', colon);
      const r = rest;
      if (/^\s*[|>][-+0-9]*\s*(#.*)?$/.test(r)) { block = key != null ? ind + (dashes ? dashes.length : 0) : ind; out += r.replace(/^(\s*)([|>][-+0-9]*)(\s*)(#.*)?$/, (x, a, b, c2, d) => esc(a) + tok('op', b) + esc(c2) + (d ? tok('com', d) : '')); return out; }
      return out + yamlValue(r);
    }).join('\n');
  }

  // ------------------------------------------------------------------ Dockerfile
  const DOCKER_INS = /^(\s*)(FROM|RUN|CMD|LABEL|MAINTAINER|EXPOSE|ENV|ADD|COPY|ENTRYPOINT|VOLUME|USER|WORKDIR|ARG|ONBUILD|STOPSIGNAL|HEALTHCHECK|SHELL)\b(.*)$/i;
  function dockerArgs(s) {
    return s.replace(/(\s)(--[\w-]+)(=?)([^\s]*)|("(?:[^"\\]|\\.)*")|(\$\{[^}]*\}|\$[A-Za-z_]\w*)|(\s)(AS|as)(\s+)([\w.-]+)|(#.*$)|([^\s"$#]+|\s+|.)/g, (x, s1, flag, eq, val, str, v, s2, as, s3, name, com, other) => {
      if (flag) return s1 + tok('key', flag) + (eq ? tok('op', eq) : '') + esc(val || '');
      if (str) return tok('str', str);
      if (v) return tok('var', v);
      if (as) return s2 + tok('kw', as) + s3 + tok('fn', name);
      if (com) return tok('com', com);
      return esc(other);
    });
  }
  function dockerfile(src) {
    const lines = src.split('\n');
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^\s*#/.test(line)) { out.push(tok('com', line)); continue; }
      const m = DOCKER_INS.exec(line);
      if (!m) { out.push(dockerArgs(line)); continue; }
      const ins = m[2].toUpperCase();
      if ((ins === 'RUN' || ins === 'CMD' || ins === 'ENTRYPOINT') && !/^\s*\[/.test(m[3])) {
        // shell form: gather continuation lines and highlight them as bash
        let body = m[3];
        let j = i;
        while (/\\\s*$/.test(lines[j]) && j + 1 < lines.length) { j++; body += '\n' + lines[j]; }
        const flags = /^(\s*(?:--[\w-]+=?\S*\s+)*)/.exec(body)[1];
        out.push(esc(m[1]) + tok('kw', m[2]) + dockerArgs(flags) + bash(body.slice(flags.length)));
        i = j;
        continue;
      }
      out.push(esc(m[1]) + tok('kw', m[2]) + dockerArgs(m[3]));
    }
    return out.join('\n');
  }

  // ------------------------------------------------------------------ other languages
  const json = lexer([
    [/"(?:[^"\\\n]|\\.)*"(?=\s*:)/, 'key'], [DQ, 'str'], [/-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/, 'num'], [/\b(?:true|false|null)\b/, 'num'], [/[{}[\],:]/, 'op'],
  ]);
  const JAVA_KW = 'abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while var record sealed permits yield non-sealed';
  const java = lexer([
    [/\/\*[\s\S]*?\*\//, 'com'], [/\/\/[^\n]*/, 'com'], [/"""[\s\S]*?"""/, 'str'], [DQ, 'str'], [/'(?:[^'\\\n]|\\.)'/, 'str'],
    [/@[A-Za-z_][\w.]*/, 'fn'], [/\b(?:true|false|null)\b/, 'num'], [words(JAVA_KW), 'kw'], [/[A-Za-z_]\w*(?=\s*\()/, 'fn'], [/\b[A-Z][\w]*\b/, 'key'], [NUM, 'num'], [/[A-Za-z_]\w*/, null],
  ]);
  const PY_KW = 'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case';
  const python = lexer([
    [/#[^\n]*/, 'com'], [/[rRbBfFuU]{0,2}"""[\s\S]*?"""/, 'str'], [/[rRbBfFuU]{0,2}'''[\s\S]*?'''/, 'str'], [/[rRbBfFuU]{0,2}"(?:[^"\\\n]|\\.)*"/, 'str'], [/[rRbBfFuU]{0,2}'(?:[^'\\\n]|\\.)*'/, 'str'],
    [/@[A-Za-z_][\w.]*/, 'fn'], [/\b(?:True|False|None)\b/, 'num'], [words(PY_KW), 'kw'], [/\b(?:print|len|range|open|int|str|float|dict|list|set|tuple|isinstance|enumerate|zip|map|filter|sorted|sum|min|max|abs|any|all|super|type|self)\b/, 'fn'],
    [/[A-Za-z_]\w*(?=\s*\()/, 'fn'], [NUM, 'num'], [/[A-Za-z_]\w*/, null],
  ]);
  const GO_KW = 'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var';
  const go = lexer([
    [/\/\*[\s\S]*?\*\//, 'com'], [/\/\/[^\n]*/, 'com'], [/`[^`]*`/, 'str'], [DQ, 'str'], [/'(?:[^'\\\n]|\\.)+'/, 'str'],
    [/\b(?:true|false|nil|iota)\b/, 'num'], [words(GO_KW), 'kw'], [/\b(?:bool|byte|complex64|complex128|error|float32|float64|int|int8|int16|int32|int64|rune|string|uint|uint8|uint16|uint32|uint64|uintptr|any)\b/, 'key'],
    [/[A-Za-z_]\w*(?=\s*\()/, 'fn'], [NUM, 'num'], [/[A-Za-z_]\w*/, null],
  ]);
  const JS_KW = 'await break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new return super switch this throw try typeof var void while with yield async of';
  const js = lexer([
    [/\/\*[\s\S]*?\*\//, 'com'], [/\/\/[^\n]*/, 'com'], [/`(?:[^`\\]|\\.)*`/, 'str'], [DQ, 'str'], [SQ, 'str'],
    [/\b(?:true|false|null|undefined|NaN)\b/, 'num'], [words(JS_KW), 'kw'], [/[A-Za-z_$][\w$]*(?=\s*\()/, 'fn'], [NUM, 'num'], [/[A-Za-z_$][\w$]*/, null],
  ]);
  const ini = lexer([
    [/^[ \t]*[#;][^\n]*/m, 'com'], [/^[ \t]*\[[^\]\n]*\]/m, 'kw'], [/^[ \t]*[\w.\-"]+(?=[ \t]*[=:])/m, 'key'], [DQ, 'str'], [SQ, 'str'], [/\b(?:true|false)\b/, 'num'], [NUM, 'num'], [/[A-Za-z_]\w*/, null],
  ]);
  const xml = lexer([
    [/<!--[\s\S]*?-->/, 'com'], [/<\/?[\w:.-]+/, 'kw'], [/\/?>/, 'kw'], [/[\w:.-]+(?==)/, 'key'], [DQ, 'str'], [SQ, 'str'],
  ]);
  const SQL_KW = 'select from where and or not insert into values update set delete create table index view drop alter add primary key foreign references join left right inner outer on group by order having limit offset as distinct union all case when then else end null is in like between exists returning begin commit rollback grant revoke';
  const sql = lexer([[/--[^\n]*/, 'com'], [/\/\*[\s\S]*?\*\//, 'com'], [SQ, 'str'], [DQ, 'key'], [new RegExp('\\b(?:' + SQL_KW.split(' ').join('|') + ')\\b', 'i'), 'kw'], [NUM, 'num'], [/[A-Za-z_]\w*/, null]]);
  const generic = lexer([
    [/\/\*[\s\S]*?\*\//, 'com'], [/(?:\/\/|#)[^\n]*/, 'com'], [DQ, 'str'], [SQ, 'str'], [/\b(?:true|false|null|nil)\b/, 'num'],
    [/\b(?:if|else|for|in|return|function|let|resource|variable|module|output|locals|data|provider|by|without|sum|rate|avg|max|min|count|has|all|exists|server|location|listen|proxy_pass|param|foreach|switch)\b/, 'kw'],
    [/[A-Za-z_][\w.]*(?=\s*\()/, 'fn'], [/[A-Za-z_][\w-]*(?=\s*[=:{])/, 'key'], [/\$[A-Za-z_][\w:]*|\$\{[^}]*\}/, 'var'], [NUM, 'num'], [/[A-Za-z_]\w*/, null],
  ]);
  function diff(src) {
    return src.split('\n').map((l) => (/^\+(?!\+\+)/.test(l) ? tok('ins', l) : /^-(?!--)/.test(l) ? tok('del', l) : /^@@/.test(l) ? tok('hunk', l) : /^(?:diff |index |\+\+\+|---)/.test(l) ? tok('com', l) : esc(l))).join('\n');
  }

  const LANGS = {
    yaml, yml: yaml, bash, sh: bash, shell: bash, zsh: bash, console: consoleHl, dockerfile, docker: dockerfile, containerfile: dockerfile,
    json, java, python, py: python, go, golang: go, js, javascript: js, ts: js, typescript: js, ini, toml: ini, properties: ini, cfg: ini, conf: ini, env: ini,
    xml, html: xml, svg: xml, sql, diff, patch: diff, hcl: generic, promql: generic, cel: generic, nginx: generic, powershell: bash, ps1: bash, rego: generic, groovy: java, kotlin: java,
  };
  const LABEL = { yaml: 'YAML', bash: 'Bash', console: 'Terminal', dockerfile: 'Dockerfile', json: 'JSON', java: 'Java', python: 'Python', go: 'Go', text: 'Text', js: 'JavaScript', javascript: 'JavaScript', ini: 'INI', toml: 'TOML', properties: 'Properties', xml: 'XML', html: 'HTML', sql: 'SQL', diff: 'Diff', hcl: 'HCL', promql: 'PromQL', cel: 'CEL', nginx: 'nginx', powershell: 'PowerShell', ps1: 'PowerShell', sh: 'Shell' };

  /** Highlight code; returns escaped HTML. Unknown languages and very large inputs are escaped only. */
  function highlight(code, lang) {
    const src = String(code == null ? '' : code).replace(/\r\n?/g, '\n');
    const fn = LANGS[String(lang || 'text').toLowerCase()];
    if (!fn || src.length > 200000) return esc(src);
    try { return fn(src); } catch (e) { console.error(e); return esc(src); }
  }

  /** "2,4-6" -> Set of line numbers (1-based). */
  function lineSet(spec) {
    const out = new Set();
    for (const part of String(spec || '').split(',')) {
      const m = /^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(part);
      if (!m) continue;
      const a = +m[1], b = m[2] ? +m[2] : a;
      for (let i = Math.min(a, b); i <= Math.max(a, b) && i - a < 2000; i++) out.add(i);
    }
    return out;
  }
  function wrapLines(html, hl) {
    return html.split('\n').map((l, i) => `<span class="line${hl.has(i + 1) ? ' hl' : ''}">${l || ' '}</span>`).join('');
  }

  // ------------------------------------------------------------------ copy
  async function copy(text) {
    text = String(text == null ? '' : text);
    try {
      if (navigator.clipboard && window.isSecureContext !== false) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) { /* fall back */ }
    try {
      const ta = h('textarea', { readonly: true, 'aria-hidden': 'true', style: { position: 'fixed', top: '-1000px', left: '0', opacity: '0' } });
      ta.value = text;
      (document.querySelector('dialog[open]') || document.body).appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) { return false; }
  }
  function copyButton(getText, label, selectEl) {
    const lab = h('span.copy-label', 'Copy');
    const btn = h('button.copy-btn', { type: 'button', 'aria-label': label || 'Copy code' }, ui.icon('copy', 16), lab);
    let t = null;
    btn.addEventListener('click', async () => {
      const ok = await copy(getText());
      clearTimeout(t);
      btn.classList.toggle('is-copied', ok);
      btn.replaceChildren(ui.icon(ok ? 'check' : 'copy', 16), h('span.copy-label', ok ? 'Copied' : 'Press Ctrl+C'));
      if (ui.announce) ui.announce(ok ? 'Copied to the clipboard.' : 'Copying failed. The text is selected: press Ctrl+C or Command+C.');
      if (!ok && selectEl) { const r = document.createRange(); r.selectNodeContents(selectEl); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
      t = setTimeout(() => { btn.classList.remove('is-copied'); btn.replaceChildren(ui.icon('copy', 16), h('span.copy-label', 'Copy')); }, 1800);
    });
    return btn;
  }

  // Scrollable blocks must be reachable by keyboard (WCAG 2.1.1): those that overflow get a tab stop.
  // A ResizeObserver re-checks a block whenever its box changes, for example when a tab or <details> shows it.
  const SCROLLERS = '.code pre, .term-out, .term-cmd';
  function checkScroll(el) {
    if (!el.isConnected) return;
    const over = el.clientWidth > 0 && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
    if (over && !el.hasAttribute('tabindex')) { el.setAttribute('tabindex', '0'); el.dataset.scrollFocus = '1'; }
    else if (!over && el.dataset.scrollFocus) { el.removeAttribute('tabindex'); delete el.dataset.scrollFocus; }
  }
  const ro = 'ResizeObserver' in window ? new ResizeObserver((entries) => { for (const en of entries) checkScroll(en.target); }) : null;
  const observed = new Set();
  function markScrollable(root) {
    const els = root.matches && root.matches(SCROLLERS) ? [root] : App.$$(SCROLLERS, root);
    for (const el of els) {
      if (ro) { if (!observed.has(el)) { observed.add(el); ro.observe(el); } }
      else requestAnimationFrame(() => checkScroll(el));
    }
  }
  /** Forget blocks that left the page (called by the router on every route change). */
  function forgetDetached() { for (const el of Array.from(observed)) if (!el.isConnected) { observed.delete(el); if (ro) ro.unobserve(el); } }
  window.addEventListener('resize', App.util.debounce(() => { for (const el of observed) checkScroll(el); }, 200));
  document.addEventListener('toggle', (e) => { if (e.target && e.target.tagName === 'DETAILS') for (const el of App.$$(SCROLLERS, e.target)) checkScroll(el); }, true);

  /** Highlight and add copy buttons to every .code block in root that has not been enhanced yet. */
  function enhance(root) {
    root = root || document;
    const blocks = root.matches && root.matches('.code') ? [root] : App.$$('.code', root);
    let any = false;
    for (const block of blocks) {
      if (block.dataset.enhanced) continue;
      const code = block.querySelector('pre > code') || block.querySelector('code');
      const pre = code && code.closest('pre');
      if (!code || !pre) continue;
      block.dataset.enhanced = '1';
      any = true;
      const lang = (block.dataset.lang || (/(?:^|\s)lang(?:uage)?-([\w+-]+)/.exec(code.className) || [])[1] || 'text').toLowerCase();
      const text = code.textContent.replace(/\n$/, '');
      let html = highlight(text, lang);
      if (block.dataset.hl) html = wrapLines(html, lineSet(block.dataset.hl));
      code.innerHTML = html;
      const label = block.dataset.file || block.dataset.title || LABEL[lang] || lang.toUpperCase();
      pre.setAttribute('aria-label', `${label} code`);
      const getText = () => (lang === 'console' ? consoleCommands(text) : text);
      const bar = h('div.code-bar', h('span.code-label', { class: block.dataset.file ? 'is-file' : null }, label), copyButton(getText, lang === 'console' ? 'Copy the commands' : `Copy ${label}`, code));
      block.insertBefore(bar, block.firstChild);
    }
    if (any || root === document) markScrollable(root);
  }

  /** A ready-made, enhanced code block. */
  function block(o) {
    const lang = String(o.lang || 'text').toLowerCase();
    const el = h('div.code', { dataset: { lang, ...(o.file ? { file: o.file } : {}), ...(o.hl ? { hl: String(o.hl) } : {}) } }, h('pre', h('code', { class: 'lang-' + lang }, String(o.code == null ? '' : o.code))));
    enhance(el);
    return el;
  }

  /** Terminal block: prompt, command and output kept apart; the copy button copies the commands only. */
  function terminal(o = {}) {
    const steps = o.steps || [{ cmd: o.cmd, out: o.out, note: o.note, exit: o.exit, lang: o.lang }];
    const prompt = o.prompt || '$';
    const cmds = steps.map((s) => String(s.cmd == null ? '' : s.cmd)).filter((c) => c.trim());
    const box = h('div.terminal');
    const body = h('div.term-body');
    for (const s of steps) {
      const cmd = String(s.cmd == null ? '' : s.cmd).replace(/\r\n?/g, '\n');
      if (cmd.trim()) {
        const lines = bash(cmd).split('\n');
        const raw = cmd.split('\n');
        let cont = false;
        let doc = null; // heredoc delimiter while inside one
        const html = lines.map((l, i) => {
          const p = i === 0 || (!cont && !doc) ? prompt : '>';
          const rawLine = raw[i] || '';
          if (doc) { if (rawLine.trim() === doc) doc = null; }
          else { const d = /<<-?\s*['"]?([A-Za-z_]\w*)/.exec(rawLine); if (d) doc = d[1]; }
          cont = /\\\s*$/.test(rawLine);
          return `<span class="term-line"><span class="term-prompt" aria-hidden="true">${esc(p)} </span><span class="term-input">${l || ' '}</span></span>`;
        }).join('');
        const pre = h('pre.term-cmd', { 'aria-label': 'Command' });
        pre.innerHTML = `<code>${html}</code>`;
        body.appendChild(pre);
      }
      if (s.out != null && String(s.out) !== '') {
        const out = h('pre.term-out', { 'aria-label': 'Output' });
        const ol = String(s.lang || 'text').toLowerCase();
        out.innerHTML = `<code>${ol !== 'text' && LANGS[ol] && ol !== 'console' && ol !== 'bash' ? highlight(String(s.out), ol) : esc(String(s.out))}</code>`;
        body.appendChild(out);
      }
      if (s.exit != null && Number(s.exit) !== 0) body.appendChild(h('p.term-exit', h('span.badge.badge-warn', `exit code ${s.exit}`)));
      if (s.note) body.appendChild(h('p.term-note', String(s.note)));
    }
    box.append(
      h('div.term-bar', h('span.term-dots', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('span.term-label', o.label || 'Terminal'),
        cmds.length ? copyButton(() => cmds.join('\n'), cmds.length > 1 ? 'Copy the commands' : 'Copy the command') : null),
      body);
    markScrollable(box);
    return box;
  }

  App.code = { highlight, enhance, block, terminal, copy, consoleCommands, lineSet, LABEL, markScrollable, _forgetDetached: forgetDetached };

  // Enhance code that screens add later (tabs, accordions, async content) without each screen calling enhance().
  if ('MutationObserver' in window) {
    let pending = false;
    const mo = new MutationObserver((records) => {
      if (pending) return;
      for (const r of records) for (const n of r.addedNodes) {
        if (n.nodeType === 1 && (n.matches('.code:not([data-enhanced])') || n.querySelector('.code:not([data-enhanced])'))) {
          pending = true;
          Promise.resolve().then(() => { pending = false; if (App.layout && App.layout.main) enhance(App.layout.main); });
          return;
        }
      }
    });
    App.on('ready', () => { if (App.layout && App.layout.main) mo.observe(App.layout.main, { childList: true, subtree: true }); });
  }
})();
