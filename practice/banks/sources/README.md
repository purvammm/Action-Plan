# Checks behind the Versions & sources page

These programs rerun the local checks recorded in `research/RESEARCH-NOTES.md` (sources listed in `src/content/sources.js`). Run them from the repository root. Last results: 24 December 2026.

| Program | Checks | Last result |
|---|---|---|
| `java --add-opens java.base/java.util=ALL-UNNAMED --source 21 practice/banks/sources/InternalsCheck.java` | HashMap spreading, resize and treeify rules; ArrayList, ArrayDeque, PriorityQueue and StringBuilder growth; the Integer cache; TimSort comparisons; the heap-sort fallback of `Arrays.sort(int[])` (JDK-8226297), by reflection and in the JDK's `src.zip` | 43 of 43 on JDK 21.0.13.1 and 25.0.5.1 |
| `bash practice/banks/sources/launcher/check-launcher.sh [JDK homes]` | Which class `java --source 21 File.java` runs (JEP 330 and JEP 458) | JDK 21 runs only a first-class `main`; JDK 22, 24 and 25 also fall back to the class named after the file; JDK 17 rejects `--source 21` |
| `bash practice/banks/sources/cses-java11/check-java11.sh` | That the CSES reference solutions compile at Java 11, the CSES judge's version, and that a record does not | 15 of 15 compile; the record fails as expected |
| `node practice/banks/sources/lists/compare-lists.mjs` | Blind 75, NeetCode 150, LeetCode Top Interview 150 and Grind 169 (snapshots in `lists/`) against the course's problems and tiers | See section 5 of the research notes |
| `node practice/banks/sources/cheerpj/measure.mjs` | CheerpJ 5.1 compiling and running a course harness in headless Chromium: download size, time, `file://` and the CSP it needs. Needs internet; nothing here ships in the app | 16.0 MB on first use, about 10 s for `javac`; needs `'unsafe-eval'` and `'wasm-unsafe-eval'` |
