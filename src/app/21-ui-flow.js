/* The "do" screen: one action, Try another way, Stop, and the optional "What changed?" */
(function (ui) {
  var U = TAFB.util, ST = TAFB.store, E = TAFB.engine, esc = U.esc;
  var MAX_TRIES = 3;

  ui.start = function (base) {
    ui.flow = { base: base, shown: [], tries: 1, phase: 'card', note: '' };
    compute(false);
    ui.go('#do');
  };
  /* Start with a specific activity the reader chose. Constraints are reported, never hidden. */
  ui.startWith = function (id, base) {
    var a = U.A[id]; if (!a) return;
    base = base || { mode: 'pick', label: 'Your choice' };
    var ctx = ui.engineCtx(base);
    var reason = E.blocks(a, Object.assign({}, ctx, { mode: 'pick', excluded: [] }));
    ui.flow = { base: base, shown: [id], tries: 1, phase: 'card', note: reason ? 'Heads up: this ' + reason + ', based on your settings. You chose it, so here it is.' : '' };
    var later = null, f = base.s ? U.S[base.s] : base.e ? U.E[base.e] : null;
    if (f && f.l) later = { a: U.A[f.l[0]], text: f.l[1], script: base.s ? U.S[base.s].script : '' };
    var spec = null;
    if (base.s && base.e && U.S[base.s].vars) U.S[base.s].vars.forEach(function (v) { if (!spec && v.e === base.e && v.f[0] === id) spec = { label: v.label, text: v.f[1], why: v.why }; });
    [base.s && U.S[base.s], base.e && U.E[base.e]].filter(Boolean).forEach(function (x) {
      ['f', 'fb', 'joy'].forEach(function (k) { if (!spec && x[k] && x[k][0] === id) spec = { label: x.name || x.t, text: x[k][1] }; });
    });
    ui.flow.res = { a: a, specific: spec, why: a.why, later: later, dir: base.dir || (f && f.dir) || 'calm' };
    ui.go('#do');
  };
  function compute(another) {
    var fl = ui.flow, ctx = ui.engineCtx(fl.base);
    if (fl.base.mode === 'surprise') ctx.rand = Math.random();
    var res = E.recommend(ctx, fl.shown, another);
    if (res.a) fl.shown.push(res.a.id);
    fl.res = res;
  }
  ui.recompute = function () { if (!ui.flow) return; ui.flow.shown = []; ui.flow.tries = 1; ui.flow.phase = 'card'; compute(false); };

  function forLabel(b) {
    if (b.label) return b.label;
    if (b.mode === 'now') return 'Help me now';
    if (b.mode === 'lift') return 'Give me a lift';
    if (b.mode === 'surprise') return 'Surprise me';
    if (b.s) return U.S[b.s].t;
    if (b.e) return U.E[b.e].name + (b.e2 ? ' + ' + U.E[b.e2].name : '');
    if (b.d) return 'I\u2019d like to feel: ' + U.D[b.d].name;
    return 'For now';
  }
  function expSelect(current, act) {
    var h = '<select data-act="' + act + '" aria-label="Choose a second feeling"><option value="">Choose\u2026</option>';
    TAFB.families.forEach(function (f) {
      h += '<optgroup label="' + esc(f.name) + '">';
      TAFB.experiences.filter(function (e) { return e.fam === f.id; }).forEach(function (e) {
        h += '<option value="' + e.id + '"' + (e.id === current ? ' selected' : '') + '>' + esc(e.name) + '</option>';
      });
      h += '</optgroup>';
    });
    return h + '</select>';
  }

  ui.viewDo = function () {
    var fl = ui.flow;
    if (!fl) return null;
    var b = fl.base, res = fl.res, h = '<div class="do">';
    var dir = (res && res.dir) || 'calm';
    ui.setDir(dir);
    h += '<div class="do-top"><a class="back" href="#now"><span class="chev" aria-hidden="true"></span>Now</a><p class="for">' + esc(forLabel(b)) + '</p>' +
      '<button type="button" class="btn-stop" data-act="stop">Stop</button></div>';
    if (res.driving) {
      return h + '<section class="card"><h1 tabindex="-1">Please come back when you\u2019ve safely stopped</h1>' +
        '<p>Don\u2019t use this guide while driving or operating machinery. When you are safely stopped, open it again.</p>' +
        '<p>If it is an emergency, stop when it is safe and call <a href="tel:112">112</a>.</p>' +
        '<p><button type="button" class="btn" data-act="ctx" data-k="place" data-v="driving">I\u2019ve stopped: show me something</button></p></section></div>';
    }
    var e = b.e && U.E[b.e];
    if (e && e.safety === 'urgent') h += ui.safetyHTML('urgent');
    if (b.cue && U.C[b.cue] && U.C[b.cue].safety === 'chest') h += ui.safetyHTML('chest');
    else if ((e && e.safety === 'physical') || (b.cue && U.C[b.cue] && U.C[b.cue].safety === 'physical')) h += ui.safetyHTML('physical');
    if (b.match) h += '<p class="match">' + b.match + '</p>';
    if (res.empty) {
      h += '<section class="card"><h1 tabindex="-1">Nothing fits every setting right now</h1>';
      if (res.exhausted) h += '<p>You have seen every option that fits. That\u2019s okay. You can stop here, rest, or change a setting.</p>';
      if (res.fallback) h += '<p>The smallest safe step that fits: <strong>' + esc(res.fallback.t) + '</strong></p><ol class="steps">' + res.fallback.s.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>';
      if (res.adjust.length) h += '<p>You could allow:</p><div class="chips">' + res.adjust.map(function (x) {
        return '<button type="button" class="chip" data-act="relax" data-k="' + x.key + '">' + esc(x.label) + '</button>';
      }).join('') + '</div>';
      h += '<p><a href="#help">Support options</a></p></section></div>';
      return h;
    }
    if (fl.note) h += '<p class="note" role="status">' + esc(fl.note) + '</p>';
    if (res.usualBlocked && fl.phase === 'card' && fl.tries === 1) {
      h += '<p class="note">The usual first move here, \u201c' + esc(res.usualBlocked.a.t) + '\u201d, ' + esc(res.usualBlocked.reason) + ', so here is one that fits your settings.</p>';
    }
    h += ui.horizon(dir, true);
    h += ui.cardHTML(res);
    h += phaseHTML(fl);
    if (fl.phase === 'card') {
      if (b.more && b.more.length) {
        h += '<div class="morelike"><h2 class="label">' + (b.s && !b.e ? 'How does it feel? Pick one to tailor the first move' : b.s ? 'Or does it feel more like' : 'Not quite? It might be more like') + '</h2><div class="chips">' + b.more.map(function (id) {
          return '<button type="button" class="chip" data-act="switch-e" data-id="' + id + '">' + esc(U.E[id].name) + '</button>';
        }).join('') + '</div></div>';
      }
      h += ui.laterHTML(res.later);
      if (b.e && b.mode !== 'now') h += '<details class="second"><summary>Add a second feeling</summary><p class="small">Mixed feelings are common. The guide will consider both.</p>' + expSelect(b.e2, 'second') + '</details>';
      h += '<details class="refine-wrap"><summary>Adjust for where I am</summary>' + ui.refineHTML() + '</details>';
    }
    return h + '</div>';
  };

  function phaseHTML(fl) {
    var a = fl.res.a, b = fl.base, fav = ST.isFav(a.id, b.e, b.s);
    if (fl.phase === 'card') {
      return '<div class="do-bar" role="group" aria-label="What next"><button type="button" class="btn" data-act="done">Done</button>' +
        '<button type="button" class="btn-ghost" data-act="another">Try another way</button>' +
        '<button type="button" class="btn-ghost fav" data-act="fav" aria-pressed="' + fav + '">' + (fav ? 'Saved' : 'Save') + '</button></div>';
    }
    if (fl.phase === 'feedback') {
      var opts = [['lighter', 'Lighter'], ['steadier', 'Steadier'], ['energy', 'More energy'], ['same', 'Same'], ['worse', 'Worse'], ['skip', 'Skip']];
      return '<section class="feedback" aria-labelledby="fb-h"><h2 id="fb-h" tabindex="-1">What changed? <span class="opt">Optional</span></h2><div class="fb-grid">' +
        opts.map(function (o) { return '<button type="button" class="chip fb-' + o[0] + '" data-act="fb" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></section>';
    }
    return afterHTML(fl);
  }

  function gentlest(ctx, not) {
    var order = ['hands-rest', 'turn-down', 'warm-hold', 'kind-words', 'feet-anchor'];
    for (var i = 0; i < order.length; i++) {
      var a = U.A[order[i]];
      if (a.id !== not && !E.blocks(a, Object.assign({}, ctx, { mode: 'pick' }))) return a;
    }
    return null;
  }
  function afterHTML(fl) {
    var o = fl.outcome, res = fl.res, h = '<section class="after" aria-live="polite">';
    if (o === 'good') {
      h += '<h2 tabindex="-1">Good. Let it be.</h2><p>There\u2019s no need to check again whether you feel better. Go back to your day when you\u2019re ready.</p>' +
        '<p><button type="button" class="btn" data-act="home">Back to my day</button></p>';
      if (!ST.isFav(res.a.id, fl.base.e, fl.base.s)) h += '<p><button type="button" class="btn-ghost" data-act="fav">Save this for next time</button></p>';
      h += ui.laterHTML(res.later);
    } else if (o === 'worse') {
      var g = gentlest(ui.engineCtx(fl.base), res.a.id);
      h += '<h2 tabindex="-1">Let\u2019s stop that one</h2><p>It won\u2019t be suggested again in this session. Nothing more is needed from you right now.</p>';
      if (g) h += '<p>If you want something gentler: <button type="button" class="btn-ghost" data-act="pick" data-id="' + g.id + '">' + esc(g.t) + '</button></p>';
      h += ui.safetyHTML('support') + '<p><button type="button" class="btn" data-act="home">Back to Now</button></p>';
    } else if (o === 'pause') {
      h += '<h2 tabindex="-1">Nothing has shifted yet, and that\u2019s okay</h2><p>Some feelings take time to ease. You don\u2019t have to keep trying things. Would one of these help?</p><div class="chips">' +
        '<button type="button" class="chip" data-act="redirect" data-v="rest">Rest</button><button type="button" class="chip" data-act="redirect" data-v="connect">Company</button>' +
        '<button type="button" class="chip" data-act="redirect" data-v="unstuck">A practical step</button><button type="button" class="chip" data-act="home">Stop for now</button></div>' + ui.safetyHTML('support');
    }
    return h + '</section>';
  }

  ui.act = ui.act || {};
  ui.act.done = function () { ui.flow.phase = 'feedback'; ui.render(true, '#fb-h'); };
  ui.act.another = function () {
    var fl = ui.flow; fl.tries++;
    if (fl.tries > MAX_TRIES + 2) { fl.phase = 'after'; fl.outcome = 'pause'; ui.render(true); return; }
    fl.note = ''; compute(true); fl.phase = 'card'; ui.render(true, '#card-h');
  };
  ui.act.fb = function (el) {
    var v = el.getAttribute('data-v'), fl = ui.flow, a = fl.res.a;
    if (v === 'skip') { ui.act.home(); return; }
    ST.record(a.id, v);
    if (v === 'worse') { ui.excluded.push(a.id); fl.phase = 'after'; fl.outcome = 'worse'; }
    else if (v === 'same') {
      if (fl.tries >= MAX_TRIES) { fl.phase = 'after'; fl.outcome = 'pause'; }
      else { fl.tries++; compute(true); fl.phase = 'card'; fl.note = 'Same is useful to know. Here is a different kind of thing.'; if (fl.res.empty) { fl.phase = 'after'; fl.outcome = 'pause'; } }
    } else { fl.phase = 'after'; fl.outcome = 'good'; }
    ui.render(true, fl.phase === 'card' ? '#card-h' : '.after h2');
  };
  ui.act.redirect = function (el) {
    var v = el.getAttribute('data-v'), b = { mode: 'dir', label: v === 'rest' ? 'Rest' : v === 'connect' ? 'Company' : 'A practical step' };
    if (v === 'rest') b.d = 'rested'; else ui.ctx.dir = v;
    ui.start(b);
  };
  ui.act.stop = function () { ui.flow = null; ui.note = 'Stopped. That\u2019s completely fine.'; ui.go('#now'); };
  ui.act.home = function () { ui.flow = null; ui.note = ''; ui.go('#now'); };
  ui.act.fav = function (el) {
    var fl = ui.flow, on = ST.toggleFav(fl.res.a.id, fl.base.e, fl.base.s);
    ui.announce(on ? 'Saved to My Kit.' : 'Removed from My Kit.');
    if (el) { el.setAttribute('aria-pressed', String(on)); if (el.classList.contains('fav')) el.textContent = on ? 'Saved' : 'Save'; else el.remove(); }
  };
  ui.act.pick = function (el) { ui.startWith(el.getAttribute('data-id'), ui.flow ? ui.flow.base : null); };
  ui.act['switch-e'] = function (el) {
    var id = el.getAttribute('data-id'), b = ui.flow.base, more = (b.more || []).filter(function (x) { return x !== id; });
    if (b.e) more.unshift(b.e);
    if (b.s) { ui.start({ mode: 'sit', s: b.s, e: id, more: more, match: 'Feeling: <strong>' + esc(U.E[id].name) + '</strong>' }); return; }
    ui.start({ mode: 'exp', e: id, more: more.slice(0, 6), match: 'Showing: <strong>' + esc(U.E[id].name) + '</strong>' });
  };
  ui.act.second = function (el) { var b = ui.flow.base; b.e2 = el.value || null; ui.recompute(); ui.render(true, '#card-h'); };
  ui.act.relax = function (el) {
    var k = el.getAttribute('data-k');
    if (k === 'time' || k === 'place' || k === 'company') ui.ctx[k] = null; else delete ui.ctx.limits[k];
    ui.recompute(); ui.render(true);
  };
})(TAFB.ui);
