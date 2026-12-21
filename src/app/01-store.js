/* State. Everything lives in memory for this session unless the reader opts in to keeping
   favourites, delights, preferences and feedback on this device. Search text is never stored. */
TAFB.store = (function () {
  var KEY = 'tafb.v1';
  var available = null;
  function fresh() {
    return { prefs: { theme: 'auto', keep: false }, favs: [], delights: { song: '', funny: '', place: '', person: '', forward: '' }, history: [] };
  }
  var state = fresh();
  function detect() {
    try { var k = '__tafb_probe'; window.localStorage.setItem(k, '1'); window.localStorage.removeItem(k); return true; }
    catch (e) { return false; }
  }
  function load() {
    available = detect();
    if (!available) return;
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (!d || !d.prefs || !d.prefs.keep) return;
      state.prefs.keep = true;
      state.prefs.theme = ['auto', 'light', 'dark'].indexOf(d.prefs.theme) !== -1 ? d.prefs.theme : 'auto';
      if (Array.isArray(d.favs)) state.favs = d.favs.filter(function (f) { return f && TAFB.util.A[f.a]; }).slice(0, 60);
      if (d.delights) Object.keys(state.delights).forEach(function (k) { if (typeof d.delights[k] === 'string') state.delights[k] = d.delights[k].slice(0, 140); });
      if (Array.isArray(d.history)) state.history = d.history.filter(function (h) { return h && TAFB.util.A[h.a]; }).slice(-300);
    } catch (e) { /* unreadable data is ignored */ }
  }
  function save() {
    if (!state.prefs.keep || !available) return false;
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
  }
  var S = {
    get: function () { return state; },
    available: function () { if (available === null) available = detect(); return available; },
    load: load, save: save,
    setKeep: function (on) {
      if (on) { if (!S.available()) return false; state.prefs.keep = true; return save(); }
      state.prefs.keep = false;
      try { window.localStorage.removeItem(KEY); } catch (e) { /* nothing stored */ }
      return true;
    },
    clearAll: function () {
      try { if (S.available()) window.localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      state = fresh();
    },
    isFav: function (a, e, s) {
      return state.favs.some(function (f) { return f.a === a && (f.e || '') === (e || '') && (f.s || '') === (s || ''); });
    },
    toggleFav: function (a, e, s) {
      var i = -1;
      state.favs.forEach(function (f, j) { if (f.a === a && (f.e || '') === (e || '') && (f.s || '') === (s || '')) i = j; });
      if (i === -1) state.favs.push({ a: a, e: e || '', s: s || '' }); else state.favs.splice(i, 1);
      save();
      return i === -1;
    },
    favIds: function () { return state.favs.map(function (f) { return f.a; }); },
    record: function (a, result) {
      state.history.push({ a: a, r: result, t: new Date().toISOString().slice(0, 10) });
      if (state.history.length > 300) state.history.shift();
      save();
    },
    tally: function () {
      var t = {};
      state.history.forEach(function (h) {
        t[h.a] = t[h.a] || { lighter: 0, steadier: 0, energy: 0, same: 0, worse: 0, n: 0 };
        t[h.a][h.r] = (t[h.a][h.r] || 0) + 1; t[h.a].n++;
      });
      Object.keys(t).forEach(function (k) { t[k].helped = t[k].lighter + t[k].steadier + t[k].energy; });
      return t;
    },
    setDelight: function (k, v) { if (k in state.delights) { state.delights[k] = String(v || '').slice(0, 140); save(); } },
    kitHas: function () { var d = state.delights; return Object.keys(d).some(function (k) { return d[k].trim(); }); },
    setTheme: function (t) { state.prefs.theme = t; save(); }
  };
  return S;
})();
