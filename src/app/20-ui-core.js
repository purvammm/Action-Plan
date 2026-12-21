/* Interface core: session context, horizon motif, refinements and the action card. */
TAFB.ui = (function () {
  var U = TAFB.util, ST = TAFB.store, esc = U.esc;
  var ui = {};
  /* Context for this session only. Never saved. */
  ui.ctx = { dir: null, time: null, intensity: null, energy: null, company: null, place: null, limits: {}, night: false, nightAsked: false };
  ui.flow = null;
  ui.note = '';

  ui.horizon = function (dir, small) {
    return '<svg class="horizon' + (small ? ' horizon-sm' : '') + '" data-dir="' + esc(dir || 'calm') + '" viewBox="0 0 320 120" aria-hidden="true" focusable="false">' +
      '<defs><clipPath id="sky' + (small ? 's' : '') + '"><path d="M0 0H320V93C250 72 70 72 0 93Z"/></clipPath></defs>' +
      '<g clip-path="url(#sky' + (small ? 's' : '') + ')"><g class="sun">' +
      '<path class="halo" d="M160 36c22 0 38 16 38 38s-16 38-38 38-38-16-38-38 16-38 38-38z"/>' +
      '<g class="rays"><path d="M160 20v-12M131 30l-7-9M189 30l7-9M112 52l-11-5M208 52l11-5M104 76h-12M216 76h12"/></g>' +
      '<path class="disc" d="M160 50c14.5-.4 25.6 10.8 25.4 24.6-.2 14.1-11.6 25.7-25.6 25.4-13.6-.3-24.7-11.4-24.6-25.1.1-13.9 10.8-24.5 24.8-24.9z"/>' +
      '</g></g>' +
      '<path class="path" d="M20 108C70 96 110 90 150 92"/>' +
      '<path class="line" d="M6 93C76 71 246 71 314 93"/><path class="line2" d="M40 106C110 94 210 94 280 106"/></svg>';
  };
  ui.setDir = function (dir) { document.documentElement.setAttribute('data-dir', dir || 'calm'); };

  /* ---------- Refinements ---------- */
  var OPTS = {
    time: [['20s', '20 sec'], ['1m', '1 min'], ['3m', '3 min'], ['5m', '5 min'], ['10m', '10 min'], ['20m', '20 min']],
    intensity: [['low', 'Low'], ['high', 'High']],
    energy: [['restless', 'Restless'], ['drained', 'Drained']],
    company: [['alone', 'Alone'], ['people', 'Around people']],
    place: [['work', 'Work'], ['home', 'Home'], ['transit', 'Bus or train (passenger)'], ['outdoors', 'Outdoors'], ['bed', 'In bed'], ['driving', 'Driving or operating machinery']]
  };
  var LIMITS = [['cantMove', 'Can\u2019t move much'], ['noSound', 'No sound'], ['noWriting', 'No writing'], ['noBreath', 'No breath focus'], ['noCall', 'No one to call'], ['tooTired', 'Too tired to think']];
  var LEGEND = { time: 'Time I have', intensity: 'How strong it is', energy: 'My energy', company: 'Who is around', place: 'Where I am' };
  ui.refineHTML = function (prefix) {
    var c = ui.ctx, h = '<div class="refine">';
    Object.keys(OPTS).forEach(function (k) {
      h += '<fieldset><legend>' + LEGEND[k] + '</legend><div class="chips">';
      OPTS[k].forEach(function (o) {
        var on = c[k] === o[0];
        h += '<button type="button" class="chip" data-act="ctx" data-k="' + k + '" data-v="' + o[0] + '" aria-pressed="' + on + '">' + esc(o[1]) + '</button>';
      });
      h += '</div></fieldset>';
    });
    h += '<fieldset><legend>Leave out</legend><div class="chips">';
    LIMITS.forEach(function (o) {
      h += '<button type="button" class="chip" data-act="limit" data-k="' + o[0] + '" aria-pressed="' + !!c.limits[o[0]] + '">' + esc(o[1]) + '</button>';
    });
    h += '</div></fieldset><fieldset><legend>I\u2019d like to</legend><div class="chips">';
    TAFB.directions.forEach(function (d) {
      h += '<button type="button" class="chip" data-act="ctx" data-k="dir" data-v="' + d.id + '" aria-pressed="' + (c.dir === d.id) + '">' + esc(d.name) + '</button>';
    });
    h += '</div></fieldset>';
    var any = ui.activeRefinements();
    h += '<p class="small">' + (any.length ? 'Using: ' + esc(any.join(', ')) + '. ' : 'Nothing set: sensible defaults are used. ') +
      (any.length ? '<button type="button" class="link" data-act="ctx-clear">Clear all</button>' : '') + '</p></div>';
    return h;
  };
  ui.activeRefinements = function () {
    var c = ui.ctx, out = [];
    Object.keys(OPTS).forEach(function (k) { if (c[k]) OPTS[k].forEach(function (o) { if (o[0] === c[k]) out.push(o[1]); }); });
    LIMITS.forEach(function (o) { if (c.limits[o[0]]) out.push(o[1].toLowerCase()); });
    if (c.dir) out.push(U.DIR[c.dir].name.toLowerCase());
    if (c.night) out.push('late-night suggestions');
    return out;
  };

  /* Build the engine context from the session context plus the current entry point. */
  ui.engineCtx = function (base) {
    var c = ui.ctx, st = ST.get(), t = ST.tally();
    var ctx = { mode: base.mode, e: base.e || null, e2: base.e2 || null, s: base.s || null, d: base.d || null,
      dir: c.dir, time: c.time, intensity: c.intensity, energy: c.energy, company: c.company, place: c.place,
      limits: c.limits, night: c.night, excluded: ui.excluded, favs: ST.favIds(), history: t, kitHas: ST.kitHas() };
    if (!ctx.company && (ctx.place === 'transit' || ctx.place === 'work')) ctx.company = 'people';
    if (ctx.mode === 'now') { ctx.time = ctx.time || null; }
    return ctx;
  };
  ui.excluded = [];

  /* ---------- Action card ---------- */
  function labelPair(a) {
    var m = U.M[a.m], sup = TAFB.supportLabels[m.support], fit = TAFB.fitLabels[a.fit];
    return '<p class="labels"><span class="lab lab-' + m.support + '"><span class="vh">Support for the method: </span>' + esc(sup.name) + '</span>' +
      '<span class="lab lab-fit"><span class="vh">Fit of this version: </span>' + esc(fit.name) + '</span>' +
      (a.play ? '<span class="lab lab-play">Play</span>' : '') + '</p>';
  }
  ui.labelPair = labelPair;
  function kitLine(a) {
    if (!a.kit) return '';
    var d = ST.get().delights, map = [['song', 'Your song'], ['funny', 'Your funny moment'], ['place', 'Your favourite place'], ['person', 'Someone you enjoy'], ['forward', 'Something you\u2019re looking forward to']];
    var items = map.filter(function (x) { return d[x[0]] && d[x[0]].trim(); });
    if (!items.length) return '';
    var pick = items[Math.floor(Math.random() * items.length)];
    return '<p class="specific"><span class="spec-l">From your kit</span> ' + esc(pick[1]) + ': <strong>' + esc(d[pick[0]]) + '</strong></p>';
  }
  ui.cardHTML = function (res, opts) {
    opts = opts || {};
    var a = res.a, m = U.M[a.m], h = '';
    h += '<article class="card" data-g="' + a.g + '" aria-labelledby="card-h">';
    h += '<p class="kicker">' + esc(U.G[a.g].name) + ' \u00b7 ' + esc(U.dur(a)) + '</p>';
    h += '<h1 id="card-h" tabindex="-1">' + esc(a.t) + '</h1>';
    if (res.specific) h += '<p class="specific"><span class="spec-l">' + esc(res.specific.label) + '</span> ' + esc(res.specific.text) + '</p>';
    h += kitLine(a);
    h += '<ol class="steps">' + a.s.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>';
    if (a.long && ui.ctx.time && TAFB.engine.TIME[ui.ctx.time] >= 600) h += '<p class="long">' + esc(a.long) + '</p>';
    h += '<p class="traits">' + U.traits(a).map(esc).join(' \u00b7 ') + '</p>';
    if (a.say) h += '<p class="say"><span>You could say</span> \u201c' + esc(a.say) + '\u201d</p>';
    h += '<p class="why"><strong>Why this:</strong> ' + esc(res.specific && res.specific.why ? res.specific.why : a.why) + '</p>';
    h += '<div class="signs"><p><strong>A sign it may be helping:</strong> ' + esc(a.sign) + '</p><p><strong>Stop or skip if:</strong> ' + esc(a.stop) + '</p></div>';
    h += '<p class="remember"><strong>Without your phone:</strong> \u201c' + esc(a.rem) + '\u201d</p>';
    h += '<p class="small alt">A different option: <a href="#a/' + a.alt + '">' + esc(U.A[a.alt].t) + '</a></p>';
    if (a.d[0] >= 60 && !opts.noTimer) h += '<div class="timer" data-secs="' + Math.min(a.d[1], 1200) + '"><button type="button" class="btn-ghost" data-act="timer">Start a quiet timer (optional)</button><span class="timer-out" aria-live="off"></span></div>';
    h += '<details class="more"><summary>Why it might work, and what we know</summary>' + labelPair(a) +
      '<p>' + U.refs(esc(a.more)) + '</p><p class="small"><strong>Method:</strong> ' + esc(m.name) + '. ' +
      '<a href="#research/table">See the evidence table</a> \u00b7 <a href="#research/labels">What the labels mean</a></p>' +
      '<p class="small">The choice of this activity for this moment is our practical judgement.</p></details>';
    h += '</article>';
    return h;
  };

  ui.laterHTML = function (later) {
    if (!later || !later.a) return '';
    var h = '<section class="later" aria-labelledby="later-h"><h2 id="later-h">Later, if it is still there</h2><p>' + esc(later.text) + '</p>';
    if (later.script) h += '<p class="script"><span>Words to start it</span> \u201c' + esc(later.script) + '\u201d <button type="button" class="link" data-act="copy" data-text="' + esc(later.script) + '">Copy</button></p>';
    h += '<p><a class="btn-ghost" href="#a/' + later.a.id + '">' + esc(later.a.t) + '</a></p>';
    h += '<p class="small">Scripts are suggestions for you to use, change or ignore. Nothing is ever sent from this guide.</p></section>';
    return h;
  };

  /* Short safety notes shown above an action when relevant. */
  ui.safetyHTML = function (kind) {
    var tm = TAFB.support.india[1];
    if (kind === 'urgent') return '<aside class="safety urgent" role="note"><h2>You don\u2019t have to carry this alone</h2>' +
      '<p>If you might not be safe, call <a href="tel:112">112</a> now. To talk to someone, call Tele-MANAS on <a href="tel:14416">14416</a> (free, 24\u00d77).</p>' +
      '<p><a class="btn" href="#help">All support options</a></p></aside>';
    if (kind === 'chest') return '<aside class="safety urgent" role="note"><h2>Chest pain needs checking first</h2>' +
      '<p>Call <a href="tel:112">112</a> for chest pain or pressure that doesn\u2019t go away, spreads to your arm, neck, jaw, stomach or back, or comes with sweating, feeling sick, light-headedness or breathlessness. Don\u2019t assume it is anxiety.</p>' +
      '<p><a href="#help">Urgent help</a></p></aside>';
    if (kind === 'physical') return '<aside class="safety" role="note"><p><strong>Body first.</strong> If symptoms are severe, new or unlike anything you have had before, get medical help (112 in India). Don\u2019t assume they are anxiety.</p></aside>';
    if (kind === 'support') return '<aside class="safety" role="note"><p>If this lasts, or you feel unsafe, talk to someone: Tele-MANAS <a href="tel:' + tm.tel + '">' + tm.number + '</a> (free, 24\u00d77), or see <a href="#help">Urgent help</a>.</p></aside>';
    return '';
  };
  return ui;
})();
