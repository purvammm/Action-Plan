/* Content tokens, shared by the Markdown renderer (browser) and the validator (Node).
   Syntax inside any Markdown string:
     {{price:vpc.nat.zonal.hour}}            one price with its unit, Region, date and source link
     {{cost:vpc.nat.zonal.hour * 730}}       arithmetic over prices and numbers (USD), with sources
     {{fact:versions.cdkLib}}                a verified fact (versions.* or values.*)
     {{lesson:m03-l2}}                       link to a lesson, showing its number and title
     {{term:NAT gateway}}                    link to a glossary term
     {{kbd:Ctrl+K}}                          keyboard key(s)
   In cost expressions a minus operator needs spaces around it ("a - b"), because price ids
   may contain hyphens (for example s3.glacier-ir.gbmonth). */
(function (root) {
  'use strict';

  var TOKEN_RE = /\{\{(price|cost|fact|lesson|term|kbd):([^}]+)\}\}/g;

  function find(str) {
    var out = [];
    if (typeof str !== 'string') return out;
    var m;
    TOKEN_RE.lastIndex = 0;
    while ((m = TOKEN_RE.exec(str))) out.push({ kind: m[1], arg: m[2].trim(), raw: m[0], index: m.index });
    return out;
  }

  function tokenize(expr) {
    var toks = [];
    var i = 0;
    while (i < expr.length) {
      var c = expr[i];
      if (/\s/.test(c)) { i += 1; continue; }
      if ('+*/()'.indexOf(c) >= 0) { toks.push({ t: 'op', v: c }); i += 1; continue; }
      if (c === '-') { toks.push({ t: 'op', v: '-' }); i += 1; continue; }
      var num = /^\d+(?:\.\d+)?/.exec(expr.slice(i));
      if (num) { toks.push({ t: 'num', v: parseFloat(num[0]) }); i += num[0].length; continue; }
      var id = /^[a-z][a-z0-9.\-]*[a-z0-9]|^[a-z]/.exec(expr.slice(i));
      if (id) { toks.push({ t: 'id', v: id[0] }); i += id[0].length; continue; }
      throw new Error('Unexpected character "' + c + '" in cost expression: ' + expr);
    }
    return toks;
  }

  // Recursive-descent evaluation: expr := term (('+'|'-') term)* ; term := factor (('*'|'/') factor)* ;
  // factor := number | id | '(' expr ')' | '-' factor
  function evalCost(expr, prices) {
    var toks = tokenize(expr);
    var pos = 0;
    var ids = [];
    function peek() { return toks[pos]; }
    function next() { return toks[pos++]; }
    function factor() {
      var t = next();
      if (!t) throw new Error('Unexpected end of cost expression: ' + expr);
      if (t.t === 'num') return t.v;
      if (t.t === 'id') {
        var p = prices && prices[t.v];
        if (!p || typeof p.usd !== 'number') throw new Error('Unknown price id "' + t.v + '" in cost expression: ' + expr);
        if (ids.indexOf(t.v) < 0) ids.push(t.v);
        return p.usd;
      }
      if (t.t === 'op' && t.v === '(') {
        var v = sum();
        var close = next();
        if (!close || close.v !== ')') throw new Error('Missing ")" in cost expression: ' + expr);
        return v;
      }
      if (t.t === 'op' && t.v === '-') return -factor();
      throw new Error('Unexpected "' + t.v + '" in cost expression: ' + expr);
    }
    function term() {
      var v = factor();
      while (peek() && (peek().v === '*' || peek().v === '/')) {
        var op = next().v;
        var r = factor();
        v = op === '*' ? v * r : v / r;
      }
      return v;
    }
    function sum() {
      var v = term();
      while (peek() && (peek().v === '+' || peek().v === '-')) {
        var op = next().v;
        var r = term();
        v = op === '+' ? v + r : v - r;
      }
      return v;
    }
    var value = sum();
    if (pos !== toks.length) throw new Error('Unexpected trailing input in cost expression: ' + expr);
    return { usd: value, ids: ids };
  }

  function getFact(facts, key) {
    var parts = key.split('.');
    var cur = facts;
    for (var i = 0; i < parts.length; i += 1) {
      if (cur == null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  // Formats USD amounts the same way everywhere: up to 4 significant decimals for small unit prices.
  function formatUsd(v) {
    if (typeof v !== 'number' || !isFinite(v)) return 'USD ?';
    var abs = Math.abs(v);
    var s;
    if (abs === 0) s = '0';
    else if (abs >= 100) s = v.toFixed(0);
    else if (abs >= 1) s = v.toFixed(2);
    else if (abs >= 0.01) s = v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
    else if (abs < 0.0000005) return (v < 0 ? '-' : '') + 'under USD 0.000001';
    // Two significant figures, written out in full: toPrecision gives e-notation (4.1e-7) for tiny values.
    else s = Number(v.toPrecision(2)).toFixed(Math.min(20, 1 - Math.floor(Math.log10(abs)))).replace(/(\.\d*?[1-9])0+$/, '$1');
    return 'USD ' + s;
  }

  var api = { TOKEN_RE: TOKEN_RE, find: find, evalCost: evalCost, getFact: getFact, formatUsd: formatUsd };
  root.Tokens = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
