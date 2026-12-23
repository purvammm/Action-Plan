# DSA research: input for the flagship "DSA Mastery in Java" prompt

Prepared on 23 December 2026 as research input for the flagship prompt, [`prompts/00-dsa-mastery-in-java.md`](../prompts/00-dsa-mastery-in-java.md). It is not the course prompt itself. It builds on, and does not repeat, Appendix A of [`skills-research.md`](skills-research.md) (why DSA is the daily core, Dunlosky et al. 2013, a scope outline and a daily routine) and the research the learner's 90-day guide already cites (Roediger & Karpicke 2006; Dunlosky et al. 2013; Cepeda et al. 2008; Rohrer & Taylor 2007; Sinha & Kapur 2021; Kornell, Hays & Bjork 2009; Chi et al. 1989; Kalyuga et al. 2003; the USACO Guide's "How to Practice").

Method: about 40 web searches and 25 page reads on 23 December 2026. Labels: **[P]** primary (official page, the paper itself, or a vendor's documentation about its own product); **[S]** secondary (prep sites that aggregate candidate reports, press, third-party trackers); **[V]** vendor marketing claim. Most interview-format facts come from [S] sources that compile candidate reports; treat them as indicative and dated. Numbers in square brackets such as [S12] point to the source register in section 9. Items marked "not re-checked" come from standard references that were not opened in this session.

## 0. Findings that should drive the flagship's design

1. **Unaided DSA rounds remain the main gate, and formats are splitting.** Indian product companies, GCCs and European employers still run 45–60 minute DSA rounds and timed online assessments. Meta reportedly replaced one of its two coding rounds with an AI-enabled round in October 2025, and Google piloted a Gemini-assisted "code comprehension" round in 2026; both centre on reading, debugging and extending an existing codebase. Amazon still disqualifies candidates who use unapproved AI. Course consequence: AI stays off in practice; add a late module on reading, debugging and testing unfamiliar Java, with one simulated AI-enabled round.
2. **In India, DSA filters and machine coding decides.** Flipkart, Razorpay and Swiggy add a 90–120 minute machine-coding or LLD round that many candidates fail after clearing DSA. That round belongs to the System Design course; the DSA course should make medium problems routine (about 25–30 minutes, clean Java) so that the learner arrives at the design rounds with time and energy.
3. **Online assessments are timed, proctored and partially scored.** CodeSignal's GCA is 4 tasks in 70 minutes; Amazon's OA runs about 90–120 minutes; HackerRank is the platform named most often in the reports read for this note, and it now ships AI-plagiarism detection and an AI interviewer. Course consequence: weekly OA simulations with stdin parsing, hidden tests, partial credit, no autocomplete and no copy-paste.
4. **Interviewers score four things:** understanding and approach, working code, testing, communication (Tech Interview Handbook, Google and Microsoft guidance). Use one anchored rubric for every mock, plus time.
5. **Frequency evidence is consistent across lists.** In Blind 75, NeetCode 150 and LeetCode's Top Interview 150, arrays, strings and hashing average about 14% of problems (25% in LeetCode's list), dynamic programming about 14%, trees about 13%, graphs about 9% and linked lists about 8%; tries, heaps, greedy, intervals, bits and backtracking each sit near 3–5%. Section 2.3 turns this into four tiers.
6. **Learning science adds specific, testable design moves:** teach the problem-solving stages explicitly (Loksa 2016); make the learner solve a test case by hand before coding (Prather 2019); trace and explain before writing (tracing and explaining explained 46% of the variance in writing, Lopez 2008); use Parsons problems as the quick, phone-friendly middle step (Ericson 2017); interleave after every block (classroom effects of d = 0.83 to 1.05, Rohrer 2014 and 2020); make every reveal follow a committed answer (generation effect about 0.40 SD, Bertsch 2007); practise while being watched (observation more than halved performance, Behroozi 2020); keep AI out of early practice (Prather 2024).
7. **Java baseline:** LeetCode runs OpenJDK 25, while HackerRank and Codeforces list Java 21. Write all course code at the Java 21 language level and label Java 25 conveniences "local only".
8. **In-browser Java is now real but not offline-sized.** CheerpJ 5.0 (2 November 2026) runs real OpenJDK, including javac, in the browser, and its free Community licence loads it from the CheerpJ CDN. TeaVM 0.17 ships an in-browser javac as a self-hostable Wasm GC module under Apache 2.0, but with a class-library subset. Neither fits inside an 8 MB single file. Recommendation in section 6: offline local-run harnesses by default, CheerpJ on a button press as the online option.
9. **Animations teach only when learners act.** Build every visualiser as a prediction task with learner-controlled steps, and link VisuAlgo, USFCA, Python Tutor (Java 25 since 2026) and Hello Algo rather than copying them.

## 1. Coding interviews in 2026

### 1.1 Indian product companies and start-ups

| Employer | Reported stages (2026) | DSA load | Signature round | Sources |
|---|---|---|---|---|
| Flipkart | Online assessment, live DSA round, machine coding (a working console application in about 90 minutes), system design from SDE-2 | 1–2 DSA rounds; reports mention topological sort, a rate-limiter API, Cheapest Flights Within K Stops, House Robber and sliding-window problems | Machine coding, judged on design and code quality as well as correctness | [S1] [S2] [S3] |
| Razorpay | Recruiter call, OA (DSA plus multiple-choice), machine coding (about 90 minutes in the candidate's own IDE), a DSA round, LLD, hiring manager | OA plus one DSA round | Machine coding of in-memory systems (search engine, ledger, load balancer, document store) with clean abstractions and demo tests | [S4] [S5] [S6] |
| Swiggy | OA (often on HackerRank), 2–3 technical rounds including LLD, a bar-raiser managerial round, HR; about 3 weeks for SDE-1 and 6–8 weeks for SDE-2 and SDE-3 | OA plus a DSA round | Machine coding or LLD (about 120 minutes reported), which rejects many candidates who cleared DSA | [S7] [S8] [S9] |

What this means: DSA rounds filter volume; the design rounds pick the hire. The flagship should target fluency rather than coverage alone: solve a familiar-pattern medium in 25–30 minutes, explain it and test it, so that the learner can afford the time the machine-coding round needs.

### 1.2 Big Tech, including India offices

- **Meta:** an AI-enabled coding round, 60 minutes in CoderPad with a built-in AI assistant, on a multi-part task inside an existing small codebase with a test suite. Reports say it replaced one of the two traditional coding rounds in October 2025, and that candidates are graded on how they use the assistant, not on its output [S10] [S11] [S12].
- **Google:** after Sundar Pichai's public comments in 2025, Google restored at least one in-person round for many engineering roles to counter AI-assisted cheating [S13]. During 2026 it rolled out, in phases, the use of AI in some coding interviews and Gemini-assisted interview write-ups [S14]. The reported "code comprehension" round asks candidates to find and fix a bug, implement a feature and then make the code faster, with Gemini available; interviewers watch whether the candidate catches suggestions that are close but wrong [S15] [S16].
- **Amazon:** guidance shared with recruiters in February 2025 says candidates can be disqualified for using AI tools in interviews unless explicitly permitted [S17]. The OA lasts about 90 minutes for interns and up to about two hours for new-grad and SDE II roles [S18]. Amazon's own preparation material says it logs browser use during the coding assessment; public documentation is allowed, outside AI tools and copy-paste are not [S19] [S20]. Some candidates describe an AI-assisted assessment variant, used only when the instructions say so [S21].
- **The emerging pattern:** two tracks. Track A is unaided and monitored (most OAs, Amazon, in-person rounds). Track B allows AI inside a realistic codebase (Meta, Google pilots). Both reward the same core: understanding the problem, choosing an approach, verifying code and explaining trade-offs.

### 1.3 Global capability centres (GCCs) in India

- GCC ERA counted 54,923 live GCC openings at 1,326 employers on 3 December 2026; Bengaluru held 41.3% of city-tagged openings, and only 5.6% of postings that state experience were open to freshers [S22]. GCC hiring is mostly lateral, which suits a TCS engineer with a few years of experience.
- Assessments: reports describe HackerRank-based tests of coding, DSA and system architecture (JPMorgan's India GCC, November 2024, the most recent specific report found) [S23]. A typical loop is an OA, one or two technical rounds, design for senior roles and a managerial round. Company-specific loops were not verified in this session.

### 1.4 European employers

| Employer | Reported loop (2026) | Sources |
|---|---|---|
| Booking.com | HackerRank OA, recruiter or behavioural call, a pair-programming round on medium algorithmic problems framed in travel, currency or payment scenarios, then system design; interviewers ask how a proposal would be tested | [S24] [S25] [S26] |
| Adyen | An assessment with Java, concurrency and SQL, then a 60–75 minute technical review in which the candidate defends the submission line by line (Europe and US); in Bengaluru, one or two fresh live DSA or concurrent LLD problems instead | [S27] [S28] |
| Zalando | HR, an engineering-manager interview, live coding with two engineers (easy to medium), system design and a technical discussion; Zalando Outlet candidates report a Codility test with three problems in three hours | [S29] [S30] |

What this means: European loops weigh readable, tested code, collaborative coding and the ability to defend one's own decisions. The flagship's mocks should include a pair-programming format and a "defend your submission" review.

### 1.5 Online assessments

| Platform or employer | Format | Proctoring and rules | Sources |
|---|---|---|---|
| CodeSignal General Coding Assessment | 4 tasks of rising difficulty in 70 minutes, any order | Proctored invitations use webcam, screen and photo ID; AI not allowed; scored 200–600 on the scale introduced in 2025–26, with partial credit per passed test | [S31] [P], [S32] |
| CodeSignal Industry Coding Framework | A multi-level "build a system" task (for example a banking system or an in-memory database) | As above | [S33] |
| Amazon OA | About 90 minutes (interns) to about 2 hours (new grad, SDE II) | Browser use logged; no outside AI, no copy-paste | [S18] [S19] [S20] |
| HackerRank | The platform named most often in the Indian, GCC and European reports read for this note (Swiggy, JPMorgan's GCC, Booking.com, Adyen) | 2026 releases added an AI interviewer with stronger integrity controls [S34] [P]; HackerRank claims 93% accuracy in detecting unauthorised AI use [S35] [V] | |
| Codility | Used by some European teams (for example Zalando Outlet: three problems in three hours) | Not checked | [S30] |

Design consequence: OA drills must copy the real conditions: a fixed clock, two to four problems from easy to medium-hard, input read from standard input (so Java fast input matters even though LeetCode does not need it), hidden edge-case and performance tests, partial credit, no autocomplete and no copy-paste.

### 1.6 What interviewers score

- The Tech Interview Handbook's rubric scores communication, problem solving, technical competency (working, clean code) and testing [S36].
- Google's and Microsoft's own candidate guidance, as summarised by PracHub, stresses clarifying ambiguity, planning, explaining decisions, improving a first solution, writing clean code and testing it [S37]. Senior rounds put more weight on ambiguity and trade-offs [S38].
- HackerEarth's interviewer guidance uses problem understanding, approach and trade-offs, code quality and communication, scored before interviewers discuss the candidate [S39].

Design consequence: one rubric for every mock and timed set, each dimension scored 1–4 with written anchors: (1) understanding and clarifying questions; (2) approach, complexity and trade-offs; (3) correct, idiomatic Java; (4) testing and debugging, including edge cases chosen before running; (5) communication while coding; plus time to a working solution.

### 1.7 AI-era changes and what they mean for the course

| Change (2025–2026) | Evidence | Course response |
|---|---|---|
| AI-enabled rounds on an existing codebase | Meta (from October 2025), Google pilot (2026) [S10] [S14] [S15] | A late module with "read, fix, extend, speed up" drills on a small multi-file Java project; one simulated AI-enabled round where the learner must spot planted wrong suggestions |
| Return of in-person rounds | Google [S13] | Practise on paper or a plain editor, thinking aloud, under observation (see Behroozi 2020 in section 3.8) |
| Stronger monitoring | Amazon browser logging, HackerRank AI detection [S19] [S34] | State the integrity rule plainly: never use unapproved tools; train without them |
| Debugging and code-review tasks | Google's code comprehension round; Adyen's submission review [S15] [S27] | A "find the bug" item in every module, drawn from the learner's own defect-log categories |
| Practical multi-level builds in OAs | CodeSignal ICF [S33] | Covered by the System Design course's machine-coding work; link to it |

## 2. Topic and pattern frequency

### 2.1 What the widely used lists contain

Counts below use each list's published grouping, read on 23 December 2026 from tracker pages that reproduce the official lists [S40] [S41] [S42]. Families merge similar groups so that the lists can be compared.

| Family | Blind 75 | NeetCode 150 | LeetCode Top Interview 150 | Mean share |
|---|---|---|---|---|
| Arrays, strings, hashing (and matrix in the LeetCode list) | 8 (10.7%) | 9 (6.0%) | 38 (25.3%) | 14.0% |
| Two pointers | 3 (4.0%) | 5 (3.3%) | 5 (3.3%) | 3.6% |
| Sliding window | 4 (5.3%) | 6 (4.0%) | 4 (2.7%) | 4.0% |
| Stack, including monotonic stack | 1 (1.3%) | 7 (4.7%) | 5 (3.3%) | 3.1% |
| Binary search | 2 (2.7%) | 7 (4.7%) | 7 (4.7%) | 4.0% |
| Linked lists | 6 (8.0%) | 11 (7.3%) | 11 (7.3%) | 7.6% |
| Trees and BSTs | 11 (14.7%) | 15 (10.0%) | 21 (14.0%) | 12.9% |
| Tries | 3 (4.0%) | 3 (2.0%) | 3 (2.0%) | 2.7% |
| Heaps | 1 (1.3%) | 7 (4.7%) | 4 (2.7%) | 2.9% |
| Backtracking | 2 (2.7%) | 9 (6.0%) | 7 (4.7%) | 4.4% |
| Graphs (all) | 7 (9.3%) | 19 (12.7%) | 9 (6.0%) | 9.3% |
| Dynamic programming (including Kadane) | 12 (16.0%) | 23 (15.3%) | 16 (10.7%) | 14.0% |
| Greedy | 2 (2.7%) | 8 (5.3%) | 0 (see note) | 2.7% |
| Intervals | 5 (6.7%) | 6 (4.0%) | 4 (2.7%) | 4.4% |
| Math and geometry | 3 (4.0%) | 8 (5.3%) | 6 (4.0%) | 4.4% |
| Bit manipulation | 5 (6.7%) | 7 (4.7%) | 6 (4.0%) | 5.1% |
| Divide and conquer | 0 | 0 | 4 (2.7%) | 0.9% |

Notes. LeetCode's list has no greedy group (Jump Game, Gas Station and Candy sit under Array / String) and keeps 5 matrix problems in a "Matrix" group, merged here into arrays; NeetCode keeps its matrix problems under Math & geometry. NeetCode 150 groups (exact): Arrays & Hashing 9, Two Pointers 5, Sliding Window 6, Stack 7, Binary Search 7, Linked List 11, Trees 15, Tries 3, Heap 7, Backtracking 9, Graphs 13, Advanced Graphs 6, 1-D DP 12, 2-D DP 11, Greedy 8, Intervals 6, Math & Geometry 8, Bit Manipulation 7 [S41]. Its difficulty mix is about 28 easy, 97–100 medium and 22–25 hard, depending on the source [S43].

Other lists:

- **Grind 75 and Grind 169** (Yangshun Tay, author of Blind 75): a pool of 169 questions chosen by popularity, frequency, topic coverage and like ratio, then ranked by value [S44]. The default 8-week plan's topic counts begin Array 11, Binary 1, Binary Search 5, Binary Search Tree 3, Binary Tree 9, Dynamic Programming 5, Graph 10, Hash Table 1, Heap 4, Linked List 5, Matrix 1, Recursion 3 (the snippet was cut off at Stack) [S45]. The full 169 breakdown renders in the browser and could not be extracted; compute it at build time.
- **Striver's A2Z sheet** (takeUforward): the official page describes about 450 learning items (400+ practice problems and 50 theory lessons) in 19 modules and 95 sections [S46]. Third-party counts differ: 474 problems (152 easy, 186 medium, 136 hard) in August 2026, and 495 items on the live page in November 2026 [S47] [S48]. It is breadth-first (basics, sorting, arrays, binary search, strings, linked lists, recursion, bit manipulation, stacks and queues, sliding window, heaps, greedy, trees, BSTs, graphs, DP, tries), which suits a complete syllabus scaffold.
- **Striver's SDE sheet:** 191 problems in 27 sections [S49]; takeUforward also now lists a 179-problem sheet in 17 modules [S50].

### 2.2 What company tags and interview reports add

- LeetCode's company frequency data is a paid feature and not published. GitHub scrapes exist but go stale and may breach LeetCode's terms; do not build the course on them.
- One public analysis of 2020–21 company sets (Meta, Google, Amazon, Bloomberg, and a combined Apple, Uber, Flipkart and Swiggy set) lists 84 problems that appear across all of them. Grouped by Blind 75 categories, the README lists about 24 array, 19 string, 12 tree, 10 dynamic programming, 7 linked-list, 4 graph, 4 heap, 2 binary and 1 interval problem [S51]. The data is old, but it agrees with the lists: arrays and strings are the most common starting point, then trees, DP and linked lists, with recurring classics such as LRU Cache, Merge Intervals, Number of Islands, Course Schedule and top-k problems.
- 2026 Flipkart reports name topological sort, a rate-limiter API, a shortest path with at most K stops, House Robber and sliding window [S2] [S3].

### 2.3 Pattern taxonomy with tiers

The tiers are a synthesis of 2.1, 2.2 and the reports in section 1. They are judgements, not measured frequencies.

| Tier | Patterns |
|---|---|
| 1. Very common (expect in most loops; master to fluency) | Hashing and frequency counts; two pointers (opposite ends, fast and slow); sliding window (fixed and variable); prefix sums and difference arrays; sorting with comparators; binary search on an index and on the answer; stack and monotonic stack; linked-list surgery (reverse, merge, cycle detection); binary-tree DFS (pre-, in-, post-order) and BFS (level order); BST invariants; heaps and top-k; intervals (merge, insert, meeting rooms); grid and graph BFS and DFS (islands, flood fill); backtracking for subsets, permutations and combinations; 1-D DP (House Robber, Coin Change); small data-structure design (LRU cache, min stack) |
| 2. Common | Topological sort (Kahn's algorithm and DFS); union-find; Dijkstra and BFS over expanded state (for example K stops); grid DP; string DP (LCS, edit distance, palindromes); 0/1 and unbounded knapsack; LIS in O(n log n); tries; greedy with an exchange argument (Jump Game, Gas Station, Task Scheduler); monotonic deque (sliding-window maximum); bit-manipulation basics; matrix traversal and in-place rotation; quickselect; multi-source BFS |
| 3. Occasional | Interval DP; tree DP (maximum path sum, House Robber III); bitmask DP over small n; segment tree and Fenwick tree; string matching (KMP, Z-function, rolling hash); minimum spanning trees (Kruskal, Prim); 0-1 BFS; Bellman–Ford; line sweep with events; reservoir sampling and randomisation; number theory (gcd, fast modular exponentiation, sieve); meet in the middle; time-based or iterator designs (Time Based Key-Value Store) |
| 4. Rare, but asked at top companies and in hard OAs | Strongly connected components; bridges and articulation points; digit DP; DP optimisations (monotonic queue, divide and conquer, convex hull trick); suffix arrays and automata; maximum flow and bipartite matching; Manacher's algorithm; square-root decomposition and Mo's algorithm; heavy-light decomposition; persistent structures |

Suggested allocation of practice volume (my proposal from the shares above, weighted up for harder families): arrays, strings, hashing, two pointers, sliding window and prefix sums about 25%; trees, BSTs and tries about 15%; graphs about 13%; DP about 17%; linked lists, stacks, queues and heaps about 13%; binary search, intervals and greedy about 10%; backtracking about 5%; bits and maths about 2%. Tier 4 stays in optional "Go deeper" pages that link to CSES and CP-Algorithms.

## 3. Learning science for programming problem solving

Each entry gives the citation, the key finding (with numbers where the source states them) and the design implication. All are additions to the guide's existing research list.

### 3.1 Explicit problem-solving stages and metacognition

- **Loksa, Ko, Jernigan, Oleson, Mendez & Burnett (2016).** "Programming, problem solving, and self-awareness: effects of explicit guidance." *CHI 2016.* https://doi.org/10.1145/2858036.2858252 [S52]. Finding: in two 2-week web-development camps with 48 high-school students, explicit teaching of six problem-solving stages (reinterpret the prompt, search for analogous problems, search for solutions, evaluate a potential solution, implement it, evaluate the implementation), with prompts to track which stage one is in, increased productivity, independence, programming self-efficacy, metacognitive awareness and growth mindset. Implication: the guide's six pre-coding questions already cover stages 1–4; name the stage on each step of the time ladder and add a one-tap "Which stage am I in?" check at each hint, logged with the attempt.
- **Prather et al. (2018).** "Metacognitive difficulties faced by novice programmers in automated assessment tools." *ICER 2018.* https://doi.org/10.1145/3230977.3230981 [S53]. Finding: novices usually cannot say where they are in the process; observed difficulties include building a wrong model of the problem and a false sense of progress once some tests pass. Implication: when the learner's own tests pass, require one answer to "which input would break this?" before submission; keep hidden edge-case tests.
- **Prather, Pettit, Becker, Denny, Loksa, Peters, Albrecht & Masci (2019).** "First things first: providing metacognitive scaffolding for interpreting problem prompts." *SIGCSE 2019*, best paper in the CS education track. https://doi.org/10.1145/3287324.3287374 [S54] [S55]. Finding: misreading the prompt is an early error that blocks progress; the intervention had students correctly solve a test case before writing code. Effect sizes were not extracted in this session; check the paper before quoting numbers. Implication: make "work one example by hand and state the expected output" a gate before the editor opens (it matches question 3 of the guide, "a hand example").
- **Prather, Reeves, Leinonen, MacNeil, Randrianasolo, Becker, Kimmel, Wright & Briggs (2024).** "The widening gap: the benefits and harms of generative AI for novice programmers." *ICER 2024.* https://doi.org/10.1145/3632620.3671116 [S56]. Finding: in 21 lab sessions with observation, interviews and eye tracking, 20 of 21 students finished the task with GenAI tools, but strong students used the tools to speed up work they already understood while struggling students' metacognitive difficulties persisted or grew, and several finished believing they had done better than they had. Implication: AI off in practice; any later AI module requires a written plan before prompting and a "what did the AI get wrong?" note after.
- **LaToza, Arab, Loksa & Ko (2020).** "Explicit programming strategies." *Empirical Software Engineering.* https://arxiv.org/abs/1911.00046 [S57]. Finding: developers given explicit, step-by-step strategies were objectively more successful on design and debugging tasks, though they felt more constrained. Implication: write each pattern as a strategy card (trigger in the statement, steps, invariant, checks, Java template).

### 3.2 Reading and tracing before writing

- **Lister et al. (2004).** "A multi-national study of reading and tracing skills in novice programmers." *ITiCSE working group reports.* https://doi.org/10.1145/1044550.1041673 [S58]. Finding: after a first programming course, many students across several countries could not reliably predict what short code would do or choose the missing line, suggesting a fragile grasp of skills that problem solving depends on.
- **Lopez, Whalley, Robbins & Lister (2008).** "Relationships between reading, tracing and writing skills in introductory programming." *ICER 2008.* https://doi.org/10.1145/1404520.1404531 [S59]. Finding: in end-of-semester exam data, tracing iterative code and explaining code in plain English together accounted for 46% of the variance in code-writing scores.
- **Venables, Tan & Lister (2009).** "A closer look at tracing, explaining and code writing skills in the novice programmer." *ICER 2009.* https://doi.org/10.1145/1584322.1584336 [S60]. Finding: with new exam data, the relationships between tracing, explaining and writing held but were non-linear rather than simple straight-line correlations.
- **Lister, Fidge & Teague (2009).** "Further evidence of a relationship between explaining, tracing and writing skills in introductory programming." *ITiCSE 2009* [S105]. Finding: students who could not trace code usually could not explain it, and students who did reasonably well at writing code had usually acquired both skills.
- **Xie, Loksa, Nelson, Davidson, Dong, Kwik, Tan, Hwa, Li & Ko (2019).** "A theory of instruction for introductory programming skills." *Computer Science Education* 29(2–3). https://doi.org/10.1080/08993408.2019.1565235 [S61]. Finding: proposes four skills learned in order (tracing code, writing correct syntax, comprehending templates, writing code with templates) and argues that explicit, incremental teaching lowers cognitive demand.

Implication for all four: for each pattern, run the sequence trace (predict variables after each iteration on a tiny input), explain (one sentence: what the loop maintains), complete (Parsons or fill-the-blank), then write from a blank editor. Treat each pattern explicitly as a Java template, then vary it.

### 3.3 Parsons problems

- **Parsons & Haden (2006).** "Parson's programming puzzles: a fun and effective learning tool for first programming courses." *ACE 2006*, CRPIT 52, 157–163 (not re-checked). Introduces ordering mixed-up code lines, with distractors.
- **Ericson, Margulieux & Rick (2017).** "Solving Parsons problems versus fixing and writing code." *Koli Calling 2017.* https://doi.org/10.1145/3141880.3141895 [S62]. Finding: two-dimensional Parsons problems with distractors (order and indentation) took significantly less time than fixing the same code or writing it, with no significant difference in learning or in retention a week later.
- **Ericson, Foley & Rick (2018).** "Evaluating the efficiency and effectiveness of adaptive Parsons problems." *ICER 2018.* https://doi.org/10.1145/3230977.3231000 [S63]. Starting point: Parsons problems are more efficient than writing code and as effective, but not every student completes them. The study evaluates adaptive Parsons problems, which simplify themselves (for example by removing distractors) when a learner struggles; check the paper for its detailed results before quoting them.
- **Hou, Ericson & Wang (2022).** "Using adaptive Parsons problems to scaffold write-code problems." *ICER 2022* [S64]. Finding: Parsons scaffolds cut the time students spent on write-code problems, but neither condition showed a significant pre-test to post-test gain in that study.

Implication: use 2-D Parsons problems in Java (blocks include braces; distractors are realistic bugs such as `<=` for `<`, a missing `left++`, or `int` where `long` is needed) as the quick "partly completed example" step, especially on the iPhone. Keep blank-editor retries as the real test of learning.

### 3.4 Subgoal labels

- **Margulieux, Guzdial & Catrambone (2012).** "Subgoal-labeled instructional material improves performance and transfer in learning to develop mobile applications." *ICER 2012* (ICER Lasting Impact Award, 2023). https://doi.org/10.1145/2361276.2361291 [S65]. Finding: grouping steps under labels that state their purpose improved performance on new tasks.
- **Morrison, Margulieux & Guzdial (2015).** "Subgoals, context, and worked examples in learning computing problem solving." *ICER 2015.* https://doi.org/10.1145/2787622.2787733 [S66]. Finding: in a text-based CS1 task, the expected gains for students given subgoal labels did not replicate; the authors suggest programming may place different demands on learners than maths or science.
- **Margulieux, Morrison & Decker (2020).** "Reducing withdrawal and failure rates in introductory programming with subgoal labeled worked examples." *International Journal of STEM Education* [S67]. Finding: subgoal learning consistently improved scores on quizzes taken within a week of learning a procedure, but not on summative exams. Morrison and colleagues' aggregation of three loop studies also reports mixed results [S68].
- **A Cognitive Science Society proceedings paper by Margulieux and colleagues** (eScholarship item 35z8842x; confirm authors and year at build time). Finding: learners did best when they received either hints about the subgoals or feedback on the labels they wrote themselves, but not both [S69].

Implication: label the steps of every worked solution ("set up the window", "expand", "shrink until valid", "record the answer"); on the second example, ask the learner to write the labels and give feedback. Do not rely on labels for long-term retention; spacing and retrieval carry that.

### 3.5 Interleaving in real classrooms

- **Rohrer, Dedrick & Burgess (2014).** "The benefit of interleaved mathematics practice is not limited to superficially similar kinds of problems." *Psychonomic Bulletin & Review* 21(5), 1323–1330. https://doi.org/10.3758/s13423-014-0588-3 [S70]. Finding: test scores were 72% for material practised interleaved against 38% for blocked practice (d = 1.05), even when the problem types looked different.
- **Rohrer, Dedrick & Stershic (2015).** "Interleaved practice improves mathematics learning." *Journal of Educational Psychology* 107(3), 900–908. https://doi.org/10.1037/edu0000001 [S71]. Finding: interleaving gave higher scores on both the immediate and the delayed test (d = 0.42 and 0.79).
- **Rohrer, Dedrick, Hartwig & Cheung (2020).** "A randomized controlled trial of interleaved mathematics practice." *Journal of Educational Psychology* 112(1), 40–52. https://doi.org/10.1037/edu0000367 [S72]. Finding: in a preregistered cluster trial with 54 seventh-grade classes over four months, an unannounced test a month later gave 61% for interleaved against 38% for blocked practice (d = 0.83; 95% CI 0.68 to 0.97), and the benefit held for each of the 15 teachers.

Implication: interleaving trains choosing the method, which is the core interview skill (which pattern fits?). After each block, give mixed sets where the pattern is not named; reveal the pattern label only after the attempt; add a 60-second "statement to pattern" drill. Tell the learner that mixed sets feel harder and that this is expected.

### 3.6 Generation and desirable difficulties

- **Slamecka & Graf (1978).** "The generation effect: delineation of a phenomenon." *Journal of Experimental Psychology: Human Learning and Memory* 4(6), 592–604. https://doi.org/10.1037/0278-7393.4.6.592. Finding: items people generate themselves are remembered better than items they only read.
- **Bertsch, Pesta, Wiscott & McDaniel (2007).** "The generation effect: a meta-analytic review." *Memory & Cognition* 35(2), 201–210. https://doi.org/10.3758/BF03193441 [S73]. Finding: across 445 effect sizes from 86 studies, generating beat reading by about 0.40 standard deviations, with sizeable variation by moderators such as test type and delay.
- **Bjork (1994).** "Memory and metamemory considerations in the training of human beings." In J. Metcalfe & A. Shimamura (Eds.), *Metacognition: Knowing about knowing* (pp. 185–205). MIT Press (not re-checked). Finding: conditions that slow visible progress during practice (spacing, interleaving, variation, generation, less frequent feedback) often improve retention and transfer, so performance during practice is a poor guide to learning.

Implication: commit before every reveal (predict the output, name the pattern, write the invariant, guess the complexity). Progress pages should show delayed-retry pass rates and fresh-variant success, not daily solved counts.

### 3.7 Algorithm visualisation and engagement

See section 7 for Hundhausen, Douglas & Stasko (2002), Naps et al. (2002) and Grissom, McNally & Naps (2003).

### 3.8 Performance while being watched

- **Behroozi, Shirolkar, Barik & Parnin (2020).** "Does stress impact technical interview performance?" *ESEC/FSE 2020.* https://doi.org/10.1145/3368089.3409712 [S74]. Finding: in a comparison of a traditional whiteboard interview with a private setting, simply being watched by an interviewer more than halved performance, and stress and cognitive load were significantly higher in the traditional format. Implication: practise under mild observation from the midpoint (recorded think-aloud solves, peer mocks), teach a short think-aloud script so that talking stops being extra load, and start mocks with a warm-up problem.

### 3.9 How these fit the existing 90-day guide

| Existing feature | Change suggested by the evidence |
|---|---|
| Time ladder (hints at about 20, 28 and 33 minutes, solution at 40, cap at 60) | Keep. Add a "hand-solved test case" gate before minute 12 (Prather 2019) and a stage check at each hint (Loksa 2016) |
| Six pre-coding questions | Name each with its problem-solving stage; add "write the invariant as a comment before coding" |
| Spaced retries at +1, +3, +7 and +14 days | Keep. Mix each retry day with an unseen problem from a different pattern (interleaving) |
| Insight cards | Add fields for the recognition cue and the subgoal labels; phrase the front as a retrieval question ("What in a statement signals a monotonic stack?") |
| Defect log | Use fixed categories (off-by-one, overflow, `Integer` and `==`, mutated map keys, missed empty input, wrong loop invariant); each category links to a short tracing drill and a "find the bug" item |

## 4. Free resources and their status

| Resource | What it offers | Status (23 Dec 2026) | Best use in the course |
|---|---|---|---|
| CSES Problem Set (cses.fi) | 400 problems after a May 2025 update added 100 [S75] [P]. Sections: Introductory Problems, Sorting and Searching, Dynamic Programming, Graph Algorithms, Range Queries, Tree Algorithms, Mathematics, String Algorithms, Geometry, Advanced Techniques, Sliding Window Problems, Interactive Problems, Bitwise Operations, Construction Problems, Advanced Graph Problems, Counting Problems, Additional Problems I and II [S75]. A third-party note says the team plans to grow towards 1,000 [S76] [S] | Verified | Stretch track, Tier 3–4 practice, Java fast-I/O practice. Its judge has been reported slow for Java, so test locally first [S77] |
| Laaksonen, *Competitive Programmer's Handbook* (cses.fi/book) | Free book that accompanies CSES [S78] | Page verified; edition not checked | Theory for Tier 3–4 topics |
| CP-Algorithms (cp-algorithms.com) | Community-maintained articles on algorithms (originally translated from e-maxx) | Not re-checked | Reference for segment trees, string algorithms, flows |
| USACO Guide (usaco.guide) | Bronze to Platinum modules with curated problems; its "How to Practice" is already cited | Not re-checked | Ladder structure and solution-reading advice |
| AtCoder Educational DP Contest (atcoder.jp/contests/dp) | 26 classic DP problems, A to Z | Not re-checked | DP state-design practice |
| Codeforces EDU (codeforces.com/edu/courses) | Step-by-step courses with practice sets (for example binary search, two pointers, segment tree, disjoint sets, suffix array) | Not re-checked | Deep dives on binary search and union-find |
| LeetCode study plans | Top Interview 150 (23 groups, section 2.1) and LeetCode 75; Java runs on OpenJDK 25 [S79] [P] | Groups verified via tracker [S42] | Main interview-style practice; link problems, never copy statements |
| NeetCode (neetcode.io) | NeetCode 150 (Blind 75 plus 75) and NeetCode 250 (150 plus 100, aimed at beginners), with a roadmap and videos [S80] [P] | Verified | Ordering and alternative explanations |
| Striver (takeuforward.org) | A2Z sheet and SDE sheet (section 2.1) | Verified; counts vary by source | Indian interview-style coverage checklist |
| MIT 6.006 Introduction to Algorithms (OCW, Spring 2020) | Lectures, notes and problem sets | Not re-checked | Proofs and complexity foundations |
| Princeton Algorithms (Sedgewick & Wayne; Coursera Parts I and II; algs4 booksite) | A Java-based course with reference code | Not re-checked | Java reference implementations (union-find, sorting, symbol tables, graphs) |
| Erickson, *Algorithms* (2019, free PDF) | Rigorous treatment of recursion, DP and graphs | Not re-checked | "Go deeper" readings |
| Cormen, Leiserson, Rivest & Stein, *Introduction to Algorithms*, 4th edition (MIT Press, 2022) | Standard reference | Not re-checked | Proofs and amortised analysis |
| Skiena, *The Algorithm Design Manual*, 3rd edition (Springer, 2020) | Practical design advice and a problem catalogue | Not re-checked | Mapping problems to techniques |
| VisuAlgo (visualgo.net, National University of Singapore) | Animations that accept the learner's own input, e-lectures, and an online quiz that generates and grades questions [S81] [P] | Verified (pages dated 2023–24) | Link for sorting, data structures and graph algorithms; warn that look-alike domains exist (for example visualgo.org) [S82] |
| Python Tutor (pythontutor.com) | Step-by-step execution visualiser; in 2026 its Java visualiser moved from Java 8 to Java 25 and gained collections (ArrayList, HashMap), 2-D arrays, wrapper objects and Scanner input; code runs on its servers [S83] [P] | Verified | Tracing the learner's own Java (online only) |
| USFCA Data Structure Visualizations (David Galles) | HTML5 animations that also run on iPhone [S84] [P] | Verified | Heaps, BSTs, balanced trees, hashing, graph algorithms |
| Hello Algo (hello-algo.com) | Open-source DS&A book with about 500 animated diagrams, code in 14 languages including Java, and about 3,000 community questions and answers [S85] [P] | Verified; licence not checked | Beginner-friendly visuals; check the licence before reusing any image |

## 5. Java for DSA (December 2026)

### 5.1 Versions and judges

- Java 25 is the current LTS (September 2025), and Oracle JDK 25 is free for all users [S86]. JDK 27 reached general availability on 15 September 2026 with nine JEPs, including G1 as the default collector everywhere and compact object headers on by default [S87] [P], [S88]. JDK 28 is planned for March 2027 and the next LTS, Java 29, for September 2027 [S89] [P].
- LeetCode runs OpenJDK 25 [S79] [P]. HackerRank's candidate help cites Java 21 as an example and shows exact versions in each test's Execution Environment panel [S90] [P]. Codeforces offers Java 21 (64-bit), judging by 2024 contest posts [S91]; the other Java versions it offers, including whether Java 25 has been added, were not confirmed. CSES's Java version was not confirmed in this session.
- Recommendation: write all course code at the Java 21 language level (records, pattern matching for `switch`, sequenced collections), which compiles on every judge above. Mark Java 25 conveniences (compact source files with an instance `main`, `IO.println`) as "local only".

### 5.2 Modern features that help DSA code

| Feature | Since | Use in DSA code |
|---|---|---|
| Records | Java 16 | `record Cell(int r, int c) {}` as `HashSet` or `HashMap` keys with value equality; BFS states |
| Pattern matching for `switch` and record patterns | Java 21 | Readable handling of event types in sweep-line code and parsers |
| Sequenced collections (`getFirst`, `getLast`, `reversed`, `addFirst`) | Java 21 | End access on `ArrayList`, `LinkedHashMap` and `LinkedHashSet` |
| `Math.clamp`, `StringBuilder.repeat` | Java 21 | Small conveniences |
| `HashMap.newHashMap(n)` | Java 19 | Pre-sizing by expected entries (the constructor argument is a capacity, not an entry count) |
| Unnamed variables `_` | Java 22 | Ignoring unused lambda parameters or loop variables |
| Compact source files, instance `main`, `java.lang.IO` | Java 25 | Scratch files run with `java Main.java` and no build step |
| Single-file source launch | Java 11 | `java Solution.java` runs a harness without compiling first (used in section 6) |

Staples to teach explicitly: `ArrayDeque` instead of `Stack` or `LinkedList`; `PriorityQueue` with `Comparator.comparingInt`; `TreeMap` and `TreeSet` (`floorKey`, `ceilingKey`, `headMap`); `Arrays.fill`, `Arrays.sort` and `Collections.sort`; `Integer.compare`.

### 5.3 Pitfalls

| Pitfall | What goes wrong | Fix |
|---|---|---|
| Autoboxing in hot paths | `List<Integer>` and `Map<Integer, Integer>` allocate an object per value, costing memory and time on 10^6 elements | Primitive arrays, counting arrays, sorting primitives |
| `Integer` cache and `==` | `Integer.valueOf` caches −128 to 127 by default, so `==` on two `Integer` objects seems to work for small values and fails for larger ones; the classic bug is `map.get(a) == map.get(b)` | `equals`, `intValue()` or `Objects.equals` |
| `List.remove(int)` against `remove(Object)` | `list.remove(x)` with an `int` argument removes by index | `list.remove(Integer.valueOf(x))` |
| Comparator by subtraction | `(a, b) -> a - b` overflows for large values and breaks sorting | `Integer.compare(a, b)` or `Comparator.comparingInt` |
| `int` overflow | Sums, products and `(lo + hi) / 2` overflow | `long`, `lo + (hi - lo) / 2`, `Math.addExact` in tests |
| Recursion depth | Default thread stacks are small (often about 1 MB, platform dependent), so a DFS 10^5 levels deep throws `StackOverflowError` | Iterative DFS with `ArrayDeque`; where a judge allows it, run the solution in `new Thread(null, task, "main", 1 << 26)` |
| Slow input | `Scanner` is slow for 10^5 or more tokens | `BufferedReader` with `StringTokenizer`, or a byte-buffer reader; `PrintWriter` or `StringBuilder` for output |
| Adversarial sorting | `Arrays.sort(int[])` (dual-pivot quicksort) has been driven to quadratic time by anti-quicksort tests on Codeforces with older JDKs | Shuffle before sorting, or sort objects; JDK 14 reworked the primitive sort (JDK-8226297), reportedly with a heapsort fallback; verify before calling it safe |
| Mutating hash keys | Changing a key's fields after insertion makes entries unreachable | Immutable keys (records) |
| String building | `+=` in a loop is quadratic | `StringBuilder` |
| `char` arithmetic | `c + 1` is an `int`; index maths with `s.charAt(i) - 'a'` needs care | Explicit casts and helper methods |

## 6. Running Java in an offline single-file HTML page

Constraints from Part B (B1): one offline file, aim under 3 MB and never over 8 MB; a CSP that blocks network requests; one allowed exception for a large runtime loaded only after a clearly labelled button press, from one allowed origin, with an offline alternative; and never mark an exercise passed unless real code ran.

| Option | Status (Dec 2026) | In-browser `javac`? | Fidelity to the JVM | Size and offline use | Licence | Verdict |
|---|---|---|---|---|---|---|
| CheerpJ 5.0 (Leaning Technologies) | Released 2 November 2026. Java 8, 11, 17 and 21 supported, Java 25 in preview; every version ships the full JDK, so `javac` and `jshell` run in the browser; an opt-in WasmGC engine is not yet production-ready, and CheerpJ 6.0 is planned for early 2027 [S92] [P], [S93] | Yes, OpenJDK's own | High: built from unmodified OpenJDK sources with a JIT-based JVM in WebAssembly | Static files fetched on demand, far beyond 8 MB (measure at build time). Community use loads from the CheerpJ CDN at `cjrtnc.leaningtech.com` [S94] [P]; the 5.0 announcement places self-hosting and redistribution in paid Enterprise application licences, and the documentation says to check when self-hosting needs a licence [S92] [S95] | Community licence free for personal, educational and hobby use, technical evaluation and non-commercial open source; without a key it shows a non-commercial licence notice [S92] [S94] | Best fit for the B1 exception: button press, internet, one origin |
| TeaVM 0.17 with teavm-javac | TeaVM publishes a bootstrap compiler: a slightly patched `javac` plus TeaVM, compiled into one Wasm GC module that turns Java source into Wasm GC in the browser with no server; it powers TeaVM's playground [S96] [P]. Forks package it as an offline, self-contained library (compiler module plus class-library files, with a JavaScript fallback) [S97] [S98] | Yes (from OpenJDK 25 sources in the fork) | Medium: TeaVM's own class-library subset; some programs need changes; edge behaviour and speed differ from HotSpot | Self-hostable; total size likely well over 8 MB (measure). The Wasm GC path needs JSPI and string built-ins, otherwise the slower JavaScript build runs | TeaVM is Apache 2.0 (check each fork's licence) | Viable self-hosted fallback on the hosting origin; not inside the single file |
| GraalVM Web Image (`native-image --tool:svm-wasm`) | Ahead-of-time compiles a fixed JVM application into a WebAssembly module with a JavaScript wrapper for browsers or Node.js [S99] [P] | No: compiles on the build machine | High for the precompiled program | Per-application output; size not measured | Check GraalVM licence terms | Only for precompiling course-owned Java (for example, a widget engine); not for learner code |
| J2CL's Wasm backend (Google) | Experimental Java-to-Wasm GC transpiler [S100] | No | Medium | Build time only | Apache 2.0 | Not suitable |
| Bytecoder, JWebAssembly | Bytecode-to-Wasm or JavaScript translators; project activity not checked in this session [S101] | No | Low to medium | Build time only | Varies | Not recommended |
| Python Tutor (server-side) | Java 25 visualiser since 2026 [S83] | Not applicable | High (a real JVM on its server) | Online only | Free website | Link out for tracing; not an in-page runtime |

Recommendation:

1. **Default, offline and always available:** no Java runs inside the page. For each coding task the page generates a single-file harness (`Solution.java` with a `main` that runs the stored test cases, prints a pass or fail line per case and a checksum) and its input files, downloadable singly or as a zip. The learner runs `java Solution.java` in WSL or Windows and pastes the summary line back; the page compares the checksum with the expected value and records "Passed (local run)", or "Self-checked" when nothing is pasted. Tracing, Parsons, prediction and pattern-recognition tasks are checked in JavaScript because they need no JVM.
2. **Optional, online, behind a button:** "Run in the browser (needs internet)" loads CheerpJ 5 from `cjrtnc.leaningtech.com`, with only that origin allowed in the CSP, compiles the learner's code with real `javac` and runs the same harness. Use the Community licence while the course stays personal or educational and non-commercial; re-check the terms before any public hosting.
3. **Fallback if CheerpJ's terms or download size are unacceptable:** host teavm-javac on the same origin as the hosted copy (for example GitHub Pages), load it on demand, and label results "TeaVM runtime: edge cases may differ from the JVM".
4. Do not use GraalVM Web Image or other ahead-of-time tools for learner code.
5. On iPhone, expect neither runtime to be comfortable (download size; Wasm GC and JSPI support in Safari must be checked); the phone experience should centre on tracing, Parsons problems, flashcards and pattern drills.

## 7. Algorithm animations: what works and what to link

### 7.1 Evidence

- **Hundhausen, Douglas & Stasko (2002).** "A meta-study of algorithm visualization effectiveness." *Journal of Visual Languages and Computing* 13(3), 259–290. https://doi.org/10.1006/jvlc.2002.0237 [S102]. Finding: across 24 experimental studies, what learners did with a visualisation mattered more than what it showed; studies in which learners actively engaged (predicting, answering, building) were more likely to find a benefit than studies in which learners only watched.
- **Naps et al. (2002).** "Exploring the role of visualization and engagement in computer science education." ITiCSE working group report, *SIGCSE Bulletin* 35(2), 131–152. https://doi.org/10.1145/960568.782998 [S103]. Finding: proposes the engagement taxonomy (no viewing, viewing, responding, changing, constructing, presenting) and argues that learning rises with the level of engagement.
- **Grissom, McNally & Naps (2003).** "Algorithm visualization in CS education: comparing levels of student engagement." *SoftVis 2003.* https://doi.org/10.1145/774833.774846 [S104]. Finding: learning increased with the engagement level, and visualisation had more effect when students had to do more than watch.
- **Tversky, Morrison & Bétrancourt (2002).** "Animation: can it facilitate?" *International Journal of Human-Computer Studies* 57(4), 247–262 (not re-checked). Finding: many apparent benefits of animation disappear against equally informative static graphics; animation helps when it matches the conceptual change and is slow, segmented and controlled by the learner.

### 7.2 Design rules for the flagship's visualisers

- Ask for a prediction before each step (which pointer moves, which item leaves the heap, which DP cell fills next), then reveal and explain in words.
- Step under the learner's control, with no autoplay by default; segment by subgoal (expand, shrink, record).
- Let learners change the input and construct states (drag the pointer, fill the cell), not just watch.
- Show the invariant in words beside the picture, the Java line that produced the step, and the variable values.
- Offer static snapshots for printing and review, and a reduced-motion mode.
- Log each prediction as a retrieval attempt; misses feed the spaced-retry queue.

### 7.3 Visualisers worth linking (all online; link rather than embed)

VisuAlgo for sorting, data structures and graph algorithms, with custom input and quizzes; USFCA's visualisations for heaps, trees and hashing (they run on iPhone); Python Tutor for stepping through the learner's own Java 25 code; Hello Algo for beginner-friendly animated explanations with Java code.

## 8. Verify at build time

1. Interview formats and AI policies per employer, with dates: Meta's AI-enabled round, Google's code-comprehension pilot and in-person rounds, Amazon's AI rule and OA length, Flipkart, Razorpay, Swiggy, Booking.com, Adyen and Zalando.
2. CodeSignal GCA rules and scale; HackerRank's Java versions per test; Codeforces's Java versions (is Java 25 offered?); CSES's Java version and time limits.
3. List contents: Blind 75, NeetCode 150 and 250, Grind 169 (compute the topic breakdown from the live list), LeetCode Top Interview 150, Striver A2Z and SDE counts.
4. CSES total (400 at the time of writing) and section names.
5. Java: latest release (JDK 27), LTS (25), JDK 28 features, and that every code sample compiles at the Java 21 level.
6. CheerpJ: version (5.0), Java 25 status (preview at the time of writing), licence terms for a free course hosted publicly, CDN origin and download size; TeaVM version (0.17) and the size of the teavm-javac bundle; Wasm GC and JSPI support in iPhone Safari.
7. Python Tutor's Java version and features; VisuAlgo's official domain; Hello Algo's licence before reusing images.
8. The JDK primitive-sort change (JDK-8226297) before claiming resistance to anti-quicksort tests.
9. Prather et al. (2019) effect sizes before quoting any number from it.

## 9. Source register

All read or searched on 23 December 2026. Dates are those shown by the page or the search listing; "n.d." means none was shown.

| ID | Source | Date | URL |
|---|---|---|---|
| S1 | Final Round AI, "Flipkart Interview Process: SDE and Machine Coding Guide" [S] | 17 Aug 2026 | https://finalroundai.com/blog/flipkart-interview-process |
| S2 | Interview Query, "Flipkart Software Engineer interview experience (July 2026)" [S] | 29 Nov 2026 | https://www.interviewquery.com/guides/flipkart-software-engineer/experiences/5687 |
| S3 | Interview Query, "Flipkart Software Engineer interview experience (June 2026)" [S] | 29 Nov 2026 | https://www.interviewquery.com/guides/flipkart-software-engineer/experiences/5688 |
| S4 | Final Round AI, "Razorpay Interview Process" [S] | 17 Aug 2026 | https://www.finalroundai.com/blog/razorpay-interview-process |
| S5 | TechPrep, "Razorpay Interview Questions (2027)" [S] | 16 Dec 2026 | https://www.techprep.app/companies/razorpay |
| S6 | Interview Query, "Razorpay Software Engineer Interview Guide 2026" [S] | 2 Dec 2026 | https://www.interviewquery.com/guides/razorpay-software-engineer |
| S7 | Final Round AI, "Swiggy Interview Process" [S] | 17 Aug 2026 | https://www.finalroundai.com/blog/swiggy-interview-process |
| S8 | Design Gurus, "What Is the Swiggy Interview Process Like? (Round by Round)" [S] | 22 Sep 2026 | https://www.designgurus.io/answers/detail/what-is-the-swiggy-interview-process-like-round-by-round |
| S9 | TechPrep, "Swiggy Software Engineer Interview Process (2027)" [S] | 17 Dec 2026 | https://www.techprep.app/blog/swiggy-interview-process |
| S10 | AlgoMonster, "Meta AI Coding Interview (2026): Format, Scoring & Prep" [S] | 2 Dec 2026 | https://algo.monster/ai-coding-interview/meta |
| S11 | TechInterview.coach, "Meta's AI-Assisted Coding Interview" [S] | 20 Nov 2026 | https://techinterview.coach/blog/meta-ai-assisted-coding-interview |
| S12 | PracHub, "Meta's AI-Enabled Coding Interview: What to Expect in 2026" (35 candidate reports) [S] | 3 Nov 2026 | https://prachub.com/resources/meta-ai-coding-interview |
| S13 | TechScreen, "Google Interview Process 2026" [S] | 1 Sep 2026 | https://www.techscreen.app/articles/google-technical-interview-process-2026 |
| S14 | Business Insider, "How Google Is Shaking up Its Interview Process With AI" (press, based on internal documents) | 20 Oct 2026 | https://www.businessinsider.com/google-interview-process-ai-gemini-coding-comprehension-software-engineer-2026-10 |
| S15 | N. Singh, "Google Changed Its Interview. The Two Gates Didn't." (Substack, citing Levelop, May 2026) [S] | 21 Nov 2026 | https://nitinsingh717.substack.com/p/google-changed-its-interview-the |
| S16 | AlgoMonster, "Google AI Coding Interview (2026): Code Comprehension Round" [S] | 4 Dec 2026 | https://algo.monster/ai-coding-interview/google |
| S17 | Business Insider, "Amazon Loves AI, Except When Candidates Use It in Job Interviews" (press) | 27 Feb 2025 | https://www.businessinsider.com/amazon-stop-people-using-ai-cheat-job-interviews-2025-2 |
| S18 | Final Round AI, "Amazon Online Assessment: Format, Timing and AI Round" [S] | 16 Dec 2026 | https://www.finalroundai.com/blog/amazon-online-assessment |
| S19 | ShadeCoder, "Is Amazon OA Proctored in 2026?" (cites Amazon's preparation material) [S] | 9 Dec 2026 | https://www.shadecoder.com/de/blogs/is-amazon-oa-proctored-in-2026-monitoring-rules-what-to-expect |
| S20 | Interview Cake, "Amazon Online Assessment (OA): Format, Rules, Prep" [S] | 4 Dec 2026 | https://www.interviewcake.com/amazon-online-assessment |
| S21 | Coditioning, "Amazon SWE Interview: AI-Assisted Coding Assessment Guide" [S] | 25 Jun 2026 | https://www.coditioning.com/blog/207/amazon-swe-ai-assisted-coding |
| S22 | Masai School, "GCC jobs in India" (citing GCC ERA, 3 Dec 2026) [S] | 19 Dec 2026 | https://www.masaischool.com/resources/gcc-jobs-india-2027 |
| S23 | Moneycontrol, "JPMorgan's India GCC to hire about 1,000" (press) | 20 Nov 2024 | https://www.moneycontrol.com/technology/jpmorgan-to-hire-1000-people-for-its-india-gccs-article-13981332.html |
| S24 | Codemia, "Booking.com Software Engineer Interview Guide (2026)" [S] | n.d. | https://codemia.io/guides/booking-com-software-engineer |
| S25 | TechPrep, "Booking.com Interview Process (2027)" [S] | 14 Dec 2026 | https://www.techprep.app/blog/booking-interview-process |
| S26 | Interview Query, "Booking.com Software Engineer Interview Guide 2026" [S] | 30 Nov 2026 | https://www.interviewquery.com/guides/bookingcom-software-engineer |
| S27 | TechPrep, "Adyen Interview Questions (2026)" [S] | 9 Dec 2026 | https://www.techprep.app/companies/adyen |
| S28 | Interview Query, "Adyen Software Engineer Interview 2026" [S] | 14 Dec 2026 | https://www.interviewquery.com/guides/adyen-software-engineer |
| S29 | Interview Query, "Zalando Software Engineer Interview Guide 2026" [S] | 10 Dec 2026 | https://www.interviewquery.com/guides/zalando-software-engineer |
| S30 | Interview Query, "Zalando Outlet Software Engineer Interview Guide 2026" [S] | 11 Dec 2026 | https://www.interviewquery.com/guides/zalando-outlet-software-engineer |
| S31 | CodeSignal Knowledge Base, "What should I expect when I take the General Coding Assessment (GCA)?" [P] | 13 Oct 2026 | https://support.codesignal.com/hc/en-us/articles/360040370853 |
| S32 | Interview Cake, "CodeSignal Assessment (GCA): Format, Score, Practice" [S] | 4 Dec 2026 | https://www.interviewcake.com/codesignal-general-coding-assessment |
| S33 | InterviewDB, "CodeSignal Assessment Guide (2026): GCA, Industry Coding Assessment" [S] | 25 Nov 2026 | https://www.interviewdb.io/guides/codesignal-prep-guide |
| S34 | HackerRank Knowledge Base, "July 2026 release notes" [P] | n.d. | https://support.hackerrank.com/zh-cn/articles/8142080826-july-2026-release-notes |
| S35 | HackerRank, "HackerRank proctoring vs competitors" [V] | 25 Nov 2025 | https://www.hackerrank.com/writing/hackerrank-proctoring-vs-competitors-ai-skills-evaluation-security |
| S36 | Tech Interview Handbook, "How candidates are evaluated in coding interviews at top tech companies" | 7 Aug 2026 | https://www.techinterviewhandbook.org/coding-interview-rubrics/ |
| S37 | PracHub, "What Do Coding Interviewers Evaluate?" (summarises Google and Microsoft guidance) [S] | Oct 2026 | https://prachub.com/resources/what-do-coding-interviewers-evaluate-correctness-communication-testing-and-code-quality |
| S38 | PracHub, "Technical Interview Rubric" [S] | Oct 2026 | https://prachub.com/resources/technical-interview-rubric-how-companies-score-coding-design-and-communication |
| S39 | HackerEarth, "How to Conduct Coding Interviews" [V] | Apr 2024 | https://www.hackerearth.com/blog/conducting-coding-interviews |
| S40 | DevToolsDaily, "Blind 75 Tracker" (list by Yangshun Tay) [S] | read 23 Dec 2026 | https://www.devtoolsdaily.com/interview/lists/blind-75/ |
| S41 | DevToolsDaily, "NeetCode 150 List" (list by NeetCode) [S] | read 23 Dec 2026 | https://www.devtoolsdaily.com/interview/lists/neetcode-150/ |
| S42 | DevToolsDaily, "LeetCode 150 Tracker: Top Interview 150" (list by LeetCode) [S] | read 23 Dec 2026 | https://www.devtoolsdaily.com/interview/lists/leetcode-150/ |
| S43 | Final Round AI, "NeetCode 150: Study Plan" and a NeetCode 150 catalogue (difficulty mix) [S] | 12 Nov 2026; Sep 2026 | https://www.finalroundai.com/blog/neetcode-150 ; https://leetcode-py.mintlify.app/catalog/neetcode-150 |
| S44 | Tech Interview Handbook, "Grind 75: About" [P] | n.d. | https://www.techinterviewhandbook.org/grind75/about |
| S45 | Tech Interview Handbook, Grind 75 default plan (topic counts from the search snippet) [P] | n.d. | https://www.techinterviewhandbook.org/grind75/?order=all_rounded |
| S46 | takeUforward, "Striver's A2Z DSA Sheet & Course" [P] | n.d. | https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet |
| S47 | iTechGuides, "Striver's A2Z DSA course overview" [S] | 15 Nov 2026 | https://www.itechguides.com/strivers-a2z-dsa-course-overview-current-474-problem-sheet/ |
| S48 | MacMyths, "Striver's A2Z DSA course overview" [S] | 9 Aug 2026 | https://macmyths.com/strivers-a2z-dsa-course-overview/ |
| S49 | ShootingSpeed, "Striver SDE Sheet: 191 Problems" [S] | 17 Dec 2026 | https://dsa.shootingspeed.com/striver-sde-sheet |
| S50 | takeUforward, "Striver's 180 DSA Sheet" [P] | n.d. | https://takeuforward.org/interviews/strivers-sde-sheet-top-coding-interview-problems/ |
| S51 | A. Petsiuk, "LeetCode: Interview Question Statistics" (GitHub; data July 2020 to July 2021) [S] | n.d. | https://github.com/apetsiuk/LeetCode-Interview-Question-Statistics |
| S52 | Loksa et al. (2016), author PDF [P] | 2016 | https://faculty.washington.edu/ajko/papers/Loksa2016ProgrammingProblemSolving.pdf |
| S53 | Prather et al. (2018), ACM Digital Library [P] | 2018 | https://dl.acm.org/doi/pdf/10.1145/3230977.3230981 |
| S54 | Prather et al. (2019), ACM Digital Library [P] | 2019 | https://dl.acm.org/doi/pdf/10.1145/3287324.3287374 |
| S55 | SIGCSE 2019, best papers page [P] | 2019 | https://sigcse2019.sigcse.org/attendees/bestpapers.html |
| S56 | Prather et al. (2024), arXiv abstract (accepted to ICER 2024) [P] | 28 May 2024 | https://arxiv.org/abs/2405.17739 |
| S57 | LaToza, Arab, Loksa & Ko, "Explicit Programming Strategies", arXiv [P] | 2019–2020 | https://arxiv.org/abs/1911.00046 |
| S58 | Lister et al. (2004), ACM Digital Library and abstract page [P] | 2004 | https://dl.acm.org/doi/10.1145/1044550.1041673 ; https://cseweb.ucsd.edu/~bsimon/pubs/abstracts/iticse2004wg.html |
| S59 | Lopez et al. (2008), UTS repository PDF [P] | 2008 | https://opus.lib.uts.edu.au/bitstream/10453/10806/1/2008001530.pdf |
| S60 | Venables, Tan & Lister (2009), ACM Digital Library [P] | 2009 | https://dl.acm.org/doi/abs/10.1145/1584322.1584336 |
| S61 | Xie et al. (2019), Taylor & Francis; NSF PAR abstract [P] | 2019 | https://www.tandfonline.com/doi/full/10.1080/08993408.2019.1565235 ; https://par.nsf.gov/biblio/10107744 |
| S62 | Ericson, Margulieux & Rick (2017), ACM Digital Library [P] | 2017 | https://dl.acm.org/doi/10.1145/3141880.3141895 |
| S63 | Ericson, Foley & Rick (2018), ACM Digital Library [P] | 2018 | https://dl.acm.org/doi/pdf/10.1145/3230977.3231000 |
| S64 | Hou, Ericson & Wang (2022), author PDF [P] | 2022 | https://web.eecs.umich.edu/~xwanghci/papers/ICER22.pdf |
| S65 | Margulieux, Guzdial & Catrambone (2012), ACM Digital Library; ICER Lasting Impact Award note [P] | 2012; 24 Oct 2023 | https://dl.acm.org/doi/10.1145/2361276.2361291 ; https://hcc.engin.umich.edu/stories/mark-guzdial-receives-icer-lasting-impact-award |
| S66 | Morrison, Margulieux & Guzdial (2015), UNO Digital Commons; ResearchGate abstract [P] | 2015 | https://digitalcommons.unomaha.edu/compsicfacproc/61/ ; https://www.researchgate.net/publication/300116921 |
| S67 | Margulieux, Morrison & Decker (2020), NSF PAR manuscript [P] | 2020 | https://par.nsf.gov/servlets/purl/10171482 |
| S68 | Morrison et al. (2020), "The curious case of loops", *Computer Science Education* 30(2) [P] | 2020 | https://www.tandfonline.com/doi/full/10.1080/08993408.2019.1707544 |
| S69 | Margulieux & Catrambone, CogSci proceedings (eScholarship) [P] | n.d. | https://escholarship.org/uc/item/35z8842x |
| S70 | Rohrer, Dedrick & Burgess (2014), Springer [P] | 2014 | https://link.springer.com/article/10.3758/s13423-014-0588-3 |
| S71 | Rohrer, Dedrick & Stershic (2015), ERIC manuscript [P] | 2015 | https://files.eric.ed.gov/fulltext/ED557355.pdf |
| S72 | Rohrer, Dedrick, Hartwig & Cheung (2020), ERIC manuscript; Structural Learning research briefing (confidence interval, 15 teachers) | 2019–2020 | https://files.eric.ed.gov/fulltext/ED595322.pdf ; https://www.structural-learning.com/research-briefings/mix-it-up |
| S73 | Bertsch et al. (2007), PubMed and Springer [P] | 2007 | https://pubmed.ncbi.nlm.nih.gov/17645161/ ; https://link.springer.com/article/10.3758/BF03193441 |
| S74 | Behroozi et al. (2020), NSF PAR manuscript [P] | 2020 | https://par.nsf.gov/servlets/purl/10196170 |
| S75 | CSES, "CSES Problem Set May 2025 Update" and the live problem list [P] | May 2025; read 23 Dec 2026 | https://cses.fi/blog/text/3613 ; https://cses.fi/problemset/ |
| S76 | GitHub issue on CSES growth (yatharthsol090/cses-kit #34) [S] | 23 Sep 2026 | https://github.com/yatharthsol090/cses-kit/issues/34 |
| S77 | Codeforces blog, "CSES Problem Set: Now on Codeforces!" (Java and the CSES judge) [S] | 2021 | https://codeforces.com/blog/entry/87912 |
| S78 | CSES, "Competitive programming books" [P] | n.d. | https://cses.fi/book/ |
| S79 | LeetCode Help Center, "What are the environments for the programming languages?" [P] | 20 Nov 2026 | https://support.leetcode.com/hc/en-us/articles/360011833974 |
| S80 | NeetCode, NeetCode 150 and NeetCode 250 pages [P] | n.d. | https://neetcode.io/practice/practice/neetcode150 ; https://neetcode.io/practice/practice/neetcode250 |
| S81 | VisuAlgo, home and training pages [P] | 2023–2024 | https://visualgo.net/en ; https://visualgo.net/training |
| S82 | visualgo.org (look-alike domain) | 2026 | https://visualgo.org/ |
| S83 | Python Tutor, "Java visualizer new features in 2026" and "for AI assistants" page [P] | 24 Nov 2026 | https://pythontutor.com/articles/java-visualizer-new-features-2026.html ; https://pythontutor.com/for-ai-assistants.html |
| S84 | USFCA Data Structure Visualizations (David Galles) [P] | n.d. | https://www.cs.usfca.edu/~galles/visualizations/ |
| S85 | Hello Algo [P] | n.d. | https://hello-algo.com/en/ |
| S86 | Oracle, Java SE Support Roadmap [P] | n.d. | https://www.oracle.com/de/java/technologies/java-se-support-roadmap.html |
| S87 | Oracle, "The Arrival of Java 27" [P] | 15 Sep 2026 | https://blogs.oracle.com/java/the-arrival-of-java-27 |
| S88 | HowToDoInJava, "All 9 JEPs in JDK 27"; JavaTechOnline, "Java 27 New Features" [S] | 16 Oct 2026 | https://howtodoinjava.com/java/java-27-features/ ; https://javatechonline.com/java-27-new-features-with-examples/ |
| S89 | Oracle, Java Verified Portfolio roadmap (release dates for 27, 28 and 29) [P] | n.d. | https://www.oracle.com/java/technologies/jvp-support-roadmap.html |
| S90 | HackerRank Candidate Knowledge Base, "Supported programming languages" [P] | about Jan 2026 | https://candidatesupport.hackerrank.com/articles/2200226909-supported-programming-languages |
| S91 | Codeforces blog entry 125863 (a Java 21 64-bit submission) [S] | 2024 | https://codeforces.com/blog/entry/125863 |
| S92 | CheerpJ, "CheerpJ 5.0: A new beginning" [P] | 2 Nov 2026 | https://cheerpj.com/cheerpj-5-0-released/ |
| S93 | CheerpJ press release; foojay.io report [P], [S] | 2–3 Nov 2026 | https://cheerpj.com/cheerpj-5-brings-java-21-and-java-25-to-the-browser/ ; https://foojay.io/today/cheerpj-5-java-21-25-in-the-browser |
| S94 | CheerpJ documentation, "Licensing" [P] | n.d. | https://cheerpj.com/docs/licensing |
| S95 | CheerpJ documentation, "Architecture" [P] | n.d. | https://cheerpj.com/docs/explanation/architecture |
| S96 | TeaVM, GitHub releases (0.17.0) [P] | 2026 | https://github.com/konsoletyper/teavm/releases |
| S97 | Vsprocessing/teavm-javac (fork) [S] | n.d. | https://github.com/Vsprocessing/teavm-javac |
| S98 | live-codes/java (teavm-javac fork running in a Web Worker) [S] | n.d. | https://github.com/live-codes/java |
| S99 | GraalVM, "Web Image" reference manual [P] | n.d. | https://www.graalvm.org/latest/reference-manual/web-image/ |
| S100 | Google J2CL, "Getting started with J2WASM" [P] | n.d. | https://github.com/google/j2cl/blob/master/docs/getting-started-j2wasm.md |
| S101 | Bytecoder and JWebAssembly repositories [P] | n.d. | https://github.com/mirkosertic/Bytecoder ; https://github.com/i-net-software/JWebAssembly |
| S102 | Hundhausen, Douglas & Stasko (2002), author PDF [P] | 2002 | https://faculty.cc.gatech.edu/~john.stasko/papers/jvlc02.pdf |
| S103 | Naps et al. (2002), PDF copy [P] | 2002 | https://scispace.com/pdf/exploring-the-role-of-visualization-and-engagement-in-bhelf2687d.pdf |
| S104 | Grissom, McNally & Naps (2003), ACM Digital Library [P] | 2003 | https://dl.acm.org/doi/pdf/10.1145/774833.774846 |
| S105 | Lister, Fidge & Teague (2009), UTS repository PDF [P] | 2009 | https://opus.lib.uts.edu.au/bitstream/10453/12063/1/2009002693.pdf |
