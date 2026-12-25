// Unit tests for the GPU memory and KV-cache formulas (GA.gpucalc in src/widgets/gpucalc.js), checked against
// hand calculations and against the measurements recorded in research/recordings/gpucalc.json.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../../../src/widgets/gpucalc.js', import.meta.url), 'utf8');
const rec = JSON.parse(readFileSync(new URL('../../../research/recordings/gpucalc.json', import.meta.url), 'utf8'));
const window = { GA: {} };
vm.runInNewContext(src, { window });
const C = window.GA.gpucalc;
const near = (a, b, rel) => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${a} not within ${rel * 100}% of ${b}`);

// 1. A classic dense 7B model (28 layers, 4 KV heads of 128): FP16 KV = 2 x 28 x 4 x 128 x 2 bytes = 57,344 bytes per token.
const dense = { params: 7.6e9, layers: 28, kv_layers: 28, kv_heads: 4, head_dim: 128 };
assert.equal(C.kvPerToken(dense, 2), 57344);
assert.equal(C.kvBytes(dense, 32768, 1, 2), 57344 * 32768);          // about 1.88 GB for one 32K sequence
assert.equal(C.kvBytes(dense, 8192, 4, 2), 57344 * 8192 * 4);        // batch multiplies

// 2. Sliding-window layers stop growing after the window (gpt-oss style: 12 full + 12 sliding layers, window 128).
const sw = { kv_layers: 12, sliding_layers: 12, sliding_window: 128, kv_heads: 8, head_dim: 64 };
const perLayerToken = 2 * 8 * 64 * 2;
assert.equal(C.kvBytes(sw, 100000, 1, 2), 12 * perLayerToken * 100000 + 12 * perLayerToken * 128);

// 3. Weights: 7.6B parameters at Q4_K_M (4.85 bits) is about 4.6 GB; BF16 is 15.2 GB.
near(C.weightsBytes(7.6e9, 4.85), 4.6075e9, 1e-9);
assert.equal(C.weightsBytes(7.6e9, 16), 15.2e9);

// 4. Verdicts: the dense 7B in BF16 does not fit a T4's usable 15 GB; at Q4_K_M with 8K context it fits.
let e = C.estimate(dense, { weights: 'bf16', kv: 'f16', context: 8192, batch: 1 });
assert.equal(e.devices.find((d) => d.id === 't4').verdict, 'does not fit');
e = C.estimate(dense, { weights: 'q4km', kv: 'f16', context: 8192, batch: 1 });
assert.equal(e.devices.find((d) => d.id === 't4').verdict, 'fits');

// 5. Cross-check with the sandbox: BF16 weights of the small model measured with transformers.
const m = rec.measured.hf_small_bf16;
assert.equal(C.weightsBytes(m.params, 16), m.bytes);

// 6. Cross-check with Ollama: KV growth of qwen3.5:0.8b from 4K to 32K context within 10% of the formula.
const small = rec.presets.find((p) => p.key === 'hf.small');
const runs = rec.measured['qwen3.5:0.8b'].runs;
const grow = runs[1].size_bytes - runs[0].size_bytes;
near(grow, C.kvPerToken(small, 2) * (runs[1].num_ctx - runs[0].num_ctx), 0.10);

console.log('gpucalc: 6 checks pass');
