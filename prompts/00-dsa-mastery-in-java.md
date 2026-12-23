# 00 · DSA Mastery in Java

> **What this is:** A complete prompt for an AI coding agent. The agent builds `dsa-mastery-java-course.html`, the flagship of this pack: a standalone, offline DSA course app in Java with pattern lessons, prediction-first visualisers, at least 220 worked problem pages, a hint ladder, spaced retries, a personal defect log, weekly mixed sets, online-assessment simulations, scored mock interviews and saved progress. It runs every day, side by side with one skill course.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/00-dsa-mastery-in-java.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `dsa-mastery-java-course.html` on a new branch, `dsa-mastery-java-course` |
| **Length** | 175 module sessions of about 60 minutes plus two Saturday sessions every week (a mixed set, mock or OA simulation, then retry and repair): about 29 weeks at the Standard pace of 8 sessions a week, then a lighter maintenance mode |
| **Track** | Daily, alongside every other course (flagship) |
| **Why it pays** | Coding rounds are the gate to product-company pay: Levels.fyi's India software-engineer median is ₹30.7 LPA against Glassdoor's ₹7.5 LPA all-employer average (2026), and Amazon starts its SDE process with an online coding assessment. Sources: [Levels.fyi India](https://www.levels.fyi/t/software-engineer/locations/india), [Glassdoor India](https://www.glassdoor.co.in/Salaries/software-engineer-salary-SRCH_KO0,17.htm), [Amazon SDE II prep](https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are three people at once. First, a senior software engineer who has passed and conducted coding interviews at Big Tech and Indian product companies, and who writes clean, tested Java. Second, a competitive programmer who knows the algorithms behind the interview patterns, can prove why they work, and knows where the edge cases hide. Third, a learning designer who builds practice around what research shows works: retrieval, spacing, interleaving, worked examples that fade, prediction before every reveal, and honest feedback. You care more about the learner being able to solve an unseen problem in six months than about how many problems he ticks off this week.

### A2. What you are building

"DSA Mastery in Java" is the learner's daily data structures and algorithms course. It runs every day, side by side with whichever skill course he is taking from this pack, and it takes him from shaky fundamentals to the point where an unseen medium problem in a familiar pattern is routine (about 25–30 minutes, clean Java, tested, explained aloud) and a hard problem is a fair fight. Understanding is the goal: for every pattern he can say when it applies, why it is correct, what it costs, and what breaks it. The app combines pattern lessons with prediction-first visualisers, a problem bank with full worked problem pages, a hint ladder, spaced retries from a blank editor, a personal defect log that turns his own bugs into drills, weekly mixed sets that hide the pattern, online-assessment simulations and scored mock interviews. After the last module session it switches to a maintenance mode that keeps his skills from decaying while he works through other courses.

| Item | Value |
|---|---|
| Output file | `dsa-mastery-java-course.html` |
| Storage key | `dsa-mastery:v1` (code drafts in IndexedDB, see A7) |
| Branch name | `dsa-mastery-java-course` |
| Course length | 175 module sessions, plus one weekly session (mixed set, mock or OA simulation) and one retry-and-repair session in every week of the plan: about 233 sessions of about 60 minutes at the Standard pace |
| Standard pace | 8 sessions a week (module sessions on weekdays and Sunday; the weekly session and the retry-and-repair session on Saturday), so about 29 weeks |

### A3. Who it is for

Purvam Prajapati is a software engineer at TCS in India (B.Tech in Computer Science, currently in a technical training role). He is comfortable with Java and SQL/PL-SQL, knows basic Python, and has done academic machine-learning and computer-vision work. He wants a product-company engineering role in India in 2027, then possibly Europe (Netherlands, Germany, Ireland) or a Big Tech internal transfer. DSA is the area he is focusing on most. He studies on weekday evenings and weekends alongside a full-time job and one skill course from this pack at a time, so a DSA session must fit in about 60 minutes. Main machine: a Windows laptop (WSL 2 available); phone: iPhone.

**Continuity with his current guide.** Since 13 December 2026 he has been following "DSA in 90 Days · Java and interview guide", a single-file app on the `dsa-90-day-guide` branch of the `purvammm/Action-Plan` repository. This new course replaces it as his daily DSA app and goes much further. Keep the habits that guide built, because they work and he is used to them:

- The time ladder for an attempt: hint 1 at about 20 minutes, hint 2 at about 28, the key idea at about 33, the full solution at 40, and a hard cap of 60 minutes.
- Six questions before coding: the contract, the constraints and the target complexity, one example solved by hand, the brute force and its cost, the bottleneck, and the invariant together with the input that would break it.
- Retries from a blank editor on later days (that guide used +1, +3, +7 and +14 days), insight cards (trigger in the statement, technique, invariant, trap) and a defect log with fixed categories.
- Its "lessons from your own attempts" format: a real bug from his own code (for example the binary search midpoint line `int mid = left = (right - left) / 2;` that made LeetCode 34 loop forever), replayed step by step with predictions until the first wrong state appears.

If you can read that guide's source, support importing its backup file so that his solved problems, attempt log, retries and mock scores carry over. At the time of writing its localStorage key was `dsa90.v1` and its export looked like `{ app: "dsa90", version, exported, data: { settings, days, problems, log, skills, mocks, ... } }`; read the real format from the source before relying on this, map its LeetCode problem IDs onto this course's IDs, and show a summary before importing. If you cannot read it, skip the importer and say so in the README.

**What helps:** he already writes Java, knows OOP, and has started the method above. **Expected gaps:** loop bounds and index ownership, binary search termination, recursion and backtracking, choosing a technique when the pattern is not named, DP state design, graph modelling, proofs of correctness, Java pitfalls (boxing, overflow, `Integer` with `==`), speed on mediums, and thinking aloud while being watched.

**Assumptions:** JDK 21 or newer installed in WSL or on Windows (setup in A7); a free LeetCode account; optional free accounts on CSES, Codeforces and AtCoder. **Budget:** free tools only. LeetCode Premium is not required; never assign a premium-only problem without a free alternative.

**Side-by-side routine.** Show this on the Welcome screen and in Settings:

| Day | DSA (this course) | Skill course (from the pack) |
|---|---|---|
| Monday to Friday | 1 module session (about 60 minutes), ideally before the skill session | 1 session |
| Saturday | About 2 hours: the weekly session (a mixed set, mock or OA simulation, 60–90 minutes), then retry and repair in the remaining time | 2 sessions |
| Sunday | 1 module session | 2 sessions |

Settings lets him change the DSA pace, choose a "quiet week" (Light pace for exams, travel or project crunch), and set an interview date. When an interview date is set, the plan switches the last 3–6 weeks before it to interview mode: more mocks, OA simulations, mixed sets and revision, fewer new topics.

### A4. Job-ready outcomes

By the end, the learner can:

1. Read a problem's constraints and state the target complexity and the techniques that fit it, within two minutes.
2. Recognise the pattern behind an unseen problem from its statement cues, including problems that look like one pattern but need another (for example a "subarray sum" problem with negative numbers, where a sliding window fails and prefix sums with a hash map work).
3. Write the Java template for every Tier 1 and Tier 2 pattern (A6) from a blank editor in under 10 minutes, correct on edge cases.
4. State and use loop invariants, and give a short correctness argument for each solution: an invariant, an induction, an exchange argument for greedy choices, or optimal substructure for DP.
5. Derive time and space complexity, including recurrences, amortised costs and recursion stack space, and say what the Java collections he uses cost.
6. Design DP solutions from scratch with a fixed method (state in words, transition, base cases, evaluation order, answer location, then space reduction), not from memorised tables.
7. Model a problem as a graph (explicit, grid or state space) and choose between BFS, 0-1 BFS, Dijkstra, Bellman–Ford, topological order, union-find and minimum spanning trees with reasons.
8. Implement the core structures himself (dynamic array, hash map, heap, deque, BST, trie, union-find, Fenwick tree, segment tree, LRU cache) and explain how their JDK counterparts work.
9. Test his own code before running it: pick edge cases deliberately, write a brute-force oracle, and stress-test on random inputs.
10. Solve a familiar-pattern medium in 25–30 minutes and an unfamiliar medium in about 40, and pass a timed online assessment of 2–4 problems under real conditions.
11. Run a 45-minute interview round the way interviewers score it: clarify, give examples, state the brute force, improve it, code, test aloud and analyse, staying calm while observed.
12. Read, debug and extend unfamiliar Java code, and judge suggestions from an AI assistant critically, for the AI-enabled interview formats that some companies started using in 2025–2026.

**Target interviews:** SDE-1 and SDE-2 coding rounds and online assessments at Indian product companies and start-ups (for example Flipkart, Swiggy, Razorpay, PhonePe, CRED, Meesho, Zepto), Big Tech offices in India (Google, Microsoft, Amazon, Atlassian, Uber), global capability centres in Bengaluru, Hyderabad and Pune, and European employers (for example Booking.com, Adyen, Zalando).

**What interviewers score** (consistent across published rubrics and candidate reports): understanding the problem and asking clarifying questions; the approach, its complexity and its trade-offs; correct, readable code; testing and debugging, with edge cases chosen before running; and communication while coding. Time to a working solution matters in every format. In India the DSA rounds usually filter and a machine-coding or low-level design round often decides; that round belongs to the System Design course, so this course aims to make mediums fast enough that the learner arrives at those rounds with time and energy to spare.

### A5. Course shape

| Phase | Module sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 0. Foundations | 21 (M1–M4) | The practice method, tracing, testing, thinking aloud, Java for DSA (including everyday bit operations), complexity, recursion | A 20-minute test (tracing, complexity, Java pitfalls) and one timed easy-medium problem with a short write-up |
| 1. Arrays, strings and searching | 38 (M5–M9) | In-place arrays, hashing, prefix sums, two pointers, sliding windows, sorting, binary search, strings | Two unnamed easy-medium problems in 40 minutes and two templates from a blank editor |
| 2. Linear structures | 26 (M10–M13) | Linked lists, stacks and queues, monotonic stack and deque, heaps, intervals and sweep lines | Two timed problems and a deque or heap built from scratch with tests |
| 3. Trees and search | 24 (M14–M17) | Binary trees, BSTs and ordered sets, tries, backtracking | Two timed problems (tree recursion, backtracking) and a hand trace that explains a recursion's return value |
| 4. Graphs | 21 (M18–M20) | Modelling, traversal, grids, state spaces, union-find, topological order, shortest paths, spanning trees | Two timed problems and a justified choice of shortest-path algorithm for five scenarios |
| 5. Greedy and dynamic programming | 23 (M21–M23) | Greedy proofs, DP as state design, from 1-D to bitmask, digit and game DP | One DP designed from scratch, one timed greedy or backtracking problem, and a recorded explanation |
| 6. Advanced topics and interview mode | 22 (M24–M28) | Range-query structures, advanced graphs, bit tricks, maths, string matching, randomisation, design problems, unfamiliar code | The final OA simulation and the final mock interview scored on the rubric |

**Weekly sessions.** Every calendar week of the plan contains one weekly session and one retry-and-repair session, both on Saturday by default (the learner can move them). The other sessions of the week are module sessions. The weekly session interleaves earlier patterns without naming them, because choosing the technique is the skill interviews test:

- Until half of the module sessions are done: a timed mixed set of 2–3 problems from everything covered so far (45–55 minutes), then a debrief that sorts each miss into a defect category.
- After that midpoint: rotate a mock interview (about 70 minutes with the warm-up and scoring), an OA simulation (70 or 90 minutes) and a mixed set, in the order mock, OA simulation, mock, mixed set. At the Standard pace the second half then holds at least 6 mocks and 4 OA simulations; at the Intensive pace any that do not fit are scheduled in the first weeks of maintenance mode.
- Every weekly session starts with a 5-minute "statement to pattern" drill: 8 short statements, name the pattern and the target complexity for each.

The retry-and-repair session uses the rest of Saturday's two hours (at least 30 minutes, usually 60): due code retries first, then one fresh variant of a missed pattern or a tracing drill from the learner's top defect category.

**Session types** (each about 60 minutes; the Session screen shows the steps and the clock):

| Type | Structure |
|---|---|
| Review block (start of every session) | Up to 10 minutes: due flashcards, then due idea retries (A11). Anything left over waits for the next session; nothing is dropped silently |
| Pattern lesson | 10 min review block; 25 min lesson with a prediction-first visualiser and a trace task; 10 min Parsons or fill-the-blank version of the template; 15 min first problem (guided, with a worked start, in Phases 0–2; from Phase 3, an unguided warm-up problem with a 15-minute cap and one hint at 10 minutes) |
| Practice | 10 min review block; up to 40 min for one problem on the time ladder; 10 min debrief (log, defect category, insight card, a two-minute explanation aloud). On weekdays the attempt ends at 40 minutes, when the solution protocol takes over; the 60-minute hard cap applies to weekend sessions. From Phase 2, some practice sessions use two shorter problems instead |
| Retry and repair (Saturday) | Due code retries from a blank editor (about 12–15 minutes each; Tier 1–2 and oldest first), then a fresh variant or a "find the bug" drill |
| Weekly session, OA simulation, mock | As described above and in A10 |
| Checkpoint | A timed test of about 60 minutes (problems, blank-editor templates or a hand trace, and a short recorded explanation); passing it completes the phase |

**Paces** (every pace keeps the two Saturday sessions; the rest are module sessions): Light, 6 sessions a week, about 44 weeks; Standard, 8 a week, about 29 weeks; Intensive, 12 a week, about 18 weeks.

**Placement.** He has already done part of the 90-day guide, so every module from M1 to M9 offers "I already know this: test me" (a 20-minute check: one trace, one template from a blank editor, one timed problem). Passing marks the module's lessons as tested out; its problems stay in the bank and its patterns still appear in mixed sets.

**Maintenance mode (after the last module session).** The app keeps running: daily due retries and cards, one weekly mixed set or mock, and fresh problems from the extra bank chosen by his weakest patterns and top defect categories, at a default of 3 sessions a week. This protects what he learned while he works through other courses.

### A6. Syllabus

The syllabus has 28 modules in 7 phases. Module headings count lesson, practice, diagnostic, assessment and checkpoint sessions; the weekly and retry-and-repair sessions in A5 come on top. In this course, practice sessions take the place of labs. Problem numbers refer to LeetCode unless another site is named (CSES, AtCoder, Codeforces). Link every problem and paraphrase its contract in your own words; never copy a statement.

#### What every pattern lesson contains

On top of the lesson anatomy in Part B (B4), every lesson that teaches a pattern or a data structure covers these points. A lesson is not finished until each one is present.

1. **Recognition cues:** the phrases and constraints in a statement that point to this pattern, and the anti-cues ("not when …") that point elsewhere.
2. **The idea in one sentence and the invariant:** what stays true after every step, written as a code comment the learner would put above the loop.
3. **Why it is correct:** a short argument (loop invariant with initialisation, maintenance and termination; induction; an exchange argument; the cut property; optimal substructure). No hand-waving such as "obviously".
4. **What it costs:** time and space derived step by step, including amortised cost and recursion stack space where relevant, plus the cost of each Java collection call used.
5. **The Java template:** Java 21 language level, commented with the invariant, and a note on what usually varies between problems.
6. **A prediction-first trace:** run the matching visualiser (A8) on a small input; the learner predicts each step before it happens, then fills a trace table for a second input without the visualiser.
7. **A completion task:** a Parsons problem or a fill-the-blank version of the template whose distractors are realistic bugs (`<=` for `<`, a missing `left++`, `int` where `long` is needed, marking visited too late).
8. **A problem ladder:** warm-up, core and stretch problems, plus one disguised variant whose statement hides the pattern, with links to deeper practice on CSES, AtCoder or Codeforces.
9. **Common bugs with separating tests:** each bug comes with an input that a buggy version fails and the correct version passes. Verify every separating test by running both versions.
10. **What-if questions:** change one constraint (negative numbers, duplicates, a stream instead of an array, k very large) and say what breaks and what replaces the pattern.
11. **A look-alike contrast:** the pattern most often confused with this one, and the cue that tells them apart (sliding window versus prefix sums with a hash map; BFS versus Dijkstra; greedy versus DP; backtracking versus DP).
12. **In production:** where the structure or algorithm runs in real systems (hash maps in caches, heaps in schedulers, tries in autocomplete, topological order in build tools, union-find in clustering, B-trees in databases), so that the learner can connect DSA to the engineering in his other courses.
13. **Say this in the interview:** a 60–90 second explanation of the approach, its invariant and its complexity (for these lessons this replaces the 30–45 second answer in B4), plus two likely follow-up questions.
14. **Cards:** 3–5 flashcards (a cue to the pattern, the invariant, the complexity, a Java pitfall) that join the review deck when the lesson is completed.

#### What every problem page contains

The problem bank has at least 220 core problems with full pages, at least 30 of which are original problems written for this course (with full test data, for OA simulations, checkpoints and disguised variants), plus at least 250 extra problems with a link, pattern and tier tags, a difficulty, and a two-level hint. Every core page has:

1. **Header:** source and link, difficulty, tier, estimated minutes, a "seen before?" toggle and the pattern label, hidden while the problem is part of a mixed set or OA simulation.
2. **Contract:** a paraphrase of what to return and what counts as valid, plus the clarifying questions an interviewer expects (empty input, duplicates, negatives, ties, exactly one answer).
3. **Constraints to target complexity:** the constraint line and what it allows, using the table from M3.
4. **Hand example gate:** the learner works one example by hand and types the expected output before the hints and the solution become available.
5. **The six questions:** a text box for each, labelled with its problem-solving stage; answers are saved with the attempt.
6. **Attempt timer and hint ladder:** hint 1 (a direction) at 20 minutes, hint 2 (the key invariant or state) at 28, the key idea at 33 and the full solution at 40, with a hard cap at 60. At each hint, a one-tap question "Which stage am I stuck in?" is logged. Hints never appear early unless the learner asks, and asking is logged as a hint level.
7. **Solution, revealed one step at a time:** the approach under subgoal labels ("set up the window", "expand", "shrink until valid", "record the answer"); the Java code; the correctness argument; the complexity derivation; a trace table recorded from a real run; the common wrong versions and their separating tests; variations; and the explain-aloud script.
8. **Run it locally:** a downloadable single-file harness (A7) with visible and hidden tests, and the checked result line.
9. **Debrief form:** minutes, hint level reached, outcome (clean, hinted, read the solution, failed), defect category, the stuck stage, and an insight card. Saving schedules the retries.
10. **Notes and code draft:** saved automatically; the code draft lives in IndexedDB (A7).

#### Pattern tiers

Weight practice by how often patterns appear in interviews (the tiers are a judgement based on the composition of the widely used lists such as Blind 75, NeetCode 150 and LeetCode Top Interview 150, and on candidate reports; check them at build time):

| Tier | Patterns | How deep |
|---|---|---|
| 1. Very common | Hashing and counting; two pointers; sliding windows; prefix sums and difference arrays; sorting with comparators; binary search on an index and on the answer; stacks and monotonic stacks; linked-list surgery; tree DFS and BFS; BST invariants; heaps and top-k; intervals; grid and graph BFS/DFS; backtracking for subsets and permutations; 1-D DP; small designs such as an LRU cache | Fluency: template from memory, mediums in 25–30 minutes |
| 2. Common | Topological sort; union-find; Dijkstra and BFS over expanded states; grid DP; string DP; knapsack; LIS in O(n log n); tries; greedy with exchange arguments; monotonic deque; bit-manipulation basics; matrix manipulation; quickselect; multi-source BFS | Solid: solve unseen mediums in about 40 minutes |
| 3. Occasional | Interval DP; tree DP; bitmask DP; Fenwick and segment trees; KMP, Z-function and rolling hashes; minimum spanning trees; 0-1 BFS; Bellman–Ford; sweep lines; randomisation; number theory; meet in the middle | Working knowledge: recognise and implement with the template |
| 4. Rare but asked at top companies | Strongly connected components; bridges and articulation points; digit DP; DP optimisations; suffix structures; flows and matching; Manacher; square-root decomposition | Awareness: "Go deeper" pages and links to CSES and CP-Algorithms |

Suggested share of practice volume: arrays, strings, hashing, two pointers, windows and prefix sums about 25%; trees, BSTs and tries about 15%; graphs about 13%; DP about 17%; linked lists, stacks, queues and heaps about 13%; binary search, intervals and greedy about 10%; backtracking about 5%; bits and maths about 2%.

#### M1 · How to practise, trace, test and explain (5 sessions)

The method comes first, because it decides whether the rest of the course builds skill or only familiarity. Four lessons and a baseline diagnostic.

- 1.1 The practice method and why it works: the problem-solving stages named explicitly (reinterpret the prompt, look for related problems, search for an approach, evaluate it, implement, evaluate the implementation), the six questions mapped onto them, the time ladder and hint levels, retries from a blank editor, insight cards and the defect log; why rereading and watching solution videos feel productive but build recognition rather than recall; the integrity rule (no AI assistants in practice, OAs or mocks, except the explicit simulation in M28)
- 1.2 Reading and tracing code: trace tables for loops, predicting output, a mental model of Java execution (stack frames, heap objects, references, aliasing such as `int[] b = a`), tracing before writing; the learner's own LeetCode 34 midpoint bug as the first "lesson from my bug"
- 1.3 Testing your own code: the edge-case checklist (empty, one element, two elements, duplicates, all equal, negatives, zero, maximum values and overflow, sorted and reverse-sorted input), writing expected outputs before running, brute-force oracles, random stress testing, assertions, and the local harness from A7
- 1.4 Explaining while you code: the interview protocol (clarify, examples, brute force, improve, code, test aloud, complexity), a think-aloud script with phrases for each step, taking hints gracefully, recovering from a mistake, and why being watched lowers performance and how practising under mild observation (recording yourself, a friend watching) reduces the effect
- Diagnostic: one tracing task, then an easy and an easy-medium problem on the time ladder, all logged with defect categories; the results seed the first retry queue and the weakest-pattern list

#### M2 · Java for DSA (6 sessions)

The Java knowledge that decides whether a correct idea becomes accepted code. Six lessons.

- 2.1 Numbers that bite: `int` and `long` ranges, overflow in sums, products and `(lo + hi) / 2`, `Math.addExact` in tests, integer division and rounding, `%` with negative numbers and `Math.floorMod`, `char` arithmetic (`c - 'a'`), `Integer.MAX_VALUE` as a sentinel and how adding to it overflows
- 2.2 Bits for everyday code: two's complement, masks and shifts (`>>` versus `>>>`), testing, setting and clearing a bit, `x & (x - 1)` and the lowest set bit, `Integer.bitCount`, subsets of a small set as an `int` mask, and XOR tricks; enough for tries over bits, Fenwick trees, N-Queens masks and bitmask DP later
- 2.3 Arrays and strings in memory: primitive versus object arrays and their default values, `Arrays.fill`, `copyOf` and shallow `clone`, 2-D arrays as arrays of arrays, `String` immutability, `StringBuilder`, `toCharArray`, why `+=` in a loop is quadratic, the cost of `substring`
- 2.4 Collections and what they cost: `ArrayList` and amortised growth, `ArrayDeque` instead of `Stack` and `LinkedList`, `HashMap` and `HashSet`, `LinkedHashMap`, `TreeMap` and `TreeSet` (`floorKey`, `ceilingKey`, `headMap`, `pollFirst`), `PriorityQueue` with comparators; the cost of boxing; the `Integer` cache and `==` (`map.get(a) == map.get(b)` works for small values and fails for large ones); `list.remove(int)` versus `remove(Object)`; comparator subtraction overflow; mutating a key after insertion; a cost table for every operation used in the course
- 2.5 Clean interview Java: records for pairs and states (`record Cell(int r, int c) {}`) as hash keys, helper methods, naming, early returns, `var` where it helps, sequenced collections (`getFirst`, `getLast`, `reversed`), pattern-matching `switch`; all course code at the Java 21 language level, with Java 25 conveniences (compact source files, instance `main`, `IO.println`) labelled "local only"
- 2.6 Judge-style programs: `BufferedReader` with `StringTokenizer` and a byte-buffer reader, `PrintWriter` or one `StringBuilder` for output, reading until end of input, multiple test cases, why `Scanner` times out on large inputs; deep recursion and `StackOverflowError`, iterative rewrites, and running the solution on a thread with a larger stack where a judge allows it

#### M3 · Complexity you can derive (5 sessions)

Complexity is a reasoning tool for choosing an approach, not a label added at the end. Four lessons and one practice session.

- 3.1 Counting work: operations as a function of input size, Big O, Θ and Ω, dominant terms, best, worst and average cases, why constants matter in practice but not in the notation
- 3.2 Constraints to target complexity: the table (n ≤ 10 allows n!, n ≤ 20 allows 2ⁿ, n ≤ 500 allows n³, n ≤ 5,000 allows n², n up to about 10⁶ needs n log n or n, larger needs log n or O(1)), roughly how many simple operations Java manages per second on a judge, reading value ranges for `long` and modulo hints
- 3.3 Recurrences: recursion trees, the common shapes (T(n) = 2T(n/2) + n, T(n) = T(n − 1) + n, T(n) = 2T(n − 1)), a lite master theorem, and the cost of memoised recursion as states times transitions
- 3.4 Amortised and space analysis: dynamic-array doubling with the aggregate and potential methods, why a monotonic stack and a two-pointer scan are O(n) overall, recursion stack space, hidden copies (`substring`, `clone`, sorting a copy) and output size
- Practice: derive the complexity of 10 short Java snippets, predict how each scales, compare with timings recorded from real runs at growing n, then solve one problem chosen for its constraints

#### M4 · Recursion, the call stack and induction (5 sessions)

Recursion underpins trees, backtracking, divide and conquer and DP, so it gets its own module. Four lessons and the Phase 0 checkpoint.

- 4.1 The call stack: frames, parameters, local variables and return values, watched in the recursion visualiser; base cases and the "smallest input" question
- 4.2 Trusting the recursion: induction as the reason recursion works, defining exactly what a call returns, accumulator parameters versus returned values, designing helper signatures
- 4.3 Recursion trees: counting calls, overlapping subproblems and a first look at memoisation (Fibonacci and grid paths), why memoised recursion and tabulation have the same time complexity, and where their space use differs
- 4.4 Divide and conquer: merge sort with its invariant and proof, counting inversions during the merge (493 Reverse Pairs as the stretch), fast exponentiation (50), the shape of quickselect
- Checkpoint: a 20-minute Phase 0 test (tracing, complexity derivation, Java pitfalls), then one timed easy-medium problem (30 minutes) and a 10-minute write-up: the six questions, the invariant, the complexity, and tests chosen before running

#### M5 · Arrays in place, hashing and prefix sums (8 sessions)

The most common interview material; the learner must get index ownership right and always say what the map holds. Five lessons and three practice sessions.

- 5.1 In-place array work: read and write indices, which loop owns which index, which writes survive, reversal and rotation tricks, cyclic placement for "first missing positive"; 26, 80, 88, 283, 189 and 41
- 5.2 Hashing from the inside: build a small hash map with chaining in Java; the `hashCode` and `equals` contract, load factor and resizing, why `HashMap` turns long bins into trees, why the worst case is O(n) and when treeified bins bring it down to O(log n), anti-hash inputs on judges, and when a counting array beats a map
- 5.3 Hash-map patterns: complement lookup and "query before insert" (1), frequency maps, grouping by a signature (49), "seen before" sets, the O(n) longest consecutive sequence (128), stating exactly what the map holds after each step
- 5.4 Prefix sums and difference arrays: range sums, subarray sum equals k with a prefix-count map (560), balance tricks (525), 2-D prefix sums (304), difference arrays for range updates (1094), product of array except self (238)
- 5.5 Matrices: index arithmetic, spiral order (54), in-place rotation (48), marking without extra space (73), diagonals, and a look ahead to grids as graphs in M18
- Practice: three sessions of mixed array and hashing problems (for example 287, 169 and 229 for Boyer–Moore voting, 442, and two original Rail Saathi problems), one problem per session on the full time ladder

#### M6 · Two pointers and sliding windows (9 sessions)

Two of the most common patterns; the learner states the window invariant before writing code. Six lessons and three practice sessions.

- 6.1 Opposite-end pointers on sorted data: why moving the smaller side is safe (an elimination argument: every pair the discarded end could still form is ruled out), pair sums (167), 3Sum with duplicate skipping (15), the container with most water (11), squares of a sorted array (977)
- 6.2 Same-direction and partition pointers: fast and slow scans, the Dutch national flag partition (75) with its three-region invariant, trapping rain water (42) with two pointers and with prefix maxima, palindrome checks (125, 680)
- 6.3 Fixed-size windows: a running sum or count as the window slides (643), anagram windows with a count array (438, 567)
- 6.4 Variable windows: the "valid window" invariant, expand then shrink, longest valid (3, 424, 1004) versus shortest valid (209, 76), and why each index enters and leaves once (amortised O(n))
- 6.5 Counting windows: counting subarrays with a property, "exactly K" as atMost(K) minus atMost(K − 1) (992, 930)
- 6.6 When windows fail: negative numbers break the window's monotonic behaviour, so switch to prefix sums with a hash map or a monotonic deque (862); contrast with 1658, which becomes a window again once you look at what is kept
- Practice: three sessions; the third uses unnamed problems where two pointers, a window and prefix sums are all plausible, and the learner must justify the choice in writing before coding

#### M7 · Sorting, and sorting as a tool (6 sessions)

Know the algorithms well enough to adapt them, and use sorting as a first step. Four lessons and two practice sessions.

- 7.1 Comparison sorts from scratch: insertion sort and its invariant, merge sort (stable, O(n log n), extra space), quicksort with partition schemes and random pivots, heapsort; stability and when it matters; the Ω(n log n) lower bound in one paragraph
- 7.2 Sorting in Java: `Arrays.sort` for primitives versus objects (stable for objects), comparators with `Comparator.comparingInt` and `thenComparing`, never `a - b`, sorting indices by value, custom orders (179 Largest Number), and the history of anti-quicksort tests on judges (verify current JDK behaviour, A12)
- 7.3 Linear-time sorts: counting sort, radix sort and buckets, and when the value range makes O(n) possible (164, 274)
- 7.4 Sorting as a tool: sort then sweep, sort then two pointers, sort then greedy (previews of M13 and M21), quickselect for the kth element (215) with expected-time reasoning, top-k by frequency (347) with bucket sort or a heap
- Practice: two sessions (for example 912 implemented two ways, 973, and 315 with merge-sort counting as the stretch)

#### M8 · Binary search in all its forms (8 sessions)

Binary search is where off-by-one errors and infinite loops live, so teach one invariant-based template and prove that it terminates. Six lessons and two practice sessions.

- 8.1 One template, proved: the search space as an interval with an invariant (for example "the answer is in [lo, hi]", or "pred(lo) is false and pred(hi) is true"), the midpoint `lo + (hi - lo) / 2`, why each branch shrinks the interval, closed versus half-open conventions; replay the learner's LeetCode 34 infinite-loop bug step by step
- 8.2 Boundaries: lower bound, upper bound, first and last occurrence (34, 35), counting occurrences, and what `Arrays.binarySearch` returns when the key is missing
- 8.3 Rotated and unimodal arrays: search in a rotated array (33), the minimum of a rotated array (153), peak finding (162), and why duplicates break the O(log n) guarantee
- 8.4 Binary search on the answer: a monotonic predicate over the answer space, minimum feasible speed or capacity (875, 1011, 2187, 1482), split array largest sum (410), always writing the "is it monotonic?" argument first
- 8.5 Two dimensions and real numbers: a sorted matrix as a flat array (74), counting below a value in a sorted matrix (378), square roots (69), precision and iteration counts for real-valued searches
- 8.6 Ordered maps as built-in search: `TreeMap` and `TreeSet` floor and ceiling queries, a time-based key-value store (981), nearby duplicates with a `TreeSet` (220), and when to write your own search instead
- Practice: two sessions (for example 4 Median of Two Sorted Arrays as the stretch, 719, and an original problem on train fares)

#### M9 · Strings (7 sessions)

String problems are array problems with traps; handle characters, building and parsing cleanly. Four lessons, two practice sessions and the Phase 1 checkpoint.

- 9.1 Java strings and parsing: `char` versus code points (Unicode caveats in one paragraph), `StringBuilder` operations and costs, parsing integers safely with overflow checks (8), splitting and trimming (151), multiplying number strings (43)
- 9.2 Counting and signatures: anagram checks with a 26-slot array (242), signatures for grouping, the longest common prefix (14), compression in place (443)
- 9.3 Palindromes: two pointers, expanding around the centre (5, 647), and the idea behind Manacher's O(n) algorithm in "Go deeper"
- 9.4 Stack-based string processing: nested decoding (394), path simplification (71), the smallest result after removals with a monotonic stack (402, 316) as a bridge to M11
- Practice: two sessions of mixed string problems, the second unnamed and mixed with array problems
- Checkpoint: Phase 1 test: two unnamed easy-medium problems in 40 minutes (from arrays, windows and binary search), two of the three templates (two pointers, sliding window, binary search) from a blank editor in 10 minutes, then a 10-minute debrief

#### M10 · Linked lists (7 sessions)

Pointer manipulation tests whether the learner can hold a changing structure in his head. Five lessons and two practice sessions.

- 10.1 Nodes and references: build singly and doubly linked lists in Java, what `node.next = …` changes in memory, dummy (sentinel) heads, drawing before coding, `ListNode` as LeetCode defines it
- 10.2 Reversal: the iterative three-pointer reversal (206) and its invariant, recursive reversal, reversing a sublist (92) and groups of k (25), rotating a list (61)
- 10.3 Fast and slow pointers: the middle node (876), cycle detection with Floyd's algorithm (141) and the proof of where the cycle starts (142), the nth node from the end (19); reuse the learner's own "where does the cycle start?" lesson from the 90-day guide
- 10.4 Merging, splitting and sorting: merging two sorted lists (21), merge sort on a list (148), reordering (143), palindrome lists (234), intersections (160), adding numbers digit by digit (2)
- 10.5 Pointer-heavy designs: copying a list with random pointers (138) two ways, an LRU cache from a hash map plus a doubly linked list (146) and the `LinkedHashMap` shortcut, designing a linked list (707)
- Practice: two sessions (for example 82, 23 Merge k Sorted Lists as a bridge to heaps, and an original problem)

#### M11 · Stacks, queues, deques and monotonic structures (8 sessions)

Choosing the right processing order is half of many problems. Six lessons and two practice sessions.

- 11.1 Building them: a stack and a queue on an array, a circular-buffer deque, why `ArrayDeque` beats `Stack` and `LinkedList`, circular queue and deque designs (622, 641), a queue from two stacks with amortised analysis (232)
- 11.2 Stack patterns: bracket matching (20), a min stack (155), evaluating expressions (150, 227, 224) with an operator stack, a stack with increment (1381)
- 11.3 The monotonic stack: next greater and next smaller elements (496, 503, 739), the invariant (the stack holds unresolved items in sorted order), and why each item is pushed and popped once
- 11.4 Monotonic stack applications: the largest rectangle in a histogram (84) and its 2-D extension (85), car fleet (853), stock span (901), the sum of subarray minimums with the contribution technique (907) and careful handling of equal values
- 11.5 The monotonic deque: the sliding window maximum (239), the longest subarray within a limit with two deques (1438), the shortest subarray with sum at least k (862) revisited, as a preview of DP optimisations
- 11.6 Queues and processing order: the BFS queue as a bridge to M18, simulation problems, and choosing between a stack, a queue, a deque and a priority queue from the order the problem needs
- Practice: two sessions, the second with unnamed problems

#### M12 · Heaps and priority queues (6 sessions)

Heaps turn "repeatedly take the best" into O(log n) steps. Four lessons and two practice sessions.

- 12.1 The binary heap from scratch: the array layout, sift up and sift down, building a heap in O(n) with the proof, heapsort; then how `PriorityQueue` implements the same ideas
- 12.2 `PriorityQueue` in practice: comparators, ties, objects and records, why there is no decrease-key and how lazy deletion replaces it, iteration-order traps
- 12.3 Top-k and the kth element: a heap of size k (a min-heap to keep the k largest, a max-heap to keep the k smallest or closest; 703, 215, 347, 973), heap versus quickselect versus sorting trade-offs, streaming inputs
- 12.4 Heaps inside algorithms: two heaps for a running median (295), k-way merges (23, 632), greedy scheduling with a heap (621, 1834, 502, 1642, 871), reorganising a string (767)
- Practice: two sessions

#### M13 · Intervals and sweep lines (5 sessions)

Interval problems reward choosing the right sort key and proving the greedy choice. Four lessons and the Phase 2 checkpoint.

- 13.1 Interval fundamentals: closed versus half-open intervals, the overlap condition, sorting by start or by end and why the choice matters, merging (56) and inserting (57), intersections of two lists (986)
- 13.2 Greedy interval scheduling: keep the interval that ends first, with the exchange argument (435, 452), and when greedy on start times fails
- 13.3 Sweep lines with events: counting overlaps with +1 and −1 events or a difference array, the minimum number of rooms or groups (2406), car pooling revisited (1094), the skyline problem (218) with a heap
- 13.4 Ordered structures for intervals: calendars with `TreeMap` (729, 731), disjoint intervals from a stream (352), answering queries offline by sorting (1851)
- Checkpoint: Phase 2 test: two timed problems in 40 minutes (from linked lists, stacks or heaps, and intervals) and either a deque or a binary heap implemented from scratch with tests in 20 minutes (the other one is built for P1)

#### M14 · Binary trees (9 sessions)

Trees are where recursion becomes a design skill: deciding what each call returns. Seven lessons and two practice sessions.

- 14.1 Trees and recursion: vocabulary (depth, height, levels, complete and full trees), `TreeNode`, the "what does this call return?" question, height and size (104), inverting (226), same tree and subtree (100, 572)
- 14.2 Traversals: pre-, in- and post-order recursively and iteratively with an explicit stack (144, 94, 145), what each order is good for, Morris traversal in "Go deeper"
- 14.3 Level order: BFS with a queue and level sizes (102), zigzag (103), right side view (199), width with indices (662), next-right pointers (116)
- 14.4 Top-down and bottom-up: passing state down (path sums 112 and 113, good nodes 1448) versus returning information up (diameter 543, balance 110), and the global-answer variable pattern
- 14.5 Construction and serialisation: rebuilding from preorder and inorder (105) with an index map, serialising and deserialising (297), flattening (114)
- 14.6 Ancestors and distances: the lowest common ancestor (236) and its proof, nodes at distance k (863) by adding parent links, path sums with prefix sums on a tree (437), binary lifting in "Go deeper"
- 14.7 Tree DP: choosing what each subtree returns (maximum path sum 124, House Robber III 337, cameras 968), as a bridge to M23
- Practice: two sessions mixing recursion-down and recursion-up problems

#### M15 · Binary search trees and ordered sets (4 sessions)

The BST invariant and what balance buys. Three lessons and one practice session.

- 15.1 The BST invariant: search, insert and delete (700, 701, 450), validating with bounds rather than parent checks (98), inorder traversal gives sorted order
- 15.2 Using order: the kth smallest (230), successor and predecessor, a BST iterator with O(h) memory (173), the LCA in a BST (235), building a balanced BST from sorted data (108, 1382)
- 15.3 Balance and ordered sets in practice: degenerate trees, AVL rotations in the visualiser, red-black properties at the level needed to explain why `TreeMap` guarantees O(log n), treaps and skip lists in a sentence each; `TreeMap` and `TreeSet` versus `HashMap`, range views, and rank queries that `TreeMap` cannot answer (a Fenwick tree over compressed values, M24)
- Practice: one session

#### M16 · Tries (4 sessions)

Prefix structure for strings and bits. Three lessons and one practice session.

- 16.1 The trie from scratch: array children versus `HashMap` children and their memory costs, insert, search and prefix search (208), counting words with a prefix
- 16.2 Prefix-driven problems: search suggestions (1268), replacing words by their roots (648), wildcard search with DFS (211), the longest word built one letter at a time (720)
- 16.3 Tries with search: word search II (212) with trie pruning, a binary trie for maximum XOR (421), and where tries appear in real systems (autocomplete, IP routing tables)
- Practice: one session

#### M17 · Backtracking and search (7 sessions)

Systematic search on top of tree recursion, and the bridge from search to DP. Four lessons, two practice sessions and the Phase 3 checkpoint.

- 17.1 The template: choose, explore, un-choose; the decision tree; subsets (78), combinations (77), permutations (46); counting leaves to get the complexity
- 17.2 Duplicates and constraints: sorting plus the skip rule (90, 47, 40), combination sums (39), letter combinations (17), restoring IP addresses (93), generating valid parentheses (22)
- 17.3 Pruning and constraint search: word search (79), N-Queens with boolean arrays or bitmasks (51, 52), Sudoku (37), partitioning into k equal subsets (698), palindrome partitioning (131)
- 17.4 From search to memoisation: spotting repeated states, adding a memo table (a bridge to DP in M22), and meet in the middle in "Go deeper"
- Practice: two sessions
- Checkpoint: Phase 3 test: two timed problems in 45 minutes (a tree recursion problem and a backtracking problem) and a hand trace of a tree recursion that explains its return-value design (15 minutes)

#### M18 · Graph foundations and traversal (8 sessions)

Most graph difficulty is modelling: seeing the graph in the statement. Six lessons and two practice sessions.

- 18.1 Modelling and representation: vertices and edges hidden in statements, adjacency lists in Java (`List<List<Integer>>`, `List<int[]>`, or arrays for speed), adjacency matrices, edge lists, implicit graphs (grids, word ladders, puzzle states), building a graph from input
- 18.2 Depth-first search: recursive and iterative, when to mark visited and why it matters, connected components, flood fill (200, 695), cloning a graph (133), recursion depth on large grids
- 18.3 Breadth-first search: shortest paths in unweighted graphs and the proof that BFS layers are distances, multi-source BFS (994, 542), the shortest path in a binary matrix (1091)
- 18.4 Grids and reverse thinking: boundary-first searches (130, 417), counting and labelling regions, the grid visualiser
- 18.5 BFS over states: a state is a node plus extra information (keys collected, stops used), word ladder (127), cheapest flights with at most k stops as a state-space BFS (787), and why the visited set must include the extra information
- 18.6 Bipartite graphs and cycles: two-colouring (785, 886), cycle detection in undirected graphs (parent tracking, or union-find from M19) and in directed graphs (three colours), eventual safe states (802)
- Practice: two sessions, including CSES Counting Rooms, Labyrinth and Building Teams with judge-style input in Java

#### M19 · Union-find (4 sessions)

Near-constant-time connectivity, placed just before the spanning trees that use it. Three lessons and one practice session.

- 19.1 Disjoint sets from scratch: parent arrays, union by size or rank, path compression, the near-constant amortised cost explained without the full proof
- 19.2 Connectivity problems: provinces (547), redundant connections (684), merging accounts (721), equality equations (990), the smallest string with swaps (1202), and when BFS or DFS is simpler
- 19.3 Union-find as a tool: processing edges in sorted order (used by Kruskal in M20, and in 778 Swim in Rising Water), counting components as edges arrive, keeping extra data per set
- Practice: one session

#### M20 · Ordering, shortest paths and spanning trees (9 sessions)

The weighted and directed toolbox, and how to choose within it. Six lessons, two practice sessions and the Phase 4 checkpoint.

- 20.1 Topological order: Kahn's algorithm and DFS finishing order, their proofs, cycle detection, course schedules (207, 210, 1462), recipes (2115), the minimum set of start vertices (1557), and build tools such as Maven and Gradle as real-world examples
- 20.2 DP on DAGs: longest paths and counting paths in topological order, the longest increasing path in a matrix (329) as a DAG in disguise
- 20.3 Dijkstra: the greedy invariant and its proof, `PriorityQueue` with lazy deletion, network delay (743), the path with minimum effort (1631), maximum probability (1514), counting shortest paths (1976), and why negative edges break it
- 20.4 Other shortest-path tools: 0-1 BFS with a deque (2290, 1368), Bellman–Ford and its k-iterations view (787 again), negative-cycle detection (CSES Cycle Finding), Floyd–Warshall for small n (1334), and a decision table for choosing among them
- 20.5 Minimum spanning trees: the cut property, Kruskal with union-find and Prim with a heap (1584), critical and pseudo-critical edges (1489) in "Go deeper"
- 20.6 Graph modelling practice: turning statements into graphs (timetables, dependencies, currency conversions, grids with costs), using the Rail Saathi network for original problems
- Practice: two sessions, including CSES Shortest Routes I and Course Schedule
- Checkpoint: Phase 4 test: two timed problems in 45 minutes (one needs graph modelling, one a shortest path) and a written choice, with reasons, of the shortest-path algorithm for five described scenarios (15 minutes)

#### M21 · Greedy algorithms with proofs (4 sessions)

Greedy ideas are easy to invent and easy to get wrong; every one needs a proof or a counterexample. Three lessons and one practice session.

- 21.1 When greedy is correct: the greedy-choice property, exchange arguments, "greedy stays ahead", counterexamples (coin change with coins {1, 3, 4}), and the habit of trying to break a greedy idea before coding it
- 21.2 Classic greedy problems: jump game (55, 45), gas station (134), partition labels (763), assigning cookies (455), two-city scheduling (1029) by an exchange argument, candy with two passes (135), queue reconstruction (406)
- 21.3 Greedy with sorting and heaps: hand of straights (846), task scheduling revisited (621), merging triplets (1899), patching an array (330), the valid parenthesis string (678) by tracking a range of open counts
- Practice: one session in which every solution needs a written proof sketch or a counterexample

#### M22 · Dynamic programming I: the method (10 sessions)

DP taught as state design with a fixed method, never as memorised tables. Seven lessons and three practice sessions.

- 22.1 The DP method: from recursion to memoisation to tabulation; the five questions (what the state means in words, the transition, the base cases, the evaluation order, where the answer is), then space reduction and reconstructing the choices; the DP table visualiser in which the learner predicts each cell
- 22.2 One-dimensional DP: climbing stairs (70, 746), house robber (198, 213), decode ways (91), perfect squares (279)
- 22.3 Kadane and state machines: the maximum subarray (53) as DP, maximum product (152), circular subarrays (918), and the stock problems (121, 122, 123, 188, 309, 714) as one state machine with holding and not-holding states
- 22.4 Knapsack: 0/1 knapsack (416, 494, 474) versus unbounded knapsack (322, 518), why the loop order decides whether items repeat, counting versus optimising, AtCoder Educational DP Contest D (Knapsack 1) and E (Knapsack 2, the value-indexed variant)
- 22.5 Longest increasing subsequence: the O(n²) DP (300), the O(n log n) method with the proof that the tails array stays sorted, counting LIS (673), envelopes (354), string chains (1048)
- 22.6 Partition and segmentation DP: word break (139, 140), weighted job scheduling (1235) with sorting and binary search
- 22.7 Grid DP: unique paths (62, 63), minimum path sum (64), triangle (120), falling paths (931), the maximal square (221), and the dungeon game (174) and why it runs backwards
- Practice: three sessions, including AtCoder Educational DP Contest A to C (Frog 1, Frog 2, Vacation) as judge-style Java programs; the third mixes unnamed DP and greedy problems

#### M23 · Dynamic programming II: strings, intervals, trees and bitmasks (9 sessions)

Harder state design. Seven lessons, one practice session and the Phase 5 checkpoint.

- 23.1 Two-string DP: the longest common subsequence (1143) and edit distance (72) with reconstruction, the dependency arrows shown in the visualiser
- 23.2 Harder string DP: distinct subsequences (115), interleaving strings (97), wildcard and regular-expression matching (44, 10), the longest palindromic subsequence (516)
- 23.3 Interval DP: burst balloons (312) and why "the last balloon to burst" is the right state, triangulation (1039), cutting a stick (1547), AtCoder DP Contest N (Slimes), and two-player game DP where each player plays optimally (486, 877)
- 23.4 Tree DP and rerooting: returning a small tuple per subtree (337 and 968 revisited), rerooting in "Go deeper", AtCoder DP Contest P (Independent Set)
- 23.5 Bitmask DP: subsets as integers, visiting all nodes (847), the smallest sufficient team (1125), CSES Hamiltonian Flights in "Go deeper"
- 23.6 Digit DP and counting: numbers at most n from a digit set (902), counting digit ones (233), counting modulo 10⁹ + 7 and where overflow hides
- 23.7 Choosing and optimising DP: telling DP from greedy and from graph search, monotonic-deque and binary-search optimisations, and a short tour of divide-and-conquer and convex-hull optimisations in "Go deeper"
- Practice: one session of unnamed DP problems where the state must be written in words before any code
- Checkpoint: Phase 5 test: one DP designed from scratch in 30 minutes (state in words, transition, base cases, order, answer, written before any code), one timed greedy or backtracking problem in 20 minutes, and a recorded two-minute explanation of the DP

#### M24 · Range queries: sparse tables, Fenwick and segment trees (5 sessions)

Label this module "High priority for Big Tech and hard online assessments; Good to know otherwise". Four lessons and one practice session.

- 24.1 Choosing a structure: static versus dynamic data, prefix sums for static sums, a sparse table for static minimums, and a decision table for the rest of the module
- 24.2 The Fenwick tree: the lowest set bit, point update and prefix query, why it works, counting smaller elements after self (315) and inversions with coordinate compression
- 24.3 The segment tree: recursive and iterative versions, range queries and point updates (307), what each node stores and how children merge, segment trees over values (2407)
- 24.4 Lazy propagation and offline tricks: range add with range sum, coordinate compression, sorting queries offline, and CSES Range Queries problems (for example Dynamic Range Sum Queries and Hotel Queries) as stretch practice
- Practice: one session (for example 327 or 699)

#### M25 · Advanced graph topics (4 sessions)

Tier 3 and 4 graph ideas that top companies and hard assessments occasionally use. Three lessons and one practice session.

- 25.1 Bridges and articulation points: discovery times and low-links, critical connections (1192)
- 25.2 Strongly connected components: Kosaraju's and Tarjan's algorithms, condensation into a DAG, CSES Planets and Kingdoms
- 25.3 Euler paths and circuits: Hierholzer's algorithm, reconstructing an itinerary (332)
- Practice: one session, plus a "Go deeper" page on what lies beyond interview scope (maximum flow and bipartite matching in outline) and how to recognise a problem that needs it

#### M26 · Bit tricks, maths, randomisation and string matching (5 sessions)

Smaller topics that appear in online assessments and as follow-ups. Four lessons and one practice session.

- 26.1 Bit-manipulation problems, building on 2.2: counting bits (191, 338), single-number variants (136, 137, 260), the missing number (268), adding without `+` (371), the bitwise AND of a range (201), dividing without `/` (29)
- 26.2 Number theory and geometry essentials: gcd and lcm (1979), modular arithmetic rules, fast modular exponentiation (1922), modular inverses with Fermat's little theorem, the sieve of Eratosthenes (204), factorial trailing zeroes (172), nCr modulo a prime; cross products and orientation, and comparing distances without floating-point error
- 26.3 String hashing and matching: polynomial rolling hashes (choosing a base and a modulus, collisions, double hashing) with repeated DNA sequences (187); the KMP prefix function (28, 1392, 459); the Z-function; the shortest palindrome (214); binary search plus hashing for the longest duplicate substring (1044)
- 26.4 Randomised techniques: reservoir sampling (382, 398), shuffling (384), weighted random choice with prefix sums and binary search (528), rejection sampling (470), and insert, delete and get-random in O(1) (380)
- Practice: one session

#### M27 · Data-structure design problems (3 sessions)

Design questions test whether the learner can combine structures and keep invariants across operations. Two lessons and one practice session.

- 27.1 Designing with invariants: state what each field means and what each operation preserves; LFU cache (460), snapshot array (1146), the product of the last k numbers (1352), browser history (1472), a hash map and hash set from scratch (706, 705)
- 27.2 Iterators and streams: the peeking iterator (284), the nested list iterator (341), the BST iterator revisited, and how to answer "make it thread-safe" briefly (`synchronized`, `ConcurrentHashMap`, locks), pointing to the Spring Boot course for concurrency depth
- Practice: one session of design problems under interview conditions

#### M28 · Interview mode (5 sessions)

Turning skill into performance on the day. Three lessons, the final OA simulation and the final checkpoint.

- 28.1 Speed and selection: fast statement-to-pattern triage, when to abandon an approach, writing correct code the first time from templates, tactics for the last ten minutes, and using revision mode in the final week
- 28.2 Reading, debugging and extending unfamiliar Java: a small multi-file Java project (a Rail Saathi booking module with a test suite) in which the learner finds a bug, adds a feature and then makes it faster, as in the code-comprehension rounds some companies introduced in 2025–2026
- 28.3 AI-enabled rounds: a simulated, pre-scripted and offline AI assistant inside the same project that gives some correct and some subtly wrong suggestions; the learner plans first, prompts second, verifies everything and logs what the assistant got wrong; the integrity rules for rounds where AI is not allowed
- Assessment: the final OA simulation under real conditions (A10)
- Checkpoint: the final mock interview scored on the rubric, plus a readiness review: the pattern mastery map, retention rates, time-to-solve trends and the three skills to keep practising in maintenance mode

### A7. Tools, environment and labs

**Toolchain.** Install the current Java LTS (Java 25 at the time of writing; Java 21 is the minimum) in WSL 2 with SDKMAN!, or on Windows with an Eclipse Temurin or Amazon Corretto installer; macOS and Linux get the same SDKMAN! steps. Verify with `java -version`. Every solution, template and harness in the course targets the Java 21 language level, because that is what the common judges accept (verify, A12); check this with `javac --release 21` during the build, and teach the learner to run harnesses with `java --source 21 <file>.java`. Recommend IntelliJ IDEA or VS Code with the Java extension for daily practice, plus a "plain mode" for OA simulations and mocks: the app's own editor with autocomplete off, or any plain text editor.

**The in-app editor.** A lightweight code editor built in plain JavaScript on a `textarea`: monospaced font, line numbers, auto-indent, tab handling, bracket matching and Java syntax highlighting, with no autocomplete. Drafts autosave per problem. In OA simulations and mocks, paste into the editor is blocked (with a visible note) and the clock cannot be paused.

**Running code honestly.** No Java runs inside the offline page. Instead:

1. **Single-file harness (default).** For each core problem, the page generates one self-contained file named after the problem (for example `P0560.java`). Its first top-level class holds `main`, because the source launcher runs the first class in the file; then come the provided helper classes (`ListNode`, `TreeNode`), then the learner's `Solution` class (or a stub with the right signature). `main` runs the visible and hidden tests (large performance inputs are generated inside the file from a fixed seed, so downloads stay small), compares results (order-insensitive where the contract allows), prints PASS or FAIL per test with the failing input, the expected and actual output and the time taken, and ends with one line: `RESULT <problemId> <suiteVersion> <passed>/<total> <passPattern> <code>`. The pass pattern is a string of 1s and 0s, one per test, so OA simulations can give partial credit, and `code` is a short hash of the problem ID, the suite version and the pass pattern, so the app can confirm that the pasted line came from that suite. The learner runs `java --source 21 P0560.java`, pastes the RESULT line into the page, and the attempt is recorded as "Passed (local run)" or with its partial score only if the line checks out; otherwise it stays "Self-checked".
2. **Judge-style harness.** For CSES, AtCoder and OA-style problems, the page generates `Main.java` that reads standard input, a `tests/` folder of `.in` and `.out` files, and two runner scripts (`run-tests.sh` for WSL, macOS and Linux, and `run-tests.ps1` for Windows PowerShell) that apply a time limit to each test and print the same RESULT line. Use `timeout` where it exists and a portable fallback where it does not (macOS has no `timeout` command by default).
3. **Stress-test harness.** For problems where a brute force exists, a self-contained `Stress<problemId>.java` (solution, brute-force oracle and seeded random generator in one file, because the Java 21 launcher cannot run multi-file source programs) compares the learner's solution with the oracle on random inputs and prints the first failing input and the seed. Teach this in M1 and use it whenever a solution passes the visible tests but the learner is unsure.
4. **Downloads.** Generate every file in the browser from the course data (Blob URLs), singly or as one zip; write a small store-only zip writer rather than adding a library.
5. **Optional online runtime.** A button "Run in the browser (needs internet)" loads CheerpJ (version 5.0 at the time of writing, under its free Community licence for personal and educational use) from its official CDN origin, compiles the code with real `javac` and runs the same harness. The CSP allows only that origin, nothing loads before the button is pressed, and results are labelled "Ran in CheerpJ". If its terms or download size turn out to be unsuitable at build time, drop the button rather than shipping something fragile, and say so in the README. On iPhone, do not offer it; the phone experience centres on tracing, Parsons problems, flashcards, triage drills and reading solutions.

**Storage.** Keep the main progress object in `localStorage` under `dsa-mastery:v1`, as in Part B. Store code drafts and harness results in IndexedDB (database `dsa-mastery`, object store `drafts`, keyed by problem ID), because code for more than 200 problems would exceed the `localStorage` budget. Export, import, undo, reset and the blocked-storage fallback in Part B cover both stores.

**Practice sites (links only).** LeetCode (free account), CSES (400 problems in 18 sections at the time of writing), AtCoder's Educational DP Contest (26 problems), Codeforces EDU courses, and for reading, CP-Algorithms, the USACO Guide, Laaksonen's free Competitive Programmer's Handbook and Erickson's free Algorithms book. Link Python Tutor (which visualises Java online), VisuAlgo, the USFCA Data Structure Visualizations and Hello Algo for extra visual explanations; do not copy their content.

**Contests (optional, from Phase 2).** LeetCode weekly or biweekly contests, or Codeforces Div. 3 and Div. 4 rounds, as extra timed practice. The app has a field to log contest results and ratings.

**Repository layout for the build.** Besides the folders in Part B: `practice/harness/` (templates for the three harness types), `practice/problems/` (test data for every core problem and all original problems, with the brute-force oracles used to generate expected outputs), and `practice/solutions/` (the reference Java solutions and the buggy versions used for separating tests, all compiled and run by the example runner).

### A8. Interactive widgets for this course

Every widget follows the same rules, because animations teach only when learners act: the learner predicts before each step (which pointer moves, which item leaves the heap, which cell fills next); stepping is under the learner's control with no autoplay by default; steps are grouped by subgoal; the learner can edit the input; the panel shows the invariant in words, the Java line that produced the step and the current variable values; every prediction is logged, and misses feed the retry queue; and each widget offers static snapshots for printing and a reduced-motion mode. The JavaScript that drives a widget must mirror the tested Java exactly; traces labelled "recorded" come from real Java runs.

1. **Array and pointer stepper:** two pointers, fixed and variable windows, read/write indices and the Dutch flag partition, with labelled regions (processed, window, unprocessed) and the invariant beside them.
2. **Binary search lab:** lo, mid and hi over an array or over an answer range with a predicate, a meter showing the interval shrinking, and a "bug mode" that replays the learner's own LeetCode 34 midpoint line until the loop repeats a state.
3. **Recursion viewer:** the call stack with each frame's locals, return values flowing back up, the recursion tree, and a memo toggle that shows which subtrees memoisation removes.
4. **Linked-list pointer board:** draggable `prev`, `curr` and `next` pointers, reversal and merge step by step, and Floyd's cycle detection with the distances that prove where the cycle starts.
5. **Stack, queue and monotonic stack visualiser:** next greater element, the histogram rectangle, and the sliding-window-maximum deque, with pushes and pops counted to show amortised O(n).
6. **Heap visualiser:** the array and the tree side by side, sift up and sift down, heapify, and `PriorityQueue` with lazy deletion.
7. **Java `HashMap` explorer:** how a key's hash becomes a bucket index, collisions, resizing at the load factor, treeified bins and the `Integer` cache trap. Check every internal detail against the current JDK source (A12) and label simplifications.
8. **Tree lab:** pre-, in-, post- and level-order traversals with the explicit stack or queue shown, a "what does this call return?" panel for bottom-up recursion, BST insert and delete, and AVL rotations.
9. **Trie and union-find boards:** a trie built word by word with prefix queries, and a union-find forest that shows union by size and path compression.
10. **Graph lab:** an editable graph or grid with BFS layers, DFS colours (white, grey, black), Kahn's queue, Dijkstra's priority queue with stale entries, the 0-1 BFS deque, Bellman–Ford rounds, and Kruskal and Prim; the learner predicts which vertex is processed next.
11. **DP table builder:** for each supported problem, the learner writes the state in words, then fills cells by prediction while arrows show dependencies, then reconstructs the answer path and sees the space-reduced version.
12. **Sorting lab:** merge sort, quicksort, heapsort and counting sort with comparison and swap counts, plus a stability demonstration with records that share a key.
13. **Range-query visualiser:** segment-tree node ranges, update paths and query decomposition, and Fenwick-tree lowest-set-bit jumps.
14. **Complexity explorer:** a constraints-to-complexity calculator and a growth chart comparing operation counts, with recorded Java timings for O(n), O(n log n) and O(n²) solutions at growing n.
15. **Parsons player:** two-dimensional Parsons problems in Java (order and indentation) with distractor lines taken from the defect taxonomy; it removes one distractor after two failed tries.
16. **Statement-to-pattern drill:** timed cards showing a statement fragment and its constraints; the learner names the pattern and the target complexity, then sees the cue that should have triggered it.
17. **"Lesson from my bug" builder:** the learner enters the buggy line, the input, the expected and observed output, the first wrong state, the cause, the fix and a separating test; the app turns it into a step-through page with predictions, like the three lessons in the 90-day guide, and adds it to the review deck.

### A9. Portfolio projects

The projects are optional and sit outside the session plan; the Projects screen tracks them separately. P1 grows out of the from-scratch implementations that the lessons already contain and needs about 6 extra hours for packaging, tests and CI. P2 needs about 12 hours, best spent during a light week in the skill course or in maintenance mode. P3 is generated by the app, and P4 fills itself in as the learner works.

#### P1 · `dsa-java`: his own data-structures library

- **Problem:** show, in public code, that he understands the structures he uses, not only how to call them.
- **Features:** a dynamic array, a circular deque, a hash map (chaining, with resizing), a binary heap, a BST with AVL balancing, a trie, union-find, a Fenwick tree, a segment tree with lazy propagation, an LRU cache, and graph algorithms (BFS, DFS, topological sort, Dijkstra, 0-1 BFS, Kruskal), each with Javadoc that states its invariants and costs.
- **Stack:** Java 21, Maven or Gradle, JUnit (current major version, A12), a property-style stress test against the matching JDK collection, simple benchmarks (JMH optional), GitHub Actions running the tests.
- **Milestones:** structures are added as modules finish (M3 dynamic array; M5 hash map; M10 and M27 LRU cache; M11 deque; M12 heap; M15 AVL tree; M16 trie; M18 and M20 graph algorithms; M19 union-find; M24 Fenwick and segment trees).
- **Acceptance criteria:** every structure passes 100,000 random operations compared with a reference; at least 90% line coverage on core classes; a benchmark table against the JDK equivalents with an honest explanation of the differences; a README that explains each invariant in his own words.
- **Stretch:** a red-black tree, a skip list, a generic graph API.
- **Publish:** the README with complexity tables and design notes, CI status, and benchmark results.
- **Resume bullets:** "Implemented and stress-tested [N] core data structures and graph algorithms in Java 21 (100,000 randomised operations each against JDK references, [X]% coverage, CI on GitHub Actions)." "Benchmarked custom structures against the JDK and documented trade-offs, for example [result]."

#### P2 · Rail Saathi route planner (capstone)

- **Problem:** a small Java command-line application over the fictional Rail Saathi network that answers real questions with the algorithms from the course.
- **Features:** cheapest and fastest routes (Dijkstra), routes with at most k changes (state-space BFS or Bellman–Ford rounds), station-name autocomplete (trie), platform allocation for a day's timetable (sweep line and a heap), waitlist confirmation order (priority queue), and network connectivity checks after a line closure (union-find or BFS).
- **Stack:** Java 21, a build tool, JUnit, a generated dataset of a few thousand stations and trains, simple benchmarks.
- **Milestones:** after M13 (platform allocation), M16 (autocomplete), M19 (connectivity after a line closure) and M20 (routes).
- **Acceptance criteria:** each query is backed by tests, including edge cases (unreachable stations, ties, zero-length waits); each algorithm choice is justified in the README with its complexity; queries on the full dataset answer in under 200 ms on a laptop, with measurements.
- **Stretch:** a tiny HTTP API with the Spring Boot course's tools; A* search with an admissible heuristic.
- **Publish:** README, an architecture sketch, the decision table of algorithms, test and benchmark results, a short demo recording.
- **Resume bullets:** "Built a Java route planner over a [N]-station rail network using Dijkstra, BFS over states, tries and sweep-line allocation, answering queries in under [X] ms." "Wrote [N] tests and benchmarks that justified each algorithm choice by measured complexity."

#### P3 · His pattern handbook

- **Problem:** turn his insight cards, templates, invariants and "lessons from my bugs" into a handbook he can revise from before interviews.
- **Features:** generated from the app (Export → Pattern handbook), one page per Tier 1–2 pattern with his template, the invariant, recognition cues, two solved problems and his most common bug.
- **Acceptance criteria:** every Tier 1 and Tier 2 pattern has an entry written in his own words; every template compiles.
- **Publish:** optionally as a GitHub repository; it shows learning in public.

#### P4 · Interview performance record (private)

- **Problem:** evidence of readiness rather than a feeling.
- **Features:** OA simulation scores, mock rubric scores and times, optional contest ratings, and retention rates, exported as a one-page report.
- **Acceptance criteria:** at least 6 mocks and 4 OA simulations logged; two familiar-pattern mediums solved within 45 minutes in three consecutive mocks before the readiness review in M28.

### A10. Interview preparation

**The problem bank is the main interview preparation.** Section A6 defines it. On top of it, build a question bank of at least 150 explanation questions, each with a model answer, why it works and two follow-ups: data-structure internals and costs (40), Java for DSA (30), choosing algorithms and trade-offs (40), correctness and proof questions (20), and testing and debugging (20).

**Must-include questions:**

1. Why is `HashMap.get` O(1) on average, when is it O(n), and what do treeified bins change?
2. How does `ArrayList` grow, and why is `add` amortised O(1)?
3. `ArrayDeque`, `LinkedList` or `Stack` for a stack or a queue: which, and why?
4. What does `TreeMap` guarantee, how does it achieve it, and when would you choose it over `HashMap`?
5. How does `PriorityQueue` work inside? Why is there no decrease-key, and what do you do instead?
6. Why can `Integer a = 1000, b = 1000; a == b` be false, and where does this bite in DSA code?
7. Compare merge sort, quicksort and heapsort on time, space, stability and worst case. What does Java use for primitives and for objects?
8. Why can a heap be built in O(n)?
9. Explain amortised analysis with an example.
10. BFS or DFS: when do you use each, how does their memory use differ, and why does BFS find shortest paths in unweighted graphs?
11. Why does Dijkstra fail with negative edges, and what do you use instead?
12. When is 0-1 BFS better than Dijkstra?
13. How do you detect a cycle in a directed graph, and in an undirected one?
14. Explain topological sorting in two ways. What happens if there is a cycle?
15. What do path compression and union by rank do, and what complexity results?
16. Greedy or DP: how do you decide? Give a problem where greedy fails.
17. Explain the DP state for edit distance, and how you reconstruct the edits.
18. How do you turn a recursive solution into DP, and what do memoisation and tabulation each cost?
19. Explain the O(n log n) LIS algorithm and why it works.
20. What is a loop invariant? State the invariant of binary search and of a variable sliding window.
21. Why write `lo + (hi - lo) / 2`, and when does a binary search loop forever?
22. How would you find the kth largest element? Compare a heap, quickselect and sorting.
23. Trie or `HashSet` for prefix queries: what are the trade-offs?
24. What can a Fenwick tree do, what can a segment tree do, and when do you need lazy propagation?
25. How do you handle deep recursion in Java?
26. Which edge cases do you test first, and why those?
27. What is a stress test, and when would you write one?
28. How do you find where a cycle starts in a linked list, and why does Floyd's method work?
29. Explain the monotonic stack and why it is O(n) overall.
30. Design an LRU cache with O(1) operations. How does an LFU cache differ?
31. What is a stable sort, and when does stability matter?
32. What is the space complexity of a recursive DFS, and why does Java not save you with tail calls?
33. Adjacency list or adjacency matrix: how do you choose?
34. How do you avoid overflow in sums, products and modular arithmetic in Java?
35. How do you approach a problem you have never seen before?

**Mock formats** (each starts with a 5-minute warm-up problem, because performance drops when being watched):

| Format | Length | Structure |
|---|---|---|
| Indian product-company DSA round | 45 min | One medium with a follow-up, or two easy-mediums; think aloud; clean Java; tests aloud |
| Big Tech coding round | 45 min | One medium-hard, or two mediums with optimisation follow-ups |
| OA simulation, CodeSignal style | 70 min | Four tasks of rising difficulty in any order, partial credit per passed test |
| OA simulation, Amazon or HackerRank style | 90 min | Two problems (or three shorter ones) with standard input, hidden tests in the harness, partial credit |
| European pair-programming round | 60 min | A medium problem framed in a domain (travel, payments), tests discussed first, collaborative tone |
| "Defend your submission" review | 30 min | Explain a past solution line by line, justify each choice, handle "what if" changes |
| AI-enabled codebase round (M28) | 60 min | Read, fix, extend and speed up a small Java project with the scripted assistant |
| Paper round (for in-person interviews) | 45 min | Print the problem, solve on paper, then type it in and run the harness |

OA conditions: a fixed clock, input from standard input, hidden edge-case and performance tests, partial credit, plain mode (no autocomplete, no paste), and an honour-system checklist (no other tabs, no AI). Mocks can be self-scored or run by a friend: Export → Mock pack produces a printable interviewer sheet with the problem, the hints and the rubric.

**Rubric:** five dimensions, each scored 1–4 with written anchors, plus the time to a working solution: (1) understanding and clarifying questions; (2) approach, complexity and trade-offs; (3) correct, idiomatic Java; (4) testing and debugging, with edge cases chosen before running; (5) communication while coding. Show the trend of each dimension over time.

**Company formats page:** a dated table of reported loops (Flipkart, Razorpay, Swiggy, Amazon, Google, Meta, Booking.com, Adyen, Zalando and GCCs): rounds, OA platform, typical difficulty, the signature round and the AI policy, each labelled "reported by candidates, checked on [date]". Never include leaked or confidential questions.

**Integrity:** state plainly, on the Welcome screen and before every OA simulation and mock, that unapproved tools (including AI assistants) can disqualify a candidate, and that practising without them is the only way to know what he can really do.

**Certifications:** none are needed for DSA.

### A11. Running scenario, look and extras

**Scenario.** The original problems use one fictional setting, "Rail Saathi", an Indian railway network and booking service: stations, trains, platforms, timetables, fares, waitlists and passenger counts. It gives graph, interval, heap, binary-search, DP and trie problems a concrete story, and it powers the P2 capstone and the M28 codebase. It is fictional; do not describe any real railway system's internals.

**Look.** Accent #4338ca (indigo) with a soft tint. Draw arrays as strips of cells with index labels, pointers as small labelled arrows, trees and graphs with round nodes and straight edges, and DP tables as grids with dependency arrows. Region shading (processed, window, unprocessed; visited, in queue, unseen) always comes with labels or patterns as well as colour.

**Extra screens on top of Part B:**

- **Problems:** the bank, filterable by pattern, tier, difficulty, source, status and due date, with search.
- **Log and retries:** the attempt log, the due list, a retry calendar and a defect Pareto chart.
- **Pattern atlas:** every pattern as a tile showing its status: learned, practised, retained (a retry of one of its problems has passed) or mastered (three of its problems are mastered and an unseen variant was solved without hints within the target time); each tile opens the pattern page with cues, template, invariant, problems and his own bugs.
- **When stuck:** the method on one page, as in the 90-day guide: the rules, the time ladder and hint levels, the six questions, what to do after reading a solution, the retry rules, pattern signals, the constraints table, a debugging checklist, the insight-card format, saying it aloud, and a short "research behind these rules" section with the sources from A12.
- **Java toolbox:** the collections cost table, the pitfalls, fast I/O templates and harness instructions.
- **Mocks:** schedule, run, score and history.

**Defect taxonomy** (fixed; each category links to a tracing drill and a "find the bug" item): contract misread; constraint ignored; wrong technique; off-by-one or loop bound; state leaked or not reset (aliases, shared arrays); invariant not stated or broken; update order (record before query, move before check); edge case missed; overflow; boxed equality or a collection-API trap (`Integer` with `==`, `remove(int)`, mutated keys, comparator subtraction); null or pointer order; visited marked at the wrong time; recursion base case or return value; greedy choice not justified; negative modulo or integer division; complexity too high (time limit exceeded); input or output handling; other.

**Retries and mastery.** Only independent attempts (practice sessions, weekly sessions, OA simulations, mocks and checkpoints) schedule retries; the guided first problem of a lesson gets one idea retry at +3 days. There are two kinds of retry. An idea retry takes about 3 minutes in a review block: from the statement alone, state the pattern, the invariant or DP state and the complexity, then compare with the insight card. A code retry takes about 12–15 minutes in the Saturday retry-and-repair session: a blank editor, then the harness.

- Clean solve (no hints, within time): an idea retry at +14 days.
- Hinted solve: an idea retry at +3 days and a code retry at +14.
- Solution read or failed: idea retries at +1 and +3 days, and code retries at +7 and +30.
- A failed retry restarts that problem's schedule as "failed".
- A problem is mastered when the last retry in its schedule passes without hints. When more code retries are due than the Saturday session can hold, the app shows the backlog, orders it by tier and age, and works it down in later weeks and in maintenance mode.

Insight cards and pattern cards use the Part B flashcard scheduler.

**Progress headline.** Lead with delayed retention (the pass rates of idea retries at +14 days and code retries at +30 days), the number of patterns mastered and the time-to-solve trend for mediums, not with daily solved counts, because performance during practice is a poor guide to learning. Also show hint dependence over time, the defect Pareto, mock rubric trends, OA scores and a readiness indicator whose formula is shown on the page.

**Cheat sheets:** constraints to complexity; Java collections and their costs; one printable page per Tier 1–2 template; the graph-algorithm decision table; the DP method card; the edge-case checklist; the interview protocol card; the defect taxonomy. **Glossary:** at least 100 terms.

### A12. Verify at build time

1. Java releases: the current LTS (Java 25 at the time of writing), the latest release (JDK 27, September 2026) and the next LTS (Java 29, planned for September 2027); compile everything with `--release 21`.
2. The Java versions and time limits on LeetCode (OpenJDK 25 at the time of writing), HackerRank (Java 21 shown in its help), Codeforces, CSES and AtCoder.
3. That every linked problem exists, is free and has the number and title used; the CSES count (400 problems in 18 sections at the time of writing) and the Educational DP Contest (26 problems).
4. The current composition of Blind 75, NeetCode 150 and 250, Grind 169, LeetCode Top Interview 150 and Striver's sheets, used to check the tiers.
5. Reported interview formats and AI policies, with dates: Meta's AI-enabled coding round (reported from October 2025), Google's code-comprehension pilot and in-person rounds (2025–2026), Amazon's AI rule and OA length, CodeSignal's General Coding Assessment format, and HackerRank's integrity features.
6. CheerpJ: the current version (5.0 at the time of writing), Community licence terms for personal and educational use and for a publicly hosted copy, the CDN origin, the download size and supported Java versions; TeaVM and teavm-javac status; WebAssembly GC support in iPhone Safari.
7. Every claim about JDK internals (the `HashMap` hash spreading, load factor and treeify thresholds; `ArrayList` growth; `PriorityQueue`; the algorithms behind `Arrays.sort`, and any claim about resistance to anti-quicksort inputs, JDK-8226297) against the current JDK source.
8. Python Tutor's Java support, VisuAlgo's official domain (look-alike domains exist), the USFCA visualisations and Hello Algo's licence; link rather than reuse images.
9. The numbers quoted on the "When stuck" page against the papers: Roediger & Karpicke 2006, Dunlosky et al. 2013, Cepeda et al. 2008, Rohrer et al. 2014 and 2020, Lopez et al. 2008, Loksa et al. 2016, Ericson et al. 2017, Bertsch et al. 2007, Behroozi et al. 2020 and Prather et al. 2019 and 2024; Hundhausen et al. 2002 and Naps et al. 2002 for the widget design.
10. The 90-day guide's real export format and storage key, read from its source on the `dsa-90-day-guide` branch, before building the importer.
11. The current JUnit major version and the Maven or Gradle setup for the P1 library.
12. Source-launcher behaviour (`java --source 21 P0560.java` runs the first top-level class in the file) on Windows and in WSL, and the PowerShell and bash runner scripts on Windows, WSL and macOS.

### A13. Course-specific acceptance checks

- [ ] At least 220 core problem pages contain every part listed in A6 (with a verified separating test for each listed bug), at least 30 of them are original with full test data, at least 250 extra problems are tagged and linked, no premium-only problem lacks a free alternative, and no statement is copied.
- [ ] Every Java solution, template and harness compiles with `--release 21` and passes its tests; every buggy version used for a separating test really fails it; trace tables and timings labelled "recorded" come from real runs.
- [ ] Downloaded harnesses run with `java --source 21 <file>.java` (and the runner scripts) on Windows and in WSL, print the RESULT line with its pass pattern, and the app accepts only a correct line for that suite (including partial scores); each stress-test harness finds a planted bug.
- [ ] The hand-example gate, the time ladder, stuck-stage logging and the retry rules in A11 (idea and code retries by outcome, restarting on failure) work; idea retries appear in review blocks and code retries in the Saturday session, with any backlog shown.
- [ ] Every week of the plan contains one weekly session (pattern labels hidden until submission) and one retry-and-repair session at all three paces, at the Standard pace the second half contains at least 6 mocks and 4 OA simulations (with any shortfall at the Intensive pace moved into maintenance mode), and OA mode blocks paste and pausing.
- [ ] Every visualiser asks for a prediction before each step, logs it, works with the keyboard and in reduced-motion mode, and offers printable snapshots.
- [ ] Code drafts survive reloads in IndexedDB, and export, import, undo and reset include them.
- [ ] The importer accepts a real backup from the 90-day guide and shows a summary first, or the README explains why it was not built.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `dsa-mastery-java-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
- Everything is inline: HTML, CSS, JavaScript, SVG icons, diagrams and fonts. Use the system font stack, or embed subset WOFF2 files of open-licensed fonts (for example Inter and JetBrains Mono, SIL Open Font License) as base64, with the licence notice in a comment.
- No network requests at runtime: no CDNs, web fonts, analytics or trackers. Enforce this with a Content-Security-Policy `<meta>` tag. Links to official documentation are ordinary links that open in a new tab (`rel="noopener noreferrer"`).
- One allowed exception: a large in-browser runtime that cannot reasonably be embedded (for example Pyodide to run Python). Load it only after the learner presses a clearly labelled button, say that it needs internet, allow only that origin in the CSP, and always offer an offline alternative (copyable commands or a downloadable script). Never mark an exercise as passed unless real code actually ran.
- Starter files for labs (code, configs, datasets) are downloadable from the page (individual files, or a `.zip` generated in the browser) and are also committed under `labs/` in the repository.
- Size: aim for under 3 MB and never exceed 8 MB. Report the final size.
- Build from source. Keep content as structured data (`src/content/*.js` or JSON) separate from the app shell (`src/app/`, `src/styles.css`, `src/template.html`). Write a build script (Node.js 20+ or Python 3.10+, no paid services) that validates the content and inlines everything into the single HTML file. Never hand-edit the generated file.

### B2. Screens and navigation

Use hash routes (for example `#/today`, `#/learn/m3/l2`) so that the back button, reloads and bookmarks work.

| Screen | What it contains |
|---|---|
| Welcome (first run) | Name (default "Purvam"), start date (default today), pace, optional target date, and an optional placement check per module ("I already know this: test me"). Everything can be changed later in Settings. |
| Today | Day number and date, current phase and module, the session(s) due today at the chosen pace, due reviews (flashcards and retries), streak with a "never miss twice" rule, minutes logged today, a **Start session** button and a two-line end-of-day note. |
| Session | Opens from Today: the steps of the current session as a checklist (read, try, lab, quiz, review), a focus timer, and **Finish session**, which logs the minutes and moves the plan forward. |
| Plan | Phases → modules → sessions with status, projected dates, milestones and the projected finish date. A month calendar (done, partial, missed, rest, today) on wide screens and an agenda list on phones. |
| Learn | Modules and lessons in the lesson anatomy (B4), with per-module progress. |
| Practice | Labs, exercises, module quizzes, weekly mixed quizzes, flashcard review and scenario drills. |
| Projects | Portfolio projects with milestones, acceptance checklists, a scoring rubric, a README template and resume-bullet templates. |
| Interview | Question bank with filters (module, type, difficulty, how often it is asked), model answers, follow-ups, a timed mock-interview mode with a self-scoring rubric, and behavioural (STAR) story prompts tied to the projects. |
| Reference | Printable cheat sheets, a glossary, and a command or API quick reference. |
| Progress | Overall and per-module completion, mastery (quiz accuracy and flashcard retention), hours logged, a 12-week activity heatmap, the weakest areas with links to fix them, and certification readiness where relevant. |
| Notes | All lesson notes in one searchable place, exportable as Markdown. |
| Settings | Profile, pace, theme, text size, reduced motion, revision mode, backup and restore, notes export, optional calendar (`.ics`) export, print, reset, and a **Versions & sources** page. |

- Global search (`/` or `Ctrl/⌘ + K`) across lessons, questions, glossary terms and commands, with keyboard navigation of the results.
- Layout: from 1024 px, a left sidebar with modules, lessons and progress, plus an optional "On this page" list on the right; from 641 to 1023 px, a collapsible sidebar; up to 640 px, a top bar and a bottom tab bar (Today, Learn, Practice, Progress, More) with a "More" sheet.
- Reopening the file returns to the last screen and scroll position.

### B3. The plan and the pace

- The plan is an ordered queue of sessions of about 45–60 minutes each (lesson, lab, quiz, review, project work, mock interview). Calendar dates are projections from the pace, so a missed day never breaks the plan: Today shows the next unfinished session.
- Pace presets: **Light**, **Standard** (the default, defined in the course section) and **Intensive**, plus **Custom** (sessions per weekday and per weekend day, and rest days). Changing the pace recalculates projected dates and the finish date immediately.
- After missed days, show a short "Welcome back" card: continue from the next session, mark the missed days as rest, or start with a 15-minute catch-up review.
- Build in a review session every week (mixed quiz, due flashcards, the weakest topic) and a checkpoint at the end of every phase (a mixed test plus a practical task). Finishing a checkpoint marks the phase complete.
- Nothing is locked. The learner can open any lesson at any time.

### B4. Lesson anatomy

Every lesson has these parts in this order. A part can be short; it cannot be missing.

1. **Header:** number, title, minutes, a label (Core, High priority or Good to know), prerequisites and a **Mark complete** button.
2. **In simple words:** two to four sentences without jargon.
3. **Real-world analogy:** one short paragraph, plus one sentence on where the analogy stops being accurate.
4. **How it works:** the precise technical explanation, with a labelled inline-SVG diagram wherever a picture helps (architecture, flow, state, memory, timeline).
5. **Worked example:** code, configuration or commands with a copy button, and the real output shown separately. Use tabs for variants (for example two versions, or Windows and macOS).
6. **Try it:** one or more short active tasks (predict the output, fill the blank, fix the bug, put the steps in order, write the command, choose the design). The learner commits an answer before the reveal. Check automatically wherever a real check is possible.
7. **Common mistakes:** the misconceptions and bugs learners really make, each with its fix.
8. **In production:** how teams use it at work: trade-offs, performance, cost and security.
9. **Go deeper (optional):** collapsed by default; detail for follow-up questions.
10. **Say this in the interview:** a 30–45 second spoken answer, plus two likely follow-up questions with short answers.
11. **Quick recall:** one line, plus 2–4 flashcards that join the review deck when the lesson is marked complete.
12. **Official references:** 1–3 links to primary documentation.

Each module also has: an introduction, "By the end of this module you can" objectives, at least one hands-on lab, a quiz, a one-screen summary and a cheat sheet. The course section may define extra page types (for example design walkthroughs or problem pages); use them in addition to the lesson anatomy.

Unless the course section says otherwise: 10–15 quiz questions per module, 2–4 flashcards per lesson, at least 150 interview questions, and a glossary of at least 80 terms.

### B5. Practice, feedback and learning science

- **Retrieval first.** Every lesson ends with three quick questions; every module ends with a quiz (single answer, multiple answer, ordering, matching, and short typed answers with tolerant matching). Every option has an explanation of why it is right or wrong. **Retry incorrect** re-asks only the misses. Weekly mixed quizzes interleave earlier modules.
- **Spaced review.** Flashcards use a documented scheduler (SM-2-lite, or Leitner boxes at 1, 3, 7, 16 and 35 days) with Again, Hard, Good and Easy ratings. Due cards appear on Today. Cards come from lessons, from wrong quiz answers (one click: "Make a card") and from the learner.
- **Less help as skill grows.** Worked examples first, then partly completed examples, then independent tasks.
- **Hands-on labs** run on the learner's machine (see the course section). Each lab has: goal, setup, numbered steps with exact commands, expected output, a verification step, fixes for the three most likely failures, clean-up (with cost warnings for anything in the cloud) and one reflection question.
- **Simulators and visualisers** where they teach better than text (the course section lists them). Each has play, pause, step, reset and speed controls, works with the keyboard, has a reduced-motion mode, and explains every step in words.
- **Honest checking.** When a task cannot be checked automatically, show a self-check list and a model answer, and label the result "Self-checked".
- **Revision mode** (a ⚡ toggle) hides long explanations and shows only interview answers, traps, key tables, quick recalls and cheat sheets, for the last days before an interview.
- **Focus timer:** 25 or 50 minutes plus a 5-minute break; the minutes are logged to the current session.

### B6. Saving progress

- Store everything in `localStorage` under one key, `dsa-mastery:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
- Several local HTML files can share one storage area (Chrome treats all `file://` pages as one origin). Read and write only your own key, never clear other keys, and keep the stored data compact (under about 500 KB after months of use). Handle a full quota (`QuotaExceededError`) with a clear message and an export prompt.
- Save on every change (debounced by about 300 ms) and on `visibilitychange` and `pagehide`. Include a migration function for future schema versions. If stored data cannot be parsed, keep a raw copy, start fresh and offer to download the raw copy.
- If storage is blocked (private windows, some `file://` setups), show a clear banner, keep working in memory, and remind the learner to export before closing.
- **Export progress (.json)** and **Import progress** with validation, a summary of what will change, a choice of Replace or Merge, and a safety copy that allows one undo.
- **Reset** requires typing `RESET`, offers a backup first, and can be undone once.
- Listen for the `storage` event so that two open tabs do not silently overwrite each other.
- Nothing leaves the device. No accounts, no analytics.

### B7. Look and feel

- Clean, modern and white by default, like a polished product rather than a document: white or near-white background, generous whitespace, near-black text, one accent colour (given in the course section) with a soft tint, 1 px light borders, soft shadows and 12–18 px corner radii. Adjust the accent's shades so that text and buttons pass contrast checks.
- Typography: the system UI stack or embedded Inter, with a monospaced font for code; base size 16–17 px, line height about 1.6, reading width about 70 characters, a clear heading scale, and tabular figures in statistics.
- A dark theme with its own tuned colours (not an inverted filter). Theme options: Light (default), Dark and System.
- Components: cards, badges, progress bars and rings, callouts (Tip, Watch out, Interview, In production), tabs, accordions, accessible dialogs and toasts, tables with sticky headers inside their own scroll container, terminal blocks that separate prompt, command and output, and code blocks with a small built-in syntax highlighter for the languages used (no external library), copy buttons and optional line highlights.
- Diagrams are inline SVG, labelled, follow the theme through CSS variables, stay readable at 320 px wide, and have a text description for screen readers.
- Motion: subtle (150–250 ms) and switched off under `prefers-reduced-motion`. A small, tasteful celebration when a module or phase is completed.
- Accessibility: WCAG 2.2 AA contrast in both themes; everything works with the keyboard; visible focus rings; a skip link; landmarks; correct ARIA for tabs, dialogs and accordions; labels on every input; information is never conveyed by colour alone; a text-size setting (S, M, L).
- Responsive at 320, 375, 390, 768, 1024, 1280 and 1920 px wide, with no page-level horizontal scrolling.
- Print: lessons, cheat sheets and the plan print cleanly (navigation hidden, collapsed sections expanded, page breaks between modules).
- Performance: render only the current view (no giant DOM), first paint in under 1 second on a mid-range laptop, interactions in under 100 ms, no layout shift.

### B8. Content quality

- **Correct and current.** Check versions, commands, flags, APIs, defaults, prices, free-tier limits and exam objectives against official sources at build time. List them on the **Versions & sources** page with the date each was checked. Do not rely on memory for anything in the course section's "Verify at build time" list.
- **Run what can run.** Execute every runnable example (code, commands, queries, configuration) in a real environment and show the real output. Label anything that was not executed "Illustrative (not run)".
- **Plain English.** Short sentences, one idea per paragraph, every term defined at first use, no filler and no hype. Mark simplifications as simplifications. Use British/Indian English spelling (practise, optimise, behaviour), as in the learner's other guides.
- **One running scenario.** Use the fictional scenario given in the course section throughout, so that examples build on each other. Use Indian context where it fits naturally (₹, UPI, Indian cities). Never make claims about real companies' internal systems.
- **Real interview material.** Base questions on recent question banks, official interview guides and credible interview reports, and explain why each model answer works.
- **Sources.** Each module ends with 2–5 authoritative references (official documentation, standard books, papers). Write original explanations: do not copy text from courses, books or problem sites, and link to practice problems instead of pasting their statements.
- **No placeholders.** Never ship "TODO", lorem ipsum, "coming soon" or stub lessons. If the whole scope cannot be built in one run, finish complete modules in order, ship those, and list exactly what remains in the README. Never pad with shallow content to look complete.

### B9. Testing before delivery

- A **content validator** that runs during the build and fails it when: a lesson is missing a part; an ID is duplicated; a session points at missing content; a quiz option lacks an explanation; a flashcard lacks a side; minutes do not add up to the stated totals; or placeholder text appears.
- An **example runner** that executes every runnable example and compares the result with what the page shows.
- **Browser tests** with Playwright (Chromium, plus WebKit where available): first-run setup; finish a lesson, reload, and it is still finished; a quiz attempt is saved; flashcard due dates move correctly; export, reset, then import restores everything; the storage-blocked banner appears when storage fails; navigation works at 1440×900 and 390×844; a keyboard-only path through a lesson and a quiz; zero console errors; zero network requests; and an axe-core scan with no serious or critical issues.
- **Screenshots** of Today, a lesson, a quiz, Progress and Settings, on desktop and phone, in light and dark themes, for visual review.
- **`QA-REPORT.md`**: what was tested, the results, the bugs found and fixed, and what was not tested.

### B10. Delivering it

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `dsa-mastery-java-course` with no shared history (`git switch --orphan dsa-mastery-java-course`), as the other guides in that repository do. Put `dsa-mastery-java-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
- If you are not in a repository, deliver the HTML file together with its source folder.
- `README.md` explains: what the course is; how to open it (double-click on a laptop; on iPhone and iPad the Files preview does not run JavaScript, so open a hosted copy in Safari); where progress is stored and how to back it up; what needs internet, if anything; the versions covered; how to rebuild and test; and known limitations.

### B11. How to work

1. **Research first:** official documentation, exam guides, recent job postings for the target roles, and interview reports. Write `research/RESEARCH-NOTES.md` listing each source, its date, and what it changed in the course.
2. **Plan as data:** turn the syllabus in this prompt into structured data. You may reorder, merge or add lessons when your research shows a better path; record each change and its reason in the research notes. Keep the total within ±10% of the stated course length.
3. **Shell, then content:** build the app shell and components first, then write the content module by module, running the validator as you go.
4. **Verify:** test, fix, take screenshots, write the QA report, then deliver.
5. **Keep going:** do not stop to ask questions unless something is impossible. Make reasonable assumptions and list them in the README.

### B12. Definition of done

- [ ] One self-contained HTML file opens offline with no console errors and no network requests.
- [ ] Every module and lesson in the syllabus is fully written in the lesson anatomy, with no placeholders.
- [ ] Today, Session, Plan, Learn, Practice, Projects, Interview, Reference, Progress, Notes and Settings all work on a phone and on a laptop.
- [ ] Progress survives reloads; export, import, undo and reset work; blocked storage is handled.
- [ ] Quizzes, spaced flashcards, labs, simulators and mock interviews work as specified.
- [ ] Every runnable example was executed and shows real output; the rest are labelled "Illustrative (not run)".
- [ ] Both themes pass WCAG 2.2 AA contrast; keyboard and screen-reader basics work; the axe-core scan is clean.
- [ ] The Versions & sources page lists every source with the date it was checked.
- [ ] README, research notes, QA report and screenshots are committed, and the branch is pushed.
