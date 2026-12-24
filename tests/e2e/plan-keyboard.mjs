// A keyboard-only path through the daily screens (no mouse): Today → Start session → tick a step
// → Finish session in the dialog → Today; the plan calendar with the arrow keys; the bug lesson's
// predict-then-reveal loop; the Welcome-back card. Every focused control must show a focus ring.
import { launch, open, go, watch, check, summary, state } from "./plan-lib.mjs";

const browser = await launch();
const failures = [];
/** Tabs (or Shift+Tabs) until `sel` has focus; returns the number of presses, or -1. */
async function tabTo(page, sel, max = 80, back = false) {
  for (let i = 1; i <= max; i++) {
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
    const hit = await page.evaluate(s => { const a = document.activeElement; return !!(a && a.matches(s)); }, sel);
    if (hit) {
      const ring = await page.evaluate(() => { const a = document.activeElement, cs = getComputedStyle(a); return cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2 || /rgb/.test(cs.boxShadow); });
      if (!ring) failures.push(`no visible focus ring on ${sel}`);
      return i;
    }
  }
  return -1;
}
const at = page => page.evaluate(() => document.querySelector("main").getAttribute("data-rendered"));

const { page } = await open(browser, { data: state(), time: "2027-01-04T19:00:00" });
const w = watch(page, "keyboard");
await go(page, "#/today");
await page.evaluate(() => document.querySelector("#main h1").focus());
let n = await tabTo(page, '[data-testid="start-session"]');
check("Today: Start session is reachable with Tab", n > 0, `${n} presses`);
await page.keyboard.press("Enter");
await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/session/m01-l1");
check("Enter starts the session and opens it", (await at(page)) === "#/session/m01-l1");
check("focus moves to the page heading", await page.evaluate(() => document.activeElement && document.activeElement.tagName === "H1"));
n = await tabTo(page, "#ck-lesson");
check("a step checkbox is reachable", n > 0, `${n} presses`);
await page.keyboard.press("Space");
await page.waitForFunction(() => window.DSA.store.data.sessions["m01-l1"] && window.DSA.store.data.sessions["m01-l1"].steps && window.DSA.store.data.sessions["m01-l1"].steps.lesson === true);
check("Space ticks the step", true);
n = await tabTo(page, '[data-testid="finish-session"]', 80, true);
check("Finish session is reachable (Shift+Tab)", n > 0, `${n} presses`);
await page.keyboard.press("Enter");
await page.waitForSelector("dialog[open]");
check("the finish dialog takes focus on the minutes field", await page.evaluate(() => document.activeElement && document.activeElement.id === "fin-min"));
await page.keyboard.press("Control+A");
await page.keyboard.type("50");
n = await tabTo(page, "dialog[open] .dlg-foot .btn-primary", 10);
check("the dialog's Finish button is reachable", n > 0, `${n} presses`);
await page.keyboard.press("Enter");
await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/today");
const rec = await page.evaluate(() => window.DSA.store.data.sessions["m01-l1"]);
check("the session is finished with the typed minutes", rec.status === "done" && rec.minutes === 50);

// the plan calendar: one tab stop, arrow keys move, the details follow
await page.evaluate(() => { window.location.hash = "#/plan"; });
await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/plan");
n = await tabTo(page, ".pc-day[tabindex='0']", 120);
check("the calendar is one tab stop", n > 0, `${n} presses`);
await page.keyboard.press("ArrowDown");
await page.keyboard.press("ArrowRight");
const day = await page.evaluate(() => document.activeElement.dataset.date);
check("arrow keys move a week down and a day right", day === "2027-01-12", day);
check("the details show the chosen day", /Tuesday, 12 January 2027/.test(await page.locator('[data-testid="cal-details"]').innerText()));
n = await tabTo(page, 'input[name="plan-pace"]', 60, true);
check("the pace switcher is reachable", n > 0);
await page.keyboard.press("ArrowRight");
await page.waitForFunction(() => window.DSA.store.data.settings.pace === "intensive");
check("arrow keys change the pace, which recalculates", (await page.evaluate(() => document.activeElement.value)) === "intensive");
await page.keyboard.press("ArrowLeft");
await page.waitForFunction(() => window.DSA.store.data.settings.pace === "standard");

// the bug lesson: predict, reveal, rate, next
await page.evaluate(() => { window.location.hash = "#/bugs/lc34-midpoint"; });
await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/bugs/lc34-midpoint");
n = await tabTo(page, "#bl-p-0");
check("the prediction box is reachable", n > 0);
await page.keyboard.type("mid = 1, left = 1; then (2, 3)");
n = await tabTo(page, '[data-testid="bug-reveal"]', 5);
await page.keyboard.press("Enter");
check("Reveal works from the keyboard and moves focus to the answer", await page.evaluate(() => document.activeElement && document.activeElement.id === "bl-a-0"));
n = await tabTo(page, '[data-testid="bug-match-yes"]', 6);
await page.keyboard.press("Enter");
check("after rating, focus is on Next step", await page.evaluate(() => document.activeElement && document.activeElement.dataset.testid === "bug-next"));
await page.keyboard.press("Enter");
check("Next step focuses the next prediction box", await page.evaluate(() => document.activeElement && document.activeElement.id === "bl-p-1"));

// the Welcome-back card
await page.clock.setSystemTime(new Date("2027-01-09T19:00:00"));
await page.evaluate(() => { window.location.hash = "#/today"; });
await page.waitForFunction(() => document.querySelector("main").getAttribute("data-rendered") === "#/today");
n = await tabTo(page, '[data-testid="wb-rest"]', 40);
check("the Welcome-back actions are reachable", n > 0);
await page.keyboard.press("Enter");
await page.waitForFunction(() => !document.querySelector('[data-testid="welcome-back"]'));
check("after marking rest, focus is not lost", await page.evaluate(() => document.activeElement && document.activeElement !== document.body));

check("every focused control showed a focus ring", failures.length === 0, failures.join(" | "));
check("no console errors", w.errors.length === 0, w.errors.join(" | "));
await browser.close();
process.exit(summary() ? 1 : 0);
