# Visualisers (`DSA.widgets`)

This is the guide for everyone who builds a visualiser: the framework, the step format, renderers, the Java mirror of every engine and the check that proves the two agree. The contract behind it is `docs/ARCHITECTURE.md` §8; the catalogue of widgets, engines and input formats is `src/content/widgets.js` (do not edit it; report format problems to the lead). The array and binary-search families are complete and are the reference examples.

Contents: 1 what a visualiser does · 2 files · 3 mounting a visualiser · 4 the step format · 5 writing an engine · 6 writing a renderer · 7 input formats and the editor · 8 the Java mirror · 9 verification · 10 testing in the browser · 11 checklists · 12 notes for the other families.

## 1. What a visualiser does

Animations teach only when the learner acts (Hundhausen, Douglas & Stasko 2002; Naps et al. 2002), so every visualiser works the same way, and the framework enforces it:

- **Predict, then see.** Before each step after the first, the learner answers a question about it (which pointer moves, what `mid` is, how much water a bar holds). They commit with **Check**, see *Right* or *Not quite* with the right answer and an explanation, and the step is revealed at the same moment. **Next question** then shows the next prompt. Nothing moves on its own.
- **Two modes.** *Predict* (the default) asks before every step. *Explore* reveals steps freely and is the only mode with **Play**, **Pause** and a speed choice. The end of a pass offers Explore; the learner can switch at any time.
- **Subgoals.** Every step belongs to a subgoal ("Set up the bounds", "Pick the middle", "Halve the interval"); the stepper lists them and marks the current one.
- **The state in words and code.** Each step shows the invariant in words, the Java line that produced it (highlighted in the real method) and the variables, with the changed ones marked.
- **Editable input**, validated against the catalogue format with friendly errors and size limits.
- **Keyboard**: ← and → step, Enter checks an answer, focus moves to the next control, and every step is announced in a polite live region.
- **Reduced motion** and a **print snapshot** (every step as a table).
- **Logged predictions.** Every committed prediction reaches the host through `onEvent`; misses feed the learner's retry queue.
- **Mirrored Java.** Every engine records the steps of a real Java 21 method in `practice/widgets/`, and `tools/verify-widgets.mjs` runs both and fails unless they match.

## 2. Files

| File | Owns |
|---|---|
| `src/app/widgets/_framework.js` | `DSA.widgets`: `mount`, the registries, the step builder, the format parser and validation, the drawing parts, the stepper UI. Sorts first, so family files can use it. |
| `src/app/widgets/<family>.js` | One file per catalogue widget id (`array.js`, `binary-search.js`): its renderer and its engines. |
| `src/styles/widgets/_framework.css` | The stepper and the shared parts. `src/styles/widgets/<family>.css` for family extras. All selectors start with `.wg` (or your family's prefix). |
| `practice/widgets/Steps.java` | The recorder every mirror uses (public class; see §8). |
| `practice/widgets/<widget>/<engine>.java` | One Java mirror per engine, file name = engine id. |
| `practice/widgets/samples.json` | 2–4 sample inputs per engine, edge cases included. |
| `tools/verify-widgets.mjs` | The check (§9). It discovers everything from the files above; you never edit it to add an engine. |
| `src/app/screens/devwidgets.js` | `#/dev/widgets`, the gallery for testing and screenshots (§10). |

Load order (`src/app/manifest.json`): screens, then `widgets/*.js` in sorted order (`_framework.js` first), then `boot.js`. At load time a family file only registers things; it must not touch the DOM or read `DSA.C`. The framework works without the app core: it uses `DSA.ui.icon`, `DSA.ui.highlightLines` and `DSA.util.normAnswer` when they exist and falls back to its own helpers in `DSA.widgets._h`. Node loads the same files with a stub `window` (the verifier does), so keep top-level code free of `document`.

## 3. Mounting a visualiser (hosts: lessons, problem pages, bug lessons)

```js
const handle = DSA.widgets.mount(container, {
  widget: "array", engine: "prefix-count",        // a catalogue key
  input: { nums: [1, -1, 2, 1, -2], k: 1 },       // optional: the engine's example is used without it
  mode: "predict",                                // or "explore"
  onEvent: e => { … },                            // see below
  headingLevel: 3,                                // the widget title's heading level (2–6)
  title: null,                                    // optional title override
  editable: true                                  // false hides "Edit input"
});
// later, in your cleanup:
handle.destroy();
```

`mount` empties the container and destroys a widget already mounted there. The handle also has `el` (the `<section class="wg">`), `state()` → `{ key, index, total, phase, mode, pass, answers: [{ step, correct, given }], input }`, `steps` (the trace), `go(i)`, `setMode(m)`, `setInput(v)` and `snapshot()` (builds the print table and returns its element). An unknown engine or an invalid input shows a clear message inside the widget instead of throwing; an invalid input also opens the editor and offers the example input.

**Events.** Every event has `{ type, key: "array/prefix-count", widget, engine, at: Date.now() }` plus:

| type | extra fields | when |
|---|---|---|
| `prediction` | `step` (0-based index of the revealed step), `subgoal`, `line`, `kind`, `prompt`, `answer`, `given`, `correct`, `mode`, `pass` | every committed prediction |
| `complete` | `right`, `wrong`, `total`, `pass` | the last step is revealed in Predict mode (once per pass) |
| `input` | `input` | the learner ran a new input |
| `mode` | `mode` | the learner switched mode |
| `print` | | Print snapshot was pressed |

`pass` counts runs through the trace: Reset, "Try the predictions again" and a new input start a new pass. A lesson typically adds `correct` to `widgetLog[key].right` or `.wrong` (ARCHITECTURE §4), updates `lessons[lid].trace` on `complete`, and queues a retry when `wrong > 0`. The framework itself never writes to the store.

**Printing.** "Print snapshot" prints only that widget (a `:has()` rule hides the rest of the page). Printing the page normally prints every widget as its snapshot: each mounted widget fills its table on `beforeprint`.

## 4. The step format

An engine turns an input into `{ code, steps }`. `code` is the Java method exactly as the learner sees it (§8). Each step:

```js
{
  index: 4,                          // set by the builder
  subgoal: "Count subarrays ending at i",
  line: 7,                           // 1-based line of code: the line that produced this state
  vars: { i: 0, sum: 1, "sum - k": 0, count: 1, seen: { $map: [[0, 1]] } },
  invariant: "Before index i is added, seen counts …",   // in words, `code spans` allowed
  note: "sum − k = 1 − 1 = 0, and seen holds 0 once …",  // what happened and why, in words
  ask: { kind: "number", prompt: "… By how much does `count` grow?", answer: 1, why: "", tolerance: 0 },
  view: { strips: [ … ], table: { … }, facts: [ … ] },   // what the renderer draws (§6)
  mark: { tone: "bad", label: "First wrong state", text: "…" }   // optional
}
```

- **`vars`** are the Java variables after the line ran, as the mirror records them. Names may be expressions (`"nums[mid]"`, `"sum - k"`) when the value helps a prediction; the mirror must record the same expression. Values: finite numbers, booleans, strings (a `char` is a one-letter string), `null`, arrays, and the encoded collections `{ $map: [[key, value], …] }` and `{ $set: [ … ] }`, both sorted by key (§5). Variables out of scope are left out (after a loop, `i` is gone).
- **`ask`** belongs to the step it reveals: it is shown while the *previous* step is on screen. The first step is shown at once and must not ask; every later step must ask (the verifier enforces both). Kinds: `choice` (`options`, `answer` is one of them), `number` (`answer`, optional `tolerance` for doubles), `text` (`answer`, optional `accept` list, `exact` for single characters). `why` is shown after Check, before `note`.
- **`mark`** flags a special state: `{ tone: "bad" | "warn" | "info", label, text }`. It appears in the panel, in the print table and (after the learner reaches it) as a ring in the step dots. The midpoint-bug replay marks "First wrong state" and "The loop repeats a state".
- **Prompt and note text** is plain text with `` `code` `` spans. Write British English in the plain style of `docs/AUTHORING.md` §1. A prompt must not give away its answer: state the facts the learner needs ("`nums[mid]` = 7 and target = 5") and ask for the decision ("Which bound changes?"). Notes may use the Unicode minus (−) in numbers; write comparisons as Java operators (`>=`, `<=`), since some fonts lack ≤ and ≥ and the learner reads the operators in the code anyway.

## 5. Writing an engine

```js
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                  // the framework did not load
  const { ask, enc, idiv } = W;
  const { num } = W._h;

  W.engine("binary-search", "lower-bound", {
    title: "Lower bound: the first index with nums[i] >= target",
    code: `static int lowerBound(int[] nums, int target) {
    int lo = 0, hi = nums.length;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        …
}`,
    example: { nums: [2, 4, 4, 7, 9, 11, 13], target: 8 },   // used when the host gives no input; verified too
    limits: { len: 16, abs: 999 },                            // overrides W.LIMITS (§7)
    validate: input => null,                                  // extra checks: a message, { field, message } or null
    chars: [],                                                // variables shown as chars ('a' rather than "a")
    run(input, S) {
      const nums = input.nums, t = input.target;
      S.set({ invariant: "nums[i] < target for every i < lo, and …" });     // sticky default
      let lo = 0, hi = nums.length;
      S.step("Set up the bounds", "int lo = 0, hi = nums.length;", { lo, hi }, { note: "…", view: view(lo, hi) });
      while (lo < hi) {
        const mid = lo + idiv(hi - lo, 2);
        S.step("Pick the middle", "int mid = lo + (hi - lo) / 2;", { lo, hi, mid, "nums[mid]": nums[mid] }, {
          ask: ask.number(`lo = ${lo} and hi = ${hi}. Which index is \`mid\`?`, mid),
          note: `mid = ${lo} + ${hi - lo} / 2 = ${mid}.`,
          view: view(lo, hi, mid)
        });
        …
```

**`S.step(subgoal, where, vars, options)`** records one step. `where` names the code line by a snippet: an exact match of the trimmed line wins, otherwise a unique substring; for a line that occurs more than once pass `[snippet, occurrence]` (`["right = mid - 1;", 2]`), or a line number. A snippet that matches nothing or several lines throws, so a changed method fails loudly. `options`: `ask`, `note`, `invariant` (overrides the sticky one), `view`, `mark`. `S.set({ invariant })` sets the default invariant, `S.count` is the number of steps so far, `S.last()` the last step, `S.line(snippet, nth)` the number of a line.

**Mirror the Java exactly.** The engine is a line-by-line transcription of the mirror's method, recording a step wherever the mirror has a `// @step` line, with the same subgoal and the same variables:

- integer division `a / b` → `idiv(a, b)`; `Math.floorMod` → `W.floorMod`; `%` is the same in both languages for ints;
- keep inputs small enough that no `int` overflows (the limits do this), or the two will differ;
- post-increments inside calls keep Java's left-to-right order: `swap(nums, low++, mid++)` is `const a = low++, b = mid++; swap(nums, a, b);`;
- a `Map` or `Set` is recorded with `enc.map(m)` or `enc.set(s)`; a count array indexed by character with `enc.nonZero(counts)` (Java: `Steps.nonZero(count)`). The builder refuses raw `Map` and `Set` values and `undefined`;
- the builder copies `vars` when the step is recorded, so later changes to arrays do not leak backwards. Build each `view` from copies too (`values.slice()`; the `strip` helpers in the family files do this).

**Granularity.** One step per state the learner should predict, usually one or two per loop iteration: compute something (ask a number), then decide (ask a choice). Aim for 6–25 steps on the example input. Give every step a `note` that says what happened and why in one or two sentences. Steps are limited to 600 (`limits.steps`); longer traces stop with a friendly message.

**Answer kinds.** Prefer `number` for computed values (indices, sums, counts) and `choice` for decisions; use code as the option text (`` "`hi = mid`" ``, `` "`lo = mid + 1`" ``) or short plain words. Keep the options of one question type identical across steps, so the learner chooses on meaning, not on wording. `text` suits single characters (`ask.text(prompt, "a", why, { exact: true })`).

## 6. Writing a renderer

One renderer per family:

```js
W.renderer("binary-search", {
  render: (step, ctx) => `<div class="wg-bs">${W.parts.view(step.view, ctx)}</div>`,   // markup (a string)
  describe: step => W.parts.describe(step.view)                                         // plain text for screen readers
});
```

`render(step, ctx)` is a pure function from a step to markup; the framework replaces the stage with it on every step. `ctx` has `prev` (the previous step of the trace, for "what changed"), `from` (the step shown before this one, for animation; `null` after a reset), `index`, `total`, `input`, `steps`, `reduced` (reduced motion), `h` (the `_h` helpers) and `parts`. Escape every value you put in markup (`ctx.h.esc`). The stage markup is `aria-hidden`; `describe(step, ctx)` gives screen readers a sentence instead (default: `parts.describe(step.view)`). A family without its own renderer gets `parts.view`.

**Shared parts** (`DSA.widgets.parts`), all returning markup:

| Part | Spec |
|---|---|
| `strip(spec, ctx)` | A row of cells with index labels: `{ name, caption, values, base (label of index 0), extra (phantom cells after the end, for hi = n), pointers: [{ name, at, kind: "a" \| "b" \| "c" \| "d" \| "x" }], regions: [{ from, to, label, shade: "hatch" \| "dots" \| "cross" \| "solid" \| "plain" }], marks: [{ at, text, tone }], below: [{ at, text, tone }], belowLabel, bars, max, water, overlay: { from, to, level, label }, emptyText }`. Pointers outside the cells get dashed phantom cells. Tags of nearby pointers go to separate rows. Cells whose value changed since `ctx.prev` are outlined; pointers that moved since `ctx.from` slide (off under reduced motion). `bars: true` draws values as bar heights, with `water` stacked on top and `overlay` as a dashed rectangle (container area). |
| `numberLine(spec, ctx)` | A scaled range when cells would be too many: `{ name, caption, min, max, pointers, regions }`. |
| `meter(spec)` | `{ label, value, max, text }`: how much of the search space is left. |
| `facts(list)` | `[[label, value, tone?], …]` as small labelled values. |
| `table(spec)` | `{ caption, head, rows, marks: { rowIndex: { text, tone } }, emptyText }` (maps, counts). |
| `list(spec)` | `{ caption, items: [{ text, mark, tone }] }` (loop states, updates). |
| `callout(spec)` | `{ tone, title, text }`. |
| `view(view, ctx)` | Draws `view.strips`, `view.line`, `view.meter`, `view.facts`, `view.table`, `view.list` and `view.callout`, in that order. |
| `describe(view)` | The screen-reader summary of the same view (or `view.caption` when given). |

Tones: `ok`, `bad`, `warn`, `accent`, `muted`, `info`. Pointer kinds: `a` accent (left, lo, read, i), `b` info (right, hi, write), `c` warn (mid), `d` ok, `x` bad.

**Look and feel.** Use only the tokens of `src/styles/tokens.css` (APP-API §11), so both themes, print and the contrast checks work. Region shading always carries a label and a pattern (`shade-*`), never colour alone; right and wrong carry icons and words; the current line has a drawn marker as well as a background. Keep cells at least 2.5rem wide and controls at least 44 px tall on phones. Nothing may force page-level horizontal scrolling at 320 px: wide strips scroll inside `.wg-scroll` (which gets a tab stop and a label when it overflows). Motion lasts `--dur` to `--dur-slow` and must be switched off under `.wg-reduced` (add your own animations to the rule at the end of `_framework.css`). The framework sets `.wg-reduced` from `body.reduce-motion` (the app's setting, which already includes the system preference) or, without the app shell, from `prefers-reduced-motion`.

New drawing parts that more than one family can use (a node-and-arrow row, a tree, a grid) belong in `_framework.js` under `W.parts`, with their CSS in `_framework.css`; family-only drawing stays in the family file.

## 7. Input formats and the editor

The editor and the validation come from the catalogue's input format (`DSA.C.widgets`, from `src/content/widgets.js`), parsed by `W.parseFormat`:

| Format text | Field type | Checked |
|---|---|---|
| `int`, `number`, `boolean`, `string` | scalar | type; numbers within ±`limits.abs` |
| `int[]`, `string[]`, `int[][]` | arrays (nested) | type, length ≤ `limits.len` |
| `(int \| string)[]` | array of a union | each element |
| `'pre' \| 'in' \| 'post'` | enum (a select) | one of the values |
| `[[l, r, delta], ...]`, `[['sum', l, r] \| ['set', i, v], ...]` | list of tuples | arity, quoted tags, whole numbers; ≤ `limits.items` entries |
| `level-order array …` | array of int or null | each element |
| `sorted`, `positive`, `of 0, 1, 2`, `of brackets` | qualifiers | order, sign, allowed values, allowed characters |
| `(≤ 7)` after `int`, `(≤ 8)` after a list | | maximum value, maximum length |
| `(m + n ≤ 8)` | cross-field | the sum of the named fields |
| `(power of two, default 16)` | | power of two; the field becomes optional with that default |
| `('.' open, '#' wall, 'S' sources)` | | the quoted characters are the only ones allowed |

Other words (`rotated sorted`, `a valid min-heap`, `cycle entry index or -1`, `with small values`, `e.g. […]`) become the field's hint; check them in `spec.validate(input, limits)`, which runs after the format checks and returns a message, `{ field, message }` or `null`. Every one of the 80 formats in the catalogue parses into typed fields today; if you need a format the parser cannot express, ask the lead to change the catalogue rather than working around it, or give the engine a `format` string (used only when the catalogue has no entry).

Default limits (`W.LIMITS`): lists of 20, text of 24 characters, numbers within ±99,999, 10 tuples, 600 steps; override them per engine with `limits`. Choose limits that keep the drawing readable at 360 px and keep every Java `int` from overflowing.

The editor shows one field per format field: numbers and lists of numbers as text ("1, 3, 5"), strings as typed, booleans as checkboxes, enums as selects, and everything else as loose JSON (`W.parseLoose`: bare keys, single quotes, trailing commas and the Unicode minus are accepted). Without a catalogue entry it shows one loose-JSON box for the whole input. Errors appear under the field (`aria-invalid`, `aria-describedby`) and the first one is focused.

## 8. The Java mirror

Every engine has `practice/widgets/<widget>/<engine>.java`:

```java
// Mirror of the binary-search/lower-bound engine (src/app/widgets/binary-search.js): …
// Check: node tools/verify-widgets.mjs --only binary-search/lower-bound
class LowerBound {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> lowerBound(in.ints("nums"), in.integer("target")));
    }

    // @code-start
    static int lowerBound(int[] nums, int target) {
        int lo = 0, hi = nums.length;
        Steps.after("Set up the bounds", "lo", lo, "hi", hi); // @step
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            Steps.after("Pick the middle", "lo", lo, "hi", hi, "mid", mid, "nums[mid]", nums[mid]); // @step
            if (nums[mid] >= target) {
                hi = mid;
                Steps.after("Halve the interval", "lo", lo, "hi", hi, "mid", mid); // @step
            } else {
                lo = mid + 1;
                Steps.after("Halve the interval", "lo", lo, "hi", hi, "mid", mid); // @step
            }
        }
        Steps.before("Return the answer", "lo", lo, "hi", hi); // @step
        return lo;
    }
    // @code-end
}
```

- **The displayed code** is every line strictly between `// @code-start` and `// @code-end`, except the lines that end with `// @step`, with the common indentation removed. It may hold helper methods (`swap`, `hoursAt`). The engine's `code` string must be exactly this text; the verifier compares them. Write the method in the course style (Java 21, `lo + (hi - lo) / 2`, `long` where sums can overflow) and close to the problem page's reference solution, but with one statement per line and braces on every branch, so that each state has a line of its own.
- **`// @step` lines** record states and are never shown. `Steps.after(subgoal, name, value, …)` belongs to the nearest code line above it (the line that just ran); `Steps.before(…)` to the nearest code line below it (use it before a `return` or `break`, and for states recorded where a condition is checked). Blank and comment-only lines are skipped. A step line may be conditional: `if (nums[read] == 0) Steps.before("Skip a zero", …); // @step` records a step only for zeros, on the `if` line below. Step lines must not change the algorithm's variables.
- **`Steps.stopIfRepeated(subgoal, name, value, …)`** is the replay guard for a loop that never ends (bug replays): it records nothing the first time a state reaches it; when the same state comes back it records one step for the line above (the loop header) and stops the run. The engine does the same check and stops (see `binary-search/midpoint-bug`).
- **Values**: ints, longs, doubles, booleans, chars, Strings, `null`, arrays (`int[]`, `int[][]`, `char[]`, …), Lists, Maps (printed sorted as `$map`) and Sets (sorted, `$set`). `Steps.nonZero(int[] countByChar)` turns a count array into a map of its non-zero entries. Variable names are free text, so `"nums[mid]", nums[mid]` records an expression.
- **`main`** is always `Steps.run(args, in -> method(…))`. `in` reads the JSON input: `integer`, `longValue`, `number`, `bool`, `str`, `ints`, `intRows`, `strings`, `has`, `raw`. With an argument, `args[0]` is one JSON input; otherwise stdin holds one input or an array of inputs. Output per input: `SAMPLE i`, one `STEP {"subgoal":…,"src":…,"dir":…,"vars":…}` line per recorded step (the source line comes from the call stack), then `END i` or `ERROR i message`.
- `Steps` is a **public** class compiled on its own: Java 21's source launcher loads the mirror in a separate class loader, so it can only reach public classes on the class path. To run a mirror by hand:

```
javac -d /tmp/wsteps practice/widgets/Steps.java
java --source 21 -cp /tmp/wsteps practice/widgets/array/prefix-count.java '{"nums":[1,-1,2,1,-2],"k":1}'
```

## 9. Verification: `node tools/verify-widgets.mjs`

It finds JDK 21 as `tools/run-java.mjs` does (`JAVA21_HOME`, then the mise installs), compiles `Steps.java` once into a temporary folder, loads `src/app/widgets/*.js` in Node with a stub `window` and the catalogue in `DSA.C.widgets`, and for every registered engine and every mirror:

1. requires the engine, the mirror, a catalogue entry and at least two samples;
2. compares the engine's `code` with the mirror's displayed code (it prints the first line that differs);
3. validates every sample and the engine's `example` with `W.validate` (format, limits, `validate`);
4. runs the engine and lints its steps: subgoal, a real code line, invariant, note and view on every step; no ask on the first step and a well-formed ask on every other step, whose answer passes its own check;
5. runs the mirror once with all the inputs and fails unless the two sequences of (subgoal, displayed line, variables) are identical, step by step. Variables are compared as canonical JSON (key order does not matter; array and `$map` order does);
6. adds every lesson trace that uses the engine (`trace.input` and `trace.second.input` in `src/content/modules/*/<lesson>.js`) as one more input, so an invalid lesson input fails here; lessons whose engine is not built yet are listed as waiting.

```
node tools/verify-widgets.mjs                          # everything (a few seconds for 17 engines)
node tools/verify-widgets.mjs --only binary-search     # one family, or a list: --only array/container,array/read-write
node tools/verify-widgets.mjs --only array/prefix-count --verbose    # print every step of both sides
node tools/verify-widgets.mjs --strict                 # also fail on catalogue engines that are not built yet
```

A mismatch prints both sides of the first differing step and the step before it:

```
FAIL  array/pair-sum-sorted
      - sample 1 (both pointers move …): step 3 differs
        Java: "Move one pointer" line 9 {"left":1,"right":4,"sum":9}
        JS:   "Move one pointer" line 9 {"left":1,"right":4,"sum":10}
```

Common causes: a different line means the snippet in `S.step` points at another line than the `// @step` line's neighbour, or `before`/`after` is the wrong way round; a missing or extra step means a branch records in one language and not the other; a different value usually means integer division, overflow or a collection that was not encoded. Samples go in `practice/widgets/samples.json` as `{ "widget/engine": [{ "note": "edge: empty array", "input": { … } }, …] }`; include the empty and one-element cases, duplicates, the "not found" path and every branch of the method.

## 10. Testing in the browser

- **The gallery**: build with `node tools/build.mjs --dev`, open `dsa-mastery-java-course.html#/dev/widgets`. Parameters: `?e=array/prefix-count`, `&mode=explore`, `&input={ nums: [1, 2, 3], k: 3 }` (loose JSON), `?all=1` for every engine on one page. It shows the event log and the whole catalogue with what is built. Its handles are in `window.__dwHandles` and its events in `window.__dwEvents`.
- **Without the app core**: `.work/` is the place for throwaway pages; the array and binary-search work used a harness page that links `src/styles/*.css` and `src/app/widgets/*.js` directly and sets `DSA.C.widgets` from the catalogue. Test there that a family works without `DSA.ui`.
- **Playwright hooks** (`data-testid`): `widget`, `widget-mode-predict`, `widget-mode-explore`, `widget-stepno`, `widget-back`, `widget-next`, `widget-reset`, `widget-play`, `widget-edit`, `widget-print`, `widget-ask`, `widget-answer`, `widget-check`, `widget-feedback`, `widget-mark`, `widget-done`, `widget-editor`, `widget-apply`, `widget-status` (the live region); on the gallery `devwidgets-select`, `devwidgets-mount`, `devwidgets-events`, `devwidgets-all`. Stub `window.print` before pressing Print snapshot, then `page.emulateMedia({ media: "print" })` to check the table.
- **What to check for a new family**: every engine mounts with every sample and shows each step; the whole prediction flow works with the keyboard only (Tab to the first question, type or arrow-select, Enter, → for the next question); no console errors (the app's CSP rejects `eval`, `new Function` and inline handlers, and reports them as errors); no page-level horizontal scroll at 360 px and a sensible layout at 1280 px; light and dark themes; motion off with the app's reduce-motion setting and with `prefers-reduced-motion`; the snapshot prints.

## 11. Checklists

**Adding an engine to an existing family**

1. Read the catalogue entry (`src/content/widgets.js`): id, input format, description.
2. Write the Java method in `practice/widgets/<widget>/<engine>.java` with `// @code-start`, `// @code-end` and `// @step` lines; run it by hand once (§8).
3. Add 2–4 samples, edge cases included, to `practice/widgets/samples.json`.
4. Register the engine in `src/app/widgets/<widget>.js`: paste the displayed code, transcribe the method, record the same steps with the same subgoals and variables, and write the asks, notes, invariant and views.
5. `node tools/verify-widgets.mjs --only <widget>/<engine>` until it passes.
6. Open `#/dev/widgets?e=<widget>/<engine>` in both modes and both themes, at 360 px and at full width; edit the input with a bad value and a good one; print the snapshot.

**Adding a family**

1. Create `src/app/widgets/<widget>.js` (the catalogue id) with the guard at the top (§5), a `W.renderer(...)`, and its engines.
2. Reuse `W.parts`; add a new shared part to `_framework.js` only when another family will use it, and its CSS to `_framework.css`; family CSS goes in `src/styles/widgets/<widget>.css`, scoped to your classes.
3. Create `practice/widgets/<widget>/` for the mirrors. Nothing else needs registering: the build, the gallery and the verifier find the new files.

## 12. Notes for the other families

These are suggestions for mapping each catalogue widget onto steps and views; the step format and the mirror protocol stay the same.

- **Recursion viewer** (`recursion/*`): record a step at each call entry (`Steps.after` on the method's first line, with the arguments), at each base case and before each `return` (`Steps.before`, with the return value as a variable such as `"returns"`). Record the depth and a frame list as variables (`"stack": ["fib(4)", "fib(3)"]`) so the verifier checks the call stack too. Draw the stack with `parts.list` or a new `stack` part, and the recursion tree as a new shared `tree` part (nodes laid out by depth, the current call marked, memo hits shaded with a pattern and a label). Asks: "what does this call return?", "which call runs next?". The memo toggle is part of the input (`memo: boolean`), so each setting is its own trace.
- **Linked-list pointer board**: nodes as a strip of cells with an arrow row between them (a new `chain` part: values, `next` targets by index, `null` drawn as a cell), pointers `prev`, `curr`, `next`, `slow`, `fast` as pointer tags. Record the list as an array of `next` indices so that reversal is checkable (`"next": [-1, 0, 1]`). The catalogue asks for "draggable" pointers; dragging can be an Explore-mode extra, but the prediction path must work with keys alone.
- **Stack, queue and monotonic stack**: a vertical or horizontal strip for the stack (top marked by a pointer), the input array as a second strip, and push and pop counts as facts (they show the amortised O(n)). Record the stack contents as an array variable.
- **Heap**: the array as a strip and the same heap as a tree (the shared `tree` part); sift steps swap two cells, so mark them like the Dutch flag does. `lazy-deletion` records the stale entries as a set.
- **HashMap explorer**: buckets as rows of a `table` or a strip of buckets; record `hash`, `index = (n - 1) & hash` and the bucket contents. Check every internal detail against the current JDK source (BRIEF A12) and label simplifications in notes.
- **Tree lab**: the shared `tree` part plus the explicit stack or queue as a strip; record the visit order as an array.
- **Trie and union-find**: a tree of characters; the union-find forest as `parent` and `size` arrays (strips) plus a forest drawing. Path compression changes several cells in one step: the changed-cell outline shows which.
- **Graph lab**: a new `graph` part with fixed node positions (computed once per input, for example on a circle or from a grid), edges as SVG lines, node states as patterns and labels (white, grey, black must also be written). Record `dist`, `colour` or `inDegree` arrays and the queue or heap as variables. Dijkstra's stale entries: keep the heap as a sorted list of `[dist, node]` pairs.
- **DP table builder**: a grid part (rows of cells with row and column labels) where the current cell is outlined and the cells it depends on are marked with arrows or labels; record the table as an `int[][]`. The "state in words" question can be a `text` ask on the first step after setup.
- **Sorting lab**: strips with comparison and swap counts as facts; `stability` needs records, so record `[[key, label], …]` arrays.
- **Range queries**: segment-tree nodes as a tree with `[l, r]` labels, the query decomposition marked with patterns; Fenwick jumps as pointers on a strip with the index in binary as a below row.
- **Complexity explorer**: the catalogue's `growth` engine has no algorithm to mirror; talk to the lead about whether it needs a Java mirror (recorded timings come from real runs) before building it.

## 13. Shared parts and patterns from the recursion, linked-list, stack, heap and HashMap families

The second round added two drawing parts that other families can use, a few recording conventions, and one small framework change. The parts live in family files (the round owned only those), register on `W.parts` at load time and are only called at render time, so any family can use them; their CSS is in the same family's style sheet. Moving them into `_framework.js` and `_framework.css` later changes nothing for their callers.

**`W.parts.tree(spec, ctx)`** (defined in `recursion.js`, styled in `recursion.css`; used by `heap.js`). A rooted tree laid out by depth: `{ name, caption, nodes: [{ id, parent, label, sub, state, tag }], legend: [[state, text]], slot, level, emptyText }`. Children keep the order of `nodes`; subtrees are packed as closely as their contours allow (one column between neighbours on a level) and a parent sits midway over its first and last child (`W.layoutTree(nodes)` returns the positions). Nodes with `state: "hidden"` still take part in the layout, so give the part the whole tree from the first step and reveal nodes as the trace reaches them: nothing moves. States, each with a border style or pattern as well as a colour: `plain`, `active` (the running call; auto-scrolled into view when the tree is wider than its box), `waiting`, `done`, `memo` (dots), `repeat` and `redundant` (hatched), `skipped` and `removed` (dashed), `sift`, `swap`, `child`, `mark`. `tag` is a word above the node, `sub` a line under its label (a return value, an index). New nodes fade in, except under reduced motion. `W.parts.describeTree(spec)` gives the screen-reader sentence. The tree lab, the trie and the segment tree can use it as it is; a heap passes `parent: (i - 1) / 2`.

**`W.parts.chain(spec, ctx)`** (defined in `linked-list.js`, styled in `linked-list.css`). Nodes on a grid with next arrows: `{ name, caption, nodes: [{ id, x, y, label, sub, state }], nulls: [{ id, x, y }], links: [{ from, to, route, tone, dashed }], pointers: [{ name, at, kind }], braces: [{ from, to, y, label }], legend, emptyText }`. A link along a row is straight (either direction); a link between rows is a curve; `route: "below"` draws a U under the row (a cycle's back link, a link that skips a node; a node linking to itself gets a small loop). `null` is a box of its own: put one where the list ends and point links and pointers at its id. Pointer tags stack above their node and slide from the node they were on at `ctx.from`; braces sit under a row (μ and λ in Floyd's proof, the gap of remove-nth). Node states: `plain`, `active`, `dummy`, `cycle`, `mark`, `removed`. `W.parts.describeChain(spec)` says which node points to which, in words.

**Recording conventions** (all checked by the verifier):

- *Recursion*: the mirror keeps a hidden `frames` list, pushed and popped on `// @step` lines, and records it as the variable `stack`, bottom first, with drivers such as `fibonacci(4)` included. Each step records the variables in scope in the running frame only; the view shows the other frames' locals from their last step. The memo toggle is the input field `memo`; one displayed method serves both settings (`memo != null && …`), so each setting is its own trace.
- *Calls in JavaScript*: `recursion.js` runs each transcription twice through a tracer, first dry (it only builds the call tree, with the memo off so every possible call exists), then live (it records the steps). The live run maps the kth call of a frame onto the kth child in the dry tree, so the calls that a memo hit removes keep their places and are drawn as skipped; with the memo off, calls that repeat finished work are marked as repeats.
- *Linked lists*: when an algorithm changes links (reverse, merge), each pointer is recorded as the list that starts at its node (`prev = [2, 1]`, `null` for null), so every link is checked; when it only moves pointers (floyd, middle, remove-nth), each pointer is the index of its node (`"dummy"` for a dummy node).
- *Stacks and deques*: recorded as Java's `ArrayDeque` iterates them (a stack top first, a deque front first); the drawings show stacks bottom to top.
- *Heaps*: `insert`, `poll` and `heapify` work on an `int[]` with `PriorityQueue`'s sift rules (equal values never move; the left child wins a tie), and each mirror's `main` checks the final array against a real `PriorityQueue` (`toArray()`) after the run. `lazy-deletion` and `top-k` record a real `PriorityQueue` in its iteration order, so the JavaScript queue (`pq` in `heap.js`) must reproduce the JDK's internal array exactly.
- *HashMap*: `put-get.java` models `HashMap.put`, `resize` and `get` from the JDK 21 source and, after every run, compares its buckets with a real `java.util.HashMap`'s iteration order. `node practice/widgets/hashmap/check-real-hashmap.mjs [--count 400]` runs the mirror with `--add-opens java.base/java.util=ALL-UNNAMED -Dhashmap.reflect=true` over the samples and several hundred generated inputs, so that it also compares `HashMap.table` (length, every chain, which bins are `TreeNode`s) and `HashMap.threshold` by reflection, and checks the JavaScript engine against the mirror on all of them. `integer-cache.java` records the real results of `==` and `equals` from the JVM. Simplifications are stated on screen, in the code comments and in the mirror's header.

**Glyphs.** Some fonts (the test machine's among them) have no arrows (→), `≤`, `≥`, `✓` or `∅`; write `=`, `>=`, `<=` and words in views, notes and prompts. Greek letters (μ, λ), `−`, `×` and `·` are safe.

**Framework change** (backward compatible; the verifier and the first round's browser tests were re-run). The stage was one `aria-hidden` subtree, but a strip that scrolls sideways gives itself a tab stop, and a focusable element inside an `aria-hidden` subtree is an axe violation (`aria-hidden-focus`), which also affected the array and binary-search families at 320–360 px. `renderStage` now hides everything in the stage except the scroll boxes themselves (whose contents stay hidden), so a scroll box is a labelled region with a tab stop, and ← and → pressed on a focused scroll box scroll it instead of stepping.

## 14. The DP table builder (`dp`)

`src/app/widgets/dp.js` (renderer and 17 engines), `src/styles/widgets/dp.css`, mirrors in `practice/widgets/dp/`. No framework change and no new shared part: the board is family-only (a later grid-heavy family could move `board` and `drawTable` into `W.parts`).

**What every trace does** (BRIEF A8 item 11).

- Step 1 reads the input. The step that creates the DP state (usually step 2) asks the *state question*: a choice between the right sentence and two plausible wrong states (the suffix version, "item i is taken", a running maximum, a prefix sum). From then on the state is written in words above the table; before it, the line reads `dp[i] = ?`.
- One step per cell, with a number ask (a choice for boolean cells). The cell just filled gets a solid ring and solid arrows from the cells it read; the caption gives the arithmetic. While the learner predicts the next step, the board shows that step's cell with a "?" badge, a dashed ring and dashed arrows from the cells it will read, but not its value.
- Reconstruction: `lcs`, `edit-distance` (it names the operations), `knapsack` (the items), `unique-paths` (one path), `min-path-sum` (the cheapest path) and `lis` (one LIS) end with a walk back, drawn as shaded cells joined by green arrows. A walk question previews the cell the walk leaves, never the one it reaches.
- Space-reduced version: `climb`, `min-cost-climb`, `house-robber` (two variables), `knapsack`, `unique-paths`, `min-path-sum` (one row), `lcs` and `edit-distance` (two rows) have a second method in the displayed code. The last step is recorded before its `return`, with the kept rows or variables as `vars`, and the board hatches the cells it never keeps. Each mirror's `main` runs both methods and throws if they disagree, so a wrong reduced method fails the verifier. `kadane` and `stock-cooldown` keep O(1) state already; their notes say so. `lis` ends with the O(n log n) tails method instead.

**The board** (`view.board`, drawn by `board()`; other view parts such as `facts` and `strips` follow it):

```js
{ state: { name: "dp[i][j]", text: "…" } | null, stateName, tables: [table], focus, next, path: { t, cells: [[r, c], …] }, legend: [[shade, text]] }
table = { id, title, caption, corner, arcs, colHead: [label | { main, sub }], rows: [{ head, cells: [text], shades: [shade], subs: [text], info }] }
focus = { t, cells: [[r, c], …], deps: [{ t, r, c, label, ring }], text, kicker, band: { t, r, from, to }, extra: [{ t, r, c }], preview, all }
```

`rowTable` builds a 1-D table (input rows such as `nums` above one DP row, arcs under it); `gridTable` a 2-D one with row and column headers; `""` draws a blank cell (not computed yet). A dependency with `ring: true` is ringed without an arrow (LIS candidates that lost). Shades, each with a pattern or border style and a legend entry: `base`, `sentinel`, `unused`, `blocked`, `path`, `kept`, `dropped`, `best`, `tight`, `window`. A `band` (the stations in reach, `deque-optimised`) and `extra` rings in another table (the cost used, `bitmask-paths`) follow the layers like the arrows.

**Two layers without a framework change.** The stage is re-rendered only when the step changes, so a renderer cannot tell step k after its reveal from step k while the question for step k + 1 is pending. The board draws both layers (`.dp-l-now`, `.dp-l-next`) and `dp.css` swaps them with `.wg:has(.wg-panel .wg-ask) .dp-board.has-next`; browsers without `:has()` keep the now layer. `tracer(S).finish()` copies each step's `focus` (or `focus.preview`, or nothing when `preview: false`, as on answers and walk steps that would give the answer away) into the previous step's `board.next`. The two captions share one grid cell, so the swap never moves the layout; `describe()` gives screen readers both, and every prompt states its facts in words too.

**Drawing.** Cells are placed absolutely on a canvas in rem, with an SVG layer in tenths of a rem, as in the tree part. 1-D tables draw arcs under the row, nested so they do not cross; grids use 0.9 rem gaps so that arrowheads between neighbours show. Wide tables scroll inside `.wg-scroll`: after each render the box scrolls to the filled cell, and when focus enters a question, to the "?" cell. The only motion is the framework's flash on a newly filled cell, off under `.wg-reduced`.

**Recording conventions** (checked by the verifier):

- Tables are recorded whole (`int[][]`, `boolean[]`, `long[]`) on every step. Blank cells in the drawing are cells not yet written; Java holds 0, false or the sentinel there.
- Sentinels follow the reference solutions: `amount + 1` (`coin-change`, drawn dotted), `Integer.MAX_VALUE` (`bitmask-paths`, drawn blank), `Integer.MIN_VALUE` for `sold` on day 0 (drawn "none").
- A state reached after a loop is recorded inside the loop on its last pass (`if (i == n) Steps.after(…)`), so it belongs to the loop's statement and not to its closing brace. The one exception is `word-break`'s "no split found", which belongs to the closing brace of the inner loop, the line the search leaves through.
- Deques are recorded front first. `lis` calls `Arrays.binarySearch`, transcribed as the JDK's `binarySearch0`.

**Testing.** Besides the checks of §10: the "next" layer is visible exactly while a question is pending, the editor refuses a bad input with a message and accepts the original, and at 360 px the filled cell and the "?" cell are inside the visible part of their scroll box.

## 15. The tree lab, the trie and union-find boards, and the sorting lab (`tree`, `trie-uf`, `sorting`)

`src/app/widgets/tree.js` (renderer, 8 engines and the shared part `W.parts.roundTree`), `trie-uf.js` (2 engines), `sorting.js` (7 engines); `src/styles/widgets/tree.css` (which also styles `roundTree`), `trie-uf.css`, `sorting.css`; mirrors in `practice/widgets/tree/`, `trie-uf/` and `sorting/`. No framework change.

**`W.parts.roundTree(spec, ctx)`** (defined in `tree.js`, styled in `tree.css`; used by `trie-uf.js` and `sorting.js`). Round nodes joined by straight edges: `{ name, caption, layout: "binary" | "tidy", nodes: [{ id, parent, side: "L" | "R", label, sub, tag, state, ring, edge, x, y }], arrows, legend: [[state, text]], ringWord, emptyText, focus, size, slot, level }`.

- `binary` puts each node in its in-order column (`W.layoutBinary(nodes)`): x is the in-order rank and y the depth, so a lone child always sits on its own side and a search tree reads sorted from left to right. Two nodes in neighbouring columns are never on the same level, so the columns (1.75 rem) are narrower than the nodes (2.25 rem).
- `tidy` lays out an n-ary forest with `W.layoutTree` (recursion.js; a simple fallback if it is missing), children in the order of `nodes`.
- When every node gives `x` (and optionally `y`), those places are kept. `bst-insert` and `avl` use the rank of each value among all the values of the input, so an insert never moves a node and a rotation moves nodes only up or down; `build-pre-in` uses the inorder index.
- Hidden nodes (`state: "hidden"`) keep their places: the trie is laid out as the finished trie and revealed word by word.
- States, each with a border style or a pattern as well as a colour: `plain`, `active`, `path`, `stack` (dashed and dotted), `done`, `new` (double border), `mark` (hatched), `bad` (cross-hatched), `skipped`, `removed`, `match`. `tag` (above) and `sub` (below) carry the words; `ring` draws a second ring (the end of a word); `arrows` points every edge at the parent (the union-find forest).
- Motion: a node whose place changed since `ctx.from` slides there (`--tx`, `--ty`); new nodes and changed edges fade in; all of it is off under `.wg-reduced`. A wide tree scrolls inside `.wg-scroll` and scrolls its active node into view.
- `W.parts.describeRoundTree(spec)` lists the nodes level by level, with their marks and their children, in words.

**The tree renderer** draws `view.trees` with `view.columns` and `view.calls` beside them (below them on narrow widgets), then the usual strips and facts. A column is the explicit stack (top first) or queue (front first) with the value just popped or polled struck out above it, or the call stack of `build-pre-in`. `calls` is the "What does this call return?" panel of `returns` and `lca`: `{ call, rows: [[name, value]], formula, result, frames: [{ label, text }] }`, the running call with what it knows so far, then the calls waiting for it. The trie-uf and sorting renderers draw trees, strips and facts the same way; `sorting.js` adds record cards for `stability` (`view.records`: the pattern is the key, the label the input order).

**Recording conventions** (checked by the verifier):

- A tree from a level-order input is LeetCode's form; `levelProblem` refuses an entry that has no free child slot above it, with a message that says why. The mirrors keep `TreeNode`, `build`, `serialize`, `vals` and `val` outside the displayed code. `tree` is the whole tree in level order, trailing nulls removed; a node is recorded by its value (null for null), a trie node by its prefix (`""` for the root), a stack or queue as `ArrayDeque` iterates it.
- Recursive engines (`returns`, `lca`, `build-pre-in`, `avl`) record steps for calls on real nodes (non-empty ranges) only: a call on a null child returns at once, and its answer shows up in the parent's `left` or `right`. The call stack is the hidden frames list of the recursion family. `avl` keeps the driver's root in a hidden `treeRoot`, set on a `// @step` line, so that `tree` is the whole tree while `insert` runs; `trie` records whether a pass created its node with a hidden `added` flag set and cleared on `// @step` lines.
- One displayed code holds several methods where the catalogue gives one engine several modes: `traversal` (pre, in, post and level order) and `returns` (height, diameter, balanced, max-path, rob). `main` picks the method from the input. A line that several methods share (`return result;`) is found with `lineFinder(code)(signature, snippet, occurrence)`, which searches only inside that method.
- Sorting: `merge` records `comparisons` and `quick` records `swaps` because their Java methods count them; the other counts are facts computed by the engine. Values are bars when all of them are 0 or more, cells otherwise. `counting` takes values from 0 to 9. `heap` names its sift steps from `end == nums.length` (heapify, or sifting the new root). `stability` records `[key, label]` pairs, sorts the same input with insertion sort and with selection sort, and tags each record whose key is shared "in order" or "flipped". `quickselect` writes the textbook's one-sided recursion as a loop.

**Testing** (`.work/tsort/test-tsort.mjs`, on a private build): every example and sample in Explore mode at 360 px (light) and 1280 px (dark), with no page-level horizontal scrolling at any step and axe-core at the middle step; the whole prediction flow with the keyboard only for every input; the print snapshot for every input; reduced motion from the setting and from `prefers-reduced-motion`; axe-core in both themes at both widths with a question, feedback, a later step and the editor open; a bad input refused with a message and a good one run; no console errors.

## 16. The graph lab, the range-query visualiser and the complexity explorer (`graph`, `range`, `complexity`)

**`W.parts.graph(spec, ctx)`** (defined in `graph.js`, styled in `graph.css`). Round nodes and straight edges at fixed positions: `{ name, caption, layout: "circle" | "grid", directed, nodes: [{ id, label, sub, state, ring, tag, source, r, c }], edges: [{ from, to, label, state }], legend: [[kind, state, text]], emptyText }`. On a circle, vertex 0 is at the top and the rest follow clockwise, with a radius chosen from n so that neighbours stay about 2 rem apart (up to 7 vertices fit a 360 px phone; larger graphs scroll inside their box). With `layout: "grid"` each node carries `r` and `c`, and row and column numbers are drawn. Positions depend only on the node list, so nothing moves during a trace.

- Node `state`, each a fill pattern as well as a colour: `plain`, `frontier` (dots: waiting in a queue, deque or heap), `grey` (hatched: on the DFS stack), `done` (solid: finished, settled, polled, in the tree), `side0` and `side1` (the two colours of a bipartite check), `comp0` to `comp3` (components; the patterns repeat after four), `wall` (a crossed square) and `faded`. `source: true` draws a double border.
- `ring: "u"` is a solid halo and `ring: "v"` a dashed outline. `tag` (u, v, source, cut, top) and `sub` (`d = 3`, `disc / low`, colour words) go on the first free side of the node; edge labels (weights, "bridge") go along their line where they miss nodes and other text.
- Edge `state`, each a width or dash pattern: `plain`, `faint`, `tree`, `active`, `back` (dashed), `skip` (dotted), `used` (thin dashes), `bridge` (thick), `conflict` (thick dashes). Arrowheads are drawn polygons (no SVG markers, so no ids); an edge whose reverse also exists is drawn a little to one side.
- Legend `kind`: `node`, `ring`, `edge` or `source`. `W.parts.describeGraph(spec)` writes each vertex with its state words, sub line and role, and each edge that is not plain, for screen readers. A node whose state, ring or sub changed since `ctx.from` pulses once (not under reduced motion).

**Graph recording conventions** (all checked by the verifier):

- Edges are `[u, v]` or `[u, v, w]` tuples; the engines reject loops, repeated edges (an undirected edge counts once in either direction) and more than 10 vertices. Adjacency lists follow the input order (both directions for undirected graphs), and every view shows them as a table, because that order decides which vertex comes next.
- Queues and deques are recorded front first; dfs and scc record the call stack as `stack`, bottom first, from a hidden `frames` list (the recursion family's convention); hierholzer's explicit `ArrayDeque` stack is recorded top first. dfs records colours by name (`enum Color`).
- Priority queues use `Arrays::compare` on `long[]{dist, node}` (Dijkstra) or `int[]{weight, vertex, from}` (Prim): a total order, so ties are predictable. `pq` is recorded as its entries in poll order (sorted), so the JavaScript side keeps a sorted array instead of copying `PriorityQueue`'s internal layout; Dijkstra also records the out-of-date entries as `stale`.
- `Long.MAX_VALUE` (Dijkstra, Bellman–Ford) reaches JavaScript as 2^63; the views write INF. Bellman–Ford relaxes from a copy into `next`, so after round k `dist` holds the shortest paths with at most k edges; a round n that still changes is marked as a negative cycle. Kahn returns an empty list on a cycle. grid-bfs asks for cells as text `row,column` and also accepts `(r,c)`, `[r,c]` and `r;c`.

**Range family.** The segment trees use `W.parts.tree`: one node per segment-tree node (id = node index, parent = node / 2, label = its sum, sub = `[lo, hi]`, plus a pending tag such as `+5` in the lazy tree). States: `active` (visiting), `waiting` (split, or on the update path), `memo` (inside the query: used whole), `skipped` (outside: 0), `sift` (changed), `child` (just received a pushed tag). The array strip shows the query range and the current node's range as labelled regions. The mirrors set a hidden field `curOp` so that every step records the running query's `op`; the builds run without steps (Fenwick turns a hidden `tracing` flag off). Fenwick draws `tree` 1-based with each index in binary in the row below and the range that `tree[i]` covers as a region on `nums`; the sparse table draws one strip per row.

**Complexity family.** The counts are whole numbers (log n is the number of halvings from n down to 1), so Java and JavaScript agree exactly; a count that overflows a double is recorded as the text `"Infinity"`, as `Steps.java` prints it. `practice/widgets/complexity/Bench.java` times three solutions of the maximum subarray sum (Kadane O(n), divide and conquer O(n log n), every start O(n²)): 1.5 s of warm-up each, then the median of 7 runs per size, small sizes repeating the call so a run lasts at least 20 ms. It writes `timings.json` with the machine and the Java version (`java practice/widgets/complexity/Bench.java practice/widgets/complexity/timings.json`, about 40 s; two runs agreed within 7%). The build puts that file in `COURSE.files`; `growth` reads `DSA.C.files` when it runs (`W.complexityTimings()` returns the parsed file) and labels the table "Recorded on …, Java …: your laptop will differ". The times are drawn but not recorded as step variables, because they belong to one machine.

**Tables in a stage.** `W.parts.table` has no scroll box. These renderers wrap each table in a `.wg-scroll` box with `position: relative`, because the table's screen-reader-only "Note" header is absolutely positioned and otherwise widens the page at 360 px.

**Framework and tool changes** (backward compatible; the full verifier was re-run):

- `_framework.js`, `fmt`: an array element equal to 2^63 prints as `Long.MAX_VALUE`. A plain number that is 2^63 still prints as a number.
- `tools/verify-widgets.mjs`: a capitalised `.java` file in a mirror folder (`complexity/Bench.java`) is a helper, not a mirror.
- `tools/build.mjs`: one line adds `practice/widgets/complexity/timings.json` to `COURSE.files`.

## 17. More array engines, N-Queens, the LRU cache and two heaps; the shared parts matrix, bits and intervals

The third round added 13 engines to `array.js` (bit-ops, merge-intervals, interval-schedule, jump-reach, kmp-prefix, reservoir, sieve, paren-range, atoi, expand-centre, at-most-k, two-sum-map, spiral), `recursion/n-queens`, `linked-list/lru` and `heap/two-heaps`, and three drawing parts in `_framework.js` (CSS in `_framework.css`). `P.view` and `P.describe` do not call the new parts, so every older view draws exactly as before; a renderer calls them itself.

**`W.parts.matrix(spec, ctx)`**: a grid of cells with row and column labels, for boards, small tables and bit rows. `{ name, caption, rows: [[value]], rowLabels, colLabels, corner, cells: [[{ shade, tone, ring, strike, muted, sub }]], rowPointers, colPointers, colMarks, rowEnd, rowEndHead, regions: [{ top, left, bottom, right, label }], legend: [[key, text]], noLabels, variant, prev, from, describe }`. Shades `hatch`, `dots`, `cross` are drawn as patterns on the cell, `solid` and `plain` as fill and border; text on a pattern sits on a solid chip. Pointers outside the grid get dashed phantom rows or columns (spiral's bounds after they cross). A region is a dashed box; name it in the legend. Values that changed since `prev` (default: the same-named `view.matrix` of `ctx.prev`) are outlined. `W.parts.describeMatrix(spec)` is the screen-reader text (`spec.describe` wins).

**`W.parts.bits(spec, ctx)`**: numbers as rows of bit cells, most significant bit on the left, aligned by bit position: `{ name, caption, width, rows: [{ label, value, tone }], marks: [{ bit, text, tone }], legend }`. A marked bit's column is ringed in every row. A negative row shows its low `width` bits after a `…1` cell. It draws through `matrix` and compares with `view.bits` of the previous step. Fenwick's lowest-set-bit jumps and bitmask DP masks can use it.

**`W.parts.intervals(spec, ctx)`**: intervals as bars over one number line, one lane each, in groups: `{ name, caption, min, max, groups: [{ label, items: [{ from, to, label, state, tag, tone, current }], emptyText }], marks: [{ at, text, tone }], legend }`. States `plain`, `active`, `done`, `kept`, `removed`, `merged`, `muted` each have a pattern or border style; `tag` gives the word. Bars are placed by percentage, so the drawing never scrolls. `marks` draw a labelled dashed line across every lane (the last kept end).

**Family changes** (all backward compatible; old views take the old path): the array renderer draws `view.bits`, `view.intervals` and `view.matrix` first, inside `.ar` (`array.css`; it needs `min-width: 0` or wide grids widen the page at 360 px). The recursion renderer draws `view.board` (a matrix spec) beside the call stack with the tree below. `chain` links accept `shift` (rem above or below the centre line), so the LRU list draws `next` above and `prev` below; `view.side` puts the chain and its map table side by side. The heap renderer draws `view.heaps: [{ name, title, strips, tree }]` as panels side by side, each compared with the same panel of the previous step.

**Recording choices**: `bits` is `Integer.toBinaryString` of the value the loop works on. sieve records `composite` as the set of numbers marked true, and `m` only at each prime's first and last multiple (one step per crossing would make 125 steps at n = 120). reservoir takes its random draws from the input (`draws[i]` stands for `rand.nextInt(i + 1)`). jump-reach returns −1 when a level cannot grow, so one method answers LeetCode 45 and 55. n-queens records no step for an attacked square (n = 6 would need 1,205 steps), and asks why each un-choose happened (dead end, solution, or columns used up). lru's `op` is the operation the hidden driver is running, like `stack` in the recursion family; its `list` is the keys from `head.next` to `tail.prev`. two-heaps records both `PriorityQueue`s in their internal order, as `heap.js` does.

**Tests**: `node .work/widgets-ext/build-app.mjs && node .work/widgets-ext/test-ext.mjs` (keyboard-only flow, print, motion, axe in both themes at 360 and 1280 px, horizontal overflow at every step, editor errors) on the example and every sample of the 16 engines. `.work/widgets-ext/samples-ext.mjs` writes this round's samples into `samples.json`, touching no other key's text.
