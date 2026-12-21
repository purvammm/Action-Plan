/* My Kit: favourites, personal delights, observations from your own feedback, and data controls. */
(function (ui) {
  var U = TAFB.util, ST = TAFB.store, esc = U.esc;
  var DELIGHTS = [['song', 'One song that lifts me', 'e.g. the chorus of a favourite song'], ['funny', 'A funny moment I can replay', 'e.g. what my friend said at dinner'],
    ['place', 'A favourite place', 'e.g. the park bench by the lake'], ['person', 'Someone I enjoy talking to', 'e.g. my cousin'], ['forward', 'Something I\u2019m looking forward to', 'e.g. Sunday breakfast']];
  ui.viewKit = function () {
    var st = ST.get(), keep = st.prefs.keep, avail = ST.available();
    var h = '<div class="kit"><h1 tabindex="-1">My Kit</h1><p class="lede">A few things that tend to work for you, ready for a hard day. Everything here is optional, and useful even when empty.</p>';
    h += '<section aria-labelledby="when-h"><h2 id="when-h">When this happens, I can\u2026</h2>';
    if (!st.favs.length) {
      h += '<div class="empty"><p>Nothing saved yet. When an activity helps, tap <strong>Save</strong> and it will appear here, paired with the feeling or situation.</p>' +
        '<p class="small">For example: <em>When I\u2019m furious at work, I can take my thumb off Send and decide what I want clarified.</em></p></div>';
    } else {
      h += '<ul class="when">' + st.favs.map(function (f, i) {
        var a = U.A[f.a], when = f.s ? U.S[f.s].t : f.e ? U.E[f.e].name : 'Any time';
        return '<li><p><span class="when-k">When: ' + esc(when) + '</span><br><strong>I can:</strong> ' + esc(a.t) + '</p><p class="small">\u201c' + esc(a.rem) + '\u201d</p>' +
          '<p><button type="button" class="btn-ghost" data-act="try" data-id="' + a.id + '" data-base="' + esc(JSON.stringify(f.s ? { mode: 'sit', s: f.s } : f.e ? { mode: 'exp', e: f.e } : {})) + '">Use now</button> ' +
          '<button type="button" class="link" data-act="unfav" data-i="' + i + '">Remove</button></p></li>';
      }).join('') + '</ul><p><button type="button" class="btn-ghost" data-act="print">Print or save this list</button></p>';
    }
    h += '</section>';
    h += '<section aria-labelledby="del-h"><h2 id="del-h">Things that reliably delight me</h2><p class="small">Optional. \u201cGive me a lift\u201d can draw on these. They are saved only when you press Save' + (keep ? ', and kept on this device.' : ', and only for this session.') + '</p><form class="delights" data-act="delights">';
    DELIGHTS.forEach(function (d) {
      h += '<label for="dl-' + d[0] + '">' + esc(d[1]) + '</label><input id="dl-' + d[0] + '" name="' + d[0] + '" maxlength="140" autocomplete="off" placeholder="' + esc(d[2]) + '" value="' + esc(st.delights[d[0]]) + '">';
    });
    h += '<p><button type="submit" class="btn">Save my delights</button></p></form></section>';
    h += '<section aria-labelledby="pat-h"><h2 id="pat-h">What I\u2019ve noticed</h2>' + patternsHTML() + '</section>';
    h += '<section aria-labelledby="set-h"><h2 id="set-h">Settings and your data</h2>';
    h += '<fieldset><legend>Appearance</legend><div class="chips">' + [['auto', 'Match my device'], ['light', 'Light'], ['dark', 'Dark']].map(function (t) {
      return '<button type="button" class="chip" data-act="theme" data-v="' + t[0] + '" aria-pressed="' + (st.prefs.theme === t[0]) + '">' + t[1] + '</button>';
    }).join('') + '</div></fieldset>';
    h += '<fieldset><legend>Keep my kit on this device</legend>';
    if (!avail) h += '<p class="note">This browser isn\u2019t allowing storage here (common in private browsing, some file previews and locked-down devices). Everything still works for this session, but it will be gone when you close the page.</p>';
    else h += '<p><button type="button" class="chip" data-act="keep" aria-pressed="' + keep + '">' + (keep ? 'On: kept on this device' : 'Off: this session only') + '</button></p>';
    h += '<p class="small">When on, your favourites, delights, appearance and \u201cWhat changed?\u201d answers are stored in this browser only. Nothing is ever sent anywhere. Searches are never stored. ' +
      'Anyone using this device and browser could see them, private windows forget them when closed, and opening the file from a different place or browser starts fresh. Browsers can also clear stored data on their own.</p>';
    h += '<p><button type="button" class="btn-danger" data-act="clear">Clear all my data</button></p></fieldset></section></div>';
    return h;
  };
  function patternsHTML() {
    var t = ST.tally(), ids = Object.keys(t);
    if (!ids.length) return '<p class="small">When you answer the optional \u201cWhat changed?\u201d, short observations appear here, with counts. They describe your own notes, not proof of what works.</p>';
    ids.sort(function (a, b) { return t[b].n - t[a].n; });
    return '<ul class="obs">' + ids.slice(0, 8).map(function (id) {
      var x = t[id];
      return '<li><strong>' + esc(U.A[id].t) + '</strong>: you tried it ' + x.n + ' time' + (x.n === 1 ? '' : 's') + '. You marked it lighter, steadier or more energy ' + x.helped + ', same ' + x.same + ', worse ' + x.worse + '.</li>';
    }).join('') + '</ul><p class="small">These are observations from your own answers, not proof. Moods shift for many reasons.</p>';
  }
  ui.act = ui.act || {};
  ui.act.delights = function (el, ev) {
    if (ev) ev.preventDefault();
    DELIGHTS.forEach(function (d) { ST.setDelight(d[0], el.elements[d[0]].value); });
    ui.announce(ST.get().prefs.keep ? 'Saved on this device.' : 'Saved for this session.');
  };
  ui.act.unfav = function (el) { var f = ST.get().favs[+el.getAttribute('data-i')]; if (f) ST.toggleFav(f.a, f.e, f.s); ui.render(true, 'h1'); };
  ui.act.keep = function () {
    var st = ST.get(), ok = ST.setKeep(!st.prefs.keep);
    if (!ok) ui.announce('Storage isn\u2019t available here, so your kit stays for this session only.');
    else ui.announce(ST.get().prefs.keep ? 'Your kit will be kept on this device.' : 'Stored copy removed. Your kit now lasts for this session only.');
    ui.render(false);
  };
  ui.act.clear = function () {
    if (!window.confirm('Clear all favourites, delights, settings and answers from this session and this device?')) return;
    ST.clearAll(); ui.excluded = []; ui.applyTheme(); ui.announce('All data cleared.'); ui.render(true, 'h1');
  };
  ui.act.theme = function (el) { ST.setTheme(el.getAttribute('data-v')); ui.applyTheme(); ui.render(false); };
  ui.act.print = function () { window.print(); };
})(TAFB.ui);
