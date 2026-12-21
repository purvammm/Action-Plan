/* Now: calm and sparse. Two main actions, one-tap feelings, more ways in, and optional refinements. */
(function (ui) {
  var U = TAFB.util, esc = U.esc;
  ui.viewNow = function () {
    var c = ui.ctx, h = '<div class="now">';
    ui.setDir(c.dir || 'calm');
    h += '<div class="hero">' + ui.horizon(c.dir || 'calm') + '<h1 tabindex="-1">What would feel a little better right now?</h1></div>';
    if (ui.note) h += '<p class="note" role="status">' + esc(ui.note) + '</p>';
    h += '<div class="main-actions">' +
      '<button type="button" class="big big-calm" data-act="helpnow"><span class="big-t">Help me now</span><span class="big-s">One quiet thing you can do anywhere, in seconds</span></button>' +
      '<button type="button" class="big big-lift" data-act="lift"><span class="big-t">Give me a lift</span><span class="big-s">Something genuinely enjoyable</span></button></div>';
    var hr = new Date().getHours();
    if ((hr >= 22 || hr < 5) && !c.nightAsked) {
      h += '<div class="hint" role="note"><p>It\u2019s late where you are. Show low-light, low-effort options first?</p>' +
        '<p><button type="button" class="chip" data-act="night" data-v="1">Yes, please</button> <button type="button" class="chip" data-act="night" data-v="0">No thanks</button></p></div>';
    } else if (c.night) {
      h += '<p class="small">Late-night suggestions are on. <button type="button" class="link" data-act="night" data-v="0">Turn off</button></p>';
    }
    h += '<section class="start" aria-labelledby="start-h"><h2 id="start-h" class="label">Or start from how you feel</h2><div class="chips">';
    TAFB.quick.forEach(function (q) { h += '<button type="button" class="chip" data-act="quick" data-id="' + q.id + '">' + esc(q.name) + '</button>'; });
    h += '<button type="button" class="chip" data-act="unknown">I can\u2019t name it</button>' +
      '<button type="button" class="chip" data-act="lift">I just want something good</button>' +
      '<button type="button" class="chip" data-act="surprise">Surprise me</button></div></section>';
    h += '<details class="ways"><summary>More ways in: a situation, my body, a feeling I want</summary>';
    h += '<h3>A situation</h3><div class="chips">';
    ['criticised-meeting', 'left-on-read', 'friend-promotion', 'bedtime-overthinking', 'exhausted-after-work', 'crying-at-work', 'argument', 'waiting-results'].forEach(function (id) {
      h += '<button type="button" class="chip" data-act="sit" data-id="' + id + '">' + esc(U.S[id].t) + '</button>';
    });
    h += '<a class="chip chip-link" href="#explore/situations">All ' + TAFB.situations.length + ' situations</a></div>';
    h += '<h3>My body or energy</h3><div class="chips">';
    TAFB.cues.forEach(function (cu) { h += '<button type="button" class="chip" data-act="cue" data-id="' + cu.id + '">' + esc(cu.name) + '</button>'; });
    h += '</div><h3>A feeling I\u2019d like</h3><div class="chips">';
    TAFB.desires.forEach(function (d) { h += '<button type="button" class="chip" data-act="desire" data-id="' + d.id + '">' + esc(d.name) + '</button>'; });
    h += '</div><p><a href="#explore">Search or browse everything</a></p></details>';
    h += '<details class="refine-wrap"><summary>Adjust for where I am' + (ui.activeRefinements().length ? ' (' + ui.activeRefinements().length + ' set)' : '') + '</summary>' + ui.refineHTML() + '</details>';
    h += '<p class="small quiet">Nothing you tap is saved unless you turn that on in <a href="#kit">My Kit</a>. This guide can\u2019t see how you are, so it never decides for you.</p>';
    return h + '</div>';
  };

  ui.act = ui.act || {};
  ui.act.helpnow = function () { ui.start({ mode: 'now' }); };
  ui.act.lift = function () { ui.start({ mode: 'lift' }); };
  ui.act.surprise = function () { ui.start({ mode: 'surprise', label: 'Surprise me (within your settings)' }); };
  ui.act.unknown = function () {
    ui.start({ mode: 'unknown', e: 'off', label: 'I can\u2019t name it', match: 'No need to name it. Here is one small, easy step.' });
  };
  ui.act.quick = function (el) {
    var q = U.Q[el.getAttribute('data-id')];
    ui.start({ mode: 'exp', e: q.e, more: U.words(q.more), match: 'Closest match for \u201c' + esc(q.name) + '\u201d: <strong>' + esc(U.E[q.e].name) + '</strong>' });
  };
  ui.act.sit = function (el) {
    var s = U.S[el.getAttribute('data-id')];
    ui.start({ mode: 'sit', s: s.id, more: U.words(s.feel), match: 'Situation: <strong>' + esc(s.t) + '</strong>' });
  };
  ui.act.cue = function (el) {
    var cu = U.C[el.getAttribute('data-id')], es = U.words(cu.e);
    ui.start({ mode: 'exp', e: es[0], cue: cu.id, more: es.slice(1), dir: cu.dir, label: cu.name,
      match: 'Body cue: <strong>' + esc(cu.name) + '</strong>. It might go with ' + es.map(function (x) { return esc(U.E[x].name.toLowerCase()); }).join(', ') + '. The guide won\u2019t guess the cause.' });
  };
  ui.act.desire = function (el) {
    var d = U.D[el.getAttribute('data-id')];
    ui.start({ mode: 'desire', d: d.id });
  };
  ui.act.night = function (el) {
    ui.ctx.night = el.getAttribute('data-v') === '1'; ui.ctx.nightAsked = true;
    ui.render(false);
  };
})(TAFB.ui);
