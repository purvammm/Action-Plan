// Diagram DSL -> themed inline SVG. Shapes follow the course conventions:
// rounded rectangles for Pods, dashed outlines for namespaces, cylinders for
// volumes and stores, a gate arch for Gateways, solid arrows for requests and
// dashed arrows for control-plane watches. Colours come from CSS variables, so
// the same SVG works in the light and dark themes.

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const NODE_KINDS = new Set(['pod', 'container', 'node', 'control', 'controller', 'store', 'volume', 'gateway', 'service', 'client', 'process', 'registry', 'note']);
const EDGE_KINDS = new Set(['request', 'watch', 'data', 'reply']);
const GROUP_KINDS = new Set(['namespace', 'node', 'cluster', 'zone']);
const LAYER_KINDS = new Set(['lower', 'upper', 'merged', 'kernel', 'base', 'layer', 'cgroup']);

export function validateDiagram(d, where) {
  const errs = [];
  const e = (m) => errs.push(`${where} diagram ${d.id || '?'}: ${m}`);
  if (!d.id || !/^d[0-9a-z.\-]+$/i.test(d.id)) e('id must look like d6.2-name');
  if (!d.title) e('title is required');
  if (!d.alt || String(d.alt).trim().length < 30) e('alt (text description) is required and must describe the diagram (30+ chars)');
  if (d.type === 'flow') {
    if (!Array.isArray(d.nodes) || d.nodes.length < 2) e('flow needs 2+ nodes');
    const ids = new Set();
    for (const n of d.nodes || []) {
      if (!n.id) e('node without id');
      if (ids.has(n.id)) e(`duplicate node id ${n.id}`);
      ids.add(n.id);
      if (!NODE_KINDS.has(n.kind)) e(`node ${n.id}: kind must be one of ${[...NODE_KINDS].join(', ')}`);
      if (!Array.isArray(n.at) || n.at.length !== 2) e(`node ${n.id}: at: [col, row] required`);
      else if (n.at[0] > 4) e(`node ${n.id}: at most 5 columns (col 0–4)`);
      if (!n.label) e(`node ${n.id}: label required`);
      if (String(n.label).length > 24) e(`node ${n.id}: label longer than 24 characters`);
      if (n.sub && String(n.sub).length > 30) e(`node ${n.id}: sub longer than 30 characters`);
    }
    for (const g of d.groups || []) {
      if (!GROUP_KINDS.has(g.kind || 'namespace')) e(`group ${g.label}: bad kind`);
      for (const m of g.nodes || []) if (!ids.has(m)) e(`group ${g.label}: unknown node ${m}`);
    }
    for (const ed of d.edges || []) {
      if (!ids.has(ed.from) || !ids.has(ed.to)) e(`edge ${ed.from}->${ed.to}: unknown node`);
      if (ed.kind && !EDGE_KINDS.has(ed.kind)) e(`edge ${ed.from}->${ed.to}: kind must be request|watch|data|reply`);
    }
  } else if (d.type === 'sequence') {
    const ids = new Set((d.actors || []).map((a) => a.id));
    if (ids.size < 2) e('sequence needs 2+ actors');
    if ((d.actors || []).length > 6) e('sequence: at most 6 actors');
    for (const s of d.steps || []) {
      if (s.note) { for (const o of s.over || []) if (!ids.has(o)) e(`note over unknown actor ${o}`); continue; }
      if (!ids.has(s.from) || !ids.has(s.to)) e(`step ${s.from}->${s.to}: unknown actor`);
      if (s.kind && !EDGE_KINDS.has(s.kind)) e(`step ${s.label}: bad kind`);
    }
    if (!(d.steps || []).length) e('sequence needs steps');
  } else if (d.type === 'stack') {
    if (!Array.isArray(d.layers) || d.layers.length < 2) e('stack needs 2+ layers');
    for (const l of d.layers || []) if (l.kind && !LAYER_KINDS.has(l.kind)) e(`layer ${l.label}: bad kind`);
  } else e('type must be flow, sequence or stack');
  return errs;
}

function wrap(text, max) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

function frame(id, title, alt, w, h, body) {
  const tid = `${id}-t`, did = `${id}-d`;
  return `<svg class="dg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="${tid} ${did}" xmlns="http://www.w3.org/2000/svg"><title id="${tid}">${esc(title)}</title><desc id="${did}">${esc(alt)}</desc>`
    + `<defs><marker id="${id}-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="dg-ah"/></marker>`
    + `<marker id="${id}-aw" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="dg-ahw"/></marker></defs>`
    + body + `</svg>`;
}

function craneIcon(x, y) { // small crane glyph for controllers (12x14)
  return `<g class="dg-icon" transform="translate(${x},${y})"><path d="M2 14 V2 H13 M2 2 L6 6 M10 2 V6 M8.5 6 H11.5 V8 H8.5 Z" fill="none"/></g>`;
}
function stackIcon(x, y) {
  return `<g class="dg-icon" transform="translate(${x},${y})"><rect x="1" y="1" width="12" height="3" rx="1" fill="none"/><rect x="1" y="5.5" width="12" height="3" rx="1" fill="none"/><rect x="1" y="10" width="12" height="3" rx="1" fill="none"/></g>`;
}

function nodeShape(n, x, y, w, h) {
  const k = n.kind;
  const cls = `dg-shape dg-k-${k}`;
  switch (k) {
    case 'pod': return `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="16"/>`;
    case 'container': return `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/>`;
    case 'service': return `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"/>`;
    case 'store':
    case 'volume': {
      const ry = 8;
      return `<path class="${cls}" d="M${x},${y + ry} a${w / 2},${ry} 0 0,1 ${w},0 v${h - 2 * ry} a${w / 2},${ry} 0 0,1 ${-w},0 z"/><path class="dg-shape-line" d="M${x},${y + ry} a${w / 2},${ry} 0 0,0 ${w},0" fill="none"/>`;
    }
    case 'gateway': {
      const r = Math.min(22, h / 2);
      return `<path class="${cls}" d="M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} H${x + w - 16} V${y + r + 10} Q${x + w / 2},${y + 4} ${x + 16},${y + r + 10} V${y + h} Z"/>`;
    }
    case 'note': return `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/><path class="dg-shape-line" d="M${x + w - 12},${y} v12 h12" fill="none"/>`;
    case 'node': return `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/><line class="dg-shape-line" x1="${x}" y1="${y + 10}" x2="${x + w}" y2="${y + 10}"/>`;
    default: return `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="9"/>`;
  }
}

function clip(cx, cy, w, h, tx, ty) {
  // point on the border of a w*h box centred at (cx, cy) towards (tx, ty)
  const dx = tx - cx, dy = ty - cy;
  if (dx === 0 && dy === 0) return [cx, cy];
  const sx = (w / 2) / Math.abs(dx || 1e-9), sy = (h / 2) / Math.abs(dy || 1e-9);
  const s = Math.min(sx, sy);
  return [cx + dx * s, cy + dy * s];
}

export function renderFlow(d) {
  const CW = 196, RH = 118, NW = 164, pad = 22;
  const nodes = d.nodes.map((n) => ({ ...n, h: n.sub ? 64 : 50 }));
  const cols = Math.max(...nodes.map((n) => n.at[0])) + 1;
  const rows = Math.max(...nodes.map((n) => n.at[1])) + 1;
  const topPad = (d.groups || []).length ? 34 : pad;
  const W = cols * CW + pad * 2 - (CW - NW);
  const H = rows * RH + topPad + pad - (RH - 64) + ((d.groups || []).length ? 14 : 0);
  const pos = {};
  for (const n of nodes) {
    const x = pad + n.at[0] * CW, y = topPad + n.at[1] * RH + (64 - n.h) / 2;
    pos[n.id] = { x, y, w: NW, h: n.h, cx: x + NW / 2, cy: y + n.h / 2 };
  }
  let out = '';
  for (const g of d.groups || []) {
    const ms = g.nodes.map((id) => pos[id]);
    const x1 = Math.min(...ms.map((m) => m.x)) - 13, y1 = Math.min(...ms.map((m) => m.y)) - 24;
    const x2 = Math.max(...ms.map((m) => m.x + m.w)) + 13, y2 = Math.max(...ms.map((m) => m.y + m.h)) + 13;
    const k = g.kind || 'namespace';
    out += `<g class="dg-group dg-g-${k}"><rect x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" rx="14"/><text class="dg-glabel" x="${x1 + 10}" y="${y1 + 15}">${esc(g.label)}</text></g>`;
  }
  // edges below nodes, labels above them
  let labels = '';
  let minY = 0, maxX = 0;
  const pairs = new Set((d.edges || []).map((e) => e.from + '>' + e.to));
  for (const ed of d.edges || []) {
    const a = pos[ed.from], b = pos[ed.to];
    let [x1, y1] = clip(a.cx, a.cy, a.w + 6, a.h + 6, b.cx, b.cy);
    let [x2, y2] = clip(b.cx, b.cy, b.w + 8, b.h + 8, a.cx, a.cy);
    if (pairs.has(ed.to + '>' + ed.from)) { // offset two-way pairs
      const len = Math.hypot(x2 - x1, y2 - y1) || 1, ox = -(y2 - y1) / len * 7, oy = (x2 - x1) / len * 7;
      x1 += ox; y1 += oy; x2 += ox; y2 += oy;
    }
    const k = ed.kind || 'request';
    const marker = k === 'watch' ? `${d.id}-aw` : `${d.id}-a`;
    out += `<g class="dg-edge dg-e-${k}"><line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" marker-end="url(#${marker})"/></g>`;
    if (ed.label) {
      const lines = wrap(ed.label, 22);
      let mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const bw = Math.max(...lines.map((l) => l.length)) * 6.6 + 12, bh = lines.length * 15 + 6;
      const horizontal = Math.abs(y2 - y1) < 2, vertical = Math.abs(x2 - x1) < 2;
      if (horizontal && Math.abs(x2 - x1) < bw + 8) my = Math.min(a.y, b.y) - bh / 2 - 4;      // float above the boxes
      else if (vertical && Math.abs(y2 - y1) < bh + 8) mx = Math.max(a.x + a.w, b.x + b.w) + bw / 2 + 4;
      labels += `<g class="dg-edge dg-e-${k}"><rect class="dg-elbg" x="${(mx - bw / 2).toFixed(1)}" y="${(my - bh / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh}" rx="5"/>`;
      lines.forEach((l, i) => { labels += `<text class="dg-elabel" x="${mx.toFixed(1)}" y="${(my - bh / 2 + 15 + i * 15).toFixed(1)}" text-anchor="middle">${esc(l)}</text>`; });
      labels += `</g>`;
      minY = Math.min(minY, my - bh / 2 - 4); maxX = Math.max(maxX, mx + bw / 2 + 4);
    }
  }
  for (const n of nodes) {
    const p = pos[n.id];
    out += `<g class="dg-node">${nodeShape(n, p.x, p.y, p.w, p.h)}`;
    if (n.kind === 'controller') out += craneIcon(p.x + 10, p.y + p.h / 2 - 7);
    if (n.kind === 'registry') out += stackIcon(p.x + 10, p.y + p.h / 2 - 7);
    const tx = p.cx + (n.kind === 'controller' || n.kind === 'registry' ? 8 : 0);
    const ly = n.sub ? p.y + p.h / 2 - 3 : p.y + p.h / 2 + 5;
    out += `<text class="dg-label${n.kind === 'note' ? ' dg-note' : ''}" x="${tx}" y="${ly + (n.kind === 'gateway' ? 6 : 0)}" text-anchor="middle">${esc(n.label)}</text>`;
    if (n.sub) out += `<text class="dg-sub" x="${tx}" y="${ly + 17 + (n.kind === 'gateway' ? 6 : 0)}" text-anchor="middle">${esc(n.sub)}</text>`;
    out += `</g>`;
  }
  out += labels;
  // grow the canvas when floating labels stick out at the top or right
  const shift = minY < 4 ? Math.ceil(4 - minY) : 0;
  const W2 = Math.max(W, Math.ceil(maxX + 8));
  if (shift) out = `<g transform="translate(0,${shift})">${out}</g>`;
  return frame(d.id, d.title, d.alt, W2, H + shift, out);
}

export function renderSequence(d) {
  const pad = 18, top = 20, AH = 40, SH = 44;
  const boxW = (a) => Math.max(140, Math.ceil(String(a.label).length * 7.9 + 24));
  const BW = Math.max(...d.actors.map(boxW));
  const AW = Math.max(160, BW + 20);
  const ax = {};
  d.actors.forEach((a, i) => { ax[a.id] = pad + i * AW + (AW - 20) / 2; });
  let W = d.actors.length * AW + pad * 2 - 20;
  for (const s of d.steps) if (!s.note && s.from === s.to) W = Math.max(W, ax[s.from] + 44 + String(s.label || '').length * 6.8 + pad);
  let y = top + AH + 26;
  let body = '';
  const stepsSvg = [];
  for (const s of d.steps) {
    if (s.note) {
      const xs = (s.over || []).map((o) => ax[o]);
      const x1 = Math.max(4, Math.min(...xs) - 66), x2 = Math.min(W - 4, Math.max(...xs) + 66);
      const lines = wrap(s.note, Math.max(18, Math.floor((x2 - x1) / 7.2)));
      const h = lines.length * 15 + 10;
      stepsSvg.push(`<g class="dg-snote"><rect x="${x1}" y="${y - 14}" width="${x2 - x1}" height="${h}" rx="6"/>${lines.map((l, i) => `<text x="${(x1 + x2) / 2}" y="${y + 2 + i * 15}" text-anchor="middle">${esc(l)}</text>`).join('')}</g>`);
      y += h + 14;
      continue;
    }
    const k = s.kind || 'request';
    const marker = k === 'watch' ? `${d.id}-aw` : `${d.id}-a`;
    const x1 = ax[s.from], x2 = ax[s.to];
    if (s.from === s.to) {
      stepsSvg.push(`<g class="dg-edge dg-e-${k}"><path d="M${x1},${y} h34 v16 h-30" fill="none" marker-end="url(#${marker})"/><text class="dg-elabel" x="${x1 + 40}" y="${y + 12}">${esc(s.label)}</text></g>`);
      y += SH;
      continue;
    }
    const dir = x2 > x1 ? 1 : -1;
    stepsSvg.push(`<g class="dg-edge dg-e-${k}"><line x1="${x1 + dir * 4}" y1="${y}" x2="${x2 - dir * 6}" y2="${y}" marker-end="url(#${marker})"/><text class="dg-elabel" x="${(x1 + x2) / 2}" y="${y - 7}" text-anchor="middle">${esc(s.label)}</text></g>`);
    y += SH;
  }
  const H = y + 6;
  for (const a of d.actors) {
    const x = ax[a.id];
    body += `<line class="dg-life" x1="${x}" y1="${top + AH}" x2="${x}" y2="${H - 8}"/>`;
    body += `<g class="dg-node"><rect class="dg-shape dg-k-control" x="${x - BW / 2}" y="${top}" width="${BW}" height="${AH}" rx="9"/><text class="dg-label" x="${x}" y="${top + 25}" text-anchor="middle">${esc(a.label)}</text></g>`;
  }
  return frame(d.id, d.title, d.alt, W, H, body + stepsSvg.join(''));
}

export function renderStack(d) {
  const W = 560, pad = 16, LH = 48, gap = 8;
  const n = d.layers.length;
  const H = pad * 2 + n * LH + (n - 1) * gap;
  let out = '';
  d.layers.forEach((l, i) => {
    const y = H - pad - (i + 1) * LH - i * gap;
    const k = l.kind || 'layer';
    out += `<g class="dg-node"><rect class="dg-shape dg-l-${k}" x="${pad}" y="${y}" width="${W - pad * 2}" height="${LH}" rx="10"/>`
      + `<text class="dg-label" x="${pad + 16}" y="${y + (l.sub ? 21 : 29)}">${esc(l.label)}</text>`
      + (l.sub ? `<text class="dg-sub" x="${pad + 16}" y="${y + 38}">${esc(l.sub)}</text>` : '') + `</g>`;
  });
  return frame(d.id, d.title, d.alt, W, H, out);
}

export function renderDiagram(d) {
  const svg = d.type === 'sequence' ? renderSequence(d) : d.type === 'stack' ? renderStack(d) : renderFlow(d);
  return `<figure class="figure" id="fig-${esc(d.id)}"><div class="figure-scroll" tabindex="0" role="group" aria-label="${esc(d.title)} (scrolls sideways on small screens)">${svg}</div>`
    + `<figcaption><span class="fig-title">${esc(d.title)}</span><details class="fig-desc"><summary>Text description</summary><p>${esc(d.alt)}</p></details></figcaption></figure>`;
}
