/* Explore: search, the atlas, situations, activities, comparisons and catch-it-early loops. */
(function (ui) {
  var U = TAFB.util, ST = TAFB.store, esc = U.esc;
  var TABS = [['feelings', 'Feelings'], ['situations', 'Situations'], ['activities', 'Activities'], ['compare', 'Compare'], ['early', 'Catch it early']];
  ui.filters = {};
  var FILTERS = [['silent', 'Silent'], ['screen', 'No screen'], ['seated', 'Seated'], ['short', 'Under 1 min'], ['low', 'Low energy'], ['joy', 'Enjoyable'], ['people', 'Around people']];
  function passes(a) {
    var f = ui.filters, r = a.req || {};
    if (f.silent && (r.sound || r.speak)) return false;
    if (f.screen && r.screen) return false;
    if (f.seated && (r.move >= 2 || r.stand)) return false;
    if (f.short && a.d[0] > 60) return false;
    if (f.low && a.en !== 'low') return false;
    if (f.joy && !a.joy) return false;
    if (f.people && (!a.disc || r.private)) return false;
    return true;
  }
  function actRow(a) {
    return '<li><a class="row" href="#a/' + a.id + '"><span class="row-t">' + esc(a.t) + '</span><span class="row-s">' + esc(U.dur(a)) + ' \u00b7 ' +
      esc(TAFB.supportLabels[U.supportOf(a)].name) + ' \u00b7 ' + esc(TAFB.fitLabels[a.fit].name) + (a.play ? ' \u00b7 Play' : '') + '</span></a></li>';
  }
  ui.viewExplore = function (sub) {
    sub = sub || 'feelings';
    var h = '<div class="explore"><h1 tabindex="-1">Explore</h1>';
    h += '<form class="search" role="search" data-act="search-form" autocomplete="off"><label for="q">Search feelings, situations or everyday phrases</label>' +
      '<div class="search-row"><input id="q" type="search" enterkeyhint="search" placeholder="e.g. left on read, mood off, bas thak gaya" value="' + esc(ui.lastQuery || '') + '">' +
      '<button type="submit" class="btn">Search</button></div><p class="small">Matching happens on this device. Your words are never saved.</p></form>';
    h += '<div id="results" aria-live="polite">' + (ui.lastQuery ? resultsHTML(ui.lastQuery) : '') + '</div>';
    h += '<nav class="tabs" aria-label="Explore sections">' + TABS.map(function (t) {
      return '<a href="#explore/' + t[0] + '"' + (t[0] === sub ? ' aria-current="page"' : '') + '>' + t[1] + '</a>';
    }).join('') + '</nav>';
    if (sub === 'feelings') {
      h += '<p class="lede">' + TAFB.experiences.length + ' experiences in ' + TAFB.families.length + ' families. Each one shows what you might notice, a first move, a different fallback and a later step.</p>';
      TAFB.families.forEach(function (f) {
        var list = TAFB.experiences.filter(function (e) { return e.fam === f.id; });
        h += '<details class="fam"><summary>' + esc(f.name) + ' <span class="count">' + list.length + '</span></summary><ul class="rows">' + list.map(function (e) {
          return '<li><a class="row" href="#e/' + e.id + '"><span class="row-t">' + esc(e.name) + '</span><span class="row-s">' + esc(e.n) + '</span></a></li>';
        }).join('') + '</ul></details>';
      });
    } else if (sub === 'situations') {
      h += '<p class="lede">' + TAFB.situations.length + ' situations. Some show how different feelings about the same event lead to different first moves.</p><ul class="rows">';
      TAFB.situations.forEach(function (s) { h += '<li><a class="row" href="#s/' + s.id + '"><span class="row-t">' + esc(s.t) + '</span><span class="row-s">' + esc(s.ctx) + '</span></a></li>'; });
      h += '</ul>';
    } else if (sub === 'activities') {
      h += '<p class="lede">' + TAFB.activities.length + ' activities in ' + TAFB.groups.length + ' groups. All are free.</p><div class="chips" role="group" aria-label="Filter activities">' +
        FILTERS.map(function (f) { return '<button type="button" class="chip" data-act="filter" data-k="' + f[0] + '" aria-pressed="' + !!ui.filters[f[0]] + '">' + f[1] + '</button>'; }).join('') + '</div>';
      var shownAny = false;
      TAFB.groups.forEach(function (g) {
        var list = TAFB.activities.filter(function (a) { return a.g === g.id && passes(a); });
        if (!list.length) return; shownAny = true;
        h += '<section class="grp"><h2>' + esc(g.name) + '</h2><p class="small">' + esc(g.blurb) + '</p><ul class="rows">' + list.map(actRow).join('') + '</ul></section>';
      });
      if (!shownAny) h += '<p class="note">No activity matches all of these filters. Try turning one off.</p>';
    } else if (sub === 'compare') {
      h += '<h2>Close neighbours</h2><p class="lede">Feelings that are easy to confuse. These are rough guides: use \u201cmight\u201d, not \u201cmust\u201d.</p>';
      TAFB.neighbours.forEach(function (n) {
        h += '<details class="pair"><summary>' + esc(n.head) + '</summary><p>' + esc(n.tell) + '</p><ul><li>' + esc(n.helpA) + ' <a href="#e/' + n.a + '">' + esc(U.E[n.a].name) + '</a></li><li>' +
          esc(n.helpB) + ' <a href="#e/' + n.b + '">' + esc(U.E[n.b].name) + '</a></li></ul>' + (n.ref ? '<p class="small">Source: ' + U.refs('(' + n.ref + ')') + '</p>' : '') + '</details>';
      });
      h += '<h2>Same event, different responses</h2><p class="lede">How you feel about what happened changes what helps first.</p>';
      TAFB.situations.filter(function (s) { return s.vars; }).forEach(function (s) { h += variantsHTML(s); });
    } else if (sub === 'early') {
      h += '<p class="lede">The same loop can be interrupted at different points. You don\u2019t have to catch it at the start; any point works.</p>';
      TAFB.loops.forEach(function (l) { h += loopHTML(l); });
    }
    return h + '</div>';
  };
  function variantsHTML(s, heading) {
    var h = '<section class="variants">' + (heading ? '<h2>' + esc(heading) + '</h2>' : '<h3>' + esc(s.t) + '</h3><p class="small">' + esc(s.ctx) + '</p>') + '<table><caption class="vh">Different feelings about ' + esc(s.t) + '</caption><thead><tr><th scope="col">If you feel</th><th scope="col">First move</th><th scope="col">Why</th></tr></thead><tbody>';
    s.vars.forEach(function (v) {
      h += '<tr><th scope="row">' + esc(v.label) + '</th><td><a href="#a/' + v.f[0] + '">' + esc(U.A[v.f[0]].t) + '</a><br><span class="small">' + esc(v.f[1]) + '</span><br>' +
        tryBtn(v.f[0], { mode: 'sit', s: s.id, e: v.e }, 'Try this') + '</td><td>' + esc(v.why) + '</td></tr>';
    });
    return h + '</tbody></table></section>';
  }
  function loopHTML(l) {
    var h = '<section class="loop"><h2>' + esc(l.t) + '</h2><ol class="loop-steps">';
    l.steps.forEach(function (st) {
      h += '<li><span class="stage">' + esc(st.s) + '</span><span class="what">' + esc(st.x) + '</span><span class="move">\u2192 ' + esc(st.m[1]) + ' <a href="#a/' + st.m[0] + '">' + esc(U.A[st.m[0]].t) + '</a></span></li>';
    });
    return h + '</ol><p class="small">Then move back into your day. You don\u2019t need to keep checking whether you feel happy yet.</p></section>';
  }
  ui.loopHTML = loopHTML;

  function resultsHTML(q) {
    var r = TAFB.search.run(q), h = '';
    if (r.help) h += ui.safetyHTML('urgent');
    if (r.lift) h += '<p><button type="button" class="btn" data-act="lift">Give me a lift</button></p>';
    if (!r.items.length) {
      return h + '<div class="empty"><p>No close match for \u201c' + esc(q) + '\u201d. Try a simpler word, such as \u201ctired\u201d or \u201cangry\u201d, or start from:</p><div class="chips">' +
        '<button type="button" class="chip" data-act="unknown">I can\u2019t name it</button><button type="button" class="chip" data-act="helpnow">Help me now</button>' +
        '<a class="chip chip-link" href="#explore/feelings">Browse feelings</a></div></div>';
    }
    var top = r.items[0], label = { e: 'Feeling', s: 'Situation', a: 'Activity', d: 'A feeling to reach', c: 'Body cue' };
    h += '<div class="best"><p class="small">Best match (matched ' + esc(top.why) + '). Not right? Pick another below.</p>' + resultLink(top, true) + '</div>';
    if (r.items.length > 1) h += '<ul class="rows">' + r.items.slice(1, 8).map(function (it) { return '<li>' + resultLink(it) + '</li>'; }).join('') + '</ul>';
    return h;
    function resultLink(it, big) {
      var d = it.doc, href = d.type === 'e' ? '#e/' + d.id : d.type === 's' ? '#s/' + d.id : d.type === 'a' ? '#a/' + d.id : null;
      var inner = '<span class="row-t">' + esc(d.name) + '</span><span class="row-s">' + label[d.type] + '</span>';
      if (href) return '<a class="row' + (big ? ' row-big' : '') + '" href="' + href + '">' + inner + '</a>';
      return '<button type="button" class="row' + (big ? ' row-big' : '') + '" data-act="' + (d.type === 'd' ? 'desire' : 'cue') + '" data-id="' + d.id + '">' + inner + '</button>';
    }
  }
  ui.act = ui.act || {};
  ui.act['search-form'] = function (el, ev) {
    if (ev) ev.preventDefault();
    var q = document.getElementById('q').value;
    ui.lastQuery = q;
    document.getElementById('results').innerHTML = q.trim() ? resultsHTML(q) : '';
  };
  ui.act.filter = function (el) { var k = el.getAttribute('data-k'); ui.filters[k] = !ui.filters[k]; ui.render(false); };

  /* ---------- Detail pages ---------- */
  function tryBtn(actId, base, label) {
    return '<button type="button" class="btn" data-act="try" data-id="' + actId + '" data-base="' + esc(JSON.stringify(base)) + '">' + esc(label || 'Try it now') + '</button>';
  }
  ui.viewExperience = function (id) {
    var e = U.E[id]; if (!e) return null;
    var base = { mode: 'exp', e: e.id }, f = U.A[e.f[0]], fb = U.A[e.fb[0]], l = U.A[e.l[0]];
    ui.setDir(e.dir);
    var h = '<div class="detail"><p class="kicker"><a href="#explore/feelings">' + esc(U.F[e.fam].name) + '</a></p><h1 tabindex="-1">' + esc(e.name) + '</h1>';
    if (e.safety === 'urgent') h += ui.safetyHTML('urgent'); else if (e.safety === 'physical') h += ui.safetyHTML('physical'); else if (e.safety === 'support') h += ui.safetyHTML('support');
    h += '<dl class="facts"><dt>What you might notice</dt><dd>' + esc(e.n) + '</dd><dt>A thought you might recognise</dt><dd>' + esc(e.t) + '</dd>' +
      '<dt>A common urge</dt><dd>' + esc(e.u) + '</dd><dt>What you may need</dt><dd>' + esc(e.need) + '</dd></dl>';
    h += '<section class="move first"><h2>First move</h2><p class="move-t">' + esc(f.t) + '</p><p>' + esc(e.f[1]) + '</p>' + tryBtn(f.id, base) + '</section>';
    h += '<section class="move"><h2>A different fallback</h2><p class="move-t">' + esc(fb.t) + '</p><p>' + esc(e.fb[1]) + '</p>' + tryBtn(fb.id, base, 'Try this instead') + '</section>';
    h += '<section class="move"><h2>What might make it worse</h2><p>' + esc(e.w) + '</p></section>';
    h += '<section class="move"><h2>Later, if the trigger is still there</h2><p>' + esc(e.l[1]) + '</p><p><a href="#a/' + l.id + '">' + esc(l.t) + '</a></p></section>';
    if (e.why) h += '<p class="small">' + U.refs(esc(e.why)) + '</p>';
    h += '<p><button type="button" class="btn-ghost" data-act="match-e" data-id="' + e.id + '">Find the best fit for where I am</button></p>';
    var kin = U.words(e.kin || '');
    if (kin.length) h += '<section><h2>Close neighbours</h2><p class="small">Not quite it? It might be closer to:</p><div class="chips">' + kin.map(function (k) { return '<a class="chip chip-link" href="#e/' + k + '">' + esc(U.E[k].name) + '</a>'; }).join('') + '</div></section>';
    var pair = TAFB.neighbours.filter(function (n) { return n.a === e.id || n.b === e.id; })[0];
    if (pair) h += '<p><a href="#explore/compare">Compare: ' + esc(pair.head) + '</a></p>';
    if (e.loop) h += ui.loopHTML(U.L[e.loop]);
    return h + '</div>';
  };
  ui.viewSituation = function (id) {
    var s = U.S[id]; if (!s) return null;
    var base = { mode: 'sit', s: s.id };
    var h = '<div class="detail"><p class="kicker"><a href="#explore/situations">Situation</a></p><h1 tabindex="-1">' + esc(s.t) + '</h1><p class="lede">' + esc(s.ctx) + '</p>';
    if (s.safety) h += '<aside class="safety" role="note"><p>' + esc(s.safety) + ' <a href="#help">Urgent help</a></p></aside>';
    h += '<dl class="facts"><dt>An early cue</dt><dd>' + esc(s.cue) + '</dd><dt>It might feel like</dt><dd>' + U.words(s.feel).map(function (x) { return '<a href="#e/' + x + '">' + esc(U.E[x].name) + '</a>'; }).join(', ') + '</dd></dl>' +
      '<p><button type="button" class="btn-ghost" data-act="sit" data-id="' + s.id + '">Find the best fit for where I am</button></p>';
    h += '<section class="move first"><h2>First move</h2><p class="move-t">' + esc(U.A[s.f[0]].t) + '</p><p>' + esc(s.f[1]) + '</p>' + tryBtn(s.f[0], base) + '</section>';
    h += '<section class="move"><h2>A different fallback</h2><p class="move-t">' + esc(U.A[s.fb[0]].t) + '</p><p>' + esc(s.fb[1]) + '</p>' + tryBtn(s.fb[0], base, 'Try this instead') + '</section>';
    if (s.joy) h += '<section class="move"><h2>Something enjoyable now</h2><p class="move-t">' + esc(U.A[s.joy[0]].t) + '</p><p>' + esc(s.joy[1]) + '</p>' + tryBtn(s.joy[0], base, 'Try this') + '</section>';
    h += '<section class="move"><h2>What might make it worse</h2><p>' + esc(s.w) + '</p></section>';
    h += ui.laterHTML({ a: U.A[s.l[0]], text: s.l[1], script: s.script });
    if (s.vars) h += variantsHTML(s, 'Same event, different feelings');
    if (s.loop) h += ui.loopHTML(U.L[s.loop]);
    return h + '</div>';
  };
  ui.viewActivity = function (id) {
    var a = U.A[id]; if (!a) return null;
    var m = U.M[a.m], fav = ST.isFav(a.id);
    ui.setDir(U.words(a.dirs)[0]);
    var h = '<div class="detail">' + ui.cardHTML({ a: a, why: a.why }, { noTimer: true });
    h += '<p class="actions"><button type="button" class="btn" data-act="try" data-id="' + a.id + '" data-base="{}">Use this now</button> ' +
      '<button type="button" class="btn-ghost" data-act="fav-a" data-id="' + a.id + '" aria-pressed="' + fav + '">' + (fav ? 'Saved' : 'Save to My Kit') + '</button></p>';
    h += '<section><h2>The evidence for this method</h2>' + ui.methodHTML(m) + '</section>';
    var used = TAFB.experiences.filter(function (e) { return e.f[0] === a.id || e.fb[0] === a.id; });
    if (used.length) h += '<section><h2>Suggested for</h2><div class="chips">' + used.map(function (e) { return '<a class="chip chip-link" href="#e/' + e.id + '">' + esc(e.name) + '</a>'; }).join('') + '</div></section>';
    return h + '</div>';
  };
  ui.act.try = function (el) {
    var base = {}; try { base = JSON.parse(el.getAttribute('data-base') || '{}'); } catch (e) { base = {}; }
    if (!base.mode) base = { mode: 'pick', label: 'Your choice' };
    ui.startWith(el.getAttribute('data-id'), base);
  };
  ui.act['match-e'] = function (el) { ui.start({ mode: 'exp', e: el.getAttribute('data-id') }); };
  ui.act['fav-a'] = function (el) {
    var on = ST.toggleFav(el.getAttribute('data-id'));
    el.setAttribute('aria-pressed', String(on)); el.textContent = on ? 'Saved' : 'Save to My Kit';
    ui.announce(on ? 'Saved to My Kit.' : 'Removed from My Kit.');
  };
})(TAFB.ui);
