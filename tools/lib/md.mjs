// A small, strict Markdown subset rendered to HTML at build time.
// Supported blocks: paragraphs, #### headings (h3-h5), lists (- and 1.),
// pipe tables, fenced code (```lang title="..." hl="3,5-7"), terminal
// fences (```terminal), callouts (> [!TIP] / [!WARN] / [!INTERVIEW] /
// [!PROD] / [!NOTE] / [!LEGACY]), blockquotes and {{diagram:id}} slots.
// Inline: `code`, ``code with ` inside``, **bold**, *italic*, [text](url),
// [[glossary term]] and [[term|shown text]].
// Everything else is escaped, so authors can write List<String> safely.

export const CALLOUTS = {
  TIP: 'Tip',
  WARN: 'Watch out',
  INTERVIEW: 'Interview',
  PROD: 'In production',
  NOTE: 'Note',
  LEGACY: 'Legacy, for migration',
};

export function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function slug(s) {
  return String(s)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[`'"’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ctx collects references for validation: { links:[], gloss:[], diagrams:[], codeBlocks:[] }
export function inline(text, ctx = {}) {
  let s = String(text ?? '');
  const out = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    // code span: count backticks
    if (ch === '`') {
      let n = 0;
      while (s[i + n] === '`') n++;
      const fence = '`'.repeat(n);
      const end = s.indexOf(fence, i + n);
      if (end > -1) {
        let code = s.slice(i + n, end);
        if (n > 1) code = code.replace(/^ | $/g, '');
        out.push('<code>' + esc(code) + '</code>');
        (ctx.inlineCode ||= []).push(code);
        i = end + n;
        continue;
      }
    }
    // glossary [[term]] or [[term|text]]
    if (ch === '[' && s[i + 1] === '[') {
      const end = s.indexOf(']]', i + 2);
      if (end > -1) {
        const inner = s.slice(i + 2, end);
        const [term, shown] = inner.split('|');
        (ctx.gloss ||= []).push(term.trim());
        out.push(
          `<a class="gloss" href="#/reference/glossary/${slug(term)}" data-term="${esc(slug(term))}">${inline(
            (shown ?? term).trim(),
            ctx,
          )}</a>`,
        );
        i = end + 2;
        continue;
      }
    }
    // link [text](url)
    if (ch === '[') {
      const m = /^\[([^\]]+)\]\(([^)\s]+)\)/.exec(s.slice(i));
      if (m) {
        const url = m[2];
        (ctx.links ||= []).push(url);
        const ext = /^https?:\/\//.test(url);
        const attrs = ext ? ' target="_blank" rel="noopener noreferrer"' : '';
        out.push(`<a href="${esc(url)}"${attrs}>${inline(m[1], ctx)}</a>`);
        i += m[0].length;
        continue;
      }
    }
    // bold
    if (ch === '*' && s[i + 1] === '*') {
      const end = s.indexOf('**', i + 2);
      if (end > -1) {
        out.push('<strong>' + inline(s.slice(i + 2, end), ctx) + '</strong>');
        i = end + 2;
        continue;
      }
    }
    // italic (single *word*), not when surrounded by spaces (a * b)
    if (ch === '*' && s[i + 1] && s[i + 1] !== ' ') {
      const end = s.indexOf('*', i + 1);
      if (end > -1 && s[end - 1] !== ' ') {
        out.push('<em>' + inline(s.slice(i + 1, end), ctx) + '</em>');
        i = end + 1;
        continue;
      }
    }
    out.push(esc(ch));
    i++;
  }
  return out.join('');
}

function parseFenceInfo(info) {
  const lang = (info.match(/^([\w+#.-]+)/) || [, 'text'])[1];
  const title = (info.match(/title="([^"]*)"/) || [, ''])[1];
  const hl = (info.match(/hl="([^"]*)"/) || [, ''])[1];
  return { lang, title, hl };
}

export function codeBlock(code, { lang = 'text', title = '', hl = '', label = '' } = {}) {
  const head =
    `<div class="code-head">` +
    (title ? `<span class="code-title">${esc(title)}</span>` : `<span class="code-lang">${esc(lang)}</span>`) +
    (label ? `<span class="badge badge-muted">${esc(label)}</span>` : '') +
    `<button type="button" class="copy-btn" data-copy aria-label="Copy code">Copy</button></div>`;
  if (lang === 'terminal' || lang === 'console') {
    // $ command lines vs output lines; PS> for PowerShell
    const lines = code.replace(/\n$/, '').split('\n');
    const body = lines
      .map((l) => {
        const m = /^(\$|PS>|#) (.*)$/.exec(l);
        if (m && m[1] !== '#') return `<span class="t-line t-cmd"><span class="t-prompt" aria-hidden="true">${esc(m[1])}</span> <span class="t-c">${esc(m[2])}</span></span>`;
        return `<span class="t-line t-out">${esc(l)}</span>`;
      })
      .join('\n');
    return `<div class="code terminal" data-lang="terminal">${head}<pre tabindex="0"><code>${body}</code></pre></div>`;
  }
  return `<div class="code" data-lang="${esc(lang)}"${hl ? ` data-hl="${esc(hl)}"` : ''}>${head}<pre tabindex="0"><code class="lang-${esc(
    lang,
  )}">${esc(code.replace(/\n$/, ''))}</code></pre></div>`;
}

function renderTable(rows, ctx) {
  const cells = (r) =>
    r
      .replace(/^\s*\|/, '')
      .replace(/\|\s*$/, '')
      .split(/(?<!\\)\|/)
      .map((c) => c.trim().replace(/\\\|/g, '|'));
  const head = cells(rows[0]);
  const body = rows.slice(2).map(cells);
  return (
    `<div class="table-wrap" tabindex="0"><table><thead><tr>${head.map((h) => `<th scope="col">${inline(h, ctx)}</th>`).join('')}</tr></thead><tbody>` +
    body.map((r) => `<tr>${r.map((c) => `<td>${inline(c, ctx)}</td>`).join('')}</tr>`).join('') +
    `</tbody></table></div>`
  );
}

export function md(src, ctx = {}, opts = {}) {
  if (src == null) return '';
  const lines = String(src).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  const headingBase = opts.headingBase ?? 3; // "####" -> h4 by default? (#### => base+1)
  while (i < lines.length) {
    let line = lines[i];
    if (/^\s*$/.test(line)) {
      i++;
      continue;
    }
    // diagram slot
    let m = /^\{\{diagram:([\w-]+)\}\}\s*$/.exec(line.trim());
    if (m) {
      (ctx.diagrams ||= []).push(m[1]);
      out.push(`<!--diagram:${m[1]}-->`);
      i++;
      continue;
    }
    // fenced code
    m = /^```(.*)$/.exec(line);
    if (m) {
      const info = parseFenceInfo(m[1].trim());
      const buf = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) buf.push(lines[i++]);
      if (i >= lines.length) throw new Error('Unclosed code fence');
      i++;
      const code = buf.join('\n');
      (ctx.codeBlocks ||= []).push({ lang: info.lang, code, inLegacy: !!opts.inLegacy });
      out.push(codeBlock(code, info));
      continue;
    }
    // headings: ### -> h3, #### -> h4, ##### -> h5
    m = /^(#{3,5})\s+(.*)$/.exec(line);
    if (m) {
      const level = m[1].length;
      out.push(`<h${level}>${inline(m[2], ctx)}</h${level}>`);
      i++;
      continue;
    }
    // callout or blockquote
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      const cm = /^\[!(\w+)\]\s*(.*)$/.exec(buf[0] || '');
      if (cm && CALLOUTS[cm[1]]) {
        const kind = cm[1];
        const rest = [cm[2], ...buf.slice(1)].join('\n');
        const inner = md(rest, ctx, { ...opts, inLegacy: kind === 'LEGACY' || opts.inLegacy });
        out.push(
          `<aside class="callout callout-${kind.toLowerCase()}" role="note"><p class="callout-title">${CALLOUTS[kind]}</p>${inner}</aside>`,
        );
      } else {
        out.push(`<blockquote>${md(buf.join('\n'), ctx, opts)}</blockquote>`);
      }
      continue;
    }
    // table
    if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(lines[i++]);
      out.push(renderTable(rows, ctx));
      continue;
    }
    // lists (one nesting level via 2+ spaces)
    if (/^(\s*)([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && (/^(\s*)([-*]|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        const lm = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
        if (lm && lm[1].length < 2) items.push({ text: lm[3], children: [] });
        else if (lm) items[items.length - 1].children.push({ ordered: /\d/.test(lm[2]), text: lm[3] });
        else items[items.length - 1].text += ' ' + lines[i].trim();
        i++;
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(
        `<${tag}>` +
          items
            .map((it) => {
              let child = '';
              if (it.children.length) {
                const ct = it.children[0].ordered ? 'ol' : 'ul';
                child = `<${ct}>${it.children.map((c) => `<li>${inline(c.text, ctx)}</li>`).join('')}</${ct}>`;
              }
              return `<li>${inline(it.text, ctx)}${child}</li>`;
            })
            .join('') +
          `</${tag}>`,
      );
      continue;
    }
    // paragraph: gather until blank line or a block start
    const buf = [];
    while (
      i < lines.length &&
      !/^\s*$/.test(lines[i]) &&
      !/^```/.test(lines[i]) &&
      !/^#{3,5}\s/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^\{\{diagram:/.test(lines[i].trim()) &&
      !(/^\s*([-*]|\d+\.)\s+/.test(lines[i]) && buf.length === 0) &&
      !(/^\s*\|.*\|\s*$/.test(lines[i]) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1]))
    ) {
      buf.push(lines[i++]);
    }
    if (buf.length) out.push(`<p>${inline(buf.join(' '), ctx)}</p>`);
    else i++;
  }
  void headingBase;
  return out.join('\n');
}

// Plain text (for search indexing and word counts)
export function plain(src) {
  return String(src ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\{\{diagram:[^}]+\}\}/g, ' ')
    .replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, a, b) => b || a)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*>#|]/g, ' ')
    .replace(/\[!\w+\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function words(src) {
  const p = plain(src);
  return p ? p.split(/\s+/).length : 0;
}
