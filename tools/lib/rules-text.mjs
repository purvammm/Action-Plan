// Text checks: embeds and links on the converted HTML (so they match what the page shows), and style rules
// on the YAML as written (placeholders, banned filler, British spelling, e-mail domains, https links).
import { isObj, str } from './rules.mjs';
import {
  walkStrings, lastKey, stripCode, proseOf, PLACEHOLDERS, PLACEHOLDER_WORD, FILL_IN, BANNED, US_SPELLINGS,
  EMAIL, RESERVED_DOMAIN, excerpt,
} from './text.mjs';

export const WIDGETS = ['estimator', 'latency', 'lb-sim', 'cache-sim', 'ring', 'quorum', 'shards', 'rate-limiter', 'canvas', 'mock'];

const unescape = (s) => String(s).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// Keys whose values are code, paths or recorded output, not content HTML.
const HTML_SKIP = new Set(['recorded', 'code', 'cmd', 'files', 'fileList', 'readmeText', 'sha', 'source', 'path', 'starter', 'expect',
  'pattern', 'accept', 'url', 'svg', 'dir', 'cwd', 'evidence', 'usedBy']);

/** Sections of COURSE with the file and id used in messages. */
function sections(ctx) {
  const C = ctx.C || {};
  const out = [];
  const push = (file, id, value, base = '') => out.push({ file: file || '', id: id || '', value, base });
  for (const [id, x] of Object.entries(C.lessons || {})) push(x._file, id, x);
  for (const coll of ['labs', 'reviews', 'checkpoints']) for (const [id, x] of Object.entries(C[coll] || {})) push(x._file, id, x);
  for (const m of C.modules || []) { const { outline, ...rest } = m; void outline; push(`src/content/${m.id}/module.yaml`, m.id, rest); }
  for (const coll of ['questions', 'drills', 'prompts', 'projects', 'cheatsheets', 'glossary', 'commands']) for (const x of C[coll] || []) push(x._file, x.id, x);
  for (const [id, x] of Object.entries(C.diagrams || {})) push(x._file, id, x, `diagrams (${id})`);
  for (const [id, x] of Object.entries(C.presets || {})) push(x._file, id, x, `presets (${id})`);
  for (const x of C.facts || []) push(x._file, x.id, x);
  for (const x of C.sources || []) push(x._file, '', x, `sources (${x.name || '?'})`);
  if (C.calibration && Object.keys(C.calibration).length) push('src/content/reference/calibration.yaml', 'calibration', C.calibration);
  if (C.interview && Object.keys(C.interview).length) push('src/content/interview/', '', C.interview, 'interview');
  return out;
}

export function checkHtml(ctx) {
  const embedded = ctx.embeddedDiagrams = ctx.embeddedDiagrams || new Set();
  const banks = ctx.raw.banks || {};
  const factsWritten = (banks.facts || []).length > 0;
  const glossaryWritten = (banks.glossary || []).length > 0;
  const glossary = new Set((banks.glossary || []).filter((g) => isObj(g.data)).map((g) => g.data.id));
  for (const sec of sections(ctx)) {
    walkStrings(sec.value, (s, p) => {
      if (!/[{<]/.test(s)) return;
      const field = sec.base ? (p ? `${sec.base}.${p}` : sec.base) : p;
      const keys = field.split(/[.[\]() ]+/);
      if (keys.some((k) => HTML_SKIP.has(k))) return;
      scan(ctx, sec, field, s, { embedded, factsWritten, glossaryWritten, glossary });
    });
  }
}

function scan(ctx, sec, field, html, env) {
  const { file, id } = sec;
  const E = (msg, rule = 'embeds') => ctx.error(file, id, field, msg, rule);
  const body = String(html).replace(/<pre[\s>][\s\S]*?<\/pre>/g, ' ').replace(/<code[\s>][\s\S]*?<\/code>/g, ' ');
  // Embeds the Markdown step did not process
  for (const m of body.matchAll(/\{\{([^{}]*)\}\}/g)) {
    const inner = m[1].trim();
    const km = /^([a-z]+)\s*:/.exec(inner);
    const kind = km ? km[1] : '';
    let hint;
    if (!['diagram', 'widget', 'fact', 'lesson', 'term'].includes(kind)) hint = 'unknown embed; the embeds are {{diagram:<id>}}, {{widget:<name> key=value}}, {{fact:<id>}}, {{lesson:<id>}} and {{term:<id>}} (AUTHORING §7)';
    else if (!/^[a-z]+:[\w-]+(\s[^}]*)?$/.test(inner)) hint = `malformed: write {{${kind}:<id>}} with no spaces around the colon and an id of letters, digits and hyphens`;
    else if (kind === 'diagram' || kind === 'widget') hint = `{{${kind}:…}} works only on a line of its own in a Markdown block field (for example how, body, discussion)`;
    else hint = 'this field is plain text, so embeds are not processed here; move the embed into a Markdown field';
    E(`{{${m[1]}}} is not processed: ${hint}`);
  }
  // Diagrams
  for (const m of body.matchAll(/data-diagram="([^"]*)"/g)) {
    const did = unescape(m[1]);
    env.embedded.add(did);
    const d = ctx.loaded.diagrams[did];
    if (!d) E(`{{diagram:${did}}}: no diagram with this id; define it under diagrams: in this file (DIAGRAMS.md)`);
    else if (d._file !== file && file) ctx.warn(file, id, field, `{{diagram:${did}}} is defined in ${d._file}; AUTHORING §7 keeps a page's diagrams in the same file`, 'embeds');
  }
  // Widgets
  for (const m of body.matchAll(/data-widget="([^"]*)"(?:\s+data-config="([^"]*)")?/g)) {
    const name = unescape(m[1]);
    if (!WIDGETS.includes(name)) { E(`{{widget:${name}}}: unknown widget; use one of ${WIDGETS.join(', ')} (ARCHITECTURE §8.1)`); continue; }
    let config = {};
    try { config = JSON.parse(unescape(m[2] || '{}')); } catch { config = {}; }
    if (name === 'estimator' && config.preset != null && !ctx.loaded.presets[config.preset]) E(`{{widget:estimator preset=${config.preset}}}: "${config.preset}" is not a preset (src/content/presets.yaml or a page's presets:)`);
  }
  // Facts, lesson links, glossary terms
  for (const m of body.matchAll(/class="sd-fact sd-missing" data-fact="([^"]*)"/g)) {
    const fid = unescape(m[1]);
    const msg = `{{fact:${fid}}}: no fact with this id in src/content/facts*.yaml (ids are listed in docs/tasks/research.md)`;
    if (!env.factsWritten || ctx.dev) ctx.add(ctx.dev ? 'warn' : 'error', file, id, field, `${msg}${ctx.dev ? '; an error in a full build' : ''}`, 'embeds'); else E(msg);
  }
  for (const m of body.matchAll(/class="sd-xref sd-missing"[^>]*>([^<]*)</g)) E(`{{lesson:${unescape(m[1])}}}: not a lesson id in course.yaml`);
  for (const m of body.matchAll(/class="sd-term" href="#\/glossary\/([^"]*)"/g)) {
    const tid = unescape(m[1]);
    if (env.glossary.has(tid)) continue;
    const msg = `{{term:${tid}}}: no glossary term with this id in src/content/reference/glossary*.yaml`;
    if (!env.glossaryWritten || ctx.dev) ctx.add(ctx.dev ? 'warn' : 'error', file, id, field, `${msg}${ctx.dev ? '; an error in a full build' : ''}`, 'embeds'); else E(msg);
  }
  // Links, images and unsafe HTML
  for (const m of body.matchAll(/<a\s[^>]*href="([^"]*)"/g)) {
    const href = unescape(m[1]);
    if (/^https:\/\//i.test(href) || href.startsWith('#/') || /^mailto:/i.test(href)) continue;
    E(`link to "${href}": links must be https:// URLs or #/ routes${/^http:/i.test(href) ? ' (bare http:// text is linked automatically: put local addresses such as http://localhost:8080 in backticks)' : ''}`, 'links');
  }
  for (const m of body.matchAll(/<img\s[^>]*src="([^"]*)"/g)) if (!/^data:/i.test(m[1])) E(`image "${unescape(m[1])}": the page cannot load external images (CSP img-src data:); use a diagram spec instead`, 'links');
  const tag = body.match(/<(script|iframe|object|embed|link|meta|form|base|style)[\s>]/i);
  if (tag) E(`raw <${tag[1].toLowerCase()}> in content: not allowed (the page's Content-Security-Policy blocks it); use Markdown, a diagram or a widget`, 'html');
  for (const t of body.matchAll(/<[a-z][^>]*>/gi)) {
    if (/\son[a-z]+\s*=/i.test(t[0])) { E(`inline event handler in "${t[0].slice(0, 60)}": not allowed (CSP); widgets attach handlers in JavaScript`, 'html'); break; }
    if (/javascript:/i.test(t[0])) { E('javascript: URL in content: not allowed', 'html'); break; }
  }
}

// ---------------------------------------------------------------- raw text
// Keys whose values are identifiers, paths, code or data rather than prose.
const NON_PROSE = new Set(['id', 'num', 'kind', 'type', 'lang', 'url', 'href', 'source', 'path', 'dir', 'cwd', 'cmd', 'code', 'status', 'usedBy',
  'preset', 'ask', 'starter', 'expect', 'pattern', 'accept', 'aliases', 'files', 'evidence', 'tone', 'from', 'to', 'nodes', 'prereqs',
  'lessons', 'modules', 'sessions', 'see', 'continues', 'problem', 'cheatsheets', 'relies', 'topics', 'tags', 'storageKey', 'checked',
  'published', 'at', 'via', 'port', 'span', 'svg', 'needs', 'compare', 'label', 'icon', 'shape', 'group', 'value', 'unit', 'module',
  'stack', 'category', 'level', 'difficulty', 'frequency', 'assist', 'narrow', 'dir', 'file', 'highlight', 'task', 'sha', 'fact']);
// …but these keys are prose even though some share a name above in other contexts.
const PROSE_BY_FILE = { 'src/content/course.yaml': new Set(['title', 'subtitle', 'focus', 'short']) };

export function checkText(ctx) {
  const lessonFiles = new Set([...ctx.outline.keys()].map((id) => ctx.raw.pages[id] && ctx.raw.pages[id].file).filter(Boolean));
  // Code shown on pages (example tabs read from source files, machine-coding solution files): unfinished markers.
  for (const [id, l] of Object.entries((ctx.C && ctx.C.lessons) || {})) {
    const shown = [];
    if (l.example && Array.isArray(l.example.tabs)) l.example.tabs.forEach((t, i) => { if (t && t.source && typeof t.code === 'string') shown.push([`example.tabs[${i}] (${t.id}) ${t.source}`, t.source, t.code]); });
    if (l.example && Array.isArray(l.example.files)) l.example.files.forEach((f, i) => { if (f && typeof f.code === 'string') shown.push([`example.files[${i}] ${f.path}`, f.path, f.code]); });
    for (const [field, p, code] of shown) {
      if (/\/starter\//.test(String(p))) continue;
      for (const ph of PLACEHOLDERS) { const m = ph.re.exec(code); if (m) { ctx.error(l._file, id, field, `placeholder "${ph.word}" in the code shown on the page (${excerpt(code, m.index, m[0].length)}); finish it (B8)`, 'placeholders'); break; } }
    }
  }
  for (const [file, data] of Object.entries(ctx.raw.files)) {
    if (data == null) continue;
    const pageId = isObj(data) && str(data.id) ? data.id : '';
    const onlyKeys = PROSE_BY_FILE[file];
    const isLesson = lessonFiles.has(file);
    walkStrings(data, (s, p) => {
      if (!s) return;
      const key = lastKey(p);
      const itemId = (/\(([^)]+)\)/.exec(p) || [])[1];
      const id = pageId || itemId || '';
      const field = p;
      const W = (msg, rule) => ctx.warn(file, id, field, msg, rule);
      const E = (msg, rule) => ctx.error(file, id, field, msg, rule);
      if (key === 'url' || key === 'href') {
        if (!/^https:\/\//.test(s.trim())) E(`"${s}" must be an https:// URL`, 'links');
        return;
      }
      if (key === 'id' || key === 'sha') return;
      // Placeholders: anywhere, including code
      for (const ph of PLACEHOLDERS) { const m = ph.re.exec(s); if (m) { E(`placeholder text "${ph.word}" (${excerpt(s, m.index, m[0].length)}); finish the content or leave the part out (B8)`, 'placeholders'); break; } }
      if (/^\s*(\.\.\.|…|"\.\.\."|'\.\.\.')\s*$/.test(s)) E('"..." is a placeholder copied from the AUTHORING example; write the real text', 'placeholders');
      if (onlyKeys ? !onlyKeys.has(key) : NON_PROSE.has(key)) return;
      const prose = proseOf(s);
      let m;
      if ((m = PLACEHOLDER_WORD.exec(prose))) E(`placeholder text "${m[0]}" (${excerpt(prose, m.index, m[0].length)}); if you mean a technical placeholder, name it precisely (for example "bind parameter")`, 'placeholders');
      const isTemplate = /^bullets|readme/.test(p) && /^src\/content\/projects\//.test(file);
      if (!isTemplate && (m = FILL_IN.exec(prose))) E(`fill-in bracket "${m[0]}" (${excerpt(prose, m.index, m[0].length)}); [N]-style placeholders are allowed only in project bullets and readme`, 'placeholders');
      // Unbalanced ::: rev-hide / rev-only blocks
      if (/^:::/m.test(s)) {
        let open = 0, bad = false;
        for (const line of stripCode(s).split('\n')) {
          if (/^\s*:::\s*(rev-hide|rev-only)\s*$/.test(line)) open++;
          else if (/^\s*:::\s*$/.test(line)) { if (!open) bad = true; else open--; }
          else if (/^\s*:::/.test(line)) E(`"${line.trim()}": the only blocks are ::: rev-hide and ::: rev-only, closed by ::: on its own line`, 'markdown');
        }
        if (open || bad) E('unbalanced ::: blocks: every ::: rev-hide or ::: rev-only needs a closing ::: on its own line', 'markdown');
      }
      for (const [re, word, fix] of BANNED) { const b = re.exec(prose); if (b) W(`filler word "${b[0]}" (${excerpt(prose, b.index, b[0].length)}); AUTHORING §1 bans "${word}": ${fix}`, 'style'); }
      for (const [re, word, uk] of US_SPELLINGS) { const u = re.exec(prose); if (u) W(`US spelling "${u[0]}" (${excerpt(prose, u.index, u[0].length)}); use British/Indian English (${word} → ${uk}, AUTHORING §1)`, 'spelling'); }
      for (const e of prose.matchAll(EMAIL)) if (!RESERVED_DOMAIN.test(e[1])) W(`e-mail address "${e[0]}": use the reserved sangam.example domain (AUTHORING §1)`, 'style');
      if (isLesson) {
        const x = /[A-Za-z0-9)"'’]!(?=\s|$|["')\]])/.exec(prose);
        if (x) W(`exclamation mark (${excerpt(prose, x.index, 2)}); lessons use none (AUTHORING §1)`, 'style');
      }
    });
  }
}
