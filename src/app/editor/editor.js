/* editor/editor.js · DSA.editor: a lightweight Java editor on a <textarea> (brief A7).
 * A transparent textarea sits over a highlighted <pre> (DSA.ui.tokenize) in one grid cell, so
 * both always have the same size and the browser's own caret, selection, undo and IME keep
 * working. Line numbers, auto-indent on Enter, Tab / Shift+Tab indentation (Esc then Tab
 * leaves the editor, announced to screen readers), bracket matching that skips strings and
 * comments, a current-line marker, no autocomplete, and optional paste blocking with a visible
 * note (OA and mock modes). Edits go through execCommand("insertText") where the browser
 * supports it, so Ctrl+Z still undoes them.
 *   const ed = DSA.editor.mount(container, { value, onChange, readOnly, blockPaste, label })
 *   ed.value · ed.setValue(text) · ed.focus() · ed.setReadOnly(b) · ed.setBlockPaste(b) · ed.destroy()
 * Reference: docs/APP-API.md §13. */
(function () {
  "use strict";
  const DSA = (window.DSA = window.DSA || {});
  const INDENT = "    ";
  const OPEN = { "(": ")", "[": "]", "{": "}" };
  const CLOSE = { ")": "(", "]": "[", "}": "{" };
  const SKIP = new Set(["com", "str"]);
  let instances = 0;

  /** Pairs every bracket outside strings and comments: Map(offset → partner offset, or -1). */
  function pairBrackets(tokens) {
    const pairs = new Map(), stack = [];
    let pos = 0;
    for (const [cls, text] of tokens) {
      if (!SKIP.has(cls)) {
        for (let i = 0; i < text.length; i++) {
          const ch = text[i];
          if (OPEN[ch]) stack.push([pos + i, ch]);
          else if (CLOSE[ch]) {
            const top = stack[stack.length - 1];
            if (top && top[1] === CLOSE[ch]) { stack.pop(); pairs.set(top[0], pos + i); pairs.set(pos + i, top[0]); }
            else pairs.set(pos + i, -1);
          }
        }
      }
      pos += text.length;
    }
    for (const [at] of stack) pairs.set(at, -1);
    return pairs;
  }

  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
  const escText = s => s.replace(/[&<>]/g, c => ESC[c]);
  /** Token HTML with the characters at the `marks` offsets wrapped (bracket highlights). */
  function tokensHTML(tokens, marks) {
    let out = "", pos = 0, mi = 0;
    for (const [cls, text] of tokens) {
      const open = cls ? `<span class="tok-${cls}">` : "", close = cls ? "</span>" : "";
      let start = 0;
      while (mi < marks.length && marks[mi].at < pos + text.length) {
        const m = marks[mi], k = m.at - pos;
        if (k >= start) {
          if (k > start) out += open + escText(text.slice(start, k)) + close;
          out += `<span class="${m.cls}">${open}${escText(text[k])}${close}</span>`;
          start = k + 1;
        }
        mi++;
      }
      if (start < text.length) out += open + escText(text.slice(start)) + close;
      pos += text.length;
    }
    return out;
  }

  function mount(container, opts = {}) {
    const U = DSA.util, ui = DSA.ui;
    const id = opts.id || "ed-" + (++instances) + "-" + Math.random().toString(36).slice(2, 7);
    let readOnly = !!opts.readOnly, blockPaste = !!opts.blockPaste;
    const el = document.createElement("div");
    el.className = "ed";
    el.dataset.testid = opts.testid || "editor";
    el.innerHTML = `<div class="ed-head"><label class="ed-label" for="${id}">${U.esc(opts.label || "Code")}</label><span class="ed-pos" aria-hidden="true">Ln 1, Col 1</span></div>
<p class="ed-paste" id="${id}-paste" hidden>${String(ui.icon("lock"))}<span>Paste is turned off here, as in a real OA or mock interview: type your code.</span></p>
<div class="ed-scroll"><div class="ed-gutter" aria-hidden="true"></div><div class="ed-wrap"><div class="ed-curline" aria-hidden="true"></div><pre class="ed-hl" aria-hidden="true"><code></code></pre><textarea class="ed-input" id="${id}" rows="1" cols="1" wrap="off" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="none" data-gramm="false" data-enable-grammarly="false" aria-describedby="${id}-help"></textarea></div></div>
<p class="ed-help" id="${id}-help">Tab and Shift+Tab indent. To leave the editor with the keyboard, press Esc, then Tab.</p>`;
    const ta = el.querySelector("textarea"), code = el.querySelector(".ed-hl code"), gutter = el.querySelector(".ed-gutter");
    const posEl = el.querySelector(".ed-pos"), pasteNote = el.querySelector(".ed-paste"), cur = el.querySelector(".ed-curline");
    const scroller = el.querySelector(".ed-scroll");
    ta.value = String(opts.value == null ? "" : opts.value).replace(/\r\n?/g, "\n");
    container.appendChild(el);

    let tokens = [], pairs = new Map(), lastValue = null, lineCount = 0, markKey = "", escArmed = false, destroyed = false;

    function setFlags() {
      ta.readOnly = readOnly;
      el.classList.toggle("is-readonly", readOnly);
      pasteNote.hidden = !blockPaste || readOnly;
      ta.setAttribute("aria-describedby", `${id}-help${blockPaste && !readOnly ? ` ${id}-paste` : ""}`);
    }
    function matchMarks() {
      const s = ta.selectionStart, e = ta.selectionEnd;
      if (s !== e || document.activeElement !== ta) return [];
      const v = ta.value;
      let at = -1;
      if (s > 0 && pairs.has(s - 1) && (OPEN[v[s - 1]] || CLOSE[v[s - 1]])) at = s - 1;
      else if (pairs.has(s)) at = s;
      if (at < 0) return [];
      const other = pairs.get(at);
      if (other < 0) return [{ at, cls: "ed-br-bad" }];
      return [{ at: Math.min(at, other), cls: "ed-br" }, { at: Math.max(at, other), cls: "ed-br" }];
    }
    /** Re-highlights when the text changed, or when the bracket under the caret changed. */
    function render(force) {
      if (destroyed) return;
      const v = ta.value;
      const changed = v !== lastValue;
      if (changed) {
        tokens = ui.tokenize(v, "java");
        pairs = pairBrackets(tokens);
        lastValue = v;
        let n = 1;
        for (let i = v.indexOf("\n"); i >= 0; i = v.indexOf("\n", i + 1)) n++;
        if (n !== lineCount) {
          lineCount = n;
          let s = "";
          for (let i = 1; i <= n; i++) s += i + "\n";
          gutter.textContent = s;
          el.style.setProperty("--ed-digits", String(Math.max(2, String(n).length)));
        }
      }
      const marks = matchMarks();
      const key = marks.map(m => m.at + m.cls).join();
      if (changed || force || key !== markKey) {
        markKey = key;
        code.innerHTML = tokensHTML(tokens, marks) + "\n ";
      }
      caret();
    }
    function caret() {
      const v = ta.value, s = ta.selectionStart;
      let line = 0, ls = 0;
      for (let i = v.indexOf("\n"); i >= 0 && i < s; i = v.indexOf("\n", i + 1)) { line++; ls = i + 1; }
      posEl.textContent = `Ln ${line + 1}, Col ${s - ls + 1}`;
      el.style.setProperty("--ed-line", String(line));
    }

    /** Replaces [start, end) with text through the undo stack, then selects [a, b]. */
    function replace(start, end, text, a, b) {
      ta.setSelectionRange(start, end);
      let ok = false;
      if (document.activeElement === ta) {
        try { ok = document.execCommand(text ? "insertText" : "delete", false, text); } catch (e) { ok = false; }
      }
      if (!ok || ta.value.slice(start, start + text.length) !== text) {
        ta.setRangeText(text, start, end, "end");
        ta.dispatchEvent(new Event("input", { bubbles: true }));
      }
      if (a != null) ta.setSelectionRange(a, b != null ? b : a);
      render();
    }
    function lineStart(v, i) { return v.lastIndexOf("\n", i - 1) + 1; }
    function lineEnd(v, i) { const n = v.indexOf("\n", i); return n < 0 ? v.length : n; }

    function indentBlock(dir) {
      const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
      const ls = lineStart(v, s);
      const endAt = e > s && v[e - 1] === "\n" ? e - 1 : e;
      const le = lineEnd(v, endAt);
      const lines = v.slice(ls, le).split("\n");
      let first = 0, total = 0;
      const out = lines.map((line, i) => {
        if (dir > 0) {
          if (!line.trim() && lines.length > 1) return line;
          if (i === 0) first = INDENT.length;
          total += INDENT.length;
          return INDENT + line;
        }
        const m = /^(?: {1,4}|\t)/.exec(line);
        const k = m ? m[0].length : 0;
        if (i === 0) first = -Math.min(k, s - ls);
        total -= k;
        return line.slice(k);
      }).join("\n");
      if (out === v.slice(ls, le)) return;
      const a = Math.max(ls, s + first), b = s === e ? a : Math.max(a, e + total);
      replace(ls, le, out, a, b);
    }
    function tab() {
      const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
      if (s !== e) { indentBlock(1); return; }
      const col = s - lineStart(v, s);
      const n = INDENT.length - (col % INDENT.length);
      replace(s, e, " ".repeat(n), s + n);
    }
    function enter() {
      const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
      const ls = lineStart(v, s);
      const indent = /^[ \t]*/.exec(v.slice(ls, s))[0];
      const before = v.slice(ls, s).replace(/\s+$/, "");
      const last = before[before.length - 1];
      const rest = v.slice(e, lineEnd(v, e));
      const restTrim = rest.replace(/^[ \t]+/, "");
      const skip = rest.length - restTrim.length;            // spaces between the caret and a closing bracket
      if (last && OPEN[last]) {
        const inner = "\n" + indent + INDENT;
        if (restTrim[0] === OPEN[last]) { replace(s, e + skip, inner + "\n" + indent, s + inner.length); return; }
        replace(s, e, inner, s + inner.length);
        return;
      }
      const ins = "\n" + indent;
      replace(s, e, ins, s + ins.length);
    }
    function closeBrace(ch) {
      const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
      if (s !== e) return false;
      const ls = lineStart(v, s);
      const prefix = v.slice(ls, s);
      if (!prefix || /\S/.test(prefix)) return false;
      // match the indentation of the line with the opening bracket, else one level less
      let depth = 0, open = -1;
      for (let i = s - 1; i >= 0; i--) {
        if (!pairs.has(i)) continue;
        const c = v[i];
        if (CLOSE[c]) depth++;
        else if (OPEN[c]) { if (depth === 0) { if (OPEN[c] === ch) open = i; break; } depth--; }
      }
      const want = open >= 0 ? /^[ \t]*/.exec(v.slice(lineStart(v, open)))[0] : prefix.slice(0, Math.max(0, prefix.length - INDENT.length));
      if (want === prefix) return false;
      replace(ls, s, want + ch, ls + want.length + 1);
      return true;
    }

    function onKey(e) {
      if (e.key === "Escape") {
        if (!escArmed) { escArmed = true; ui.announce("Tab now moves focus out of the editor."); }
        return;
      }
      if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (escArmed || readOnly) { escArmed = false; return; }      // let the browser move focus
        e.preventDefault();
        if (e.shiftKey) indentBlock(-1); else tab();
        return;
      }
      if (!["Shift", "Control", "Alt", "Meta", "CapsLock"].includes(e.key)) escArmed = false;
      if (readOnly || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enter(); return; }
      if ((e.key === "}" || e.key === ")" || e.key === "]") && closeBrace(e.key)) e.preventDefault();
    }
    function blocked(e) {
      if (!blockPaste || readOnly) return;
      e.preventDefault();
      pasteNote.hidden = false;
      pasteNote.classList.remove("is-flash");
      void pasteNote.offsetWidth;                                // restart the flash animation
      pasteNote.classList.add("is-flash");
      ui.announce("Paste is blocked in this mode. Type your code.");
      if (opts.onPasteBlocked) opts.onPasteBlocked();
    }

    const onChange = typeof opts.onChange === "function" ? opts.onChange : null;
    const ac = new AbortController(), sig = { signal: ac.signal };
    ta.addEventListener("keydown", onKey, sig);
    ta.addEventListener("input", () => { render(); if (onChange) onChange(ta.value); }, sig);
    ta.addEventListener("paste", blocked, sig);
    ta.addEventListener("drop", blocked, sig);
    ta.addEventListener("beforeinput", e => { if (/^insertFrom(Paste|Drop|PasteAsQuotation|Yank)/.test(e.inputType || "")) blocked(e); }, sig);
    for (const t of ["keyup", "click", "focus", "select"]) ta.addEventListener(t, () => render(), sig);
    ta.addEventListener("blur", () => { escArmed = false; render(); }, sig);
    document.addEventListener("selectionchange", () => { if (document.activeElement === ta) render(); }, sig);
    // keep the caret line in view inside the editor's own scroll box
    ta.addEventListener("keyup", () => {
      if (scroller.scrollHeight <= scroller.clientHeight + 1) return;
      const lh = parseFloat(getComputedStyle(ta).lineHeight) || 20;
      const line = +el.style.getPropertyValue("--ed-line") || 0;
      const y = line * lh, top = scroller.scrollTop, h = scroller.clientHeight;
      if (y < top) scroller.scrollTop = Math.max(0, y - lh);
      else if (y + 2 * lh > top + h) scroller.scrollTop = y + 2 * lh - h;
    }, sig);

    setFlags();
    render(true);

    return {
      el, textarea: ta,
      get value() { return ta.value; },
      getValue: () => ta.value,
      /** Replaces the text (clears the undo history); onChange is not called. */
      setValue(v) { ta.value = String(v == null ? "" : v).replace(/\r\n?/g, "\n"); render(true); },
      focus() { ta.focus({ preventScroll: true }); },
      setReadOnly(b) { readOnly = !!b; setFlags(); },
      setBlockPaste(b) { blockPaste = !!b; setFlags(); },
      refresh: () => render(true),
      destroy() { destroyed = true; ac.abort(); el.remove(); }
    };
  }

  DSA.editor = { mount, pairBrackets, tokensHTML };
})();
