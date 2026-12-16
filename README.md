# The Art of Becoming: a 60-day practice

A private, offline, research-informed manifestation and self-development programme in a single HTML file. It was written for Purvam and works for anyone who changes the name in Settings.

The programme uses one daily method, **Arrive · Assume · Act · Release**:

- **Arrive:** notice how you are, without judging it.
- **Assume:** rehearse the identity and the fulfilled ending, briefly and believably.
- **Act:** take one small, specific step and plan for the likely obstacle.
- **Release:** review the day, let go, and protect your sleep.

The method combines Neville Goddard's core practices with mindfulness, mental contrasting and if-then planning (WOOP), and acceptance-based emotion skills. Spiritual teachings are labelled as teachings and kept apart from what research supports. The app never promises outcomes, and it tracks practice and real-world results separately.

## What is in this repository

| Path | What it is |
|---|---|
| `The-Art-of-Becoming-60-Day-Journey.html` | **The app.** One file (about 810 KB) with no external requests. Open it in a browser. |
| `docs/` | The same app prepared for free hosting, with an offline service worker, a web manifest and home-screen icons. |
| `research/RESEARCH-REPORT.md` | What was researched, what the evidence says, and what was selected, adapted or excluded. |
| `research/METHODOLOGY.md` | How the 60-day programme, the three modes and the classifications were designed. |
| `research/QA-REPORT.md` | Every test that was run, the bugs it found, and what was **not** tested. |
| `research/SOURCES.md` | All 126 sources, with how each one was consulted (generated from the app's data). |
| `research/TECHNIQUES.md` | The 58 technique profiles and the comparison matrix (generated from the app's data). |
| `src/` | Source: content in `src/data/`, app code in `src/app/`, `styles.css` and the HTML template. |
| `tools/` | Build, content validator, research export, icon generator and browser tests. |

## Start Day 1

1. Open `The-Art-of-Becoming-60-Day-Journey.html` in Chrome, Edge, Firefox or Safari on a computer, or open the hosted copy on your phone (see [iPhone](#iphone-and-ipad)).
2. Enter your name and a start date (today by default), then tap **Begin my journey**.
3. On **Today**, choose a mode: **Minimum** (5–10 min), **Standard** (25–35 min) or **Deep** (45–60 min). A Minimum day counts as a full day.
4. Read **Today's lesson**, then work through the routine. Each practice has "How to do it" with steps, a worked example and what to do if you struggle. Tick it when done.
5. Day 1's featured exercise is the **Baseline snapshot**: rate your life areas and take the "Why am I struggling?" self-assessment.
6. During week 1, describe your goals in **My Desires**: one primary desire and at most two secondary ones. Until you do, the daily text uses neutral wording instead of your own identity line and scene.
7. Optional: **Settings → Calendar reminders → Download reminders (.ics)** adds practice reminders to your phone's calendar.
8. Export a backup once a week: **Settings → Backup and restore → Export all data (.json)**.

## Every day

- **Today** shows the date, day number, phase, objective, lesson and the routine for your mode, split into: after waking, morning, during the day, evening and before sleep. Times come from **Settings → Profile and programme** and can be changed, as can each practice's duration (**Settings → Practice durations**).
- The **morning check-in** records mood, energy and a word or two for how you feel. The **End-of-day review** asks for three short lines and an evening mood and energy rating. The Progress page and the reviews are built from these entries.
- **One meaningful action** is tracked separately from the inner practices, because practice is not proof and action is what changes circumstances.
- **Help now** (top right on every page) covers 17 difficult moments, such as "I feel like nothing is working" or "I keep checking for signs". Each has a 60-second grounding timer, a short exercise and one next action. It also lists Indian crisis lines.
- **Reviews** fall on days 7, 14, 21, 28, 30, 35, 42, 49, 56 and 60. They summarise your own data and give rule-based suggestions. There is no AI model in the file.
- The other sections are **My Journey** (the 60-day calendar), **Daily Practices**, **Self-Concept**, **Meditation**, **Journal**, **Progress**, **Knowledge Library** and **Research & Sources**. On a phone they are under **More**.

## If you miss days

Missing days is expected. When you come back, a **Welcome back** card offers four choices:

- **Continue on schedule:** today's programme day stays the same, and the missed days stay marked as missed.
- **Resume from Day N (shift dates):** the first missed day moves to today and the remaining dates shift. **My Journey → Undo last shift** reverses it.
- **Mark them as rest days:** rest days are neutral and do not break the "never miss twice" chain.
- **Use Minimum today:** a short day to restart.

Each day has one of these statuses: Upcoming, In progress, Completed, Minimum routine completed, Partially completed, Missed or Intentional rest day. Past days stay open for editing.

## Your data

- **Everything stays on your device.** Data is saved in this browser's local storage. There is no account, server or analytics, and the page's content security policy blocks network requests. The only network activity is when you tap an external source link.
- **Back up regularly.** Clearing browsing data, private browsing, uninstalling the browser, or opening the file in a different browser or from a different folder all mean different or lost data. **Export all data (.json)** saves everything, and **Import a backup** restores it after showing a summary. A safety copy allows one undo.
- **Other exports:** **Export journal (.md)** gives a readable journal, and **Print journal** or **Print the 60-day programme** can be saved as PDF.
- **Reset** requires typing `RESET`, offers a backup first, and can be undone once.

## iPhone and iPad

- Opening the HTML file from the Files app usually shows a preview that does not run the app or save data reliably.
- The reliable route is to host the `docs/` folder (below), open the address in Safari, then **Share → Add to Home Screen**. The Home Screen app keeps its own storage and is set up to work offline after the first visit.
- Safari can delete a website's stored data after about seven days of using Safari without visiting that site. Daily use resets that clock, and Home Screen apps are treated separately. Backups protect you either way.
- Data in the hosted copy is separate from data in the local file. Move it with Export and Import.

## Hosting (free, optional)

Hosting publishes the app, not your data. Your entries stay on your device.

- **GitHub Pages:** this project is on the `the-art-of-becoming` branch of the `Action-Plan` repository. Open the repository's **Settings → Pages**, choose **Deploy from a branch**, select `the-art-of-becoming` and the `/docs` folder, and save. The app then appears at `https://purvammm.github.io/Action-Plan/`. Pages serves one branch per repository, so this would be the only guide published from it.
- **Netlify Drop or Cloudflare Pages:** drag the `docs` folder onto the deploy page. Both work with a free account.

## Rebuild and test

The app is built from `src/` with Node.js 18 or newer and no dependencies:

```sh
node tools/build.mjs              # writes the single HTML file and docs/
node tools/validate-content.mjs   # checks all 60 days, references and mode timings
node tools/export-research.mjs    # regenerates research/SOURCES.md and research/TECHNIQUES.md
```

To change content, edit `src/data/*.js`, then rebuild. Do not edit the generated HTML files.

The browser tests use Playwright with Chromium:

```sh
npm install
npx playwright install chromium
npm test                  # content validator + smoke + functional + hosted-copy tests
npm run test:links        # checks every source link and DOI (needs internet)
npm run screens           # screenshots for visual review, saved to qa-output/
```

## Important

This is a self-development and reflection tool. It is not therapy, medical advice or financial advice, and it cannot guarantee any outcome. If you might be in danger, call **Tele-MANAS on 14416** (free, 24×7, Government of India) or emergency services on **112**.
