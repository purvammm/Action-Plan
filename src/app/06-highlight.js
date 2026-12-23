// A small syntax highlighter for the languages used in the course. It runs
// only on code inside the current view, adds line numbers and line highlights
// (data-hl="3,5-7"), and wires the copy buttons.

const Highlight = (() => {
  const JAVA_KW = 'abstract assert boolean break byte case catch char class const continue default do double else enum exports extends final finally float for goto if implements import instanceof int interface long module native new non-sealed open opens package permits private protected provides public record requires return sealed short static strictfp super switch synchronized this throw throws to transient transitive try uses var void volatile when while with yield true false null';
  const KOTLIN_KW = 'as break class continue do else false for fun if in interface is null object package return super this throw true try typealias val var when while by catch constructor delegate dynamic field file finally get import init param property receiver set setparam where actual abstract annotation companion const crossinline data enum expect external final infix inline inner internal lateinit noinline open operator out override private protected public reified sealed suspend tailrec vararg plugins dependencies implementation testImplementation';
  const SQL_KW = 'select from where and or not insert into values update set delete create table index unique primary key foreign references on join left right inner outer full cross group by order having limit offset as distinct union all exists in is null like between case when then else end begin commit rollback transaction isolation level read committed repeatable serializable for share nowait skip locked returning with recursive alter add column drop constraint default check cascade explain analyze buffers costs timing verbose vacuum grant revoke if replace view sequence serial bigserial bigint integer int smallint numeric decimal text varchar char boolean timestamptz timestamp date uuid jsonb json true false generated always identity using do nothing conflict lateral row rows only fetch first next asc desc nulls last coalesce count sum avg min max now interval extract partition over window filter of';
  const BASH_KW = 'if then else elif fi for while until do done case esac in function return local export source set unset trap exit echo cd mkdir rm cp mv cat grep sed awk curl sudo';
  const sets = { java: JAVA_KW, kotlin: KOTLIN_KW, groovy: JAVA_KW + ' def', sql: SQL_KW, bash: BASH_KW };
  const kwSet = {};
  for (const [k, v] of Object.entries(sets)) kwSet[k] = new Set(v.split(/\s+/));

  const R = (s, f = '') => new RegExp(s, 'y' + f);
  const C_LIKE = [
    [R('"""[\\s\\S]*?"""'), 'str'],
    [R('//[^\\n]*'), 'com'],
    [R('/\\*[\\s\\S]*?\\*/'), 'com'],
    [R('"(?:[^"\\\\\\n]|\\\\.)*"'), 'str'],
    [R("'(?:[^'\\\\\\n]|\\\\.)*'"), 'str'],
    [R('@[A-Za-z_][\\w.]*'), 'ann'],
    [R('\\b0[xX][0-9a-fA-F_]+[lL]?\\b|\\b\\d[\\d_]*(?:\\.\\d+)?(?:[eE][+-]?\\d+)?[lLfFdD]?\\b'), 'num'],
    [R('[A-Za-z_$][\\w$]*'), 'word'],
  ];
  const RULES = {
    java: C_LIKE,
    kotlin: C_LIKE,
    groovy: C_LIKE,
    javascript: C_LIKE,
    xml: [
      [R('<!--[\\s\\S]*?-->'), 'com'],
      [R('</?[A-Za-z][\\w:.-]*'), 'tag'],
      [R('/?>'), 'tag'],
      [R('[A-Za-z_:][\\w:.-]*(?==)'), 'attr'],
      [R('"[^"]*"'), 'str'],
      [R("'[^']*'"), 'str'],
    ],
    yaml: [
      [R('#[^\\n]*'), 'com'],
      [R('(?:^|(?<=\\n))[ \\t]*-?[ \\t]*[\\w.$@/-]+(?=\\s*:(?:\\s|$))', 'm'), 'key'],
      [R('"(?:[^"\\\\\\n]|\\\\.)*"'), 'str'],
      [R("'[^'\\n]*'"), 'str'],
      [R('\\b(?:true|false|null|yes|no|on|off)\\b'), 'kw'],
      [R('\\b\\d+(?:\\.\\d+)?(?:ms|s|m|h|d|MB|GB|KB)?\\b'), 'num'],
      [R('\\$\\{[^}]*\\}'), 'ann'],
    ],
    properties: [
      [R('(?:^|(?<=\\n))[ \\t]*[#!][^\\n]*', 'm'), 'com'],
      [R('(?:^|(?<=\\n))[ \\t]*[^=:\\s#!][^=:\\n]*?(?=\\s*[=:])', 'm'), 'key'],
      [R('\\$\\{[^}]*\\}'), 'ann'],
      [R('\\b\\d+(?:\\.\\d+)?\\b'), 'num'],
      [R('\\b(?:true|false)\\b'), 'kw'],
    ],
    sql: [
      [R('--[^\\n]*'), 'com'],
      [R('/\\*[\\s\\S]*?\\*/'), 'com'],
      [R("'(?:[^']|'')*'"), 'str'],
      [R('"[^"\\n]*"'), 'type'],
      [R('\\b\\d+(?:\\.\\d+)?\\b'), 'num'],
      [R('[A-Za-z_][\\w$]*'), 'sqlword'],
    ],
    bash: [
      [R('#[^\\n]*'), 'com'],
      [R('"(?:[^"\\\\]|\\\\.)*"'), 'str'],
      [R("'[^']*'"), 'str'],
      [R('\\$\\{[^}]*\\}|\\$[A-Za-z_]\\w*|\\$\\d'), 'ann'],
      [R('(?<=\\s)--?[A-Za-z][\\w-]*'), 'key'],
      [R('[A-Za-z_][\\w.-]*'), 'word'],
    ],
    powershell: [
      [R('#[^\\n]*'), 'com'],
      [R('"(?:[^"`]|`.)*"'), 'str'],
      [R("'[^']*'"), 'str'],
      [R('\\$[A-Za-z_][\\w:]*'), 'ann'],
      [R('\\b[A-Z][a-z]+-[A-Z][A-Za-z]+\\b'), 'fn'],
      [R('(?<=\\s)-[A-Za-z]\\w*'), 'key'],
    ],
    json: [
      [R('"(?:[^"\\\\]|\\\\.)*"(?=\\s*:)'), 'key'],
      [R('"(?:[^"\\\\]|\\\\.)*"'), 'str'],
      [R('-?\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b'), 'num'],
      [R('\\b(?:true|false|null)\\b'), 'kw'],
    ],
    http: [
      [R('(?:^|(?<=\\n))(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|QUERY)\\b', 'm'), 'kw'],
      [R('(?:^|(?<=\\n))HTTP/[\\d.]+ \\d{3}[^\\n]*', 'm'), 'kw'],
      [R('(?:^|(?<=\\n))[A-Za-z][\\w-]*(?=:)', 'm'), 'key'],
      [R('"(?:[^"\\\\]|\\\\.)*"(?=\\s*:)'), 'attr'],
      [R('"(?:[^"\\\\]|\\\\.)*"'), 'str'],
      [R('\\b\\d+\\b'), 'num'],
    ],
    dockerfile: [
      [R('#[^\\n]*'), 'com'],
      [R('(?:^|(?<=\\n))\\s*(?:FROM|RUN|CMD|LABEL|EXPOSE|ENV|ADD|COPY|ENTRYPOINT|VOLUME|USER|WORKDIR|ARG|ONBUILD|STOPSIGNAL|HEALTHCHECK|SHELL)\\b', 'mi'), 'kw'],
      [R('"(?:[^"\\\\]|\\\\.)*"'), 'str'],
      [R('\\$\\{?[A-Za-z_]\\w*\\}?'), 'ann'],
    ],
  };
  RULES.toml = RULES.properties;
  RULES.ini = RULES.properties;
  RULES.shell = RULES.bash;
  RULES.sh = RULES.bash;
  RULES.yml = RULES.yaml;
  RULES.html = RULES.xml;

  function tokens(code, lang) {
    const rules = RULES[lang];
    const out = [];
    if (!rules) return [[code, null]];
    let i = 0;
    let plain = '';
    const kws = kwSet[lang] || kwSet.java;
    while (i < code.length) {
      let matched = false;
      for (const [re, cls] of rules) {
        re.lastIndex = i;
        const m = re.exec(code);
        if (m && m[0].length) {
          if (plain) {
            out.push([plain, null]);
            plain = '';
          }
          let c = cls;
          const t = m[0];
          if (cls === 'word') {
            if (kws.has(t)) c = 'kw';
            else if (/^[A-Z][A-Za-z0-9_]*$/.test(t) && lang !== 'bash') c = 'type';
            else if (code[i + t.length] === '(' && lang !== 'bash') c = 'fn';
            else c = null;
          } else if (cls === 'sqlword') c = kwSet.sql.has(t.toLowerCase()) ? 'kw' : null;
          out.push([t, c]);
          i += t.length;
          matched = true;
          break;
        }
      }
      if (!matched) {
        plain += code[i];
        i++;
      }
    }
    if (plain) out.push([plain, null]);
    return out;
  }

  function parseHl(spec) {
    const set = new Set();
    for (const part of String(spec || '').split(',')) {
      const m = /^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(part);
      if (!m) continue;
      const a = +m[1],
        b = m[2] ? +m[2] : a;
      for (let k = a; k <= b; k++) set.add(k);
    }
    return set;
  }

  function highlightBlock(codeEl) {
    if (codeEl.dataset.hl === 'done') return;
    const lang = ((codeEl.className.match(/lang-([\w+#.-]+)/) || [])[1] || 'text').toLowerCase();
    const src = codeEl.textContent;
    const holder = codeEl.closest('.code');
    const hl = parseHl(holder?.dataset.hl);
    const toks = tokens(src, lang);
    // split tokens into lines
    const lines = [[]];
    for (const [t, c] of toks) {
      const parts = t.split('\n');
      parts.forEach((p, k) => {
        if (k > 0) lines.push([]);
        if (p) lines[lines.length - 1].push([p, c]);
      });
    }
    if (lines.length > 1 && lines[lines.length - 1].length === 0) lines.pop();
    const html = lines
      .map((ln, k) => `<span class="ln${hl.has(k + 1) ? ' hl' : ''}" data-n="${k + 1}">${ln.map(([t, c]) => (c ? `<span class="tok-${c}">${U.esc(t)}</span>` : U.esc(t))).join('') || ' '}</span>`)
      .join('\n');
    codeEl.innerHTML = html;
    codeEl.dataset.hl = 'done';
    if (holder && (lines.length < 2 || lang === 'text')) holder.classList.add('plain');
  }

  function apply(root = document) {
    for (const el of root.querySelectorAll('pre > code[class*="lang-"]')) {
      if (el.closest('.terminal')) continue;
      highlightBlock(el);
    }
  }

  // Copy buttons: one delegated listener for the whole document.
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-copy]');
    if (!btn) return;
    const block = btn.closest('.code, .terminal');
    let text = '';
    if (block?.classList.contains('terminal')) {
      // copy only the commands, without prompts or output
      const cmds = [...block.querySelectorAll('.t-cmd .t-c')].map((x) => x.textContent);
      text = cmds.length ? cmds.join('\n') : block.querySelector('code')?.textContent || '';
    } else {
      const code = block?.querySelector('code');
      text = code ? [...code.querySelectorAll('.ln')].map((l) => l.textContent).join('\n') || code.textContent : '';
    }
    const ok = await U.copyText(text.replace(/\u00a0/g, ' '));
    btn.textContent = ok ? 'Copied' : 'Press Ctrl+C';
    btn.classList.toggle('copied', ok);
    setTimeout(() => {
      btn.textContent = 'Copy';
      btn.classList.remove('copied');
    }, 1600);
  });

  return { apply, tokens, highlightBlock };
})();
