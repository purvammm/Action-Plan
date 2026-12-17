/* Content helpers. Shared by every content file and by the test extractor. */
const COURSE = {
  lessons: [], pyProblems: [], sqlProblems: [], awsScenarios: [], quizzes: {}, flashcards: [],
  reference: [], mock: {}, dbs: {}, traceSpecs: {}, plan: null, research: null, final: null,
  project: null, tagLabels: {}, predictChecks: [], _reg: []
};

function dedent(s) {
  s = String(s).replace(/^[ \t]*\n/, '').replace(/\n[ \t]*$/, '');
  const lines = s.split('\n');
  let min = Infinity;
  for (const l of lines) if (l.trim()) min = Math.min(min, l.match(/^ */)[0].length);
  if (!isFinite(min)) min = 0;
  return lines.map(l => l.slice(min)).join('\n');
}
/* R`...` = raw multi-line string with common indentation removed (backslashes stay literal). */
const R = (s, ...v) => dedent(String.raw(s, ...v));
function escHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function code(lang, src, title) {
  return '<pre class="src" data-lang="' + lang + '"' + (title ? ' data-title="' + escHtml(title) + '"' : '') + '>' + escHtml(src) + '</pre>';
}
const tagFor = lang => (s, ...v) => code(lang, dedent(String.raw(s, ...v)));
const PY = tagFor('python'), JAVA = tagFor('java'), SQL = tagFor('sql'), SH = tagFor('bash'), TXT = tagFor('text'), JSN = tagFor('json');
function JP(java, py) {
  return '<div class="jp"><div><div class="jp-h">Java</div>' + code('java', dedent(java)) +
    '</div><div><div class="jp-h">Python</div>' + code('python', dedent(py)) + '</div></div>';
}
function UL(items) { return '<ul>' + items.map(i => '<li>' + i + '</li>').join('') + '</ul>'; }
function OL(items) { return '<ol>' + items.map(i => '<li>' + i + '</li>').join('') + '</ol>'; }
function CALL(kind, html) { return '<div class="callout ' + kind + '">' + html + '</div>'; }
function TABLE(head, rows, cls) {
  return '<div class="tblwrap"><table class="tbl ' + (cls || '') + '"><thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') +
    '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
}
function reg(s) { COURSE._reg.push(s); return COURSE._reg.length - 1; }
/* Live SQL runner bound to a named database (COURSE.dbs[db]). */
function SQLRUN(db, query, opts) {
  opts = opts || {};
  COURSE._runs = COURSE._runs || [];
  COURSE._runs.push({ db: db, q: dedent(query), expectError: !!opts.expectError });
  return '<div data-sqlrun="' + reg(dedent(query)) + '" data-db="' + db + '"' + (opts.part ? ' data-part="' + opts.part + '"' : '') +
    (opts.title ? ' data-title="' + escHtml(opts.title) + '"' : '') + '></div>';
}
/* Step-through visualisation of real Python execution, generated at build time. */
function TRACE(id) { return '<div data-trace="' + id + '"></div>'; }
function WIDGET(name, arg) { return '<div data-widget="' + name + '"' + (arg ? ' data-arg="' + arg + '"' : '') + '></div>'; }
