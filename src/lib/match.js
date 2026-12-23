/* Tolerant answer matching for short answers, fill-in blanks and typed commands.
   Pure functions, shared by the browser app (global Match) and the unit tests (module.exports).

   The learner's input and every accepted answer are normalised the same way before comparing:
   - Unicode NFKC; curly quotes become straight quotes, then every quote character (' " `) is removed,
     so 'kl-orders', "kl-orders" and kl-orders all match;
   - an em dash becomes "--" and other dashes become "-" (phones turn -- into an em dash);
   - case-insensitive; runs of whitespace become one space; leading and trailing spaces are dropped;
   - spaces around / = , : between two words are removed ("10.20.0.0 / 24" equals "10.20.0.0/24"),
     except before an option that starts with "-";
   - a leading shell prompt ("$ " or "> ") is ignored;
   - trailing slashes at the end of a word are ignored ("s3://kl-images/" equals "s3://kl-images");
   - one trailing full stop or semicolon right after a word is ignored ("10.20.0.0/24." matches).
   An accepted answer that starts with "re:" is a regular expression, tested case-insensitively against
   the trimmed input (whitespace collapsed) and against the normalised input. An empty input never matches. */
(function (root) {
  'use strict';

  function normalise(s) {
    var t = String(s == null ? '' : s);
    if (t.normalize) t = t.normalize('NFKC');
    t = t.replace(/[\u2018\u2019\u201A\u201B\u2032\u00B4]/g, "'")
      .replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
      .replace(/\u2014/g, '--')
      .replace(/[\u2010-\u2013\u2212]/g, '-')
      .replace(/["'`]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^(?:\$|>)\s+/, '')
      .replace(/(\S) *([\/=,:]) *(?=[^\s-])/g, '$1$2')
      .replace(/([^\s\/])\/+(?=\s|$)/g, '$1')
      .replace(/([^\s.;])[.;]$/, '$1');
    return t;
  }

  function isRegex(a) { return typeof a === 'string' && a.slice(0, 3) === 're:'; }

  function testOne(input, accept) {
    if (typeof accept !== 'string') return false;
    var raw = String(input == null ? '' : input).replace(/\s+/g, ' ').trim();
    if (!raw) return false;
    if (isRegex(accept)) {
      var re;
      try { re = new RegExp(accept.slice(3), 'i'); } catch (e) { return false; }
      return re.test(raw) || re.test(normalise(raw));
    }
    var a = normalise(accept);
    return a !== '' && normalise(raw) === a;
  }

  // test('S3://kl-images/', ['s3://kl-images']) -> { ok: true, matched: 's3://kl-images' }
  function test(input, accepts) {
    var list = Array.isArray(accepts) ? accepts : [accepts];
    for (var i = 0; i < list.length; i += 1) {
      if (testOne(input, list[i])) return { ok: true, matched: list[i] };
    }
    return { ok: false, matched: null };
  }

  // The first plain (non-regex) accepted answer, for showing "an accepted answer is …".
  function display(accepts) {
    var list = Array.isArray(accepts) ? accepts : [accepts];
    for (var i = 0; i < list.length; i += 1) if (typeof list[i] === 'string' && !isRegex(list[i])) return list[i];
    return null;
  }

  // Fill-in blanks: inputs[i] is checked against answers[i] (an array of accepted variants).
  function fill(inputs, answers) {
    return (answers || []).map(function (variants, i) { return test((inputs || [])[i], variants || []).ok; });
  }

  // Ordering: given is the learner's order as indexes into the correct order (content lists items correctly).
  function order(given, length) {
    var n = typeof length === 'number' ? length : (given || []).length;
    var positions = [];
    for (var i = 0; i < n; i += 1) positions.push((given || [])[i] === i);
    return { ok: positions.length > 0 && positions.every(Boolean), positions: positions };
  }

  // Matching: given[i] is the index of the right-hand item the learner chose for left item i.
  function pairs(given, count) {
    var each = [];
    for (var i = 0; i < count; i += 1) each.push((given || [])[i] === i);
    return { ok: count > 0 && each.every(Boolean), each: each };
  }

  // Multiple answer: the chosen set must equal the correct set exactly.
  function sameSet(a, b) {
    var x = (a || []).slice().sort();
    var y = (b || []).slice().sort();
    if (x.length !== y.length) return false;
    for (var i = 0; i < x.length; i += 1) if (x[i] !== y[i]) return false;
    return true;
  }

  var api = { normalise: normalise, isRegex: isRegex, test: test, testOne: testOne, display: display, fill: fill, order: order, pairs: pairs, sameSet: sameSet };
  root.Match = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
