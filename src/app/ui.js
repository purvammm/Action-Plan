/* ui.js · DSA.ui: icons, a small syntax highlighter (Java, JSON, bash, PowerShell, plain),
 * and the component builders. Builders return SafeHTML strings (use them inside html``
 * or assign to innerHTML); behaviour (tabs, copy buttons) is wired once by event delegation
 * on the document, so re-rendered markup needs no setup. Imperative components (dialog,
 * toast, focusTimer) return handles. Parameters named html/body take trusted HTML;
 * text/title/label/msg are escaped unless they are SafeHTML. Reference: docs/APP-API.md. */
(function () {
  "use strict";
  const DSA = (window.DSA = window.DSA || {});
  const U = DSA.util;
  const { esc, raw, html, attrs, uid, $$, on, frag } = U;
  const asText = v => (U.isSafe(v) ? v.s : Array.isArray(v) ? v.map(asText).join("") : esc(v == null ? "" : v));
  const asHTML = v => (v == null || v === false ? "" : U.isSafe(v) ? v.s : Array.isArray(v) ? v.map(asHTML).join("") : String(v));

  // ------------------------------------------------------------ icons (24 × 24, stroked)
  const ICONS = {
    today: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><rect x="7.5" y="13" width="4" height="4" rx="1" fill="currentColor" stroke="none"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/>',
    learn: '<path d="M12 7c-2.2-1.6-5-2.2-8.5-1.8v13c3.5-.4 6.3.2 8.5 1.8 2.2-1.6 5-2.2 8.5-1.8v-13C17 4.8 14.2 5.4 12 7z"/><path d="M12 7v13"/>',
    practice: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    problems: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4.5V3h6v1.5M8.5 10h7M8.5 13.5h7M8.5 17h4"/>',
    log: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.8" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="4.8" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="4.8" cy="18" r="1.3" fill="currentColor" stroke="none"/>',
    atlas: '<path d="M3.5 6.5 9 4.5l6 2 5.5-2v13l-5.5 2-6-2-5.5 2z"/><path d="M9 4.5v13M15 6.5v13"/>',
    interview: '<path d="M3 6a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-3.5 3v-3H5a2 2 0 0 1-2-2z"/><path d="M19 8.5a2 2 0 0 1 2 2V16a2 2 0 0 1-2 2v2.5L16 18h-4.5a2 2 0 0 1-1.7-1"/>',
    projects: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3 12.5h18M10.5 12.5v1.5h3v-1.5"/>',
    reference: '<path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4.5-6.5 4.5v-16a1 1 0 0 1 1-1z"/>',
    progress: '<path d="M3.5 20.5h17"/><rect x="5" y="12" width="3" height="5.5" rx="1"/><rect x="10.5" y="6.5" width="3" height="11" rx="1"/><rect x="16" y="9.5" width="3" height="8" rx="1"/>',
    notes: '<path d="M5 3.5h9.5L19 8v11.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z"/><path d="M14.5 3.5V8H19M8 12.5h8M8 16h5"/>',
    settings: '<path d="M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1"/><circle cx="15" cy="6.5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17.5" r="2"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 2.5h5M12 2.5V6M18.3 6.7l1.4-1.4"/>',
    play: '<path d="M7.5 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L8.7 4.5a.8.8 0 0 0-1.2.7z"/>',
    pause: '<rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/>',
    step: '<path d="M5 5.6v12.8a.7.7 0 0 0 1.1.6l9.3-6.4a.7.7 0 0 0 0-1.2L6.1 5A.7.7 0 0 0 5 5.6zM19 5v14"/>',
    back: '<path d="M19 5.6v12.8a.7.7 0 0 1-1.1.6l-9.3-6.4a.7.7 0 0 1 0-1.2L17.9 5a.7.7 0 0 1 1.1.6zM5 5v14"/>',
    reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    alert: '<path d="M10.3 4.2 2.8 17.5a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.5M12 17.2v.1"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.1"/>',
    tip: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.8 10.6c.8.7 1.3 1.6 1.3 2.4h5c0-.8.5-1.7 1.3-2.4A6 6 0 0 0 12 3z"/>',
    flame: '<path d="M12 21a6.5 6.5 0 0 0 6.5-6.5c0-4.5-3.5-6.5-4.5-11-2.5 2-4 4.5-4 7-1-1-1.5-2-1.5-3-1.5 2-3 4.5-3 7A6.5 6.5 0 0 0 12 21z"/>',
    download: '<path d="M12 4v11M7 10.5l5 5 5-5M4.5 20h15"/>',
    upload: '<path d="M12 15.5V4.5M7 9l5-5 5 5M4.5 20h15"/>',
    copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6A2.5 2.5 0 0 0 13 3.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
    chevron: '<path d="m9 5.5 6.5 6.5L9 18.5"/>',
    "chevron-down": '<path d="m5.5 9 6.5 6.5L18.5 9"/>',
    "chevron-left": '<path d="M15 5.5 8.5 12l6.5 6.5"/>',
    menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
    more: '<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
    bolt: '<path d="M13.5 2.5 4.5 13.5h7l-1 8 9-11h-7z"/>',
    code: '<path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5"/>',
    terminal: '<rect x="2.5" y="4" width="19" height="16" rx="2.5"/><path d="m7 9.5 3 2.5-3 2.5M12.5 15h4.5"/>',
    bug: '<rect x="7" y="8" width="10" height="12" rx="5"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5M12 11v9M7 12H3.5M20.5 12H17M7.5 16.5l-3 2M16.5 16.5l3 2M7.5 9 5 6.5M16.5 9 19 6.5"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5v-3a4 4 0 0 1 8 0v3"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    "arrow-left": '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    "arrow-right": '<path d="M5 12h14M13 6l6 6-6 6"/>',
    "arrow-up": '<path d="M12 19V5M6 11l6-6 6 6"/>',
    "arrow-down": '<path d="M12 5v14M6 13l6 6 6-6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5h6V7"/>',
    edit: '<path d="M4 20h4.5L19 9.5a2.1 2.1 0 0 0-3-3L5.5 17 4 20z"/><path d="m14.5 8 2.5 2.5"/>',
    print: '<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    filter: '<path d="M4 5h16l-6.5 8v5.5l-3 1.5v-7z"/>',
    keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M7.5 14h9"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    "check-circle": '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
    "x-circle": '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17v.1"/>',
    storage: '<ellipse cx="12" cy="6" rx="7.5" ry="2.8"/><path d="M4.5 6v12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/>',
    train: '<rect x="5.5" y="3.5" width="13" height="14" rx="3"/><path d="M5.5 10.5h13M9 14h.01M15 14h.01M8 21l1.5-3.5M16 21l-1.5-3.5"/>',
    refresh: '<path d="M20 12a8 8 0 0 1-14.1 5.2M4 12a8 8 0 0 1 14.1-5.2"/><path d="M18.5 3v4h-4M5.5 21v-4h4"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8.2 7.5 9.5 4.3-1.3 7.5-5 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
    coffee: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10.5h1.5a2.5 2.5 0 0 1 0 5h-2M8 3.5V6M12 3.5V6"/>',
    trend: '<path d="M3.5 17 9 11.5l4 4 7.5-8"/><path d="M15 7.5h5.5V13"/>'
  };
  /** icon("search") → inline SVG (aria-hidden). icon("alert", { label: "Warning" }) → role="img" with a name. */
  function icon(name, opts = {}) {
    const body = ICONS[name] || ICONS.info;
    const cls = "icon" + (opts.cls ? " " + opts.cls : "");
    const size = opts.size ? ` width="${+opts.size}" height="${+opts.size}"` : "";
    const a11y = opts.label ? `role="img" aria-label="${esc(opts.label)}"` : 'aria-hidden="true" focusable="false"';
    return raw(`<svg class="${esc(cls)}" viewBox="0 0 24 24"${size} fill="none" stroke="currentColor" stroke-width="${+opts.stroke || 2}" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${body}</svg>`);
  }
  /** Replaces <span data-icon="name"></span> placeholders (used in the template) with icons. */
  function hydrateIcons(root) {
    for (const el of (root || document).querySelectorAll("span[data-icon]")) {
      if (el.firstChild) continue;
      el.outerHTML = String(icon(el.getAttribute("data-icon"), { cls: el.getAttribute("data-icon-class") || "" }));
    }
  }

  // ------------------------------------------------------------ syntax highlighting
  const kw = words => new RegExp("(?:" + words.split(" ").join("|") + ")(?![\\w$])", "y");
  const LANGS = {
    java: {
      rules: [
        ["com", /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/y],
        ["str", /"""[\s\S]*?(?:"""|$)|"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.){0,8}'?/y],
        ["ann", /@(?!interface\b)[A-Za-z_][\w.]*/y],
        ["num", /(?:0[xX][\da-fA-F_]+|0[bB][01_]+|(?:\d[\d_]*)?\.?\d[\d_]*(?:[eE][+-]?\d+)?)[lLfFdD]?(?![\w$])/y],
        ["kw", kw("abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new non-sealed package permits private protected public record return sealed short static strictfp super switch synchronized this throw throws transient try var void volatile when while yield true false null")],
        ["type", /[A-Z][\w$]*(?![\w$])/y],
        ["fn", /[a-z_$][\w$]*(?=\s*\()/y],
        [null, /[A-Za-z_$][\w$]*|\s+|./y]
      ]
    },
    json: {
      rules: [
        ["attr", /"(?:[^"\\\n]|\\.)*"(?=\s*:)/y],
        ["str", /"(?:[^"\\\n]|\\.)*"?/y],
        ["num", /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y],
        ["kw", /(?:true|false|null)(?![\w$])/y],
        [null, /\s+|[^\s"\-\d]/y]
      ]
    },
    bash: {
      commands: true,
      rules: [
        ["com", /#[^\n]*/y],
        ["str", /'[^']*'?|"(?:[^"\\]|\\[\s\S])*"?/y],
        ["var", /\$(?:\{[^}\n]*\}?|\([^)\n]*\)?|[A-Za-z_]\w*|[0-9#?@*!$-])/y],
        ["opt", /--?[A-Za-z][\w-]*/y],
        ["kw", /(?:if|then|else|elif|fi|for|while|until|do|done|case|esac|in|function|select|return|exit|export|local|readonly|source)(?![\w.-])/y],
        ["num", /\d+(?![\w.])/y],
        [null, /[A-Za-z_][\w./:@%+=,-]*|\s+|./y]
      ]
    },
    powershell: {
      commands: true,
      rules: [
        ["com", /<#[\s\S]*?(?:#>|$)|#[^\n]*/y],
        ["str", /@"[\s\S]*?(?:\n"@|$)|@'[\s\S]*?(?:\n'@|$)|"(?:[^"`]|`[\s\S])*"?|'(?:[^']|'')*'?/y],
        ["var", /\$(?:\{[^}\n]*\}?|[A-Za-z_][\w:]*|[?$^_])/y],
        ["type", /\[[A-Za-z][\w.]*(?:\[\])?\]/y],
        ["fn", /[A-Z][a-z]+-[A-Z][A-Za-z]+(?![\w-])/y],
        ["opt", /-[A-Za-z][\w]*/y],
        ["kw", /(?:if|elseif|else|foreach|for|while|do|until|switch|function|filter|param|begin|process|end|return|break|continue|try|catch|finally|throw|trap|exit|in)(?![\w-])/iy],
        ["num", /\d+(?:\.\d+)?(?![\w.])/y],
        [null, /[A-Za-z_][\w.\\/:]*|\s+|./y]
      ]
    }
  };
  const LANG_ALIAS = { java: "java", json: "json", bash: "bash", sh: "bash", shell: "bash", zsh: "bash", console: "bash", powershell: "powershell", ps1: "powershell", pwsh: "powershell", ps: "powershell", text: "text", plain: "text", txt: "text", plaintext: "text", output: "text" };
  const LANG_LABEL = { java: "Java", json: "JSON", bash: "bash", powershell: "PowerShell", text: "Text" };
  const normLang = l => LANG_ALIAS[String(l || "text").toLowerCase()] || "text";

  /** tokenize(code, lang) → [[class | null, text], …] (adjacent tokens of one class merged). */
  function tokenize(code, lang) {
    const src = String(code == null ? "" : code);
    const cfg = LANGS[normLang(lang)];
    if (!cfg) return src ? [[null, src]] : [];
    const out = [];
    const push = (cls, text) => { const last = out[out.length - 1]; if (last && last[0] === cls) last[1] += text; else out.push([cls, text]); };
    let i = 0, cmdStart = true;
    while (i < src.length) {
      let cls = null, text = src[i];
      for (const [c, re] of cfg.rules) {
        re.lastIndex = i;
        const m = re.exec(src);
        if (m && m[0].length) { cls = c; text = m[0]; break; }
      }
      if (cfg.commands) {
        // the first word of a command (line start, after | ; & or "(") is coloured as a command
        const blank = /^\s+$/.test(text);
        if (!cls && cmdStart && /^[A-Za-z_.]/.test(text) && !text.includes("=")) cls = "fn";
        if (blank) { if (text.includes("\n")) cmdStart = true; } else cmdStart = /^[|;&(]$/.test(text);
      }
      push(cls, text);
      i += text.length;
    }
    return out;
  }
  const tokHTML = (cls, t) => (cls ? `<span class="tok-${cls}">${esc(t)}</span>` : esc(t));
  /** highlight(code, lang) → SafeHTML with tok-* spans (no line wrappers). */
  const highlight = (code, lang) => raw(tokenize(code, lang).map(([c, t]) => tokHTML(c, t)).join(""));
  /** The highlighted code split into lines; spans never cross a line break. */
  function highlightLines(code, lang) {
    const lines = [""];
    for (const [cls, text] of tokenize(code, lang)) {
      text.split("\n").forEach((piece, k) => {
        if (k > 0) lines.push("");
        if (piece) lines[lines.length - 1] += tokHTML(cls, piece);
      });
    }
    return lines;
  }
  /** parseLines([3, "5-7"]) or "3,5-7" → Set {3, 5, 6, 7}. */
  function parseLines(spec) {
    const set = new Set();
    const parts = Array.isArray(spec) ? spec : spec == null ? [] : String(spec).split(",");
    for (const p of parts) {
      const m = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(String(p));
      if (!m) continue;
      const a = +m[1], b = m[2] ? +m[2] : a;
      for (let n = Math.min(a, b); n <= Math.max(a, b) && n - a < 5000; n++) set.add(n);
    }
    return set;
  }
  const copyButton = (label = "Copy", sr = " code") => `<button type="button" class="btn btn-ghost btn-sm code-copy" data-copy-code>${icon("copy")}<span class="code-copy-label">${esc(label)}</span><span class="sr-only">${esc(sr)}</span></button>`;

  /**
   * codeBlock(code, lang = "java", { title, lines, highlight: [3, "5-7"], start, copy, wrap,
   *   maxHeight, caption, head }) → a highlighted block with line numbers, line highlights
   * and a copy button. lines defaults to true for more than one line.
   */
  function codeBlock(code, lang = "java", opts = {}) {
    const L = normLang(lang);
    const text = String(code == null ? "" : code).replace(/\r\n?/g, "\n").replace(/\n+$/, "");
    const lines = highlightLines(text, L);
    const start = Math.max(1, parseInt(opts.start, 10) || 1);
    const hl = parseLines(opts.highlight);
    const showLn = opts.lines !== undefined ? !!opts.lines : lines.length > 1;
    const lnW = String(start + lines.length - 1).length;
    const body = lines.map((h, i) => `<span class="line${hl.has(start + i) ? " hl" : ""}" data-n="${start + i}">${h}</span>`).join("");
    const head = opts.head === false ? "" :
      `<div class="code-head">${opts.title ? `<span class="code-title">${asText(opts.title)}</span><span class="code-lang">${LANG_LABEL[L]}</span>` : `<span class="code-title code-lang">${LANG_LABEL[L]}</span>`}${opts.copy === false ? "" : copyButton()}</div>`;
    const style = `--ln-w:${lnW}ch${opts.maxHeight ? ";--code-max:" + esc(opts.maxHeight) : ""}`;
    const cls = "code" + (showLn ? " has-ln" : "") + (opts.wrap ? " is-wrap" : "") + (opts.cls ? " " + opts.cls : "");
    const caption = opts.caption ? `<figcaption class="code-caption">${asText(opts.caption)}</figcaption>` : "";
    const label = opts.title ? asText(opts.title) : LANG_LABEL[L] + " code";
    return raw(`<figure class="${esc(cls)}" data-lang="${L}" style="${style}" aria-label="${label}">${head}<pre><code>${body}</code></pre>${caption}</figure>`);
  }

  /**
   * terminal(lines, { shell: "bash" | "powershell", title, prompt }) → a terminal block.
   * lines: [{ cmd }, { out }, { ok }, { bad }, { com }] or text where lines starting with
   * "$ " (or "PS> ") are commands. The copy button copies the commands only.
   */
  function terminal(lines, opts = {}) {
    const shell = normLang(opts.shell) === "powershell" ? "powershell" : "bash";
    const prompt = opts.prompt || (shell === "powershell" ? "PS>" : "$");
    if (typeof lines === "string") {
      const re = new RegExp("^\\s*" + prompt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s?");
      lines = lines.replace(/\n$/, "").split("\n").map(l => (re.test(l) ? { cmd: l.replace(re, "") } : { out: l }));
    }
    const body = (lines || []).map(l => {
      if (l.cmd != null) return `<span class="term-line"><span class="term-prompt" aria-hidden="true">${esc(prompt)} </span><span class="term-cmd">${esc(l.cmd)}</span></span>`;
      const kind = l.ok != null ? "ok" : l.bad != null ? "bad" : l.com != null ? "com" : "out";
      return `<span class="term-line term-${kind}">${esc(l[kind] != null ? l[kind] : "")}</span>`;
    }).join("");
    const title = opts.title || (shell === "powershell" ? "Windows PowerShell" : "Terminal");
    return raw(`<figure class="term" data-shell="${shell}" aria-label="${esc(title)}"><div class="term-head"><span class="term-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="term-title">${esc(title)}</span>${opts.copy === false ? "" : copyButton("Copy", " commands")}</div><pre><code>${body}</code></pre></figure>`);
  }

  // ------------------------------------------------------------ small components
  const TONES = ["neutral", "accent", "ok", "warn", "bad", "info"];
  /** badge("Solved", "ok", { icon: "check" }). Tones: neutral, accent, ok, warn, bad, info, solid. */
  function badge(text, tone = "neutral", opts = {}) {
    const t = TONES.includes(tone) || tone === "solid" ? tone : "neutral";
    return raw(`<span class="badge${t === "neutral" ? "" : " badge-" + t}${opts.cls ? " " + esc(opts.cls) : ""}"${opts.title ? ` title="${esc(opts.title)}"` : ""}>${opts.icon ? icon(opts.icon) : ""}${asText(text)}</span>`);
  }
  /**
   * chip(text, { pressed, href, value, removable, icon, attrs }) → a filter chip. With pressed
   * (true/false) it is a toggle button showing a check mark when on; with href it is a link.
   */
  function chip(text, opts = {}) {
    const extra = String(attrs(opts.attrs || {}));
    const inner = `${opts.icon ? icon(opts.icon) : ""}${opts.pressed != null ? icon("check", { cls: "chip-check" }) : ""}<span>${asText(text)}</span>`;
    if (opts.href) return raw(`<a class="chip" href="${esc(opts.href)}"${extra}>${inner}</a>`);
    if (opts.pressed != null || opts.value != null) return raw(`<button type="button" class="chip"${opts.pressed != null ? ` aria-pressed="${!!opts.pressed}"` : ""}${opts.value != null ? ` data-value="${esc(opts.value)}"` : ""}${extra}>${inner}</button>`);
    return raw(`<span class="chip"${extra}>${inner}${opts.removable ? `<button type="button" class="chip-x" data-remove="${esc(opts.removable)}" aria-label="Remove ${esc(U.stripTags(asText(text)))}">${icon("x", { cls: "icon-sm" })}</button>` : ""}</span>`);
  }
  /**
   * progressBar(pct, { label, tone, size: "sm" | "lg", showValue, valueText, meta }) →
   * role="progressbar". label is required for accessibility (defaults to "Progress").
   */
  function progressBar(pct, opts = {}) {
    const v = Math.round(U.clamp(Number(pct) || 0, 0, 100));
    const cls = "progress" + (opts.size ? " progress-" + opts.size : "") + (opts.tone && opts.tone !== "accent" ? " progress-" + opts.tone : "");
    const bar = `<div class="${cls}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${esc(opts.label || "Progress")}"${opts.valueText ? ` aria-valuetext="${esc(opts.valueText)}"` : ""}><span class="progress-fill" style="width:${v}%"></span></div>`;
    if (!opts.showValue && !opts.meta) return raw(bar);
    return raw(`<div class="progress-wrap"><div class="progress-meta"><span>${asText(opts.meta != null ? opts.meta : opts.label || "")}</span><b>${esc(opts.valueText || v + "%")}</b></div>${bar}</div>`);
  }
  /** ring(pct, { size = 48, stroke = 5, label, tone, showValue = true, text }) → a progress ring. */
  function ring(pct, opts = {}) {
    const v = Math.round(U.clamp(Number(pct) || 0, 0, 100));
    const size = +opts.size || 48, sw = +opts.stroke || 5, r = (36 - sw) / 2;
    const text = opts.text != null ? opts.text : v + "%";
    return raw(`<span class="ring${opts.tone ? " ring-" + esc(opts.tone) : ""}" role="img" aria-label="${esc((opts.label || "Progress") + ": " + v + "%")}" style="width:${size}px;height:${size}px"><svg viewBox="0 0 36 36" width="${size}" height="${size}" aria-hidden="true"><circle class="ring-track" cx="18" cy="18" r="${r}" stroke-width="${sw}"/><circle class="ring-fill" cx="18" cy="18" r="${r}" stroke-width="${sw}" pathLength="100" stroke-dasharray="${v} 100"${v === 0 ? ' stroke-opacity="0"' : ""}/></svg>${opts.showValue === false ? "" : `<span class="ring-label" aria-hidden="true"${size < 40 ? ' style="font-size:.625rem"' : ""}>${esc(text)}</span>`}</span>`);
  }
  const CALLOUTS = {
    tip: { icon: "tip", title: "Tip" }, watch: { icon: "alert", title: "Watch out" }, interview: { icon: "interview", title: "Interview" },
    production: { icon: "terminal", title: "In production" }, info: { icon: "info", title: "Note" }, ok: { icon: "check-circle", title: "Done" },
    warn: { icon: "alert", title: "Warning" }, bad: { icon: "x-circle", title: "Problem" }
  };
  /** callout("tip" | "watch" | "interview" | "production" | "info" | "ok" | "warn" | "bad", html, { title }). */
  function callout(kind, body, opts = {}) {
    const k = CALLOUTS[kind] ? kind : "info";
    const title = opts.title != null ? opts.title : CALLOUTS[k].title;
    return raw(`<div class="callout callout-${k}${opts.cls ? " " + esc(opts.cls) : ""}" role="note" aria-label="${esc(U.stripTags(asText(title)))}"><span class="callout-icon">${icon(opts.icon || CALLOUTS[k].icon)}</span><p class="callout-title">${asText(title)}</p><div class="callout-body">${asHTML(body)}</div></div>`);
  }
  /**
   * card({ title, body, foot, href, eyebrow, icon, tone: "soft" | "flat" | "accent", level = 3, cls, attrs })
   * With href the whole card is clickable through its title link (one tab stop).
   */
  function card(o = {}) {
    const lvl = U.clamp(+o.level || 3, 2, 4);
    const title = o.title == null ? "" : o.href
      ? `<h${lvl} class="card-title"><a href="${esc(o.href)}">${asText(o.title)}</a></h${lvl}>`
      : `<h${lvl} class="card-title">${asText(o.title)}</h${lvl}>`;
    const head = o.title != null || o.aside ? `<div class="card-head"><div class="grow">${o.eyebrow ? `<p class="card-eyebrow">${asText(o.eyebrow)}</p>` : ""}${title}</div>${o.aside ? asHTML(o.aside) : ""}</div>` : "";
    const cls = "card" + (o.tone ? " card-" + o.tone : "") + (o.href ? " card-link" : "") + (o.cls ? " " + o.cls : "");
    return raw(`<div class="${esc(cls)}"${String(attrs(o.attrs || {}))}>${o.icon ? `<span class="card-icon">${icon(o.icon)}</span>` : ""}${head}${o.body != null ? `<div class="card-body">${asHTML(o.body)}</div>` : ""}${o.foot != null ? `<div class="card-foot">${asHTML(o.foot)}</div>` : ""}</div>`);
  }
  /** stat({ label, value, unit, sub, trend: "up" | "down", icon }) → a statistic tile (tabular figures). */
  function stat(o = {}) {
    const trend = o.trend === "up" || o.trend === "down" ? o.trend : null;
    return raw(`<div class="stat${trend ? " stat-" + trend : ""}"><p class="stat-label">${o.icon ? icon(o.icon) : ""}${asText(o.label)}</p><p class="stat-value">${asText(o.value)}${o.unit ? `<span class="stat-unit">${asText(o.unit)}</span>` : ""}</p>${o.sub != null ? `<p class="stat-sub">${trend ? icon(trend === "up" ? "arrow-up" : "arrow-down", { label: trend === "up" ? "Up" : "Down" }) : ""}${asText(o.sub)}</p>` : ""}</div>`);
  }
  /** empty(msg) or empty({ icon, title, msg, actions, level = 3 }) → an empty state. */
  function empty(o) {
    if (typeof o === "string" || U.isSafe(o)) o = { msg: o };
    o = o || {};
    const lvl = U.clamp(+o.level || 3, 2, 4);
    return raw(`<div class="empty"><span class="empty-icon">${icon(o.icon || "info")}</span>${o.title ? `<h${lvl} class="empty-title">${asText(o.title)}</h${lvl}>` : ""}${o.msg ? `<p class="empty-msg">${asText(o.msg)}</p>` : ""}${o.actions ? `<div class="empty-actions">${asHTML(o.actions)}</div>` : ""}</div>`);
  }
  /**
   * pageHead({ crumbs: [{ label, href }], eyebrow, title, lead, actions }) → the page header with
   * the route's <h1> (the router moves focus to it after navigation).
   */
  function pageHead(o = {}) {
    const crumbs = (o.crumbs || []).length ? `<nav class="crumbs" aria-label="Breadcrumb"><ol>${o.crumbs.map((c, i) => `<li>${c.href && i < o.crumbs.length - 1 ? `<a href="${esc(c.href)}">${asText(c.label)}</a>` : `<span aria-current="page">${asText(c.label)}</span>`}</li>`).join("")}</ol></nav>` : "";
    return raw(`<header class="page-head">${crumbs}${o.eyebrow ? `<p class="eyebrow">${asText(o.eyebrow)}</p>` : ""}<h1 class="page-title" tabindex="-1">${asText(o.title)}</h1>${o.lead ? `<p class="lead">${asText(o.lead)}</p>` : ""}${o.actions ? `<div class="page-actions">${asHTML(o.actions)}</div>` : ""}</header>`);
  }
  /** kbd("Ctrl", "K") → <kbd>Ctrl</kbd> + <kbd>K</kbd>. */
  const kbd = (...keys) => raw(keys.map(k => `<kbd>${esc(k)}</kbd>`).join(" + "));
  /** heat(level 0–4, label) → one heatmap cell; label describes it ("12 Jan: 45 minutes"). */
  const heat = (level, label, opts = {}) => raw(`<span class="heat heat-${U.clamp(level | 0, 0, 4)}${opts.today ? " heat-today" : ""}" role="img" aria-label="${esc(label || "")}" title="${esc(label || "")}"></span>`);
  const heatLegend = () => raw(`<span class="heat-legend" aria-hidden="true"><span>Less</span>${[0, 1, 2, 3, 4].map(n => `<span class="heat heat-${n}"></span>`).join("")}<span>More</span></span>`);
  const spinner = (label = "Loading") => raw(`<span class="cluster muted" role="status"><span class="spinner" aria-hidden="true"></span><span>${esc(label)}</span></span>`);

  // ------------------------------------------------------------ form fields
  /**
   * field({ id, name, label, type = "text" | "select" | "textarea" | "date" | "number" | …, value,
   *   hint, error, optional, required, options: [{ value, label }], rows, placeholder, attrs, cls })
   * → label, hint, control and an error slot wired with aria-describedby.
   */
  function field(o = {}) {
    const id = o.id || uid("f");
    const hintId = id + "-hint", errId = id + "-err";
    const describedby = [o.hint ? hintId : null, o.error ? errId : null].filter(Boolean).join(" ") || null;
    const common = String(attrs(Object.assign({
      id, name: o.name || id, "aria-describedby": describedby, "aria-invalid": o.error ? "true" : null,
      required: !!o.required, disabled: !!o.disabled, placeholder: o.placeholder || null
    }, o.attrs || {})));
    let control;
    if (o.type === "select") {
      control = `<div class="select-wrap"><select class="select"${common}>${(o.options || []).map(op => `<option value="${esc(op.value)}"${String(op.value) === String(o.value) ? " selected" : ""}>${esc(op.label)}</option>`).join("")}</select>${icon("chevron")}</div>`;
    } else if (o.type === "textarea") {
      control = `<textarea class="textarea"${common} rows="${+o.rows || 4}">${esc(o.value == null ? "" : o.value)}</textarea>`;
    } else {
      control = `<input class="input${o.size === "sm" ? " input-sm" : ""}" type="${esc(o.type || "text")}"${common} value="${esc(o.value == null ? "" : o.value)}">`;
    }
    return raw(`<div class="field${o.error ? " has-error" : ""}${o.cls ? " " + esc(o.cls) : ""}"><label class="label" for="${esc(id)}">${asText(o.label)}${o.optional ? ' <span class="opt">(optional)</span>' : ""}</label>${o.hint ? `<p class="hint" id="${esc(hintId)}">${asText(o.hint)}</p>` : ""}${control}<p class="field-error" id="${esc(errId)}"${o.error ? "" : " hidden"}>${icon("alert")}<span>${o.error ? asText(o.error) : ""}</span></p></div>`);
  }
  /** fieldError(input, "message") shows an error under a field; fieldError(input, null) clears it. */
  function fieldError(input, msg) {
    const f = input && input.closest(".field");
    if (!f) return;
    const err = f.querySelector(".field-error");
    const ids = new Set((input.getAttribute("aria-describedby") || "").split(" ").filter(Boolean));
    if (msg) {
      err.querySelector("span").textContent = msg; err.hidden = false; f.classList.add("has-error");
      input.setAttribute("aria-invalid", "true"); ids.add(err.id);
    } else {
      err.hidden = true; f.classList.remove("has-error"); input.removeAttribute("aria-invalid"); ids.delete(err.id);
    }
    if (ids.size) input.setAttribute("aria-describedby", Array.from(ids).join(" ")); else input.removeAttribute("aria-describedby");
  }
  /**
   * segmented({ name, legend, options: [{ value, label, icon }], value, hint, legendHidden, size: "sm", block })
   * → a radio group styled as a segmented control (arrow keys move the selection).
   */
  function segmented(o = {}) {
    const name = o.name || uid("seg");
    const hintId = o.hint ? uid("h") : null;
    return raw(`<fieldset class="seg-field"${o.id ? ` id="${esc(o.id)}"` : ""}${hintId ? ` aria-describedby="${hintId}"` : ""}><legend class="label${o.legendHidden ? " sr-only" : ""}">${asText(o.legend)}</legend>${hintId ? `<p class="hint" id="${hintId}">${asText(o.hint)}</p>` : ""}<div class="seg${o.size === "sm" ? " seg-sm" : ""}${o.block ? " seg-block" : ""}">${(o.options || []).map(op => `<label class="seg-opt"><input type="radio" name="${esc(name)}" value="${esc(op.value)}"${String(op.value) === String(o.value) ? " checked" : ""}${o.disabled || op.disabled ? " disabled" : ""}><span>${op.icon ? icon(op.icon) : ""}${asText(op.label)}</span></label>`).join("")}</div></fieldset>`);
  }
  /** toggle({ id, name, label, hint, checked, disabled }) → an on/off switch (role="switch"). */
  function toggle(o = {}) {
    const id = o.id || uid("sw");
    return raw(`<div class="switch-row"><div class="grow"><label class="label" for="${esc(id)}">${asText(o.label)}</label>${o.hint ? `<p class="hint" id="${esc(id)}-hint">${asText(o.hint)}</p>` : ""}</div><input type="checkbox" role="switch" class="switch" id="${esc(id)}" name="${esc(o.name || id)}"${o.checked ? " checked" : ""}${o.hint ? ` aria-describedby="${esc(id)}-hint"` : ""}${o.disabled ? " disabled" : ""}></div>`);
  }
  /** check({ id, name, value, label, hint, checked }) → a checkbox with its label. */
  function check(o = {}) {
    const id = o.id || uid("ck");
    return raw(`<div class="check-wrap"><label class="check" for="${esc(id)}"><input type="checkbox" id="${esc(id)}" name="${esc(o.name || id)}"${o.value != null ? ` value="${esc(o.value)}"` : ""}${o.checked ? " checked" : ""}${o.hint ? ` aria-describedby="${esc(id)}-hint"` : ""}${o.required ? " required" : ""}><span>${asText(o.label)}</span></label>${o.hint ? `<p class="hint" id="${esc(id)}-hint" style="margin-left:30px">${asText(o.hint)}</p>` : ""}</div>`);
  }

  // ------------------------------------------------------------ tables, tabs, accordions
  /**
   * table({ columns: [{ key, label, num, render(row), rowHeader, width }], rows, caption, maxHeight,
   *   compact, rowClass(row), empty }) → a table with a sticky header in its own scroll container.
   */
  function table(o = {}) {
    const rows = o.rows || [];
    if (!rows.length && o.empty) return empty(o.empty);
    const cols = o.columns || [];
    const head = cols.map(c => `<th scope="col"${c.num ? ' class="num"' : ""}${c.width ? ` style="width:${esc(c.width)}"` : ""}>${asText(c.label)}</th>`).join("");
    const body = rows.map(r => `<tr${o.rowClass ? ` class="${esc(o.rowClass(r) || "")}"` : ""}>${cols.map(c => {
      const v = c.render ? c.render(r) : r[c.key];
      const tag = c.rowHeader ? "th" : "td";
      return `<${tag}${c.rowHeader ? ' scope="row"' : ""}${c.num ? ' class="num"' : ""}>${asText(v == null ? "" : v)}</${tag}>`;
    }).join("")}</tr>`).join("");
    const label = o.caption ? ` role="region" aria-label="${esc(U.stripTags(asText(o.caption)))}"` : "";
    return raw(`<div class="table-wrap"${o.maxHeight ? ` style="--table-max:${esc(o.maxHeight)}"` : ""}${label}><table class="table${o.compact ? " table-compact" : ""}">${o.caption ? `<caption class="sr-only">${asText(o.caption)}</caption>` : ""}<thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`);
  }
  /**
   * tabs({ id, label, tabs: [{ id, label, html, icon, badge }], selected, pills }) → ARIA tabs.
   * Arrow keys, Home and End move between tabs. A "tabchange" event ({ detail: { id } })
   * bubbles from the .tabs element when the selection changes.
   */
  function tabs(o = {}) {
    const id = o.id || uid("tabs");
    const items = o.tabs || [];
    const sel = items.some(t => t.id === o.selected) ? o.selected : items[0] && items[0].id;
    const key = t => esc(id + "-" + U.slug(t.id));
    const list = items.map(t => `<button type="button" role="tab" class="tab" id="${key(t)}-tab" aria-controls="${key(t)}-panel" aria-selected="${t.id === sel}" tabindex="${t.id === sel ? 0 : -1}" data-tab="${esc(t.id)}">${t.icon ? icon(t.icon) : ""}<span>${asText(t.label)}</span>${t.badge != null ? badge(t.badge) : ""}</button>`).join("");
    const panels = items.map(t => `<div role="tabpanel" class="tabpanel" id="${key(t)}-panel" aria-labelledby="${key(t)}-tab" tabindex="0"${t.id === sel ? "" : " hidden"}>${asHTML(t.html)}</div>`).join("");
    return raw(`<div class="tabs${o.pills ? " tabs-pills" : ""}" data-ui="tabs" id="${esc(id)}"><div role="tablist" class="tablist" aria-label="${esc(o.label || "Sections")}">${list}</div>${panels}</div>`);
  }
  function selectTab(tab, focus) {
    const list = tab.closest('[role="tablist"]');
    const all = Array.from(list.querySelectorAll('[role="tab"]'));
    for (const t of all) {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute("aria-controls"));
      if (panel) panel.hidden = !on;
    }
    if (focus) tab.focus();
    tab.closest('[data-ui="tabs"]').dispatchEvent(new CustomEvent("tabchange", { bubbles: true, detail: { id: tab.dataset.tab } }));
  }
  on(document, "click", '[data-ui="tabs"] [role="tab"]', (e, tab) => selectTab(tab, false));
  on(document, "keydown", '[data-ui="tabs"] [role="tab"]', (e, tab) => {
    const all = Array.from(tab.closest('[role="tablist"]').querySelectorAll('[role="tab"]'));
    const i = all.indexOf(tab);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    selectTab(all[(next + all.length) % all.length], true);
  });
  /**
   * accordion([{ title, sub, html, open, id, icon }], { single }) → native <details> sections.
   * single: true lets only one section open at a time (the details "name" attribute).
   */
  function accordion(items, opts = {}) {
    const name = opts.single ? uid("acc") : null;
    return raw(`<div class="acc${opts.cls ? " " + esc(opts.cls) : ""}">${(items || []).map(it => `<details class="acc-item"${it.open ? " open" : ""}${name ? ` name="${name}"` : ""}${it.id ? ` id="${esc(it.id)}"` : ""}><summary>${it.icon ? icon(it.icon) : ""}<span>${asText(it.title)}${it.sub ? `<span class="acc-sub"> · ${asText(it.sub)}</span>` : ""}</span>${icon("chevron", { cls: "acc-chevron" })}</summary><div class="acc-body">${asHTML(it.html)}</div></details>`).join("")}</div>`);
  }

  // ------------------------------------------------------------ copy buttons (delegated)
  async function flashCopy(btn, ok) {
    const label = btn.querySelector(".code-copy-label");
    const before = label ? label.textContent : "";
    btn.classList.toggle("is-copied", ok);
    if (label) label.textContent = ok ? "Copied" : "Press Ctrl+C";
    announce(ok ? "Copied to the clipboard" : "Copy failed. Select the text and press Ctrl+C.");
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.classList.remove("is-copied"); if (label) label.textContent = before; }, 1800);
  }
  on(document, "click", "[data-copy-code]", async (e, btn) => {
    const box = btn.closest(".code, .term");
    if (!box) return;
    const text = box.classList.contains("term")
      ? $$(".term-cmd", box).map(x => x.textContent).join("\n")
      : $$(".line", box).map(l => l.textContent).join("\n");
    flashCopy(btn, await U.copy(text));
  });
  // <button data-copy="text to copy"> copies its attribute
  on(document, "click", "[data-copy]", async (e, btn) => {
    const ok = await U.copy(btn.getAttribute("data-copy"));
    if (DSA.ui && DSA.ui.toast) DSA.ui.toast(ok ? "Copied to the clipboard" : "Copy failed. Select the text and copy it by hand.", ok ? "ok" : "warn", { timeout: 2500 });
  });

  // ------------------------------------------------------------ enhance rendered content
  const langOf = el => { const m = /(?:^|\s)(?:language|lang)-([\w+-]+)/.exec(el.className || ""); return (m && m[1]) || el.getAttribute("data-lang") || ""; };
  /**
   * enhance(root): call after inserting content HTML (the router calls it after every
   * render). Highlights <pre><code> (Java unless class="language-…"), adds copy buttons,
   * wraps .prose tables in scroll containers, marks external links, fills [data-icon]
   * placeholders and makes overflowing code and tables keyboard-scrollable. Idempotent.
   */
  function enhance(root) {
    root = root || document;
    hydrateIcons(root);
    for (const codeEl of Array.from(root.querySelectorAll("pre > code"))) {
      const pre = codeEl.parentElement;
      if (pre.closest(".code, .term, [data-no-enhance]")) continue;
      const lang = langOf(codeEl) || langOf(pre) || "java";
      const text = codeEl.textContent;
      pre.replaceWith(frag(codeBlock(text, lang, { lines: text.replace(/\n+$/, "").split("\n").length > 2 })));
    }
    for (const t of Array.from(root.querySelectorAll(".prose table"))) {
      if (t.closest(".table-wrap")) continue;
      const w = document.createElement("div");
      w.className = "table-wrap";
      t.replaceWith(w); w.appendChild(t); t.classList.add("table");
    }
    for (const a of root.querySelectorAll('a[href^="http://"], a[href^="https://"]')) {
      if (a.hasAttribute("data-ext")) continue;
      a.setAttribute("data-ext", "");
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      if (!a.closest(".no-ext-icon")) a.insertAdjacentHTML("beforeend", String(icon("external", { cls: "ext-icon" })) + '<span class="sr-only"> (opens in a new tab)</span>');
    }
    requestAnimationFrame(() => markScrollable(root));
  }
  /** Gives scrollable code blocks and table containers a tab stop so keyboards can scroll them. */
  function markScrollable(root) {
    for (const el of (root || document).querySelectorAll(".code pre, .term pre, .table-wrap")) {
      const scrolls = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
      if (scrolls && !el.hasAttribute("tabindex")) { el.tabIndex = 0; el.dataset.scrollFocus = ""; }
      else if (!scrolls && el.hasAttribute("data-scroll-focus")) { el.removeAttribute("tabindex"); delete el.dataset.scrollFocus; }
    }
  }
  window.addEventListener("resize", U.debounce(() => markScrollable(document.getElementById("main")), 250));

  /** Injects the shared SVG <defs> (shading patterns, arrow markers) once. */
  function svgDefs() {
    if (document.getElementById("dsa-svg-defs")) return;
    document.body.insertAdjacentHTML("afterbegin", `<svg id="dsa-svg-defs" aria-hidden="true" focusable="false" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden"><defs>
<pattern id="dsa-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="dsa-pat-bg" width="8" height="8"/><line class="dsa-pat-ink" x1="0" y1="0" x2="0" y2="8"/></pattern>
<pattern id="dsa-dots" width="7" height="7" patternUnits="userSpaceOnUse"><rect class="dsa-pat-bg" width="7" height="7"/><circle class="dsa-pat-dot" cx="3.5" cy="3.5" r="1.3"/></pattern>
<pattern id="dsa-cross" width="8" height="8" patternUnits="userSpaceOnUse"><rect class="dsa-pat-bg" width="8" height="8"/><path class="dsa-pat-ink" d="M0 0L8 8M8 0L0 8"/></pattern>
<marker id="dsa-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="dsa-marker" d="M0 0L10 5L0 10z"/></marker>
<marker id="dsa-arrow-muted" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="dsa-marker-muted" d="M0 0L10 5L0 10z"/></marker>
</defs></svg>`);
  }

  // ------------------------------------------------------------ live announcements
  let announceTimer = null;
  /** announce("Saved") → read by screen readers through a polite live region. */
  function announce(text) {
    const box = document.getElementById("announcer");
    if (!box) return;
    box.textContent = "";
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => { box.textContent = text; }, 60);
  }

  // ------------------------------------------------------------ dialogs
  let openDialogs = 0;
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  /**
   * dialog({ title, body, actions: [{ label, value, tone: "primary" | "secondary" | "ghost" | "danger",
   *   onClick(handle) → false keeps it open }], size: "sm" | "md" | "lg", sheet, dismissible = true,
   *   initialFocus: selector, className, onOpen(handle) })
   * → { el, body, close(value), closed: Promise<value> }. A native modal <dialog>: focus is
   * kept inside, Escape and the backdrop close it (unless dismissible is false), and focus
   * returns to the element that opened it.
   */
  function dialog(o = {}) {
    const d = document.createElement("dialog");
    const titleId = uid("dlg");
    d.className = "dlg" + (o.size && o.size !== "md" ? " dlg-" + o.size : "") + (o.sheet ? " dlg-sheet" : "") + (o.className ? " " + o.className : "");
    d.setAttribute("aria-labelledby", titleId);
    const dismissible = o.dismissible !== false;
    const actions = o.actions === undefined ? [{ label: "Close", value: "close", tone: "secondary" }] : o.actions || [];
    d.innerHTML = `<div class="dlg-head"><h2 class="dlg-title" id="${titleId}">${asText(o.title || "")}</h2>${dismissible ? `<button type="button" class="icon-btn" data-dlg-close aria-label="Close">${icon("x")}</button>` : ""}</div><div class="dlg-body"></div>${actions.length ? `<div class="dlg-foot">${actions.map((a, i) => `<button type="button" class="btn btn-${esc(a.tone || (i === actions.length - 1 ? "primary" : "secondary"))}" data-dlg-action="${i}">${a.icon ? icon(a.icon) : ""}${asText(a.label)}</button>`).join("")}</div>` : ""}`;
    const bodyEl = d.querySelector(".dlg-body");
    if (o.body instanceof Node) bodyEl.appendChild(o.body); else bodyEl.innerHTML = asHTML(o.body);
    hydrateIcons(bodyEl);
    document.body.appendChild(d);
    const opener = document.activeElement;
    let result, resolve;
    const closed = new Promise(r => { resolve = r; });
    const handle = { el: d, body: bodyEl, closed, close(value) { result = value; if (d.open) d.close(); else finish(); } };
    let done = false;
    function finish() {
      if (done) return; done = true;
      openDialogs = Math.max(0, openDialogs - 1);
      if (!openDialogs) document.documentElement.classList.remove("dlg-open");
      d.remove();
      if (opener && opener.isConnected && opener.focus) opener.focus({ preventScroll: true });
      if (o.onClose) o.onClose(result);
      resolve(result);
    }
    d.addEventListener("close", finish);
    d.addEventListener("cancel", e => { if (!dismissible) e.preventDefault(); else result = "dismiss"; });
    let downOnBackdrop = false;                          // a text selection that ends outside must not close it
    d.addEventListener("pointerdown", e => { downOnBackdrop = e.target === d; });
    d.addEventListener("click", e => {
      if (e.target === d && dismissible && downOnBackdrop) { handle.close("dismiss"); return; }   // backdrop
      const closeBtn = e.target.closest("[data-dlg-close]");
      if (closeBtn) { handle.close("dismiss"); return; }
      const b = e.target.closest("[data-dlg-action]");
      if (!b) return;
      const a = actions[+b.dataset.dlgAction];
      Promise.resolve(a.onClick ? a.onClick(handle) : undefined).then(keep => { if (keep !== false) handle.close(a.value !== undefined ? a.value : a.label); });
    });
    openDialogs++;
    document.documentElement.classList.add("dlg-open");
    if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", "");
    const target = (o.initialFocus && d.querySelector(o.initialFocus)) || bodyEl.querySelector("[autofocus]") || bodyEl.querySelector("input:not([type=hidden]), select, textarea")
      || d.querySelector('.dlg-foot .btn-secondary, .dlg-foot .btn-ghost') || d.querySelector(".dlg-foot .btn") || d.querySelector(FOCUSABLE);
    if (target) target.focus();
    if (o.onOpen) o.onOpen(handle);
    return handle;
  }
  /** confirm({ title, message, okLabel, cancelLabel, danger }) → Promise<boolean>. */
  function confirm(o = {}) {
    const h = dialog({
      title: o.title || "Are you sure?", size: "sm", body: o.body != null ? o.body : `<p>${asText(o.message || "")}</p>`,
      actions: [{ label: o.cancelLabel || "Cancel", value: false, tone: "secondary" }, { label: o.okLabel || "OK", value: true, tone: o.danger ? "danger" : "primary" }]
    });
    return h.closed.then(v => v === true);
  }

  // ------------------------------------------------------------ toasts
  const TOAST_ICON = { info: "info", ok: "check-circle", warn: "alert", bad: "x-circle" };
  /**
   * toast(msg, tone = "info" | "ok" | "warn" | "bad", { action: { label, onClick }, timeout })
   * → { el, close() }. Toasts sit in a polite live region; they stay while hovered or focused.
   * timeout defaults to 5 s (10 s with an action); 0 keeps the toast until it is closed.
   */
  function toast(msg, tone = "info", o = {}) {
    let box = document.getElementById("toasts");
    if (!box) { box = document.createElement("div"); box.id = "toasts"; box.className = "toasts"; box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
    const t = TOAST_ICON[tone] ? tone : "info";
    const el = document.createElement("div");
    el.className = "toast toast-" + t;
    el.innerHTML = `${icon(TOAST_ICON[t])}<div class="toast-msg">${asText(msg)}</div>${o.action ? `<button type="button" class="toast-action">${esc(o.action.label)}</button>` : ""}<button type="button" class="toast-close" aria-label="Dismiss">${icon("x", { cls: "icon-sm" })}</button>`;
    while (box.children.length >= 3) box.firstElementChild.remove();
    box.appendChild(el);
    let timer = null, closedFlag = false;
    const ms = o.timeout != null ? o.timeout : o.action ? 10000 : 5000;
    const close = () => {
      if (closedFlag) return; closedFlag = true; clearTimeout(timer);
      const hadFocus = el.contains(document.activeElement);
      el.classList.add("is-leaving");
      setTimeout(() => el.remove(), U.reducedMotion() ? 0 : 200);
      if (hadFocus) { const m = document.getElementById("main"); if (m) m.focus({ preventScroll: true }); }
    };
    const arm = () => { clearTimeout(timer); if (ms > 0) timer = setTimeout(close, ms); };
    el.addEventListener("mouseenter", () => clearTimeout(timer));
    el.addEventListener("mouseleave", arm);
    el.addEventListener("focusin", () => clearTimeout(timer));
    el.addEventListener("focusout", e => { if (!el.contains(e.relatedTarget)) arm(); });
    el.querySelector(".toast-close").addEventListener("click", close);
    if (o.action) el.querySelector(".toast-action").addEventListener("click", () => { close(); o.action.onClick && o.action.onClick(); });
    arm();
    return { el, close };
  }

  // ------------------------------------------------------------ focus timer
  /**
   * focusTimer({ minutes: 25 | 50, breakMinutes = 5, autoBreak = true, label, onTick(info),
   *   onDone(info), onBreakDone() }) → { el, start(), pause(), stop(), destroy(), state() }.
   * Append handle.el where it belongs. Focused minutes are reported to the caller:
   * onDone({ minutes, total, completed }) fires when a focus block ends (completed) or is
   * stopped early (completed: false); onTick({ phase, running, remaining, minutes, total })
   * fires once a second. Time is measured with Date.now(), so background tabs stay accurate.
   */
  function focusTimer(o = {}) {
    const fromSettings = DSA.store && DSA.store.data && DSA.store.data.settings && DSA.store.data.settings.timerMinutes;
    let length = [25, 50].includes(o.minutes) ? o.minutes : [25, 50].includes(fromSettings) ? fromSettings : 25;
    const breakLen = o.breakMinutes != null ? o.breakMinutes : 5;
    const el = document.createElement("section");
    el.className = "timer";
    el.setAttribute("aria-label", o.label || "Focus timer");
    const name = uid("tm");
    let phase = "focus", running = false, endAt = 0, remaining = length * 60000, blockMs = 0, totalMs = 0, last = 0, iv = null, lastSec = -1, started = false;
    el.innerHTML = `<div class="timer-face">${String(ringSVG(150, 0))}<div class="timer-readout"><span class="timer-time" role="timer">${U.formatClock(length * 60)}</span><span class="timer-phase">Focus</span></div></div>
<fieldset class="seg-field"><legend class="sr-only">Focus length</legend><div class="seg seg-sm">${[25, 50].map(m => `<label class="seg-opt"><input type="radio" name="${name}" value="${m}"${m === length ? " checked" : ""}><span>${m} min</span></label>`).join("")}</div></fieldset>
<div class="timer-controls"><button type="button" class="btn btn-primary" data-t="toggle">${icon("play")}<span>Start</span></button><button type="button" class="btn btn-secondary" data-t="stop" hidden>${icon("check")}<span>Stop and log</span></button><button type="button" class="btn btn-ghost" data-t="skip" hidden>Skip break</button></div>
<p class="timer-note" aria-live="polite"></p>`;
    const $t = s => el.querySelector(s);
    const note = $t(".timer-note");
    const minutesOf = ms => Math.floor(ms / 60000);
    function ringSVG(size, pctv) {
      return raw(`<svg viewBox="0 0 36 36" width="${size}" height="${size}" aria-hidden="true"><circle class="ring-track" cx="18" cy="18" r="15" stroke-width="2.6" fill="none"/><circle class="ring-fill" cx="18" cy="18" r="15" stroke-width="2.6" fill="none" pathLength="100" stroke-dasharray="${pctv} 100"/></svg>`);
    }
    function info() { return { phase, running, remaining: Math.ceil(remaining / 1000), minutes: minutesOf(blockMs), total: minutesOf(totalMs) }; }
    function paint() {
      const full = (phase === "focus" ? length : breakLen) * 60000;
      $t(".timer-time").textContent = U.formatClock(Math.ceil(remaining / 1000));
      $t(".timer-phase").textContent = phase === "focus" ? (running ? "Focus" : started ? "Paused" : "Focus") : "Break";
      const fill = $t(".ring-fill");
      const p = Math.round(100 * (1 - remaining / full));
      fill.setAttribute("stroke-dasharray", `${U.clamp(p, 0, 100)} 100`);
      el.classList.toggle("is-break", phase === "break");
      const tg = $t('[data-t="toggle"]');
      tg.innerHTML = `${icon(running ? "pause" : "play")}<span>${running ? "Pause" : started ? "Resume" : phase === "break" ? "Start break" : "Start"}</span>`;
      $t('[data-t="stop"]').hidden = !(phase === "focus" && started);
      $t('[data-t="skip"]').hidden = phase !== "break";
      for (const r of el.querySelectorAll(`input[name="${name}"]`)) r.disabled = started || phase === "break";
    }
    function tick() {
      if (!el.isConnected && iv) { clearInterval(iv); iv = null; return; }
      const now = Date.now();
      if (running) {
        const upto = Math.min(now, endAt);              // time after the end (a sleeping tab) is not focus
        if (phase === "focus") { blockMs += upto - last; totalMs += upto - last; }
        last = upto;
        remaining = Math.max(0, endAt - now);
        if (remaining === 0) return phaseEnd();
      }
      const s = Math.ceil(remaining / 1000);
      if (s !== lastSec) { lastSec = s; paint(); if (o.onTick) o.onTick(info()); }
    }
    function start() {
      if (running) return;
      running = true; started = phase === "focus" ? true : started; last = Date.now(); endAt = last + remaining;
      if (!iv) iv = setInterval(tick, 250);
      note.textContent = phase === "focus" ? `Focus for ${length} minutes. The timer keeps running if you switch tabs.` : `Break for ${breakLen} minutes.`;
      paint();
    }
    function pause() { if (!running) return; tick(); running = false; note.textContent = "Paused."; paint(); }
    function report(completed) {
      const minutes = minutesOf(blockMs);
      blockMs = 0;
      if (o.onDone && (completed || minutes > 0)) o.onDone({ minutes: completed ? Math.max(minutes, length) : minutes, total: minutesOf(totalMs), completed });
      return minutes;
    }
    function stop() {
      if (phase !== "focus" || !started) return 0;
      tick(); running = false;
      const m = report(false);
      started = false; remaining = length * 60000; lastSec = -1;
      note.textContent = m ? `Logged ${U.plural(m, "minute")} of focus.` : "Stopped.";
      announce(note.textContent);
      paint();
      return m;
    }
    function phaseEnd() {
      running = false;
      if (phase === "focus") {
        report(true);
        started = false; phase = "break"; remaining = breakLen * 60000;
        const msg = `Focus block done: ${length} minutes. Take a ${breakLen}-minute break.`;
        note.textContent = msg; announce(msg); toast(msg, "ok");
        lastSec = -1;
        if (o.autoBreak !== false && breakLen > 0) start(); else paint();
      } else {
        phase = "focus"; remaining = length * 60000; lastSec = -1;
        const msg = "Break over. Start the next focus block when you are ready.";
        note.textContent = msg; announce(msg); toast(msg, "info");
        if (o.onBreakDone) o.onBreakDone();
        paint();
      }
    }
    el.addEventListener("click", e => {
      const b = e.target.closest("[data-t]");
      if (!b) return;
      const k = b.dataset.t;
      if (k === "toggle") running ? pause() : start();
      else if (k === "stop") stop();
      else if (k === "skip") { running = false; phase = "break"; remaining = 0; phaseEnd(); }
    });
    el.addEventListener("change", e => {
      if (e.target.name !== name || started) return;
      length = +e.target.value; remaining = length * 60000; lastSec = -1; paint();
    });
    paint();
    return {
      el, start, pause, stop,
      destroy() { if (iv) clearInterval(iv); iv = null; running = false; },
      state: info
    };
  }

  DSA.ui = {
    icon, icons: Object.keys(ICONS), hydrateIcons,
    tokenize, highlight, highlightLines, normLang, codeBlock, terminal, parseLines,
    badge, chip, progressBar, ring, callout, card, stat, empty, pageHead, kbd, heat, heatLegend, spinner,
    field, fieldError, segmented, toggle, check, table, tabs, selectTab, accordion,
    enhance, markScrollable, svgDefs, announce, dialog, confirm, toast, focusTimer,
    asText, asHTML
  };
})();
