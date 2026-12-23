/* 41-highlight.js — GA.highlight(code, lang): a small single-pass tokenizer highlighter (no libraries).
 * Output is always HTML-escaped; classes tk-kw tk-str tk-num tk-com tk-fn tk-op tk-var tk-type tk-key tk-prompt tk-out
 * (colours live in styles.css for both themes). Each language is a list of [class, regex] rules tried at the cursor. */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const kw = (words) => new RegExp(`\\b(?:${words.split(' ').join('|')})\\b`, 'y');
  const R = {
    py: [
      ['tk-com', /#[^\n]*/y],
      ['tk-str', /(?:[rRbBuUfF]{0,2})(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/y],
      ['tk-kw', kw('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case None True False self')],
      ['tk-type', kw('int float str bool list dict set tuple bytes object type Exception ValueError TypeError KeyError BaseModel Field')],
      ['tk-fn', /[A-Za-z_]\w*(?=\s*\()/y],
      ['tk-var', /@[\w.]+/y],
      ['tk-num', /\b(?:0x[\da-fA-F_]+|\d[\d_]*\.?\d*(?:[eE][+-]?\d+)?j?)\b/y],
      ['tk-op', /[-+*/%=<>!&|^~:]+/y],
    ],
    sh: [
      ['tk-com', /(?:^|(?<=\s))#[^\n]*/y],
      ['tk-str', /"(?:\\.|[^"\\])*"|'[^']*'/y],
      ['tk-var', /\$\{?[\w?@#*!-]+\}?/y],
      ['tk-kw', kw('if then else elif fi for while do done case esac in function return export local set unset source alias cd echo exit sudo')],
      ['tk-fn', /(?<=^|[\s|;&(])(?:uv|uvx|python3?|pip|ollama|curl|docker|psql|git|npm|npx|node|java|mvn|gcloud|kubectl|pytest|llama-server|vllm|make|bash|chmod|ls|cat|grep|export|pwsh|huggingface-cli|hf)\b/y],
      ['tk-key', /(?<=\s)--?[\w-]+=?/y],
      ['tk-num', /\b\d+(?:\.\d+)?\b/y],
      ['tk-op', /[|&;<>]+/y],
    ],
    ps: [
      ['tk-com', /#[^\n]*/y],
      ['tk-str', /"(?:`.|[^"`])*"|'[^']*'/y],
      ['tk-var', /\$[\w:]+/y],
      ['tk-kw', kw('if else elseif foreach for while function return param try catch finally throw exit')],
      ['tk-fn', /\b[A-Z][a-z]+-[A-Z][A-Za-z]+\b/y],
      ['tk-key', /(?<=\s)-[A-Za-z]+/y],
      ['tk-num', /\b\d+(?:\.\d+)?\b/y],
    ],
    sql: [
      ['tk-com', /--[^\n]*|\/\*[\s\S]*?\*\//y],
      ['tk-str', /'(?:''|[^'])*'/y],
      ['tk-kw', new RegExp('\\b(?:select|from|where|and|or|not|insert|into|values|update|set|delete|create|table|index|extension|if|exists|on|using|order|by|limit|offset|group|having|join|left|right|inner|outer|as|with|explain|analyze|alter|drop|grant|revoke|role|policy|enable|row|level|security|to|for|returning|primary|key|references|null|is|in|like|between|case|when|then|else|end|distinct|union|all|begin|commit|rollback|show|vacuum|default|unique|check|constraint|language|function|returns|declare|view|materialized|cast|coalesce|true|false)\\b', 'iy')],
      ['tk-type', /\b(?:vector|halfvec|sparsevec|bit|text|integer|int|bigint|serial|bigserial|real|float|double|precision|numeric|boolean|bool|jsonb|json|timestamptz|timestamp|date|uuid|varchar|tsvector|tsquery|hnsw|ivfflat)\b/iy],
      ['tk-fn', /[A-Za-z_]\w*(?=\s*\()/y],
      ['tk-num', /\b\d+(?:\.\d+)?\b/y],
      ['tk-op', /<->|<#>|<=>|<\+>|<~>|<%>|::|[-+*/=<>!@]+/y],
    ],
    json: [
      ['tk-key', /"(?:\\.|[^"\\])*"(?=\s*:)/y],
      ['tk-str', /"(?:\\.|[^"\\])*"/y],
      ['tk-kw', /\b(?:true|false|null)\b/y],
      ['tk-num', /-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/y],
    ],
    yaml: [
      ['tk-com', /(?:^|(?<=\s))#[^\n]*/y],
      ['tk-key', /[\w.\-/]+(?=\s*:(?:\s|$))/y],
      ['tk-str', /"(?:\\.|[^"\\])*"|'(?:''|[^'])*'/y],
      ['tk-kw', /\b(?:true|false|null|yes|no|on|off)\b/y],
      ['tk-num', /\b\d+(?:\.\d+)?\b/y],
      ['tk-op', /[-|>]\s/y],
    ],
    toml: [
      ['tk-com', /#[^\n]*/y],
      ['tk-type', /\[\[?[^\]\n]+\]\]?/y],
      ['tk-key', /[\w.\-"]+(?=\s*=)/y],
      ['tk-str', /"""[\s\S]*?"""|"(?:\\.|[^"\\])*"|'[^']*'/y],
      ['tk-kw', /\b(?:true|false)\b/y],
      ['tk-num', /\b\d+(?:\.\d+)?\b/y],
    ],
    java: [
      ['tk-com', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y],
      ['tk-str', /"""[\s\S]*?"""|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])'/y],
      ['tk-var', /@\w+/y],
      ['tk-kw', kw('abstract assert break case catch class const continue default do else enum extends final finally for if implements import instanceof interface native new package private protected public record return static super switch synchronized this throw throws try var void volatile while yield sealed permits null true false')],
      ['tk-type', /\b(?:[A-Z]\w*|int|long|double|float|boolean|char|byte|short)\b/y],
      ['tk-fn', /[a-z_]\w*(?=\s*\()/y],
      ['tk-num', /\b\d[\d_]*(?:\.\d+)?[lLfFdD]?\b/y],
      ['tk-op', /[-+*/%=<>!&|^~?:]+/y],
    ],
    js: [
      ['tk-com', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y],
      ['tk-str', /`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/y],
      ['tk-kw', kw('const let var function return if else for while do break continue new class extends import export from default async await try catch finally throw typeof instanceof in of this null undefined true false switch case interface type')],
      ['tk-fn', /[A-Za-z_$][\w$]*(?=\s*\()/y],
      ['tk-num', /\b\d+(?:\.\d+)?\b/y],
      ['tk-op', /=>|[-+*/%=<>!&|^~?:]+/y],
    ],
    docker: [
      ['tk-com', /#[^\n]*/y],
      ['tk-kw', /\b(?:FROM|AS|RUN|CMD|ENTRYPOINT|COPY|ADD|ENV|ARG|WORKDIR|EXPOSE|USER|VOLUME|HEALTHCHECK|LABEL|SHELL|ONBUILD|STOPSIGNAL)\b/y],
      ['tk-str', /"(?:\\.|[^"\\])*"/y],
      ['tk-var', /\$\{?\w+\}?/y],
      ['tk-key', /--[\w-]+=?/y],
    ],
    http: [
      ['tk-kw', /\b(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|HTTP\/[\d.]+)\b/y],
      ['tk-key', /^[\w-]+(?=:)/my],
      ['tk-num', /\b\d{3}\b/y],
      ['tk-str', /"(?:\\.|[^"\\])*"/y],
    ],
    ini: [
      ['tk-com', /[#;][^\n]*/y],
      ['tk-type', /\[[^\]\n]+\]/y],
      ['tk-key', /^[\w.\-]+(?=\s*=)/my],
      ['tk-str', /"(?:\\.|[^"\\])*"/y],
    ],
    md: [
      ['tk-kw', /^#{1,6} [^\n]*/my],
      ['tk-str', /`[^`\n]+`/y],
      ['tk-key', /\*\*[^*\n]+\*\*/y],
      ['tk-var', /\[[^\]\n]+\]\([^)\n]+\)/y],
    ],
  };
  const ALIAS = { python: 'py', py: 'py', bash: 'sh', shell: 'sh', sh: 'sh', zsh: 'sh', powershell: 'ps', ps1: 'ps', pwsh: 'ps', sql: 'sql', psql: 'sql', postgresql: 'sql', json: 'json', jsonl: 'json',
    yaml: 'yaml', yml: 'yaml', toml: 'toml', java: 'java', kotlin: 'java', javascript: 'js', js: 'js', mjs: 'js', typescript: 'js', ts: 'js', dockerfile: 'docker', docker: 'docker', http: 'http',
    ini: 'ini', env: 'ini', properties: 'ini', cfg: 'ini', markdown: 'md', md: 'md' };

  function tokenize(code, rules) {
    let out = '', i = 0, plain = '';
    const flush = () => { if (plain) { out += esc(plain); plain = ''; } };
    while (i < code.length) {
      let matched = false;
      for (const [cls, re] of rules) {
        re.lastIndex = i;
        const m = re.exec(code);
        if (m && m.index === i && m[0].length) {
          flush();
          out += `<span class="${cls}">${esc(m[0])}</span>`;
          i += m[0].length;
          matched = true;
          break;
        }
      }
      if (!matched) {
        // consume a run of characters that cannot start a token quickly (identifier chars or whitespace)
        const ch = code[i];
        if (/[A-Za-z_]/.test(ch)) { const m = /[A-Za-z_]\w*/y; m.lastIndex = i; const w = m.exec(code)[0]; plain += w; i += w.length; }
        else { plain += ch; i += 1; }
      }
    }
    flush();
    return out;
  }

  function consoleBlock(code, prompt) {
    const lines = code.split('\n');
    let inCmd = false;
    return lines.map((line) => {
      const p = prompt.exec(line);
      if (p) { inCmd = /\\\s*$/.test(line); return `<span class="tk-prompt">${esc(p[0])}</span>${tokenize(line.slice(p[0].length), R.sh)}`; }
      if (inCmd) { inCmd = /\\\s*$/.test(line); return tokenize(line, R.sh); }
      return `<span class="tk-out">${esc(line)}</span>`;
    }).join('\n');
  }

  GA.highlight = function highlight(code, lang) {
    code = String(code == null ? '' : code);
    const l = String(lang || 'text').toLowerCase();
    if (code.length > 200000) return esc(code);
    if (l === 'console' || l === 'terminal' || l === 'shell-session') return consoleBlock(code, /^\$ /);
    if (l === 'pwsh-session' || l === 'ps-session') return consoleBlock(code, /^PS[^>]*> /);
    const rules = R[ALIAS[l]];
    if (!rules) return esc(code);
    try { return tokenize(code, rules); } catch (e) { return esc(code); }
  };
})();
