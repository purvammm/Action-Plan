/* Chunking lab (lesson 5.3). Fixed, recursive and heading-aware chunkers, a token counter (the course's own
 * byte-level BPE from lesson 1.1, recorded in research/recordings/tokeniser.json) and a BM25 retrieval check
 * over ten stored questions, all running in the browser. Documents and questions:
 * research/scripts/record_chunking.py. Pure functions are exposed as GA.chunking for unit tests. */
(function () {
  'use strict';
  const GA = window.GA;
  if (!GA) return;

  // ------------------------------------------------------------------ tokens
  const PRETOK = / ?[^\s]+|\s+/gu;
  function hexBytes(str) { return Array.from(new TextEncoder().encode(str), (b) => b.toString(16).padStart(2, '0')); }
  function makeCounter(merges) {
    const cache = new Map();
    if (!merges || !merges.length) {
      return { name: 'bytes ÷ 4 (estimate)', count: (w) => Math.max(1, Math.ceil(new TextEncoder().encode(w).length / 4)) };
    }
    const rank = new Map();
    merges.forEach(([a, b], i) => { const k = a + '|' + b; if (!rank.has(k)) rank.set(k, i); });
    function count(word) {
      let n = cache.get(word);
      if (n !== undefined) return n;
      let sym = hexBytes(word);
      for (;;) {
        let best = -1, bestRank = Infinity;
        for (let i = 0; i < sym.length - 1; i++) {
          const r = rank.get(sym[i] + '|' + sym[i + 1]);
          if (r !== undefined && r < bestRank) { bestRank = r; best = i; }
        }
        if (best < 0) break;
        sym = sym.slice(0, best).concat([sym[best] + sym[best + 1]], sym.slice(best + 2));
      }
      cache.set(word, sym.length);
      return sym.length;
    }
    return { name: `course BPE (${merges.length.toLocaleString('en-IN')} merges)`, count };
  }
  const words = (text) => text.match(PRETOK) || [];
  const tokens = (text, C) => words(text).reduce((a, w) => a + C.count(w), 0);

  // ------------------------------------------------------------------ chunkers (chunks are {text, overlap})
  function fixed(text, size, overlap, C) {
    const ws = words(text), counts = ws.map((w) => C.count(w));
    const out = [];
    let i = 0, ov = '';
    while (i < ws.length) {
      let j = i, t = 0;
      while (j < ws.length && (t + counts[j] <= size || j === i)) { t += counts[j]; j++; }
      out.push({ text: ws.slice(i, j).join(''), overlap: ov });
      if (j >= ws.length) break;
      // The next chunk starts about `overlap` tokens before this one ended, so those words repeat.
      let k = j, o = 0;
      while (k > i + 1 && o + counts[k - 1] <= overlap) { o += counts[k - 1]; k--; }
      ov = ws.slice(k, j).join('');
      i = k;
    }
    return out;
  }

  const SEPS = ['\n## ', '\n### ', '\n\n', '\n', '. ', ' '];
  function recursive(text, size, overlap, C) {
    function split(t, seps) {
      if (tokens(t, C) <= size) return [t];
      const [sep, ...rest] = seps;
      if (sep === undefined) return fixed(t, size, 0, C).map((c) => c.text);
      if (!t.includes(sep)) return split(t, rest);
      const parts = [];
      let start = 0, idx;
      while ((idx = t.indexOf(sep, start + 1)) > 0) { parts.push(t.slice(start, idx)); start = idx; }
      parts.push(t.slice(start));
      const out = [];
      let cur = '';
      for (const p of parts) {
        if (cur && tokens(cur + p, C) > size) { out.push(cur); cur = ''; }
        if (tokens(p, C) > size) { if (cur) { out.push(cur); cur = ''; } out.push(...split(p, rest)); } else cur += p;
      }
      if (cur) out.push(cur);
      return out;
    }
    const pieces = split(text, SEPS).filter((p) => p.trim());
    if (!overlap) return pieces.map((t) => ({ text: t, overlap: '' }));
    return pieces.map((t, i) => {
      if (i === 0) return { text: t, overlap: '' };
      const prev = words(pieces[i - 1]);
      let o = 0, k = prev.length;
      while (k > 0 && o + C.count(prev[k - 1]) <= overlap) { o += C.count(prev[k - 1]); k--; }
      const ov = prev.slice(k).join('');
      return { text: ov + t, overlap: ov };
    });
  }

  /** Blocks of a Markdown document: headings, tables (consecutive lines starting with "|") and paragraphs. */
  function blocks(text) {
    const lines = text.split('\n'), out = [];
    let path = [], para = [], table = null;
    const flushPara = () => { if (para.join('').trim()) out.push({ kind: 'para', text: para.join('\n') + '\n\n', path: path.slice() }); para = []; };
    const flushTable = () => { if (table) out.push({ kind: 'table', header: table.slice(0, 2), rows: table.slice(2), path: path.slice() }); table = null; };
    for (const line of lines) {
      const hm = /^(#{1,3}) (.*)$/.exec(line);
      if (hm) { flushPara(); flushTable(); path = path.slice(0, hm[1].length - 1); path[hm[1].length - 1] = hm[2]; continue; }
      if (line.startsWith('|')) { flushPara(); (table = table || []).push(line); continue; }
      flushTable();
      if (!line.trim()) { flushPara(); continue; }
      para.push(line);
    }
    flushPara(); flushTable();
    return out;
  }

  function headingAware(text, size, opts, C) {
    const out = [];
    const prefixOf = (path) => (opts.headings && path.length ? path.join(' › ') + '\n\n' : '');
    let cur = '', curPath = [];
    const flush = () => { if (cur.trim()) { const p = prefixOf(curPath); out.push({ text: p + cur, overlap: '', head: p }); } cur = ''; };
    for (const b of blocks(text)) {
      if (b.path.join('/') !== curPath.join('/')) { flush(); curPath = b.path; }
      const budget = Math.max(16, size - tokens(prefixOf(b.path), C));
      const fits = (str) => tokens(cur + str, C) <= budget;
      if (b.kind === 'para') {
        if (tokens(b.text, C) > budget) { flush(); for (const c of recursive(b.text, budget, 0, C)) { cur = c.text; flush(); } continue; }
        if (!fits(b.text)) flush();
        cur += b.text;
        continue;
      }
      const head = b.header.join('\n') + '\n';
      const whole = head + b.rows.join('\n') + '\n\n';
      if (opts.keepTables && tokens(whole, C) <= budget) { if (!fits(whole)) flush(); cur += whole; continue; }
      // Too big for one chunk (or not protected): split between rows, never inside a row.
      if (opts.keepTables) flush();
      let started = false;
      for (const r of b.rows) {
        const line = r + '\n';
        let add = (started ? '' : head) + line;
        if (cur.trim() && !fits(add)) { flush(); if (opts.repeatHeader || !started) add = head + line; }
        cur += add;
        started = true;
      }
      cur += '\n';
    }
    flush();
    return out;
  }

  /** Tables whose data rows appear in a chunk without their header row: the numbers lose their columns. */
  function brokenTables(docText, chunks) {
    const tables = blocks(docText).filter((b) => b.kind === 'table');
    // A row counts as present when its first cells are (fixed-size chunks can also cut rows in half).
    return chunks.map((c) => tables.filter((t) => t.rows.some((r) => c.text.includes(r.slice(0, Math.min(r.length, 14)))) && !c.text.includes(t.header[0])).length);
  }

  // ------------------------------------------------------------------ BM25
  const terms = (t) => (t.toLowerCase().match(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu) || []);
  function bm25(docs, k1 = 1.5, b = 0.75) {
    const toks = docs.map(terms), N = docs.length, avg = toks.reduce((a, t) => a + t.length, 0) / Math.max(1, N);
    const df = new Map();
    toks.forEach((t) => new Set(t).forEach((w) => df.set(w, (df.get(w) || 0) + 1)));
    const tf = toks.map((t) => { const m = new Map(); t.forEach((w) => m.set(w, (m.get(w) || 0) + 1)); return m; });
    return function search(query, k) {
      const q = [...new Set(terms(query))];
      const scores = tf.map((m, i) => q.reduce((s, w) => {
        const f = m.get(w) || 0;
        if (!f) return s;
        const idf = Math.log((N - df.get(w) + 0.5) / (df.get(w) + 0.5) + 1);
        return s + idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * toks[i].length / avg));
      }, 0));
      return scores.map((s, i) => [i, s]).sort((x, y) => y[1] - x[1]).slice(0, k);
    };
  }

  function chunkDoc(text, s, C) {
    if (s.strategy === 'fixed') return fixed(text, s.size, s.overlap, C);
    if (s.strategy === 'recursive') return recursive(text, s.size, s.overlap, C);
    return headingAware(text, s.size, { keepTables: s.keepTables, repeatHeader: s.repeatHeader, headings: s.headings }, C);
  }

  /** Hit rate: a question counts as found when one of the top-k chunks contains every required string. */
  function check(docs, questions, s, C, k = 3) {
    const all = [];
    docs.forEach((d) => chunkDoc(d.text, s, C).forEach((c) => all.push({ doc: d.id, text: c.text })));
    const search = bm25(all.map((c) => c.text));
    const rows = questions.map((q) => {
      const top = search(q.q, k);
      const hit = top.some(([i]) => q.must.every((m) => all[i].text.toLowerCase().includes(m.toLowerCase())));
      return { q, hit, top: top.map(([i, sc]) => ({ i, score: sc, text: all[i].text })) };
    });
    return { rows, hits: rows.filter((r) => r.hit).length, chunks: all.length };
  }

  GA.chunking = { makeCounter, fixed, recursive, headingAware, blocks, brokenTables, bm25, check, chunkDoc, tokens };
  if (!GA.widgets) return;

  // ------------------------------------------------------------------ widget
  GA.widgets.register('chunking', {
    title: 'Chunking lab',
    summary: 'Chunk a document three ways, see sizes, overlaps and broken tables, and measure the effect on retrieval.',
    lesson: 'm05-l3',
    mount(el, ctx) {
      const h = ctx.h, d = ctx.data;
      if (!d || !d.docs) { el.appendChild(h('p', { class: 'muted' }, 'Recording missing from this build.')); return; }
      const merges = ((GA.data.recordings || {}).tokeniser || {}).merges;
      const C = makeCounter(merges);
      const st = Object.assign({ doc: d.docs[0].id, strategy: 'fixed', size: 256, overlap: 32, keepTables: true, repeatHeader: true, headings: true, paste: '' }, ctx.state.get() || {});
      const uid = Math.random().toString(36).slice(2, 6);
      const docSel = h('select', { id: `ch-doc-${uid}` }, d.docs.map((x) => h('option', { value: x.id, selected: x.id === st.doc }, x.label)).concat([h('option', { value: 'paste', selected: st.doc === 'paste' }, 'Paste your own text')]));
      const paste = h('textarea', { rows: '6', class: 'ch-paste', 'aria-label': 'Your text', hidden: st.doc !== 'paste' });
      paste.value = st.paste || '';
      const strat = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Strategy' });
      for (const [id, label] of [['fixed', 'Fixed size'], ['recursive', 'Recursive'], ['heading', 'Heading-aware']]) {
        const b = h('button', { type: 'button', class: 'btn small', role: 'radio', 'aria-checked': String(st.strategy === id) }, label);
        b.addEventListener('click', () => { st.strategy = id; for (const x of strat.children) x.setAttribute('aria-checked', String(x === b)); later(); });
        strat.appendChild(b);
      }
      const range = (key, label, min, max, step) => {
        const id = `ch-${key}-${uid}`;
        const o = h('output', { for: id, class: 'num' }, String(st[key]));
        const i = h('input', { type: 'range', id, min: String(min), max: String(max), step: String(step), value: String(st[key]) });
        i.addEventListener('input', () => { st[key] = Number(i.value); o.textContent = i.value; later(); });
        return h('div', { class: 'field cc-field' }, h('label', { for: id }, label, ': ', o, ' tokens'), i);
      };
      const box = (key, label) => {
        const id = `ch-${key}-${uid}`;
        const i = h('input', { type: 'checkbox', id, checked: st[key] });
        i.addEventListener('change', () => { st[key] = i.checked; later(); });
        return h('label', { for: id, class: 'small ch-opt' }, i, ' ', label);
      };
      const opts = h('div', { class: 'ch-opts' }, box('keepTables', 'Keep tables whole when they fit'), box('repeatHeader', 'Repeat the table header in every piece'), box('headings', 'Prefix each chunk with its heading path'));
      const overlapField = range('overlap', 'Overlap', 0, 128, 8);
      const summary = h('p', { class: 'small', 'aria-live': 'polite' });
      const list = h('div', { class: 'ch-list' });
      const more = h('button', { type: 'button', class: 'btn small ghost' }, 'Show all chunks');
      const checkBox = h('div', { class: 'ch-check' });
      let showAll = false;
      more.addEventListener('click', () => { showAll = !showAll; draw(); });
      docSel.addEventListener('change', () => { st.doc = docSel.value; paste.hidden = st.doc !== 'paste'; showAll = false; later(); });
      paste.addEventListener('input', () => { st.paste = paste.value.slice(0, 20000); later(); });
      el.appendChild(h('div', { class: 'cc ch' },
        h('div', { class: 'ch-controls' },
          h('div', { class: 'field cc-field' }, h('label', { for: `ch-doc-${uid}` }, 'Document'), docSel),
          h('div', { class: 'field cc-field' }, h('span', { class: 'label' }, 'Strategy'), strat),
          range('size', 'Chunk size', 64, 1024, 32), overlapField),
        paste, opts, summary,
        h('div', { class: 'ch-cols' }, h('div', null, h('h4', null, 'Chunks'), list, more), h('div', null, h('h4', null, 'Retrieval check (BM25, top 3, all three documents)'), checkBox))));

      let t = null;
      function later() { clearTimeout(t); t = setTimeout(draw, 120); }
      function draw() {
        const text = st.doc === 'paste' ? st.paste : d.docs.find((x) => x.id === st.doc).text;
        const heading = st.strategy === 'heading';
        opts.hidden = !heading; overlapField.hidden = heading;
        const chunks = text.trim() ? chunkDoc(text, st, C) : [];
        const sizes = chunks.map((c) => tokens(c.text, C));
        const broken = brokenTables(text, chunks);
        const nBroken = broken.filter((x) => x > 0).length;
        const docRec = d.docs.find((x) => x.id === st.doc);
        summary.textContent = chunks.length
          ? `${chunks.length} chunks · ${Math.round(sizes.reduce((a, b) => a + b, 0) / chunks.length)} tokens on average (min ${Math.min(...sizes)}, max ${Math.max(...sizes)}) · ${nBroken} chunk${nBroken === 1 ? '' : 's'} with table rows cut off from their header. Tokens counted with the ${C.name}` +
            (docRec ? `; the whole document is ${tokens(text, C).toLocaleString('en-IN')} tokens here and ${docRec.o200k_tokens.toLocaleString('en-IN')} with o200k_base (recorded).` : '.')
          : 'Paste some text to chunk it.';
        list.textContent = '';
        chunks.slice(0, showAll ? chunks.length : 6).forEach((c, i) => {
          const body = h('pre', { class: 'ch-text' });
          if (c.overlap) body.appendChild(h('mark', { title: 'Repeated from the previous chunk' }, c.overlap));
          if (c.head) body.appendChild(h('span', { class: 'ch-head' }, c.head));
          body.appendChild(document.createTextNode(c.text.slice((c.overlap || '').length + (c.head || '').length)));
          list.appendChild(h('div', { class: 'ch-chunk' + (broken[i] ? ' ch-broken' : '') },
            h('div', { class: 'small ch-meta' }, h('strong', null, `Chunk ${i + 1}`), ` · ${sizes[i]} tokens`, c.overlap ? ` · ${tokens(c.overlap, C)} overlapping` : '', broken[i] ? h('span', { class: 'badge warn' }, 'table rows without header') : null),
            body));
        });
        more.hidden = chunks.length <= 6;
        more.textContent = showAll ? 'Show fewer' : `Show all ${chunks.length} chunks`;
        const r = check(d.docs, d.questions, st, C, 3);
        checkBox.textContent = '';
        checkBox.appendChild(h('p', null, h('strong', null, `${r.hits} of ${r.rows.length} questions`), ` found their answer inside one of the top 3 chunks (${r.chunks} chunks in all). A hit needs every listed fact in the same chunk.`));
        checkBox.appendChild(h('ul', { class: 'ch-qs small' }, r.rows.map((row) => h('li', { class: row.hit ? 'ch-hit' : 'ch-miss' },
          h('span', { class: `badge ${row.hit ? 'ok' : 'danger'}` }, row.hit ? 'found' : 'missed'), ' ', row.q.q, ' ',
          h('span', { class: 'muted' }, `needs: ${row.q.must.join(' + ')}`)))));
        ctx.state.set({ doc: st.doc, strategy: st.strategy, size: st.size, overlap: st.overlap, keepTables: st.keepTables, repeatHeader: st.repeatHeader, headings: st.headings, paste: st.paste.slice(0, 4000), best: Math.max(r.hits, (ctx.state.get() || {}).best || 0) });
        ctx.announce(`${chunks.length} chunks; ${r.hits} of ${r.rows.length} questions found`);
      }
      draw();
    },
  });
})();
