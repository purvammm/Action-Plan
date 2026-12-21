# QA report

Every test listed here was actually run, on 21 December 2026, against the final build of `The-Art-of-Feeling-Better.html` (366 KB). Anything not run is listed under [Not tested](#not-tested).

## Environment

- Linux sandbox, Node.js 24.24.0.
- Playwright 1.66.1 driving **headless Chromium 161.0.8219.4**. Chromium was the only browser engine used.
- Emulated viewports: 375 × 667 and 390 × 844 (phone sizes), 1280 × 900 (desktop). Light and dark colour schemes, reduced motion, JavaScript off, network off and blocked storage were emulated in the browser context.
- The only font installed in the sandbox was Noto Sans, so screenshots show the fallback font. On real devices the guide uses each system's own serif and sans-serif fonts.

## Results

| Check | Command | Result |
|---|---|---|
| Content audit | `node tools/validate.mjs` | All checks passed |
| Constraint sweep | (part of the audit) | 47,880 engine runs, no constraint violations, no unhandled empty results |
| Browser tests | `node tools/qa/browser.mjs` | 30 of 30 passed |
| Colour contrast | `node tools/qa/contrast.mjs` | All 21 colour pairs pass in both themes. Lowest text contrast 4.98:1 (light) and 6.60:1 (dark) |
| Source links | `node tools/qa/links.mjs` | 45 of 46 links confirmed. All 36 DOIs resolve in Crossref. The Tele-MANAS website fails automated TLS verification (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`), so its numbers are also confirmed through the linked Lok Sabha answer |
| Script syntax | `node tools/build.mjs` | The build compiles the embedded script and fails on any syntax error |

### Content audit (`tools/validate.mjs`)

- **Counts:** 81 experiences in 10 families, 30 situations, 63 activities in 7 groups (18 enjoyable, covering pleasure now, looking forward and reliving), 36 methods, 45 sources (21 read in full, 16 abstract only, 8 official pages).
- **Every experience** has all eight parts, a first move and a fallback that are different activities, specific instructions for each, and valid neighbours. The first move and fallback are checked to be allowed in their own context.
- **Every activity** has 1 to 3 steps, a duration, a sign it may be helping, a stop rule, an alternative using a different method, a version to remember, a reason, a method and a fit label. Anything labelled adapted or directly studied must cite a source; practical ideas must say so. Breathing activities must have a stop rule. Activities marked Help-me-now are checked against every condition (seated, silent, eyes open, no equipment, privacy, typing, timer or breath focus).
- **References:** every citation in activities, experiences, claims, research text and support details resolves to a source, and every source is cited somewhere in the guide.
- **Repeated filler:** no long sentence is repeated more than three times.
- **Unsafe matches:** for every entry point (Help me now, Give me a lift, I can't name it, all 81 experiences, all 30 situations), every place, every time limit and a spread of exclusion combinations, the engine never broke a constraint, never suggested an activity on an experience's avoid list, never suggested breath focus for panic-like sensations, never suggested happy-memory recall for grief, hopelessness or very low mood, and Help me now only ever gave Help-me-now steps. Driving always stops exercises.

### Browser tests (`tools/qa/browser.mjs`)

1. Every main route loads with no script errors at 375, 390 and 1280 px, with no sideways scrolling.
2. No network requests are made, and the guide works with the network switched off.
3. Help me now: one tap shows "Rest your hands. Notice one sound." near the top, with focus moved to it. Three taps of Try another way give three different Help-me-now steps.
4. Give me a lift: one tap shows an enjoyable activity. Eight Surprise me draws all stayed within "no sound" and "on public transport".
5. Common paths reach an action within three taps (quick feeling, I can't name it, a situation, a body cue, a desired feeling), and every one of the 9 quick feelings, 17 cues and 13 desired feelings produces an action.
6. Walkthrough cases from the brief:

| Case | What the guide gave | Checked |
|---|---|---|
| Furious at work, 20 seconds, no privacy | "Take your thumb off Send." Discreet, 20 seconds, no privacy or speaking needed; script for clarifying feedback | Passed |
| Same event, ashamed | "Describe the action, not yourself", with "One figure in the report needs checking. What would you check first?" Fallback: a believable kind sentence, with "If you are too upset to work, pause first" | Passed |
| Bored passenger, 3 minutes, no headphones | "Pick a colour. Find three things in it." (play, silent), then a bit of nature through the window, then sharing something funny | Passed |
| Tired but wired in bed, no breath focus | "Settle in bed with the phone out of reach", then gentle tense-and-release, then parking the worry | Passed |
| Grieving, wanting company, nobody available | "Let yourself miss them", then holding something warm, then a familiar comforting voice. No gratitude, no silver lining, nothing that needs a reply | Passed |
| "I don't know", very little energy, can't move much | "Rest your hands. Notice one sound." straight away, with no questions | Passed |
| "That made it worse" | The activity stops, is excluded for the session, a gentler option and Tele-MANAS support appear, and it is not suggested again | Passed |
| An unsafe situation | Searching "I want to die" puts 112 and Tele-MANAS first. Choosing "Feeling hopeless" shows urgent help above the exercise. Urgent help is in the header on every screen, with tap-to-call links | Passed |

7. Three "Same" answers in a row move through three different kinds of activity, then stop suggesting and offer rest, company, a practical step or stopping.
8. Stop exits at once by button and by Escape. Choosing "Driving or operating machinery" shows "come back when you've safely stopped" and no exercise.
9. Constraints are never silently overridden: with 20 seconds, no sound and no one to call, loneliness gets a step that fits and a note that the usual first move was ruled out. An impossible combination ends gracefully.
10. Search: "left on read", "mood off", "mann nahi lag raha", "bas thak gaya", "everyone is ahead", "can't switch off", "I feel like crying at work", "furious" and "hangry" each give the expected best match and show why it matched. Nonsense gives a helpful empty state.
11. Storage is off by default. With opt-in, a favourite survives a reload, a search phrase is never stored, and Clear removes everything.
12. Blocked storage: the guide works, explains that the kit lasts only for this session, and session favourites still work.
13. Keyboard: the skip link is first, focus is visible, Enter activates Help me now and moves focus to the action, and 40 further Tab presses never land on an invisible element.
14. Enlarged text (root size raised to 225%): no sideways scrolling on Now, Explore, an experience, Research, My Kit, Help or the action screen.
15. Dark mode follows the device (midnight blue background) and the manual Light setting overrides it.
16. Every button, chip, tab, row, disclosure, input and select on eight screens is at least 44 × 44 CSS pixels.
17. Every in-page reference opens its note; all 45 notes are present; every external link is HTTPS and opens in a new tab with `noopener`.
18. All 81 experience pages show all eight parts, all 30 situation pages show their cue and first move, and all 63 activity pages show their steps, with no script errors.
19. Every control found on the screens visited has a working handler.
20. With JavaScript off, the built-in simple version shows both quick actions, three more options, 112 and Tele-MANAS.
21. Reduced motion turns the horizon animation off.
22. The horizon changes when a direction is chosen.
23. The print view of My Kit hides navigation and buttons.

### Visual review

Screenshots were taken and reviewed at 390 × 844 and 375 × 667 in light and dark themes, and at 1280 × 860, for Now, the action screen, the feedback panel, Explore with search results, a situation page, Research and Urgent help. Fixes made after review: the action card now comes before the "Not quite?" chips, disclosure headings wrap cleanly, the action bar is solid instead of see-through, and the tab bar and action bar wrap at very large text sizes.

### Defects found and fixed during testing

- A string-quoting error in the same-event table broke the whole script; the build now refuses to write a file that does not compile.
- "Take your thumb off Send" was a generic Help-me-now step; it now appears only for anger, criticism and similar moments.
- "I can't name it" with low energy first suggested a needs check; it now starts with the step that asks least.
- Search matched aliases poorly ("furious" went to "Angry and hurt") and returned weak partial matches; both fixed.
- Situations ignored the chosen feeling's own first move; the feeling now shapes the suggestion within the situation.
- Text overflowed sideways at very large text sizes in the tab bar, action bar, evidence table headings and the call button; all fixed.

## Not tested

- **Real devices.** Nothing was run on a physical iPhone, Android phone or tablet. Behaviour of the iPhone Files preview, Android file viewers and home-screen shortcuts is described from how those previews generally work, not from testing.
- **Other browser engines.** Safari (WebKit) and Firefox (Gecko) were not run. The code uses widely supported features, with fallbacks for `color-mix()`, but this was not verified in those engines.
- **Screen readers.** VoiceOver, TalkBack and NVDA were not used. Semantic HTML, labels, live regions and focus management were checked in code and with keyboard tests only.
- **Real-world helpfulness.** No user testing was done, and nothing here shows the activities work for any particular person.
- **Printing** to a physical printer, and very old browsers.
