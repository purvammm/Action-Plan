// Markdown → HTML for course content (build time only).
// Adds: course embeds ({{diagram:…}}, {{widget:…}}, {{fact:…}}, {{lesson:…}}, {{term:…}}),
// callouts (> [!TIP]), revision-mode blocks (::: rev-hide … :::), console fences (terminal blocks),
// safe external links, wrapped tables and heading ids.
import { Marked } from 'marked';

export const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export const slug = (s) => String(s).toLowerCase()
  .replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'section';

const CALLOUTS = {
  TIP: ['tip', 'Tip'],
  WATCH: ['watch', 'Watch out'],
  WARNING: ['watch', 'Watch out'],
  INTERVIEW: ['interview', 'Interview'],
  PROD: ['prod', 'In production'],
  NOTE: ['note', 'Note'],
};

// Parses `key=value key2="value with spaces"` into an object (numbers and booleans converted).
export function parseConfig(src) {
  const out = {};
  const re = /([A-Za-z_][\w-]*)\s*=\s*("([^"]*)"|'([^']*)'|[^\s]+)/g;
  let m;
  while ((m = re.exec(src))) {
    let v = m[3] ?? m[4] ?? m[2];
    if (m[3] === undefined && m[4] === undefined) {
      if (/^-?\d+(\.\d+)?(e-?\d+)?$/i.test(v)) v = Number(v);
      else if (v === 'true') v = true;
      else if (v === 'false') v = false;
    }
    out[m[1]] = v;
  }
  return out;
}

/**
 * Creates a renderer bound to a context:
 *   ctx.facts     Map id → fact (for {{fact:id}})
 *   ctx.lessons   Map id → { num, title, module } (for {{lesson:id}})
 *   ctx.terms     Map id → term (for {{term:id}})
 *   ctx.refs      collector: { diagrams:Set, widgets:[], facts:Set, lessons:Set, terms:Set, embedsMissing:[] }
 */
export function createMarkdown(ctx = {}) {
  const refs = ctx.refs || { diagrams: new Set(), widgets: [], facts: new Set(), lessons: new Set(), terms: new Set() };
  const usedIds = new Map();
  const marked = new Marked({ gfm: true, breaks: false });

  marked.use({
    renderer: {
      code({ text, lang }) {
        const l = (lang || 'text').trim().split(/\s+/)[0].toLowerCase();
        if (l === 'console' || l === 'terminal') return renderConsole(text);
        return `<pre class="code" data-lang="${esc(l)}"><code>${esc(text)}</code></pre>\n`;
      },
      blockquote({ tokens }) {
        const first = tokens[0];
        if (first && first.type === 'paragraph') {
          const m = /^\[!([A-Z]+)\]\s*/.exec(first.raw || first.text || '');
          if (m && CALLOUTS[m[1]]) {
            const [cls, title] = CALLOUTS[m[1]];
            // Remove the marker from the first paragraph's text and re-lex its inline content.
            const rest = (first.text || '').replace(/^\[![A-Z]+\]\s*/, '');
            const inner = [];
            if (rest.trim()) inner.push(`<p>${marked.parseInline(rest)}</p>`);
            const remaining = this.parser.parse(tokens.slice(1));
            return `<aside class="callout callout-${cls}" role="note"><p class="callout-title">${title}</p>${inner.join('')}${remaining}</aside>\n`;
          }
        }
        return `<blockquote>${this.parser.parse(tokens)}</blockquote>\n`;
      },
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        const t = title ? ` title="${esc(title)}"` : '';
        if (/^https?:\/\//i.test(href)) {
          return `<a href="${esc(href)}"${t} target="_blank" rel="noopener noreferrer" class="ext">${text}</a>`;
        }
        return `<a href="${esc(href)}"${t}>${text}</a>`;
      },
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens);
        let id = slug(text);
        const n = usedIds.get(id) || 0;
        usedIds.set(id, n + 1);
        if (n) id = `${id}-${n + 1}`;
        return `<h${depth} id="${esc((ctx.idPrefix || '') + id)}">${text}</h${depth}>\n`;
      },
      table(token) {
        // Render with the default renderer, then wrap so wide tables scroll inside their own container.
        const head = token.header.map((c, i) => {
          const a = token.align[i] ? ` style="text-align:${token.align[i]}"` : '';
          return `<th${a}>${this.parser.parseInline(c.tokens)}</th>`;
        }).join('');
        const body = token.rows.map((row) => '<tr>' + row.map((c, i) => {
          const a = token.align[i] ? ` style="text-align:${token.align[i]}"` : '';
          return `<td${a}>${this.parser.parseInline(c.tokens)}</td>`;
        }).join('') + '</tr>').join('\n');
        return `<div class="table-wrap" tabindex="0"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>\n`;
      },
    },
  });

  function renderConsole(text) {
    const lines = String(text).replace(/\s+$/, '').split('\n');
    const out = [];
    for (const line of lines) {
      // Command lines start with `$ ` (AUTHORING §7) or a PowerShell prompt. `# ` lines are output
      // (shell comments, Prometheus `# HELP` lines), not a root prompt.
      const m = /^(\$|PS>|PS [^>]*>)\s(.*)$/.exec(line);
      if (m) out.push(`<span class="t-line"><span class="t-prompt">${esc(m[1])} </span><span class="t-cmd">${esc(m[2])}</span></span>`);
      else out.push(`<span class="t-out">${esc(line)}</span>`);
    }
    return `<pre class="terminal" data-lang="console"><code>${out.join('\n')}</code></pre>\n`;
  }

  function factText(id) {
    const f = ctx.facts && ctx.facts.get(id);
    refs.facts.add(id);
    if (!f) return `<span class="sd-fact sd-missing" data-fact="${esc(id)}">[missing fact ${esc(id)}]</span>`;
    const val = factValue(f);
    const src = [f.source, f.checked ? `checked ${f.checked}` : ''].filter(Boolean).join(', ');
    return `<span class="sd-fact" data-fact="${esc(id)}"><strong>${esc(val)}</strong>${f.period ? ' (' + esc(f.period) + ')' : ''} <span class="sd-fact-src">(${esc(src)})</span></span>`;
  }

  function lessonLink(id) {
    refs.lessons.add(id);
    const l = ctx.lessons && ctx.lessons.get(id);
    if (!l) return `<a class="sd-xref sd-missing" href="#/learn">${esc(id)}</a>`;
    return `<a class="sd-xref" href="#/learn/${esc(l.module)}/${esc(id)}">${esc(l.num)} ${esc(l.title)}</a>`;
  }

  function termLink(id) {
    refs.terms.add(id);
    const t = ctx.terms && ctx.terms.get(id);
    return `<a class="sd-term" href="#/glossary/${esc(id)}">${esc(t ? t.term : id)}</a>`;
  }

  // Block-level embeds on their own line become placeholders the app hydrates.
  // Every inserted HTML block is surrounded by blank lines: a CommonMark HTML block runs until the next
  // blank line, so without them the Markdown that follows (up to a blank line) would be emitted as raw text.
  // Lines inside fenced code blocks are left alone, so a fence can show embed syntax literally.
  function preprocess(src) {
    const lines = String(src ?? '').split('\n');
    const out = [];
    let fence = null;        // the open fence marker (``` or ~~~, with its length) while inside a code block
    let openDivs = 0;        // ::: rev-hide / rev-only blocks currently open
    for (const line of lines) {
      const f = /^[ \t]*(`{3,}|~{3,})/.exec(line);
      if (fence) {
        if (f && f[1][0] === fence[0] && f[1].length >= fence.length && /^[ \t]*[`~]+[ \t]*$/.test(line)) fence = null;
        out.push(line);
        continue;
      }
      if (f) { fence = f[1]; out.push(line); continue; }
      let m;
      if ((m = /^([ \t]*):::[ \t]*(rev-hide|rev-only)[ \t]*$/.exec(line))) {
        openDivs++;
        out.push('', `${m[1]}<div class="${m[2]}">`, '');
      } else if (openDivs && (m = /^([ \t]*):::[ \t]*$/.exec(line))) {
        openDivs--;
        out.push('', `${m[1]}</div>`, '');
      } else if ((m = /^([ \t]*)\{\{diagram:([\w-]+)\}\}[ \t]*$/.exec(line))) {
        // Keep the indentation so an embed inside a list item stays in that item.
        refs.diagrams.add(m[2]);
        out.push('', `${m[1]}<div class="sd-embed sd-diagram" data-diagram="${esc(m[2])}"></div>`, '');
      } else if ((m = /^([ \t]*)\{\{widget:([\w-]+)([^}]*)\}\}[ \t]*$/.exec(line))) {
        const config = parseConfig(m[3] || '');
        refs.widgets.push({ name: m[2], config });
        out.push('', `${m[1]}<div class="sd-embed sd-widget" data-widget="${esc(m[2])}" data-config="${esc(JSON.stringify(config))}"></div>`, '');
      } else out.push(line);
    }
    // An unclosed ::: block is closed at the end of the field (the validator reports it).
    while (openDivs-- > 0) out.push('', '</div>', '');
    return out.join('\n');
  }

  // Inline embeds (facts, lesson links, terms) are resolved at build time, outside <pre> and <code>.
  function inlineEmbeds(html) {
    return String(html).split(/(<pre[\s>][\s\S]*?<\/pre>|<code[\s>][\s\S]*?<\/code>)/).map((part, i) => (i % 2 ? part : part
      .replace(/\{\{fact:([\w-]+)\}\}/g, (_, id) => factText(id))
      .replace(/\{\{lesson:([\w-]+)\}\}/g, (_, id) => lessonLink(id))
      .replace(/\{\{term:([\w-]+)\}\}/g, (_, id) => termLink(id)))).join('');
  }

  return {
    refs,
    /** Block Markdown → HTML. */
    block(src) {
      if (src == null || src === '') return '';
      return inlineEmbeds(marked.parse(preprocess(src)));
    },
    /** One-line Markdown → inline HTML (no wrapping <p>). */
    inline(src) {
      if (src == null || src === '') return '';
      return inlineEmbeds(marked.parseInline(String(src)));
    },
    resetIds() { usedIds.clear(); },
  };
}

/** "value unit" without repeating a unit the value already carries ("1.4 ns" + "ns", "≈ ₹728" + "₹ per GiB-month"). */
export function factValue(f) {
  const v = String(f.value ?? '').trim();
  let unit = String(f.unit ?? '').trim();
  if (unit && (v.endsWith(unit) || v.endsWith(unit.replace(/s$/, '')))) unit = '';
  else if (unit.startsWith('₹') && v.includes('₹')) unit = unit.replace(/^₹\s*/, '');
  else if (unit) {
    const first = unit.split(/\s+/)[0];
    if (first && new RegExp(`(^|\\s)${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`).test(v)) unit = unit.slice(first.length).trim();
  }
  return unit ? `${v} ${unit}` : v;
}

/** Plain text from HTML (for search snippets). */
export function textOf(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ').trim();
}
