/* Inline SVG icons (24 × 24, stroke = currentColor). SD.ui.icon(name, { size, label, cls }). */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const dot = (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="1.4" fill="currentColor" stroke="none"/>`;
  const I = {
    today: '<path d="M3 18.5h18"/><path d="M7 18.5a5 5 0 0 1 10 0"/><path d="M12 5v3"/><path d="M5.6 9.6l1.8 1.8"/><path d="M18.4 9.6l-1.8 1.8"/><path d="M9 21.5h6"/>',
    plan: '<path d="M9 4.5 3.5 6.5v13l5.5-2 6 2 5.5-2v-13l-5.5 2z"/><path d="M9 4.5v13"/><path d="M15 6.5v13"/>',
    learn: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z"/><path d="M12 6.5v13"/>',
    practice: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/>' + dot(12, 12),
    projects: '<rect x="3.5" y="7" width="17" height="13" rx="2"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7"/><path d="M3.5 12.5h17"/>',
    interview: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/><path d="M8.5 21h7"/>',
    reference: '<path d="M5 19.5v-14A2.5 2.5 0 0 1 7.5 3H19v14H7.5A2.5 2.5 0 0 0 5 19.5a2.5 2.5 0 0 0 2.5 2.5H19"/><path d="M10 3v7l2-1.5 2 1.5V3"/>',
    progress: '<path d="M4 20h16"/><path d="M7 16.5v-4"/><path d="M12 16.5V7"/><path d="M17 16.5v-6.5"/>',
    notes: '<path d="M13 3.5H6.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V12"/><path d="M8 9h3.5"/><path d="M8 13h6"/><path d="M8 16.5h5"/><path d="M17.8 3.2l2.5 2.5-6.3 6.3-3 .5.5-3z"/>',
    settings: '<path d="M4 7h9"/><path d="M17.5 7H20"/><circle cx="15.3" cy="7" r="2.2"/><path d="M4 17h3"/><path d="M11.5 17H20"/><circle cx="9.3" cy="17" r="2.2"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5"/><path d="M10 2.5h4"/><path d="M18.3 6.7l1.6-1.6"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
    pause: '<rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor"/>',
    step: '<path d="M6 5.5v13l9-6.5z" fill="currentColor"/><path d="M18.5 5.5v13"/>',
    reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4v4.5H9"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6.5 6.5l11 11"/><path d="M17.5 6.5l-11 11"/>',
    alert: '<path d="M12 4.2 2.8 19.5h18.4z"/><path d="M12 10v4.2"/>' + dot(12, 16.9),
    info: '<circle cx="12" cy="12" r="8.8"/><path d="M12 11v5.2"/>' + dot(12, 7.9),
    tip: '<path d="M9.5 18h5"/><path d="M10.3 21h3.4"/><path d="M8.6 15A6 6 0 1 1 15.4 15c-.8.6-1.4 1.5-1.4 2.4h-4c0-.9-.6-1.8-1.4-2.4z"/>',
    flame: '<path d="M12 3c.6 3 4.8 5.2 4.8 10.2a4.8 4.8 0 0 1-9.6 0c0-2.1 1-3.6 2.1-4.7.3 1.5 1 2.6 2.1 2.6-.6-3.1 0-5.7.6-8.1z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.2"/><path d="M3.5 10h17"/><path d="M8 3v4"/><path d="M16 3v4"/>',
    download: '<path d="M12 4v11"/><path d="M7.5 10.5 12 15l4.5-4.5"/><path d="M4.5 19.5h15"/>',
    upload: '<path d="M12 15V4"/><path d="M7.5 8.5 12 4l4.5 4.5"/><path d="M4.5 19.5h15"/>',
    copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>',
    external: '<path d="M14 4h6v6"/><path d="M20 4l-8.5 8.5"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
    chevron: '<path d="M9.5 6l6 6-6 6"/>',
    'chevron-left': '<path d="M14.5 6l-6 6 6 6"/>',
    'chevron-down': '<path d="M6 9.5l6 6 6-6"/>',
    'chevron-up': '<path d="M6 14.5l6-6 6 6"/>',
    menu: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
    more: dot(5.5, 12) + dot(12, 12) + dot(18.5, 12),
    moon: '<path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2"/><path d="M12 19.5v2"/><path d="M2.5 12h2"/><path d="M19.5 12h2"/><path d="M5.3 5.3l1.4 1.4"/><path d="M17.3 17.3l1.4 1.4"/><path d="M5.3 18.7l1.4-1.4"/><path d="M17.3 6.7l1.4-1.4"/>',
    system: '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M9 20.5h6"/><path d="M12 16.5v4"/>',
    bolt: '<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z"/>',
    code: '<path d="M8.5 7 3.5 12l5 5"/><path d="M15.5 7l5 5-5 5"/><path d="M13.5 4.5l-3 15"/>',
    terminal: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="M7 9.5l3 2.5-3 2.5"/><path d="M12.5 15h4.5"/>',
    layers: '<path d="M12 3.5 3 8l9 4.5L21 8z"/><path d="M3 12.2l9 4.5 9-4.5"/><path d="M3 16.4l9 4.5 9-4.5"/>',
    server: '<rect x="3.5" y="4" width="17" height="7" rx="1.6"/><rect x="3.5" y="13" width="17" height="7" rx="1.6"/>' + dot(7.2, 7.5) + dot(7.2, 16.5),
    database: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.5"/><path d="M4.5 5.5v13c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5v-13"/><path d="M4.5 12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5"/>',
    network: '<rect x="9.5" y="3" width="5" height="5" rx="1"/><rect x="3" y="16" width="5" height="5" rx="1"/><rect x="16" y="16" width="5" height="5" rx="1"/><path d="M12 8v4"/><path d="M5.5 16v-2a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v2"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5v-3a4 4 0 0 1 8 0v3"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    trash: '<path d="M4 7h16"/><path d="M9.5 7V4.5h5V7"/><path d="M6.2 7l.9 13h9.8l.9-13"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    'arrow-up': '<path d="M12 19V5"/><path d="M6.5 10.5 12 5l5.5 5.5"/>',
    'arrow-down': '<path d="M12 5v14"/><path d="M6.5 13.5 12 19l5.5-5.5"/>',
    'arrow-right': '<path d="M5 12h14"/><path d="M13.5 6.5 19 12l-5.5 5.5"/>',
    'arrow-left': '<path d="M19 12H5"/><path d="M10.5 6.5 5 12l5.5 5.5"/>',
    flag: '<path d="M5.5 21V4"/><path d="M5.5 4.5h11l-2.2 4 2.2 4h-11"/>',
    list: '<path d="M9 6h11"/><path d="M9 12h11"/><path d="M9 18h11"/>' + dot(4.8, 6) + dot(4.8, 12) + dot(4.8, 18),
    cards: '<rect x="3" y="7" width="13.5" height="12.5" rx="2"/><path d="M7 4h11.5a2 2 0 0 1 2 2v10"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5.2a3 3 0 0 0 3 4"/><path d="M16 6h2.8a3 3 0 0 1-3 4"/><path d="M12 13v3.5"/><path d="M8.5 20.5h7"/><path d="M10 16.5h4v4h-4z"/>',
    clock: '<circle cx="12" cy="12" r="8.8"/><path d="M12 7v5l3.2 2"/>',
    'check-circle': '<circle cx="12" cy="12" r="8.8"/><path d="M8 12.5l2.7 2.7L16.2 9.6"/>',
    circle: '<circle cx="12" cy="12" r="8.8"/>',
    'half-circle': '<circle cx="12" cy="12" r="8.8"/><path d="M12 3.2a8.8 8.8 0 0 1 0 17.6z" fill="currentColor"/>',
    printer: '<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>',
    sidebar: '<rect x="3" y="4" width="18" height="16" rx="2.2"/><path d="M9 4v16"/>',
    grip: dot(9, 6) + dot(15, 6) + dot(9, 12) + dot(15, 12) + dot(9, 18) + dot(15, 18),
    globe: '<circle cx="12" cy="12" r="8.8"/><path d="M3.2 12h17.6"/><path d="M12 3.2c2.4 2.4 3.6 5.3 3.6 8.8s-1.2 6.4-3.6 8.8c-2.4-2.4-3.6-5.3-3.6-8.8s1.2-6.4 3.6-8.8z"/>',
    pen: '<path d="M12 19.5h8"/><path d="M15.5 4.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8.2 7.5 9.5 4.3-1.3 7.5-5 7.5-9.5V6z"/>',
    home: '<path d="M4 10.5 12 4l8 6.5"/><path d="M6 9v11h12V9"/><path d="M10 20v-5.5h4V20"/>',
    keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M9.3 10h.01M12.6 10h.01M15.9 10h.01M18 10h.01M7.5 14h9"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
  };
  const SIZE = { xs: 14, sm: 16, md: 20, lg: 24, xl: 32 };
  /** Returns SafeHtml for an inline SVG icon. Decorative by default; pass { label } for a meaningful icon. */
  function icon(name, opts) {
    const o = typeof opts === 'string' ? { cls: opts } : opts || {};
    const body = I[name] || I.circle;
    const px = typeof o.size === 'number' ? o.size : SIZE[o.size] || 18;
    const a11y = o.label
      ? `role="img" aria-label="${SD.util.esc(o.label)}"`
      : 'aria-hidden="true" focusable="false"';
    return SD.util.raw(
      `<svg class="icon icon-${name}${o.cls ? ' ' + o.cls : ''}" viewBox="0 0 24 24" width="${px}" height="${px}" ${a11y} ` +
      `fill="none" stroke="currentColor" stroke-width="${o.stroke || 1.8}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
    );
  }
  SD.icons = I;
  SD.ui = SD.ui || {};
  SD.ui.icon = icon;
})(typeof window !== 'undefined' ? window : globalThis);
