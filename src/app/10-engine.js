/* Matching engine: transparent rules over the embedded data. No DOM use, so it can be tested in Node.
   1. Hard constraints (safety, access, time, place, exclusions) are never overridden.
   2. Fit: direction, energy, intensity, need, control.  3. Evidence and preference nudge the order. */
TAFB.engine = (function () {
  var U = TAFB.util, ACTS = TAFB.activities;
  var TIME = { '20s': 20, '1m': 60, '3m': 180, '5m': 300, '10m': 600, '20m': 1200 };
  var PLACE = { work: 'w', home: 'h', transit: 't', outdoors: 'o', bed: 'b' };
  var LIMIT_LABEL = { cantMove: 'can\u2019t move much', noSound: 'no sound', noWriting: 'no writing', noBreath: 'no breath focus', noCall: 'no one to call', tooTired: 'too tired to think' };
  function r(a, k) { return (a.req && a.req[k]) || 0; }

  function focusOf(ctx) {
    return { e: ctx.e ? U.E[ctx.e] : null, e2: ctx.e2 ? U.E[ctx.e2] : null, s: ctx.s ? U.S[ctx.s] : null, d: ctx.d ? U.D[ctx.d] : null };
  }
  function avoidList(f) {
    var out = [];
    [f.e, f.e2].forEach(function (x) { if (x && x.avoid) out = out.concat(U.words(x.avoid)); });
    return out;
  }
  function direction(ctx, f) {
    if (ctx.dir) return ctx.dir;
    if (f.d) return f.d.dir;
    if (ctx.mode === 'lift' || ctx.mode === 'surprise') return 'joy';
    if (f.e) return f.e.dir;
    if (f.s && f.s.feel) { var e = U.E[U.words(f.s.feel)[0]]; if (e) return e.dir; }
    return 'calm';
  }
  function crowded(ctx) { return ctx.company === 'people' || ctx.place === 'transit'; }
  /* Some activities only make sense in particular moments ("only" tokens: f family, e feeling, s situation,
     d desired feeling, p place, n night, m direction). Readers can still choose them directly. */
  function fitsMoment(a, ctx, f, dir) {
    if (!a.only) return true;
    return U.words(a.only).some(function (t) {
      var k = t.slice(0, 1), v = t.slice(2);
      if (k === 'f') return (f.e && f.e.fam === v) || (f.e2 && f.e2.fam === v);
      if (k === 'e') return ctx.e === v || ctx.e2 === v;
      if (k === 's') return ctx.s === v;
      if (k === 'd') return ctx.d === v;
      if (k === 'p') return ctx.place === v;
      if (k === 'n') return !!ctx.night;
      if (k === 'm') return dir === v;
      return false;
    });
  }

  /* Returns a reason string if the activity must not be suggested, otherwise null. */
  function blocks(a, ctx, f, dir) {
    var L = ctx.limits || {};
    if (ctx.excluded && ctx.excluded.indexOf(a.id) !== -1) return 'you stopped it earlier';
    if (ctx.mode === 'now' && !a.hn) return 'not one of the quick, silent Help-me-now steps';
    if ((ctx.mode === 'lift' || ctx.mode === 'surprise') && !a.joy) return 'not one of the enjoyable activities';
    var budget = TIME[ctx.time];
    if (budget && a.d[0] > budget) return 'takes longer than ' + ctx.time.replace('s', ' seconds').replace('m', ' min');
    if (L.cantMove && r(a, 'move') >= 2) return 'needs more movement';
    if (L.noSound && (r(a, 'sound') || r(a, 'speak'))) return 'needs sound or speaking aloud';
    if (L.noWriting && r(a, 'write')) return 'needs writing';
    if (L.noBreath && r(a, 'breath')) return 'uses breath focus';
    if (L.noCall && r(a, 'other')) return 'needs another person';
    if (L.tooTired && r(a, 'think') >= 2) return 'needs more thinking';
    if (ctx.place && PLACE[ctx.place] && a.pl.indexOf(PLACE[ctx.place]) === -1) return 'doesn\u2019t suit ' + (ctx.place === 'transit' ? 'public transport' : ctx.place === 'bed' ? 'bed' : 'this place');
    if (crowded(ctx) && !a.disc) return 'isn\u2019t discreet around people';
    if (crowded(ctx) && r(a, 'private')) return 'needs privacy';
    if (ctx.place === 'transit' && r(a, 'stand')) return 'needs you to stand up or leave';
    if (a.kit && !ctx.kitHas) return 'your kit is empty';
    if (avoidList(f).indexOf(a.id) !== -1) return 'not suggested first for this feeling';
    if (ctx.mode !== 'pick' && !fitsMoment(a, ctx, f, dir || direction(ctx, f))) return 'is meant for a different kind of moment';
    return null;
  }

  function score(a, ctx, f, dir) {
    var s = 0, L = ctx.limits || {}, budget = TIME[ctx.time];
    var focus = f.s || f.e, both = f.s && f.e;
    if (f.s && f.s.vars && ctx.e) {
      f.s.vars.forEach(function (v) { if (v.e === ctx.e && v.f[0] === a.id) s += 7; });
    }
    if (focus && focus.f && focus.f[0] === a.id) s += both ? 3 : 6;
    if (focus && focus.fb && focus.fb[0] === a.id) s += both ? 2 : 4;
    if (both && f.e.f[0] === a.id) s += 5;
    if (both && f.e.fb[0] === a.id) s += 4;
    if (f.s && f.s.joy && f.s.joy[0] === a.id && dir === 'joy') s += 4;
    if (f.e2 && f.e2.f[0] === a.id) s += 3;
    if (f.d) { var i = U.words(f.d.acts).indexOf(a.id); if (i !== -1) s += 5 - i * 0.3; }
    if (TAFB.defaults && TAFB.defaults[ctx.mode] === a.id) s += 3;
    if (a.kit && ctx.kitHas && (ctx.mode === 'lift' || dir === 'joy')) s += 4;
    if (U.has(a.dirs, dir)) s += 3;
    if (dir === 'joy' && a.joy) s += 1.5;
    if (dir === 'calm' && a.ar === 'down') s += 1;
    if (dir === 'energy' && a.ar === 'up') s += 1;
    var need = U.words((f.e && f.e.nd) || '').concat(U.words((f.e2 && f.e2.nd) || ''));
    var hits = U.words(a.meets).filter(function (m) { return need.indexOf(m) !== -1; }).length;
    s += Math.min(hits, 2) * 1.2;
    if (ctx.energy === 'drained') { s += a.en === 'low' ? 1.5 : -1.5; if (r(a, 'move') >= 2) s -= 1.5; }
    if (ctx.energy === 'restless' && (a.ar === 'down' || r(a, 'move') >= 1)) s += 0.8;
    if (ctx.intensity === 'high') { if (r(a, 'think') >= 2) s -= 2.5; if (a.g === 'settle') s += 1; }
    var simple = ctx.intensity === 'high' || L.tooTired || (ctx.energy === 'drained' && L.cantMove) ||
      (ctx.mode === 'unknown' && (ctx.energy === 'drained' || L.cantMove));
    if (simple) { if (r(a, 'think') === 0 && r(a, 'move') <= 1) s += 3; else if (r(a, 'think') >= 1) s -= 1.5; }
    if (L.tooTired && r(a, 'think') >= 1) s -= 0.8;
    if (focus && focus.solv && a.out === 'change') s += 0.5;
    if (budget && budget >= 600 && a.d[1] >= budget * 0.5) s += 1;
    if (!budget && a.d[0] > 300) s -= 1;
    if (ctx.night) { if (a.pl.indexOf('b') !== -1) s += 1; if (a.ar === 'up') s -= 1; if (r(a, 'screen')) s -= 1; }
    var sup = U.supportOf(a);
    s += sup === 'consistent' ? 0.4 : sup === 'promising' ? 0.25 : 0;
    if (ctx.favs && ctx.favs.indexOf(a.id) !== -1) s += 1;
    var h = ctx.history && ctx.history[a.id];
    if (h) { if (h.worse) s -= 3; if (h.helped) s += 0.5 * Math.min(h.helped, 3); }
    s -= r(a, 'think') * 0.15;
    return s;
  }

  function kindOf(a, ctx) { return (ctx.mode === 'lift' || ctx.mode === 'surprise') ? a.m : a.g; }

  /* Instruction specific to the focus, if this activity is its first move or fallback. */
  function specific(a, ctx, f) {
    if (f.s && f.s.vars && ctx.e) {
      for (var i = 0; i < f.s.vars.length; i++) { var v = f.s.vars[i]; if (v.e === ctx.e && v.f[0] === a.id) return { label: v.label, text: v.f[1], why: v.why }; }
    }
    var list = [f.s, f.e, f.e2].filter(Boolean);
    for (var j = 0; j < list.length; j++) {
      var x = list[j], name = x.name || x.t;
      if (x.f && x.f[0] === a.id) return { label: name, text: x.f[1] };
      if (x.fb && x.fb[0] === a.id) return { label: name, text: x.fb[1] };
      if (x.joy && x.joy[0] === a.id) return { label: name, text: x.joy[1] };
    }
    return null;
  }

  function adjustable(ctx) {
    var out = [];
    if (ctx.time) out.push({ key: 'time', label: 'a longer time than ' + ctx.time });
    Object.keys(ctx.limits || {}).forEach(function (k) { if (ctx.limits[k]) out.push({ key: k, label: LIMIT_LABEL[k] }); });
    if (ctx.place) out.push({ key: 'place', label: 'the place setting' });
    if (ctx.company === 'people') out.push({ key: 'company', label: 'around people' });
    return out;
  }

  /* Main entry point. shown: ids already offered in this chain. another: prefer a different kind. */
  function recommend(ctx, shown, another) {
    shown = shown || [];
    if (ctx.place === 'driving') return { driving: true };
    var f = focusOf(ctx), dir = direction(ctx, f), blocked = [], ok = [];
    ACTS.forEach(function (a, i) {
      var why = blocks(a, ctx, f, dir);
      if (why) blocked.push({ a: a, reason: why });
      else ok.push({ a: a, s: score(a, ctx, f, dir), i: i });
    });
    var focus = f.s || f.e;
    var usual = focus && focus.f ? U.A[focus.f[0]] : null;
    var usualBlocked = usual ? blocked.filter(function (b) { return b.a === usual; })[0] : null;
    var pool = ok.filter(function (x) { return shown.indexOf(x.a.id) === -1; });
    if (!pool.length) {
      var smallest = U.A['hands-rest'], sb = blocks(smallest, ctx, f, dir);
      return { empty: true, dir: dir, adjust: adjustable(ctx), fallback: sb ? null : smallest, exhausted: ok.length > 0 };
    }
    if (another && shown.length) {
      var kinds = shown.map(function (id) { return kindOf(U.A[id], ctx); });
      var planned = [f.e && f.e.fb[0], f.s && f.s.fb[0]].filter(Boolean);
      var diff = pool.filter(function (x) { return kinds.indexOf(kindOf(x.a, ctx)) === -1 || planned.indexOf(x.a.id) !== -1; });
      if (diff.length) pool = diff;
    }
    if (ctx.mode === 'surprise') {
      var pick = pool[Math.floor((ctx.rand != null ? ctx.rand : Math.random()) * pool.length)];
      return result(pick.a, ctx, f, dir, usualBlocked);
    }
    pool.sort(function (x, y) { return y.s - x.s || x.i - y.i; });
    return result(pool[0].a, ctx, f, dir, usualBlocked, pool[0].s);
  }

  function result(a, ctx, f, dir, usualBlocked, s) {
    var later = null, focus = f.s || f.e;
    if (focus && focus.l) later = { a: U.A[focus.l[0]], text: focus.l[1], script: f.s && f.s.script };
    return { a: a, dir: dir, score: s, specific: specific(a, ctx, f), why: a.why, later: later,
      usualBlocked: usualBlocked && usualBlocked.a !== a ? usualBlocked : null };
  }

  /* Every option that passes the constraints, in order. Used by tests and the "all options" list. */
  function rank(ctx) {
    var f = focusOf(ctx), dir = direction(ctx, f);
    return ACTS.map(function (a, i) { return { a: a, b: blocks(a, ctx, f, dir), s: score(a, ctx, f, dir), i: i }; })
      .filter(function (x) { return !x.b; }).sort(function (x, y) { return y.s - x.s || x.i - y.i; }).map(function (x) { return x.a; });
  }

  return { recommend: recommend, rank: rank, blocks: function (a, ctx) { return blocks(a, ctx, focusOf(ctx)); }, TIME: TIME, LIMIT_LABEL: LIMIT_LABEL };
})();
