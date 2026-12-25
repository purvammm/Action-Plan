/* SD.zip(files) → Uint8Array: a store-only (uncompressed) zip with CRC-32 and UTF-8 names, built in the browser.
   SD.files: lab and starter files from COURSE.files, offered one by one or as a zip download. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;

  let CRC_TABLE = null;
  function crcTable() {
    if (CRC_TABLE) return CRC_TABLE;
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[n] = c >>> 0;
    }
    return CRC_TABLE;
  }
  /** CRC-32 (IEEE) of bytes. */
  function crc32(bytes) {
    const t = crcTable();
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function dosDateTime(d) {
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
    const date = ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    return { time, date };
  }
  /** zip({ "folder/file.txt": "text" | Uint8Array }, { date }) → Uint8Array */
  function zip(files, opts) {
    const enc = new TextEncoder();
    const { time, date } = dosDateTime((opts && opts.date) || new Date(U.now()));
    const entries = Object.keys(files || {}).sort().map((name) => {
      const v = files[name];
      const data = v instanceof Uint8Array ? v : enc.encode(String(v == null ? '' : v));
      return { name: enc.encode(name.replace(/^\/+/, '')), data, crc: crc32(data) };
    });
    let size = 22;
    for (const e of entries) size += 30 + e.name.length + e.data.length + 46 + e.name.length;
    const out = new Uint8Array(size);
    const dv = new DataView(out.buffer);
    let p = 0;
    const offsets = [];
    for (const e of entries) {
      offsets.push(p);
      dv.setUint32(p, 0x04034b50, true); dv.setUint16(p + 4, 20, true); dv.setUint16(p + 6, 0x0800, true);
      dv.setUint16(p + 8, 0, true); dv.setUint16(p + 10, time, true); dv.setUint16(p + 12, date, true);
      dv.setUint32(p + 14, e.crc, true); dv.setUint32(p + 18, e.data.length, true); dv.setUint32(p + 22, e.data.length, true);
      dv.setUint16(p + 26, e.name.length, true); dv.setUint16(p + 28, 0, true);
      out.set(e.name, p + 30);
      out.set(e.data, p + 30 + e.name.length);
      p += 30 + e.name.length + e.data.length;
    }
    const cdStart = p;
    entries.forEach((e, i) => {
      dv.setUint32(p, 0x02014b50, true); dv.setUint16(p + 4, 20, true); dv.setUint16(p + 6, 20, true); dv.setUint16(p + 8, 0x0800, true);
      dv.setUint16(p + 10, 0, true); dv.setUint16(p + 12, time, true); dv.setUint16(p + 14, date, true);
      dv.setUint32(p + 16, e.crc, true); dv.setUint32(p + 20, e.data.length, true); dv.setUint32(p + 24, e.data.length, true);
      dv.setUint16(p + 28, e.name.length, true); dv.setUint16(p + 30, 0, true); dv.setUint16(p + 32, 0, true);
      dv.setUint16(p + 34, 0, true); dv.setUint16(p + 36, 0, true); dv.setUint32(p + 38, 0, true); dv.setUint32(p + 42, offsets[i], true);
      out.set(e.name, p + 46);
      p += 46 + e.name.length;
    });
    const cdSize = p - cdStart;
    dv.setUint32(p, 0x06054b50, true); dv.setUint16(p + 4, 0, true); dv.setUint16(p + 6, 0, true);
    dv.setUint16(p + 8, entries.length, true); dv.setUint16(p + 10, entries.length, true);
    dv.setUint32(p + 12, cdSize, true); dv.setUint32(p + 16, cdStart, true); dv.setUint16(p + 20, 0, true);
    return out;
  }
  zip.crc32 = crc32;

  const files = {
    all: () => (SD.C && SD.C.files) || {},
    /** Files under a folder prefix: { "labs/m03/starter/pom.xml": "…" }. */
    under(prefix) {
      const p = String(prefix || '').replace(/\/+$/, '');
      const all = files.all();
      const out = {};
      for (const k of Object.keys(all)) if (k === p || k.startsWith(`${p}/`)) out[k] = all[k];
      return out;
    },
    /** Downloads one file by path. */
    download(path) {
      const t = files.all()[path];
      if (t == null) return false;
      U.download(path.split('/').pop(), t, 'text/plain;charset=utf-8');
      return true;
    },
    /** Downloads everything under prefix as a zip; paths inside start at the prefix's last folder. */
    downloadZip(prefix, name) {
      const p = String(prefix || '').replace(/\/+$/, '');
      const set = files.under(p);
      const keys = Object.keys(set);
      if (!keys.length) { SD.ui.toast('No files to download in this build.', 'warn'); return false; }
      const base = p.split('/').slice(0, -1).join('/');
      const rel = {};
      for (const k of keys) rel[base ? k.slice(base.length + 1) : k] = set[k];
      U.download(name || `${p.split('/').pop() || 'files'}.zip`, new Blob([zip(rel)], { type: 'application/zip' }), 'application/zip');
      return true;
    },
  };

  SD.zip = zip;
  SD.files = files;
})(typeof window !== 'undefined' ? window : globalThis);
