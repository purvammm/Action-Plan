# Data banks: shapes

The screens render these banks from `COURSE`, and the data authors write them in `src/content/`. Every HTML string follows AUTHORING §1 (allowed tags, British spelling, no copied text). Every bank may be empty during development; screens must handle that. Problem pages, lessons and modules are in AUTHORING; extra problems, questions and the glossary in AUTHORING §6.

## `src/content/drills.js` → `COURSE.drills`

```js
export default {
  // Statement-to-pattern cards (widget 16): a statement fragment and its constraints; the learner names
  // the pattern and the target complexity, then sees the cue that should have triggered it.
  patternCards: [
    { id: "pc001", module: "m06", statement: "Return the length of the longest stretch of a string with no repeated letter.",
      constraints: "n ≤ 10^5", pattern: "sliding-window", alternatives: ["two-pointers"],
      complexity: "O(n)", cue: "'Longest contiguous stretch' plus a validity rule that shrinks: a variable window." }
  ],
  // Tracing drills, one or more per defect category: predict the output of a short program.
  // The program is a file under practice/drills/, run by tools/run-examples.mjs, and "output" is its real output.
  tracing: [
    { id: "tr-off-by-one-1", defect: "off-by-one", module: "m01", title: "…", file: "practice/drills/TrOffByOne1.java",
      question: "<p>What does this print?</p>", output: "…", explain: "<p>…</p>" }
  ],
  // Find-the-bug items, one or more per defect category (problem wrong versions are added automatically).
  findBug: [
    { id: "fb-overflow-1", defect: "overflow", module: "m02", title: "…", code: "…Java…", bugLine: 4,
      input: "…", expected: "…", observed: "…", fix: "…the fixed line…", explain: "<p>…</p>" }
  ]
};
```

## `src/content/interview.js` → `COURSE.interview`

```js
export default {
  integrity: `<p>…</p>`,          // shown on Welcome and before every OA simulation and mock
  rubric: {
    dimensions: [ { id: "understanding", label: "Understanding and clarifying questions",
                    anchors: ["1 · …", "2 · …", "3 · …", "4 · …"] },      // also approach, code, testing, communication
    ],
    time: `<p>How time to a working solution is recorded and judged.</p>`
  },
  formats: [ { id: "india-dsa", title: "Indian product-company DSA round", minutes: 45, warmup: 5,
               structure: `<p>…</p>`, steps: [ { minutes: 5, label: "Warm-up", html: "…" } ],
               pick: { count: 1, difficulty: ["Medium"], kinds: ["method", "design", "driver"], followup: true } } ],
  oaFormats: [ { id: "codesignal", title: "OA simulation, CodeSignal style", minutes: 70, tasks: 4, difficulty: ["Easy", "Medium", "Medium", "Hard"], partialCredit: true, html: `…` },
               { id: "hackerrank", title: "OA simulation, Amazon or HackerRank style", minutes: 90, tasks: 2, difficulty: ["Medium", "Hard"], stdin: true, html: `…` } ],
  oaRules: [ "A fixed clock …", "Input from standard input …" ],          // OA conditions and the honour checklist
  companies: { checkedOn: "2026-12-23", note: "Reported by candidates …",
    rows: [ { company: "Flipkart", region: "India", rounds: "…", oa: "…", difficulty: "…", signature: "…", ai: "…",
              sources: [ { title: "…", url: "https://…" } ] } ] },
  star: [ { id: "star-p1", project: "p1", prompt: "Tell me about a time …", hints: ["…"] } ],
  protocol: `<p>Clarify, examples, brute force, improve, code, test aloud, complexity …</p>`
};
```

## `src/content/projects.js` → `COURSE.projects`

```js
export default [
  { id: "p1", title: "dsa-java: his own data-structures library", hours: 6, problem: `…`, features: ["…"], stack: ["…"],
    milestones: [ { id: "m03", module: "m03", text: "Dynamic array" } ],
    acceptance: [ { id: "a1", text: "Every structure passes 100,000 random operations compared with a reference" } ],
    stretch: ["…"], publish: `…`, rubric: [ { criterion: "…", levels: ["…", "…", "…", "…"] } ],
    readme: "…Markdown template…", resume: ["…[N]…"], files: ["labs/projects/p1/…"] }
];
```

## `src/content/reference.js` → `COURSE.reference`

```js
export default {
  cheatsheets: [ { id: "constraints", title: "Constraints to complexity", module: "m03", html: `…` } ],  // printable pages
  toolbox: [ { id: "collections", title: "Java collections and their costs", html: `…` } ],          // the Java toolbox screen
  commands: [ { title: "Running harnesses", items: [ { cmd: "java --source 21 P0560.java", what: "…" } ] } ]
};
```

Required cheat sheets (A11 of the brief): constraints to complexity; Java collections and their costs; one printable page per Tier 1–2 template (link the lesson templates); the graph-algorithm decision table; the DP method card; the edge-case checklist; the interview protocol card; the defect taxonomy. The Java toolbox covers the collections cost table, the pitfalls, fast I/O templates and harness instructions.

## `src/content/method.js` → `COURSE.method`

```js
export default {
  stuck: [ { id: "rules", title: "The rules", html: `…` } ],   // the "When stuck" page, section by section:
     // rules, time ladder and hint levels, the six questions, after reading a solution, retry rules, pattern signals,
     // the constraints table, a debugging checklist, the insight-card format, saying it aloud
  research: [ { id: "retrieval", claim: "…", finding: "…", source: "Roediger & Karpicke (2006)", url: "https://doi.org/…" } ]
};
```

## `src/content/sources.js` → `COURSE.sources`

```js
export default [ { group: "Java", title: "JDK 25 release notes", url: "https://…", checked: "2026-12-23", used: "Java versions on the Versions & sources page" } ];
```

## `src/content/assessments.js` → `COURSE.assessments`

```js
export default {
  finalOA: { id: "m28-oa", format: "hackerrank", problems: ["RS35", "RS36", "CSES1619"], minutes: 90 },
  heldBack: ["RS31", "RS32", "RS33", "RS34", "CSES1084", "CSES1633", "CSES1666"]   // OA pool: never used in other sessions
};
```

## `src/content/codebase.js` → `COURSE.codebase` (M28)

```js
export default {
  title: "Rail Saathi booking module", folder: "labs/m28/rail-saathi",
  files: ["labs/m28/rail-saathi/src/…java", "…"],                   // shown in the in-app file viewer
  run: { compile: "javac -d out $(find src test -name '*.java')", test: "java -cp out railsaathi.TestRunner" },
  tasks: [ { id: "bug", title: "Find and fix the bug", html: `…`, check: `…` }, { id: "feature", … }, { id: "faster", … } ],
  assistant: [ { id: "a1", task: "bug", ask: "…what the learner might ask…", reply: `…`, correct: false, flaw: "…what is subtly wrong…" } ]
};
```
