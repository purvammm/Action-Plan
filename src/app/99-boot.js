// Boot: decode the data, load progress, draw the frame, route.

window.addEventListener('error', (e) => console.error('Unhandled error:', e.error || e.message));
window.addEventListener('unhandledrejection', (e) => console.error('Unhandled rejection:', e.reason));

async function boot() {
  const app = document.getElementById('app');
  try {
    const D = await Data.load();
    Store.load(D.course.storageKey);
    Layout.render();
    const saved = Store.state.ui.route;
    if (!Store.state.profile.onboarded) {
      if (!location.hash.startsWith('#/welcome') && !location.hash.startsWith('#/dev')) location.replace('#/welcome');
    } else if (!location.hash || location.hash === '#' || location.hash === '#/') {
      location.replace(saved && saved.startsWith('#/') ? saved : '#/today');
    }
    Router.render(true);
    // Print: expand collapsed sections, restore them afterwards.
    let opened = [];
    window.addEventListener('beforeprint', () => {
      opened = U.$$('details:not([open])');
      opened.forEach((d) => (d.open = true));
    });
    window.addEventListener('afterprint', () => opened.forEach((d) => (d.open = false)));
  } catch (e) {
    console.error(e);
    app.removeAttribute('aria-busy');
    app.replaceChildren(h('div', { class: 'card error-card', role: 'alert' }, h('h1', { text: 'The course could not start' }), h('p', { text: e && e.message ? e.message : String(e) }), h('p', { class: 'small muted', text: 'Use a current version of Chrome, Edge, Firefox or Safari. On an iPhone or iPad, open a hosted copy in Safari: the Files preview does not run JavaScript.' })));
  }
}
boot();
