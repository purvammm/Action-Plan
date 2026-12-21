# The Art of Feeling Better

A research-backed, interactive field guide to shifting your mood in real situations, in one HTML file that works offline. On a hard moment it gives you one thing you can actually do, in a tap or two. On a better day it is a searchable reference: how moods drop, what helps in which circumstances, what can backfire, and how we know.

## Open it

| Where | What to do |
|---|---|
| **Computer** | Download `The-Art-of-Feeling-Better.html` and open it in Chrome, Edge, Firefox or Safari. |
| **Android phone** | Download the file, then open it from your Files or Downloads app with **Chrome** or **Firefox** (use "Open with" if a preview opens instead). |
| **iPhone or iPad** | Opening the file from the Files app usually shows a *preview*, which does not run the interactive parts. You will see a simple built-in version with the two quick actions and urgent help. For the full guide, open the file in a browser that runs scripts, or host it (see below) and open the address in Safari. |

The file makes no network requests. Its content security policy blocks them, and source links open only when you tap them. Everything works offline once the file is on your device and opened in a browser that runs JavaScript.

**Optional hosting.** Because the guide is a single file, any static host works. With GitHub Pages: repository **Settings → Pages → Deploy from a branch**, choose the `the-art-of-feeling-better` branch and the root folder. The guide then appears at `https://purvammm.github.io/Action-Plan/The-Art-of-Feeling-Better.html`. GitHub Pages serves one branch per repository, so this would replace any other guide published from it. A hosted copy is not guaranteed to work offline, and data saved there is separate from data saved in the downloaded file.

## What is inside

| Section | What it holds |
|---|---|
| **Now** | "What would feel a little better right now?", **Help me now** (a seated, silent, eyes-open step), **Give me a lift** (something enjoyable), nine one-tap feelings, *I can't name it*, *I just want something good*, *Surprise me*, more ways in (situation, body or energy cue, a feeling you want) and optional settings |
| **Explore** | Local search of feelings, situations and everyday phrases (including "left on read", "mood off", "mann nahi lag raha", "bas thak gaya"), the atlas of experiences, situations, activities with filters, close-neighbour comparisons, same-event comparisons and catch-it-early loops |
| **My Kit** | "When this happens, I can…" favourites (printable), personal delights, observations from your own feedback, appearance, and data controls |
| **Research** | "What we know": the two labels, how moods work, why no count is complete, lift versus ease, timing, which move when, how matching works, nine popular quick fixes checked, the evidence table and notes on all 45 cited sources |
| **Urgent help** | In the header of every screen: 112 for emergencies in India, Tele-MANAS (14416 or 1-800-891-4416, free, 24×7) for support, words for asking someone to stay, and a fallback for other countries. Verified on official pages on 21 December 2026 |

### Coverage (counted from the data)

- **81 experiences** in 10 families. Each shows what you might notice, a thought you might recognise, a common urge, what you may need, a first move, a different fallback, what might make it worse and a later step.
- **30 situations**, three with same-event comparisons, plus 5 catch-it-early loops and 10 close-neighbour comparisons.
- **63 activities** in 7 groups (Settle, Untangle, Restore, Enjoy, Connect, Regain agency, Be on my own side). 18 of them are enjoyable, covering pleasure now, something to look forward to and reliving a good moment.
- **17 body or energy cues**, **13 desired feelings** and 7 directions (calm down, feel some joy, find energy, feel less alone, get unstuck, speak up, just get through this).
- **45 cited sources** (36 research papers, 9 official guidance or service pages), selected from 170 screened.

These are coverage targets for this guide, not a scientific taxonomy. Synonyms and timer lengths are not counted as separate entries.

## How suggestions are chosen

Transparent rules, not a chatbot. Safety, access, time, place and your exclusions come first and are never silently overridden. Then fit to what you want, your energy, intensity, likely need and whether something can be changed. Then a small nudge for stronger evidence and your own favourites. Each suggestion comes with one sentence on why it fits, a **Try another way** button that changes the kind of action, and an optional **What changed?** (Lighter, Steadier, More energy, Same, Worse, Skip). Details: [research/METHODOLOGY.md](research/METHODOLOGY.md).

Every activity carries two separate labels: **support for the method** (consistent, promising, mixed, uncertain or official guidance) and **fit of this exact version** (directly studied, adapted from a longer practice, or a practical idea). Matching choices are labelled as practical judgement.

## Your data

- **Session-only by default.** Nothing is stored unless you turn on **My Kit → Keep my kit on this device**.
- With that on, favourites, delights, appearance and "What changed?" answers are kept in this browser's local storage. Search text is never stored, and nothing is ever sent anywhere.
- Shared devices, private browsing and opening the file from a different folder or browser all mean different or missing data. Browsers may also clear stored data on their own.
- **Clear all my data** removes everything, in this session and on the device.

## Repository layout

| Path | What it is |
|---|---|
| `The-Art-of-Feeling-Better.html` | **The guide.** One file, about 365 KB, built from `src/`. |
| `research/RESEARCH-REPORT.md` | The five research questions, findings, conflicts, gaps and the search log |
| `research/METHODOLOGY.md` | How the dataset, labels, matching, search, privacy and visual design were designed |
| `research/EVIDENCE-TABLE.md` | Evidence table by method, every activity's labels, and the quick-fix checks (generated) |
| `research/SOURCES.md` | All 45 cited sources with access level, what each supports, its limitation and where it is used (generated) |
| `research/ATLAS.md` | Every experience, situation and loop in readable form (generated) |
| `research/QA-REPORT.md` | The tests that were run, their results, and what was not tested |
| `research/notes/` | Structured notes on all 170 screened sources, by topic |
| `research/screenshots/` | Phone and desktop screenshots in light and dark themes, from the test browser |
| `src/` | Source: data in `src/data/`, app code in `src/app/`, styles and the HTML template |
| `tools/` | Build, content validator, research export, and browser, contrast and link checks |

## Rebuild and test

Requires Node.js 18 or newer. The build has no dependencies; the browser tests use Playwright with Chromium.

```sh
node tools/validate.mjs          # content audit and constraint checks over 47,880 engine runs
node tools/build.mjs             # writes The-Art-of-Feeling-Better.html
node tools/export-research.mjs   # regenerates research/SOURCES.md, EVIDENCE-TABLE.md and ATLAS.md
npm install && npx playwright install chromium
node tools/qa/browser.mjs        # 29 browser tests: widths, dark mode, keyboard, enlarged text, offline, storage, the eight walkthrough cases
node tools/qa/contrast.mjs       # colour contrast in both themes
node tools/qa/links.mjs          # checks every source link and DOI (needs internet)
```

To change content, edit `src/data/*.js`, then rebuild. Do not edit the generated HTML or the generated research files by hand.

## Important

This is an everyday self-care guide. It does not diagnose, prescribe or promise control over every feeling, and it cannot tell how you are or whether you are safe. If you might be in danger, call **112** in India, or **Tele-MANAS on 14416** (free, 24×7) to talk to someone. Outside India, call your local emergency number or find a helpline at findahelpline.com.
