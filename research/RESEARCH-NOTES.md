# Research notes: versions, sources and checks

Checked on 23 and 24 December 2026 for the "Sources and research notes" bank (`docs/tasks/banks.md`), following the "Verify at build time" list (A12) of `docs/BRIEF.md` item by item. Every fact about the world below comes from a page opened with the web tools on the date given. Every JDK fact was checked against the JDK 21 source (`lib/src.zip` of Amazon Corretto 21.0.13.1) and a real JDK 21 run. The Versions & sources page (`src/content/sources.js`, shown at `#/settings/sources`) lists the 60 sources these notes rely on, with their dates (the look-alike visualgo.org is left off on purpose).

The starting point was `research/dsa-research.md` on the `skill-course-prompts` branch, dated 23 December 2026. Its findings were re-checked, not copied; section 1 lists what changed. Programs that rerun the local checks are in `practice/banks/sources/` (section 6).

Contents: 1 What changed · 2 Contradictions with course content · 3 The CheerpJ button · 4 Item by item · 5 Interview lists against the tiers · 6 Programs · 7 Limits of this check

## 1. What changed since the research input

| Topic | Research input (23 Dec 2026) | Checked on 24 Dec 2026 |
|---|---|---|
| CheerpJ version | 5.0, released 2 November 2026; Java 25 in preview | 5.1, released 21 December 2026, with stable Java 25. The changelog dates 5.0 to 30 October; the announcement and press release are dated 2 November |
| CheerpJ download size | "far beyond 8 MB, measure at build time" | 16.0 MB on first use to compile and run one course harness with Java 21 (93 requests) |
| CheerpJ and the course CSP | not covered | It needs `'unsafe-eval'` and `'wasm-unsafe-eval'` in `script-src` and the CDN in `style-src` and `frame-src` (measured) |
| CSES Java version | not confirmed | Java 11 (11.0.33.1) only; tasks show 1.00 s and 512 MB |
| AtCoder Java version | not covered | Java24 (OpenJDK 24.0.2) only; the DP Contest gives 2 s and 1024 MiB per task |
| Codeforces Java versions | Java 21 64-bit, from 2024 contest posts | Official command-line post: Java 21 and 17 (64-bit) and Java 11 (32-bit), run with `-Xss64M` and `-XX:TieredStopAtLevel=1`; no Java 25 up to its last change on 9 August 2025 |
| HackerRank Java version | Java 21 as an example | Java 21 is OpenJDK 21.0.4 with 4 s and 2048 MB; no Java 25 |
| TeaVM | 0.17 | 0.17.0 release notes on 22 November 2026; 0.17.1 on Maven Central (metadata updated 4 December); the teavm-javac repository declares no licence |
| Hello Algo licence | not checked | CC BY-NC-SA 4.0 |
| Python Tutor | Java 25 since 2026 | Confirmed; it cannot start threads, so the course harnesses do not run there |
| Grind 169 composition | could not be extracted | 169 questions: 41 easy, 102 medium, 26 hard in 17 topics |
| NeetCode 150 difficulty mix | about 28 / 97–100 / 22–25 | 28 / 101 / 21 in NeetCode's own site data |
| NeetCode 250 | "150 plus 100" | 250 problems: 60 / 155 / 35 in 18 groups |
| Striver's SDE sheet | 191 problems in 27 sections (third party); a 179-problem sheet also listed | The official SDE-sheet address now shows "Striver's 180": 179 problems in 17 modules |
| Striver's A2Z sheet | about 450 items; 474 and 495 in third-party counts | 495 items on the live page (86 basic, 288 core, 111 pro) |
| Amazon OA length | about 90 minutes for interns, up to 2 hours | SDE II: a 90-minute coding challenge with 2 questions, then about 25 minutes of untimed sections. Amazon also announced AI-assisted assessments for some candidates (22 January 2026) |
| JDK-8226297 | "reportedly with a heapsort fallback; verify" | Committed on 12 November 2019 and first shipped in JDK 14. The JDK 21 sort switches to heap sort after 64 levels of partitioning; the JDK 11 sort has no heap sort and no depth limit |
| JUnit | not covered | JUnit 6 is the current major version (6.1.3); it needs Java 17 or later |

Everything else the research input says about these A12 items was confirmed: Java 25 as the current LTS, JDK 27 as the latest release, Java 29 as the next LTS, LeetCode on OpenJDK 25, the CheerpJ CDN origin and Community licence, Wasm GC in Safari 18.2, the group counts of Blind 75, NeetCode 150 and the Top Interview 150, VisuAlgo's official domain, the reported Meta and Google rounds and Amazon's AI rule, the CodeSignal GCA format and HackerRank's integrity features.

## 2. Contradictions with course content, and corrections

I edited none of these files; each item names the file, the problem and the fix.

1. **`src/content/modules/m02/m02-l5.js`, line 24.** The lesson says that code at the Java 21 level "compiles unchanged on a Java 21 judge and on every newer JDK, so you never have to remember which platform runs which version." CSES compiles Java 11 only (cses.fi/howto, 24 December 2026). Correction: name the judges and the exception, for example: "It compiles unchanged on LeetCode (OpenJDK 25), HackerRank (Java 21), Codeforces (Java 21) and AtCoder (Java 24). CSES is the exception: it compiles Java 11, so a CSES submission cannot use records, switch rules, pattern matching, text blocks or Java 17 methods such as `Random.nextLong(bound)`. Check it with `javac --release 11 Main.java` before you submit." Evidence from `practice/banks/sources/cses-java11/check-java11.sh`: all 15 CSES reference solutions compile at `--release 11`, while 14 of the 111 lesson templates do not (m04-l2, m04-l3, m05-l2, m07-l2, m11-l2, m12-l2, m12-l4, m13-l1, m14-l2, m14-l3, m14-l4, m14-l7, m26-l4, m27-l2).
2. **`src/content/modules/m05/m05-l2.js`, line 152** (a follow-up answer): "at 8 nodes it is treeified if the table has 64 or more buckets." A chain with 8 nodes is still a chain; the put that adds a 9th node treeifies it (`HashMap.java` line 649 tests `binCount >= TREEIFY_THRESHOLD - 1` after appending). Correction: "when a put gives it a 9th node, it is treeified if the table has 64 or more buckets; with fewer, the table doubles instead." `InternalsCheck.java` confirms it: 8 colliding keys stay a chain, the 9th makes a tree bin, and in a default map the 9th and 10th colliding keys resize 16 → 32 → 64 before the 11th treeifies. Lines 35, 58, 157 and 161 of the same lesson already state it correctly.
3. **`docs/BRIEF.md` A7 point 5 and A12 item 6, with `tools/build.mjs` lines 173–183.** The brief names CheerpJ 5.0 and asks for a CSP that "allows only that origin", and `build.mjs` adds the `meta.onlineRuntime` origin to `script-src` and `connect-src` only. The current version is 5.1, and CheerpJ does not start under that CSP (section 3). Correction: follow the brief's own rule and drop the button. Leave `meta.onlineRuntime` unset, so the page keeps `connect-src 'none'`, and give the reason in the README.
4. **`src/app/screens/settings.js`, line 405, against `docs/DATA.md`.** The screen shows a source's `note` (or `notes`) under its title, but not the `used` field that DATA.md defines. `sources.js` therefore gives each entry both: `used` (what the course uses it for, as DATA.md asks) and `note` (the fact found, which the screen shows). Correction: render `used` too, for example as "Used for: …", or rename the field in DATA.md.
5. **`tools/build.mjs`, line 127** sets `factsDated: "2026-12-23"`. The sources on the page were last checked on 24 December 2026; change it to `"2026-12-24"` if the page should show the later date.

Two smaller points, which are precisions rather than errors:

6. **`src/content/modules/m07/m07-l2.js`, line 37, and `src/content/modules/m07/module.js`, line 293**, say correctly that crafted inputs can still make `Arrays.sort(int[])` quadratic "on a judge that still runs an older Java". The judge the learner will meet is CSES: its Java 11 has the 2011 sort without heap sort. The reference solutions `CSES1084` and `CSES1619` sort `int[]` arrays this way. CSES tests are fixed (no hacks) and no anti-sort test is known there, so this is a note to add, not a bug.
7. **Gap against `docs/BRIEF.md` A7**, which asks the course to link VisuAlgo, the USFCA visualisations and Hello Algo: no lesson links them yet (Python Tutor is linked once, in `src/content/modules/m01/m01-l2.js`, line 169). The Versions & sources page lists all four with the checked addresses.

## 3. The optional "Run in the browser" button: drop it

**Recommendation: do not build the CheerpJ button.** Drop it, as A7 of the brief allows when the terms or the download size are unsuitable, and say why in the README. I tested CheerpJ with a throwaway page rather than building the feature: `practice/banks/sources/cheerpj/measure.mjs` loads CheerpJ 5.1 from its CDN in headless Chromium, compiles the real `labs/m01/P0001/P0001.java` harness (with a correct `Solution`) with `javac` inside the browser and runs it.

What the test showed (24 December 2026, build machine, headless Chromium):

| Condition | Result |
|---|---|
| Served over http, no CSP | Compiled and printed `RESULT P0001 s0t7c44j 11/11 11111111111 1f3gwd2`. First visit: 16.0 MB from the CDN in 93 requests; about 1 s to start, 10–11 s for `javac`, 1.5 s for the run. A reload downloaded nothing new, but `javac` still took about 8 s |
| Opened from `file://`, no CSP | Worked the same way (16.0 MB, about 10 s for `javac`) |
| The course CSP (`tools/build.mjs`: a script hash plus the CDN origin) | Stopped at once: compiling WebAssembly needs `'unsafe-eval'` |
| Plus `'wasm-unsafe-eval'` | Stopped: CheerpJ evaluates generated JavaScript (`new Function`), which needs `'unsafe-eval'` |
| Plus `'wasm-unsafe-eval' 'unsafe-eval'` | Hung: its stylesheet (`style-src`) and a frame on the CDN origin (`frame-src`) were blocked |
| Plus the CDN in `style-src` and `frame-src` | Worked (16.0 MB); `worker-src 'none'` was not a problem |
| For comparison: `java --source 21 P0001.java` locally | 0.9–1.0 s for compile and run |

The reasons, from the licence terms, the size and the course's needs:

- **Licence.** The free Community licence covers personal, educational and hobby use, technical evaluation, one-person companies and non-commercial open source, and the licensing documentation gives publishing an educational applet on your own website as an example of free Community use. So a personal course and a free, publicly hosted copy are allowed. But Community use must load CheerpJ from the CheerpJ CDN (`cjrtnc.leaningtech.com`); serving it from anywhere else counts as self-hosting, which needs a paid licence (a Small Business add-on at £5,000 a year, or Enterprise). Without a licence key a "non-commercial licence" message appears on the CheerpJ display, and open-source projects must show a "Built with CheerpJ" credit. These terms were rewritten with 5.0 in November 2026, so they can change again.
- **Size and speed.** The first use downloads 16.0 MB, more than twice the 7.47 MB course file, on the learner's own connection. Each run then spends about 10 s in `javac`, against about 1 s for the local harness the course already uses.
- **Security.** CheerpJ runs only if the page's CSP allows `'unsafe-eval'` and `'wasm-unsafe-eval'` and lets the CDN supply styles and frames. A CSP in a `meta` tag is fixed when the page loads and cannot be loosened when the button is pressed, so every learner would get the weaker policy all the time, including those who never press the button. That breaks the B1 rule of one allowed origin and the hash-only script policy that `tools/build.mjs` builds.
- **The course's needs.** The learner already installs JDK 21 or newer in M1, and the RESULT line already turns a local run into "Passed (local run)" offline. OA simulations and mocks are meant to run in the plain local setup, and the brief already rules the button out on iPhone. The button would add a third-party dependency for a convenience the course does not need.
- **Fragility.** The loader address is versioned and changed from `/5.0/` to `/5.1/` within two months, and the 5.0 technical release notes announce an NPM package and a "modernised" interface. Compiling with `javac` is shown working in the vendor's BrowserCode demo, but the API documentation does not describe it; the call used here (`cheerpjRunMain("com.sun.tools.javac.Main", "", "-d", "/files/out", "/str/P0001.java")`) comes from a third-party article and was confirmed only by this test.

If the idea comes back, build it as a separate hosted page with its own CSP, outside the offline file, and re-check the licence terms first. The TeaVM route is no better for the offline file: browsers do not load Wasm from the local file system, teavm-javac declares no licence, and TeaVM's class library is a subset of the JDK's. On iPhone, Safari has had Wasm GC since 18.2 and JS Promise Integration since 27, and CheerpJ's own WasmGC engine needs iOS 27; this does not change the recommendation, because the brief keeps Java runs off the phone.

## 4. Item by item (A12)

### 4.1 Java releases (item 1)

| Source | Checked | Confirmed or changed |
|---|---|---|
| [OpenJDK: the JDK Project](https://openjdk.org/projects/jdk/) | 24 Dec 2026 | JDK 27 is the latest release (GA 15 September 2026); JDK 28 and 29 are in development |
| [OpenJDK: JDK 27](https://openjdk.org/projects/jdk/27/) | 24 Dec 2026 | Nine JEPs, including G1 as the default collector everywhere (JEP 523) and compact object headers by default (JEP 534). Confirms the brief |
| [OpenJDK: JDK 28](https://openjdk.org/projects/jdk/28/) | 24 Dec 2026 | Rampdown Phase One since 3 December 2026; GA planned for 9 March 2027 |
| [Oracle Java SE Support Roadmap](https://www.oracle.com/java/technologies/java-se-support-roadmap.html) | 24 Dec 2026 | LTS releases 8, 11, 17, 21 and 25; next LTS Java 29 in September 2027. Oracle JDK 25 is free for all users; Oracle JDK 21 updates from 20 October 2026 are under the OTN licence, which supports the brief's advice to install Temurin or Corretto |

The course compiles everything with `--release 21`; that stays right.

### 4.2 Judges: Java versions and time limits (item 2)

| Judge | Java | Time and memory | Stack | Source (checked 24 Dec 2026) |
|---|---|---|---|---|
| LeetCode | OpenJDK 25 | Not published per language | Not published | [Help Center: environments](https://support.leetcode.com/hc/en-us/articles/360011833974-What-are-the-environments-for-the-programming-languages), read through the search engine's copy (the page answered our request with HTTP 403) |
| HackerRank | Java 21 = OpenJDK 21.0.4; also 17.0.10, 15.0.2, 8u472 and 7 | 4 s for Java (2 s for C++, 10 s for Python 3.14.2); 2048 MB for Java 21 | Not published | [Execution Environment](https://candidatesupport.hackerrank.com/articles/2201684846-execution-environment); [Supported languages](https://candidatesupport.hackerrank.com/articles/2200226909-supported-programming-languages) (employers choose the languages) |
| Codeforces | Java 21 and 17 (64-bit), Java 11 (32-bit); no Java 25 | Per problem | `-Xss64M`; run with `-XX:+UseSerialGC -XX:TieredStopAtLevel=1` (C1 only) | [Codeforces Command Lines](https://codeforces.com/blog/entry/121114), change log to 9 August 2025 |
| CSES | Java 11 (11.0.33.1) only | 1.00 s and 512 MB on tasks 1068, 1640, 1084 and 1619 | Not published | [How to use CSES](https://cses.fi/howto/); [Weird Algorithm](https://cses.fi/problemset/task/1068) |
| AtCoder | Java24 (OpenJDK 24.0.2) only | Per task; the DP Contest gives 2 s and 1024 MiB | `-Xss` equal to the memory limit, at most 1024 MB; heap 90% of the limit | [Practice rules and language list](https://atcoder.jp/contests/practice/rules?lang=en); [the Java entry of the 2025 language update](https://img.atcoder.jp/file/language-update/2025-10/056-23_openjdk23.toml) |

Consequences: the Java 21 language level works on LeetCode, HackerRank, Codeforces and AtCoder but not on CSES (correction 1). Lesson 2.6's warning that a judge may give Java a small stack stays right: Codeforces gives 64 MB and AtCoder up to 1 GB, while LeetCode, HackerRank and CSES publish nothing.

### 4.3 Problem catalogues (item 3)

| Catalogue | Date and count | Check |
|---|---|---|
| `research/data/leetcode-catalogue.json`, read from leetcode.com/graphql (`questionList`) | 23 Dec 2026, 15:07 UTC: 4,152 problems, 3,356 free and 796 premium (982 easy, 2,166 medium, 1,004 hard) | All 237 core problem pages agree with the catalogues on number, title, URL, difficulty and free status (LeetCode, CSES and AtCoder pages). `tools/validate.mjs --banks` checks the 329 extras against it: 0 errors. Five entries (560, 1, 252, 146, 207) were re-read live on 24 December and matched; 252 Meeting Rooms is premium |
| `research/data/cses-catalogue.json`, from [cses.fi/problemset](https://cses.fi/problemset/) | 23 Dec 2026: 400 tasks in 18 sections. The live page on 24 December also lists 400 tasks in the same 18 sections | Introductory Problems 24, Sorting and Searching 35, Dynamic Programming 23, Graph Algorithms 36, Range Queries 25, Tree Algorithms 16, Mathematics 37, String Algorithms 21, Geometry 16, Advanced Techniques 25, Sliding Window Problems 11, Interactive Problems 6, Bitwise Operations 11, Construction Problems 8, Advanced Graph Problems 28, Counting Problems 18, Additional Problems I 30, Additional Problems II 30 |
| `research/data/atcoder-dp-catalogue.json`, from [atcoder.jp/contests/dp/tasks](https://atcoder.jp/contests/dp/tasks) | 23 Dec 2026: 26 tasks, A (Frog 1) to Z (Frog 3); the live page on 24 December matches | Every task has a 2 s time limit and 1024 MiB of memory |

### 4.4 Interview lists (item 4)

The compositions are below; section 5 compares them with the course's tiers.

| List | Source | Checked | Composition |
|---|---|---|---|
| Blind 75 | [NeetCode site data](https://github.com/neetcode-gh/leetcode/blob/main/.problemSiteData.json) (`blind75` flag) | 24 Dec 2026 | 75: 19 easy, 49 medium, 7 hard. Arrays & Hashing 8, Two Pointers 3, Sliding Window 4, Stack 1, Binary Search 2, Linked List 6, Trees 11, Tries 3, Heap 1, Backtracking 2, Graphs 6, Advanced Graphs 1, 1-D DP 10, 2-D DP 2, Greedy 2, Intervals 5, Math & Geometry 3, Bit Manipulation 5 |
| NeetCode 150 | the same file (`neetcode150` flag) | 24 Dec 2026 | 150: 28, 101, 21. Arrays & Hashing 9, Two Pointers 5, Sliding Window 6, Stack 7, Binary Search 7, Linked List 11, Trees 15, Tries 3, Heap 7, Backtracking 9, Graphs 13, Advanced Graphs 6, 1-D DP 12, 2-D DP 11, Greedy 8, Intervals 6, Math & Geometry 8, Bit Manipulation 7 (as the research input said) |
| NeetCode 250 | [neetcode.io/practice/practice/neetcode250](https://neetcode.io/practice/practice/neetcode250) | 24 Dec 2026 | 250: 60, 155, 35. Arrays & Hashing 22, Two Pointers 13, Sliding Window 9, Binary Search 14, Linked List 14, Stack 14, Trees 23, Tries 4, Backtracking 17, Heap 12, Graphs 21, Advanced Graphs 10, 1-D DP 17, 2-D DP 16, Greedy 14, Intervals 7, Bit Manipulation 10, Math & Geometry 13 |
| LeetCode Top Interview 150 | [study plan](https://leetcode.com/studyplan/top-interview-150/), read through leetcode.com/graphql | 24 Dec 2026 | 150: 38, 94, 18 in 23 groups: Array / String 24, Two Pointers 5, Sliding Window 4, Matrix 5, Hashmap 9, Intervals 4, Stack 5, Linked List 11, Binary Tree General 14, Binary Tree BFS 4, Binary Search Tree 3, Graph General 6, Graph BFS 3, Trie 3, Backtracking 7, Divide & Conquer 4, Kadane's Algorithm 2, Binary Search 7, Heap 4, Bit Manipulation 6, Math 6, 1D DP 5, Multidimensional DP 9 |
| Grind 169 | [Grind 75 with all 169 questions](https://www.techinterviewhandbook.org/grind75/?weeks=26&hours=40), rendered in Chromium | 24 Dec 2026 | 169: 41, 102, 26 by its own labels (39, 104, 26 by LeetCode's). Array 24, Binary 7, Binary Search 8, Binary Search Tree 5, Binary Tree 18, Dynamic Programming 12, Graph 21, Hash Table 3, Heap 8, Linked List 14, Math 5, Matrix 5, Queue 1, Recursion 6, Stack 14, String 14, Trie 4 |
| Striver's A2Z | [A2Z DSA Sheet](https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2) | 24 Dec 2026 | 495 items on the live page (86 basic, 288 core, 111 pro) in 20 sections, from Beginner Problems (83) to Maths (3); the description says about 450 learning items in 19 modules and 95 sections |
| Striver's SDE sheet | [the SDE-sheet address](https://takeuforward.org/interviews/strivers-sde-sheet-top-coding-interview-problems/), which now shows "Striver's 180" | 24 Dec 2026 | 179 problems in 17 modules (3 basic, 107 core, 69 pro): Arrays 12, Hashing 5, Binary Search 13, Sliding Window and Two Pointers 9, Recursion and Backtracking 10, Linked List 16, Stack and Queues 14, Greedy 8, Heaps 5, Binary Trees 15, Binary Search Trees 10, Graphs 29, Dynamic Programming 19, Tries 5, Strings 4, Bit Manipulation 4, Mathematics 1 |

### 4.5 Interview formats and AI policies (item 5)

All of these are reported by the press or by candidates, or come from the companies' own pages, as marked; formats change, so treat them as dated.

| Company or platform | What was found | Kind | Source (checked 24 Dec 2026) |
|---|---|---|---|
| Meta | Meta confirmed in July 2025 that it was building a coding interview in which candidates have an AI assistant | Press, confirmed by Meta | [Business Insider, 29 July 2025](https://www.businessinsider.com/meta-job-candidates-use-ai-coding-interviews-2025-7) |
| Meta | Rolled out from October 2025 in the onsite loop; one of the two coding rounds is now AI-enabled, next to one classic round without AI; a multi-file CoderPad project in three phases, with a choice of models | Candidate reports | [Hello Interview](https://www.hellointerview.com/blog/meta-ai-enabled-coding) |
| Google | Pichai backed bringing back some in-person interviews because of AI-assisted cheating; no formal policy had been announced | Press | [Business Standard, 26 August 2025](https://www.business-standard.com/companies/news/google-ai-cheating-job-interviews-in-person-hiring-shift-sundar-pichai-125082600492_1.html) |
| Google | A "code comprehension" round with an approved assistant (Gemini) from the second half of 2026: read, debug and optimise existing code; junior to mid-level roles on select US teams first | Press, internal document, confirmed by Google | [Business Insider, 7 May 2026](https://www.businessinsider.com/google-job-interview-software-engineers-ai-assistant-coding-2026-5) |
| Google | The new formats spread more widely in 2026 but are still called a pilot; AI fluency is required for all software engineering jobs | Press | [Business Insider, 20 October 2026](https://www.businessinsider.com/google-interview-process-ai-gemini-coding-comprehension-software-engineer-2026-10) |
| Amazon | Recruiter guidelines: candidates who use GenAI tools without explicit permission may be disqualified | Press | [Business Insider, 27 February 2025](https://www.businessinsider.com/amazon-stop-people-using-ai-cheat-job-interviews-2025-2) |
| Amazon | SDE II OA: a 90-minute coding challenge with 2 questions in HackerRank, then about 15 minutes of system design and 10 of work styles; seven days to take it. The university page allows public documentation, logs browser use, ends the session on print screen and asks candidates not to copy and paste | Company pages | [SDE II prep page](https://atoz.amazon/en-us/jobs/hiring-process/online-assessment/software-development-engineer-ii); university page on the same site (amazon.jobs redirected us there) |
| Amazon | Some SDE technical assessments now let candidates work with an interactive AI assistant; roles and countries not stated | Company post | [About Amazon, 22 January 2026](https://www.aboutamazon.com/news/workplace/artificial-intelligence-resume-jobs-hiring-amazon) |
| CodeSignal GCA | 4 questions of varying difficulty in 70 minutes, in any order, coded in the assessment (no outside IDE) | Company help page, read through the search engine's copy (HTTP 403 to our request) | [CodeSignal Knowledge Base](https://support.codesignal.com/hc/en-us/articles/360040370853-What-should-I-expect-when-I-take-the-General-Coding-Assessment-GCA-and-how-is-it-structured) |
| CodeSignal GCA | Scored 200–600 with partial credit per passed test and a bonus per solved task; AI not allowed, not even for syntax; proctoring with camera, microphone, screen and photo ID | Secondary, citing CodeSignal | [Interview Cake, December 2026](https://www.interviewcake.com/codesignal-general-coding-assessment) |
| HackerRank | Secure Mode: full-screen enforcement, tab-switch alerts, copy and paste blocked, one monitor | Company help page | [Secure Mode](https://support.hackerrank.com/articles/2545360734-secure-mode) |
| HackerRank | Proctor Mode: webcam and screen monitoring, screenshots, copy and paste disabled, code similarity, AI plagiarism detection on by default (tests created after July 2025) | Company help page | [Proctor Mode](https://support.hackerrank.com/nl/articles/5663779659-proctor-mode) |
| HackerRank | July 2026: AI interviewer (Chakra), AI-fluency grading from IDE activity, better detection of phones and newer AI tools, gaze detection in limited availability | Company release notes | [July 2026 release notes](https://support.hackerrank.com/articles/8142080826-july-2026-release-notes) |

Consequences: the course's two tracks hold. Unaided, monitored practice (integrity statement, OA rules with no paste and no other tabs) matches Amazon's rule, the GCA rules and HackerRank's modes; the M28 AI-enabled codebase round matches Meta's and Google's formats. The A10 formats need no change: the 90-minute Amazon-style OA with two problems matches the SDE II page, and the 70-minute, four-task CodeSignal format matches the GCA. HackerRank's claim of 93% accuracy in detecting AI use (in the research input) is vendor marketing and was not re-checked.

### 4.6 CheerpJ, TeaVM and Wasm GC on iPhone (item 6)

| Source | Checked | Confirmed or changed |
|---|---|---|
| [CheerpJ changelog](https://cheerpj.com/docs/changelog) | 24 Dec 2026 | Current version 5.1 (21 December 2026), stable Java 25; 5.0 (30 October 2026) added Java 21, a Java 25 preview and the opt-in WasmGC engine. Loader `https://cjrtnc.leaningtech.com/5.1/loader.js` |
| [CheerpJ 5.0 announcement](https://cheerpj.com/cheerpj-5-0-released/) | 24 Dec 2026 | Java 8, 11, 17 and 21 at 5.0, with 25 in preview; every version ships the full JDK, so `javac` runs; WasmGC not ready for production; CheerpJ 6.0 planned for early 2027 |
| [CheerpJ 5: technical release notes](https://labs.leaningtech.com/blog/cheerpj-5.0) | 24 Dec 2026 | `javac` and `jshell` run client-side (shown in the BrowserCode demo); the WasmGC engine needs Chrome or Edge 137, Firefox 153 or Safari 27; an NPM package and a new interface are planned |
| [CheerpJ licensing (documentation)](https://cheerpj.com/docs/licensing) | 24 Dec 2026 | Community licence terms and the CDN origin (section 3); self-hosting means any copy not served from the CheerpJ CDN |
| [CheerpJ licensing and pricing](https://cheerpj.com/licensing/) | 24 Dec 2026 | Small Business £100 per developer per month, self-hosting £5,000 a year extra; Enterprise quoted |
| [CheerpJ technical data sheet](https://cheerpj.com/data-sheets/) | 24 Dec 2026 | Java 21 built from OpenJDK 21.0.14 and Java 25 from 25.0.6; Safari on iOS 15 or later for the standard engine, iOS 27 for WasmGC; servers need HTTP range requests; the page's CSP applies |
| Measurement, `practice/banks/sources/cheerpj/measure.mjs` (loader as above) | 24 Dec 2026 | 16.0 MB on first use; about 10 s for `javac`; works from `file://`; CSP needs measured (section 3) |
| [TeaVM 0.17.0 release notes](https://github.com/konsoletyper/teavm/releases/tag/0.17.0) | 24 Dec 2026 | Published 22 November 2026; the bootstrap compiler (patched `javac` plus TeaVM in one Wasm GC module) now ships from the main repository and runs the playground; Apache 2.0. [Maven Central](https://repo1.maven.org/maven2/org/teavm/teavm-core/maven-metadata.xml) lists 0.17.1 (metadata updated 4 December) |
| [teavm-javac](https://github.com/konsoletyper/teavm-javac) | 24 Dec 2026 | GitHub shows no licence for the repository |
| [TeaVM: Getting started](https://www.teavm.org/docs/intro/getting-started.html) | 24 Dec 2026 | Wasm files cannot load from the local file system; serve them over HTTP |
| [WebKit Features in Safari 18.2](https://webkit.org/blog/16301/webkit-features-in-safari-18-2/) | 24 Dec 2026 | Wasm GC and tail calls in Safari 18.2 (iOS 18.2), December 2024 |
| [WebAssembly feature status](https://webassembly.org/features/) (its data file `features.json`) | 24 Dec 2026 | Safari: Wasm GC 18.2, exception handling with exnref 18.4, JS string builtins 26.2, JS Promise Integration 27 |

### 4.7 JDK internals (item 7)

Each fact was read in the JDK 21 source (`lib/src.zip` of Corretto 21.0.13.1, released 17 November 2026; line numbers below are from that file) and watched in a run of `practice/banks/sources/InternalsCheck.java`, which passes 43 of 43 checks on JDK 21.0.13.1 and on JDK 25.0.5.1. I then read every statement of these facts in the lessons, problem pages, questions and the HashMap explorer.

| Fact | JDK 21 source | Run | Course statements | Verdict |
|---|---|---|---|---|
| `hash = h ^ (h >>> 16)`, index `(n - 1) & hash` | `HashMap.java` 336–339, 636 | A key with hash code 0x10000 lands in bucket 1 of 16, not 0 | `m02-l4.js` 177; `m05-l2.js` 150, 157; `src/content/widgets.js` 133; `src/app/widgets/hashmap.js` | Consistent |
| 16 buckets, load factor 0.75, the 13th entry doubles the table | `HashMap.java` 238, 250, 668, 693–695 | Table allocated at the first put; 16 with 12 entries, 32 after the 13th | `m05-l2.js` 157, 161; `m02-l4.js` 23 | Consistent |
| Treeify when a put adds a 9th node to a bin and the table has at least 64 buckets, otherwise resize; a split half with 6 or fewer nodes becomes a chain | `HashMap.java` 260, 267, 275, 649, 763, 2325, 2334 | 8 keys stay a chain, the 9th makes a tree bin; a default map resizes 16 → 32 → 64 first; after a split a half with 2 nodes is a chain and a half with 7 stays a tree | `m05-l2.js` 35, 58, 157, 161; `m05/module.js` 142, 284; `m02-l4.js` 23, 177; `P0706.js` 54; `hashmap.js` | Consistent, except `m05-l2.js` 152 (correction 2) |
| `ArrayList`: 10 slots at the first add, then old + old / 2 | `ArrayList.java` 118, 231–240 | Capacities 0, 10, 15, 22, 33, 49, 73, 109 | `m02-l4.js` 21, 35, 104, 185; `m03-l4.js` 23, 85; `m03/module.js` 184 | Consistent |
| `ArrayDeque`: 17 slots for 16 items, then 2c + 2 below 64 slots and +50% from 64 | `ArrayDeque.java` 144, 181 | Capacities 17, 36, 74, 111, 166 | `m11-l1.js` 26, 175; `m11/module.js` 128; `questions/internals.js` 204 | Consistent |
| `PriorityQueue`: 11 slots, the same growth rule, Floyd's O(n) heapify in the collection constructor, `remove(Object)` scans then sifts down or up | `PriorityQueue.java` 93, 291–298, 323–331, 720–735 | Capacities 11, 24, 50, 102, 153; `new PriorityQueue<>(List.of(5, 1, 4, 2, 3))` prints `[1, 2, 4, 5, 3]` | `m12-l1.js` 30–33, 80; `m12/module.js` 177, 267; `m02-l4.js` 178; `questions/internals.js` 226 | Consistent |
| Primitive sort: Dual-Pivot Quicksort version 2018.08.18 (since JDK 14): insertion sort below 44, mixed insertion sort below 65 plus depth, run merging, two pivots or a three-way split, heap sort after 64 levels; counting sort for `byte[]` over 64 and `char[]`/`short[]` over 1750 | `DualPivotQuicksort.java` 31–50, 61, 66, 106, 111, 116, 121, 211–213; `Arrays.java` 94 ("O(n log(n)) performance on all data sets"), 99–101 | Source check only | `m07-l2.js` 22–37, 44–50, 126, 134, 153–154, 223; `m07/module.js` 293; `m07-l1.js` 111, 115; `m02-l4.js` 67, 179; `m06-l2.js` 94 | Consistent (add the CSES note, item 6 of section 2) |
| JDK-8226297 | Commit [de54eb1](https://github.com/openjdk/jdk/commit/de54eb15130848d4efc266891e41b978f444f9f3): 12 November 2019, first in JDK 14; the [JDK 11 sort](https://raw.githubusercontent.com/openjdk/jdk11u/master/src/java.base/share/classes/java/util/DualPivotQuicksort.java) (2011.02.11) has no heap sort or depth limit; the [Java 7 generator post](https://codeforces.com/blog/entry/4827) dates from 4 July 2012 | n/a | `m07-l2.js` 37, 143, 154 | Consistent |
| Object sort: TimSort, stable by specification, n − 1 comparisons on sorted or strictly descending input, `MIN_MERGE` 32, `MIN_GALLOP` 7, at most n / 2 temporary references | `Arrays.java` 770, 1038–1043; `TimSort.java` 80, 96, 112, 153, 180–182, 929 | 99,999 comparisons for 100,000 sorted values and for 100,000 descending values | `m07-l2.js` 24, 85–91, 118, 184; `m02-l4.js` 68; `m04-l4.js` 119 | Consistent |
| `Integer` cache −128 to 127, upper bound raisable with `-XX:AutoBoxCacheMax` | `Integer.java` 997–1021, 1081 | `127 == 127` true, `128 == 128` false for boxed values | `m02-l4.js` 28, 180; `m05-l2.js` 108, 147; `m05/module.js` 287 | Consistent |
| `StringBuilder`: 16, then 2c + 2 | `AbstractStringBuilder.java`, `newCapacity` | Capacities 16, 34, 70, 142 | `m03-l4.js` 23, 79 | Consistent |
| The stack size asked for in `new Thread(…, stackSize)` may be ignored | `Thread.java` 1354 | n/a | `m02-l6.js` 37; `m04-l1.js` 114 | Consistent |

### 4.8 Visualisers to link (item 8)

| Source | Checked | Confirmed or changed |
|---|---|---|
| [Python Tutor: Java visualizer new features in 2026](https://pythontutor.com/articles/java-visualizer-new-features-2026.html) | 24 Dec 2026 | Runs Java 25 and draws collections, 2-D arrays and wrapper objects, with Scanner input. Programs cannot start threads, so the course harnesses (which time each test on a thread) do not run there; `m01-l2.js` line 169 rightly offers it for small programs |
| [VisuAlgo](https://visualgo.net/en) | 24 Dec 2026 | visualgo.net is the official site; [visualgo.org](https://visualgo.org/) is an unrelated site using the name. Link only visualgo.net |
| [USFCA Data Structure Visualizations](https://www.cs.usfca.edu/~galles/visualization/Algorithms.html) and [its about page](https://www.cs.usfca.edu/~galles/visualizations/) | 24 Dec 2026 | David Galles's HTML5 animations run on iPhone and iPad; the code is under the FreeBSD licence |
| [Hello Algo licence](https://github.com/krahets/hello-algo/blob/main/LICENSE) | 24 Dec 2026 | CC BY-NC-SA 4.0, so link to hello-algo.com/en and copy no images. The site itself answered our requests with HTTP 429 (too many requests) |

### 4.9 and 4.10 (items 9 and 10)

The numbers on the "When stuck" page against the papers (item 9) are checked by the Reference and method bank in `src/content/method.js`, which gives each paper's DOI; they are not repeated on this page. The 90-day guide's export format (item 10) belongs to the importer in `src/app/screens/settings.js`.

### 4.11 JUnit (item 11)

| Source | Checked | Confirmed or changed |
|---|---|---|
| [Maven Central: junit-jupiter versions](https://repo1.maven.org/maven2/org/junit/jupiter/junit-jupiter/maven-metadata.xml) | 24 Dec 2026 | JUnit 6 is the current major version: 6.1.3 is the newest release, 6.2.0-M1 a milestone (metadata updated 27 November 2026). `labs/projects/p1/pom.xml` uses 6.1.3: correct |
| [JUnit 6.0.0 release notes](https://docs.junit.org/6.0.0/release-notes/) | 24 Dec 2026 | Released 30 September 2025 with a Java 17 baseline; Surefire and Failsafe older than 3.0.0 are no longer supported |

### 4.12 Source-launcher behaviour (item 12)

[JEP 330](https://openjdk.org/jeps/330) (JDK 11): the launcher runs the first top-level class in the file, which must declare `main`. [JEP 458](https://openjdk.org/jeps/458) (JDK 22) keeps that rule and adds a fallback to the class named after the file. Both checked on 24 December 2026. `practice/banks/sources/launcher/check-launcher.sh` ran two files with five JDKs on the build machine (Linux):

| JDK | `LaunchFirst.java` (main in the first class) | `LaunchSecond.java` (main only in the class named after the file) |
|---|---|---|
| 17.0.2 | `error: invalid value for --source option: 21` | the same error |
| 21.0.13.1 (Corretto) | runs | `error: can't find main(String[]) method in class: Station` |
| 22.0.2, 24.0.2, 25.0.5.1 | runs | runs |

So the harness layout (main class first) works on every JDK from 21 on, and the course's "JDK 21 or newer" requirement is needed: JDK 17 rejects `--source 21`.

Already verified locally, recorded here from `generated/java/*.json`: between 23:45 UTC on 23 December and 13:31 UTC on 24 December 2026, all 237 problems ran with `java --source 21` on OpenJDK 21.0.13.1 (Corretto) with no errors, and all 28 judge-style packages passed through `run-tests.sh` and through `run-tests.ps1` under PowerShell 7.7.1 on Linux. Not verified here: Windows, WSL and macOS, and Windows PowerShell 5.1, which the course's command (`powershell -ExecutionPolicy Bypass -File run-tests.ps1`) starts on Windows. A read-through of `practice/harness/run-tests.ps1.tpl` found no PowerShell 7-only syntax, but it has not been run under 5.1.

## 5. The interview lists against the course's tiers

`practice/banks/sources/lists/compare-lists.mjs` compares four lists (snapshots beside it, taken on 24 December 2026) with the 237 core pages and 329 extras:

| List | Core pages | Extras | Not in the course | Course tiers of the covered problems |
|---|---|---|---|---|
| Blind 75 | 51 | 17 | 7 (6 premium-only) | Tier 1 74%, Tier 2 25%, Tier 3 1% |
| NeetCode 150 | 100 | 39 | 11 (7 premium-only) | 67%, 30%, 2%, Tier 4 1% |
| Top Interview 150 | 71 | 66 | 13 (all free) | 76%, 21%, 3% |
| Grind 169 | 93 | 55 | 21 (12 premium-only) | 77%, 22%, 1% |

The lists support the tiers: two thirds to three quarters of the covered problems are Tier 1 and almost all the rest Tier 2. The Tier 3 and 4 problems in them are 124 Binary Tree Maximum Path Sum (in all four lists), 312 Burst Balloons, 1584 Min Cost to Connect All Points and 332 Reconstruct Itinerary (Tier 4) in NeetCode 150, 28, 172 and 274 in the Top Interview 150, and 528 in Grind 169. One outlier is worth a flag: Binary Tree Maximum Path Sum is tree DP (Tier 3 by pattern) yet appears in all four lists, so the lead may want to mark it as a must-do in M23.

Free problems on these lists that the course does not have, as candidates for extras: 190 Reverse Bits (all four lists), 66 Plus One, 355 Design Twitter and 2013 Detect Squares (NeetCode 150); 12 Integer to Roman, 58 Length of Last Word, 30 Substring with Concatenation of All Words, 228 Summary Ranges, 117 Populating Next Right Pointers in Each Node II, 637 Average of Levels in Binary Tree, 433 Minimum Genetic Mutation, 427 Construct Quad Tree, 67 Add Binary, 9 Palindrome Number and 149 Max Points on a Line (Top Interview 150); 735 Asteroid Collision, 895 Maximum Frequency Stack, 336 Palindrome Pairs, 278 First Bad Version, 815 Bus Routes and 692 Top K Frequent Words (Grind 169). The premium-only ones (252, 253, 261, 269, 271, 285, 286, 323, 362, 588, 759, 1197, 1730) stay out, as A13 requires.

## 6. Programs that rerun these checks

Run from the repository root.

| Program | What it checks | Last result (24 Dec 2026) |
|---|---|---|
| `java --add-opens java.base/java.util=ALL-UNNAMED --source 21 practice/banks/sources/InternalsCheck.java` | The JDK facts of section 4.7, by reflection on a running JDK and in its `src.zip` | 43 of 43 on JDK 21.0.13.1 and on 25.0.5.1 |
| `bash practice/banks/sources/launcher/check-launcher.sh [JDK homes]` | Section 4.12 | As in the table |
| `bash practice/banks/sources/cses-java11/check-java11.sh` | CSES solutions at `--release 11`; a record fails at 11 | 15 compile, 0 fail; the record fails as expected |
| `node practice/banks/sources/lists/compare-lists.mjs` | Section 5 | As in the table |
| `node practice/banks/sources/cheerpj/measure.mjs` (needs internet) | Section 3 | As in the table; results in `.work/sources-bank/cheerpj-run/results.json` |

## 7. Limits of this check

- No Windows, WSL or macOS machine was available, and Playwright's WebKit could not start here (missing system libraries), so the Safari and iPhone statements come from the vendors' documentation, not from runs.
- Some official pages refused direct requests: LeetCode's help page and CodeSignal's knowledge base answered HTTP 403 and were read through the search engine's copy, amazon.jobs redirected to atoz.amazon, and hello-algo.com answered HTTP 429. Each case is marked where it is used.
- Interview formats come from press reports, company pages and candidate reports; companies change them without notice, so the dates matter more than the details.
