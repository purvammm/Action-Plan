#!/usr/bin/env node
// take.mjs · the review screenshots (brief B9) and a responsive visual audit.
//
//   node tests/screenshots/take.mjs             the 20 PNGs in tests/screenshots/ (Today, the lesson
//                                              m05-l4, the M5 quiz after checking, Progress, Settings;
//                                              desktop 1440×900 and phone 390×844; light and dark)
//   node tests/screenshots/take.mjs --audit     also the audit: 27 main screens at 320, 375, 390, 768,
//                                              1024, 1280 and 1920 px in both themes, plus 320 px with
//                                              the Large text size (page-level horizontal scrolling,
//                                              content past the viewport, clipped text, text or controls
//                                              out of their box or squeezed into a sliver, the phone tab
//                                              bar covering content; axe colour contrast at 1280 and
//                                              390 px; a Tab walk for focus rings at 1280 px), written
//                                              to .work/visual/audit/report.md and report.json
// Options:
//   --html <file>      the page (default: $COURSE_HTML, else .work/visual/course.html, else the root file)
//   --out <dir>        where the PNGs go (default: tests/screenshots)
//   --only a,b         only these shots (today, lesson, quiz, progress, settings)
//   --viewport         capture the first screen only instead of the full page
//   --audit-only       run the audit without the 20 shots
//   --audit-shots      also save a first-screen PNG of every audit page (--audit-full: the full page)
//   --fetch-fonts      download DejaVu Sans/Sans Mono 2.37, Noto Sans Devanagari and Noto Emoji into
//                      .work/visual/fonts/ttf when no installed font has the glyphs the content uses
//
// Fonts: the content uses ≤ ≥ → ← √ ⌊ ⌋ ∞ × · and more. If fontconfig already finds a font with them
// (for example DejaVu Sans in ~/.local/share/fonts after `fc-cache -f`), nothing changes. Otherwise the
// script looks in $SCREENSHOT_FONT_DIR, ~/.local/share/fonts and .work/visual/fonts/ttf, writes a
// fontconfig file that adds that folder (.work/visual/fontconfig/fonts.conf) and starts Chromium with
// FONTCONFIG_FILE pointing at it. The log names the fonts Chromium actually used for those glyphs.
//
// The saved state is tests/screenshots/seed.mjs (about four and a half weeks of work); the clock is
// fixed at Thursday 4 February 2027, 19:30 in Asia/Kolkata. Scratch files go to .work/visual/.
import { chromium } from "playwright";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SEED, buildState, describeState } from "./seed.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const WORK = path.join(ROOT, ".work/visual");
const args = process.argv.slice(2);
const flag = name => args.includes(name);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : def; };
const HTML = path.resolve(ROOT, opt("--html", process.env.COURSE_HTML || (fs.existsSync(path.join(WORK, "course.html")) ? path.join(WORK, "course.html") : "dsa-mastery-java-course.html")));
const OUT = path.resolve(ROOT, opt("--out", "tests/screenshots"));
const ONLY = opt("--only", "").split(",").filter(Boolean);
const FULL = !flag("--viewport");
const AUDIT = flag("--audit") || flag("--audit-only");
const SHOTS_ON = !flag("--audit-only");
const FILE = pathToFileURL(HTML).href;
fs.mkdirSync(WORK, { recursive: true });
if (!fs.existsSync(HTML)) { console.error(`take: ${path.relative(ROOT, HTML)} not found. Build it first: node tools/build.mjs --dev --out .work/visual/course.html`); process.exit(2); }

// ---------------------------------------------------------------- fonts
const GLYPHS = "≤≥→←√⌊⌋∞×·";
const charset = GLYPHS.split("").map(c => c.codePointAt(0).toString(16)).join(" ");
const familiesWith = (env, cs = charset) => {
  try { return [...new Set(execFileSync("fc-list", ["-f", "%{family[0]}\n", ":charset=" + cs], { env: Object.assign({}, process.env, env) }).toString().split("\n").filter(Boolean))]; }
  catch { return null; }
};
async function fetchFonts(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const get = async (url, file) => {
    const res = await fetch(url, { redirect: "follow" });
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  };
  const tar = path.join(WORK, "fonts/dejavu-fonts-ttf-2.37.tar.bz2");
  fs.mkdirSync(path.dirname(tar), { recursive: true });
  console.log("take: downloading DejaVu fonts 2.37 (github.com/dejavu-fonts)…");
  await get("https://github.com/dejavu-fonts/dejavu-fonts/releases/download/version_2_37/dejavu-fonts-ttf-2.37.tar.bz2", tar);
  execFileSync("tar", ["xjf", tar, "-C", path.dirname(tar)]);
  const src = path.join(path.dirname(tar), "dejavu-fonts-ttf-2.37");
  for (const f of fs.readdirSync(path.join(src, "ttf"))) if (/^DejaVuSans(Mono)?(-Bold|-Oblique|-BoldOblique)?\.ttf$/.test(f)) fs.copyFileSync(path.join(src, "ttf", f), path.join(dir, f));
  fs.copyFileSync(path.join(src, "LICENSE"), path.join(dir, "LICENSE-DejaVu.txt"));
  console.log("take: downloading Noto Sans Devanagari and Noto Emoji (github.com/google/fonts, SIL OFL)…");
  await get("https://github.com/google/fonts/raw/main/ofl/notosansdevanagari/NotoSansDevanagari%5Bwdth,wght%5D.ttf", path.join(dir, "NotoSansDevanagari.ttf"));
  await get("https://github.com/google/fonts/raw/main/ofl/notoemoji/NotoEmoji%5Bwght%5D.ttf", path.join(dir, "NotoEmoji.ttf"));
}
async function fontEnv() {
  const have = familiesWith({});
  if (have === null) { console.warn("take: fc-list not found; cannot check fonts (glyphs may render as boxes)"); return { env: {}, families: [] }; }
  if (have.length) return { env: {}, families: have };
  const dirs = [process.env.SCREENSHOT_FONT_DIR, path.join(os.homedir(), ".local/share/fonts"), path.join(WORK, "fonts/ttf")].filter(Boolean);
  const hasTTF = d => fs.existsSync(d) && fs.readdirSync(d).some(f => /\.(ttf|otf)$/i.test(f));
  let dir = dirs.find(hasTTF);
  if (!dir && flag("--fetch-fonts")) { dir = path.join(WORK, "fonts/ttf"); await fetchFonts(dir); }
  if (!dir) {
    console.error(`take: no installed font has ${GLYPHS}. Install DejaVu Sans and DejaVu Sans Mono (for example into ~/.local/share/fonts, then fc-cache -f), set SCREENSHOT_FONT_DIR, or run with --fetch-fonts.`);
    process.exit(2);
  }
  const conf = path.join(WORK, "fontconfig/fonts.conf"), cache = path.join(WORK, "fontconfig/cache");
  fs.mkdirSync(cache, { recursive: true });
  fs.writeFileSync(conf, `<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">\n<fontconfig>\n  <include ignore_missing="yes">/etc/fonts/fonts.conf</include>\n  <dir>${dir}</dir>\n  <cachedir>${cache}</cachedir>\n</fontconfig>\n`);
  const env = { FONTCONFIG_FILE: conf };
  spawnSync("fc-cache", ["-f"], { env: Object.assign({}, process.env, env), stdio: "ignore" });
  const families = familiesWith(env) || [];
  if (!families.length) { console.error(`take: the fonts in ${dir} do not cover ${GLYPHS}.`); process.exit(2); }
  return { env, families, dir };
}

// ---------------------------------------------------------------- browser helpers
const DEVICES = [
  { id: "desktop", width: 1440, height: 900 },
  { id: "phone", width: 390, height: 844, mobile: true }
];
const THEMES = ["light", "dark"];
const SHOTS = [
  { name: "today", hash: "#/today" },
  { name: "lesson", hash: "#/learn/m05/m05-l4" },
  { name: "progress", hash: "#/progress" },
  { name: "settings", hash: "#/settings" },
  { name: "quiz", hash: "#/quiz/m05", prepare: answerQuiz }       // last: checking saves an attempt
];

const withTheme = (state, theme) => Object.assign({}, state, { settings: Object.assign({}, state.settings, { theme }) });
async function openContext(browser, { width, height, mobile, theme, state }) {
  const ctx = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 1, isMobile: !!mobile, hasTouch: !!mobile,
    timezoneId: SEED.timezone, locale: SEED.locale, colorScheme: theme === "dark" ? "dark" : "light", reducedMotion: "reduce"
  });
  if (state) await ctx.addInitScript(([s]) => { if (!localStorage.getItem("dsa-mastery:v1")) localStorage.setItem("dsa-mastery:v1", s); }, [JSON.stringify(state)]);
  const page = await ctx.newPage();
  const log = { errors: [], requests: [] };
  page.on("console", m => { if (m.type() === "error" || m.type() === "warning") log.errors.push(`console.${m.type()}: ${m.text()}`); });
  page.on("pageerror", e => log.errors.push(`pageerror: ${e.message}`));
  page.on("request", r => { const u = r.url(); if (!/^(file|data|blob):/.test(u)) log.requests.push(u); });
  await page.clock.install({ time: new Date(SEED.now) });
  return { ctx, page, log };
}
const rendered = (page, hash) => page.waitForFunction(h => { const m = document.querySelector("main"); return m && m.getAttribute("data-rendered") === h; }, hash, { timeout: 30000 });
async function settle(page) {
  await page.evaluate(() => document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await page.waitForTimeout(250);
}
async function visit(page, hash, first) {
  if (first) await page.goto(FILE + hash);
  else await page.evaluate(h => { document.querySelector("main").removeAttribute("data-rendered"); location.hash = h; }, hash);
  await rendered(page, hash);
  await settle(page);
}

/** Answers the M5 quiz (two answers wrong on purpose), checks it and leaves the feedback open. */
async function answerQuiz(page) {
  await page.evaluate(() => {
    const spec = DSA.quiz.resolve("m05"), qs = spec.questions, wrong = new Set([3, 9]);
    const fire = el => { el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
    for (const fs of document.querySelectorAll("fieldset.qz-q")) {
      const i = +fs.dataset.qi, q = qs[i], bad = wrong.has(i);
      if (q.type === "single" || q.type === "multi") {
        const okIdx = q.options.map((o, k) => (o.ok ? k : -1)).filter(k => k >= 0);
        const pick = bad ? [q.options.findIndex(o => !o.ok)] : q.type === "single" ? okIdx.slice(0, 1) : okIdx;
        for (const input of fs.querySelectorAll("input")) { input.checked = pick.includes(+input.value); if (input.checked) fire(input); }
      } else if (q.type === "short") {
        const input = fs.querySelector(".qz-short"), acc = [].concat(q.answers || q.answer || []);
        input.value = bad ? "a sorted copy" : String(acc[0] || ""); fire(input);
      } else if (q.type === "order") {
        // the app's own Up buttons, so the position numbers and the change events follow
        const list = fs.querySelector(".qz-order"), n = list.children.length;
        const want = Array.from({ length: n }, (_, k) => (bad ? n - 1 - k : k));
        for (let p = 0; p < n; p++) for (let guard = 0; guard < n; guard++) {
          const items = Array.from(list.querySelectorAll(".qz-order-item")), at = items.findIndex(li => +li.dataset.item === want[p]);
          if (at <= p) break;
          items[at].querySelector('[data-move="up"]').click();
        }
      } else if (q.type === "match") {
        const rights = DSA.quiz.matchRights(q);
        fs.querySelectorAll("select[data-pair]").forEach((sel, k) => { const want = rights.indexOf(q.pairs[k][1]); sel.value = String(bad && k === 0 ? (want + 1) % rights.length : want); fire(sel); });
      }
    }
  });
  await page.clock.fastForward("11:24");            // a realistic time taken, not the driver's second
  await page.getByTestId("quiz-submit").click();
  if (await page.getByTestId("quiz-result").isHidden()) await page.getByTestId("quiz-submit").click();
  await page.getByTestId("quiz-result").waitFor({ state: "visible" });
  await page.evaluate(() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
  await settle(page);
}

/**
 * Full-page capture as a "tall window": the viewport grows to the page height, so the sticky
 * sidebar and "On this page" list run the whole length instead of stopping after the first
 * screen. Two rules that only matter in that tall window are neutralised while capturing:
 * main's min-height (100vh, which would add a gap above the footer) and the reserved
 * scrollbar gutter (an empty strip at the right, since headless Chromium hides scrollbars).
 * → the captured height.
 */
async function capture(page, file, dev) {
  const height = () => page.evaluate(() => document.documentElement.scrollHeight);
  let h = await height();
  if (!FULL || h <= dev.height) { await page.screenshot({ path: file }); return dev.height; }
  await page.evaluate(() => { const s = document.createElement("style"); s.id = "shot-tall-window"; s.textContent = "html{scrollbar-gutter:auto!important}.main{min-height:0!important}"; document.head.appendChild(s); });
  for (let i = 0; i < 3; i++) {
    await page.setViewportSize({ width: dev.width, height: h });
    await settle(page);
    const h2 = await height();
    if (h2 === h) break;
    h = h2;
  }
  await page.screenshot({ path: file });
  await page.evaluate(() => document.getElementById("shot-tall-window").remove());
  await page.setViewportSize({ width: dev.width, height: dev.height });
  return h;
}

/** The glyphs in the page's own fonts: which platform fonts Chromium used for them (CDP). */
async function glyphFonts(page) {
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(g => {
    const p = document.createElement("p"); p.id = "glyph-probe"; p.textContent = g;
    const c = p.cloneNode(true); c.id = "glyph-probe-mono"; c.style.fontFamily = "var(--mono)";
    document.body.append(p, c);
  }, GLYPHS);
  await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument");
  const out = {};
  for (const id of ["glyph-probe", "glyph-probe-mono"]) {
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#" + id });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    out[id === "glyph-probe" ? "text" : "code"] = fonts.map(f => `${f.familyName} (${f.glyphCount})`);
  }
  await page.evaluate(() => { document.getElementById("glyph-probe").remove(); document.getElementById("glyph-probe-mono").remove(); });
  await cdp.detach();
  return out;
}

// ---------------------------------------------------------------- the audit (runs in the page)
function auditPage({ mobile }) {
  // the layout width: clientWidth includes the scrollbar gutter that headless Chromium leaves empty
  const de = document.documentElement, vw = Math.round(de.getBoundingClientRect().width);
  const name = el => {
    const parts = [];
    for (let e = el; e && e.nodeType === 1 && parts.length < 4 && e !== document.body; e = e.parentElement) {
      let s = e.tagName.toLowerCase();
      if (e.id) { s += "#" + e.id; parts.unshift(s); break; }
      const t = e.getAttribute("data-testid"); if (t) s += `[data-testid="${t}"]`;
      else if (e.classList.length) s += "." + Array.from(e.classList).slice(0, 2).join(".");
      parts.unshift(s);
    }
    return parts.join(" > ");
  };
  const visible = el => { const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden") return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const clipsX = el => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if (o !== "visible") return true; } return false; };
  const out = { overflow: Math.max(de.scrollWidth, document.body.scrollWidth) - vw, offenders: [], clipped: [], spills: [], covered: null };
  const boxed = e => { const cs = getComputedStyle(e); return !cs.display.startsWith("inline") && cs.display !== "contents" && cs.overflowX === "visible" && (parseFloat(cs.borderRightWidth) > 0 || (cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent")); };
  const all = Array.from(document.body.querySelectorAll("*")).filter(el => !el.closest("svg") || el.tagName.toLowerCase() === "svg");
  for (const el of all) {
    if (el.closest("dialog:not([open]), [hidden], .sr-only, .toasts")) continue;
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if ((r.right > vw + 1 || r.left < -1) && !clipsX(el) && cs.position !== "fixed" && !el.closest("#tabbar, #topbar")) {
      if (!out.offenders.some(o => el.closest(o.sel))) out.offenders.push({ sel: name(el), left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width) });
    }
    if ((cs.overflowX === "hidden" || cs.overflowX === "clip") && el.scrollWidth > el.clientWidth + 2 && cs.textOverflow !== "ellipsis" && el.textContent.trim() && !el.matches("main, body, html, .sr-only")) {
      const txt = el.textContent.trim().replace(/\s+/g, " ").slice(0, 60);
      out.clipped.push({ sel: name(el), text: txt, scroll: el.scrollWidth, client: el.clientWidth });
    }
    // text or a control sticking out of the card, callout or box around it
    if (el.matches("a, button, input, select, textarea, code, kbd, img, svg, .badge, .chip, span, b, strong, label") && !el.closest("pre, .table-wrap, [data-trace-mount], .sb-mod, .tablist")) {
      let p = el.parentElement;
      for (let k = 0; p && k < 6 && !boxed(p); k++) p = p.parentElement;
      if (p && p !== document.body && !clipsX(el)) {
        const pr = p.getBoundingClientRect();
        if (r.right > pr.right + 2 && r.width > 0 && !out.spills.some(s => s.sel === name(el))) out.spills.push({ sel: name(el), box: name(p), by: Math.round(r.right - pr.right) });
      }
    }
  }
  // text squeezed into a sliver (a few characters per line), as a starved grid or flex column does
  for (const el of all) {
    const own = Array.from(el.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(" ");
    if (own.length < 8 || /^[\d\s]+$/.test(own) || !visible(el) || el.closest("svg, [hidden], .sr-only, .toasts")) continue;   // not line-number gutters
    const r = el.getBoundingClientRect(), lh = parseFloat(getComputedStyle(el).lineHeight) || 20;
    if (r.width < 48 && r.height > 4 * lh && !out.spills.some(s => s.sel === name(el))) out.spills.push({ sel: name(el), box: "squeezed", by: Math.round(r.width) });
  }
  out.offenders = out.offenders.slice(0, 12); out.clipped = out.clipped.slice(0, 12); out.spills = out.spills.slice(0, 12);
  if (mobile) {
    const bar = document.getElementById("tabbar"), foot = document.getElementById("footer"), main = document.getElementById("main");
    if (bar && visible(bar)) {
      window.scrollTo(0, de.scrollHeight);
      const top = bar.getBoundingClientRect().top;
      const end = (foot && visible(foot) ? foot : main).getBoundingClientRect().bottom;
      out.covered = end > top + 1 ? Math.round(end - top) : 0;
      window.scrollTo(0, 0);
    }
  }
  return out;
}
/** Tabs through the page and returns the focused elements without a visible focus indicator. */
async function focusCheck(page, max = 70) {
  // start from the top of the document: a click on the empty middle of the top bar
  await page.evaluate(() => { window.scrollTo(0, 0); document.activeElement && document.activeElement.blur(); });
  const spacer = await page.evaluate(() => { const s = document.querySelector(".topbar-spacer"); if (!s) return null; const r = s.getBoundingClientRect(); return r.width > 4 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; });
  if (spacer) await page.mouse.click(spacer.x, spacer.y);
  const missing = [], seen = new Set();
  let prev = null, stall = 0;
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el), csb = getComputedStyle(el, "::before"), csa = getComputedStyle(el, "::after");
      const ring = s => (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 1) || (s.boxShadow && s.boxShadow !== "none");
      // a ring drawn by a close ancestor (:focus-within, as whole-card links do) counts too
      let anc = false;
      for (let p = el.parentElement, k = 0; p && k < 4 && !anc; p = p.parentElement, k++) { const s = getComputedStyle(p); anc = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 1; }
      const desc = el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.getAttribute("data-testid") ? `[data-testid="${el.getAttribute("data-testid")}"]` : el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "") + " “" + (el.textContent || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 30) + "”";
      const at = Array.prototype.indexOf.call(document.querySelectorAll("*"), el);   // the walk ends when it comes back round
      return { id: at + " " + desc, desc, ok: ring(cs) || ring(csb) || ring(csa) || anc };
    });
    if (!r) continue;
    if (r.id === prev) { if (++stall > 4) break; continue; }   // Tab inside one control (the day, month and year of a date input)
    stall = 0; prev = r.id;
    if (seen.has(r.id)) break;
    seen.add(r.id);
    if (!r.ok) missing.push(r.desc);
  }
  return { tabbed: seen.size, missing };
}

const AUDIT_WIDTHS = [320, 375, 390, 768, 1024, 1280, 1920];
const auditScreens = state => [
  ["today", "#/today"], ["session", "#/session/m05-l4"], ["plan", "#/plan"], ["learn", "#/learn"], ["module", "#/learn/m05"],
  ["lesson", "#/learn/m05/m05-l4"], ["quiz", "#/quiz/m05"], ["practice", "#/practice"], ["review", "#/review"],
  ["problems", "#/problems"], ["problem", "#/problem/P0560"], ["log", "#/log"], ["atlas", "#/atlas"],
  ["interview", "#/interview"], ["mocks", "#/mocks"], ["mock", "#/mock/" + state.mocks[0].session], ["oa-list", "#/oa"], ["oa", "#/oa/" + state.oas[0].session],
  ["companies", "#/companies"], ["projects", "#/projects"], ["project", "#/projects/p2"], ["reference", "#/reference"], ["sheet", "#/reference/m05"],
  ["glossary", "#/glossary"], ["progress", "#/progress"], ["notes", "#/notes"], ["settings", "#/settings"]
];

async function runAudit(browser, state) {
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  const dir = path.join(WORK, "audit");
  fs.mkdirSync(dir, { recursive: true });
  const screens = auditScreens(state), rows = [];
  // every width in both themes, then 320 px once more with the Large text size (18.5 px)
  const passes = THEMES.flatMap(theme => AUDIT_WIDTHS.map(width => ({ theme, width, text: "m" }))).concat([{ theme: "light", width: 320, text: "l" }]);
  for (const { theme, width, text } of passes) {
    const mobile = width <= 430;
    const st = withTheme(state, theme); st.settings.textSize = text;
    const { ctx, page, log } = await openContext(browser, { width, height: mobile ? 844 : 900, mobile, theme, state: st });
    let first = true;
    for (const [name, hash] of screens) {
      const t0 = Date.now();
      await visit(page, hash, first); first = false;
      const res = await page.evaluate(auditPage, { mobile });
      if (flag("--audit-shots") || flag("--audit-full")) {
        const f = path.join(dir, "shots", `${theme}-${width}${text === "m" ? "" : "-" + text.toUpperCase()}`, `${name}.png`);
        fs.mkdirSync(path.dirname(f), { recursive: true });
        await page.screenshot({ path: f, fullPage: flag("--audit-full") });
      }
      if (width === 1280 || width === 390) {
        const axe = await new AxeBuilder({ page }).withRules(["color-contrast", "link-in-text-block"]).analyze();
        res.contrast = axe.violations.flatMap(v => v.nodes.map(n => `${v.id}: ${n.target.join(" ")} · ${(n.any[0] && n.any[0].message || "").slice(0, 140)}`)).slice(0, 15);
      }
      if (width === 1280) res.focus = await focusCheck(page);
      res.ms = Date.now() - t0;
      rows.push(Object.assign({ theme: text === "m" ? theme : `${theme}, text ${text.toUpperCase()}`, width, name, hash }, res));
      const bad = res.overflow > 0 || res.offenders.length || res.clipped.length || res.spills.length || res.covered || (res.contrast && res.contrast.length) || (res.focus && res.focus.missing.length);
      if (bad) console.log(`audit ${theme} ${width} ${name}: overflow ${res.overflow}, past the viewport ${res.offenders.length}, clipped ${res.clipped.length}, spills ${res.spills.length}${res.covered ? ", under the tab bar " + res.covered : ""}${res.contrast ? ", contrast " + res.contrast.length : ""}${res.focus ? ", no ring " + res.focus.missing.length : ""}`);
    }
    if (log.errors.length || log.requests.length) rows.push({ theme, width, text, name: "(page)", errors: log.errors, requests: log.requests });
    await ctx.close();
  }
  fs.writeFileSync(path.join(dir, "report.json"), JSON.stringify(rows, null, 1));
  const issues = rows.filter(r => r.errors || r.overflow > 0 || (r.offenders && r.offenders.length) || (r.clipped && r.clipped.length) || (r.spills && r.spills.length) || r.covered || (r.contrast && r.contrast.length) || (r.focus && r.focus.missing.length));
  const md = ["# Visual audit", "", `${screens.length} screens × ${AUDIT_WIDTHS.length} widths × 2 themes, plus 320 px with the Large text size; ${new Date().toISOString()}; ${path.relative(ROOT, HTML)}`, "",
    "| Theme | Width | Screen | Page overflow (px) | Past the viewport | Clipped text | Out of its box | Under the tab bar | Contrast | No focus ring |", "|---|---|---|---|---|---|---|---|---|---|",
    ...issues.map(r => r.errors ? `| ${r.theme} | ${r.width} | console/network | ${[...r.errors, ...r.requests].join("<br>").slice(0, 400)} | | | | | | |`
      : `| ${r.theme} | ${r.width} | ${r.name} | ${r.overflow > 0 ? r.overflow : ""} | ${r.offenders.map(o => `${o.sel} (${o.left}–${o.right})`).join("<br>")} | ${r.clipped.map(c => `${c.sel} “${c.text}” ${c.scroll}/${c.client}`).join("<br>")} | ${r.spills.map(s => `${s.sel} in ${s.box} (+${s.by})`).join("<br>")} | ${r.covered || ""} | ${(r.contrast || []).join("<br>")} | ${r.focus ? r.focus.missing.join("<br>") : ""} |`)];
  fs.writeFileSync(path.join(dir, "report.md"), md.join("\n") + "\n");
  const overflowing = rows.filter(r => r.overflow > 0);
  console.log(`audit: ${rows.length} pages, ${issues.length} with findings, ${overflowing.length} with page-level horizontal scrolling; report: ${path.relative(ROOT, path.join(dir, "report.md"))}`);
  return { rows, issues, overflowing };
}

// ---------------------------------------------------------------- main
const fonts = await fontEnv();
console.log(`take: ${path.relative(ROOT, HTML)} · fonts with ${GLYPHS}: ${fonts.families.join(", ")}${fonts.env.FONTCONFIG_FILE ? ` (via ${path.relative(ROOT, fonts.env.FONTCONFIG_FILE)})` : ""}`);
// LANG and LANGUAGE make Chromium draw date and time inputs as en-GB (04/01/2027, 19:30), the
// course's own locale, instead of the machine's default (often en-US).
const browser = await chromium.launch({ env: Object.assign({}, process.env, fonts.env, { LANG: "en_GB.UTF-8", LANGUAGE: "en_GB" }) });
let failed = 0;
try {
  // the saved state, built once with the app's own functions
  const seedCtx = await openContext(browser, { width: 1440, height: 900, theme: "light", state: { schemaVersion: 1, profile: { name: "Purvam", startDate: SEED.start, onboarded: true }, settings: { theme: "light", motion: "reduce" } } });
  await visit(seedCtx.page, "#/settings", true);
  const state = await buildState(seedCtx.page);
  await seedCtx.ctx.close();
  fs.writeFileSync(path.join(WORK, "state.json"), JSON.stringify(state));

  if (SHOTS_ON) {
    fs.mkdirSync(OUT, { recursive: true });
    for (const dev of DEVICES) for (const theme of THEMES) {
      const { ctx, page, log } = await openContext(browser, Object.assign({}, dev, { theme, state: withTheme(state, theme) }));
      let first = true;
      for (const shot of SHOTS) {
        if (ONLY.length && !ONLY.includes(shot.name)) continue;
        await visit(page, shot.hash, first);
        if (first && dev.id === "desktop" && theme === "light") {
          console.log("take: state", JSON.stringify(await describeState(page)));
          console.log("take: glyph fonts in Chromium", JSON.stringify(await glyphFonts(page)));
        }
        first = false;
        if (shot.prepare) await shot.prepare(page);
        await page.evaluate(() => window.scrollTo(0, 0));
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        const file = path.join(OUT, `${shot.name}-${dev.id}-${theme}.png`);
        const h = await capture(page, file, dev);
        console.log(`shot  ${path.relative(ROOT, file)}  ${dev.width}×${h}  ${Math.round(fs.statSync(file).size / 1024)} KB${overflow > 0 ? `  OVERFLOW ${overflow} px` : ""}`);
        if (overflow > 0) failed++;
      }
      if (log.errors.length || log.requests.length) { failed++; console.log(`FAIL  ${dev.id} ${theme}: ${[...log.errors, ...log.requests].join(" | ").slice(0, 600)}`); }
      await ctx.close();
    }
  }
  if (AUDIT) { const a = await runAudit(browser, state); failed += a.overflowing.length + a.rows.filter(r => r.errors).length; }
} finally {
  await browser.close();
}
console.log(failed ? `take: ${failed} problem(s)` : "take: done");
process.exit(failed ? 1 : 0);
