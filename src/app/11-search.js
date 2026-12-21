/* Local search. Runs on this device only; the query is never stored. */
TAFB.search = (function () {
  var U = TAFB.util, T = TAFB;
  var STOP = U.words('i im i\u2019m am a an the to of in on at for and or but my me is it its so just really very feel feeling feels like with about been be was this that what why how do does dont not no');
  function norm(s) {
    return (s || '').toLowerCase().replace(/[\u2018\u2019']/g, '').replace(/[^a-z0-9\u0900-\u097f\s-]/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function tokens(s) { return norm(s).split(' ').filter(function (w) { return w && STOP.indexOf(w) === -1; }); }
  var docs = [];
  T.experiences.forEach(function (e) {
    docs.push({ type: 'e', id: e.id, name: e.name, key: (e.name + ',' + e.aka).split(',').map(norm).filter(Boolean),
      text: norm([e.name, e.aka, e.n, e.t, e.u].join(' ')) });
  });
  T.situations.forEach(function (s) {
    docs.push({ type: 's', id: s.id, name: s.t, key: [norm(s.t)], text: norm([s.t, s.ctx, s.cue].join(' ')) });
  });
  T.activities.forEach(function (a) {
    docs.push({ type: 'a', id: a.id, name: a.t, key: [norm(a.t)], text: norm([a.t, a.s.join(' '), a.rem].join(' ')) });
  });
  T.desires.forEach(function (d) { docs.push({ type: 'd', id: d.id, name: d.name, key: [norm(d.name)], text: norm(d.name) }); });
  T.cues.forEach(function (c) { docs.push({ type: 'c', id: c.id, name: c.name, key: [norm(c.name)], text: norm(c.name) }); });
  var byKey = {}; docs.forEach(function (d) { byKey[d.type + ':' + d.id] = d; });

  function run(q) {
    var nq = norm(q), qt = tokens(q), scores = {}, why = {}, help = false, lift = false;
    if (!nq) return { items: [], help: false, lift: false };
    function add(k, v, reason) { scores[k] = (scores[k] || 0) + v; if (!why[k]) why[k] = reason; }
    T.phrases.forEach(function (p) {
      var np = norm(p.p);
      if ((' ' + nq + ' ').indexOf(' ' + np + ' ') !== -1) {
        U.words(p.t).forEach(function (t, i) {
          if (t === 'help') help = true; else if (t === 'lift') lift = true; else add(t, 24 - i * 4, '\u201c' + p.p + '\u201d');
        });
      }
    });
    docs.forEach(function (d) {
      var k = d.type + ':' + d.id;
      d.key.forEach(function (kp) {
        if (!kp) return;
        if (kp === nq) add(k, 12, '\u201c' + kp + '\u201d');
        else if (kp.length > 3 && (' ' + nq + ' ').indexOf(' ' + kp + ' ') !== -1) add(k, 8, '\u201c' + kp + '\u201d');
        else if (nq.length > 3 && kp.indexOf(nq) !== -1) add(k, 6, '\u201c' + kp + '\u201d');
      });
      if (qt.length) {
        var hit = qt.filter(function (w) { return (' ' + d.text + ' ').indexOf(' ' + w + (w.length < 5 ? ' ' : '')) !== -1; });
        if (hit.length) add(k, hit.length * (hit.length === qt.length ? 2 : 1) + (d.type === 'e' ? 0.5 : 0), '\u201c' + hit.join(' ') + '\u201d');
      }
    });
    var items = Object.keys(scores).map(function (k) { return { key: k, doc: byKey[k], score: scores[k], why: why[k] }; })
      .filter(function (x) { return x.doc; })
      .sort(function (a, b) { return b.score - a.score; })
      .filter(function (x, i, arr) { return i === 0 || x.score >= Math.max(2, arr[0].score * 0.25); })
      .sort(function (a, b) { return b.score - a.score || a.doc.name.localeCompare(b.doc.name); });
    return { items: items.slice(0, 12), help: help, lift: lift };
  }
  return { run: run, norm: norm };
})();
