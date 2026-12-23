/* Display preferences (B7, B5): theme (Light default, Dark, System), text size (S, M, L),
 * reduced motion (system, on, off) and revision mode. Applied to <html>:
 *   data-theme="light|dark", data-text="s|m|l", class "reduce-motion", class "revision".
 * Revision mode CSS hooks for other screens: .rev-hide (hidden in revision mode), .rev-only (shown only then).
 * Events: 'theme' {theme, resolved}, 'revision' (boolean). Owned by shell-core. */
'use strict';
(function () {
  const App = window.App;
  const mm = (q) => (window.matchMedia ? window.matchMedia(q) : { matches: false, addEventListener() {} });
  const mqDark = mm('(prefers-color-scheme: dark)');
  const mqMotion = mm('(prefers-reduced-motion: reduce)');
  const listen = (mq, fn) => { if (mq.addEventListener) mq.addEventListener('change', fn); else if (mq.addListener) mq.addListener(fn); };
  const settings = () => (App.store.state && App.store.state.settings) || App.defaultState().settings;

  App.prefersReducedMotion = () => { const v = settings().reducedMotion; return v === 'on' || (v !== 'off' && !!mqMotion.matches); };
  App.isRevision = () => !!settings().revision;

  function resolvedTheme() {
    const t = settings().theme;
    return t === 'dark' || (t === 'system' && mqDark.matches) ? 'dark' : 'light';
  }
  let lastTheme = null;
  let lastRevision = null;
  /** Apply the stored settings to <html>. Emits 'theme' and 'revision' when they change. */
  function apply() {
    const root = document.documentElement;
    const s = settings();
    const theme = resolvedTheme();
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-text', ['s', 'm', 'l'].includes(s.textSize) ? s.textSize : 'm');
    root.classList.toggle('reduce-motion', App.prefersReducedMotion());
    root.classList.toggle('revision', !!s.revision);
    if (lastTheme !== null && lastTheme !== theme) App.emit('theme', { theme: s.theme, resolved: theme });
    if (lastRevision !== null && lastRevision !== !!s.revision) App.emit('revision', !!s.revision);
    lastTheme = theme;
    lastRevision = !!s.revision;
  }
  function set(key, value) {
    if (!App.store.state) return;
    App.store.update((s) => { s.settings[key] = value; }, { what: 'settings' });
    apply();
  }

  App.prefs = {
    THEMES: [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }],
    TEXT_SIZES: [{ value: 's', label: 'S' }, { value: 'm', label: 'M' }, { value: 'l', label: 'L' }],
    MOTION: [{ value: 'system', label: 'Follow the system' }, { value: 'on', label: 'Reduce motion' }, { value: 'off', label: 'Allow motion' }],
    apply, resolvedTheme,
    setTheme(t) { if (['light', 'dark', 'system'].includes(t)) set('theme', t); },
    /** Switch between light and dark (from System, picks the opposite of what is showing now). */
    toggleTheme() { set('theme', resolvedTheme() === 'dark' ? 'light' : 'dark'); },
    setTextSize(v) { if (['s', 'm', 'l'].includes(v)) set('textSize', v); },
    setReducedMotion(v) { if (['system', 'on', 'off'].includes(v)) set('reducedMotion', v); },
    setRevision(on) { set('revision', !!on); },
    toggleRevision() { set('revision', !settings().revision); return !!settings().revision; },
    setTimerMinutes(n) { if ([25, 50].includes(Number(n))) set('timerMinutes', Number(n)); },
  };

  listen(mqDark, () => { if (settings().theme === 'system') apply(); });
  listen(mqMotion, () => apply());
  // Settings can also change through import, undo, reset or another tab.
  App.on('change', (what) => { if (['import', 'undo', 'reset', 'sync', 'settings'].includes(what)) apply(); });
})();
