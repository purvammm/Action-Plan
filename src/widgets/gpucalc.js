/* GPU memory and KV-cache calculator (lessons 12.3 and 12.5). Architecture presets come from each model's
 * config.json on Hugging Face and the cross-checks were measured in the build sandbox
 * (research/scripts/record_gpucalc.py -> research/recordings/gpucalc.json). The formulas live in GA.gpucalc so
 * that tests/unit/widgets/gpucalc.test.mjs can check them without a browser. */
(function () {
  'use strict';
  const GA = window.GA;
  if (!GA) return;

  // ------------------------------------------------------------------ formulas (unit-tested)
  // Bits per weight including the scales that quantised formats store alongside the weights.
  const WEIGHT_FORMATS = [
    { id: 'fp32', label: 'FP32', bits: 32, note: 'Training master weights; rarely used for serving' },
    { id: 'bf16', label: 'BF16 / FP16', bits: 16, note: 'The usual unquantised serving precision (a T4 has no native BF16: use FP16)' },
    { id: 'fp8', label: 'FP8', bits: 8, note: 'Needs FP8 hardware (Hopper, Ada, Blackwell); not a T4' },
    { id: 'int8', label: 'INT8 / GGUF Q8_0', bits: 8.5, note: 'Q8_0 stores one 16-bit scale per 32 weights: 8 + 16/32 bits' },
    { id: 'q4km', label: 'GGUF Q4_K_M', bits: 4.85, note: 'Average of llama.cpp\u2019s mixed 4- and 6-bit k-quant blocks (about 4.8 to 4.9 bits)' },
    { id: 'int4', label: 'INT4 (GPTQ / AWQ, group 128)', bits: 4.25, note: '4 bits plus a 16-bit scale and zero point per 128 weights' },
    { id: 'nf4', label: 'NF4 (QLoRA, double quantisation)', bits: 4.127, note: '4 bits plus quantised block scales' },
    { id: 'mxfp4', label: 'MXFP4', bits: 4.25, note: '4-bit floats with one 8-bit shared scale per 32 values' },
    { id: 'nvfp4', label: 'NVFP4', bits: 4.5, note: '4-bit floats with one FP8 scale per 16 values (Blackwell)' },
  ];
  const KV_FORMATS = [
    { id: 'f16', label: 'FP16 / BF16', bytes: 2 },
    { id: 'fp8', label: 'FP8', bytes: 1 },
    { id: 'q8', label: 'Q8_0 (llama.cpp)', bytes: 1.0625 },
    { id: 'q4', label: 'Q4_0 (llama.cpp)', bytes: 0.5625 },
  ];
  const DEVICES = [
    { id: 'laptop', label: '8 GB laptop', total: 8, usable: 5.5, note: 'CPU or integrated GPU sharing RAM with the OS; about 5.5 GB is usable with WSL 2 capped at 6 GB in .wslconfig' },
    { id: 't4', label: '16 GB T4 (Kaggle, Colab)', total: 16, usable: 15, note: 'About 1 GB goes to the CUDA context and fragmentation; no native BF16 or FP8' },
    { id: 'g24', label: '24 GB GPU', total: 24, usable: 23, note: 'For example an L4 or a 24 GB consumer card' },
  ];
  const GB = 1e9;

  function weightsBytes(params, bits) { return params * bits / 8; }

  /** KV cache bytes for `tokens` of context per sequence and `batch` sequences.
   *  a = {kv_layers, sliding_layers, sliding_window, kv_heads, head_dim}; kvBytes = bytes per element. */
  function kvBytes(a, tokens, batch, kvBytesPerElem) {
    const perTokenPerLayer = 2 * a.kv_heads * a.head_dim * kvBytesPerElem; // K and V
    const full = (a.kv_layers || 0) * perTokenPerLayer * tokens;
    const win = a.sliding_window ? Math.min(tokens, a.sliding_window) : 0;
    const sliding = (a.sliding_layers || 0) * perTokenPerLayer * win;
    return (full + sliding) * Math.max(1, batch);
  }

  /** KV bytes per token per sequence when the context is long (sliding layers capped). */
  function kvPerToken(a, kvBytesPerElem) { return (a.kv_layers || 0) * 2 * a.kv_heads * a.head_dim * kvBytesPerElem; }

  /** Runtime overhead: a fixed 0.5 GB (runtime, CUDA context or llama.cpp buffers) plus 10% of the weights for
   *  activations and fragmentation. An assumption, shown as such in the widget. */
  function overheadBytes(wBytes) { return 0.5 * GB + 0.1 * wBytes; }

  function estimate(a, s) {
    const fmt = WEIGHT_FORMATS.find((f) => f.id === s.weights) || WEIGHT_FORMATS[1];
    const kvf = KV_FORMATS.find((f) => f.id === s.kv) || KV_FORMATS[0];
    const w = weightsBytes(a.params, fmt.bits);
    const kv = kvBytes(a, s.context, s.batch, kvf.bytes);
    const o = overheadBytes(w);
    const total = w + kv + o;
    const perSeq = kvBytes(a, s.context, 1, kvf.bytes);
    const devices = DEVICES.map((d) => {
      const free = d.usable * GB - w - o;
      const maxBatch = perSeq > 0 ? Math.max(0, Math.floor(free / perSeq)) : 0;
      const verdict = total <= 0.9 * d.usable * GB ? 'fits' : total <= d.usable * GB ? 'tight' : 'does not fit';
      return { ...d, verdict, maxBatch };
    });
    return { weights: w, kv, overhead: o, total, perSeq, devices, fmt, kvf };
  }

  GA.gpucalc = { WEIGHT_FORMATS, KV_FORMATS, DEVICES, weightsBytes, kvBytes, kvPerToken, overheadBytes, estimate };
  if (!GA.widgets) return;

  // ------------------------------------------------------------------ widget
  GA.widgets.register('gpucalc', {
    title: 'GPU memory and KV-cache calculator',
    summary: 'Weights, KV cache and overhead for a model, precision, context and batch, with a verdict for three devices.',
    lesson: 'm12-l5',
    mount(el, ctx) {
      const h = ctx.h, d = ctx.data || {};
      const presets = (d.presets || []).filter((p) => p.params);
      if (!presets.length) { el.appendChild(h('p', { class: 'muted' }, 'The architecture presets are missing from this build.')); return; }
      const saved = ctx.state.get() || {};
      const st = Object.assign({ preset: presets[Math.min(1, presets.length - 1)].id, weights: 'q4km', kv: 'f16', context: 8192, batch: 1 }, saved);
      let arch = Object.assign({}, presets.find((p) => p.id === st.preset) || presets[0]);
      const uid = Math.random().toString(36).slice(2, 6);
      const sel = (id, label, opts, value, onChange) => {
        const s = h('select', { id: `gc-${id}-${uid}` }, opts.map((o) => h('option', { value: o.value, selected: o.value === value }, o.label)));
        s.addEventListener('change', () => onChange(s.value));
        return h('div', { class: 'field cc-field' }, h('label', { for: `gc-${id}-${uid}` }, label), s);
      };
      const num = (id, label, value, step, onChange) => {
        const i = h('input', { type: 'number', id: `gc-${id}-${uid}`, min: '1', step: String(step), value: String(value), inputmode: 'numeric' });
        i.addEventListener('input', () => { const v = Math.max(1, Math.round(Number(i.value) || 1)); onChange(v); });
        return h('div', { class: 'field cc-field' }, h('label', { for: `gc-${id}-${uid}` }, label), i);
      };
      const archBox = h('p', { class: 'small muted' });
      const out = h('div', { 'aria-live': 'polite' });
      const cross = h('div', { class: 'small' });
      el.appendChild(h('div', { class: 'cc' },
        h('fieldset', { class: 'cc-set' }, h('legend', null, 'Model and precision'),
          sel('preset', 'Model', presets.map((p) => ({ value: p.id, label: p.label })), st.preset, (v) => { st.preset = v; arch = Object.assign({}, presets.find((p) => p.id === v)); draw(); }),
          sel('weights', 'Weight format', WEIGHT_FORMATS.map((f) => ({ value: f.id, label: `${f.label} (${f.bits} bits)` })), st.weights, (v) => { st.weights = v; draw(); }),
          sel('kv', 'KV-cache precision', KV_FORMATS.map((f) => ({ value: f.id, label: f.label })), st.kv, (v) => { st.kv = v; draw(); })),
        archBox,
        h('fieldset', { class: 'cc-set' }, h('legend', null, 'Workload'),
          num('ctx', 'Context length (tokens per sequence)', st.context, 1024, (v) => { st.context = v; draw(); }),
          num('batch', 'Concurrent sequences (batch)', st.batch, 1, (v) => { st.batch = v; draw(); })),
        out,
        h('details', { class: 'gc-cross' }, h('summary', null, 'Cross-check against measurements from the build sandbox'), cross)));

      const gb = (b) => (b / GB).toFixed(b < 10 * GB ? 2 : 1) + ' GB';
      function draw() {
        const e = estimate(arch, st);
        archBox.textContent = `${arch.label}: ${(arch.params / 1e9).toFixed(2)}B parameters in the checkpoint, ${arch.layers} layers of which ${arch.kv_layers} keep a full KV cache` +
          (arch.sliding_layers ? ` and ${arch.sliding_layers} keep only the last ${arch.sliding_window} tokens` : '') +
          `, ${arch.kv_heads} KV heads of size ${arch.head_dim}. ${arch.note || ''} (config.json checked ${arch.checked}.)`;
        out.innerHTML = '';
        const rows = [['Weights', e.weights, `${(arch.params / 1e9).toFixed(2)}B × ${e.fmt.bits} bits ÷ 8`], ['KV cache', e.kv, `${Math.round(kvPerToken(arch, e.kvf.bytes) / 1024)} KB per token × ${st.context.toLocaleString('en-IN')} tokens × ${st.batch}`], ['Overhead (assumed)', e.overhead, '0.5 GB + 10% of the weights'], ['Total', e.total, '']];
        out.appendChild(h('div', { class: 'table-wrap' }, h('table', { class: 'cc-table' },
          h('caption', { class: 'small muted' }, 'Estimated memory for inference'),
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Part'), h('th', { scope: 'col' }, 'Memory'), h('th', { scope: 'col', class: 'gc-how' }, 'How'))),
          h('tbody', null, rows.map(([k, v, how]) => h('tr', { class: k === 'Total' ? 'gc-total' : null }, h('th', { scope: 'row' }, k), h('td', { class: 'num' }, gb(v)), h('td', { class: 'small muted gc-how' }, how)))))));
        const bar = h('div', { class: 'gc-devs' });
        for (const dv of e.devices) {
          const tone = dv.verdict === 'fits' ? 'ok' : dv.verdict === 'tight' ? 'warn' : 'bad';
          const fill = Math.min(100, (e.total / (dv.usable * GB)) * 100);
          bar.appendChild(h('div', { class: 'gc-dev' },
            h('div', { class: 'gc-dev-head' }, h('strong', null, dv.label), h('span', { class: `badge ${tone === 'ok' ? 'ok' : tone === 'warn' ? 'warn' : 'danger'}` }, (tone === 'ok' ? '✓ ' : tone === 'warn' ? '! ' : '✗ ') + dv.verdict)),
            h('span', { class: 'cc-track', role: 'img', 'aria-label': `${Math.round(fill)}% of the usable ${dv.usable} GB` }, h('span', { class: `cc-fill gc-${tone}`, style: `width:${fill}%` })),
            h('span', { class: 'small muted' }, `${gb(e.total)} of about ${dv.usable} GB usable · up to ${dv.maxBatch} sequences of ${st.context.toLocaleString('en-IN')} tokens · ${dv.note}`)));
        }
        out.appendChild(bar);
        ctx.state.set({ preset: st.preset, weights: st.weights, kv: st.kv, context: st.context, batch: st.batch });
        ctx.announce(`${gb(e.total)} in total: ${e.devices.map((x) => x.label + ' ' + x.verdict).join(', ')}`);
      }

      // Cross-checks: the formula against what the sandbox measured.
      const m = d.measured || {};
      const items = [];
      const small = presets.find((p) => p.key === 'hf.small');
      if (m.hf_small_bf16) {
        items.push(h('li', null, `transformers loaded ${(m.hf_small_bf16.params / 1e6).toFixed(0)}M text-model parameters of ${small ? small.label : 'the small model'} in BF16: ${gb(m.hf_small_bf16.bytes)} measured, ${gb(weightsBytes(m.hf_small_bf16.params, 16))} from the formula (the checkpoint also holds a vision encoder, which a text-only load skips).`));
      }
      for (const [tag, key] of [['qwen3.5:0.8b', 'hf.small'], ['qwen3.5:4b', 'local.small']]) {
        const r = m[tag], a = presets.find((p) => p.key === key);
        if (!r || !a || !r.runs || r.runs.length < 2) continue;
        const [lo, hi] = r.runs;
        const grow = hi.size_bytes - lo.size_bytes, tokens = hi.num_ctx - lo.num_ctx;
        const formula = kvPerToken(a, 2) * tokens;
        items.push(h('li', null, `Ollama ${r.ollama} reported ${gb(lo.size_bytes)} for ${tag} (${(lo.details || {}).quantization_level || 'GGUF'}) at ${lo.num_ctx.toLocaleString('en-IN')} tokens of context and ${gb(hi.size_bytes)} at ${hi.num_ctx.toLocaleString('en-IN')}: ${gb(grow)} more. The FP16 KV-cache formula predicts ${gb(formula)} for those ${tokens.toLocaleString('en-IN')} tokens` +
          (grow > formula * 1.25 ? `; the rest is compute buffers that also grow with the context (attention scores for each batch of prompt tokens), which is why runtimes enable flash attention.` : '.')));
      }
      cross.appendChild(items.length ? h('ul', null, items) : h('p', { class: 'muted' }, 'No measurements in this build.'));
      cross.appendChild(h('p', { class: 'muted' }, `Measured on ${d.recorded || '?'} on CPU in the build sandbox; regenerate with research/scripts/record_gpucalc.py.`));
      draw();
    },
  });
})();
