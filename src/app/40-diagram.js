/* 40-diagram.js — GA.diagram.render(spec, {narrow}) -> SVG string, from the diagram DSL in docs/AUTHORING.md §7.
 * Pure string output (no DOM), theme colours through CSS variables only, role="img" with <title>/<desc>.
 * Wide layouts target a viewBox about 760 px wide (shown at 700 px or more); narrow layouts are about 340 px wide
 * and vertical, so text stays at or above 12 px on a 320 px phone. Icons follow the course motif. */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});
  let UID = 0;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CW = 0.56; // average glyph width / font size for the UI font

  function wrap(text, maxPx, fs) {
    const words = String(text == null ? '' : text).split(/\s+/).filter(Boolean);
    const max = Math.max(4, Math.floor(maxPx / (fs * CW)));
    const lines = [];
    let cur = '';
    for (const w of words) {
      if (!cur) cur = w;
      else if ((cur + ' ' + w).length <= max) cur += ' ' + w;
      else { lines.push(cur); cur = w; }
      while (cur.length > max + 2) { lines.push(cur.slice(0, max)); cur = cur.slice(max); }
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  function textBlock(lines, x, y, fs, opts) {
    const o = opts || {};
    const lh = fs * 1.25;
    const start = y - ((lines.length - 1) * lh) / 2;
    return lines.map((l, i) => `<text x="${x.toFixed(1)}" y="${(start + i * lh).toFixed(1)}" font-size="${fs}" text-anchor="${o.anchor || 'middle'}" dominant-baseline="middle" fill="${o.fill || 'var(--fg)'}"${o.weight ? ` font-weight="${o.weight}"` : ''}>${esc(l)}</text>`).join('');
  }

  // ------------------------------------------------------------------ icons (24x24, stroke = currentColor)
  const ICON = {
    doc: '<rect x="7" y="3" width="12" height="15" rx="2"/><rect x="4" y="6" width="12" height="15" rx="2" fill="var(--surface)"/><path d="M7 11h6M7 14h6M7 17h4"/>',
    db: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-13"/><g fill="currentColor" stroke="none"><circle cx="8.5" cy="11" r=".9"/><circle cx="12" cy="11" r=".9"/><circle cx="15.5" cy="11" r=".9"/><circle cx="8.5" cy="15" r=".9"/><circle cx="12" cy="15" r=".9"/><circle cx="15.5" cy="15" r=".9"/></g>',
    sql: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-13M4.5 12c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8"/>',
    tool: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M14.5 7.2a3 3 0 0 0-3.9 3.9l-3.6 3.6a1.2 1.2 0 0 0 1.7 1.7l3.6-3.6a3 3 0 0 0 3.9-3.9l-1.8 1.8-1.6-.3-.3-1.6z"/>',
    guard: '<path d="M12 2.8 4.5 5.6v6c0 4.6 3.1 8.1 7.5 9.6 4.4-1.5 7.5-5 7.5-9.6v-6z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>',
    agent: '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19.2 3.8v4.1h-4.1"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
    model: '<rect x="3" y="5" width="8" height="6" rx="1.8"/><rect x="13" y="5" width="8" height="6" rx="1.8" fill="currentColor" fill-opacity=".25"/><rect x="3" y="13" width="11" height="6" rx="1.8" fill="currentColor" fill-opacity=".25"/><rect x="16" y="13" width="5" height="6" rx="1.8"/>',
    user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6"/>',
    api: '<path d="M8 4c-2 0-3 1-3 3v2.5c0 1.2-.8 2-2 2.5 1.2.5 2 1.3 2 2.5V17c0 2 1 3 3 3M16 4c2 0 3 1 3 3v2.5c0 1.2.8 2 2 2.5-1.2.5-2 1.3-2 2.5V17c0 2-1 3-3 3"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
    cache: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M13 7 9.5 12.5h3L11 17l3.5-5.5h-3z" fill="currentColor"/>',
    queue: '<rect x="2.5" y="8" width="5" height="8" rx="1.2"/><rect x="9.5" y="8" width="5" height="8" rx="1.2"/><rect x="16.5" y="8" width="5" height="8" rx="1.2" fill="currentColor" fill-opacity=".25"/>',
    code: '<path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5M13.5 5l-3 14"/>',
    chart: '<path d="M4 20V11M10 20V5M16 20v-6M21 20H3"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    gpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 3v3M12 3v3M15 3v3M9 18v3M12 18v3M15 18v3M3 9h3M3 12h3M3 15h3M18 9h3M18 12h3M18 15h3"/>',
    browser: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 8.5h18"/><circle cx="6" cy="6.3" r=".7" fill="currentColor"/><circle cx="8.4" cy="6.3" r=".7" fill="currentColor"/>',
    mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6.5L20.5 7"/>',
    check: '<circle cx="12" cy="12" r="8.5"/><path d="m8 12.2 2.8 2.8L16.2 9.5"/>',
  };
  function iconSvg(name, x, y, size, color) {
    if (!name || name === 'none' || !ICON[name]) return '';
    const s = size / 24;
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(3)})" fill="none" stroke="${color || 'var(--accent)'}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="color:${color || 'var(--accent)'}">${ICON[name]}</g>`;
  }
  function iconStandalone(name) {
    if (!ICON[name]) return '';
    return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON[name]}</svg>`;
  }

  function frame(spec, w, h, body, uid) {
    const t = `dg${uid}-t`, d = `dg${uid}-d`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(w)} ${Math.ceil(h)}" role="img" aria-labelledby="${t} ${d}" style="max-width:${Math.ceil(w * 1.15)}px;margin:auto;font-family:var(--font-ui)">` +
      `<title id="${t}">${esc(spec.title || 'Diagram')}</title><desc id="${d}">${esc(spec.alt || '')}</desc>` +
      `<defs>${marker(`ah${uid}`, 'var(--muted)')}${marker(`aa${uid}`, 'var(--accent)')}${marker(`aw${uid}`, 'var(--warn)')}</defs>${body}</svg>`;
  }
  function marker(id, color) { return `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${color}"/></marker>`; }
  function edgeStyle(e, uid) {
    const warn = e.tone === 'warn';
    const st = e.style || 'solid';
    const color = warn ? 'var(--warn)' : st === 'dashed' ? 'var(--accent)' : 'var(--muted)';
    const m = warn ? `aw${uid}` : st === 'dashed' ? `aa${uid}` : `ah${uid}`;
    const dash = st === 'dashed' ? ' stroke-dasharray="7 5"' : st === 'dotted' ? ' stroke-dasharray="2 4"' : '';
    return { attrs: `fill="none" stroke="${color}" stroke-width="1.8"${dash} marker-end="url(#${m})"`, color };
  }
  function label(x, y, text, fs, maxW, color) {
    if (!text) return '';
    const lines = wrap(text, maxW, fs);
    const w = Math.min(maxW, Math.max(...lines.map((l) => l.length)) * fs * CW) + 10;
    const hgt = lines.length * fs * 1.25 + 4;
    return `<rect x="${(x - w / 2).toFixed(1)}" y="${(y - hgt / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${hgt.toFixed(1)}" rx="5" fill="var(--surface)" opacity=".92"/>` + textBlock(lines, x, y, fs, { fill: color || 'var(--fg-2)' });
  }

  // ------------------------------------------------------------------ flow
  function ranks(nodes, edges) {
    const id2 = {}; nodes.forEach((n, i) => { id2[n.id] = i; });
    const out = nodes.map(() => []), indeg = nodes.map(() => 0);
    const back = new Set();
    // DFS to find back edges (cycles)
    const state = nodes.map(() => 0);
    const adj = nodes.map(() => []);
    edges.forEach((e, k) => { if (id2[e.from] != null && id2[e.to] != null) adj[id2[e.from]].push([id2[e.to], k]); });
    const dfs = (u) => { state[u] = 1; for (const [v, k] of adj[u]) { if (state[v] === 1) back.add(k); else if (!state[v]) dfs(v); } state[u] = 2; };
    nodes.forEach((n, i) => { if (!state[i]) dfs(i); });
    edges.forEach((e, k) => { if (back.has(k) || id2[e.from] == null || id2[e.to] == null || e.from === e.to) return; out[id2[e.from]].push(id2[e.to]); indeg[id2[e.to]]++; });
    const rank = nodes.map(() => 0);
    const q = []; indeg.forEach((d, i) => { if (!d) q.push(i); });
    const deg = indeg.slice();
    while (q.length) { const u = q.shift(); for (const v of out[u]) { rank[v] = Math.max(rank[v], rank[u] + 1); if (--deg[v] === 0) q.push(v); } }
    return { rank, back };
  }
  function flow(spec, narrow, uid) {
    const nodes = spec.nodes || [], edges = spec.edges || [];
    const tb = narrow || spec.direction === 'tb';
    const { rank, back } = ranks(nodes, edges);
    const nR = Math.max(...rank, 0) + 1;
    const byRank = Array.from({ length: nR }, () => []);
    nodes.forEach((n, i) => byRank[rank[i]].push(i));
    const maxIn = Math.max(...byRank.map((r) => r.length), 1);
    const fs = narrow ? 13.5 : 14;
    let W, nodeW, nodeH = narrow ? 58 : 64, gapR, gapN;
    if (tb) {
      W = narrow ? 340 : Math.max(420, Math.min(760, maxIn * 190 + 40));
      gapN = 14; gapR = 46;
      nodeW = Math.min(narrow ? 300 : 200, (W - 24 - (maxIn - 1) * gapN) / maxIn);
    } else {
      const maxLab = Math.max(0, ...edges.map((e) => Math.min(110, String(e.label || '').length * 12 * CW)));
      gapR = Math.max(58, Math.min(118, maxLab + 22)); gapN = 22;
      nodeW = Math.max(118, Math.min(170, (760 - 24 - (nR - 1) * gapR) / nR));
      W = 24 + nR * nodeW + (nR - 1) * gapR;
    }
    // node heights depend on wrapped labels
    const lines = nodes.map((n) => wrap(n.label, nodeW - (n.icon && n.icon !== 'none' ? 44 : 16), fs));
    const subs = nodes.map((n) => (n.sub ? wrap(String(n.sub).replace(/^local\.|^hf\./, (m) => m), nodeW - 44, fs - 2.5) : []));
    const hts = nodes.map((n, i) => Math.max(nodeH, 18 + lines[i].length * fs * 1.25 + subs[i].length * (fs - 2) * 1.2));
    const pos = [];
    let H;
    if (tb) {
      let y = 16;
      for (const r of byRank) {
        const rowH = Math.max(...r.map((i) => hts[i]));
        const total = r.length * nodeW + (r.length - 1) * gapN;
        let x = (W - total) / 2;
        for (const i of r) { pos[i] = { x, y: y + (rowH - hts[i]) / 2, w: nodeW, h: hts[i] }; x += nodeW + gapN; }
        y += rowH + gapR;
      }
      H = y - gapR + 16;
    } else {
      const colH = byRank.map((r) => r.reduce((a, i) => a + hts[i], 0) + (r.length - 1) * gapN);
      H = Math.max(...colH) + 32;
      byRank.forEach((r, ri) => {
        let y = (H - colH[ri]) / 2;
        for (const i of r) { pos[i] = { x: 12 + ri * (nodeW + gapR), y, w: nodeW, h: hts[i] }; y += hts[i] + gapN; }
      });
    }
    const id2 = {}; nodes.forEach((n, i) => { id2[n.id] = i; });
    if ((spec.groups || []).length) { for (const p of pos) if (p) p.y += 22; H += 22; }
    let body = '';
    let labels = '';
    // groups
    for (const g of spec.groups || []) {
      const ps = (g.nodes || []).map((id) => pos[id2[id]]).filter(Boolean);
      if (!ps.length) continue;
      const x0 = Math.min(...ps.map((p) => p.x)) - 8, y0 = Math.min(...ps.map((p) => p.y)) - 24, x1 = Math.max(...ps.map((p) => p.x + p.w)) + 8, y1 = Math.max(...ps.map((p) => p.y + p.h)) + 8;
      body += `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" rx="12" fill="var(--accent-soft)" fill-opacity=".45" stroke="var(--accent)" stroke-opacity=".45" stroke-dasharray="5 4"/>`;
      body += `<text x="${x0 + 10}" y="${y0 + 14}" font-size="12.5" font-weight="700" fill="var(--accent-ink)">${esc(g.label || '')}</text>`;
      H = Math.max(H, y1 + 8);
    }
    // edges
    edges.forEach((e, k) => {
      const a = pos[id2[e.from]], b = pos[id2[e.to]];
      if (!a || !b) return;
      const st = edgeStyle(e, uid);
      let path, lx, ly;
      if (e.from === e.to) {
        const x = a.x + a.w, y = a.y + a.h / 2;
        path = `M${x} ${y - 10} C ${x + 34} ${y - 30}, ${x + 34} ${y + 30}, ${x} ${y + 10}`; lx = x + 30; ly = y - 26;
      } else if (tb) {
        const back_ = back.has(k) || b.y <= a.y;
        if (!back_) {
          const x1 = a.x + a.w / 2, y1 = a.y + a.h, x2 = b.x + b.w / 2, y2 = b.y - 2;
          const my = (y1 + y2) / 2;
          path = `M${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`; lx = (x1 + x2) / 2; ly = my;
        } else {
          const side = Math.max(a.x + a.w, b.x + b.w) + 16;
          const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x + b.w + 2, y2 = b.y + b.h / 2;
          path = `M${x1} ${y1} C ${side + 10} ${y1}, ${side + 10} ${y2}, ${x2} ${y2}`; lx = Math.min(W - 40, side); ly = (y1 + y2) / 2;
        }
      } else {
        const fwd = !back.has(k) && b.x > a.x;
        const between = fwd ? pos.filter((q, qi) => q && q.x > a.x + 1 && q.x < b.x - 1 && qi !== id2[e.from] && qi !== id2[e.to]) : [];
        const blocked = between.some((q) => { const yy = (a.y + a.h / 2 + b.y + b.h / 2) / 2; return yy > q.y - 6 && yy < q.y + q.h + 6; });
        if (fwd && !blocked) {
          const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x - 2, y2 = b.y + b.h / 2;
          const mx = (x1 + x2) / 2;
          path = `M${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`; lx = mx; ly = (y1 + y2) / 2 - (Math.abs(y2 - y1) < 4 ? 14 : 0);
        } else if (fwd) {
          const top = Math.min(...between.map((q) => q.y)), bottom = Math.max(...between.map((q) => q.y + q.h));
          const above = (a.y + a.h / 2) - top < bottom - (a.y + a.h / 2);
          const lane = above ? top - 16 : bottom + 16;
          const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x - 2, y2 = b.y + b.h / 2;
          path = `M${x1} ${y1} C ${x1 + 40} ${lane}, ${x2 - 40} ${lane}, ${x2} ${y2}`; lx = (x1 + x2) / 2; ly = lane + (above ? 6 : -6);
          if (above && lane < 12) { for (const p of pos) if (p) p.y += 12 - lane; H += 12 - lane; }
          H = Math.max(H, lane + 22);
        } else {
          const below = Math.max(a.y + a.h, b.y + b.h) + 26;
          const x1 = a.x + a.w / 2, y1 = a.y + a.h, x2 = b.x + b.w / 2, y2 = b.y + b.h + 2;
          path = `M${x1} ${y1} C ${x1} ${below}, ${x2} ${below}, ${x2} ${y2}`; lx = (x1 + x2) / 2; ly = below - 6;
          H = Math.max(H, below + 18);
        }
      }
      body += `<path d="${path}" ${st.attrs}/>`;
      if (e.label) labels += label(lx, ly, e.label, 12, tb ? 150 : Math.max(64, gapR - 4), st.color === 'var(--muted)' ? 'var(--fg-2)' : st.color);
    });
    // nodes
    nodes.forEach((n, i) => {
      const p = pos[i];
      const warn = n.tone === 'warn';
      const accent = n.tone === 'accent';
      body += `<rect x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}" width="${p.w.toFixed(1)}" height="${p.h.toFixed(1)}" rx="12" fill="${accent ? 'var(--accent-soft)' : 'var(--surface)'}" stroke="${warn ? 'var(--warn)' : accent ? 'var(--accent)' : 'var(--border-strong)'}" stroke-width="${warn || accent ? 1.8 : 1.2}"/>`;
      const hasIcon = n.icon && n.icon !== 'none' && ICON[n.icon];
      const tx = hasIcon ? p.x + 40 : p.x + p.w / 2;
      if (hasIcon) body += iconSvg(n.icon, p.x + 10, p.y + p.h / 2 - 12, 24, warn ? 'var(--warn)' : 'var(--accent)');
      const all = lines[i].length + subs[i].length;
      const blockH = lines[i].length * fs * 1.25 + subs[i].length * (fs - 2) * 1.2;
      let y = p.y + p.h / 2 - blockH / 2 + fs * 0.62;
      for (const l of lines[i]) { body += `<text x="${tx.toFixed(1)}" y="${y.toFixed(1)}" font-size="${fs}" font-weight="650" text-anchor="${hasIcon ? 'start' : 'middle'}" dominant-baseline="middle" fill="var(--fg)">${esc(l)}</text>`; y += fs * 1.25; }
      for (const l of subs[i]) { body += `<text x="${tx.toFixed(1)}" y="${y.toFixed(1)}" font-size="${fs - 2}" text-anchor="${hasIcon ? 'start' : 'middle'}" dominant-baseline="middle" fill="var(--muted)">${esc(l)}</text>`; y += (fs - 2) * 1.2; }
      void all;
    });
    return frame(spec, W, H, body + labels, uid);
  }

  // ------------------------------------------------------------------ sequence
  function sequence(spec, narrow, uid) {
    const actors = spec.actors || [], steps = spec.steps || [];
    const n = Math.max(actors.length, 1);
    const W = narrow ? 340 : Math.max(480, Math.min(780, n * 170));
    const fs = narrow ? 13 : 14;
    const colW = (W - 20) / n;
    const xOf = {}; actors.forEach((a, i) => { xOf[a.id] = 10 + colW * (i + 0.5); });
    const headH = narrow ? 58 : 62;
    let body = '';
    const top = 10;
    actors.forEach((a, i) => {
      const x = xOf[a.id], bw = Math.min(colW - 8, narrow ? 160 : 150);
      const lines = wrap(a.label, bw - 10, fs);
      body += `<rect x="${(x - bw / 2).toFixed(1)}" y="${top}" width="${bw.toFixed(1)}" height="${headH}" rx="10" fill="var(--surface)" stroke="var(--border-strong)"/>`;
      if (a.icon && ICON[a.icon]) body += iconSvg(a.icon, x - 10, top + 6, 20);
      body += textBlock(lines, x, top + (a.icon && ICON[a.icon] ? 40 : headH / 2), fs, { weight: 650 });
    });
    let y = top + headH + 26;
    const rows = [];
    for (const s of steps) {
      const x1 = xOf[s.from], x2 = xOf[s.to];
      if (x1 == null || x2 == null) continue;
      const span = Math.max(Math.abs(x2 - x1) - 12, Math.min(W - 24, colW * 2.2));
      const lines = wrap(s.label || '', s.from === s.to ? Math.min(W - x1 - 40, colW * 1.6) : span, fs - 1);
      const noteLines = s.note ? wrap(s.note, Math.max(span, colW), fs - 2.5) : [];
      const hgt = lines.length * (fs - 1) * 1.25 + noteLines.length * (fs - 2.5) * 1.2 + (s.from === s.to ? 30 : 18);
      rows.push({ s, x1, x2, y, lines, noteLines });
      y += hgt + 10;
    }
    const H = y + 6;
    actors.forEach((a) => { body = `<line x1="${xOf[a.id]}" y1="${top + headH}" x2="${xOf[a.id]}" y2="${H - 6}" stroke="var(--border-strong)" stroke-dasharray="3 4"/>` + body; });
    for (const r of rows) {
      const st = edgeStyle(r.s, uid);
      const labelH = r.lines.length * (fs - 1) * 1.25;
      const ay = r.y + labelH + 4;
      if (r.s.from === r.s.to) {
        body += `<path d="M${r.x1} ${ay} h 28 v 18 h -26" ${st.attrs}/>`;
        body += textBlock(r.lines, r.x1 + 34, r.y + labelH / 2, fs - 1, { anchor: 'start', fill: 'var(--fg-2)' });
      } else {
        const dir = r.x2 > r.x1 ? 1 : -1;
        body += `<line x1="${r.x1 + dir * 3}" y1="${ay}" x2="${r.x2 - dir * 5}" y2="${ay}" ${st.attrs}/>`;
        const lw = Math.max(...r.lines.map((l) => l.length)) * (fs - 1) * CW;
        const cx = Math.max(lw / 2 + 6, Math.min(W - lw / 2 - 6, (r.x1 + r.x2) / 2));
        body += `<rect x="${(cx - lw / 2 - 4).toFixed(1)}" y="${(r.y - 2).toFixed(1)}" width="${(lw + 8).toFixed(1)}" height="${(labelH + 2).toFixed(1)}" rx="4" fill="var(--surface)" opacity=".9"/>`;
        body += textBlock(r.lines, cx, r.y + labelH / 2, fs - 1, { fill: st.color === 'var(--muted)' ? 'var(--fg-2)' : st.color });
      }
      if (r.noteLines.length) body += textBlock(r.noteLines, (r.x1 + r.x2) / 2, ay + 14 + ((r.noteLines.length - 1) * (fs - 2.5) * 1.2) / 2, fs - 2.5, { fill: 'var(--muted)' });
    }
    return frame(spec, W, H, body, uid);
  }

  // ------------------------------------------------------------------ stack
  function stack(spec, narrow, uid) {
    const layers = spec.layers || [];
    const W = narrow ? 340 : 640, fs = narrow ? 13.5 : 15;
    let y = 10, body = '';
    for (const l of layers) {
      const lines = wrap(l.label, W - 40, fs), subs = l.sub ? wrap(l.sub, W - 40, fs - 2) : [];
      const hgt = 22 + lines.length * fs * 1.25 + subs.length * (fs - 2) * 1.25;
      const tone = l.tone || '';
      const fill = tone === 'accent' ? 'var(--accent-soft)' : tone === 'warn' ? 'var(--warn-soft)' : tone === 'ok' ? 'var(--ok-soft)' : tone === 'muted' ? 'var(--surface-2)' : 'var(--surface)';
      const stroke = tone === 'accent' ? 'var(--accent)' : tone === 'warn' ? 'var(--warn)' : tone === 'ok' ? 'var(--ok)' : 'var(--border-strong)';
      body += `<rect x="10" y="${y}" width="${W - 20}" height="${hgt.toFixed(1)}" rx="12" fill="${fill}" stroke="${stroke}"/>`;
      let ty = y + 11 + fs * 0.62;
      for (const ln of lines) { body += `<text x="${W / 2}" y="${ty.toFixed(1)}" font-size="${fs}" font-weight="650" text-anchor="middle" dominant-baseline="middle" fill="var(--fg)">${esc(ln)}</text>`; ty += fs * 1.25; }
      for (const ln of subs) { body += `<text x="${W / 2}" y="${ty.toFixed(1)}" font-size="${fs - 2}" text-anchor="middle" dominant-baseline="middle" fill="var(--muted)">${esc(ln)}</text>`; ty += (fs - 2) * 1.25; }
      y += hgt + 8;
    }
    return frame(spec, W, y + 2, body, uid);
  }

  // ------------------------------------------------------------------ bars
  function bars(spec, narrow, uid) {
    const items = spec.bars || [];
    const W = narrow ? 340 : 680, fs = narrow ? 13 : 14;
    const max = Math.max(...items.map((b) => Math.abs(Number(b.value) || 0)), 1e-9);
    const labelW = narrow ? 0 : Math.min(240, Math.max(...items.map((b) => String(b.label).length)) * fs * CW + 16);
    const barX = narrow ? 10 : labelW + 14, barMax = W - barX - 80;
    let y = 10, body = '';
    const unit = spec.unit ? ` ${spec.unit}` : '';
    for (const b of items) {
      const v = Number(b.value) || 0;
      if (narrow) { body += `<text x="10" y="${y + 9}" font-size="${fs}" fill="var(--fg)" dominant-baseline="middle">${esc(b.label)}</text>`; y += 20; }
      else body += textBlock(wrap(b.label, labelW - 8, fs), labelW, y + 11, fs, { anchor: 'end' });
      const w = Math.max(2, (Math.abs(v) / max) * barMax);
      body += `<rect x="${barX}" y="${y}" width="${w.toFixed(1)}" height="22" rx="5" fill="${b.tone === 'warn' ? 'var(--warn)' : 'var(--accent)'}" fill-opacity="${b.tone === 'muted' ? 0.4 : 0.85}"/>`;
      body += `<text x="${(barX + w + 6).toFixed(1)}" y="${y + 11}" font-size="${fs - 1}" dominant-baseline="middle" fill="var(--fg-2)" style="font-variant-numeric:tabular-nums">${esc(fmtNum(v) + unit)}</text>`;
      y += 30;
      if (b.note) { body += `<text x="${barX}" y="${y - 2}" font-size="12" fill="var(--muted)">${esc(b.note)}</text>`; y += 16; }
    }
    if (spec.caption) { body += textBlock(wrap(spec.caption, W - 20, 12.5), W / 2, y + 10, 12.5, { fill: 'var(--muted)' }); y += 26; }
    return frame(spec, W, y + 4, body, uid);
  }
  function fmtNum(v) { const a = Math.abs(v); return a >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 0 }) : a >= 10 ? v.toFixed(1).replace(/\.0$/, '') : a >= 1 ? v.toFixed(2).replace(/0$/, '').replace(/\.0$/, '') : v.toFixed(3).replace(/0+$/, '').replace(/\.$/, ''); }

  // ------------------------------------------------------------------ grid (heatmap)
  function grid(spec, narrow, uid) {
    const rows = spec.rows || [], cols = spec.cols || [], vals = spec.values || [];
    const fs = narrow ? 12 : 13;
    const rowLabW = Math.min(narrow ? 90 : 150, Math.max(...rows.map((r) => String(r).length), 2) * fs * CW + 12);
    const W = narrow ? 340 : Math.min(760, rowLabW + cols.length * 64 + 20);
    const cell = Math.max(22, Math.min(64, (W - rowLabW - 16) / Math.max(cols.length, 1)));
    const colLabH = Math.min(70, Math.max(...cols.map((c) => String(c).length), 2) * fs * CW * (cell < 40 ? 0.75 : 0.3) + 20);
    let body = '';
    cols.forEach((c, j) => {
      const x = rowLabW + j * cell + cell / 2;
      if (cell < 40) body += `<text x="${x}" y="${colLabH - 6}" font-size="${fs}" fill="var(--fg-2)" text-anchor="start" transform="rotate(-50 ${x} ${colLabH - 6})">${esc(c)}</text>`;
      else body += textBlock(wrap(c, cell - 4, fs), x, colLabH / 2 + 4, fs, { fill: 'var(--fg-2)' });
    });
    rows.forEach((r, i) => {
      const y = colLabH + i * cell;
      body += textBlock(wrap(r, rowLabW - 10, fs), rowLabW - 8, y + cell / 2, fs, { anchor: 'end', fill: 'var(--fg-2)' });
      (vals[i] || []).forEach((v, j) => {
        const x = rowLabW + j * cell;
        const t = Math.max(0, Math.min(1, Number(v) || 0));
        body += `<rect x="${x + 1}" y="${y + 1}" width="${cell - 2}" height="${cell - 2}" rx="4" fill="var(--accent)" fill-opacity="${(0.06 + t * 0.9).toFixed(2)}" stroke="var(--border)"/>`;
        if (cell >= 30) body += `<text x="${x + cell / 2}" y="${y + cell / 2}" font-size="${Math.min(fs, cell / 3)}" text-anchor="middle" dominant-baseline="middle" fill="${t > 0.55 ? 'var(--accent-fg)' : 'var(--fg)'}">${esc(fmtNum(Number(v) || 0))}</text>`;
      });
    });
    let H = colLabH + rows.length * cell + 8;
    if (spec.caption) { body += textBlock(wrap(spec.caption, W - 20, 12.5), W / 2, H + 10, 12.5, { fill: 'var(--muted)' }); H += 28; }
    return frame(spec, Math.max(W, rowLabW + cols.length * cell + 10), H, body, uid);
  }

  // ------------------------------------------------------------------ timeline (Gantt)
  function timeline(spec, narrow, uid) {
    const lanes = spec.lanes || [];
    const W = narrow ? 340 : 720, fs = narrow ? 12 : 13.5;
    const all = lanes.flatMap((l) => l.segments || []);
    const t0 = Math.min(...all.map((s) => Number(s.from)), 0), t1 = Math.max(...all.map((s) => Number(s.to)), 1);
    const labW = narrow ? 0 : Math.min(180, Math.max(...lanes.map((l) => String(l.label).length), 4) * fs * CW + 14);
    const x0 = (narrow ? 10 : labW + 12), span = W - x0 - 14;
    const X = (t) => x0 + ((Number(t) - t0) / (t1 - t0 || 1)) * span;
    let y = 10, body = '';
    for (const l of lanes) {
      if (narrow) { body += `<text x="10" y="${y + 8}" font-size="${fs}" font-weight="650" fill="var(--fg)" dominant-baseline="middle">${esc(l.label)}</text>`; y += 18; }
      else body += textBlock(wrap(l.label, labW - 8, fs), labW, y + 15, fs, { anchor: 'end', weight: 600 });
      for (const s of l.segments || []) {
        const xa = X(s.from), xb = X(s.to);
        const tone = s.tone === 'warn' ? 'var(--warn)' : s.tone === 'muted' ? 'var(--muted)' : s.tone === 'ok' ? 'var(--ok)' : 'var(--accent)';
        body += `<rect x="${xa.toFixed(1)}" y="${y + 3}" width="${Math.max(3, xb - xa).toFixed(1)}" height="24" rx="6" fill="${tone}" fill-opacity=".85"/>`;
        if (s.label && xb - xa > s.label.length * (fs - 1.5) * CW + 8) body += `<text x="${((xa + xb) / 2).toFixed(1)}" y="${y + 15}" font-size="${fs - 1.5}" text-anchor="middle" dominant-baseline="middle" fill="var(--accent-fg)">${esc(s.label)}</text>`;
        else if (s.label) body += `<text x="${(xb + 4).toFixed(1)}" y="${y + 15}" font-size="${fs - 1.5}" dominant-baseline="middle" fill="var(--fg-2)">${esc(s.label)}</text>`;
      }
      y += 34;
    }
    body += `<line x1="${x0}" y1="${y}" x2="${x0 + span}" y2="${y}" stroke="var(--border-strong)"/>`;
    const ticks = 5;
    for (let k = 0; k <= ticks; k++) { const t = t0 + ((t1 - t0) * k) / ticks; const x = X(t); body += `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 4}" stroke="var(--border-strong)"/><text x="${x}" y="${y + 16}" font-size="12" text-anchor="middle" fill="var(--muted)">${esc(fmtNum(t))}</text>`; }
    if (spec.unit) body += `<text x="${x0 + span}" y="${y + 32}" font-size="12" text-anchor="end" fill="var(--muted)">${esc(spec.unit)}</text>`;
    return frame(spec, W, y + 38, body, uid);
  }

  // ------------------------------------------------------------------ raw svg (sanitised)
  function rawSvg(spec, uid) {
    let s = String(spec.svg || '');
    s = s.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/(xlink:)?href\s*=\s*("(?!#)[^"]*"|'(?!#)[^']*')/gi, '');
    if (!/role=/.test(s)) s = s.replace(/<svg\b/, `<svg role="img" aria-label="${esc(spec.alt || spec.title || 'Diagram')}"`);
    s = s.replace(/<svg\b/, '<svg style="width:100%;height:auto;font-family:var(--font-ui)"');
    void uid;
    return s;
  }

  GA.diagram = {
    render(spec, opts) {
      const narrow = !!(opts && opts.narrow);
      const uid = ++UID;
      switch (spec && spec.type) {
        case 'flow': return flow(spec, narrow, uid);
        case 'sequence': return sequence(spec, narrow, uid);
        case 'stack': return stack(spec, narrow, uid);
        case 'bars': return bars(spec, narrow, uid);
        case 'grid': return grid(spec, narrow, uid);
        case 'timeline': return timeline(spec, narrow, uid);
        case 'svg': return rawSvg(spec, uid);
        default: return frame(spec || {}, 340, 60, textBlock(wrap((spec && (spec.alt || spec.title)) || 'Diagram', 320, 13), 170, 30, 13, { fill: 'var(--muted)' }), uid);
      }
    },
    icon: iconStandalone,
    ICONS: Object.keys(ICON),
  };
})();
