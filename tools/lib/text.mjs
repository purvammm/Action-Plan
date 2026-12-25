// Text helpers for the validator and the lab-doc generator: code-aware scanning of Markdown, word counts
// and the style word lists of docs/AUTHORING.md §1.

/** Calls fn(line, index) for every line outside fenced code blocks; returns the lines fn returned. */
export function mapOutsideFences(src, fn) {
  const lines = String(src ?? '').split('\n');
  let fence = null;
  return lines.map((line, i) => {
    const f = /^[ \t]*(`{3,}|~{3,})/.exec(line);
    if (fence) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && /^[ \t]*[`~]+[ \t]*$/.test(line)) fence = null;
      return line;
    }
    if (f) { fence = f[1]; return line; }
    return fn(line, i);
  }).join('\n');
}

/** Markdown with fenced code blocks and inline code spans blanked out (line structure kept). */
export function stripCode(src) {
  const lines = String(src ?? '').split('\n');
  let fence = null;
  const out = lines.map((line) => {
    const f = /^[ \t]*(`{3,}|~{3,})/.exec(line);
    if (fence) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && /^[ \t]*[`~]+[ \t]*$/.test(line)) fence = null;
      return '';
    }
    if (f) { fence = f[1]; return ''; }
    return line;
  }).join('\n');
  // Inline code spans: a run of backticks up to the same run.
  return out.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (m) => ' '.repeat(Math.min(m.length, 1)));
}

/** Prose only: code removed, link targets and bare URLs removed, HTML tags removed. */
export function proseOf(src) {
  return stripCode(src)
    .replace(/\]\([^)]*\)/g, ']')            // [text](target) keeps the text
    .replace(/<https?:[^>\s]*>/g, ' ')
    .replace(/\bhttps?:\/\/\S+/g, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, ' ');
}

/** Rough word count of Markdown prose (code blocks excluded; tables and lists count). */
export function wordCount(src) {
  const t = stripCode(src).replace(/\{\{[^}]*\}\}/g, ' ').replace(/[#>*_|`~\-[\]()!]+/g, ' ');
  const m = t.match(/[\p{L}\p{N}][\p{L}\p{N}'’.,%₹/-]*/gu);
  return m ? m.length : 0;
}

// Placeholder markers (AUTHORING §1, B8). TODO/TBD/FIXME/XXX are matched in upper case only.
export const PLACEHOLDERS = [
  { re: /\bTODO\b/, word: 'TODO' },
  { re: /\bTBD\b/, word: 'TBD' },
  { re: /\bFIXME\b/, word: 'FIXME' },
  { re: /\bXXX\b/, word: 'XXX' },
  { re: /lorem ipsum/i, word: 'lorem ipsum' },
  { re: /coming soon/i, word: 'coming soon' },
  { re: /\[insert/i, word: '[insert' },
];
// "placeholder" itself is checked in prose only (in code it is usually a SQL or template parameter).
export const PLACEHOLDER_WORD = /\bplaceholders?\b/i;
// [N]-style fill-in brackets (allowed only in project bullets and README templates).
export const FILL_IN = /\[(?:N{1,3}|X{1,3}|Y|Z|\.\.\.|…|your [^\]]+|[a-z][a-z ]{0,30} here)\](?![(:\[])/;

// Banned filler (AUTHORING §1): [regex, word shown in the message, suggestion]
export const BANNED = [
  [/\bdelv(?:e|es|ed|ing)\b/i, 'delve', 'say what the section explains'],
  [/\bleverag(?:e|es|ed|ing)\b/i, 'leverage', 'use "use"'],
  [/\brobust(?:ly|ness)?\b/i, 'robust', 'say what it withstands (for example "survives a node failure")'],
  [/\blandscapes?\b/i, 'landscape', 'name the actual options'],
  [/\bpivotal\b/i, 'pivotal', 'say why it matters'],
  [/\bfoster(?:s|ed|ing)?\b/i, 'foster', 'say what it does'],
  [/\bseamless(?:ly)?\b/i, 'seamless', 'describe the real behaviour'],
  [/\bcutting[- ]edge\b/i, 'cutting-edge', 'name the version or technique'],
  [/\bgame[- ]?changers?\b/i, 'game-changer', 'give the number that changed'],
  [/\bin today['’]s world\b/i, "in today's world", 'cut it'],
  [/\bit['’]?s important to note\b|\bit is important to note\b/i, "it's important to note", 'state the point'],
  [/\blet['’]?s dive in\b/i, "let's dive in", 'cut it'],
  [/\bgreat question\b/i, 'great question', 'cut it'],
];

// US spellings that should be British/Indian (AUTHORING §1). Only the clear cases.
export const US_SPELLINGS = [
  [/\boptimiz(?:e|es|ed|ing|ation|ations|er|ers)\b/i, 'optimiz-', 'optimis-'],
  [/\bbehaviors?\b|\bbehavioral(?:ly)?\b/i, 'behavior', 'behaviour'],
  [/\bcolors?\b|\bcolored\b|\bcoloring\b/i, 'color', 'colour'],
  [/\banalyz(?:e|es|ed|ing|er|ers)\b/i, 'analyz-', 'analys-'],
  [/\bcatalogs?\b/i, 'catalog', 'catalogue'],
  [/\bfavorites?\b|\bfavorite\b/i, 'favorite', 'favourite'],
  [/\bpracticing\b/i, 'practicing', 'practising'],
];

export const EMAIL = /\b[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})\b/g;
export const RESERVED_DOMAIN = /(^|\.)(sangam\.example|example(\.com|\.org|\.net)?|test|invalid|localhost)$/i;

/** First match of re in s with a short excerpt around it. */
export function excerpt(s, index, len = 0, width = 30) {
  const a = Math.max(0, index - width), b = Math.min(s.length, index + len + width);
  return (a > 0 ? '…' : '') + s.slice(a, b).replace(/\s+/g, ' ').trim() + (b < s.length ? '…' : '');
}

/**
 * Walks every string in a value: fn(string, path, ancestors). Paths look like `quick[1].options[0].why`.
 * Objects with an `id` add it to the path label: `quick[1] (q2).why`.
 */
export function walkStrings(value, fn, base = '', ancestors = []) {
  if (typeof value === 'string') { fn(value, base, ancestors); return; }
  if (Array.isArray(value)) {
    value.forEach((v, i) => {
      const label = v && typeof v === 'object' && !Array.isArray(v) && v.id != null && base ? `${base}[${i}] (${v.id})` : `${base}[${i}]`;
      walkStrings(v, fn, label, ancestors);
    });
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (k === '_file') continue;
      walkStrings(v, fn, base ? `${base}.${k}` : k, [...ancestors, { key: k, obj: value }]);
    }
  }
}

/** The last key of a walkStrings path (`quick[1] (q2).why` → `why`, `items[2]` → `items`). */
export function lastKey(p) {
  const m = /([A-Za-z_][\w-]*)(?:\[\d+\](?: \([^)]*\))?)*$/.exec(p);
  return m ? m[1] : '';
}
