/* Small helpers shared by the engine and the interface. No DOM use here. */
TAFB.util = (function () {
  var T = TAFB;
  function idx(list) { var m = {}; list.forEach(function (x) { m[x.id] = x; }); return m; }
  var U = {};
  U.A = idx(T.activities); U.E = idx(T.experiences); U.S = idx(T.situations);
  U.M = idx(T.methods); U.SRC = idx(T.sources); U.F = idx(T.families); U.G = idx(T.groups);
  U.D = idx(T.desires); U.C = idx(T.cues); U.Q = idx(T.quick); U.L = idx(T.loops); U.DIR = idx(T.directions);
  U.words = function (s) { return (s || '').split(/\s+/).filter(Boolean); };
  U.has = function (s, x) { return U.words(s).indexOf(x) !== -1; };
  U.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  /* Turn "(webb2012)" or "(a; b)" into links to the in-page notes. Only known ids are linked. */
  U.refs = function (html) {
    return html.replace(/\(([a-z0-9]+(?:;\s*[a-z0-9]+)*)\)/g, function (m, inner) {
      var ids = inner.split(/;\s*/);
      if (!ids.every(function (i) { return U.SRC[i]; })) return m;
      return '(' + ids.map(function (i) {
        return '<a class="ref" href="#note/' + i + '">' + U.esc(U.SRC[i].short) + '</a>';
      }).join('; ') + ')';
    });
  };
  U.refIds = function (text) {
    var out = [], re = /\(([a-z0-9]+(?:;\s*[a-z0-9]+)*)\)/g, m;
    while ((m = re.exec(text || ''))) m[1].split(/;\s*/).forEach(function (i) { if (U.SRC[i] && out.indexOf(i) === -1) out.push(i); });
    return out;
  };
  U.dur = function (a) {
    var lo = a.d[0], hi = a.d[1];
    function f(s) { return s < 60 ? s + ' sec' : Math.round(s / 60) + ' min'; }
    if (hi <= 60) return lo + '\u2013' + hi + ' sec';
    if (lo < 60) return f(lo) + ' to ' + f(hi);
    return Math.round(lo / 60) + '\u2013' + Math.round(hi / 60) + ' min';
  };
  /* Plain-language tags describing what an activity needs. */
  U.traits = function (a) {
    var r = a.req || {}, t = [];
    t.push(r.sound || r.speak ? (r.speak ? 'speaking' : 'sound') : 'silent');
    if (!r.move || r.move < 2) t.push(r.stand ? 'standing' : 'can be done seated');
    else t.push('moving');
    if (!r.screen) t.push('no screen');
    if (r.write) t.push('pen or notes');
    if (r.breath) t.push('breath focus');
    if (r.other) t.push('another person');
    if (a.disc) t.push('discreet');
    if (a.en === 'low') t.push('low energy');
    return t;
  };
  U.supportOf = function (a) { var m = U.M[a.m]; return m ? m.support : 'uncertain'; };
  U.count = function () {
    var srcs = T.sources;
    return {
      sources: srcs.length,
      research: srcs.filter(function (s) { return s.group === 'research'; }).length,
      official: srcs.filter(function (s) { return s.group !== 'research'; }).length,
      full: srcs.filter(function (s) { return /^Full text/.test(s.access); }).length,
      abstract: srcs.filter(function (s) { return /^Abstract/.test(s.access); }).length,
      page: srcs.filter(function (s) { return /^Official page/.test(s.access); }).length,
      experiences: T.experiences.length, families: T.families.length, situations: T.situations.length,
      activities: T.activities.length, groups: T.groups.length,
      enjoy: T.activities.filter(function (a) { return a.joy; }).length
    };
  };
  return U;
})();
