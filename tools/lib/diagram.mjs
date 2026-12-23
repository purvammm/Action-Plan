// Diagram DSL -> inline SVG, rendered at build time.
// Visual language (prompt A11): rounded service boxes, solid arrows for calls,
// dashed arrows for events, cylinders for stores, an arch for the gateway.
// Colours come from CSS classes (.dg-*) so diagrams follow the theme.
//
// Types:
//  flow:     { type:'flow', id, title, desc, cols, rows?, nodes:[{id,label,sub?,kind,at:[col,row],w?:cells}],
//              edges:[{from,to,label?,style:'call'|'event'|'line'|'back', fromSide?, toSide?}] , groups?:[{label, from:[c,r], to:[c,r]}] }
//            kinds: service | store | gateway | actor | topic | box | note | external | state | decision
//  sequence: { type:'sequence', id, title, desc, actors:[{id,label,kind?}], steps:[{from,to,label,style?:'call'|'reply'|'event'|'self'} | {note:'text', over:[ids]} | {divider:'text'}] }
//  layers:   { type:'layers', id, title, desc, layers:[{label, sub?, kind?:'box'|'accent'|'muted'|'danger'}], direction?:'down'|'up', caption? }
//  timeline: { type:'timeline', id, title, desc, lanes:[{id,label}], events:[{lane, at (0..n), label, kind?:'ok'|'bad'|'wait'|'commit'|'rollback'}], ticks? }
//  raw:      { type:'raw', id, title, desc, svg:'<svg viewBox=...>...</svg>' } (must use dg-* classes, no inline colours)
import { esc } from './md.mjs';

const FONT = 14; // px in viewBox units
const CHAR = 7.4; // approximate glyph width at 14px for wrapping

function wrap(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function textBlock(x, y, lines, cls = 'dg-text', lh = 17) {
  const start = y - ((lines.length - 1) * lh) / 2;
  return lines
    .map((l, i) => `<text class="${cls}" x="${x}" y="${(start + i * lh).toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${esc(l)}</text>`)
    .join('');
}

function frame(d, w, h, body) {
  const tid = `dg-${d.id}-t`;
  const did = `dg-${d.id}-d`;
  return (
    `<figure class="diagram" id="fig-${esc(d.id)}">` +
    `<div class="diagram-scroll"><svg class="dg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="${tid} ${did}" xmlns="http://www.w3.org/2000/svg">` +
    `<title id="${tid}">${esc(d.title)}</title><desc id="${did}">${esc(d.desc)}</desc>` +
    `<defs>` +
    `<marker id="ah-${d.id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="dg-ah" d="M0,0 L10,5 L0,10 z"/></marker>` +
    `<marker id="ahe-${d.id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="dg-ah-event" d="M0,0 L10,5 L0,10 z"/></marker>` +
    `</defs>` +
    body +
    `</svg></div>` +
    `<figcaption><span class="fig-title">${esc(d.title)}</span><details class="fig-desc"><summary>Text description</summary><p>${esc(d.desc)}</p></details></figcaption>` +
    `</figure>`
  );
}

// ---------- flow ----------
function nodeShape(n, x, y, w, h) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const maxChars = Math.max(6, Math.floor((w - 16) / CHAR));
  const lines = wrap(n.label, maxChars);
  const sub = n.sub ? wrap(n.sub, Math.floor((w - 12) / 6.4)) : [];
  const total = lines.length + sub.length;
  const lh = 17;
  const top = cy - ((total - 1) * lh) / 2;
  const txt =
    lines.map((l, i) => `<text class="dg-text dg-strong" x="${cx}" y="${(top + i * lh).toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${esc(l)}</text>`).join('') +
    sub.map((l, i) => `<text class="dg-sub" x="${cx}" y="${(top + (lines.length + i) * lh).toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${esc(l)}</text>`).join('');
  switch (n.kind) {
    case 'store': {
      const ry = 9;
      return (
        `<g class="dg-node dg-store">` +
        `<path class="dg-shape" d="M${x},${y + ry} a${w / 2},${ry} 0 0 0 ${w},0 v${h - 2 * ry} a${w / 2},${ry} 0 0 1 ${-w},0 z"/>` +
        `<ellipse class="dg-shape" cx="${cx}" cy="${y + ry}" rx="${w / 2}" ry="${ry}"/>` +
        txt.replace(/y="([\d.]+)"/g, (m, v) => `y="${(parseFloat(v) + 6).toFixed(1)}"`) +
        `</g>`
      );
    }
    case 'gateway': {
      const r = Math.min(26, h / 2);
      return `<g class="dg-node dg-gateway"><path class="dg-shape" d="M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z"/>${txt}</g>`;
    }
    case 'actor': {
      return `<g class="dg-node dg-actor"><rect class="dg-shape" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"/>${txt}</g>`;
    }
    case 'topic': {
      // a log: box with segment lines
      const segs = [0.25, 0.5, 0.75].map((f) => `<line class="dg-seg" x1="${x + w * f}" y1="${y}" x2="${x + w * f}" y2="${y + 8}"/>`).join('');
      return `<g class="dg-node dg-topic"><rect class="dg-shape" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/>${segs}${txt}</g>`;
    }
    case 'note':
      return `<g class="dg-node dg-note"><rect class="dg-shape" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/>${txt}</g>`;
    case 'external':
      return `<g class="dg-node dg-external"><rect class="dg-shape" x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/>${txt}</g>`;
    case 'state':
      return `<g class="dg-node dg-state"><rect class="dg-shape" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"/>${txt}</g>`;
    case 'decision':
      return `<g class="dg-node dg-decision"><path class="dg-shape" d="M${cx},${y} L${x + w},${cy} L${cx},${y + h} L${x},${cy} Z"/>${txt}</g>`;
    case 'danger':
      return `<g class="dg-node dg-danger"><rect class="dg-shape" x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/>${txt}</g>`;
    case 'box':
      return `<g class="dg-node dg-box"><rect class="dg-shape" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>${txt}</g>`;
    case 'service':
    default:
      return `<g class="dg-node dg-service"><rect class="dg-shape" x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/>${txt}</g>`;
  }
}

function side(rect, s) {
  const { x, y, w, h } = rect;
  switch (s) {
    case 'top':
      return [x + w / 2, y];
    case 'bottom':
      return [x + w / 2, y + h];
    case 'left':
      return [x, y + h / 2];
    case 'right':
      return [x + w, y + h / 2];
  }
  return [x + w / 2, y + h / 2];
}

function autoSides(a, b) {
  const ax = a.x + a.w / 2,
    ay = a.y + a.h / 2,
    bx = b.x + b.w / 2,
    by = b.y + b.h / 2;
  const dx = bx - ax,
    dy = by - ay;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? ['right', 'left'] : ['left', 'right'];
  return dy >= 0 ? ['bottom', 'top'] : ['top', 'bottom'];
}

function renderFlow(d) {
  const cols = d.cols || Math.max(...d.nodes.map((n) => n.at[0] + (n.w || 1)));
  const rows = d.rows || Math.max(...d.nodes.map((n) => n.at[1] + 1));
  const cellW = d.cellW || 150;
  const cellH = d.cellH || 92;
  const nodeH = d.nodeH || 56;
  const gapX = 34;
  const pad = 16;
  const W = pad * 2 + cols * cellW;
  const H = pad * 2 + rows * cellH + (d.legend === false ? 0 : 0);
  const rects = {};
  let body = '';
  for (const g of d.groups || []) {
    const x = pad + g.from[0] * cellW + 4;
    const y = pad + g.from[1] * cellH + 2;
    const w = (g.to[0] - g.from[0] + 1) * cellW - 8;
    const h = (g.to[1] - g.from[1] + 1) * cellH - 4;
    body += `<g class="dg-group"><rect class="dg-group-box" x="${x}" y="${y}" width="${w}" height="${h}" rx="16"/><text class="dg-group-label" x="${x + 12}" y="${y + 16}">${esc(g.label)}</text></g>`;
  }
  for (const n of d.nodes) {
    const span = n.w || 1;
    const w = span * cellW - gapX;
    const h = n.h || nodeH;
    const x = pad + n.at[0] * cellW + gapX / 2;
    const y = pad + n.at[1] * cellH + (cellH - h) / 2;
    rects[n.id] = { x, y, w, h };
  }
  let edges = '';
  for (const e of d.edges || []) {
    const a = rects[e.from],
      b = rects[e.to];
    if (!a || !b) throw new Error(`diagram ${d.id}: edge ${e.from}->${e.to} references unknown node`);
    const [sa, sb] = e.fromSide && e.toSide ? [e.fromSide, e.toSide] : autoSides(a, b);
    const [x1, y1] = side(a, e.fromSide || sa);
    const [x2, y2] = side(b, e.toSide || sb);
    const style = e.style || 'call';
    const cls = style === 'event' ? 'dg-edge dg-event' : style === 'line' ? 'dg-edge dg-line' : style === 'back' ? 'dg-edge dg-back' : 'dg-edge dg-call';
    const marker = style === 'line' ? '' : style === 'event' ? ` marker-end="url(#ahe-${d.id})"` : ` marker-end="url(#ah-${d.id})"`;
    let path;
    if (e.curve) {
      const mx = (x1 + x2) / 2 + (e.curve || 0);
      const my = (y1 + y2) / 2 - Math.abs(e.curve || 0);
      path = `M${x1},${y1} Q${mx},${my} ${x2},${y2}`;
    } else if (x1 !== x2 && y1 !== y2 && (e.elbow ?? true)) {
      // orthogonal elbow
      const horizontalFirst = (e.fromSide || sa) === 'left' || (e.fromSide || sa) === 'right';
      path = horizontalFirst ? `M${x1},${y1} H${(x1 + x2) / 2} V${y2} H${x2}` : `M${x1},${y1} V${(y1 + y2) / 2} H${x2} V${y2}`;
    } else path = `M${x1},${y1} L${x2},${y2}`;
    edges += `<path class="${cls}" d="${path}" fill="none"${marker}/>`;
    if (e.label) {
      const lx = (x1 + x2) / 2 + (e.dx || 0);
      const ly = (y1 + y2) / 2 + (e.dy ?? -9);
      const lw = Math.min(e.label.length * 6.6 + 12, 220);
      edges += `<g class="dg-elabel"><rect x="${(lx - lw / 2).toFixed(1)}" y="${(ly - 10).toFixed(1)}" width="${lw.toFixed(1)}" height="19" rx="5"/><text class="dg-small" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${esc(e.label)}</text></g>`;
    }
  }
  for (const n of d.nodes) {
    const r = rects[n.id];
    body += nodeShape(n, r.x, r.y, r.w, r.h);
  }
  // edges drawn after group boxes, before labels; nodes above edges look cleaner
  return frame(d, W, H, body.replace(/(<g class="dg-node)/, edges + '$1'));
}

// ---------- sequence ----------
function renderSequence(d) {
  const n = d.actors.length;
  const colW = d.colW || Math.max(120, Math.min(170, 660 / n));
  const pad = 16;
  const headH = 44;
  const stepH = d.stepH || 40;
  const W = pad * 2 + n * colW;
  const xs = {};
  d.actors.forEach((a, i) => (xs[a.id] = pad + i * colW + colW / 2));
  let y = pad + headH + 22;
  let body = '';
  const heads = d.actors
    .map((a) => {
      const x = xs[a.id];
      const w = colW - 18;
      const shape = nodeShape({ label: a.label, kind: a.kind || 'service' }, x - w / 2, pad, w, headH);
      return shape;
    })
    .join('');
  let msgs = '';
  for (const s of d.steps) {
    if (s.divider) {
      msgs += `<line class="dg-divider" x1="${pad}" y1="${y - 6}" x2="${W - pad}" y2="${y - 6}"/><text class="dg-small dg-divider-text" x="${W / 2}" y="${y - 12}" text-anchor="middle">${esc(s.divider)}</text>`;
      y += stepH * 0.8;
      continue;
    }
    if (s.note) {
      const ids = s.over || [d.actors[0].id];
      const x1 = Math.min(...ids.map((i) => xs[i])) - colW / 2 + 12;
      const x2 = Math.max(...ids.map((i) => xs[i])) + colW / 2 - 12;
      const lines = wrap(s.note, Math.floor((x2 - x1 - 12) / 6.6));
      const h = 12 + lines.length * 16;
      msgs += `<g class="dg-note"><rect class="dg-shape" x="${x1}" y="${y - 14}" width="${x2 - x1}" height="${h}" rx="5"/>${lines
        .map((l, i) => `<text class="dg-small" x="${(x1 + x2) / 2}" y="${y - 14 + 14 + i * 16}" text-anchor="middle" dominant-baseline="middle">${esc(l)}</text>`)
        .join('')}</g>`;
      y += h + 14;
      continue;
    }
    const x1 = xs[s.from],
      x2 = xs[s.to];
    if (x1 == null || x2 == null) throw new Error(`diagram ${d.id}: step ${s.from}->${s.to} references unknown actor`);
    const style = s.style || 'call';
    const cls = style === 'reply' ? 'dg-edge dg-reply' : style === 'event' ? 'dg-edge dg-event' : style === 'bad' ? 'dg-edge dg-bad' : 'dg-edge dg-call';
    const marker = style === 'event' ? `url(#ahe-${d.id})` : `url(#ah-${d.id})`;
    if (s.from === s.to || style === 'self') {
      msgs += `<path class="${cls}" d="M${x1},${y} h28 v16 h-26" fill="none" marker-end="${marker}"/><text class="dg-small" x="${x1 + 34}" y="${y + 8}" dominant-baseline="middle">${esc(s.label)}</text>`;
      y += stepH + 6;
      continue;
    }
    const dir = x2 > x1 ? 1 : -1;
    msgs += `<path class="${cls}" d="M${x1 + dir * 3},${y} L${x2 - dir * 3},${y}" fill="none" marker-end="${marker}"/>`;
    const lines = wrap(s.label, Math.floor(Math.abs(x2 - x1) / 6.4) || 12);
    msgs += lines
      .map((l, i) => `<text class="dg-small dg-msg" x="${(x1 + x2) / 2}" y="${y - 8 - (lines.length - 1 - i) * 14}" text-anchor="middle">${esc(l)}</text>`)
      .join('');
    y += stepH + (lines.length - 1) * 14;
  }
  const H = y + pad;
  const lifelines = d.actors.map((a) => `<line class="dg-lifeline" x1="${xs[a.id]}" y1="${pad + headH}" x2="${xs[a.id]}" y2="${H - pad}"/>`).join('');
  body = lifelines + heads + msgs;
  return frame(d, W, H, body);
}

// ---------- layers ----------
function renderLayers(d) {
  const W = d.width || 560;
  const pad = 16;
  const lh = d.layerH || 50;
  const gap = 14;
  let y = pad;
  let body = '';
  d.layers.forEach((l, i) => {
    const kind = l.kind || 'box';
    const x = pad + (l.indent || 0) * 24;
    const w = W - pad * 2 - (l.indent || 0) * 48;
    const lines = wrap(l.label, Math.floor((w - 20) / CHAR));
    const sub = l.sub ? wrap(l.sub, Math.floor((w - 20) / 6.4)) : [];
    const h = Math.max(lh, 18 + (lines.length + sub.length) * 17);
    body += `<g class="dg-layer dg-layer-${kind}"><rect class="dg-shape" x="${x}" y="${y}" width="${w}" height="${h}" rx="12"/>`;
    const top = y + h / 2 - ((lines.length + sub.length - 1) * 17) / 2;
    body += lines.map((t, k) => `<text class="dg-text dg-strong" x="${W / 2}" y="${(top + k * 17).toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${esc(t)}</text>`).join('');
    body += sub.map((t, k) => `<text class="dg-sub" x="${W / 2}" y="${(top + (lines.length + k) * 17).toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${esc(t)}</text>`).join('');
    body += `</g>`;
    y += h;
    if (i < d.layers.length - 1) {
      const up = d.direction === 'up';
      body += up
        ? `<path class="dg-edge dg-call" d="M${W / 2},${y + gap - 2} L${W / 2},${y + 2}" marker-end="url(#ah-${d.id})"/>`
        : `<path class="dg-edge dg-call" d="M${W / 2},${y + 2} L${W / 2},${y + gap - 2}" marker-end="url(#ah-${d.id})"/>`;
      y += gap;
    }
  });
  if (d.caption) {
    y += 22;
    body += `<text class="dg-small" x="${W / 2}" y="${y - 6}" text-anchor="middle">${esc(d.caption)}</text>`;
  }
  return frame(d, W, y + pad, body);
}

// ---------- timeline ----------
function renderTimeline(d) {
  const lanes = d.lanes;
  const ticks = d.ticks || Math.max(...d.events.map((e) => e.at)) + 1;
  const laneH = 64;
  const labelW = d.labelW || 120;
  const stepW = d.stepW || 118;
  const pad = 16;
  const W = pad * 2 + labelW + ticks * stepW;
  const H = pad * 2 + lanes.length * laneH + 26;
  let body = '';
  lanes.forEach((l, i) => {
    const y = pad + i * laneH + laneH / 2;
    body += `<text class="dg-text dg-strong" x="${pad}" y="${y}" dominant-baseline="middle">${esc(l.label)}</text>`;
    body += `<line class="dg-lifeline" x1="${pad + labelW}" y1="${y}" x2="${W - pad}" y2="${y}"/>`;
  });
  for (let t = 0; t < ticks; t++) {
    const x = pad + labelW + t * stepW + stepW / 2;
    body += `<text class="dg-small dg-muted" x="${x}" y="${H - pad}" text-anchor="middle">t${t + 1}</text>`;
  }
  for (const e of d.events) {
    const li = lanes.findIndex((l) => l.id === e.lane);
    if (li < 0) throw new Error(`diagram ${d.id}: event lane ${e.lane} unknown`);
    const cx = pad + labelW + e.at * stepW + stepW / 2;
    const cy = pad + li * laneH + laneH / 2;
    const w = stepW - 10;
    const lines = wrap(e.label, Math.floor((w - 10) / 6.4));
    const h = Math.max(30, 10 + lines.length * 14);
    body += `<g class="dg-tl dg-tl-${e.kind || 'ok'}"><rect class="dg-shape" x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="8"/>${lines
      .map((t, k) => `<text class="dg-small" x="${cx}" y="${(cy - ((lines.length - 1) * 14) / 2 + k * 14).toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${esc(t)}</text>`)
      .join('')}</g>`;
  }
  return frame(d, W, H, body);
}

function renderRaw(d) {
  const m = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(d.svg);
  if (!m) throw new Error(`diagram ${d.id}: raw svg needs viewBox="0 0 W H"`);
  if (/fill="#|stroke="#|style="[^"]*(fill|stroke|color)\s*:/i.test(d.svg)) throw new Error(`diagram ${d.id}: raw svg must use dg-* classes, not inline colours`);
  if (/<script|on\w+=/i.test(d.svg)) throw new Error(`diagram ${d.id}: raw svg may not contain scripts or event handlers`);
  const inner = d.svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  return frame(d, +m[1], +m[2], inner);
}

export function renderDiagram(d) {
  if (!d || !d.id || !d.title || !d.desc) throw new Error(`diagram needs id, title and desc: ${JSON.stringify(d).slice(0, 120)}`);
  switch (d.type) {
    case 'flow':
      return renderFlow(d);
    case 'sequence':
      return renderSequence(d);
    case 'layers':
      return renderLayers(d);
    case 'timeline':
      return renderTimeline(d);
    case 'raw':
      return renderRaw(d);
    default:
      throw new Error(`diagram ${d.id}: unknown type ${d.type}`);
  }
}
