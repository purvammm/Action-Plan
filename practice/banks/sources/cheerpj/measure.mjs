// measure.mjs · research check for the optional "Run in the browser" button (A7 point 5 of the brief).
// It is not part of the course build and nothing here ships in the app.
// It loads CheerpJ from its CDN in headless Chromium, compiles a real course harness (labs/m01/P0001
// with a correct Solution) with javac inside the browser, runs it, and records what was downloaded,
// under three conditions: served over http, opened from file://, and under the course's own CSP
// (tools/build.mjs: a script hash plus one allowed origin), then with the extra CSP sources CheerpJ needs.
// Needs internet access and the Playwright Chromium that the repository installs.
// Run from the repository root:  node practice/banks/sources/cheerpj/measure.mjs [scenario ...]
// Scenarios: http, file, csp, csp-wasm, csp-eval, csp-full (default: all). Results: .work/sources-bank/cheerpj-run/results.json
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const OUT = path.join(ROOT, ".work/sources-bank/cheerpj-run");
fs.mkdirSync(OUT, { recursive: true });
const CDN = "https://cjrtnc.leaningtech.com";
const VERSION = process.env.CHEERPJ_VERSION || "5.1";       // the changelog's current release on 24 December 2026
const LOADER = `${CDN}/${VERSION}/loader.js`;

// The harness exactly as the app generates it, with a correct Solution in place of the stub.
const stubbed = fs.readFileSync(path.join(ROOT, "labs/m01/P0001/P0001.java"), "utf8");
const harness = stubbed.slice(0, stubbed.indexOf("class Solution {")) + `class Solution {
    public int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            Integer j = seen.get(target - nums[i]);
            if (j != null) return new int[]{j, i};
            seen.put(nums[i], i);
        }
        throw new IllegalArgumentException("no pair");
    }
}
`;
const script = `window.HARNESS_SRC = ${JSON.stringify(harness)};
(async () => {
  const t0 = performance.now();
  try {
    await cheerpjInit({ version: 21 });
    const t1 = performance.now();
    cheerpOSAddStringFile("/str/P0001.java", window.HARNESS_SRC);
    const rc = await cheerpjRunMain("com.sun.tools.javac.Main", "", "-d", "/files/out", "/str/P0001.java");
    const t2 = performance.now();
    const rc2 = rc === 0 ? await cheerpjRunMain("P0001", "/files/out") : null;
    const t3 = performance.now();
    window.__result = { javacExit: rc, runExit: rc2, initMs: Math.round(t1 - t0), javacMs: Math.round(t2 - t1), runMs: Math.round(t3 - t2) };
  } catch (e) { window.__result = { error: String((e && e.message) || e).slice(0, 400) }; }
  window.__done = true;
})();`;
const sha = crypto.createHash("sha256").update(script, "utf8").digest("base64");
const course = ["default-src 'none'", `script-src 'sha256-${sha}' ${CDN}`, "style-src 'unsafe-inline'", "img-src data: blob:", "font-src data:",
  `connect-src ${CDN}`, "media-src 'none'", "object-src 'none'", "frame-src 'none'", "worker-src 'none'", "base-uri 'none'", "form-action 'none'"].join("; ");
const withEval = course.replace(`script-src 'sha256-${sha}'`, `script-src 'sha256-${sha}' 'wasm-unsafe-eval' 'unsafe-eval'`);
const csps = {
  csp: course,
  "csp-wasm": course.replace(`script-src 'sha256-${sha}'`, `script-src 'sha256-${sha}' 'wasm-unsafe-eval'`),
  "csp-eval": withEval,
  "csp-full": withEval.replace("style-src 'unsafe-inline'", `style-src 'unsafe-inline' ${CDN}`).replace("frame-src 'none'", `frame-src ${CDN}`)
};
const page = csp => `<!doctype html><html><head><meta charset="utf-8">${csp ? `<meta http-equiv="Content-Security-Policy" content="${csp}">` : ""}
<title>CheerpJ measurement</title><script src="${LOADER}"></script></head><body><pre id="console"></pre><script>${script}</script></body></html>`;
fs.writeFileSync(path.join(OUT, "plain.html"), page(""));
for (const [k, v] of Object.entries(csps)) fs.writeFileSync(path.join(OUT, k + ".html"), page(v));

const server = http.createServer((req, res) => {
  const f = path.join(OUT, path.basename(decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); res.end(fs.readFileSync(f));
}).listen(0, "127.0.0.1");
await new Promise(r => server.once("listening", r));
const base = `http://127.0.0.1:${server.address().port}/`;

async function run(name, url, reload) {
  const browser = await chromium.launch();
  const pg = await (await browser.newContext()).newPage();
  const rec = { name, url, visits: [] };
  let bytes, count, csp, log;
  pg.on("console", m => { const t = m.text(); log.push(t); if (/Content Security Policy/i.test(t)) csp.push(t.slice(0, 240)); });
  pg.on("requestfinished", async req => {
    if (!req.url().startsWith(CDN)) return;
    try { const s = await req.sizes(); bytes += s.responseBodySize + s.responseHeadersSize; count++; } catch {}
  });
  for (let i = 0; i < (reload ? 2 : 1); i++) {
    bytes = 0; count = 0; csp = []; log = [];
    const t0 = Date.now();
    try {
      await (i ? pg.reload() : pg.goto(url));
      await pg.waitForFunction(() => window.__done === true, null, { timeout: 180000, polling: 500 });
    } catch (e) { log.push("timeout: " + e.message.split("\n")[0]); }
    await pg.waitForTimeout(1500);
    const result = await pg.evaluate(() => window.__result || null).catch(() => null);
    const shown = await pg.evaluate(() => document.getElementById("console").textContent).catch(() => "");
    rec.visits.push({ visit: i ? "reload" : "first", wallMs: Date.now() - t0, result, cdnRequests: count, cdnMB: +(bytes / 1048576).toFixed(2),
      resultLine: shown.split("\n").find(l => l.startsWith("RESULT")) || null, cspViolations: csp.slice(0, 4), lastLog: log.slice(-2) });
  }
  await browser.close();
  return rec;
}

const all = { http: [base + "plain.html", true], file: ["file://" + path.join(OUT, "plain.html"), false] };
for (const k of Object.keys(csps)) all[k] = [base + k + ".html", false];
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all);
const results = [];
for (const k of want) {
  const r = await run(k, ...all[k]);
  results.push(r);
  console.log(JSON.stringify(r));
}
fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify({ measured: new Date().toISOString(), loader: LOADER, results }, null, 1));
server.close();
