/* Research: "What we know", the instant-fix check, the evidence table and the notes. */
(function (ui) {
  var U = TAFB.util, esc = U.esc;
  function fill(t) {
    var c = U.count();
    return t.replace(/\{COUNT:(\w+)\}/g, function (m, k) { return c[k]; })
      .replace('{SEARCHED}', esc(TAFB.meta.searched)).replace('{VERIFIED}', esc(TAFB.support.verified))
      .replace('{SCREENED}', String(TAFB.meta.screened))
      .replace('{SUPPORT}', Object.keys(TAFB.supportLabels).map(function (k) { var l = TAFB.supportLabels[k]; return '<span class="lab lab-' + k + '">' + esc(l.name) + '</span> ' + esc(l.text); }).join(' '))
      .replace('{FIT}', Object.keys(TAFB.fitLabels).map(function (k) { var l = TAFB.fitLabels[k]; return '<span class="lab lab-fit">' + esc(l.name) + '</span> ' + esc(l.text); }).join(' '));
  }
  ui.methodHTML = function (m) {
    var sup = TAFB.supportLabels[m.support];
    var rows = [['Who was studied', m.who], ['Setting', m.setting], ['What was done, for how long', m.protocol], ['Compared with', m.comparison], ['Outcome', m.outcome],
      ['When it was measured', m.timing], ['Uncertainty', m.uncertain], ['Possible downside', m.downside], ['How this guide uses it', m.ours]];
    return '<div class="method"><p><span class="lab lab-' + m.support + '">' + esc(sup.name) + '</span> <strong>' + esc(m.name) + '</strong></p><dl class="mt">' +
      rows.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl>' +
      '<p class="small">Sources: ' + (m.refs.length ? m.refs.map(function (i) { return '<a class="ref" href="#note/' + i + '">' + esc(U.SRC[i].short) + '</a>'; }).join('; ') : 'none found; practical judgement') + '</p></div>';
  };
  ui.viewResearch = function (sub) {
    var c = U.count();
    var h = '<div class="research"><h1 tabindex="-1">What we know</h1><p class="lede">The evidence behind this guide, in short. Searched ' + esc(TAFB.meta.searched) + '. ' +
      c.sources + ' cited sources; ' + c.experiences + ' experiences, ' + c.situations + ' situations and ' + c.activities + ' activities.</p>';
    var toc = TAFB.research.map(function (r) { return [r.id, r.t]; }).concat([['claims', 'Popular quick fixes, checked'], ['table', 'Evidence table'], ['notes', 'Notes and sources']]);
    h += '<nav class="toc" aria-label="On this page"><ul>' + toc.map(function (t) { return '<li><a href="#research/' + t[0] + '">' + esc(t[1]) + '</a></li>'; }).join('') + '</ul></nav>';
    TAFB.research.forEach(function (r, i) {
      h += '<details id="r-' + r.id + '" class="rsec"' + (i < 2 ? ' open' : '') + '><summary><h2>' + esc(r.t) + '</h2></summary>';
      (r.p || []).forEach(function (p) { h += '<p>' + U.refs(fill(p)) + '</p>'; });
      if (r.list) h += '<dl class="when-list">' + r.list.map(function (x) { return '<dt>' + esc(x[0]) + '</dt><dd>' + U.refs(esc(x[1])) + '</dd>'; }).join('') + '</dl>';
      if (r.after) h += '<p>' + U.refs(esc(r.after)) + '</p>';
      h += '</details>';
    });
    h += '<details id="r-claims" class="rsec"><summary><h2>Popular quick fixes, checked</h2></summary>';
    TAFB.claims.forEach(function (cl) {
      h += '<details class="claim"><summary><span class="claim-n">' + esc(cl.name) + '</span> <span class="verdict">' + esc(cl.verdict) + '</span></summary><p class="small"><em>' + esc(cl.claim) + '</em></p>' +
        '<dl><dt>What it gets right</dt><dd>' + U.refs(esc(cl.right)) + '</dd><dt>What it gets wrong</dt><dd>' + U.refs(esc(cl.wrong)) + '</dd><dt>Limits</dt><dd>' + U.refs(esc(cl.limits)) + '</dd><dt>Safety</dt><dd>' + U.refs(esc(cl.safety)) + '</dd></dl>' +
        '<p class="small">Try instead: ' + cl.instead.map(function (i) { return '<a href="#a/' + i + '">' + esc(U.A[i].t) + '</a>'; }).join(' \u00b7 ') + '</p></details>';
    });
    h += '</details><details id="r-table" class="rsec"><summary><h2>Evidence table</h2></summary><p class="small">One row per method. The support label is for the method in general; each activity also shows whether its exact form was studied.</p>';
    TAFB.methods.forEach(function (m) { h += '<details class="mrow"><summary><span class="lab lab-' + m.support + '">' + esc(TAFB.supportLabels[m.support].name) + '</span> ' + esc(m.name) + '</summary>' + ui.methodHTML(m) + '</details>'; });
    h += '</details><details id="r-notes" class="rsec"><summary><h2>Notes and sources (' + c.sources + ')</h2></summary><p class="small">Links open the original source in your browser only when you tap them. \u201cAbstract only\u201d means the full paper was behind a paywall, so only its summary was read.</p><ol class="notes">';
    TAFB.sources.slice().sort(function (a, b) { return a.short.localeCompare(b.short); }).forEach(function (s) {
      h += '<li id="note-' + s.id + '" tabindex="-1"><p class="n-h"><strong>' + esc(s.authors) + ' (' + s.year + ').</strong> ' + esc(s.title) + '. <em>' + esc(s.venue) + '</em>.</p>' +
        '<p class="small">' + esc(s.type) + ' \u00b7 ' + esc(s.access) + '</p><p><strong>Supports:</strong> ' + esc(s.supports) + '</p><p><strong>Limitation:</strong> ' + esc(s.limits) + '</p>' +
        '<p class="small"><a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.url.replace(/^https:\/\//, '')) + '</a>' +
        (s.also ? s.also.map(function (x) { return ' \u00b7 <a href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">' + esc(x.label) + '</a>'; }).join('') : '') + '</p></li>';
    });
    h += '</ol></details></div>';
    return h;
  };
})(TAFB.ui);
