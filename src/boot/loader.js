/* Loader: decodes the compressed script bundle written by tools/build.mjs (#kl-bundle: base64 of raw DEFLATE
   of a JSON array of [name, source] pairs) and runs each source as its own inline <script>, in order, while
   the page is still parsing. Each script runs separately, so an error in one content file cannot stop the
   others or the app (content files also carry their own try/catch). Runs after src/boot/inflate.js. */
(function () {
  'use strict';
  var el = document.getElementById('kl-bundle');
  if (!el) return;
  function fail(e) {
    var v = document.getElementById('view');
    var msg = 'The course could not start: ' + String(e && e.message || e) + '. Reload the page; if this keeps happening, download a fresh copy of the file.';
    if (v) { v.textContent = ''; var p = document.createElement('p'); p.className = 'boot-msg'; p.setAttribute('role', 'alert'); p.textContent = msg; v.appendChild(p); }
    if (window.console) console.error('kl-bundle', e);
  }
  var list;
  try {
    var bytes = Inflate.inflateRaw(Inflate.fromBase64(el.textContent.replace(/\s+/g, '')), parseInt(el.getAttribute('data-size'), 10));
    list = JSON.parse(new TextDecoder('utf-8').decode(bytes));
  } catch (e) { fail(e); return; }
  el.textContent = '';
  var parent = el.parentNode;
  for (var i = 0; i < list.length; i += 1) {
    var s = document.createElement('script');
    s.setAttribute('data-src', list[i][0]);
    s.text = list[i][1] + '\n//# sourceURL=kl:///' + list[i][0];
    parent.insertBefore(s, el);
  }
})();
