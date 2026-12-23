// Markdown -> HTML at build time (content is trusted; learner notes are escaped at runtime).
import { Marked } from 'marked';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const CALLOUTS = { TIP: ['tip', 'Tip'], WATCH: ['watch', 'Watch out'], INTERVIEW: ['interview', 'Interview'], PROD: ['prod', 'In production'], LEGACY: ['legacy', 'Legacy, for migration'], NOTE: ['note', 'Note'] };
const LANGS = new Set(['yaml', 'yml', 'bash', 'sh', 'shell', 'console', 'dockerfile', 'docker', 'java', 'python', 'py', 'go', 'json', 'text', 'txt', 'hcl', 'toml', 'ini', 'xml', 'sql', 'powershell', 'ps1', 'diff', 'promql', 'cel', 'nginx', 'properties', 'js', 'javascript']);

export function slug(s) {
  return String(s).toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

export function makeMarkdown() {
  const marked = new Marked({ gfm: true, breaks: false });
  marked.use({
    renderer: {
      code({ text, lang }) {
        let l = (lang || 'text').trim().split(/\s+/)[0].toLowerCase();
        if (!LANGS.has(l)) l = 'text';
        if (l === 'yml') l = 'yaml';
        if (l === 'sh' || l === 'shell') l = 'bash';
        if (l === 'py') l = 'python';
        if (l === 'docker') l = 'dockerfile';
        if (l === 'txt') l = 'text';
        return `<div class="code" data-lang="${l}"><pre><code class="lang-${l}">${esc(text)}</code></pre></div>\n`;
      },
      table(token) {
        // Let marked render the table, then wrap it in a scroll container.
        const header = token.header.map((c) => `<th${c.align ? ` style="text-align:${c.align}"` : ''} scope="col">${this.parser.parseInline(c.tokens)}</th>`).join('');
        const rows = token.rows.map((r) => '<tr>' + r.map((c) => `<td${c.align ? ` style="text-align:${c.align}"` : ''}>${this.parser.parseInline(c.tokens)}</td>`).join('') + '</tr>').join('');
        return `<div class="table-wrap" tabindex="0" role="region" aria-label="Table"><table><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table></div>\n`;
      },
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        const ext = /^https?:\/\//.test(href);
        return `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ''}${ext ? ' target="_blank" rel="noopener noreferrer" class="ext"' : ''}>${text}</a>`;
      },
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens);
        const d = Math.min(6, depth + 2); // content headings start at h3 inside a lesson section
        return `<h${d} id="h-${slug(text)}">${text}</h${d}>\n`;
      },
      blockquote({ tokens }) {
        const inner = this.parser.parse(tokens);
        const m = inner.match(/^<p>\[!([A-Z]+)\]\s*/);
        if (m && CALLOUTS[m[1]]) {
          const [cls, label] = CALLOUTS[m[1]];
          const body = inner.replace(/^<p>\[![A-Z]+\]\s*/, '<p>').replace(/^<p>\s*<\/p>/, '');
          return `<aside class="callout callout-${cls}" role="note"><p class="callout-title">${label}</p>${body}</aside>\n`;
        }
        return `<blockquote>${inner}</blockquote>\n`;
      },
    },
  });
  // {{widget:NAME}} or {{widget:NAME:PRESET}} on its own line embeds a simulator.
  const widgets = (html) => html
    .replace(/<p>\s*\{\{widget:([a-z0-9-]+)(?::([A-Za-z0-9_.-]+))?\}\}\s*<\/p>/g, (m, n, p) => `<div class="widget-embed" data-widget="${n}"${p ? ` data-preset="${p}"` : ''}></div>`)
    .replace(/\{\{widget:([a-z0-9-]+)(?::([A-Za-z0-9_.-]+))?\}\}/g, (m, n, p) => `<div class="widget-embed" data-widget="${n}"${p ? ` data-preset="${p}"` : ''}></div>`);
  return {
    block: (src) => (src == null || src === '' ? '' : widgets(marked.parse(String(src)))),
    inline: (src) => (src == null || src === '' ? '' : marked.parseInline(String(src))),
  };
}

export function stripHtml(html) {
  return String(html || '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
}
