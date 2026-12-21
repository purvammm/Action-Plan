# Methodology

How the guide was designed from the research. Evidence details are in [RESEARCH-REPORT.md](RESEARCH-REPORT.md) and [EVIDENCE-TABLE.md](EVIDENCE-TABLE.md).

## Design goals

1. **Ten seconds of patience.** On a bad moment the first screen offers two one-tap actions, **Help me now** and **Give me a lift**, and nine one-tap feelings. Common paths reach an action within three taps. There is no account, onboarding or compulsory rating.
2. **Depth on a better day.** Explore and Research hold the atlas, comparisons, evidence and notes, one tap away from any action.
3. **Uplift is a first-class goal.** 18 of the 63 activities are enjoyable, covering pleasure now, something to look forward to and reliving a good moment, with silent, screen-free, no-cost, low-energy and solo options.
4. **No obligation to be happy.** Readers can choose relief, steadiness, rest, a safe way to express anger, company or a lift. "Same" is treated as useful information, not failure.
5. **Honest evidence.** Two separate labels on every activity, and a note on what was studied versus what is proposed.
6. **Safety before exercises.** Urgent help is in the header on every screen, and severe or unfamiliar physical symptoms are never assumed to be anxiety.

## The dataset

One embedded dataset drives every screen, filter, recommendation, favourite, research note and count, so they cannot disagree. Source files are in `src/data/`:

| File | Contents |
|---|---|
| `10-sources.js` | 45 cited sources with type, access level, what each supports and its limitation |
| `20-methods.js` | 36 methods (the evidence table) and the label definitions |
| `30-activities.js` | 63 activities in 7 groups, each with constraints, method and fit |
| `40`–`48-experiences-*.js` | 81 experiences in 10 families |
| `50`–`52-situations-*.js` | 30 situations, including same-event variants |
| `60-loops-compare.js` | 5 catch-it-early loops, 10 close-neighbour comparisons, 9 quick-fix checks |
| `70-entry.js` | Directions, quick feelings, 17 body cues, 13 desired feelings, local search phrases and support details |
| `80-research.js` | The "What we know" text |

## The two labels

- **Support for the method:** consistent, promising, mixed, uncertain, or official guidance. Assigned per method from the strongest relevant source, counting controlled comparisons, replication and bias correction.
- **Fit of this exact version:** directly studied, adapted from a longer practice, or a practical idea. Of the 63 activities, 1 is directly studied, 36 are adapted from longer practices and 26 are practical ideas, because almost nothing has been tested at seconds-long scale.
- **Practical judgement:** which activity is suggested for which feeling, and in what order, is our own matching choice unless a study compared them directly. The guide says so on every card.

## Experiences and situations

Each experience has: what you might notice, a thought you might recognise, a common urge, what you may need, a first move, a different fallback, what might make it worse, and a later step if the trigger remains. Each first move and fallback names a shared activity plus an instruction specific to that experience. The validator requires the fallback to be a different activity, and warns when it uses the same method.

Situations add an early cue, an optional enjoyable step, words to start a conversation, and in three cases a comparison of how different feelings about the same event change the first move (for example, criticised before a meeting: furious, ashamed, anxious or stung by the tone).

## Matching rules

Implemented in `src/app/10-engine.js`. The rules are transparent and testable in Node without a browser.

1. **Hard constraints first.** Help-me-now conditions (seated, silent, eyes open, no equipment, privacy, typing, timer or breath focus), time, place, who is around, and exclusions (can't move much, no sound, no writing, no breath focus, no one to call, too tired to think). Activities a reader marked "worse" are excluded for the session. Activities on an experience's avoid list (for example happy-memory recall for grief or very low mood, humour for humiliation, breath focus for panic-like sensations) are never suggested automatically. Some activities only fit particular moments (for example "Take your thumb off Send" for anger or criticism). Driving or operating machinery stops all exercises.
2. **Never silently override.** If the usual first move is ruled out, the card says which setting ruled it out. If nothing fits, the reader sees the smallest safe step and the settings they could relax.
3. **Fit.** Points for the experience's own first move and fallback, the desired direction, energy (drained favours low-effort steps), intensity (high favours settling and penalises heavy thinking), matching needs, solvable problems, and the time available. "Start simple" applies when intensity is high, the reader is too tired to think, or energy is drained and movement is limited.
4. **Evidence and preference.** Small nudges for stronger method support, favourites, and the reader's own feedback if they chose to keep it. No scores or percentages are shown.
5. **Try another way** prefers a different kind of activity (a different group, or for lifts a different method), while keeping the experience's planned fallback available.
6. **After an attempt.** The optional "What changed?" offers Lighter, Steadier, More energy, Same, Worse or Skip. Helped: enjoy it, go back to the day, or take the later step. Same: switch kind. Worse: stop, exclude it, offer something gentler and support. After three tries the guide stops suggesting and offers rest, company, a practical step or stopping.

Device time is used only to offer late-night, low-light suggestions, which the reader accepts or dismisses.

## Search

Local only, never stored. Each entry has its name, everyday synonyms (including Hinglish phrases such as "mann nahi lag raha", "bas thak gaya" and "mood off") and descriptive text. A curated phrase list maps common expressions ("left on read", "everyone is ahead", "can't switch off") to the closest entries. Results show the best match, why it matched, and alternatives. Phrases that suggest danger bring support options to the top, but help never depends on keyword detection: it is always one tap away.

## Privacy

Session-only by default. With opt-in, favourites, delights, appearance and feedback answers are stored in the browser's local storage. Search text is never stored. A content security policy blocks all network requests; source links open only when tapped. A single control clears everything.

## Visual design

Warm ivory paper, deep ink, muted teal and apricot, with a hand-drawn sun over a curved horizon in inline SVG. The sun sits lower for calm, rises with rays for joy and energy, gains a halo for connection, a path for getting unstuck, and only just shows for "just get through this". The dark theme uses midnight blue and warm sand. System serif for titles, system sans-serif for text at 18 px, touch targets of at least 44 px, visible focus, reduced-motion support and safe-area spacing.
