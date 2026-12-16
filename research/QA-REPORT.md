# QA report

This lists the tests that were actually run, the bugs they found, and what was **not** tested. All results are from 16 December 2026.

## Test environment

- Linux sandbox (Amazon Linux 2023), Node.js 24.24.0.
- Playwright 1.62 driving **headless Chromium 151.0.7922.10**. Chromium is the only browser engine that could run here (see [Not tested](#not-tested)).
- Emulated screens: 320 × 640 (small phone, touch), 390 × 844 (iPhone size, touch, iPhone user agent), 820 × 1180 (tablet, touch) and 1280 × 900 (desktop).
- Time zones: Asia/Kolkata, plus America/Los_Angeles for one date test. The clock was controlled in the tests where time matters.

## Automated results

| Suite | Command | Result |
|---|---|---|
| Content validator | `node tools/validate-content.mjs` | All checks passed |
| Smoke test | `node tools/qa/smoke.mjs` | 5/5 |
| Functional tests | `node tools/qa/functional.mjs` | 49/49 |
| Hosted copy (`docs/`) | `node tools/qa/hosted.mjs` | 5/5 |
| Source links and DOIs | `node tools/qa/links.mjs` | 107 of 119 confirmed automatically; the other 12 are explained below |
| Citations in the docs | `node tools/qa/check-doc-links.mjs` | 44 of 44 match the verified source list |

### Content validator

The validator checks all 60 days for required fields, valid references to practices, meditations and sources, mode totals, and repetition between days. It also checks that the duration written in each exercise matches its minutes.

- **Content counts:** 60 days, 58 techniques, 24 struggles, 17 Help situations, 30 FAQ answers, 7 conflicts, 14 meditations, 126 sources.
- **Routine totals across all 60 days:** Minimum 9–10 minutes, Standard 30–34 and Deep 49–59, against targets of 5–10, 25–35 and 45–60.

### Smoke test

The smoke test opened 31 routes, all 60 day pages, all 58 technique pages, all 14 meditation pages and all 17 Help pages. Every page rendered with no JavaScript errors, every route had a heading, every day had its routine items, and every Help page had all seven parts.

### Functional tests (49)

- **Daily flow:**
  - Onboarding.
  - Mode totals within range.
  - Completing a Minimum day.
  - Persistence after reload.
  - Unticking, and switching modes without losing ticks.
  - Every Deep-mode checkbox toggles and saves.
  - Morning check-in and evening review.
  - The meaningful-action card.
  - Rest days.
- **Journal:** write from Today, edit, search, delete, and export a readable Markdown file.
- **Desires:**
  - Create a primary desire and see it personalise the day.
  - The two-secondary limit.
  - Archive and delete.
  - Worked examples become editable templates.
  - The life-area prioritiser shows its score.
- **Self-concept:** workbook entries, belief reframing (edit, archive) and the affirmation builder.
- **Appearance and accessibility:**
  - Dark and light themes, and text size.
  - Keyboard use: the skip link works, Escape closes dialogs, and focus stays inside dialogs.
  - Every control on the main pages has an accessible name.
  - Reduced motion turns off animations.
- **Data safety:**
  - The backup is valid JSON containing all data.
  - Reset requires typing `RESET`.
  - Import restores the backup.
  - An invalid file is rejected safely.
  - With storage blocked, the app still works and shows a clear warning.
  - Corrupted saved data falls back to a fresh start and keeps a copy.
- **Dates and missed days:**
  - Changing the start date moves Today and keeps entries attached to their days.
  - Welcome back offers to resume, and shifting dates puts the first missed day on today.
  - Undo shift.
  - Mark missed days as rest.
  - Rest days are neutral in the consistency chain.
  - At 00:30 in India the app uses the local date, not the UTC date.
  - The same instant in Los Angeles is still the previous day.
  - The programme day advances at local midnight while the app is open.
- **Reviews and progress:**
  - Reviews show the period's data and rule-based insights.
  - Completing a review saves it.
  - Outcomes log.
  - The self-assessment requires every answer and gives recommendations.
  - Help Now can switch today to Minimum.
- **Meditation timer:**
  - Start, pause, resume, finish, log and restart.
  - Read-along steps advance.
  - The 60-second grounding timer completes.
  - A session keeps counting while the screen is locked and finishes on return.
- **Files:** the calendar reminders file (.ics) is valid, and the print views produce a PDF with all 60 days and no navigation.
- **Layout and speed:**
  - No horizontal overflow on any page (31 routes, 3 sample days, and every technique, meditation and Help page) at 320, 390, 820 and 1280 px.
  - No overflow with very long unbroken text in the journal, desires, beliefs, outcomes and name.
  - Start-up takes about 100 ms on desktop and under 200 ms with 4× CPU throttling.
- **Errors:** no JavaScript errors in any functional run.

### Hosted copy (5)

The `docs/` folder was served over HTTP on a local loopback address. The tests confirmed four things:

- The manifest and home-screen icons are linked and served.
- The page cannot send any data, because its content security policy blocks requests.
- The service worker installs and caches the app and icons.
- After one visit, the app reloads **offline** with saved progress intact.

### Links

All 76 DOIs are registered at doi.org. The 12 links that refused automated requests were handled like this:

- **Neville Goddard archive (9 pages):** returned HTTP 502 to scripts. A page opened normally with a different fetcher.
- **Gizmodo article:** returned HTTP 403 to scripts and opened normally with a different fetcher.
- **Colette Baron-Reid help page:** blocked to both fetchers, but appears at the same address in a search index.
- **Reddit:** blocked from this environment, so it could not be checked.

## Visual review

Screenshots were taken with `tools/qa/screens.mjs` and checked by eye. They covered Today, the expanded routine, the 60-day calendar, the desire editor, the meditation player, Help Now, Progress, the technique matrix, the library and Settings, at 320, 390, 820 and 1280 px in light and dark themes.

## Bugs found and fixed during QA

| Found by | Problem | Fix |
|---|---|---|
| Smoke test | Syntax errors crashed the Progress and Settings pages | Rewrote the affected tables |
| Validator | Some Deep days exceeded 60 minutes, and some written durations did not match the minutes | Adjusted durations and the text |
| Visual review | Page scrolled after onboarding, oversized icons, Help button wrapping, the word "null" appearing in text, focus outline on headings | Fixed each in CSS and rendering |
| Functional | A duplicate evening-review box could overwrite newer text | Autosave now only writes fields that changed |
| Functional | Calendar file lines were not folded at 75 bytes, as the standard requires | UTF-8-safe line folding |
| Functional | Review insights judged today's unfinished day | Insights exclude today and need at least 3 days |
| Layout test | The 60-day calendar was wider than a 320 px screen, and long text could widen the hosting instructions and journal list. The earlier layout test missed this because it measured the wrong width on emulated phones. | Fixed the grids, wrapped long words, and rewrote the test to measure correctly and cover every page |
| Timer test | A meditation timer stopped counting while the phone screen was locked, so it ran late | Time now counts while hidden, and the screen wake lock is taken again on return |
| Visual review | The see-through header and tab bar let text show through | Made them more opaque |
| Test harness | The onboarding helper could check the page before it changed (a test bug, not an app bug) | The helper waits for onboarding to close |

## Not tested

These were **not** tested, so treat them as unverified:

- **Real devices:** no real iPhone, iPad or Android phone was used. The iPhone checks used an emulated screen size in Chromium, not Safari.
- **Safari/WebKit and Firefox:** both engines were downloaded, but neither could start. WebKit needs a newer system library (glibc 2.38; the sandbox has 2.34), Firefox needs GTK libraries, and the system is read-only.
- **Screen readers:** VoiceOver and TalkBack were not used. Only automated checks of accessible names, keyboard use and focus were run.
- **Sound:** the bell and the text-to-speech voice guide were not heard. Headless Chromium has no audio output or voices, so voice quality and timing on a phone are unknown.
- **Calendar import:** the `.ics` file was validated, but not imported into Apple Calendar or Google Calendar.
- **Printing:** PDF output was generated by Chromium only, not printed from a phone.
- **Real hosting:** GitHub Pages, Netlify and Cloudflare were not deployed to. Add to Home Screen and offline use on iOS were not tried, and Safari's seven-day storage deletion was not observed.
- **Long-term use:** 60 days of real use were not run. Tests used simulated dates and data.
- **Expert review:** no clinician or psychologist has reviewed the content.
