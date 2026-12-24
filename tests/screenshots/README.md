# Screenshots for visual review

The 20 PNG files here are the review screenshots that brief B9 asks for: Today, the lesson
m05-l4, a quiz (the M5 quiz after checking), Progress and Settings, each on desktop (1440×900)
and phone (390×844), in the light and dark themes. Files are named `<screen>-<device>-<theme>.png`,
for example `today-desktop-light.png`. `take.mjs` takes them and `seed.mjs` builds the saved
progress they show.

## Regenerate them

```sh
node tools/build.mjs --dev --out .work/visual/course.html   # or use the root file: --html dsa-mastery-java-course.html
node tests/screenshots/take.mjs                              # the 20 PNGs, about 25 s
node tests/screenshots/take.mjs --audit --audit-shots        # also the responsive audit, about 4 min
```

Options: `--html <file>` (default: `$COURSE_HTML`, else `.work/visual/course.html`, else the root
file), `--out <dir>`, `--only today,quiz`, `--viewport` (first screen only instead of the full page),
`--audit-only`, `--audit-full` (full-page PNG of every audit page), `--fetch-fonts`. The script
exits with 1 if a shot or an audit page scrolls sideways, or the page logs an error or makes a
network request. Scratch files (the audit report, its PNGs, the saved state) go to `.work/visual/`.

Note: `tools/build.mjs --out …` still rewrites `generated/build-info.json`. After a build into
`.work/`, bring that file back in line with the root build (or rebuild the root file).

## Fonts

The sandbox's only font, Noto Sans, has no ≤ ≥ → ← √ ⌊ ⌋ ∞ and no monospaced face, so code fell
back to a proportional font. The screenshots use:

- **DejaVu Sans and DejaVu Sans Mono 2.37** (free licence, github.com/dejavu-fonts): the maths and
  arrow glyphs, and all code, terminal and editor text;
- **Noto Sans** (installed): body text, as `system-ui` resolves to it on this Linux machine;
- **Noto Sans Devanagari** and **Noto Emoji** (SIL OFL, github.com/google/fonts): the few
  Devanagari words and the 🚆 in M9, M16 and P0008, so no glyph of the content is missing.

A scan of the built data and app found 121 distinct non-ASCII characters; with these fonts
fontconfig covers all of them. Each run logs the fonts Chromium actually used for the test glyphs
(`DejaVu Sans` for text, `DejaVu Sans Mono` for code).

On a normal machine install the TTF files into `~/.local/share/fonts` and run `fc-cache -f`.
Here `~/.local` is read-only, so the fonts sit in `.work/visual/fonts/ttf/` (not committed) and
`take.mjs` writes `.work/visual/fontconfig/fonts.conf` (the system configuration plus that folder)
and starts Chromium with `FONTCONFIG_FILE` pointing at it. It looks in `$SCREENSHOT_FONT_DIR`,
`~/.local/share/fonts` and `.work/visual/fonts/ttf`; `--fetch-fonts` downloads the four fonts.

## How they are taken

- Chromium (Playwright's headless shell), device scale 1, `timezoneId: Asia/Kolkata`, locale
  en-GB (and `LANG=en_GB.UTF-8`, so date and time inputs read 04/01/2027 and 19:30), reduced
  motion, the clock fixed at **Thursday 4 February 2027, 19:30**. Phones are emulated with touch.
- Full-page captures are taken as a "tall window": the viewport grows to the page height, so the
  sticky sidebar and "On this page" list run the whole length. While capturing, `main`'s
  `min-height: 100vh` and the reserved scrollbar gutter are switched off (both are artefacts of the
  tall window). One artefact remains: in a tall window "On this page" marks a middle section.
- The quiz is answered through the page (option inputs, the app's own Up buttons for ordering
  questions, typed short answers, match selects) with questions 4 and 10 wrong on purpose, the
  clock is moved on 11 min 24 s, then **Check my answers**: 13 of 15, with every explanation open.
- The screenshots come from a `--dev` build, so the footer shows "Development build".
- Sizes: 18 MB in all; the lesson pages are 19,100 px (desktop) and 24,600 px (phone) tall and
  1.9–2.5 MB each. `--viewport` gives first-screen files of about 60–140 KB instead.

## The seeded progress

`seed.mjs` builds the state inside the page, day by day, with the app's own functions
(`DSA.sched.pure.recordAttempt`, `complete`, `addCards`, `rate`, `makeCard`;
`DSA.plan.pure.chooseMixed`, `chooseMock`, `chooseOA`; `DSA.quiz.cardFor`), so card boxes, retry
schedules, statuses and problem choices follow the real rules. Purvam started on Monday
4 January 2027 at the Standard pace; today is day 32 (week 5) and the next session is Lesson 5.4.

- 33 sessions done: 25 module sessions (M1–M4, then Lessons 5.1–5.3 and Practice: hashing), four
  weekly mixed sets and four retry-and-repair sessions; two single missed weekdays (13 and
  27 January), so the streak (29 days) shows "never miss twice".
- 41 attempts (27 clean, 8 hinted, 3 read, 3 failed; guided first problems, practice, the M1
  diagnostic and the Phase 0 checkpoint, weekly sets, a mock and an OA), 19 with a defect
  category; 61 retries (37 passed, 4 failed, 20 pending): 18 problems mastered, 13 solved.
- 99 flashcards across all five Leitner boxes, 6 of them made from wrong quiz answers or a bug;
  due today: 9 cards, 2 idea retries and 1 code retry.
- Module quizzes M1–M4 (14/15, 11/15, 14/15, 12/14, plus one Retry incorrect round), the quick
  questions of every lesson done, four weekly quizzes and drills: 33 quiz records.
- An ad-hoc mock (Indian product-company DSA round, 24 January: rubric 3, 2, 3, 2, 3, working at
  34 minutes, a repair action), a CodeSignal-style OA simulation (31 January: 9/9, 16/16, 13/16,
  5/15) and a LeetCode contest.
- Two insight cards, a lesson from his own bug, five notes (four on lessons and the checkpoint,
  one on a problem), three end-of-day notes, two project milestones; 35 h 20 min logged; readiness 35%. The saved state is 56 KB.

## What was checked

- **Every screenshot**, looked at in full (tall pages in tiles), both themes.
- **The audit** (`--audit`): 27 screens (Today, Session, Plan, Learn, a module, the lesson, a quiz,
  Practice, Review, the problem bank, a problem page, the attempt log, the atlas, Interview, Mocks,
  a mock, OA simulations, an OA, Companies, Projects, a project, Reference, a cheat sheet, the
  glossary, Progress, Notes, Settings) at 320, 375, 390, 768, 1024, 1280 and 1920 px in both
  themes, plus 320 px with the Large text size: 405 pages. For each: page-level horizontal
  scrolling; elements past the viewport; clipped text; text or controls sticking out of their
  card or squeezed into a sliver; the phone tab bar covering the end of the page; axe-core
  `color-contrast` and `link-in-text-block` at 1280 and 390 px (108 scans); a Tab walk of up to
  70 stops per screen at 1280 px checking that each focused element has a visible ring. I also
  looked at contact sheets of every page at 320, 768, 1024, 1280 and 1920 px, close-ups of the
  focus rings, the More sheet, the drawer, the search dialog, and the print rendering of the
  lesson, a cheat sheet, the plan and the companies page from both themes.
- **Final result:** 0 findings on all 405 pages, no console errors and no network requests.

## What was fixed

| Problem | Where | Fix |
|---|---|---|
| Session bar at 641–1023 px and 1024 px: "Not started yet." squeezed into a zero-width column, one letter per line | `src/styles/screens/session.css` | the bar is a wrapping flex row: clock and status, then the buttons |
| Companies table at 1280 px and up (the reported Sources column at 1440): the 9rem minimum per column made the table 1,069 px in a 960 px column, so Sources was cut off behind a sideways scroll whose scrollbar sat at the bottom of a 3,600 px table | `src/styles/screens/interview.css` | from 1280 px and in print, a fixed layout with column widths; headers may wrap |
| Companies: every source repeated the table's own check date, in ISO form | `src/app/screens/companies.js` | a source's date shows only when it differs, formatted like the rest (`24 Dec 2026`) |
| Companies at 320 px: the nowrap "Reported by candidates, checked on…" badge made the page scroll sideways by 31 px | `interview.css` | that badge wraps |
| Problem bank at 768–1440 px: rows with a retry badge squeezed the title ("Revers / e Intege / r") | `src/styles/screens/problems.css` | the title column keeps at least 16rem; the badges wrap |
| Module page at 320 px: a problem's badges stuck out of the practice card | `src/styles/screens/lesson.css` | the badge group may shrink, so its badges wrap |
| Tables inside cards and prose on phones split words ("retrie s", "patte rns") because cards pass down `overflow-wrap: anywhere` | `src/styles/components.css` | table cells use `break-word`: a narrow table scrolls in its container instead |
| Lesson diagrams on phones: drawn 560–640 units wide and shrunk to 6–8 px labels | `lesson.css` | up to 640 px they keep 460 px (about 11 px labels) and scroll sideways in their card; print unchanged |
| Progress: the readiness formula's longest line was cut off at 1440 px | `src/app/screens/progress.js` | the line is split in two and the block wraps on phones |
| Rows of three stat tiles (Today, Progress, Practice, Review, Plan, mock and OA results) left an empty fourth column on desktop | `components.css` | `.stats` uses `auto-fit`, so the tiles fill the row |
| Large text at 320 px: five long button labels pushed four pages sideways by 3–16 px | `components.css` | up to 640 px a button's label may wrap inside it |
| A key name in a squeezed button split ("Spac" / "e") | `src/styles/base.css` | `kbd` never wraps |
| Printing from the dark theme: callouts, badges, the try-it reveal and calendar days kept their dark fills under black text | `src/styles/print.css` | print resets the status, focus, heat and shading colours to their light values too |
| Companies page in print: the table was wider than the page | `interview.css` | the fixed layout above, at 8.5 pt |

The screenshot driver itself was also corrected while reviewing: the order question first showed
stale position numbers (the DOM was reordered directly), and the quiz claimed "Time taken: 1 s".

## Left for the lead

- **Charts at 320 px:** chart labels on Progress are about 8 px (the SVGs use a 360-unit narrow
  layout scaled to 254 px). Each chart has a data table; I left them.
- **Wide screens:** at 1920 px the content column stays next to the sidebar with about 580 px free
  on the right (360 px with "On this page"). This is deliberate in `layout.css` (no layout shift
  when "On this page" appears). I tried centring content and the list together and it read worse
  on Today, so I left it.
- **Sideways-scrolling tables below 1280 px:** the companies table (and other wide tables on
  phones) scroll inside their own container, as designed; on a desktop at 1024–1279 px the
  companies table's scrollbar is at the bottom of a tall table.
- **Mock summary:** the "Format" tile puts a long name ("Indian product-company DSA round") in the
  large number font, over three lines.
- **Browsers:** Chromium only; WebKit and Firefox visuals were not checked. Date-input formats
  follow the browser's language.
