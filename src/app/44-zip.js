/* Minimal ZIP writer (global Zip). Contract: docs/CONTENT-SCHEMA.md section 14.
   Zip.build(files, opts?) -> Uint8Array: a standard ZIP archive (method 0 "stored", CRC-32, UTF-8 file
   names flagged with bit 11, local headers, central directory and end record). Every unzip tool and
   the Windows, macOS and Linux file managers open it.
     files: [{ name: 'labs/m03-vpc/verify.sh', data: string | Uint8Array | ArrayBuffer | number[],
               mode?: 0o755, date?: Date }]  or an object { name: data }.
     Strings are UTF-8 encoded. Names use "/" (backslashes are converted; leading "/", "." and ".."
     segments are dropped). A name ending in "/" with no data is a folder. Files ending in .sh or
     starting with "#!" get mode 755 (executable after unzip on Linux and macOS), others 644.
     opts.date: modification time for every entry (default: now).
   Zip.crc32(bytes) -> unsigned CRC-32; Zip.utf8(string) -> Uint8Array; Zip.blob(files, opts?) -> Blob.
   Throws a clear Error only for archives beyond the classic ZIP limits (65,535 entries or 4 GB). */
var Zip = (function () {
  'use strict';

  var TABLE = null;
  function table() {
    if (TABLE) return TABLE;
    TABLE = new Uint32Array(256);
    for (var n = 0; n < 256; n += 1) {
      var c = n;
      for (var k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      TABLE[n] = c >>> 0;
    }
    return TABLE;
  }
  function crc32(bytes) {
    var t = table();
    var c = 0xffffffff;
    for (var i = 0; i < bytes.length; i += 1) c = t[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function utf8(str) {
    var s = String(str);
    if (typeof TextEncoder === 'function') return new TextEncoder().encode(s);
    var out = [];
    for (var i = 0; i < s.length; i += 1) {
      var c = s.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
        var d = s.charCodeAt(i + 1);
        if (d >= 0xdc00 && d <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i += 1; }
      }
      if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd;
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return new Uint8Array(out);
  }
  function bytesOf(data) {
    if (data == null) return new Uint8Array(0);
    if (data instanceof Uint8Array) return data;
    var tag = Object.prototype.toString.call(data);
    if (tag === '[object ArrayBuffer]') return new Uint8Array(data);
    if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    if (Array.isArray(data)) return Uint8Array.from(data);
    return utf8(String(data));
  }
  function cleanName(name) {
    var raw = String(name == null ? '' : name).replace(/\\/g, '/');
    var dir = /\/$/.test(raw);
    var parts = raw.split('/').filter(function (p) { return p && p !== '.' && p !== '..'; });
    return parts.length ? parts.join('/') + (dir ? '/' : '') : '';
  }
  function isDate(d) { return Object.prototype.toString.call(d) === '[object Date]' && !isNaN(d.getTime()); }
  function dosTime(d) { return ((d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2)) & 0xffff; }
  function dosDate(d) { var y = Math.max(1980, Math.min(2107, d.getFullYear())); return (((y - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff; }

  function build(files, opts) {
    opts = opts || {};
    var list = Array.isArray(files) ? files : files && typeof files === 'object' ? Object.keys(files).map(function (k) { return { name: k, data: files[k] }; }) : [];
    var when = isDate(opts.date) ? opts.date : new Date();
    var entries = [];
    list.forEach(function (f, i) {
      if (!f) return;
      var name = cleanName(f.name) || 'file-' + (i + 1);
      var data = bytesOf(f.data);
      var isDir = /\/$/.test(name) && data.length === 0;
      if (/\/$/.test(name) && !isDir) name = name.replace(/\/+$/, '');
      var text = typeof f.data === 'string' ? f.data : '';
      var mode = typeof f.mode === 'number' ? f.mode : isDir ? 0x1ed : /\.sh$/i.test(name) || /^#!/.test(text) ? 0x1ed : 0x1a4;
      var d = isDate(f.date) ? f.date : when;
      entries.push({ name: utf8(name), data: data, crc: crc32(data), mode: (isDir ? 0x4000 : 0x8000) | (mode & 0xfff), dir: isDir, time: dosTime(d), date: dosDate(d) });
    });
    if (entries.length > 0xffff) throw new Error('Zip.build: more than 65,535 files is not supported');
    var size = 22;
    entries.forEach(function (e) { size += 30 + e.name.length + e.data.length + 46 + e.name.length; });
    if (size > 0xffffffff) throw new Error('Zip.build: archives over 4 GB are not supported');
    var out = new Uint8Array(size);
    var dv = new DataView(out.buffer);
    var pos = 0;
    function u16(v) { dv.setUint16(pos, v, true); pos += 2; }
    function u32(v) { dv.setUint32(pos, v >>> 0, true); pos += 4; }
    function raw(b) { out.set(b, pos); pos += b.length; }
    entries.forEach(function (e) {
      e.offset = pos;
      u32(0x04034b50); u16(20); u16(0x0800); u16(0); u16(e.time); u16(e.date);
      u32(e.crc); u32(e.data.length); u32(e.data.length); u16(e.name.length); u16(0);
      raw(e.name); raw(e.data);
    });
    var cdStart = pos;
    entries.forEach(function (e) {
      u32(0x02014b50); u16(0x0314); u16(20); u16(0x0800); u16(0); u16(e.time); u16(e.date);
      u32(e.crc); u32(e.data.length); u32(e.data.length); u16(e.name.length); u16(0); u16(0); u16(0); u16(0);
      u32(((e.mode << 16) | (e.dir ? 0x10 : 0)) >>> 0); u32(e.offset);
      raw(e.name);
    });
    var cdSize = pos - cdStart;
    u32(0x06054b50); u16(0); u16(0); u16(entries.length); u16(entries.length); u32(cdSize); u32(cdStart); u16(0);
    return out;
  }
  function blob(files, opts) { return new Blob([build(files, opts)], { type: 'application/zip' }); }

  return { build: build, crc32: crc32, utf8: utf8, blob: blob };
})();
