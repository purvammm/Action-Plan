// The page's DEFLATE decoder (src/boot/inflate.js) must reproduce exactly what zlib compressed.
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Inflate = require('../../src/boot/inflate.js');

function roundTrip(buf, opts) {
  const z = zlib.deflateRawSync(buf, opts);
  const back = Buffer.from(Inflate.inflateRaw(Inflate.fromBase64(z.toString('base64')), buf.length));
  assert.ok(back.equals(buf), `round trip failed for ${buf.length} bytes with ${JSON.stringify(opts)}`);
}

// A small deterministic generator, so the random cases are the same on every run.
function bytes(n, seed, alphabet) {
  let x = seed >>> 0;
  const out = Buffer.alloc(n);
  for (let i = 0; i < n; i += 1) { x = (x * 1664525 + 1013904223) >>> 0; out[i] = alphabet ? alphabet.charCodeAt(x % alphabet.length) : x >>> 24; }
  return out;
}

test('empty input, one byte, and text with Unicode', () => {
  roundTrip(Buffer.alloc(0), {});
  roundTrip(Buffer.from('a'), {});
  roundTrip(Buffer.from('KiranaLoop ₹4,860 for ST-PUN-0042 · ORD-2026-000187 · ಕಿರಾಣಿ · किराना '.repeat(200), 'utf8'), { level: 9 });
});

test('stored blocks (level 0), fixed Huffman (short input) and dynamic Huffman (long input)', () => {
  roundTrip(bytes(70000, 7), { level: 0 });          // stored: random bytes over more than one 64 KB block
  roundTrip(Buffer.from('abcabcabd'), { level: 9 });  // short input: zlib uses fixed codes
  roundTrip(bytes(300000, 11, 'aaaabbbcdefghij  \n{}[]'), { level: 9, memLevel: 9 });
});

test('incompressible data, long matches and every compression level', () => {
  roundTrip(bytes(50000, 3), { level: 9 });
  roundTrip(Buffer.alloc(200000, 0x41), { level: 9 });       // distance 1, maximum length 258 matches
  const text = Buffer.from(JSON.stringify([['src/content/x.js', 'COURSE.addLessons("m07", [{ id: "m07-l5" }]);\n'.repeat(500)]]));
  for (let level = 1; level <= 9; level += 1) roundTrip(text, { level });
});

test('the decoder rejects corrupt or truncated data instead of returning garbage', () => {
  const buf = Buffer.from('The sweep exits non-zero if anything billable is left. '.repeat(50));
  const z = zlib.deflateRawSync(buf, { level: 9 });
  assert.throws(() => Inflate.inflateRaw(new Uint8Array(z.subarray(0, z.length >> 1)), buf.length));
  assert.throws(() => Inflate.inflateRaw(new Uint8Array(z), buf.length + 1), /expected/);
  const bad = Buffer.from(z); bad[0] = 0xff;                // block type 3 does not exist
  assert.throws(() => Inflate.inflateRaw(new Uint8Array(bad), buf.length));
});
