/* ======================================================================
   Five Days to Project Readiness — application engine
   Content lives in COURSE (content/*.js). Build-time data lives in COURSE.gen.
   ====================================================================== */
const G = COURSE.gen || { traces: {}, sqlExpected: {}, files: {}, built: '' };
const STORE_KEY = 'fivedays-lilly-v1';
const PYODIDE_BASE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
const DAY_DATES = { 1: '2026-12-18', 2: '2026-12-19', 3: '2026-12-20', 4: '2026-12-21', 5: '2026-12-22' };
const DAY_NAMES = { 1: 'Friday 18 December', 2: 'Saturday 19 December', 3: 'Sunday 20 December', 4: 'Monday 21 December', 5: 'Tuesday 22 December' };
const DEFAULT_HOURS = { 1: 4, 2: 7, 3: 7, 4: 4, 5: 4 };
const BASE_ALLOC = { py: 45, sql: 40, aws: 15 };
const SUBJ = { py: 'Python', sql: 'SQL', aws: 'AWS & Cloud', career: 'Interview skills', mixed: 'Mixed' };

/* ---------------- state ---------------- */
function defaults() {
  return {
    v: 1, hours: Object.assign({}, DEFAULT_HOURS), theme: 'light', font: 18, wrap: true,
    done: {}, marks: {}, notes: {}, mistakes: {}, quiz: {}, diag: null, rate: {}, hints: {},
    solved: {}, code: {}, flash: {}, mock: {}, last: '', dayOverride: 0, scen: {}, created: Date.now()
  };
}
let storageOK = true;
function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) { const s = JSON.parse(raw); if (s && typeof s === 'object') return Object.assign(defaults(), s); }
  } catch (e) { storageOK = false; }
  return defaults();
}
let S = loadState();
try { localStorage.setItem(STORE_KEY + '-probe', '1'); localStorage.removeItem(STORE_KEY + '-probe'); } catch (e) { storageOK = false; }
let saveTimer = null;
function save(now) {
  clearTimeout(saveTimer);
  const run = () => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
    catch (e) { if (storageOK) { storageOK = false; renderBanner(); } }
  };
  if (now) run(); else saveTimer = setTimeout(run, 250);
}
window.addEventListener('pagehide', () => save(true));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(true); });


/* Inline SVG icons: icon-only buttons must not depend on symbol fonts */
const SVG = (p) => '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
const ICON = {
  home: SVG('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'),
  today: SVG('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  practice: SVG('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>'),
  review: SVG('<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>'),
  menu: SVG('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  star: f => '<svg width="16" height="16" viewBox="0 0 24 24" fill="' + (f ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>'
};

/* ---------------- utils ---------------- */
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
const esc = escHtml;
const pad = n => String(n).padStart(2, '0');
function isoOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function todayISO() { return isoOf(new Date()); }
function addDays(iso, n) { const [y, m, d] = iso.split('-').map(Number); const t = new Date(y, m - 1, d + n); return isoOf(t); }
function fmtMin(m) { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h ? (h + 'h' + (r ? ' ' + r + 'm' : '')) : r + 'm'; }
function pct(a, b) { return b ? Math.round(100 * a / b) : 0; }
function toast(msg) {
  let t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 1800);
}
function download(name, text, type) {
  const blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } ta.remove(); return ok;
  }
}
function currentDay() {
  if (S.dayOverride) return S.dayOverride;
  const t = todayISO();
  if (t < DAY_DATES[1]) return 0;
  for (let d = 1; d <= 5; d++) if (t === DAY_DATES[d]) return d;
  return 6;
}
function shuffleSeed(arr, seed) {
  const a = arr.slice(); let s = seed || 1;
  for (let i = a.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor(s / 233280 * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ---------------- syntax highlighting (offline, dependency-free) ---------------- */
const KW = {
  python: 'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield None True False',
  java: 'abstract boolean break byte case catch char class continue default do double else enum extends final finally float for if implements import instanceof int interface long new null package private protected public return short static super switch this throw throws try void while var true false record',
  sql: 'select from where and or not in is null as join inner left right full outer cross on using group by having order asc desc limit offset distinct union all insert into values update set delete create table primary key foreign references unique check default index view with recursive case when then else end exists between like over partition rows range preceding following unbounded current row begin commit rollback transaction if integer text real numeric varchar date int conflict do nothing replace ignore explain query plan pragma drop alter add column autoincrement intersect except returning filter savepoint release cast true false',
  bash: 'cd ls python python3 py pip sqlite3 source export echo mkdir cat set'
};
const BI = {
  python: 'print len range int str float list dict set tuple sorted sum min max enumerate zip map filter open isinstance type id abs any all reversed input bool super self repr round iter next object Exception ValueError KeyError TypeError IndexError ZeroDivisionError RuntimeError AttributeError NameError StopIteration FileNotFoundError cls',
  java: 'String Integer List ArrayList Map HashMap Set HashSet System Math Arrays Collections Object Exception Optional Scanner StringBuilder Connection PreparedStatement ResultSet SQLException LinkedHashMap TreeMap Deque ArrayDeque Character Long Double Boolean Iterator',
  sql: 'count sum avg min max coalesce ifnull nullif row_number rank dense_rank lead lag first_value last_value ntile strftime date julianday substr instr length upper lower trim round abs group_concat printf total sqlite_version datetime cume_dist percent_rank'
};
const kwSet = {}, biSet = {};
for (const k in KW) kwSet[k] = new Set(KW[k].split(' '));
for (const k in BI) biSet[k] = new Set(BI[k].split(' '));
const RULES = {
  python: [['com', /#[^\n]*/y], ['str', /[rRbBfFuU]{0,2}(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/y], ['num', /\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?j?/y], ['dec', /@[A-Za-z_][\w.]*/y], ['id', /[A-Za-z_]\w*/y]],
  java: [['com', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y], ['str', /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/y], ['num', /\d[\d_]*(?:\.\d+)?[LlFfDd]?/y], ['dec', /@[A-Za-z_]\w*/y], ['id', /[A-Za-z_$][\w$]*/y]],
  sql: [['com', /--[^\n]*|\/\*[\s\S]*?\*\//y], ['str', /'(?:''|[^'])*'/y], ['num', /\d+(?:\.\d+)?/y], ['id', /[A-Za-z_][\w]*/y]],
  bash: [['com', /#[^\n]*/y], ['str', /"(?:\\.|[^"\\])*"|'[^']*'/y], ['id', /[A-Za-z_][\w.-]*/y]],
  json: [['str', /"(?:\\.|[^"\\])*"/y], ['num', /-?\d+(?:\.\d+)?/y], ['id', /[a-z]+/y]]
};
function highlight(src, lang) {
  const rules = RULES[lang];
  if (!rules) return esc(src);
  let out = '', i = 0; const n = src.length; const ci = lang === 'sql';
  while (i < n) {
    let matched = false;
    for (const [cls, re] of rules) {
      re.lastIndex = i; const m = re.exec(src);
      if (m && m[0].length) {
        const t = m[0]; let c = cls;
        if (cls === 'id') {
          const key = ci ? t.toLowerCase() : t;
          if (kwSet[lang] && kwSet[lang].has(key)) c = 'kw';
          else if (biSet[lang] && biSet[lang].has(key)) c = 'bi';
          else if (/^\s*\(/.test(src.slice(i + t.length, i + t.length + 3))) c = 'fn';
          else if (lang === 'java' && /^[A-Z]/.test(t)) c = 'ty';
          else c = '';
        } else if (cls === 'dec') c = 'fn';
        out += c ? '<span class="tk-' + c + '">' + esc(t) + '</span>' : esc(t);
        i += t.length; matched = true; break;
      }
    }
    if (!matched) { out += esc(src[i]); i++; }
  }
  return out;
}
const LANG_LABEL = { python: 'Python', java: 'Java', sql: 'SQL', bash: 'Terminal', text: 'Text', json: 'JSON' };
const CODES = [];
function codeBlockHTML(src, lang, title) {
  CODES.push(src); const id = CODES.length - 1;
  return '<div class="code"><div class="code-bar"><span class="lang">' + (LANG_LABEL[lang] || lang) + '</span><span class="ttl">' + (title ? esc(title) : '') +
    '</span><button class="btn ghost sm" data-act="copy" data-code="' + id + '" aria-label="Copy code">Copy</button></div><pre><code>' + highlight(src, lang) + '</code></pre></div>';
}

/* ---------------- indexes ---------------- */
const LESSONS = COURSE.lessons;
const L = {}; LESSONS.forEach((l, i) => { l._i = i; L[l.id] = l; });
const P = {};
COURSE.pyProblems.forEach(p => { p.kind = 'py'; P[p.id] = p; });
COURSE.sqlProblems.forEach(p => { p.kind = 'sql'; P[p.id] = p; });
COURSE.awsScenarios.forEach(p => { p.kind = 'aws'; P[p.id] = p; });
const QIDX = {};
for (const qid in COURSE.quizzes) COURSE.quizzes[qid].questions.forEach(q => { QIDX[q.id] = { q, quiz: qid }; });
for (const set in COURSE.mock) COURSE.mock[set].sections.forEach(sec => sec.items.forEach(it => { if (it.type === 'mcq') QIDX[it.id] = { q: it, quiz: 'mock' + set }; }));
const TAGS = {};
LESSONS.forEach(l => (l.tags || []).forEach(t => { (TAGS[t] = TAGS[t] || []).push(l.id); }));
function tagLabel(t) { return COURSE.tagLabels[t] || t.replace(/-/g, ' '); }
function lessonsForTag(t) { return TAGS[t] || []; }

/* ---------------- mistakes & revision queue ---------------- */
function addMistake(key, info) {
  const m = S.mistakes[key] || { key, count: 0, first: Date.now() };
  Object.assign(m, info); m.count++; m.last = Date.now(); m.due = addDays(todayISO(), 1); m.resolved = false;
  S.mistakes[key] = m; save(); updateNavCounts();
}
function resolveMistake(key) {
  const m = S.mistakes[key]; if (m && !m.resolved) { m.resolved = true; m.resolvedAt = Date.now(); save(); updateNavCounts(); }
}
function openMistakes() { return Object.values(S.mistakes).filter(m => !m.resolved).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : b.count - a.count)); }
function dueMistakes() { const t = todayISO(); return openMistakes().filter(m => m.due <= t); }

/* ---------------- SQL engine (sql.js embedded, runs offline) ---------------- */
let SQLP = null;
function sqlEngine() {
  if (!SQLP) SQLP = (async () => {
    if (typeof initSqlJs !== 'function') throw new Error('The embedded SQL engine did not load.');
    const b64 = (document.getElementById('sqljs-wasm') || {}).textContent || '';
    const bin = atob(b64.trim()); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return initSqlJs({ wasmBinary: bytes });
  })();
  return SQLP;
}
function dbSetup(name) { return COURSE.dbs[name] || (G.dbs || {})[name] || ''; }
async function execSQL(setup, query, verify) {
  const SQL = await sqlEngine(); const db = new SQL.Database();
  try {
    if (setup) db.exec(setup);
    let res = db.exec(query);
    if (verify) res = db.exec(verify);
    return { ok: true, res, last: res.length ? res[res.length - 1] : null };
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
  finally { db.close(); }
}
function fmtCell(v) {
  if (v === null || v === undefined) return '<span class="null">NULL</span>';
  if (typeof v === 'number') return esc(Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6));
  return esc(v);
}
function resultTable(r, opts) {
  opts = opts || {};
  if (!r) return '<div class="out">Statement ran. It returned no rows to display.</div>';
  const pi = opts.part ? r.columns.indexOf(opts.part) : -1; const parts = {}; const cls = ['part-a', 'part-b', 'part-c', 'part-d'];
  const rows = r.values.slice(0, 300).map((row, ri) => {
    let c = '';
    if (pi >= 0) { const k = String(row[pi]); if (!(k in parts)) parts[k] = cls[Object.keys(parts).length % 4]; c = parts[k]; }
    if (opts.rowClass) c += ' ' + (opts.rowClass(row, ri) || '');
    return '<tr class="' + c + '">' + row.map(v => '<td class="' + (typeof v === 'number' ? 'num' : '') + '">' + fmtCell(v) + '</td>').join('') + '</tr>';
  }).join('');
  return '<div class="tblwrap"><table class="tbl"><thead><tr>' + r.columns.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' + rows +
    '</tbody></table></div><div class="tiny muted">' + r.values.length + ' row' + (r.values.length === 1 ? '' : 's') + (r.values.length > 300 ? ' (first 300 shown)' : '') + '</div>';
}
function normCell(v) { if (v === null || v === undefined) return '\u2205'; if (typeof v === 'number') return String(Math.round(v * 1e6) / 1e6); const n = Number(v); return (v !== '' && !isNaN(n)) ? String(Math.round(n * 1e6) / 1e6) : String(v); }
function compareResults(got, exp, ordered) {
  if (!exp) return { ok: false, msg: 'Reference result missing.' };
  if (!got) return { ok: false, msg: 'Your SQL did not return a result set. Finish with a SELECT query.' };
  if (got.columns.length !== exp.columns.length) return { ok: false, msg: 'Expected ' + exp.columns.length + ' column(s) (' + exp.columns.join(', ') + '), your query returned ' + got.columns.length + '.' };
  const A = got.values.map(r => r.map(normCell).join(' | ')), B = exp.values.map(r => r.map(normCell).join(' | '));
  const sa = A.slice().sort(), sb = B.slice().sort();
  const sameSet = sa.length === sb.length && sa.every((x, i) => x === sb[i]);
  if (sameSet && (!ordered || A.every((x, i) => x === B[i]))) return { ok: true, msg: 'Correct: your result matches the reference result row for row.' };
  if (sameSet && ordered) return { ok: false, msg: 'Right rows, wrong order. Check your ORDER BY clause.' };
  const count = arr => arr.reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {});
  const ca = count(A), cb = count(B); const missing = [], extra = [];
  for (const k in cb) for (let i = 0; i < cb[k] - (ca[k] || 0); i++) missing.push(k);
  for (const k in ca) for (let i = 0; i < ca[k] - (cb[k] || 0); i++) extra.push(k);
  return { ok: false, msg: 'Rows differ. You returned ' + A.length + ' row(s); expected ' + B.length + '.' +
    (missing.length ? '<br>Missing: <code>' + missing.slice(0, 5).map(esc).join('</code>, <code>') + '</code>' : '') +
    (extra.length ? '<br>Unexpected: <code>' + extra.slice(0, 5).map(esc).join('</code>, <code>') + '</code>' : '') };
}

/* ---------------- Python runtime (Pyodide in a Web Worker, loaded on demand) ---------------- */
const PY_HARNESS = R`
import json, copy, io, traceback, contextlib
_p = json.loads(__payload)
def _norm(x):
    if isinstance(x, (list, tuple)):
        return [_norm(i) for i in x]
    if isinstance(x, dict):
        return {str(k): _norm(v) for k, v in x.items()}
    return x
_res = {"error": None, "tests": []}
_ns = {"__name__": "__main__" if not _p.get("tests") else "__solution__"}
try:
    exec(compile(_p["code"], "<your code>", "exec"), _ns)
except Exception:
    _res["error"] = traceback.format_exc()
if _res["error"] is None and _p.get("tests"):
    _f = _ns.get(_p["fn"])
    if not callable(_f):
        _res["error"] = "Your code must define a function named " + _p["fn"] + "()."
    else:
        for _t in _p["tests"]:
            _args = copy.deepcopy(_t["args"])
            try:
                _buf = io.StringIO()
                with contextlib.redirect_stdout(_buf):
                    _got = _f(*_args)
                _res["tests"].append({"ok": _norm(_got) == _norm(_t["expected"]), "got": repr(_got), "exp": repr(_t["expected"]), "args": repr(_t["args"])[1:-1]})
            except Exception as _e:
                _res["tests"].append({"ok": False, "got": type(_e).__name__ + ": " + str(_e), "exp": repr(_t["expected"]), "args": repr(_t["args"])[1:-1]})
json.dumps(_res)
`;
// Pyodide 314 only supports module workers. A blob: module worker works on http(s) pages; pages opened from
// file:// have an opaque origin, where a data: URL module worker is the variant that loads.
const WORKER_SRC = `
const BASE = ${JSON.stringify(PYODIDE_BASE)}; const HARNESS = ${JSON.stringify(PY_HARNESS)};
let py = null;
self.onmessage = async (e) => {
  const m = e.data; let out = '';
  try {
    if (!py) { const mod = await import(BASE + 'pyodide.mjs'); py = await mod.loadPyodide({ indexURL: BASE }); }
    if (m.type === 'init') { postMessage({ id: m.id, ok: true, version: py.version }); return; }
    if (m.files) for (const k in m.files) { py.FS.writeFile(k, m.files[k]); if (/\\.py$/.test(k)) { try { await py.loadPackagesFromImports(m.files[k]); } catch (e3) { /* ignore */ } } }
    if (m.code) { try { await py.loadPackagesFromImports(m.code); } catch (e2) { /* unknown imports surface as ImportError */ } }
    py.setStdout({ batched: s => { out += s + '\\n'; } }); py.setStderr({ batched: s => { out += s + '\\n'; } });
    py.globals.set('__payload', JSON.stringify({ code: m.code, tests: m.tests || null, fn: m.fn || null }));
    const r = await py.runPythonAsync(HARNESS);
    postMessage({ id: m.id, ok: true, out, result: JSON.parse(r) });
  } catch (err) { postMessage({ id: m.id, ok: false, out, error: String(err && err.message || err) }); }
};`;
const WORKER_MAKERS = [
  () => new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' })), { type: 'module' }),
  () => new Worker('data:text/javascript;charset=utf-8,' + encodeURIComponent(WORKER_SRC), { type: 'module' })
];
const PYRT = { worker: null, ready: false, loading: null, seq: 0, pending: {}, version: '', failed: '' };
function pyStatusAll(msg, cls) { $$('[data-py-status]').forEach(el => { el.textContent = msg; el.className = 'status ' + (cls || ''); }); }
function pyStatusText() {
  if (PYRT.ready) return ['Python ' + PYRT.version + ' (Pyodide) ready in your browser', 'ok'];
  if (PYRT.loading) return ['Loading Python runtime (first time about 10 MB)…', ''];
  if (PYRT.failed) return ['Python runtime unavailable: ' + PYRT.failed + '. Use “Copy local test script”.', 'bad'];
  return ['Python runtime not loaded yet. It loads from the internet on first Run.', ''];
}
function pyKill(reason) {
  if (PYRT.worker) PYRT.worker.terminate();
  for (const id in PYRT.pending) PYRT.pending[id].reject(new Error(reason));
  PYRT.worker = null; PYRT.ready = false; PYRT.loading = null; PYRT.pending = {};
}
function pyCall(msg, timeout) {
  return new Promise((resolve, reject) => {
    const id = ++PYRT.seq; msg.id = id;
    const t = setTimeout(() => { pyKill('timeout'); reject(new Error('timeout')); }, timeout);
    PYRT.pending[id] = { resolve: v => { clearTimeout(t); resolve(v); }, reject: e => { clearTimeout(t); reject(e); } };
    PYRT.worker.postMessage(msg);
  });
}
function startWorker(make) {
  return new Promise((resolve, reject) => {
    let w;
    try { w = make(); } catch (e) { reject(new Error('worker blocked')); return; }
    const t = setTimeout(() => { w.terminate(); reject(new Error('timeout')); }, 120000);
    w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); clearTimeout(t); w.terminate(); reject(new Error('worker blocked')); };
    w.onmessage = e => { clearTimeout(t); if (e.data && e.data.ok) resolve({ w, version: e.data.version }); else { w.terminate(); reject(new Error((e.data && e.data.error) || 'load failed')); } };
    w.postMessage({ id: 0, type: 'init' });
  });
}
function pyEnsure() {
  if (PYRT.ready) return Promise.resolve();
  if (PYRT.loading) return PYRT.loading;
  if (typeof Worker === 'undefined') { PYRT.failed = 'this browser has no Web Worker support'; return Promise.reject(new Error(PYRT.failed)); }
  PYRT.failed = '';
  PYRT.loading = (async () => {
    const s0 = ['Loading Python runtime (first time about 10 MB)…', '']; pyStatusAll(s0[0], s0[1]);
    let last = null;
    for (const make of WORKER_MAKERS) {
      try {
        const { w, version } = await startWorker(make);
        PYRT.worker = w; PYRT.version = version; PYRT.ready = true; PYRT.loading = null;
        w.onmessage = e => { const p = PYRT.pending[e.data.id]; if (p) { delete PYRT.pending[e.data.id]; p.resolve(e.data); } };
        w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); pyKill('the Python worker stopped'); };
        return;
      } catch (e) { last = e; if (e.message !== 'worker blocked') break; }
    }
    throw last || new Error('load failed');
  })().catch(e => {
    PYRT.loading = null; PYRT.ready = false;
    PYRT.failed = e.message === 'timeout' ? 'loading timed out' : e.message === 'worker blocked' ? 'this browser blocked the Python worker' : 'it needs an internet connection the first time (' + e.message.slice(0, 60) + ')';
    throw e;
  }).finally(() => { const s = pyStatusText(); pyStatusAll(s[0], s[1]); });
  return PYRT.loading;
}
async function pyRun(code, opts) {
  opts = opts || {};
  await pyEnsure();
  const r = await pyCall({ type: 'run', code, tests: opts.tests, fn: opts.fn, files: opts.files }, opts.timeout || 15000)
    .catch(e => ({ ok: false, error: e.message === 'timeout' ? 'Stopped after ' + Math.round((opts.timeout || 15000) / 1000) + ' s. Check for an infinite loop. The runtime will reload on the next run.' : e.message, out: '' }));
  return r;
}

/* ======================================================================
   Components
   ====================================================================== */
const EDITORS = {};
let INTERVALS = [];
function every(ms, fn) { const h = setInterval(fn, ms); INTERVALS.push(h); return h; }
function clearIntervals() { INTERVALS.forEach(clearInterval); INTERVALS = []; }

function hydrate(root) {
  $$('pre.src', root).forEach(pre => {
    const d = document.createElement('div'); d.innerHTML = codeBlockHTML(pre.textContent, pre.dataset.lang, pre.dataset.title); pre.replaceWith(d.firstChild);
  });
  $$('[data-trace]', root).forEach(mountTracer);
  $$('[data-sqlrun]', root).forEach(mountSqlRun);
  $$('[data-widget]', root).forEach(el => { const f = WIDGETS[el.dataset.widget]; if (f) f(el, el.dataset.arg); else el.innerHTML = '<div class="callout warn">Missing widget ' + esc(el.dataset.widget) + '</div>'; });
  $$('details[data-gate]', root).forEach(d => d.addEventListener('toggle', gateToggle));
}

/* ----- editors ----- */
function editorRows(v) { return Math.min(24, Math.max(7, String(v).split('\n').length + 2)); }
function edValue(id) { const ta = $('textarea[data-code-id="' + id + '"]'); return ta ? ta.value : (S.code[id] || ''); }
function pyEditorHTML(id, cfg) {
  EDITORS[id] = Object.assign({ kind: 'py' }, cfg);
  const val = S.code[id] != null ? S.code[id] : (cfg.starter || '');
  const st = pyStatusText();
  return '<div class="pyed"><textarea class="editor" data-code-id="' + id + '" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="Python editor" rows="' + editorRows(val) + '">' + esc(val) + '</textarea>' +
    '<div class="toolbar"><button class="btn sm" data-act="py-run" data-ed="' + id + '">Run</button>' +
    (cfg.tests && !cfg.noCheck ? '<button class="btn sm ok" data-act="py-check" data-ed="' + id + '">Check with ' + cfg.tests.length + ' tests</button>' : '') +
    '<button class="btn ghost sm" data-act="ed-reset" data-ed="' + id + '">Reset</button>' +
    (cfg.tests && !cfg.noCheck ? '<button class="btn ghost sm" data-act="py-local" data-ed="' + id + '">Copy local test script</button>' : '<button class="btn ghost sm" data-act="py-copy" data-ed="' + id + '">Copy code</button>') +
    '</div><div class="status ' + st[1] + '" data-py-status>' + esc(st[0]) + '</div><div data-out="' + id + '"></div></div>';
}
function sqlEditorHTML(id, cfg) {
  EDITORS[id] = Object.assign({ kind: 'sql' }, cfg);
  const val = S.code[id] != null ? S.code[id] : (cfg.starter || '');
  return '<div class="sqled"><textarea class="editor" data-code-id="' + id + '" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="SQL editor" rows="' + editorRows(val) + '">' + esc(val) + '</textarea>' +
    '<div class="toolbar"><button class="btn sm" data-act="sql-run" data-ed="' + id + '">Run SQL</button>' +
    (cfg.solution && !cfg.noCheck ? '<button class="btn sm ok" data-act="sql-check" data-ed="' + id + '">Check answer</button>' : '') +
    '<button class="btn ghost sm" data-act="ed-reset" data-ed="' + id + '">Reset</button>' +
    '<button class="btn ghost sm" data-act="sql-schema" data-ed="' + id + '">Show tables</button></div>' +
    '<div class="status tiny">Runs on the SQLite engine built into this page (works offline). Each run starts from fresh sample data.</div>' +
    '<div data-schema="' + id + '" class="hidden"></div><div data-out="' + id + '"></div></div>';
}
function setupFor(cfg) { return cfg.setup || dbSetup(cfg.db); }
function markSolved(key, how) {
  if (!key) return;
  S.solved[key] = { at: Date.now(), how }; resolveMistake('p:' + key); save(true); updateNavCounts();
}
function localTestScript(id) {
  const cfg = EDITORS[id];
  return '# Local test script generated by the crash course\n# Save as test_' + (cfg.solvedKey || 'exercise').replace(/\W/g, '_') + '.py and run:  python3 test_' + (cfg.solvedKey || 'exercise').replace(/\W/g, '_') + '.py\n\n' +
    edValue(id) + '\n\n# ---- tests (do not edit) ----\nimport copy, json\nTESTS = json.loads(r"""' + JSON.stringify(cfg.tests) + '""")\n' +
    'def _norm(x):\n    if isinstance(x, (list, tuple)):\n        return [_norm(i) for i in x]\n    if isinstance(x, dict):\n        return {str(k): _norm(v) for k, v in x.items()}\n    return x\n' +
    'passed = 0\nfor t in TESTS:\n    try:\n        got = ' + cfg.fn + '(*copy.deepcopy(t["args"]))\n        ok = _norm(got) == _norm(t["expected"])\n    except Exception as e:\n        got, ok = repr(e), False\n' +
    '    passed += ok\n    print("PASS" if ok else "FAIL", "args:", t["args"], "expected:", t["expected"], "got:", got)\nprint(passed, "/", len(TESTS), "tests passed")\n';
}
function runtimeFallbackHTML(id) {
  return '<div class="callout warn"><p><b>The in-browser Python runtime could not load</b> (' + esc(PYRT.failed || 'offline') + '). Nothing was run, so nothing is marked as passed.</p>' +
    '<p>Run it locally instead: tap <b>Copy local test script</b>, paste into a file, then run <code>python3 file.py</code> (Windows: <code>py file.py</code>). It prints PASS/FAIL for every test.</p>' +
    (EDITORS[id] && EDITORS[id].solvedKey ? '<p class="small">If all tests pass locally, record it honestly: <button class="btn ghost sm" data-act="selfmark" data-id="' + EDITORS[id].solvedKey + '" data-v="local">All tests passed on my machine</button></p>' : '') + '</div>';
}

/* ----- tracer: step through real execution recorded at build time ----- */
function mountTracer(el) {
  const T = G.traces[el.dataset.trace];
  if (!T) { el.innerHTML = '<div class="callout warn">Trace data for “' + esc(el.dataset.trace) + '” is missing.</div>'; return; }
  const lines = T.code.split('\n'); let i = 0; let play = null; const N = T.steps.length;
  el.innerHTML = '<div class="tracer"><div class="tr-head">' +
    '<button class="btn ghost sm" data-tr="first" aria-label="Go to first step">First</button><button class="btn ghost sm" data-tr="prev">Back</button>' +
    '<button class="btn sm" data-tr="next">Next</button><button class="btn ghost sm" data-tr="play">Auto-play</button>' +
    '<input type="range" min="0" max="' + (N - 1) + '" value="0" aria-label="Step slider"><span class="tiny muted" data-l></span></div>' +
    '<div class="tr-body"><div class="tr-code">' + lines.map((ln, k) => '<div class="tr-line" data-ln="' + (k + 1) + '"><span class="ln">' + (k + 1) + '</span><span>' + (highlight(ln, 'python') || ' ') + '</span></div>').join('') +
    '</div><div class="tr-state"></div></div><div class="tr-note"></div></div>';
  const range = $('input[type=range]', el), state = $('.tr-state', el), note = $('.tr-note', el), label = $('[data-l]', el);
  const tag = n => '<span class="objtag o' + (((n - 1) % 8) + 1) + '">obj' + n + '</span>';
  const withTags = s => esc(s).replace(/⟨obj(\d+)⟩/g, (m, n) => tag(+n));
  function draw() {
    const st = T.steps[i], pv = i > 0 ? T.steps[i - 1] : null;
    $$('.tr-line', el).forEach(d => { const ln = +d.dataset.ln; d.classList.toggle('cur', st.ev === 'line' && ln === st.l); d.classList.toggle('prev', !!pv && pv.ev === 'line' && ln === pv.l && !(st.ev === 'line' && ln === st.l)); });
    const prevVars = {}; if (pv) pv.st.forEach(f => f.v.forEach(v => { prevVars[f.fn + '|' + v[0]] = v[2]; }));
    let html = '';
    st.st.forEach(f => {
      html += '<div class="tr-frame"><div class="fh">' + (f.fn === '<module>' ? 'Global names' : 'Inside ' + esc(f.fn) + '()') + '</div>' +
        (f.v.length ? f.v.map(v => { const ch = pv && prevVars[f.fn + '|' + v[0]] !== v[2]; return '<div class="tr-var' + (ch ? ' changed' : '') + '"><span>' + esc(v[0]) + '</span><span>' + (v[1] === 'o' ? tag(+v[2]) : withTags(v[2])) + '</span></div>'; }).join('') : '<div class="tr-var"><span class="muted">(none yet)</span><span></span></div>') + '</div>';
    });
    const objs = Object.keys(st.ob || {});
    if (objs.length) html += '<h5>Objects in memory</h5><div class="tr-frame">' + objs.map(k => '<div class="tr-var"><span>' + tag(+k) + '</span><span>' + withTags(st.ob[k]) + '</span></div>').join('') + '</div>';
    html += '<h5>Printed output</h5><div class="out" style="margin:0">' + (st.out ? esc(st.out) : '<span class="muted">(nothing yet)</span>') + '</div>';
    state.innerHTML = html;
    const what = st.ev === 'line' ? 'Next line to run: ' + st.l : st.ev === 'return' ? 'Returning from ' + st.fn + '() with ' + st.rv : st.ev === 'exc' ? 'Exception raised' : 'Program finished';
    label.textContent = 'Step ' + (i + 1) + ' of ' + N + ' · ' + what;
    const custom = T.notes && st.ev === 'line' && T.notes[st.l];
    note.innerHTML = custom ? '<b>Line ' + st.l + ':</b> ' + T.notes[st.l] : (st.ev === 'end' ? (T.endNote || 'Done. Compare the final state with your prediction.') : st.ev === 'exc' ? '<b>' + esc(st.err || 'Error') + '</b>' : st.ev === 'return' ? 'The function finishes and hands back <code>' + esc(st.rv) + '</code>.' : 'Red marker = the line about to run. Green marker = the line that just ran. Yellow rows changed in the last step.');
    range.value = i;
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-tr]'); if (!b) return;
    const a = b.dataset.tr;
    if (a === 'first') i = 0; else if (a === 'prev') i = Math.max(0, i - 1); else if (a === 'next') i = Math.min(N - 1, i + 1);
    else if (a === 'play') {
      if (play) { clearInterval(play); play = null; b.textContent = 'Auto-play'; return; }
      b.textContent = 'Pause'; play = every(1100, () => { if (i >= N - 1 || !document.body.contains(el)) { clearInterval(play); play = null; b.textContent = 'Auto-play'; return; } i++; draw(); });
    }
    draw();
  });
  range.addEventListener('input', () => { i = +range.value; draw(); });
  draw();
}

/* ----- live SQL runner bound to a sample database ----- */
function mountSqlRun(el) {
  const q = COURSE._reg[+el.dataset.sqlrun]; const db = el.dataset.db; const id = 'run-' + el.dataset.sqlrun;
  EDITORS[id] = { kind: 'sql', db, starter: q, part: el.dataset.part || '' };
  el.innerHTML = (el.dataset.title ? '<div class="out-label">' + esc(el.dataset.title) + '</div>' : '') + sqlEditorHTML(id, EDITORS[id]);
  runSqlEditor(id, true);
}
async function runSqlEditor(id, quiet) {
  const cfg = EDITORS[id]; const out = $('[data-out="' + id + '"]'); if (!out) return;
  const code = edValue(id);
  if (!quiet) out.innerHTML = '<div class="status">Running…</div>';
  try {
    const r = await execSQL(setupFor(cfg), code);
    if (!r.ok) { out.innerHTML = '<div class="out err">SQL error: ' + esc(r.error) + '</div>'; return; }
    if (r.res.length > 1) out.innerHTML = r.res.slice(-6).map((x, k, arr) => '<div class="out-label">Result set ' + (r.res.length - arr.length + k + 1) + ' of ' + r.res.length + '</div>' + resultTable(x, { part: cfg.part })).join('');
    else out.innerHTML = resultTable(r.last, { part: cfg.part });
  } catch (e) {
    out.innerHTML = '<div class="callout bad">The embedded SQL engine could not start in this browser (' + esc(e.message) + '). Copy the query and the sample data into a local <code>sqlite3</code> session instead.</div>';
  }
}

/* ----- quizzes ----- */
const RUN = {};
const INSTANT = {};
function optLetter(k) { return 'ABCDEFG'[k]; }
function qBody(q) {
  return '<div class="qbody">' + q.q + (q.code ? code(q.lang || 'python', q.code) : '') + '</div>';
}
function examQuestionHTML(q, n, quiz, chosen) {
  return '<div class="q" id="q-' + q.id + '"><div class="qh"><span class="qn">' + n + '.</span><div class="grow" style="flex:1;min-width:0">' + qBody(q) +
    '<div class="opts">' + q.options.map((o, k) => '<button class="opt' + (chosen === k ? ' sel' : '') + '" data-act="opt-exam" data-quiz="' + quiz + '" data-qid="' + q.id + '" data-i="' + k + '"><span class="letter">' + optLetter(k) + '</span><span>' + o + '</span></button>').join('') + '</div></div></div></div>';
}
function reviewQuestionHTML(q, n, chosen) {
  const right = chosen === q.answer;
  return '<div class="q"><div class="qh"><span class="qn">' + n + '.</span><div style="flex:1;min-width:0">' + qBody(q) +
    '<div class="opts">' + q.options.map((o, k) => '<div class="opt ' + (k === q.answer ? 'right' : (k === chosen ? 'wrong' : '')) + '"><span class="letter">' + optLetter(k) + '</span><span>' + o + (k === q.answer ? ' <b class="small">✓ correct</b>' : k === chosen ? ' <b class="small">← your answer</b>' : '') + '</span></div>').join('') + '</div>' +
    '<div class="explain">' + (chosen == null ? '<b>Not answered.</b> ' : right ? '<b>Correct.</b> ' : '<b>Why your choice is wrong:</b> ' + ((q.why && q.why[chosen]) || 'It does not match how the language or engine actually behaves.') + '<br><b>Explanation:</b> ') + q.explain + '</div></div></div></div>';
}
function instantQuestionHTML(q, n, ctx) {
  const st = (INSTANT[ctx] || {})[q.id];
  return '<div class="q" id="iq-' + ctx + '-' + q.id + '"><div class="qh"><span class="qn">' + n + '.</span><div style="flex:1;min-width:0">' + qBody(q) +
    '<div class="opts">' + q.options.map((o, k) => '<button class="opt' + (st != null ? (k === q.answer ? ' right' : k === st ? ' wrong' : '') : '') + '" data-act="opt-instant" data-ctx="' + ctx + '" data-qid="' + q.id + '" data-i="' + k + '"><span class="letter">' + optLetter(k) + '</span><span>' + o + '</span></button>').join('') + '</div>' +
    '<div class="explain' + (st != null ? '' : ' hidden') + '" data-exp>' + (st != null ? instantExplain(q, st) : '') + '</div></div></div></div>';
}
function instantExplain(q, k) {
  return (k === q.answer ? '<b>Correct.</b> ' : '<b>Not quite.</b> ' + ((q.why && q.why[k]) || '') + '<br><b>Explanation:</b> ') + q.explain;
}
function startQuiz(qid) {
  const Z = COURSE.quizzes[qid];
  const ids = Z.questions.map(q => q.id);
  RUN[qid] = { start: Date.now(), answers: {}, submitted: false, order: Z.shuffle === false ? ids : shuffleSeed(ids, Date.now() % 9973 + 1) };
}
function submitQuiz(qid) {
  const Z = COURSE.quizzes[qid], r = RUN[qid]; if (!r || r.submitted) return;
  r.submitted = true; r.end = Date.now();
  let score = 0; const wrong = [], bySubj = {}, byTag = {};
  Z.questions.forEach(q => {
    const ok = r.answers[q.id] === q.answer; if (ok) score++; else wrong.push(q.id);
    const s = q.subj || Z.subj || 'mixed'; bySubj[s] = bySubj[s] || [0, 0]; bySubj[s][1]++; if (ok) bySubj[s][0]++;
    if (q.tag) { byTag[q.tag] = byTag[q.tag] || [0, 0]; byTag[q.tag][1]++; if (ok) byTag[q.tag][0]++; }
    if (ok) resolveMistake('q:' + q.id);
    else addMistake('q:' + q.id, { kind: 'mcq', ref: q.id, title: stripTags(q.q).slice(0, 90), subj: q.subj || Z.subj, tag: q.tag });
  });
  const passMark = Z.pass || 0.8;
  const prev = S.quiz[qid];
  S.quiz[qid] = { at: Date.now(), score, total: Z.questions.length, wrong, answers: r.answers, bySubj, byTag, secs: Math.round((r.end - r.start) / 1000),
    passed: (prev && prev.passed) || score / Z.questions.length >= passMark, attempts: ((prev && prev.attempts) || 0) + 1 };
  if (Z.diagnostic) computeDiag(qid);
  save(true); route();
}
function stripTags(h) { const d = document.createElement('div'); d.innerHTML = h; return (d.textContent || '').replace(/\s+/g, ' ').trim(); }
function computeDiag(qid) {
  const rec = S.quiz[qid]; const b = rec.bySubj; const p = s => (b[s] ? b[s][0] / b[s][1] : 1);
  const py = p('py'), sql = p('sql'), aws = p('aws');
  let alloc = Object.assign({}, BASE_ALLOC), reason = 'Your Python and SQL scores were close, so the recommended split stays at 45 / 40 / 15.';
  if (py + 0.15 < sql) { alloc = { py: 50, sql: 35, aws: 15 }; reason = 'Python scored clearly below SQL, so flexible blocks shift time toward Python (50 / 35 / 15).'; }
  else if (sql + 0.15 < py) { alloc = { py: 40, sql: 45, aws: 15 }; reason = 'SQL scored clearly below Python, so flexible blocks shift time toward SQL (40 / 45 / 15).'; }
  if (aws < 0.34 && py >= 0.67 && sql >= 0.67) { alloc = { py: 42, sql: 38, aws: 20 }; reason = 'Python and SQL were solid but AWS was weak, so AWS gets a little more time (42 / 38 / 20).'; }
  const weakTags = Object.entries(rec.byTag).filter(([t, v]) => v[0] < v[1]).map(([t]) => t);
  const first = [];
  weakTags.forEach(t => lessonsForTag(t).forEach(id => { if (!first.includes(id)) first.push(id); }));
  first.sort((a, b) => L[a]._i - L[b]._i);
  const isRetest = qid !== 'diag';
  const D = { at: Date.now(), py: Math.round(py * 100), sql: Math.round(sql * 100), aws: Math.round(aws * 100), alloc, reason, weakTags, first };
  if (isRetest) S.diagRetest = D; else S.diag = D;
}

/* ======================================================================
   Widgets (interactive simulations)
   ====================================================================== */
const WIDGETS = {};

/* Special Exercise 1: array mutation between trials */
WIDGETS['array-ex'] = function (el) {
  let arr = [5, 5, 5, 5], k = 10, mode = 'buggy', step = 0, locked = false;
  const pred = { buggy: '', correct: '' };
  const pairsOf = a => a.slice(0, -1).map((x, j) => Math.max(x, a[j + 1]));
  function steps() {
    const out = [];
    const base = pairsOf(arr);
    out.push({ i: -1, a: arr.slice(), pairs: base, total: base.reduce((s, x) => s + x, 0), best: null, note: 'Start: original array. Base sum of pair maxima = ' + base.join(' + ') + ' = ' + base.reduce((s, x) => s + x, 0) + '.' });
    let best = -Infinity;
    if (mode === 'buggy') {
      const a = arr.slice();
      for (let i = 0; i < a.length; i++) {
        a[i] += k; const p = pairsOf(a); const t = p.reduce((s, x) => s + x, 0); best = Math.max(best, t);
        out.push({ i, a: a.slice(), dirty: [...Array(i).keys()], pairs: p, total: t, best, note: i === 0 ? 'Trial 0 adds ' + k + ' to index 0. Nothing is undone afterwards.' : 'Trial ' + i + ' adds ' + k + ' to index ' + i + ', but indexes ' + [...Array(i).keys()].join(', ') + ' still carry +' + k + ' from earlier trials (red). This array never existed in the problem.' });
      }
    } else if (mode === 'correct') {
      for (let i = 0; i < arr.length; i++) {
        const a = arr.slice(); a[i] += k; const p = pairsOf(a); const t = p.reduce((s, x) => s + x, 0); best = Math.max(best, t);
        out.push({ i, a, pairs: p, total: t, best, note: 'Trial ' + i + ' starts from a fresh copy of the original, so only index ' + i + ' is boosted.' });
      }
    } else {
      const bp = pairsOf(arr), baseSum = bp.reduce((s, x) => s + x, 0);
      for (let i = 0; i < arr.length; i++) {
        let old = 0, nw = 0; const touched = [];
        if (i > 0) { old += Math.max(arr[i - 1], arr[i]); nw += Math.max(arr[i - 1], arr[i] + k); touched.push(i - 1); }
        if (i < arr.length - 1) { old += Math.max(arr[i], arr[i + 1]); nw += Math.max(arr[i] + k, arr[i + 1]); touched.push(i); }
        const cand = arr.length < 2 ? 0 : baseSum - old + nw; best = Math.max(best, cand);
        const a = arr.slice(); a[i] += k;
        out.push({ i, a, pairs: pairsOf(a), touched, total: cand, best, note: 'Only pairs touching index ' + i + ' can change. base ' + baseSum + ' − old ' + old + ' + new ' + nw + ' = ' + cand + '. No loop over the whole array.' });
      }
    }
    return out;
  }
  function draw() {
    const st = steps(); step = Math.min(step, st.length - 1); const s = st[step]; const last = step === st.length - 1;
    const gate = !locked ? '<div class="callout"><b>Predict first.</b> Before stepping, write what each version returns for the current input.<div class="row" style="margin-top:.5rem"><label class="small">Buggy version returns <input type="number" data-p="buggy" value="' + esc(pred.buggy) + '"></label><label class="small">Correct version returns <input type="number" data-p="correct" value="' + esc(pred.correct) + '"></label><button class="btn sm" data-w="lock">Lock predictions</button><button class="btn ghost sm" data-w="skip">Skip</button></div></div>' : '';
    const cells = s.a.map((x, j) => '<div class="cell ' + (j === s.i ? 'boost' : (s.dirty && s.dirty.includes(j) ? 'dirty' : '')) + '"><small>[' + j + ']</small>' + x + '</div>').join('');
    const pairs = s.pairs.map((m, j) => '<span class="pair' + (s.touched && s.touched.includes(j) ? ' hot' : '') + '">max(a[' + j + '],a[' + (j + 1) + '])=' + m + '</span>').join('');
    const hist = st.slice(1, step + 1).map(x => '<tr><td>' + x.i + '</td><td><code>[' + x.a.join(', ') + ']</code></td><td>' + x.pairs.join(' + ') + '</td><td class="num">' + x.total + '</td><td class="num">' + x.best + '</td></tr>').join('');
    const verdict = last ? '<div class="callout ' + (mode === 'buggy' ? 'bad' : 'ok') + '"><b>Result: ' + s.best + '.</b> ' + (mode === 'buggy' ? 'This is the 45 from the interview. It is wrong because later trials measured arrays where several elements had already been boosted.' : 'This is the correct maximum: add ' + k + ' to exactly one element.') +
      (locked && pred[mode === 'buggy' ? 'buggy' : 'correct'] !== '' ? ' Your prediction was ' + esc(pred[mode === 'buggy' ? 'buggy' : 'correct']) + (String(pred[mode === 'buggy' ? 'buggy' : 'correct']) === String(s.best) ? ' ✓' : ' ✗') + '.' : '') + '</div>' : '';
    el.innerHTML = '<div class="card flat"><div class="row"><label class="small">Array <input type="text" data-in="arr" value="' + arr.join(', ') + '" style="width:12rem"></label><label class="small">k <input type="number" data-in="k" value="' + k + '"></label><button class="btn ghost sm" data-w="apply">Apply input</button></div>' +
      '<div class="pill-tabs">' + [['buggy', 'Buggy: mutation carries over'], ['correct', 'Correct: fresh copy per trial'], ['fast', 'Optimized O(n)']].map(m => '<button class="btn sm ' + (mode === m[0] ? 'on' : 'ghost') + '" data-w="mode" data-m="' + m[0] + '">' + m[1] + '</button>').join('') + '</div>' + gate +
      '<div class="' + (locked ? '' : 'hidden') + '"><div class="row"><button class="btn ghost sm" data-w="back">Back</button><button class="btn sm" data-w="next">Next trial</button><button class="btn ghost sm" data-w="reset">Reset</button><span class="small muted">Step ' + (step + 1) + ' of ' + st.length + (s.i >= 0 ? ' · trial i = ' + s.i : '') + '</span></div>' +
      '<div class="arr">' + cells + '</div><div class="pairs">' + pairs + '</div><p class="small"><b>Sum for this trial:</b> ' + s.total + (s.best != null ? ' · <b>best so far:</b> ' + s.best : '') + '</p><p class="small">' + s.note + '</p>' +
      '<div class="legend"><span><i style="background:var(--accent-soft);border:1px solid var(--accent)"></i>boosted in this trial</span><span><i style="background:var(--bad-soft);border:1px solid var(--bad)"></i>leftover mutation from an earlier trial</span><span><i style="background:var(--warn-soft);border:1px solid var(--warn)"></i>pairs that can change</span></div>' +
      (hist ? TABLE(['trial i', 'array measured', 'pair maxima', 'sum', 'best'], []).replace('<tbody></tbody>', '<tbody>' + hist + '</tbody>') : '') + verdict + '</div></div>';
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-w]'); if (!b) return; const a = b.dataset.w;
    if (a === 'lock') { pred.buggy = $('[data-p=buggy]', el).value; pred.correct = $('[data-p=correct]', el).value; if (pred.buggy === '' || pred.correct === '') { toast('Write both predictions first, or tap Skip'); return; } locked = true; }
    else if (a === 'skip') locked = true;
    else if (a === 'mode') { mode = b.dataset.m; step = 0; }
    else if (a === 'next') step++;
    else if (a === 'back') step = Math.max(0, step - 1);
    else if (a === 'reset') step = 0;
    else if (a === 'apply') {
      const v = $('[data-in=arr]', el).value.split(/[\s,]+/).filter(Boolean).map(Number); const kk = Number($('[data-in=k]', el).value);
      if (!v.length || v.some(x => !Number.isFinite(x)) || v.length > 12 || !Number.isFinite(kk)) { toast('Enter 1–12 numbers separated by commas'); return; }
      arr = v; k = kk; step = 0;
    }
    draw();
  });
  draw();
};

/* Special Exercise 2: LEFT JOIN filter in ON vs WHERE */
WIDGETS['leftjoin'] = function (el) {
  const setup = dbSetup('lj'); let stage = 0, locked = false; const pred = { a: '', b: '' };
  const QA = R`
    SELECT c.name, o.order_id, o.status
    FROM customers c
    LEFT JOIN orders o
      ON o.customer_id = c.customer_id
     AND o.status = 'SHIPPED'
    ORDER BY c.customer_id;`;
  const QB = R`
    SELECT c.name, o.order_id, o.status
    FROM customers c
    LEFT JOIN orders o
      ON o.customer_id = c.customer_id
    WHERE o.status = 'SHIPPED'
    ORDER BY c.customer_id;`;
  const STAGES = [
    { t: '1 · LEFT JOIN on the id only', sql: R`
      SELECT c.name, o.order_id, o.status
      FROM customers c
      LEFT JOIN orders o ON o.customer_id = c.customer_id
      ORDER BY c.customer_id, o.order_id;`, note: 'Every customer appears at least once. Dhanvantari has no orders, so the join pads its order columns with NULL.' },
    { t: '2 · Evaluate the WHERE filter per row', sql: R`
      SELECT c.name, o.order_id, o.status,
             CASE WHEN o.status IS NULL THEN 'UNKNOWN (NULL)'
                  WHEN o.status = 'SHIPPED' THEN 'TRUE'
                  ELSE 'FALSE' END AS "o.status = 'SHIPPED' ?"
      FROM customers c
      LEFT JOIN orders o ON o.customer_id = c.customer_id
      ORDER BY c.customer_id, o.order_id;`, rowClass: r => (r[3] === 'TRUE' ? 'kept' : 'gone'), note: 'WHERE runs after the join and keeps only rows where the condition is TRUE. FALSE and UNKNOWN rows are removed. Comparing NULL with anything gives UNKNOWN, so the padded Dhanvantari row dies here.' },
    { t: '3 · Query B result (filter in WHERE)', sql: QB, note: 'Only 2 rows survive. BlueCross (only a cancelled order) and Dhanvantari (no orders) vanished. The LEFT JOIN now behaves like an INNER JOIN.' },
    { t: '4 · Query A result (filter in ON)', sql: QA, note: 'The ON condition decides which order rows match. A customer with no matching order is still kept, padded with NULLs. All 4 customers appear.' },
    { t: '5 · The tempting “fix” that is still wrong', sql: R`
      SELECT c.name, o.order_id, o.status
      FROM customers c
      LEFT JOIN orders o ON o.customer_id = c.customer_id
      WHERE o.status = 'SHIPPED' OR o.order_id IS NULL
      ORDER BY c.customer_id;`, note: 'Adding OR o.order_id IS NULL brings back Dhanvantari (no orders at all) but BlueCross is still missing, because its cancelled order row is FALSE, not NULL. Put right-table filters in ON.' }
  ];
  async function draw() {
    const [cu, or] = await Promise.all([execSQL(setup, 'SELECT * FROM customers ORDER BY customer_id;'), execSQL(setup, 'SELECT * FROM orders ORDER BY order_id;')]);
    let html = '<div class="grid g2"><div><div class="out-label">customers</div>' + resultTable(cu.last) + '</div><div><div class="out-label">orders</div>' + resultTable(or.last) + '</div></div>' +
      '<div class="grid g2"><div><div class="out-label">Query A: filter in ON</div>' + code('sql', QA) + '</div><div><div class="out-label">Query B: filter in WHERE</div>' + code('sql', QB) + '</div></div>';
    if (!locked) {
      html += '<div class="callout"><b>Predict before revealing.</b><div class="row" style="margin-top:.5rem"><label class="small">Rows from Query A <input type="number" data-p="a" value="' + esc(pred.a) + '"></label><label class="small">Rows from Query B <input type="number" data-p="b" value="' + esc(pred.b) + '"></label><button class="btn sm" data-w="lock">Lock and reveal step by step</button></div></div>';
    } else {
      const st = STAGES[stage]; const r = await execSQL(setup, st.sql);
      html += '<div class="stagebar">' + STAGES.map((s, i) => '<button class="btn sm ' + (i === stage ? 'on' : 'ghost') + '" data-w="stage" data-i="' + i + '">' + esc(s.t) + '</button>').join('') + '</div>' +
        code('sql', st.sql) + (r.ok ? resultTable(r.last, { rowClass: st.rowClass }) : '<div class="out err">' + esc(r.error) + '</div>') + '<div class="callout">' + st.note + '</div>';
      if (stage >= 3) html += '<div class="callout ok">Your predictions: Query A ' + esc(pred.a || '–') + (pred.a === '4' ? ' ✓' : ' (actual 4)') + ' · Query B ' + esc(pred.b || '–') + (pred.b === '2' ? ' ✓' : ' (actual 2)') + '.</div>';
      html += '<div class="row"><button class="btn ghost sm" data-w="prev">Previous step</button><button class="btn sm" data-w="next">Next step</button></div>';
    }
    el.innerHTML = html; hydrate(el);
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-w]'); if (!b) return; const a = b.dataset.w;
    if (a === 'lock') { pred.a = $('[data-p=a]', el).value; pred.b = $('[data-p=b]', el).value; if (pred.a === '' || pred.b === '') { toast('Write both row counts first'); return; } locked = true; stage = 0; }
    else if (a === 'stage') stage = +b.dataset.i; else if (a === 'next') stage = Math.min(STAGES.length - 1, stage + 1); else if (a === 'prev') stage = Math.max(0, stage - 1);
    draw();
  });
  draw().catch(err => { el.innerHTML = '<div class="callout bad">SQL engine unavailable: ' + esc(err.message) + '</div>'; });
};

/* Generic SQL stage viewer: logical execution order, window functions, etc. */
WIDGETS['stages'] = function (el, arg) {
  const ST = COURSE.stages[arg]; let i = 0;
  async function draw() {
    const s = ST.steps[i]; const r = await execSQL(dbSetup(ST.db), s.sql);
    el.innerHTML = '<div class="card flat"><div class="stagebar">' + ST.steps.map((x, j) => '<button class="btn sm ' + (j === i ? 'on' : 'ghost') + '" data-w="' + j + '">' + esc(x.label) + '</button>').join('') + '</div>' +
      '<p class="small">' + s.note + '</p>' + code('sql', s.sql) + (r.ok ? resultTable(r.last, { part: s.part }) : '<div class="out err">' + esc(r.error) + '</div>') +
      '<div class="row"><button class="btn ghost sm" data-w="p">Previous</button><button class="btn sm" data-w="n">Next</button><span class="tiny muted">Stage ' + (i + 1) + ' of ' + ST.steps.length + ' · results computed live</span></div></div>';
    hydrate(el);
  }
  el.addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; const w = b.dataset.w; i = w === 'p' ? Math.max(0, i - 1) : w === 'n' ? Math.min(ST.steps.length - 1, i + 1) : +w; draw(); });
  draw().catch(err => { el.innerHTML = '<div class="callout bad">SQL engine unavailable: ' + esc(err.message) + '</div>'; });
};

/* AWS architecture flow: click components, step through scenarios (conceptual, no AWS calls) */
WIDGETS['awsflow'] = function (el, arg) {
  const F = COURSE.flows[arg]; let sc = 0, i = -1, info = null;
  const node = id => F.nodes.find(n => n.id === id);
  function draw() {
    const S0 = F.scenarios[sc]; const status = {}; const logs = [];
    for (let j = 0; j <= i && j < S0.steps.length; j++) { const st = S0.steps[j]; status[st.n] = st.s; logs.push((j + 1) + '. [' + node(st.n).title + '] ' + st.log); }
    const cur = i >= 0 ? S0.steps[Math.min(i, S0.steps.length - 1)].n : null;
    const rows = F.rows.map(r => '<div class="flow-row">' + r.map((id, j) => { const n = node(id); const cls = status[id] === 'fail' ? 'fail' : status[id] === 'okn' ? 'okn' : (status[id] || id === cur) ? 'on' : ''; return (j ? '<span class="arrow" aria-hidden="true">→</span>' : '') + '<button class="node ' + cls + '" data-n="' + id + '"><b>' + esc(n.title) + '</b><span>' + esc(n.sub) + '</span></button>'; }).join('') + '</div>').join('');
    const nI = info ? node(info) : null;
    el.innerHTML = '<div class="card flat"><div class="pill-tabs">' + F.scenarios.map((s, j) => '<button class="btn sm ' + (j === sc ? 'on' : 'ghost') + '" data-s="' + j + '">' + esc(s.title) + '</button>').join('') + '</div>' +
      '<p class="small muted">' + esc(S0.desc) + '</p><div class="flow">' + rows + '</div>' +
      '<div class="row" style="margin-top:.6rem"><button class="btn sm" data-a="next">' + (i < 0 ? 'Start simulation' : i >= S0.steps.length - 1 ? 'Finished' : 'Next event') + '</button><button class="btn ghost sm" data-a="reset">Reset</button><span class="tiny muted">Tap any box for its role, permissions and failure modes. Conceptual simulation: no AWS calls are made.</span></div>' +
      '<div class="out-label">Event log</div><div class="simlog">' + (logs.length ? esc(logs.join('\n')) : 'Press “Start simulation”.') + '</div>' +
      (nI ? '<div class="callout"><b>' + esc(nI.title) + '</b><br>' + nI.info + '</div>' : '') + '</div>';
  }
  el.addEventListener('click', e => {
    const s = e.target.closest('[data-s]'), a = e.target.closest('[data-a]'), n = e.target.closest('[data-n]');
    if (s) { sc = +s.dataset.s; i = -1; }
    else if (a) { if (a.dataset.a === 'next') i = Math.min(F.scenarios[sc].steps.length - 1, i + 1); else i = -1; }
    else if (n) info = info === n.dataset.n ? null : n.dataset.n;
    else return;
    draw();
  });
  draw();
};

/* Show one of the project files exactly as shipped */
WIDGETS['file'] = function (el, name) {
  const text = (G.files || {})[name];
  if (text == null) { el.innerHTML = '<div class="callout warn">File ' + esc(name) + ' missing from this build.</div>'; return; }
  const lang = /\.py$/.test(name) ? 'python' : /\.sql$/.test(name) ? 'sql' : 'text';
  el.innerHTML = codeBlockHTML(text, lang, name) + '<button class="btn ghost sm" data-act="dl" data-file="' + esc(name) + '">Download ' + esc(name) + '</button>';
};

/* Mini-project dataset with each problem row annotated */
WIDGETS['csvview'] = function (el) {
  const text = (G.files || {})['shipments.csv'] || '';
  const lines = text.trim().split('\n'); const head = lines[0].split(',');
  const issues = COURSE.project.issues;
  const rows = lines.slice(1).map((ln, j) => { const no = j + 2; const cells = ln.split(','); const iss = issues[no];
    const note = (COURSE.project.notes || {})[no];
    return '<tr class="' + (iss ? 'gone' : note ? 'kept' : '') + '"><td class="num">' + no + '</td>' + cells.map(c => '<td>' + (c === '' ? '<span class="null">(empty)</span>' : esc(c).replace(/^ | $/g, '␣')) + '</td>').join('') + '<td>' + (iss ? '<b>' + esc(iss) + '</b>' : '<span class="small">' + esc(note || 'valid') + '</span>') + '</td></tr>'; }).join('');
  el.innerHTML = '<div class="tblwrap"><table class="tbl mono"><thead><tr><th>line</th>' + head.map(h => '<th>' + esc(h) + '</th>').join('') + '<th>what the validator decides</th></tr></thead><tbody>' + rows + '</tbody></table></div><p class="tiny muted">␣ marks a leading or trailing space. Struck-through rows are rejected by the pipeline. The reasons are the real output of pipeline.py.</p>';
};

/* ======================================================================
   Plan engine & item metadata
   ====================================================================== */
const ACTIVE_TYPES = ['practice', 'test', 'retest'];
const TYPE_LABEL = { theory: 'Learn', practice: 'Practise', test: 'Test', retest: 'Retest mistakes', review: 'Review' };
function hoursFor(d) { const h = Number(S.hours[d]); return Number.isFinite(h) && h >= 0 ? h : DEFAULT_HOURS[d]; }
function planDay(d) {
  const D = COURSE.plan.days[d]; if (!D) return [];
  const target = hoursFor(d) * 60; const alloc = (S.diag && S.diag.alloc) || BASE_ALLOC;
  const w = D.blocks.map(b => b.min * (b.flex && BASE_ALLOC[b.subj] ? alloc[b.subj] / BASE_ALLOC[b.subj] : 1));
  const sw = w.reduce((a, b) => a + b, 0) || 1; let t = 0;
  return D.blocks.map((b, i) => { const mins = target ? Math.max(5, Math.round(w[i] * target / sw / 5) * 5) : 0; const r = Object.assign({}, b, { mins, at: t }); t += mins; return r; });
}
function planStats(days) {
  let total = 0, active = 0; const subj = { py: 0, sql: 0, aws: 0, career: 0 };
  (days || [1, 2, 3, 4, 5]).forEach(d => planDay(d).forEach(b => {
    total += b.mins; if (ACTIVE_TYPES.includes(b.type)) active += b.mins;
    const sp = b.split || { [b.subj]: 1 }; for (const s in sp) subj[s] = (subj[s] || 0) + b.mins * sp[s];
  }));
  return { total, active, subj };
}
const SPECIAL = {
  ex1: { title: 'Special exercise 1: array mutation between trials', href: '#/ex1', subj: 'py' },
  ex2: { title: 'Special exercise 2: LEFT JOIN filter in ON vs WHERE', href: '#/ex2', subj: 'sql' },
  project: { title: 'Mini-project: shipment processing pipeline', href: '#/project', subj: 'mixed' },
  mockA: { title: 'Mock interview, set A (60 min)', href: '#/mock/A', subj: 'mixed' },
  mockB: { title: 'Fresh timed retest, mock set B (60 min)', href: '#/mock/B', subj: 'mixed' },
  flash: { title: 'Flashcards (5–10 min)', href: '#/flash', subj: 'mixed' },
  review: { title: 'Revision queue: retest earlier mistakes', href: '#/review', subj: 'mixed' },
  final: { title: 'Final revision sheet, self-introduction and tough questions', href: '#/final', subj: 'career' },
  ref: { title: 'Java ↔ Python reference', href: '#/ref', subj: 'py' }
};
function itemMeta(id) {
  if (L[id]) { const l = L[id]; return { title: l.title, href: '#/lesson/' + id, done: !!S.done[id], subj: l.subj, p: l.p, kind: 'Lesson', mins: l.min }; }
  if (P[id]) { const p = P[id]; return { title: p.title, href: '#/prob/' + id, done: !!S.solved[id], subj: p.kind, p: p.p, kind: p.kind === 'aws' ? 'AWS scenario' : p.kind === 'py' ? 'Python problem' : 'SQL problem', mins: p.minutes }; }
  if (id.indexOf('quiz:') === 0) { const q = id.slice(5), Z = COURSE.quizzes[q], rec = S.quiz[q]; return { title: Z.title, href: '#/quiz/' + q, done: !!(rec && rec.at), subj: Z.subj || 'mixed', kind: Z.mode === 'instant' ? 'Practice set' : 'Timed test', mins: Z.minutes, passed: rec && rec.passed }; }
  const s = SPECIAL[id]; if (s) return Object.assign({ done: !!S.done[id], kind: 'Activity' }, s);
  return { title: id, href: '#/', done: false, subj: 'mixed', kind: 'Item' };
}
function coreItems() {
  return LESSONS.filter(l => l.p !== 'P2').map(l => l.id).concat(Object.keys(P), ['ex1', 'ex2', 'project', 'mockA'],
    Object.keys(COURSE.quizzes).filter(q => COURSE.quizzes[q].core).map(q => 'quiz:' + q));
}
function progressBy(filter) { const ids = coreItems().filter(id => !filter || filter(itemMeta(id))); const d = ids.filter(id => itemMeta(id).done).length; return [d, ids.length]; }
function remainingMinutes() {
  const cd = currentDay(); if (cd >= 6) return 0; let m = 0;
  for (let d = Math.max(1, cd); d <= 5; d++) planDay(d).forEach(b => { if (!S.done['blk:' + b.id]) m += b.mins; });
  return m;
}
function weakAreas() {
  const score = {};
  openMistakes().forEach(m => { if (m.tag) score[m.tag] = (score[m.tag] || 0) + m.count; });
  if (S.diag) S.diag.weakTags.forEach(t => { score[t] = (score[t] || 0) + 1; });
  return Object.entries(score).sort((a, b) => b[1] - a[1]).slice(0, 8).map(e => e[0]);
}
function firstLessonsForDay(d) {
  if (!S.diag) return [];
  return S.diag.first.filter(id => L[id] && L[id].day === d && !S.done[id]);
}
function nextAction() {
  if (!S.quiz.diag) return { href: '#/quiz/diag', why: 'Take the 15-minute diagnostic first. Your results change the order and timing of the plan.' };
  const due = dueMistakes(); if (due.length) return { href: '#/review', why: due.length + ' earlier mistake' + (due.length > 1 ? 's are' : ' is') + ' due for a retest.' };
  const cd = Math.min(5, Math.max(1, currentDay()));
  for (let d = cd; d <= 5; d++) {
    const f = firstLessonsForDay(d)[0]; if (f) return { href: '#/lesson/' + f, why: 'Day ' + d + ': the diagnostic flagged “' + L[f].title + '” as a gap. Start there.' };
    for (const b of planDay(d)) {
      if (S.done['blk:' + b.id]) continue;
      const it = (b.items || []).find(x => !itemMeta(x).done);
      if (it) return { href: itemMeta(it).href, why: 'Day ' + d + ' · ' + b.title + ' → ' + itemMeta(it).title };
      return { href: '#/day/' + d, why: 'Day ' + d + ': all items in “' + b.title + '” are done. Tick the block to move on.' };
    }
  }
  return { href: '#/mock/B', why: 'The whole plan is complete. Take the fresh mock interview (set B) under time pressure.' };
}

/* ======================================================================
   Views
   ====================================================================== */
const POST = [];
function after(fn) { POST.push(fn); }
function notFound() { return '<div class="page"><h1>Not found</h1><p>That page does not exist. <a href="#/">Go to the dashboard</a>.</p></div>'; }
function chipP(p) { return p ? '<span class="chip ' + p.toLowerCase() + '" title="' + ({ P0: 'Must know', P1: 'Useful and important', P2: 'Stretch' }[p] || '') + '">' + p + '</span>' : ''; }
function chipS(s) { return '<span class="chip">' + esc(SUBJ[s] || s) + '</span>'; }
function chipD(d) { return d ? '<span class="chip ' + ({ Easy: 'ok', Medium: 'warn', Hard: 'bad' }[d] || '') + '">' + d + '</span>' : ''; }
function bar(a, b, cls) { return '<div class="progress ' + (cls || '') + '" role="progressbar" aria-valuenow="' + pct(a, b) + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + pct(a, b) + '%"></i></div>'; }
function itemLi(id, extra) {
  const m = itemMeta(id);
  return '<li><span class="dot ' + (m.done ? 'done' : '') + '" style="width:.7rem;height:.7rem;border-radius:50%;margin-top:.45rem;flex:0 0 .7rem;background:' + (m.done ? 'var(--ok)' : 'var(--border)') + '"></span><div class="grow"><a class="t" href="' + m.href + '">' + esc(m.title) + '</a><div class="meta">' +
    '<span class="chip">' + esc(m.kind) + '</span>' + chipP(m.p) + (m.mins ? '<span class="chip">~' + m.mins + ' min</span>' : '') + (m.passed ? '<span class="chip ok">passed</span>' : '') + (extra || '') + '</div></div></li>';
}
function markButtons(id) {
  return '<button class="btn sm ' + (S.done[id] ? 'ok' : 'ghost') + '" data-act="done" data-id="' + id + '">' + (S.done[id] ? '✓ Completed' : 'Mark complete') + '</button>' +
    '<button class="btn ghost sm ' + (S.marks[id] ? 'on' : '') + '" data-act="mark" data-id="' + id + '">' + (S.marks[id] ? ICON.star(true) + ' Bookmarked' : ICON.star(false) + ' Bookmark') + '</button>';
}
function notesBox(key, label) {
  return '<div class="card flat notes"><h3>' + (label || 'My notes') + '</h3><textarea data-note="' + key + '" placeholder="Write what you want to remember, in your own words. Saved automatically.">' + esc(S.notes[key] || '') + '</textarea></div>';
}
function dayLabel() {
  const cd = currentDay();
  if (cd === 0) return 'Preparation starts on Friday 18 December. Today is ' + new Date().toDateString() + '.';
  if (cd === 6) return 'The 5-day window has ended. Keep revising with the mock interviews and revision queue.';
  return 'Today is Day ' + cd + ' · ' + DAY_NAMES[cd] + (S.dayOverride ? ' (set manually in Settings)' : '');
}

/* ----- dashboard ----- */
function viewHome() {
  const [d, t] = progressBy(); const due = dueMistakes().length, open = openMistakes().length; const rem = remainingMinutes(); const next = nextAction();
  const subj = ['py', 'sql', 'aws'].map(s => { const [a, b] = progressBy(m => m.subj === s); return '<div><div class="row between small"><b>' + SUBJ[s] + '</b><span class="muted">' + a + ' / ' + b + '</span></div>' + bar(a, b) + '</div>'; }).join('');
  const weak = weakAreas();
  const cd = Math.min(5, Math.max(1, currentDay()));
  const upcoming = []; planDay(cd).forEach(b => { if (!S.done['blk:' + b.id]) (b.items || []).forEach(id => { if (!itemMeta(id).done && upcoming.length < 5 && !upcoming.includes(id)) upcoming.push(id); }); });
  const last = S.last && S.last !== '' ? '<a class="btn ghost" href="#/' + esc(S.last) + '">Resume where I left off</a>' : '';
  return '<div class="page"><h1>Welcome, Purvam</h1><p class="muted">' + esc(dayLabel()) + '</p>' +
    '<div class="card"><div class="row between"><div style="flex:1;min-width:220px"><div class="small muted">What should I do next?</div><div style="font-weight:600;margin:.2rem 0 .5rem">' + esc(next.why) + '</div></div>' +
    '<div class="row"><a class="btn" href="' + next.href + '" data-act="next">Do the next thing →</a>' + last + '</div></div></div>' +
    '<div class="grid g4">' +
    '<div class="card flat"><div class="small muted">Overall completion</div><div class="stat">' + pct(d, t) + '%</div>' + bar(d, t, 'ok') + '<div class="tiny muted" style="margin-top:.3rem">' + d + ' of ' + t + ' core items</div></div>' +
    '<div class="card flat"><div class="small muted">Study time left in plan</div><div class="stat">' + fmtMin(rem) + '</div><div class="tiny muted">from unticked blocks, Day ' + Math.max(1, Math.min(5, currentDay())) + ' onward</div></div>' +
    '<div class="card flat"><div class="small muted">Revision queue</div><div class="stat">' + due + ' due</div><div class="tiny muted">' + open + ' open mistakes · <a href="#/review">open queue</a></div></div>' +
    '<div class="card flat"><div class="small muted">Diagnostic</div>' + (S.diag ? '<div class="stat">' + S.diag.py + '/' + S.diag.sql + '/' + S.diag.aws + '</div><div class="tiny muted">Python / SQL / AWS %. Split ' + S.diag.alloc.py + '/' + S.diag.alloc.sql + '/' + S.diag.alloc.aws + '</div>' : '<div class="stat">Not taken</div><div class="tiny muted"><a href="#/quiz/diag">Take it now (15 min)</a></div>') + '</div></div>' +
    '<div class="grid g2"><div class="card"><h3>Subject progress</h3><div class="stack">' + subj + '</div></div>' +
    '<div class="card"><h3>Weak areas</h3>' + (weak.length ? '<div class="row">' + weak.map(tg => { const ls = lessonsForTag(tg); return '<a class="chip bad" href="' + (ls.length ? '#/lesson/' + ls[0] : '#/review') + '">' + esc(tagLabel(tg)) + '</a>'; }).join('') + '</div><p class="tiny muted">Built from the diagnostic and every mistake you log. Tap one to open its lesson.</p>' : '<p class="small muted">Nothing flagged yet. Weak areas appear after the diagnostic, quizzes and self-checks.</p>') + '</div></div>' +
    '<div class="card"><h3>Upcoming exercises · Day ' + cd + '</h3>' + (upcoming.length ? '<ul class="list">' + upcoming.map(id => itemLi(id)).join('') + '</ul>' : '<p class="small muted">Nothing pending for this day. Open the <a href="#/plan">plan</a>.</p>') + '<a class="btn ghost sm" href="#/day/' + cd + '">Open Day ' + cd + ' plan</a></div>' +
    '<div class="grid g3">' + [1, 2, 3, 4, 5].map(n => { const bl = planDay(n); const dn = bl.filter(b => S.done['blk:' + b.id]).length; return '<a class="card flat" style="text-decoration:none;color:inherit" href="#/day/' + n + '"><div class="small muted">Day ' + n + ' · ' + DAY_NAMES[n].split(' ')[0] + ' · ' + hoursFor(n) + 'h</div><b>' + esc(COURSE.plan.days[n].title) + '</b>' + bar(dn, bl.length) + '<div class="tiny muted">' + dn + ' / ' + bl.length + ' blocks</div></a>'; }).join('') + '</div>' +
    (storageOK ? '' : '<div class="callout warn">This browser is not letting the page save progress (private mode or storage blocked). Use <a href="#/settings">Settings → Export</a> before closing.</div>') + '</div>';
}

/* ----- plan ----- */
function viewPlan() {
  const st = planStats(); const alloc = (S.diag && S.diag.alloc) || BASE_ALLOC;
  const rows = [1, 2, 3, 4, 5].map(d => { const s = planStats([d]); return '<tr><td><a href="#/day/' + d + '">Day ' + d + '</a><div class="tiny muted">' + DAY_NAMES[d] + '</div></td><td>' + esc(COURSE.plan.days[d].title) + '</td><td><input type="number" min="0" max="14" step="0.5" value="' + hoursFor(d) + '" data-hours="' + d + '" aria-label="Hours for day ' + d + '"> h</td><td class="num">' + pct(s.active, s.total) + '%</td><td class="small">Py ' + fmtMin(s.subj.py) + ' · SQL ' + fmtMin(s.subj.sql) + ' · AWS ' + fmtMin(s.subj.aws) + '</td></tr>'; }).join('');
  return '<div class="page wide"><h1>Five-day plan</h1><p>' + COURSE.plan.intro + '</p>' +
    '<div class="card"><h3>Your hours</h3><p class="small muted">Edit the hours. Every block on every day rescales automatically and the dashboard recalculates remaining time.</p>' +
    TABLE(['Day', 'Focus', 'Hours', 'Active practice', 'Subject minutes'], []).replace('<tbody></tbody>', '<tbody>' + rows + '</tbody>') +
    '<div class="grid g4" style="margin-top:.6rem"><div><div class="small muted">Total</div><div class="stat">' + fmtMin(st.total) + '</div></div><div><div class="small muted">Active practice</div><div class="stat">' + pct(st.active, st.total) + '%</div><div class="tiny muted">target ≥ 60%</div></div>' +
    '<div><div class="small muted">Actual split</div><div class="stat" style="font-size:1.15rem">Py ' + pct(st.subj.py, st.total) + '% · SQL ' + pct(st.subj.sql, st.total) + '% · AWS ' + pct(st.subj.aws, st.total) + '%</div><div class="tiny muted">interview skills ' + pct(st.subj.career, st.total) + '%</div></div>' +
    '<div><div class="small muted">Target split</div><div class="stat" style="font-size:1.15rem">' + alloc.py + ' / ' + alloc.sql + ' / ' + alloc.aws + '</div><div class="tiny muted">' + (S.diag ? 'adjusted by diagnostic' : 'default; diagnostic may adjust') + '</div></div></div>' +
    (S.diag ? '<div class="callout">' + esc(S.diag.reason) + '</div>' : '<div class="callout warn">You have not taken the <a href="#/quiz/diag">diagnostic</a>. It can shift time between Python and SQL and flags which lessons to start with.</div>') + '</div>' +
    '<div class="card"><h3>How the plan is built</h3>' + COURSE.plan.method + '</div>' +
    '<div class="card"><h3>Priority labels</h3>' + UL(['<span class="chip p0">P0</span> Must know. Every P0 topic is inside the core schedule.', '<span class="chip p1">P1</span> Useful and important. Inside the schedule, but the first thing the recovery plans move.', '<span class="chip p2">P2</span> Stretch. Kept outside the core schedule on the <a href="#/stretch">Stretch page</a>.']) + '</div></div>';
}

/* ----- day ----- */
function viewDay(n) {
  n = +n; const D = COURSE.plan.days[n]; if (!D) return notFound();
  const blocks = planDay(n); const st = planStats([n]); const first = firstLessonsForDay(n);
  const fmtAt = m => Math.floor(m / 60) + ':' + pad(m % 60);
  const blk = blocks.map(b => {
    const done = !!S.done['blk:' + b.id];
    return '<li><input type="checkbox" class="check" data-blk="' + b.id + '"' + (done ? ' checked' : '') + ' aria-label="Mark block done"><div class="grow"><div class="row between"><b>' + esc(b.title) + '</b><span class="chip">' + fmtAt(b.at) + '–' + fmtAt(b.at + b.mins) + ' · ' + b.mins + ' min</span></div>' +
      '<div class="meta"><span class="chip ' + (ACTIVE_TYPES.includes(b.type) ? 'acc' : '') + '">' + TYPE_LABEL[b.type] + '</span>' + chipS(b.subj) + (b.flex ? '<span class="chip" title="Rescaled by the diagnostic">flex</span>' : '') + '</div>' +
      (b.desc ? '<div class="small">' + b.desc + '</div>' : '') + (b.items && b.items.length ? '<ul class="list">' + b.items.map(id => itemLi(id, first.includes(id) ? '<span class="chip bad">diagnostic: start here</span>' : '')).join('') + '</ul>' : '') + '</div></li>';
  }).join('');
  const topics = p => (D.topics[p] || []).map(x => L[x] ? '<a href="#/lesson/' + x + '">' + esc(L[x].title) + '</a>' : esc(x)).join(' · ');
  return '<div class="page"><div class="crumbs"><a href="#/plan">Plan</a> › Day ' + n + '</div><h1>Day ' + n + ' · ' + esc(D.title) + '</h1><p class="muted">' + DAY_NAMES[n] + ' · <label>study hours <input type="number" min="0" max="14" step="0.5" value="' + hoursFor(n) + '" data-hours="' + n + '" aria-label="Hours for this day"></label> · active practice ' + pct(st.active, st.total) + '%</p>' +
    '<div class="card"><h3>Learning objectives</h3>' + UL(D.objectives) + '<p class="small"><b>Exit test:</b> ' + D.exitText + '</p></div>' +
    (first.length ? '<div class="callout bad"><b>Diagnostic says start here:</b> ' + first.map(id => '<a href="#/lesson/' + id + '">' + esc(L[id].title) + '</a>').join(', ') + '</div>' : '') +
    '<div class="card"><h3>Timed study blocks</h3><p class="small muted">Tick a block when it is done. Times rescale when you change the hours.</p><ul class="list">' + blk + '</ul></div>' +
    '<div class="card"><h3>Topics by priority</h3><p><span class="chip p0">P0</span> ' + topics('P0') + '</p><p><span class="chip p1">P1</span> ' + (topics('P1') || '<span class="muted">none</span>') + '</p><p><span class="chip p2">P2</span> ' + (topics('P2') || '<span class="muted">none</span>') + ' <span class="tiny muted">(outside the core schedule)</span></p></div>' +
    '<div class="grid g2"><div class="card"><h3>Two-hour essentials route</h3><p class="small muted">If you only get 2 hours today, do exactly this:</p>' + OL(D.essentials) + '</div>' +
    '<div class="card"><h3>Recovery plan if you fall behind</h3>' + UL(D.recovery) + '</div></div>' +
    '<div class="row">' + (n > 1 ? '<a class="btn ghost" href="#/day/' + (n - 1) + '">← Day ' + (n - 1) + '</a>' : '') + (n < 5 ? '<a class="btn ghost" href="#/day/' + (n + 1) + '">Day ' + (n + 1) + ' →</a>' : '') + '</div></div>';
}

/* ----- lessons ----- */
const STEP_NAMES = ['What is it?', 'Why do we need it?', 'Where is it used in real projects?', 'How does it work internally?', 'How does it compare with Java?', 'Minimal working example', 'Step-by-step execution', 'Visual simulation or result table', 'Common beginner mistakes', 'Interview question', 'Independent practical exercise', 'Hidden solution and explanation', 'Possible interviewer follow-up', 'Quick revision summary'];
function viewLessons() {
  let html = '<div class="page"><h1>All lessons</h1><p class="muted">Every lesson follows the same 14 steps. P2 lessons are optional depth.</p>';
  for (let d = 1; d <= 5; d++) {
    const ls = LESSONS.filter(l => l.day === d); if (!ls.length) continue;
    html += '<div class="card"><h3>Day ' + d + ' · ' + esc(COURSE.plan.days[d].title) + '</h3><ul class="list">' + ls.map(l => itemLi(l.id, chipS(l.subj))).join('') + '</ul></div>';
  }
  return html + '</div>';
}
function rateButtons(key) {
  const v = S.rate[key];
  return '<div class="row small" data-rate-group="' + key + '"><span class="muted">How did you do?</span>' + [['got', 'Got it'], ['partly', 'Partly'], ['missed', 'Missed it']].map(x => '<button class="btn sm ' + (v === x[0] ? 'on' : 'ghost') + '" data-act="rate" data-key="' + key + '" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
}
function taskHTML(id, t) {
  if (!t) return '';
  let h = '<div>' + t.q + '</div>';
  if (t.kind === 'sql') h += sqlEditorHTML('lt-' + id, { db: t.db || 'hr', starter: t.starter || '-- write your query here\n', solution: t.sol, ordered: t.ordered, verify: t.verify, solvedKey: 't:' + id });
  else if (t.kind === 'text') h += '<textarea data-code-id="lt-' + id + '" placeholder="Write your answer here before revealing the model answer.">' + esc(S.code['lt-' + id] || '') + '</textarea>';
  else h += pyEditorHTML('lt-' + id, { starter: t.starter || '', fn: t.fn, tests: t.tests, solvedKey: 't:' + id });
  if (S.solved['t:' + id]) h += '<div class="chip ok">✓ solved</div>';
  return h;
}
function viewLesson(id) {
  const l = L[id]; if (!l) return notFound();
  const ex = l.ex || {};
  let exH = '';
  if (ex.code) exH = code('python', ex.code) + (ex.out != null ? '<div class="out-label">Output (verified by running this exact code)</div><div class="out">' + esc(ex.out) + '</div>' : '') + (ex.note ? '<p class="small">' + ex.note + '</p>' : '') +
    '<details><summary>Edit and run this example yourself</summary><div class="dbody">' + pyEditorHTML('lx-' + id, { starter: ex.code }) + '</div></details>';
  else if (ex.sql) exH = (ex.note ? '<p class="small">' + ex.note + '</p>' : '') + SQLRUN(ex.db || 'hr', ex.sql);
  else if (ex.html) exH = ex.html;
  const parts = [
    l.what, l.why, l.where, l.inside, l.java, exH,
    (l.steps || '') + (ex.trace ? TRACE(id) : ''),
    l.visual || '<p class="small muted">The step-through above is the visual for this topic.</p>',
    l.mistakes ? UL(l.mistakes) : '',
    l.iq ? '<div>' + l.iq.q + '</div><textarea data-note="iq:' + id + '" placeholder="Answer out loud, then type the key points here.">' + esc(S.notes['iq:' + id] || '') + '</textarea><details class="reveal"><summary>Show a strong answer</summary><div class="dbody">' + l.iq.a + '</div></details>' + rateButtons(id) : '',
    taskHTML(id, l.task),
    l.task ? '<details class="reveal"><summary>Reveal solution and explanation</summary><div class="dbody">' + (l.task.sol ? code(l.task.kind === 'sql' ? 'sql' : 'python', l.task.sol) : '') + (l.task.model || '') + (l.task.why || '') + '</div></details>' : '',
    l.fu ? '<div>' + l.fu.q + '</div><details class="reveal"><summary>Show answer</summary><div class="dbody">' + l.fu.a + '</div></details>' : '',
    l.sum ? UL(l.sum) : ''
  ];
  const idx = LESSONS.indexOf(l), prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  return '<div class="page"><div class="crumbs"><a href="#/day/' + l.day + '">Day ' + l.day + '</a> › <a href="#/lessons">Lessons</a></div><h1>' + esc(l.title) + '</h1>' +
    '<div class="meta">' + chipP(l.p) + chipS(l.subj) + '<span class="chip">~' + l.min + ' min</span>' + (S.solved['t:' + id] ? '<span class="chip ok">exercise solved</span>' : '') + '</div>' +
    (l.intro ? '<p>' + l.intro + '</p>' : '') +
    '<div class="toolbar">' + markButtons(id) + '<button class="btn ghost sm" data-act="expand-all">Expand all</button><button class="btn ghost sm" data-act="collapse-all">Collapse all</button></div>' +
    parts.map((h, i) => h ? '<details class="step" open id="s' + (i + 1) + '"><summary><span class="num">' + (i + 1) + '</span>' + STEP_NAMES[i] + '</summary><div class="dbody">' + h + '</div></details>' : '').join('') +
    notesBox(id) + '<div class="toolbar">' + markButtons(id) + '</div><div class="row between">' + (prev ? '<a class="btn ghost" href="#/lesson/' + prev.id + '">← ' + esc(prev.title) + '</a>' : '<span></span>') + (next ? '<a class="btn ghost" href="#/lesson/' + next.id + '">' + esc(next.title) + ' →</a>' : '') + '</div></div>';
}
function viewStretch() {
  const ls = LESSONS.filter(l => l.p === 'P2');
  return '<div class="page"><h1>Stretch topics (P2)</h1><p>These are outside the core schedule. Open them only after the day’s P0 and P1 work and exit test are done.</p><div class="card"><ul class="list">' + ls.map(l => itemLi(l.id, chipS(l.subj))).join('') + '</ul></div>' + (COURSE.stretchExtra || '') + '</div>';
}

/* ----- practice lists & problems ----- */
function viewPractice() {
  const c = (k) => COURSE[k].length;
  const card = (href, t, d) => '<a class="card flat" style="text-decoration:none;color:inherit" href="' + href + '"><b>' + t + '</b><div class="small muted">' + d + '</div></a>';
  const [pyd] = progressBy(m => m.kind === 'Python problem'), [sqd] = progressBy(m => m.kind === 'SQL problem'), [awd] = progressBy(m => m.kind === 'AWS scenario');
  return '<div class="page"><h1>Practice</h1><div class="grid g2">' +
    card('#/py', 'Python problems (' + pyd + '/' + c('pyProblems') + ' solved)', 'Write code, run the tests in your browser, reveal hints one at a time.') +
    card('#/sql', 'SQL problems (' + sqd + '/' + c('sqlProblems') + ' solved)', 'Write queries from a blank editor. Answers are checked by running them.') +
    card('#/aws', 'AWS scenarios (' + awd + '/' + c('awsScenarios') + ' done)', 'Explain designs and diagnose failures. Self-scored with a rubric.') +
    card('#/predict', 'Predict the output', 'Short Python and SQL snippets. Commit to an answer, then see why.') +
    card('#/ex1', 'Special exercise 1: array mutation', 'The 45-vs-35 bug, stepped through visually.') +
    card('#/ex2', 'Special exercise 2: LEFT JOIN trap', 'Why a WHERE filter deletes unmatched rows.') +
    card('#/flash', 'Flashcards', 'Quick recall. “Again” cards go to the revision queue.') +
    card('#/project', 'Mini-project', 'CSV → validation → SQLite → reports, with an AWS version.') +
    card('#/mock/A', 'Mock interview', '60 minutes, answers hidden until you submit.') + '</div></div>';
}
function viewList(kind) {
  const arr = kind === 'py' ? COURSE.pyProblems : kind === 'sql' ? COURSE.sqlProblems : COURSE.awsScenarios;
  const title = { py: 'Python problems', sql: 'SQL problems', aws: 'AWS scenarios' }[kind];
  return '<div class="page"><div class="crumbs"><a href="#/practice">Practice</a></div><h1>' + title + '</h1><p class="muted">' + ({ py: 'Each problem has tests that run in your browser once the Python runtime loads (internet needed once). Offline, copy the generated local test script.', sql: 'All problems run on the SQLite engine embedded in this page, offline. Your result is compared with the reference result row by row.', aws: 'Explain out loud first, then type your answer. Reveal the model answer and score yourself honestly against the rubric.' })[kind] + '</p>' +
    '<div class="card"><ul class="list">' + arr.map(p => itemLi(p.id, chipD(p.difficulty) + (p.mode === 'timed' ? '<span class="chip acc">timed challenge</span>' : '<span class="chip">guided</span>') + (S.mistakes['p:' + p.id] && !S.mistakes['p:' + p.id].resolved ? '<span class="chip bad">retest due</span>' : ''))).join('') + '</ul></div></div>';
}
function hintsHTML(id, hints) {
  const shown = S.hints[id] || 0;
  return '<div class="card flat"><h3>Progressive hints</h3><p class="small muted">Take one hint at a time. Each one gives away a little more.</p>' +
    hints.map((h, i) => '<div class="callout ' + (i < shown ? '' : 'hidden') + '" data-hint-of="' + id + '" data-h="' + i + '"><b>Hint ' + (i + 1) + ':</b> ' + h + '</div>').join('') +
    '<button class="btn ghost sm" data-act="hint" data-id="' + id + '" data-max="' + hints.length + '"' + (shown >= hints.length ? ' disabled' : '') + '>' + (shown >= hints.length ? 'No more hints' : 'Show hint ' + (shown + 1) + ' of ' + hints.length) + '</button></div>';
}
function timerHTML(id, minutes) {
  return '<div class="row"><span class="timer" data-timer="' + id + '" data-min="' + minutes + '">' + pad(minutes) + ':00</span><button class="btn ghost sm" data-act="ptimer" data-id="' + id + '" data-min="' + minutes + '">Start ' + minutes + '-minute timer</button><span class="tiny muted">Estimated solving time</span></div>';
}
function gatedReveal(id, title, body) {
  return '<details class="reveal" data-gate="' + id + '"><summary>' + title + '</summary><div class="dbody">' + body + '</div></details>';
}
function gateToggle(e) {
  const d = e.currentTarget; if (!d.open) return; const id = d.dataset.gate;
  if (S.solved[id] || (S.peek && S.peek[id])) return;
  const ok = confirm('You have not solved this yet. Have you tried for a few minutes and used the hints?\n\nRevealing is fine, but the problem will be added to tomorrow\'s retest queue.');
  if (!ok) { d.open = false; return; }
  S.peek = S.peek || {}; S.peek[id] = Date.now();
  const p = P[id]; addMistake('p:' + id, { kind: 'problem', ref: id, title: p ? p.title : id, subj: p ? p.kind : 'mixed', tag: p ? (p.tags || [])[0] : '' });
  save();
}
function selfMarkHTML(id) {
  const s = S.solved[id];
  return '<div class="card flat"><h3>Record the outcome honestly</h3><div class="row"><button class="btn sm ' + (s && s.how === 'clean' ? 'ok' : 'ghost') + '" data-act="selfmark" data-id="' + id + '" data-v="clean">Solved without help</button><button class="btn sm ' + (s && s.how === 'hints' ? 'ok' : 'ghost') + '" data-act="selfmark" data-id="' + id + '" data-v="hints">Solved with hints</button><button class="btn ghost sm" data-act="selfmark" data-id="' + id + '" data-v="failed">Could not solve: retest tomorrow</button></div>' +
    (s ? '<p class="small">Status: <b>' + ({ tests: 'passed all tests in the browser', clean: 'solved without help', hints: 'solved with hints', local: 'passed tests locally (self-reported)', self: 'self-scored' }[s.how] || s.how) + '</b></p>' : '') + '</div>';
}
function viewProblem(id) {
  const p = P[id]; if (!p) return notFound();
  if (p.kind === 'aws') return viewScenario(p);
  const listHref = p.kind === 'py' ? '#/py' : '#/sql'; const arr = p.kind === 'py' ? COURSE.pyProblems : COURSE.sqlProblems; const i = arr.indexOf(p);
  let spec = '';
  if (p.kind === 'py') {
    const show = p.tests.slice(0, p.show || 3);
    spec = '<h3>Inputs and expected output</h3>' + code('python', show.map(t => p.fn + '(' + t.args.map(a => JSON.stringify(a).replace(/\bnull\b/g, 'None').replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False')).join(', ') + ')\n# expected → ' + JSON.stringify(t.expected).replace(/\bnull\b/g, 'None').replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False')).join('\n\n')) +
      (p.tests.length > show.length ? '<p class="tiny muted">' + (p.tests.length - show.length) + ' more hidden tests (edge cases) run when you press Check.</p>' : '');
  } else {
    const ex = G.sqlExpected[id];
    spec = '<details><summary>Tables and sample data (CREATE + INSERT)</summary><div class="dbody">' + code('sql', p.setup || dbSetup(p.db)) + '</div></details>' +
      '<h3>Expected output</h3>' + (ex ? resultTable(ex) : '<p class="muted">Expected output not generated.</p>') + (p.ordered ? '<p class="tiny muted">Row order matters for this problem.</p>' : '<p class="tiny muted">Row order does not matter for checking.</p>') + (p.dialect ? '<div class="callout warn small"><b>Other databases:</b> ' + p.dialect + '</div>' : '');
  }
  const editor = p.kind === 'py' ? pyEditorHTML('pe-' + id, { starter: p.starter, fn: p.fn, tests: p.tests, solvedKey: id }) :
    sqlEditorHTML('pe-' + id, { db: p.db, setup: p.setup, starter: p.starter || '-- Write your query here\n', solution: p.solution, ordered: p.ordered, verify: p.verify, solvedKey: id });
  return '<div class="page"><div class="crumbs"><a href="#/practice">Practice</a> › <a href="' + listHref + '">' + (p.kind === 'py' ? 'Python' : 'SQL') + ' problems</a></div><h1>' + esc(p.title) + '</h1>' +
    '<div class="meta">' + chipD(p.difficulty) + '<span class="chip">~' + p.minutes + ' min</span>' + chipP(p.p) + (p.mode === 'timed' ? '<span class="chip acc">timed challenge: try without hints first</span>' : '<span class="chip">guided</span>') + (S.solved[id] ? '<span class="chip ok">✓ solved</span>' : '') + '</div>' +
    '<div class="toolbar"><button class="btn ghost sm ' + (S.marks[id] ? 'on' : '') + '" data-act="mark" data-id="' + id + '">' + (S.marks[id] ? ICON.star(true) + ' Bookmarked' : ICON.star(false) + ' Bookmark') + '</button></div>' +
    '<div class="card">' + timerHTML(id, p.minutes) + '<h3>Problem</h3>' + p.statement + spec + '</div>' +
    '<div class="card"><h3>Your solution</h3>' + editor + '</div>' + hintsHTML(id, p.hints) + selfMarkHTML(id) +
    gatedReveal(id, 'Approach and intuition', p.approach) +
    gatedReveal(id, 'Worked solution', code(p.kind === 'py' ? 'python' : 'sql', p.solution) + (p.solutionNote || '')) +
    gatedReveal(id, 'Step-by-step dry run', p.dryrun) +
    '<details class="reveal"><summary>Edge cases to test</summary><div class="dbody">' + UL(p.edge) + '</div></details>' +
    '<details class="reveal"><summary>Common incorrect approaches</summary><div class="dbody">' + UL(p.wrong) + '</div></details>' +
    '<details class="reveal"><summary>Likely interviewer follow-ups</summary><div class="dbody">' + UL(p.followups) + '</div></details>' +
    (p.complexity ? '<details class="reveal"><summary>Complexity analysis</summary><div class="dbody">' + p.complexity + '</div></details>' : '') +
    notesBox(id) + '<div class="row between">' + (arr[i - 1] ? '<a class="btn ghost" href="#/prob/' + arr[i - 1].id + '">← Previous</a>' : '<span></span>') + (arr[i + 1] ? '<a class="btn ghost" href="#/prob/' + arr[i + 1].id + '">Next →</a>' : '') + '</div></div>';
}
function viewScenario(p) {
  const arr = COURSE.awsScenarios, i = arr.indexOf(p); const sc = S.scen[p.id];
  return '<div class="page"><div class="crumbs"><a href="#/practice">Practice</a> › <a href="#/aws">AWS scenarios</a></div><h1>' + esc(p.title) + '</h1>' +
    '<div class="meta">' + chipD(p.difficulty) + '<span class="chip">~' + p.minutes + ' min</span>' + chipP(p.p) + (S.solved[p.id] ? '<span class="chip ok">✓ done</span>' : '') + '</div>' +
    '<div class="card">' + timerHTML(p.id, p.minutes) + '<h3>Situation</h3>' + p.situation + (p.given ? '<h3>What you are given</h3>' + p.given : '') + '<h3>Your task</h3>' + p.task + '<h3>Expected output</h3>' + p.expected + '</div>' +
    '<div class="card"><h3>Your answer</h3><textarea data-code-id="sc-' + p.id + '" rows="8" placeholder="Say it out loud first. Then write the key points: components, permissions, failure handling, how you would verify.">' + esc(S.code['sc-' + p.id] || '') + '</textarea></div>' +
    hintsHTML(p.id, p.hints) +
    gatedReveal(p.id, 'Approach and intuition', p.approach) + gatedReveal(p.id, 'Model answer', p.model) + gatedReveal(p.id, 'Step-by-step reasoning', p.dryrun) +
    '<details class="reveal"><summary>Edge cases</summary><div class="dbody">' + UL(p.edge) + '</div></details>' +
    '<details class="reveal"><summary>Common incorrect approaches</summary><div class="dbody">' + UL(p.wrong) + '</div></details>' +
    '<details class="reveal"><summary>Likely interviewer follow-ups</summary><div class="dbody">' + UL(p.followups) + '</div></details>' +
    '<div class="card"><h3>Score yourself against the rubric</h3><p class="small muted">Tick only what your written or spoken answer actually covered. This is a self-assessment, not an automatic grade.</p><div class="rubric">' +
    p.rubric.map((r, k) => '<label><input type="checkbox" class="check" data-scr="' + p.id + '" data-k="' + k + '"' + (sc && sc.ticks && sc.ticks[k] ? ' checked' : '') + '> <span>' + r + '</span></label>').join('') +
    '</div><button class="btn sm" data-act="scen-score" data-id="' + p.id + '">Save my score</button>' + (sc ? ' <span class="chip ' + (sc.score >= 0.7 ? 'ok' : 'bad') + '">last score ' + Math.round(sc.score * 100) + '%</span>' : '') + '</div>' +
    notesBox(p.id) + '<div class="row between">' + (arr[i - 1] ? '<a class="btn ghost" href="#/prob/' + arr[i - 1].id + '">← Previous</a>' : '<span></span>') + (arr[i + 1] ? '<a class="btn ghost" href="#/prob/' + arr[i + 1].id + '">Next →</a>' : '') + '</div></div>';
}

/* ----- quizzes ----- */
function viewQuiz(qid) {
  const Z = COURSE.quizzes[qid]; if (!Z) return notFound();
  if (Z.mode === 'instant') return viewInstant(qid);
  const r = RUN[qid], rec = S.quiz[qid];
  let h = '<div class="page"><div class="crumbs"><a href="#/practice">Practice</a> › Tests</div><h1>' + esc(Z.title) + '</h1>';
  if (!r) {
    h += '<div class="card"><p>' + Z.desc + '</p><dl class="kv"><dt>Questions</dt><dd>' + Z.questions.length + '</dd><dt>Time limit</dt><dd>' + Z.minutes + ' minutes</dd><dt>Pass mark</dt><dd>' + Math.round((Z.pass || 0.8) * 100) + '%</dd><dt>Answers</dt><dd>Hidden until you submit</dd></dl>' +
      (Z.tasks ? '<p><b>Also part of this exit test:</b></p><ul class="list">' + Z.tasks.map(t => itemLi(t)).join('') + '</ul>' : '') +
      '<div class="toolbar"><button class="btn" data-act="quiz-start" data-q="' + qid + '">Start the ' + Z.minutes + '-minute test</button>' + (rec ? '<button class="btn ghost" data-act="quiz-last" data-q="' + qid + '">Review my last attempt (' + rec.score + '/' + rec.total + ')</button>' : '') + '</div></div>';
    if (rec && rec.at && RUN['_view_' + qid]) h += quizReviewHTML(qid, rec.answers);
    return h + '</div>';
  }
  if (r.submitted) {
    const rec2 = S.quiz[qid]; const passMark = Z.pass || 0.8; const ok = rec2.score / rec2.total >= passMark;
    h += '<div class="card"><div class="row between"><div><div class="small muted">Score</div><div class="score-big">' + rec2.score + ' / ' + rec2.total + '</div><div class="small">' + pct(rec2.score, rec2.total) + '% · ' + fmtMin(rec2.secs / 60) + ' used · ' + (ok ? '<span class="chip ok">passed</span>' : '<span class="chip bad">below ' + Math.round(passMark * 100) + '%</span>') + '</div></div>' +
      '<div class="stack" style="min-width:220px">' + Object.entries(rec2.bySubj).map(([s, v]) => '<div><div class="row between small"><span>' + SUBJ[s] + '</span><span>' + v[0] + '/' + v[1] + '</span></div>' + bar(v[0], v[1]) + '</div>').join('') + '</div></div>' +
      (Z.diagnostic && (qid === 'diag' ? S.diag : S.diagRetest) ? diagResultHTML(qid) : '') +
      (Z.tasks ? '<p class="small"><b>Exit test tasks:</b> ' + Z.tasks.map(t => { const m = itemMeta(t); return '<a href="' + m.href + '">' + esc(m.title) + '</a> ' + (m.done ? '✓' : '(not solved yet)'); }).join(' · ') + '</p>' : '') +
      '<div class="toolbar"><button class="btn" data-act="quiz-retake" data-q="' + qid + '">Retake with new order</button>' + (rec2.wrong.length ? '<a class="btn ghost" href="#/review">Retest my ' + rec2.wrong.length + ' wrong answer' + (rec2.wrong.length > 1 ? 's' : '') + '</a>' : '') + '</div></div>';
    h += quizReviewHTML(qid, rec2.answers);
    return h + '</div>';
  }
  const answered = Object.keys(r.answers).length;
  h += '<div class="stickybar row between"><span class="small"><b data-answered>' + answered + '</b> / ' + Z.questions.length + ' answered</span><span class="timer" data-qtimer="' + qid + '">--:--</span><button class="btn sm" data-act="quiz-submit" data-q="' + qid + '">Submit</button></div>';
  h += r.order.map((qq, i) => { const q = Z.questions.find(x => x.id === qq); return examQuestionHTML(q, i + 1, qid, r.answers[q.id]); }).join('');
  h += '<div class="toolbar"><button class="btn" data-act="quiz-submit" data-q="' + qid + '">Submit answers</button></div></div>';
  after(() => {
    const el = $('[data-qtimer="' + qid + '"]');
    const tick = () => { const left = Math.round(Z.minutes * 60 - (Date.now() - r.start) / 1000); if (!el || !document.body.contains(el)) return; if (left <= 0) { el.textContent = '00:00'; submitQuiz(qid); return; } el.textContent = pad(Math.floor(left / 60)) + ':' + pad(left % 60); el.classList.toggle('low', left < 60); };
    tick(); every(1000, tick);
  });
  return h;
}
function quizReviewHTML(qid, answers) {
  const Z = COURSE.quizzes[qid];
  return '<h2>Answers and explanations</h2>' + Z.questions.map((q, i) => reviewQuestionHTML(q, i + 1, answers[q.id])).join('');
}
function diagResultHTML(qid) {
  const D = qid === 'diag' ? S.diag : S.diagRetest; const base = S.diag;
  let h = '<div class="callout"><b>' + (qid === 'diag' ? 'What changes in your plan' : 'Retest compared with your first diagnostic') + '</b><br>';
  if (qid === 'diag') h += esc(D.reason) + (D.first.length ? '<br><b>Study these first (in order):</b> ' + D.first.map(id => '<a href="#/lesson/' + id + '">' + esc(L[id].title) + '</a> <span class="tiny muted">(Day ' + L[id].day + ')</span>').join(', ') : '<br>No gaps found in the diagnostic topics. Follow the plan in order.');
  else h += 'Python ' + (base ? base.py + '% → ' : '') + D.py + '% · SQL ' + (base ? base.sql + '% → ' : '') + D.sql + '% · AWS ' + (base ? base.aws + '% → ' : '') + D.aws + '%.' + (D.weakTags.length ? ' Still weak: ' + D.weakTags.map(t => esc(tagLabel(t))).join(', ') + '. These are now in your revision queue.' : ' No remaining gaps in these topics.');
  return h + '</div>';
}
function viewInstant(qid) {
  const Z = COURSE.quizzes[qid]; const st = INSTANT[qid] || {}; const n = Object.keys(st).length; const right = Z.questions.filter(q => st[q.id] === q.answer).length;
  return '<div class="page"><div class="crumbs"><a href="#/predict">Predict the output</a></div><h1>' + esc(Z.title) + '</h1><p>' + Z.desc + '</p>' +
    '<div class="stickybar row between"><span class="small" data-instant-score="' + qid + '">' + right + ' correct · ' + n + ' / ' + Z.questions.length + ' answered</span><button class="btn ghost sm" data-act="instant-reset" data-q="' + qid + '">Start again</button></div>' +
    Z.questions.map((q, i) => instantQuestionHTML(q, i + 1, qid)).join('') + '</div>';
}
function viewPredict() {
  const sets = Object.keys(COURSE.quizzes).filter(q => COURSE.quizzes[q].mode === 'instant');
  return '<div class="page"><div class="crumbs"><a href="#/practice">Practice</a></div><h1>Predict the output</h1><p>Every snippet was run with the real interpreter or SQLite while building this course, so the correct options are actual outputs. Commit to an answer before you tap. Wrong answers go to the revision queue for tomorrow.</p><div class="card"><ul class="list">' + sets.map(q => itemLi('quiz:' + q, '<span class="chip">' + COURSE.quizzes[q].questions.length + ' questions</span>')).join('') + '</ul></div>' +
    '<h2>Timed tests</h2><div class="card"><ul class="list">' + Object.keys(COURSE.quizzes).filter(q => COURSE.quizzes[q].mode !== 'instant').map(q => itemLi('quiz:' + q)).join('') + '</ul></div></div>';
}

/* ----- flashcards ----- */
const FL = { deck: 'due', i: 0, flipped: false, order: null };
function cardDue(c) { const f = S.flash[c.id]; return !f || f.due <= todayISO(); }
function deckCards() {
  const all = COURSE.flashcards;
  if (FL.deck === 'due') return all.filter(cardDue);
  if (FL.deck === 'again') return all.filter(c => S.flash[c.id] && S.flash[c.id].box === 0);
  if (FL.deck === 'all') return all;
  return all.filter(c => c.subj === FL.deck);
}
function viewFlash() {
  const cards = deckCards(); if (!FL.order || FL.order.length !== cards.length) { FL.order = shuffleSeed(cards.map(c => c.id), 7); FL.i = 0; }
  const c = COURSE.flashcards.find(x => x.id === FL.order[FL.i]);
  const decks = [['due', 'Due today'], ['again', 'Again pile'], ['py', 'Python'], ['sql', 'SQL'], ['aws', 'AWS'], ['career', 'Interview'], ['all', 'All']];
  return '<div class="page"><div class="crumbs"><a href="#/practice">Practice</a></div><h1>Flashcards</h1><p class="muted">Tap the card (or press Space) to flip. “Again” sends the card to tomorrow’s revision queue. “Good” spaces it out.</p>' +
    '<div class="pill-tabs">' + decks.map(d => '<button class="btn sm ' + (FL.deck === d[0] ? 'on' : 'ghost') + '" data-act="flash-deck" data-v="' + d[0] + '">' + d[1] + '</button>').join('') + '</div>' +
    (c ? '<div class="flash"><div class="flash-card' + (FL.flipped ? ' flipped' : '') + '" data-act="flash-flip" role="button" tabindex="0" aria-label="Flip card"><div class="flash-face"><div class="fl">' + esc(SUBJ[c.subj] || c.subj) + ' · card ' + (FL.i + 1) + ' of ' + cards.length + '</div><div class="fq">' + c.f + '</div><div class="tiny muted" style="margin-top:1rem">Tap to see the answer</div></div><div class="flash-face back"><div class="fl">Answer</div><div>' + c.b + '</div></div></div></div>' +
      '<div class="row" style="justify-content:center"><button class="btn bad" data-act="flash-rate" data-v="again">Again</button><button class="btn ghost" data-act="flash-rate" data-v="good">Good</button><button class="btn ok" data-act="flash-rate" data-v="easy">Easy</button></div>' :
      '<div class="card"><p>No cards in this deck right now.' + (FL.deck === 'due' ? ' Everything is scheduled for later. Pick another deck to keep practising.' : '') + '</p></div>') + '</div>';
}

/* ----- mock interview ----- */
const MOCK_POINTS = { mcq: 1, py: 3, sql: 3 };
function mockItems(set) { const out = []; COURSE.mock[set].sections.forEach(sec => sec.items.forEach(it => out.push(Object.assign({ sec: sec.id }, it)))); return out; }
function itemMax(it) { return it.type === 'verbal' ? it.rubric.length : MOCK_POINTS[it.type]; }
function mockScores(set) {
  const R0 = S.mock[set]; const areas = {};
  mockItems(set).forEach(it => {
    const a = areas[it.sec] = areas[it.sec] || [0, 0]; a[1] += itemMax(it);
    let pts = 0;
    if (it.type === 'mcq') pts = R0.ans[it.id] === it.answer ? 1 : 0;
    else if (it.type === 'verbal' || (it.type === 'py' && R0.auto[it.id] == null)) pts = (R0.self[it.id] || []).filter(Boolean).length * (it.type === 'py' ? 3 / it.rubric.length : 1);
    else pts = R0.auto[it.id] || 0;
    a[0] += Math.min(pts, itemMax(it));
  });
  return areas;
}
function band(p) { return p >= 85 ? ['Ready', 'ok'] : p >= 70 ? ['Nearly ready', 'ok'] : p >= 50 ? ['Needs targeted work', 'warn'] : ['Focus area', 'bad']; }
async function gradeMock(set) {
  const R0 = S.mock[set]; if (R0.graded) return;
  for (const it of mockItems(set)) {
    const ans = S.code['mk-' + set + '-' + it.id] || '';
    if (it.type === 'sql') {
      const mine = await execSQL(dbSetup(it.db), ans || 'SELECT 1 WHERE 0;'), ref = await execSQL(dbSetup(it.db), it.solution);
      const cmp = mine.ok ? compareResults(mine.last, ref.last, it.ordered) : { ok: false, msg: 'SQL error: ' + esc(mine.error) };
      R0.auto[it.id] = cmp.ok ? 3 : 0; R0.detail[it.id] = cmp.msg;
    } else if (it.type === 'py') {
      try {
        const r = await pyRun(ans || 'pass', { tests: it.tests, fn: it.fn });
        if (r.ok && r.result) { const t = r.result.tests || []; const pass = t.filter(x => x.ok).length; R0.auto[it.id] = r.result.error ? 0 : (pass === t.length ? 3 : pass * 2 >= t.length ? 2 : pass ? 1 : 0); R0.detail[it.id] = r.result.error ? '<div class="out err">' + esc(r.result.error) + '</div>' : testsHTML(r.result, it.fn); }
        else { R0.detail[it.id] = '<div class="out err">' + esc(r.error || 'run failed') + '</div>'; R0.auto[it.id] = 0; }
      } catch (e) { R0.detail[it.id] = runtimeFallbackHTML('none') + '<p class="small">Score this answer with the rubric below instead.</p>'; delete R0.auto[it.id]; }
    }
  }
  R0.graded = true; save(); if (location.hash.indexOf('#/mock/' + set) === 0) { SKIP_SCROLL = true; route(); }
}
function viewMock(set) {
  set = set || 'A'; const M = COURSE.mock[set]; if (!M) return notFound();
  const R0 = S.mock[set]; const run = S.mockRun && S.mockRun.set === set ? S.mockRun : null; const other = set === 'A' ? 'B' : 'A';
  let h = '<div class="page"><div class="crumbs"><a href="#/day/5">Day 5</a> › Mock interview</div><h1>' + esc(M.title) + '</h1>';
  if (!run && !R0) {
    return h + '<div class="card">' + M.intro + TABLE(['Section', 'Time', 'What happens'], M.sections.map(s => [esc(s.title), s.minutes + ' min', s.desc])) +
      '<div class="toolbar"><button class="btn" data-act="mock-start" data-set="' + set + '">Start the 60-minute mock</button><a class="btn ghost" href="#/mock/' + other + '">Switch to set ' + other + '</a></div></div></div>';
  }
  if (run) {
    h += '<div class="stickybar row between"><span class="small">Answers stay hidden until you submit.</span><span class="timer" data-mtimer>--:--</span><button class="btn sm" data-act="mock-submit" data-set="' + set + '">Submit interview</button></div>';
    let n = 0;
    M.sections.forEach(sec => {
      h += '<h2>' + esc(sec.title) + ' <span class="chip">' + sec.minutes + ' min</span></h2><p class="small muted">' + sec.desc + '</p>';
      sec.items.forEach(it => {
        n++; const key = 'mk-' + set + '-' + it.id;
        if (it.type === 'mcq') h += examQuestionHTML(it, n, 'mock' + set, run.ans[it.id]);
        else if (it.type === 'py') h += '<div class="q"><div class="qh"><span class="qn">' + n + '.</span><div style="flex:1;min-width:0">' + it.q + pyEditorHTML(key, { starter: it.starter, noCheck: true }) + '</div></div></div>';
        else if (it.type === 'sql') h += '<div class="q"><div class="qh"><span class="qn">' + n + '.</span><div style="flex:1;min-width:0">' + it.q + sqlEditorHTML(key, { db: it.db, starter: it.starter || '-- your query\n', noCheck: true }) + '</div></div></div>';
        else h += '<div class="q"><div class="qh"><span class="qn">' + n + '.</span><div style="flex:1;min-width:0">' + it.q + '<textarea data-code-id="' + key + '" rows="5" placeholder="Answer out loud as if speaking to the interviewer, then type your key points.">' + esc(S.code[key] || '') + '</textarea></div></div></div>';
      });
    });
    h += '<div class="toolbar"><button class="btn" data-act="mock-submit" data-set="' + set + '">Submit interview</button></div></div>';
    after(() => { const el = $('[data-mtimer]'); const tick = () => { if (!el || !document.body.contains(el)) return; const left = Math.round(M.minutes * 60 - (Date.now() - run.start) / 1000); if (left <= 0) { el.textContent = '00:00'; el.classList.add('low'); return; } el.textContent = pad(Math.floor(left / 60)) + ':' + pad(left % 60); el.classList.toggle('low', left < 300); }; tick(); every(1000, tick); });
    return h;
  }
  // submitted: results
  if (!R0.graded) after(() => gradeMock(set));
  const areas = mockScores(set); let tot = [0, 0]; Object.values(areas).forEach(a => { tot[0] += a[0]; tot[1] += a[1]; });
  h += '<div class="card"><div class="row between"><div><div class="small muted">Overall</div><div class="score-big">' + pct(tot[0], tot[1]) + '%</div><div class="small">' + (R0.graded ? 'Auto-graded parts are final. Rubric parts update as you tick.' : 'Grading code and SQL answers by running them…') + '</div></div><div class="stack" style="min-width:240px">' +
    M.sections.map(s => { const a = areas[s.id]; const p = pct(a[0], a[1]); const b = band(p); return '<div><div class="row between small"><b>' + esc(s.title) + '</b><span>' + (Math.round(a[0] * 10) / 10) + '/' + a[1] + ' · <span class="chip ' + b[1] + '">' + b[0] + '</span></span></div>' + bar(a[0], a[1]) + '</div>'; }).join('') + '</div></div>' +
    '<p class="small muted">Rubric bands: 85%+ ready · 70–84% nearly ready · 50–69% needs targeted work · below 50% focus area. MCQs and SQL are graded automatically; Python is graded by running tests when the runtime is available; spoken answers are self-scored.</p></div>';
  const weakTags = new Set(); let n = 0;
  M.sections.forEach(sec => {
    h += '<h2>' + esc(sec.title) + '</h2>';
    sec.items.forEach(it => {
      n++; const key = 'mk-' + set + '-' + it.id; const ans = S.code[key] || '';
      if (it.type === 'mcq') { h += reviewQuestionHTML(it, n, R0.ans[it.id]); if (R0.ans[it.id] !== it.answer) weakTags.add(it.tag); return; }
      h += '<div class="q"><div class="qh"><span class="qn">' + n + '.</span><div style="flex:1;min-width:0">' + it.q + '<div class="out-label">Your answer</div>' + (ans ? code(it.type === 'sql' ? 'sql' : it.type === 'py' ? 'python' : 'text', ans) : '<div class="out">(no answer)</div>');
      if (it.type === 'sql') { h += '<div class="callout ' + (R0.auto[it.id] ? 'ok' : 'bad') + '">' + (R0.detail[it.id] || 'Grading…') + '</div>'; if (!R0.auto[it.id]) weakTags.add(it.tag); }
      if (it.type === 'py' && R0.detail[it.id]) h += R0.detail[it.id];
      const needRubric = it.type === 'verbal' || (it.type === 'py' && R0.graded && R0.auto[it.id] == null);
      if (needRubric) h += '<div class="rubric"><div class="out-label">Self-score: tick what your answer covered</div>' + it.rubric.map((r, k) => '<label><input type="checkbox" class="check" data-mrub="' + set + '|' + it.id + '|' + k + '"' + ((R0.self[it.id] || [])[k] ? ' checked' : '') + '> <span>' + r + '</span></label>').join('') + '</div>';
      if (it.type === 'py' && R0.auto[it.id] != null && R0.auto[it.id] < 3) weakTags.add(it.tag);
      if (it.type === 'verbal' && (R0.self[it.id] || []).filter(Boolean).length < it.rubric.length * 0.7) weakTags.add(it.tag);
      h += '<details class="reveal"><summary>Model answer</summary><div class="dbody">' + (it.solution ? code(it.type === 'sql' ? 'sql' : 'python', it.solution) : '') + (it.model || '') + '</div></details>' + (it.followup ? '<p class="small"><b>Likely follow-up:</b> ' + it.followup + '</p>' : '') + '</div></div></div>';
    });
  });
  const lessons = []; weakTags.forEach(t => lessonsForTag(t).forEach(id => { if (!lessons.includes(id)) lessons.push(id); }));
  h += '<div class="card"><h2>Targeted revision</h2>' + (lessons.length ? '<p>Revisit these, in this order, then take the fresh retest:</p><ul class="list">' + lessons.slice(0, 10).map(id => itemLi(id)).join('') + '</ul>' : '<p>No weak tags detected. Do the fresh retest anyway to confirm under time pressure.</p>') +
    '<div class="toolbar"><button class="btn ok" data-act="mock-final" data-set="' + set + '">Save scores and add misses to revision queue</button><button class="btn" data-act="mock-start" data-set="' + other + '">Fresh timed retest: start set ' + other + '</button><button class="btn ghost" data-act="mock-redo" data-set="' + set + '">Clear and retake set ' + set + '</button></div></div></div>';
  return h;
}

/* ----- revision queue ----- */
function viewReview() {
  const due = dueMistakes(), open = openMistakes(), later = open.filter(m => !due.includes(m)); const resolved = Object.values(S.mistakes).filter(m => m.resolved);
  const row = m => {
    let act = '';
    if (m.kind === 'mcq' && QIDX[m.ref]) act = instantQuestionHTML(QIDX[m.ref].q, '↺', 'review');
    else if (m.kind === 'problem' && P[m.ref]) act = '<a class="btn sm" href="#/prob/' + m.ref + '">Solve it again</a>';
    else if (m.kind === 'check' && L[m.ref]) act = '<a class="btn sm" href="#/lesson/' + m.ref + '">Re-answer the interview question</a>';
    else if (m.kind === 'flash') act = '<a class="btn sm" href="#/flash" data-act="flash-deck" data-v="again">Review the Again pile</a>';
    else if (m.kind === 'scenario' && P[m.ref]) act = '<a class="btn sm" href="#/prob/' + m.ref + '">Redo the scenario</a>';
    else if (m.kind === 'mock') act = '<a class="btn sm" href="' + (m.href || '#/mock/A') + '">Review</a>';
    return '<div class="card flat"><div class="meta"><span class="chip">' + esc(m.kind) + '</span>' + (m.subj ? chipS(m.subj) : '') + (m.tag ? '<span class="chip">' + esc(tagLabel(m.tag)) + '</span>' : '') + '<span class="chip ' + (m.count > 1 ? 'bad' : 'warn') + '">missed ×' + m.count + '</span><span class="chip">due ' + m.due + '</span></div><div class="small" style="margin-bottom:.4rem"><b>' + esc(m.title || m.ref) + '</b></div>' + act + '</div>';
  };
  return '<div class="page"><h1>Revision queue</h1><p class="muted">Every wrong answer, “Missed it” self-check, revealed-before-solving problem and “Again” flashcard lands here, due the next day. Answer correctly to clear it.</p>' +
    '<div class="grid g3"><div class="card flat"><div class="small muted">Due now</div><div class="stat">' + due.length + '</div></div><div class="card flat"><div class="small muted">Scheduled later</div><div class="stat">' + later.length + '</div></div><div class="card flat"><div class="small muted">Cleared</div><div class="stat">' + resolved.length + '</div></div></div>' +
    '<h2>Due now</h2>' + (due.length ? due.map(row).join('') : '<p class="muted">Nothing due. Well done.</p>') +
    '<h2>Scheduled for later (you can retest early)</h2>' + (later.length ? later.map(row).join('') : '<p class="muted">Nothing scheduled.</p>') +
    (resolved.length ? '<details><summary>Cleared mistakes (' + resolved.length + ')</summary><div class="dbody"><ul>' + resolved.map(m => '<li>' + esc(m.title || m.ref) + ' <span class="tiny muted">(missed ×' + m.count + ')</span></li>').join('') + '</ul></div></details>' : '') + '</div>';
}

/* ----- notes & bookmarks ----- */
function viewNotes() {
  const marks = Object.keys(S.marks).filter(k => S.marks[k]);
  const notes = Object.keys(S.notes).filter(k => S.notes[k] && S.notes[k].trim() && k !== '_global' && k !== 'intro');
  const label = k => { const base = k.replace(/^iq:/, ''); const m = itemMeta(base); return (k.indexOf('iq:') === 0 ? 'Interview answer · ' : '') + m.title; };
  return '<div class="page"><h1>Notes and bookmarks</h1>' + notesBox('_global', 'Personal notebook') +
    '<div class="card"><h3>Bookmarked topics</h3>' + (marks.length ? '<ul class="list">' + marks.map(k => itemLi(k)).join('') + '</ul>' : '<p class="muted small">Use Bookmark on any lesson or problem you find difficult.</p>') + '</div>' +
    '<div class="card"><h3>Notes on lessons and problems</h3>' + (notes.length ? notes.map(k => '<div class="card flat"><a href="' + itemMeta(k.replace(/^iq:/, '')).href + '"><b>' + esc(label(k)) + '</b></a><div class="small" style="white-space:pre-wrap">' + esc(S.notes[k]) + '</div></div>').join('') : '<p class="muted small">Notes you write at the bottom of lessons and problems appear here.</p>') + '</div></div>';
}

/* ----- static content pages ----- */
function viewResearch() {
  const Rr = COURSE.research;
  return '<div class="page wide"><h1>Research behind this course</h1>' + Rr.intro +
    '<div class="legend" style="margin:.6rem 0"><span><b>Official</b> = employer, vendor or standards documentation</span><span><b>Anecdote</b> = individual candidate report</span><span><b>Aggregator</b> = site summarising many reports</span><span><b>Practice</b> = scenario written for this course</span></div>' +
    TABLE(['Finding', 'Type', 'Source', 'Date', 'Confidence', 'How it shaped the course'], Rr.findings.map(f => [f.finding, '<span class="chip ' + ({ Official: 'ok', Anecdote: 'warn', Aggregator: 'acc', Practice: '' }[f.type] || '') + '">' + f.type + '</span>', '<a href="' + f.url + '" target="_blank" rel="noopener noreferrer">' + esc(f.source) + '</a>', f.date || 'not shown', f.conf, f.impact])) +
    Rr.gaps + '</div>';
}
function viewFinal() {
  const F = COURSE.final;
  return '<div class="page"><div class="crumbs"><a href="#/day/5">Day 5</a></div><h1>Final preparation</h1>' + F.sheet +
    '<div class="card"><h2>60-second self-introduction</h2><p class="small muted">Edit this draft in your own words. It only uses facts you gave. Replace anything in [brackets] with true details, or delete it. Read it aloud with a timer: aim for 55–65 seconds.</p><textarea data-note="intro" rows="12">' + esc(S.notes.intro != null ? S.notes.intro : F.introDraft) + '</textarea><p class="tiny muted">Your progress so far, for honest numbers: ' + Object.keys(S.solved).filter(k => P[k] && P[k].kind !== 'aws').length + ' bank problems solved, ' + Object.keys(S.solved).filter(k => k.indexOf('t:') === 0).length + ' lesson exercises solved' + (S.done.project ? ', mini-project marked complete' : '') + '.</p>' + timerHTML('intro', 1) + '</div>' + F.rest + '</div>';
}
function viewRef() {
  const cats = Array.from(new Set(COURSE.reference.map(r => r.cat)));
  return '<div class="page wide"><h1>Java ↔ Python reference</h1><p class="muted">' + COURSE.reference.length + ' side-by-side equivalents. Rows marked <span class="chip bad">trap</span> are where Java instincts produce wrong Python.</p>' +
    '<input type="search" class="searchbox" placeholder="Search: e.g. HashMap, substring, null, sort, ternary…" data-refsearch aria-label="Search the reference"><div class="pill-tabs"><button class="btn sm on" data-act="ref-cat" data-v="">All</button>' + cats.map(c => '<button class="btn sm ghost" data-act="ref-cat" data-v="' + esc(c) + '">' + esc(c) + '</button>').join('') + '</div>' +
    '<div data-refrows>' + COURSE.reference.map((r, i) => '<div class="card flat" data-ref="' + i + '" data-cat="' + esc(r.cat) + '" data-text="' + esc((r.cat + ' ' + r.java + ' ' + r.py + ' ' + stripTags(r.note || '')).toLowerCase()) + '"><div class="meta"><span class="chip">' + esc(r.cat) + '</span>' + (r.trap ? '<span class="chip bad">trap</span>' : '') + '<b class="small">' + esc(r.t) + '</b></div>' + JP(r.java, r.py) + (r.note ? '<p class="small">' + r.note + '</p>' : '') + '</div>').join('') + '</div><p class="muted small" data-refempty hidden>No matches.</p></div>';
}
function viewEx1() {
  const X = COURSE.special.ex1;
  return '<div class="page"><div class="crumbs"><a href="#/day/2">Day 2</a> › Special exercise</div><h1>' + X.title + '</h1><div class="toolbar">' + markButtons('ex1') + '</div>' + X.html + '</div>';
}
function viewEx2() {
  const X = COURSE.special.ex2;
  return '<div class="page"><div class="crumbs"><a href="#/day/2">Day 2</a> › Special exercise</div><h1>' + X.title + '</h1><div class="toolbar">' + markButtons('ex2') + '</div>' + X.html + '</div>';
}
function viewProject() {
  const X = COURSE.project;
  const files = ['shipments.csv', 'starter.py', 'pipeline.py', 'reports.sql', 'reports.py', 'expected_output.txt'];
  return '<div class="page wide"><div class="crumbs"><a href="#/day/4">Day 4</a></div><h1>' + X.title + '</h1><div class="toolbar">' + markButtons('project') + '</div>' + X.intro +
    '<div class="card"><h3>Download the project files</h3><div class="row">' + files.map(f => '<button class="btn ghost sm" data-act="dl" data-file="' + f + '">Download ' + f + '</button>').join('') + '</div><p class="tiny muted">Everything runs locally with Python 3.8+ and no installs. No AWS account, credentials or real client data are needed.</p></div>' +
    X.body + '</div>';
}
function viewSettings() {
  const themes = [['light', 'Light'], ['warm', 'Warm (low glare)'], ['dark', 'Dark']];
  return '<div class="page"><h1>Settings and progress</h1>' +
    '<div class="card"><h3>Reading comfort</h3><div class="row"><span class="small muted">Theme</span>' + themes.map(t => '<button class="btn sm ' + (S.theme === t[0] ? 'on' : 'ghost') + '" data-act="theme" data-v="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
    '<div class="row" style="margin-top:.6rem"><label class="small muted" for="fs">Text size</label><input id="fs" type="range" min="15" max="24" step="1" value="' + S.font + '" data-font aria-label="Text size"><b data-fontval>' + S.font + 'px</b></div>' +
    '<div class="row" style="margin-top:.6rem"><label class="row small"><input type="checkbox" class="check" data-wrap' + (S.wrap ? ' checked' : '') + '> Wrap long code lines (easier on a phone)</label></div></div>' +
    '<div class="card"><h3>Study day</h3><p class="small">The app works out the day from today’s date (18–22 December 2026). Override it if you shift your schedule.</p><select data-dayov aria-label="Study day"><option value="0">Automatic from date</option>' + [1, 2, 3, 4, 5].map(d => '<option value="' + d + '"' + (S.dayOverride === d ? ' selected' : '') + '>Day ' + d + '</option>').join('') + '</select></div>' +
    '<div class="card"><h3>Save, move or restore progress</h3><p class="small">Progress saves automatically in this browser' + (storageOK ? '.' : '. <b>Saving is blocked here</b>, so export before closing.') + ' Export a JSON file to back up or move between phone and laptop.</p><div class="row"><button class="btn" data-act="export">Export progress (JSON)</button><button class="btn ghost" data-act="import">Import progress</button><input type="file" accept="application/json,.json" data-import hidden><button class="btn bad sm" data-act="reset">Reset all progress</button></div></div>' +
    '<div class="card"><h3>Code runtimes</h3><p class="small"><b>SQL:</b> sql.js 1.17.0 (SQLite compiled to WebAssembly) is embedded in this file and works offline. <button class="btn ghost sm" data-act="sql-test">Test SQL engine</button> <span class="small" data-sqltest></span></p><p class="small"><b>Python:</b> Pyodide ' + PYODIDE_BASE.match(/v[\d.]+/)[0] + ' loads from jsDelivr the first time you run Python (about 10 MB; your browser caches it). Without internet, use the generated local test scripts. <button class="btn ghost sm" data-act="py-load">Load Python now</button></p><div class="status" data-py-status>' + esc(pyStatusText()[0]) + '</div></div>' +
    '<div class="card"><h3>About this file</h3><p class="small">Built ' + esc(G.built || '') + '. Third-party code: sql.js (MIT licence, notice embedded in the page source). All shipment, employee and customer data is fictional.</p></div></div>';
}

/* ======================================================================
   Router, navigation, actions
   ====================================================================== */
let SKIP_SCROLL = false;
let ROUTING = false;
const ROUTES = { '': viewHome, home: viewHome, plan: viewPlan, day: viewDay, lessons: viewLessons, lesson: viewLesson, ref: viewRef, ex1: viewEx1, ex2: viewEx2, practice: viewPractice,
  py: () => viewList('py'), sql: () => viewList('sql'), aws: () => viewList('aws'), prob: viewProblem, project: viewProject, quiz: viewQuiz, predict: viewPredict, flash: viewFlash,
  mock: viewMock, review: viewReview, notes: viewNotes, research: viewResearch, final: viewFinal, stretch: viewStretch, settings: viewSettings };
function route() {
  clearIntervals();
  const h = location.hash.replace(/^#\/?/, ''); const parts = h.split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
  const name = parts[0] || ''; const fn = ROUTES[name] || viewHome;
  let html; try { html = fn.apply(null, parts.slice(1)); } catch (e) { console.error(e); html = '<div class="page"><div class="callout bad">This page failed to render: ' + esc(e.message) + '. <a href="#/">Back to the dashboard</a>.</div></div>'; }
  const main = $('#main');
  const act = document.activeElement;
  if (act && act !== document.body && main.contains(act)) { ROUTING = true; act.blur(); ROUTING = false; } // fire pending change events first
  main.innerHTML = html; hydrate(main);
  POST.splice(0).forEach(f => { try { f(); } catch (e) { console.error(e); } });
  if (name && name !== 'settings') { S.last = h; save(); }
  renderNav(name, parts[1]); document.body.classList.remove('nav-open');
  if (!SKIP_SCROLL) window.scrollTo(0, 0); SKIP_SCROLL = false;
  const t = $('h1', main); document.title = (t ? t.textContent + ' · ' : '') + 'Five Days to Project Readiness';
}
function rerender() { if (ROUTING) { setTimeout(rerender, 0); return; } const y = window.scrollY; SKIP_SCROLL = true; route(); window.scrollTo(0, y); }
const NAV = [
  ['Start', [['', 'Dashboard'], ['quiz/diag', 'Diagnostic (15 min)'], ['plan', 'Five-day plan']]],
  ['Days', [1, 2, 3, 4, 5].map(d => ['day/' + d, 'Day ' + d + ' · ' + COURSE.plan.days[d].short])],
  ['Learn', [['lessons', 'All lessons'], ['ref', 'Java ↔ Python reference'], ['ex1', 'Special 1: array mutation'], ['ex2', 'Special 2: LEFT JOIN trap'], ['stretch', 'Stretch topics (P2)']]],
  ['Practice', [['practice', 'Practice hub'], ['py', 'Python problems'], ['sql', 'SQL problems'], ['aws', 'AWS scenarios'], ['predict', 'Predict the output'], ['flash', 'Flashcards'], ['project', 'Mini-project']]],
  ['Assess', [['quiz/exit1', 'Exit tests'], ['mock/A', 'Mock interview'], ['final', 'Final prep & self-intro']]],
  ['Me', [['review', 'Revision queue'], ['notes', 'Notes & bookmarks'], ['research', 'Research & sources'], ['settings', 'Settings & export']]]
];
function renderNav(name, arg) {
  const cur = name + (arg ? '/' + arg : '');
  const due = dueMistakes().length;
  $('#side').innerHTML = NAV.map(g => '<h6>' + g[0] + '</h6>' + g[1].map(([href, t]) => {
    let dot = '';
    if (href.indexOf('day/') === 0) { const d = +href.slice(4); const bl = planDay(d); dot = '<span class="dot ' + (bl.length && bl.every(b => S.done['blk:' + b.id]) ? 'done' : '') + '"></span>'; }
    const active = cur === href || (href === '' && name === '') || (href === 'quiz/exit1' && name === 'quiz' && /^exit/.test(arg || '')) || (name === 'prob' && P[arg] && href === P[arg].kind);
    return '<a href="#/' + href + '" class="' + (active ? 'active' : '') + '">' + dot + '<span>' + esc(t) + (href === 'review' && due ? ' <span class="chip bad">' + due + '</span>' : '') + '</span></a>';
  }).join('')).join('');
  const cd = Math.min(5, Math.max(1, currentDay()));
  $('#bottomnav').innerHTML = [['', ICON.home, 'Home'], ['day/' + cd, ICON.today, 'Today'], ['practice', ICON.practice, 'Practice'], ['review', ICON.review, 'Review' + (due ? ' (' + due + ')' : '')]].map(([href, ico, t]) => '<a href="#/' + href + '" class="' + (cur === href || (href === '' && name === '') ? 'active' : '') + '"><span class="ico" aria-hidden="true">' + ico + '</span>' + t + '</a>').join('') + '<button data-act="nav-open" aria-label="Open menu"><span class="ico" aria-hidden="true">' + ICON.menu + '</span>Menu</button>';
}
function updateNavCounts() { const h = location.hash.replace(/^#\/?/, '').split('/'); renderNav(h[0] || '', h[1]); }
function renderBanner() { const b = $('#banner'); if (b) { b.hidden = storageOK; b.textContent = 'Progress cannot be saved in this browser (private mode or storage blocked). Use Settings → Export to keep a copy.'; } }
function applyPrefs() {
  document.documentElement.setAttribute('data-theme', S.theme);
  document.documentElement.style.setProperty('--fs', S.font + 'px');
  document.body.classList.toggle('wrap', !!S.wrap);
  const fv = $('[data-fontval]'); if (fv) fv.textContent = S.font + 'px';
}

const ACTS = {
  copy: el => copyText(CODES[+el.dataset.code]).then(ok => toast(ok ? 'Copied to clipboard' : 'Copy blocked: long-press to select instead')),
  'nav-open': () => document.body.classList.add('nav-open'),
  'nav-close': () => document.body.classList.remove('nav-open'),
  theme: el => { S.theme = el.dataset.v || ({ light: 'warm', warm: 'dark', dark: 'light' })[S.theme] || 'light'; applyPrefs(); save(); if (location.hash.indexOf('#/settings') === 0) rerender(); },
  'font-up': () => { S.font = Math.min(24, S.font + 1); applyPrefs(); save(); toast('Text size ' + S.font + 'px'); },
  'font-down': () => { S.font = Math.max(15, S.font - 1); applyPrefs(); save(); toast('Text size ' + S.font + 'px'); },
  next: (el, e) => { const n = nextAction(); if (location.hash === n.href) rerender(); else location.hash = n.href; },
  done: el => { const id = el.dataset.id; if (S.done[id]) delete S.done[id]; else S.done[id] = Date.now(); save(); $$('[data-act="done"][data-id="' + id + '"]').forEach(b => { b.className = 'btn sm ' + (S.done[id] ? 'ok' : 'ghost'); b.textContent = S.done[id] ? '✓ Completed' : 'Mark complete'; }); toast(S.done[id] ? 'Marked complete' : 'Marked not complete'); updateNavCounts(); },
  mark: el => { const id = el.dataset.id; S.marks[id] = !S.marks[id]; save(); $$('[data-act="mark"][data-id="' + id + '"]').forEach(b => { b.classList.toggle('on', S.marks[id]); b.innerHTML = S.marks[id] ? ICON.star(true) + ' Bookmarked' : ICON.star(false) + ' Bookmark'; }); },
  hint: el => { const id = el.dataset.id, max = +el.dataset.max; const n = Math.min(max, (S.hints[id] || 0) + 1); S.hints[id] = n; save();
    $$('[data-hint-of="' + id + '"]').forEach(h => { if (+h.dataset.h < n) h.classList.remove('hidden'); }); el.textContent = n >= max ? 'No more hints' : 'Show hint ' + (n + 1) + ' of ' + max; el.disabled = n >= max; },
  'opt-exam': el => {
    const quiz = el.dataset.quiz, qid = el.dataset.qid, i = +el.dataset.i;
    if (quiz.indexOf('mock') === 0) { if (!S.mockRun) return; S.mockRun.ans[qid] = i; save(); }
    else { const r = RUN[quiz]; if (!r || r.submitted) return; r.answers[qid] = i; const c = $('[data-answered]'); if (c) c.textContent = Object.keys(r.answers).length; }
    $$('[data-qid="' + qid + '"][data-act="opt-exam"]').forEach(b => b.classList.toggle('sel', +b.dataset.i === i));
  },
  'opt-instant': el => {
    const ctx = el.dataset.ctx, qid = el.dataset.qid, i = +el.dataset.i; INSTANT[ctx] = INSTANT[ctx] || {};
    if (INSTANT[ctx][qid] != null) return; INSTANT[ctx][qid] = i;
    const q = QIDX[qid].q; const box = el.closest('.q');
    $$('.opt', box).forEach(b => { const k = +b.dataset.i; b.classList.toggle('right', k === q.answer); b.classList.toggle('wrong', k === i && k !== q.answer); });
    const ex = $('[data-exp]', box); ex.innerHTML = instantExplain(q, i); ex.classList.remove('hidden'); hydrate(ex);
    const src = QIDX[qid].quiz; const Z = COURSE.quizzes[src];
    if (i === q.answer) { if (ctx === 'review' || (S.mistakes['q:' + qid] && !S.mistakes['q:' + qid].resolved && S.mistakes['q:' + qid].due <= todayISO())) resolveMistake('q:' + qid); }
    else addMistake('q:' + qid, { kind: 'mcq', ref: qid, title: stripTags(q.q).slice(0, 90), subj: q.subj || (Z && Z.subj), tag: q.tag });
    if (ctx !== 'review' && Z && Z.mode === 'instant') {
      const st = INSTANT[ctx]; const n = Object.keys(st).length; const right = Z.questions.filter(x => st[x.id] === x.answer).length;
      const sc = $('[data-instant-score="' + ctx + '"]'); if (sc) sc.textContent = right + ' correct · ' + n + ' / ' + Z.questions.length + ' answered';
      if (n === Z.questions.length) { S.quiz[ctx] = { at: Date.now(), score: right, total: n, done: true }; save(); toast('Set complete: ' + right + ' / ' + n); }
    }
  },
  'instant-reset': el => { delete INSTANT[el.dataset.q]; rerender(); },
  'quiz-start': el => { startQuiz(el.dataset.q); route(); },
  'quiz-submit': el => { const q = el.dataset.q, r = RUN[q], Z = COURSE.quizzes[q]; const left = Z.questions.length - Object.keys(r.answers).length; if (left && !confirm(left + ' question(s) unanswered. Submit anyway?')) return; submitQuiz(q); },
  'quiz-retake': el => { startQuiz(el.dataset.q); route(); },
  'quiz-last': el => { RUN['_view_' + el.dataset.q] = true; rerender(); },
  rate: el => { const k = el.dataset.key, v = el.dataset.v; S.rate[k] = v; if (v === 'got') resolveMistake('k:' + k); else addMistake('k:' + k, { kind: 'check', ref: k, title: 'Interview question: ' + (L[k] ? L[k].title : k), subj: L[k] && L[k].subj, tag: L[k] && (L[k].tags || [])[0] }); save();
    $$('[data-rate-group="' + k + '"] .btn').forEach(b => { b.classList.toggle('on', b.dataset.v === v); b.classList.toggle('ghost', b.dataset.v !== v); }); },
  'ed-reset': el => { const id = el.dataset.ed; const cfg = EDITORS[id]; delete S.code[id]; save(); const ta = $('textarea[data-code-id="' + id + '"]'); if (ta) ta.value = cfg.starter || ''; const o = $('[data-out="' + id + '"]'); if (o) o.innerHTML = ''; },
  'py-copy': el => copyText(edValue(el.dataset.ed)).then(ok => toast(ok ? 'Copied' : 'Copy blocked')),
  'py-local': el => copyText(localTestScript(el.dataset.ed)).then(ok => toast(ok ? 'Local test script copied. Paste it into a .py file and run it.' : 'Copy blocked')),
  'py-run': async el => {
    const id = el.dataset.ed, out = $('[data-out="' + id + '"]'); out.innerHTML = '<div class="status">Running… (the first run downloads the Python runtime)</div>';
    try { const r = await pyRun(edValue(id)); out.innerHTML = r.ok ? ('<div class="out-label">Output</div><div class="out">' + (r.out ? esc(r.out) : '<span class="muted">(no output)</span>') + '</div>' + (r.result && r.result.error ? '<div class="out err">' + esc(r.result.error) + '</div>' : '')) : '<div class="out err">' + esc(r.error) + '</div>'; }
    catch (e) { out.innerHTML = runtimeFallbackHTML(id); }
  },
  'py-check': async el => {
    const id = el.dataset.ed, cfg = EDITORS[id], out = $('[data-out="' + id + '"]'); out.innerHTML = '<div class="status">Running ' + cfg.tests.length + ' tests…</div>';
    try {
      const r = await pyRun(edValue(id), { tests: cfg.tests, fn: cfg.fn });
      if (!r.ok) { out.innerHTML = '<div class="out err">' + esc(r.error) + '</div>'; return; }
      const res = r.result; if (res.error) { out.innerHTML = '<div class="out err">' + esc(res.error) + '</div>'; return; }
      const all = res.tests.length && res.tests.every(t => t.ok);
      out.innerHTML = (r.out ? '<div class="out-label">Printed output</div><div class="out">' + esc(r.out) + '</div>' : '') + testsHTML(res, cfg.fn) + (all ? '<div class="callout ok"><b>All tests pass.</b> Now explain the time and space complexity out loud.</div>' : '');
      if (all) { markSolved(cfg.solvedKey, 'tests'); toast('All tests passed'); }
    } catch (e) { out.innerHTML = runtimeFallbackHTML(id); }
  },
  'sql-run': el => runSqlEditor(el.dataset.ed),
  'sql-check': async el => {
    const id = el.dataset.ed, cfg = EDITORS[id], out = $('[data-out="' + id + '"]'); const setup = setupFor(cfg);
    const mine = await execSQL(setup, edValue(id), cfg.verify), ref = await execSQL(setup, cfg.solution, cfg.verify);
    if (!mine.ok) { out.innerHTML = '<div class="out err">SQL error: ' + esc(mine.error) + '</div>'; return; }
    const c = compareResults(mine.last, ref.last, cfg.ordered);
    out.innerHTML = '<div class="callout ' + (c.ok ? 'ok' : 'bad') + '">' + c.msg + '</div><div class="out-label">Your result' + (cfg.verify ? ' (table after your statement)' : '') + '</div>' + resultTable(mine.last);
    if (c.ok) { markSolved(cfg.solvedKey, 'tests'); toast('Correct'); }
  },
  'sql-schema': async el => {
    const id = el.dataset.ed, box = $('[data-schema="' + id + '"]'); if (!box.classList.contains('hidden')) { box.classList.add('hidden'); return; }
    const r = await execSQL(setupFor(EDITORS[id]), "SELECT name, sql FROM sqlite_master WHERE type = 'table' ORDER BY name;");
    box.innerHTML = r.ok ? r.last.values.map(v => code('sql', v[1] + ';')).join('') : '<div class="out err">' + esc(r.error) + '</div>'; hydrate(box); box.classList.remove('hidden');
  },
  selfmark: el => { const id = el.dataset.id, v = el.dataset.v;
    if (v === 'failed') { delete S.solved[id]; const p = P[id]; addMistake('p:' + id, { kind: 'problem', ref: id, title: p ? p.title : id, subj: p ? p.kind : '', tag: p ? (p.tags || [])[0] : '' }); toast('Added to tomorrow’s retest'); }
    else { markSolved(id, v); toast('Recorded'); }
    save(); rerender(); },
  ptimer: el => {
    const id = el.dataset.id, min = +el.dataset.min, disp = $('[data-timer="' + id + '"]');
    if (el._run) { clearInterval(el._run); el._run = null; el.textContent = 'Restart timer'; return; }
    const end = Date.now() + min * 60000; el.textContent = 'Stop timer';
    const tick = () => { const left = Math.max(0, Math.round((end - Date.now()) / 1000)); disp.textContent = pad(Math.floor(left / 60)) + ':' + pad(left % 60); disp.classList.toggle('low', left < 60); if (!left) { clearInterval(el._run); el._run = null; el.textContent = 'Restart timer'; toast('Time is up. Take a hint or keep going, then record the outcome.'); } };
    tick(); el._run = every(1000, tick);
  },
  'scen-score': el => { const id = el.dataset.id; const p = P[id]; const ticks = p.rubric.map((r, k) => { const c = $('[data-scr="' + id + '"][data-k="' + k + '"]'); return !!(c && c.checked); }); const score = ticks.filter(Boolean).length / ticks.length;
    S.scen[id] = { ticks, score, at: Date.now() }; if (score >= 0.7) { S.solved[id] = { at: Date.now(), how: 'self' }; resolveMistake('p:' + id); } else { delete S.solved[id]; addMistake('p:' + id, { kind: 'scenario', ref: id, title: p.title, subj: 'aws', tag: (p.tags || [])[0] }); }
    save(); toast('Score saved: ' + Math.round(score * 100) + '%' + (score >= 0.7 ? '' : ' (added to retest queue)')); rerender(); },
  'flash-deck': el => { FL.deck = el.dataset.v; FL.order = null; FL.flipped = false; if (location.hash !== '#/flash') location.hash = '#/flash'; else rerender(); },
  'flash-flip': () => { FL.flipped = !FL.flipped; const c = $('.flash-card'); if (c) c.classList.toggle('flipped', FL.flipped); },
  'flash-rate': el => {
    const id = FL.order[FL.i]; const v = el.dataset.v; const f = S.flash[id] || { box: 0 }; const c = COURSE.flashcards.find(x => x.id === id);
    if (v === 'again') { f.box = 0; f.due = todayISO(); addMistake('f:' + id, { kind: 'flash', ref: id, title: stripTags(c.f).slice(0, 90), subj: c.subj, tag: c.tag }); }
    else { f.box = Math.min(4, f.box + (v === 'easy' ? 2 : 1)); f.due = addDays(todayISO(), [1, 1, 2, 3, 4][f.box]); resolveMistake('f:' + id); }
    S.flash[id] = f; save(); FL.flipped = false;
    if (FL.deck === 'due' || FL.deck === 'again') FL.order = null; else FL.i = (FL.i + 1) % FL.order.length;
    rerender();
  },
  'mock-start': el => { const set = el.dataset.set; if (S.mockRun && S.mockRun.set !== set && !confirm('Another mock is in progress. Abandon it?')) return; S.mockRun = { set, start: Date.now(), ans: {} }; delete S.mock[set]; mockItems(set).forEach(it => { delete S.code['mk-' + set + '-' + it.id]; }); save(); location.hash = '#/mock/' + set; route(); },
  'mock-submit': el => { const set = el.dataset.set; if (!confirm('Submit the whole interview? Answers will be revealed and graded.')) return; S.mock[set] = { at: Date.now(), ans: S.mockRun.ans, auto: {}, detail: {}, self: {}, graded: false, secs: Math.round((Date.now() - S.mockRun.start) / 1000) }; S.mockRun = null; save(); route(); },
  'mock-final': el => { const set = el.dataset.set; const M = COURSE.mock[set]; const areas = mockScores(set); S.mock[set].scores = areas; S.mock[set].final = Date.now(); S.done['mock' + set] = Date.now();
    mockItems(set).forEach(it => { const R0 = S.mock[set]; let full = it.type === 'mcq' ? R0.ans[it.id] === it.answer : it.type === 'verbal' ? (R0.self[it.id] || []).filter(Boolean).length >= it.rubric.length * 0.7 : (R0.auto[it.id] != null ? R0.auto[it.id] >= 3 : (R0.self[it.id] || []).filter(Boolean).length >= it.rubric.length * 0.7);
      if (it.type === 'mcq') { if (full) resolveMistake('q:' + it.id); else addMistake('q:' + it.id, { kind: 'mcq', ref: it.id, title: stripTags(it.q).slice(0, 90), subj: it.subj, tag: it.tag }); }
      else if (!full) addMistake('m:' + set + it.id, { kind: 'mock', ref: it.id, href: '#/mock/' + set, title: 'Mock ' + set + ': ' + stripTags(it.q).slice(0, 80), subj: it.subj, tag: it.tag }); else resolveMistake('m:' + set + it.id); });
    save(); toast('Scores saved. Misses added to the revision queue.'); rerender(); },
  'mock-redo': el => { const set = el.dataset.set; if (!confirm('Clear your answers and scores for set ' + set + '?')) return; delete S.mock[set]; save(); rerender(); },
  export: () => { download('lilly-crash-course-progress-' + todayISO() + '.json', JSON.stringify(S, null, 1), 'application/json'); toast('Progress exported'); },
  import: () => { const f = $('[data-import]'); if (f) f.click(); },
  reset: () => { if (!confirm('Delete ALL progress, notes and scores from this browser? Export first if unsure.')) return; S = defaults(); save(true); applyPrefs(); location.hash = '#/'; route(); toast('Progress reset'); },
  dl: el => { const f = el.dataset.file; const t = (G.files || {})[f]; if (t == null) { toast('File missing'); return; } download(f, t, f.endsWith('.csv') ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8'); },
  'expand-all': () => $$('#main details.step').forEach(d => { d.open = true; }),
  'collapse-all': () => $$('#main details.step').forEach(d => { d.open = false; }),
  'py-load': () => { pyEnsure().then(() => toast('Python runtime ready')).catch(() => toast('Python runtime could not load')); },
  'sql-test': async () => { const box = $('[data-sqltest]'); try { const r = await execSQL('', 'SELECT sqlite_version();'); box.textContent = r.ok ? '✓ SQLite ' + r.last.values[0][0] + ' running offline' : '✗ ' + r.error; } catch (e) { box.textContent = '✗ ' + e.message; } },
  'ref-cat': el => { $$('[data-act="ref-cat"]').forEach(b => { b.classList.toggle('on', b === el); b.classList.toggle('ghost', b !== el); }); filterRef(el.dataset.v, ($('[data-refsearch]') || {}).value || ''); },
  'project-run': async el => {
    const out = $('[data-out="project-run"]'); out.innerHTML = '<div class="status">Loading Python and running the pipeline twice, then the reports…</div>';
    const files = {}; ['shipments.csv', 'pipeline.py', 'reports.py', 'reports.sql'].forEach(f => { files[f] = G.files[f]; });
    const codeRun = 'import sys, logging\nsys.path.insert(0, ".")\nlogging.basicConfig(level=logging.INFO, format="%(levelname)-7s %(message)s", stream=sys.stdout, force=True)\nimport pipeline, reports\nprint("$ python pipeline.py shipments.csv --db helix.db")\npipeline.main(["shipments.csv", "--db", "helix.db"])\nprint("\\n$ python pipeline.py shipments.csv --db helix.db   # second run")\npipeline.main(["shipments.csv", "--db", "helix.db"])\nprint("\\n$ python pipeline.py shipments.csv --db demo_fail.db --simulate-failure")\npipeline.main(["shipments.csv", "--db", "demo_fail.db", "--simulate-failure"])\nprint("\\n$ python reports.py helix.db")\nreports.main("helix.db", "reports.sql")\n';
    try { const r = await pyRun(codeRun, { files, timeout: 60000 }); out.innerHTML = r.ok ? '<div class="out">' + esc(r.out) + '</div>' + (r.result && r.result.error ? '<div class="out err">' + esc(r.result.error) + '</div>' : '<div class="callout ok">This output came from really running pipeline.py in your browser. Compare it with expected_output.txt.</div>') : '<div class="out err">' + esc(r.error) + '</div>'; }
    catch (e) { out.innerHTML = runtimeFallbackHTML('project'); }
  }
};
function testsHTML(result, fn) {
  const t = result.tests || []; const pass = t.filter(x => x.ok).length;
  return '<div class="out-label">' + pass + ' / ' + t.length + ' tests passed</div><div class="tblwrap">' + t.map((x, i) =>
    '<div class="testrow ' + (x.ok ? 'pass' : 'fail') + '"><span class="mark">' + (x.ok ? '✓' : '✗') + '</span><span>' + esc((fn || 'f') + '(' + x.args + ')') + '<br>expected ' + esc(x.exp) + (x.ok ? '' : '<br>got ' + esc(x.got)) + '</span></div>').join('') + '</div>';
}
function filterRef(cat, q) {
  q = q.trim().toLowerCase(); let shown = 0;
  $$('[data-ref]').forEach(r => { const ok = (!cat || r.dataset.cat === cat) && (!q || r.dataset.text.indexOf(q) >= 0); r.classList.toggle('hidden', !ok); if (ok) shown++; });
  const e = $('[data-refempty]'); if (e) e.hidden = shown > 0;
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  e.preventDefault();
  const f = ACTS[el.dataset.act]; if (f) f(el, e);
});
document.addEventListener('keydown', e => {
  const ta = e.target;
  if (ta.matches && ta.matches('textarea.editor')) {
    if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart, en = ta.selectionEnd; ta.value = ta.value.slice(0, s) + '    ' + ta.value.slice(en); ta.selectionStart = ta.selectionEnd = s + 4; ta.dispatchEvent(new Event('input', { bubbles: true })); }
    else if (e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
      const s = ta.selectionStart; const lineStart = ta.value.lastIndexOf('\n', s - 1) + 1; const line = ta.value.slice(lineStart, s); let ind = line.match(/^\s*/)[0];
      if (/:\s*$/.test(line)) ind += '    ';
      e.preventDefault(); ta.value = ta.value.slice(0, s) + '\n' + ind + ta.value.slice(ta.selectionEnd); ta.selectionStart = ta.selectionEnd = s + 1 + ind.length; ta.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return;
  }
  if (e.key === ' ' && location.hash === '#/flash' && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(ta.tagName)) { e.preventDefault(); ACTS['flash-flip'](); }
  if (e.key === 'Escape') document.body.classList.remove('nav-open');
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.codeId) { S.code[t.dataset.codeId] = t.value; save(); }
  else if (t.dataset.note != null) { S.notes[t.dataset.note] = t.value; save(); }
  else if (t.dataset.font != null) { S.font = +t.value; applyPrefs(); save(); }
  else if (t.dataset.refsearch != null) { const on = $('[data-act="ref-cat"].on'); filterRef(on ? on.dataset.v : '', t.value); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.blk) { if (t.checked) S.done['blk:' + t.dataset.blk] = Date.now(); else delete S.done['blk:' + t.dataset.blk]; save(); updateNavCounts(); toast(t.checked ? 'Block done' : 'Block reopened'); }
  else if (t.dataset.hours) { const v = Math.max(0, Math.min(14, Number(t.value))); if (Number.isFinite(v)) { S.hours[t.dataset.hours] = v; save(); rerender(); } }
  else if (t.dataset.wrap != null) { S.wrap = t.checked; applyPrefs(); save(); }
  else if (t.dataset.dayov != null) { S.dayOverride = +t.value; save(); rerender(); }
  else if (t.dataset.mrub) { const [set, id, k] = t.dataset.mrub.split('|'); const R0 = S.mock[set]; R0.self[id] = R0.self[id] || []; R0.self[id][+k] = t.checked; save(); rerender(); }
  else if (t.dataset.import != null && t.files && t.files[0]) {
    const rd = new FileReader();
    rd.onload = () => { try { const obj = JSON.parse(rd.result); if (!obj || obj.v !== 1 || typeof obj.done !== 'object') throw new Error('not a progress file from this course'); if (!confirm('Replace current progress with the imported file?')) return; S = Object.assign(defaults(), obj); save(true); applyPrefs(); route(); toast('Progress imported'); } catch (err) { alert('Import failed: ' + err.message); } };
    rd.readAsText(t.files[0]); t.value = '';
  }
});
window.addEventListener('hashchange', route);

/* ----- start ----- */
applyPrefs(); renderBanner();
if (!location.hash && S.last) { /* stay on dashboard; it offers “Resume” */ }
route();
