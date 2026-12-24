// interview.js · COURSE.interview: the integrity statement, the mock-interview rubric, the mock
// formats and OA formats of brief A10, the OA rules with the honour checklist, the company formats
// table, the STAR prompts tied to the portfolio projects (A9) and the interview protocol card.
// Shapes: docs/DATA.md "src/content/interview.js"; screens: docs/APP-API.md §16.
// The six mock formats here plus the two OA formats make the eight formats of A10 (the app runs the
// OA styles on #/oa, the others on #/mocks). formats[0] is the plan's default mock format.
// Facts about real interviews come from pages opened on 24 December 2026 and listed in the
// `sources` fields (rendered in the company table, kept as data elsewhere). No interview question
// from any company, leaked or otherwise, appears in this file.
// Java claims in the rubric anchors are shown by practice/banks/interview/RubricTraps.java.

const CHECKED = "2026-12-24";
const LABEL = "Reported by candidates, checked on 2026-12-24";
const src = (title, url, published) => (published ? { title, url, checked: CHECKED, published } : { title, url, checked: CHECKED });

// ---------------------------------------------------------------- sources opened on 24 December 2026
const S = {
  dgFlipkart: src("Design Gurus: Flipkart, round by round", "https://www.designgurus.io/answers/detail/what-is-the-flipkart-interview-process-like-round-by-round"),
  cmFlipkart: src("Codemia: Flipkart guide (2026)", "https://codemia.io/guides/flipkart-software-engineer"),
  dgRazorpay: src("Design Gurus: Razorpay, round by round", "https://www.designgurus.io/answers/detail/what-is-the-razorpay-interview-process-like-round-by-round"),
  cmRazorpay: src("Codemia: Razorpay guide (December 2026)", "https://codemia.io/guides/razorpay-software-engineer", "2026-12"),
  dgSwiggy: src("Design Gurus: Swiggy, round by round", "https://www.designgurus.io/answers/detail/what-is-the-swiggy-interview-process-like-round-by-round"),
  amzOA2: src("Amazon: SDE II online assessment prep", "https://atoz.amazon/en-us/jobs/hiring-process/online-assessment/software-development-engineer-ii"),
  amzLoop2: src("Amazon: SDE II interview prep", "https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii"),
  amzOAuni: src("Amazon: student and graduate SDE assessment prep", "https://atoz.amazon/en-us/jobs/hiring-process/online-assessment/university/software-development-engineer"),
  amzAI: src("About Amazon: AI in Amazon's hiring", "https://www.aboutamazon.com/news/workplace/artificial-intelligence-resume-jobs-hiring-amazon"),
  biAmazon: src("Business Insider: Amazon on AI in interviews (February 2025)", "https://www.businessinsider.com/amazon-stop-people-using-ai-cheat-job-interviews-2025-2", "2025-02-27"),
  icAmazon: src("Interview Cake: the Amazon OA (December 2026)", "https://www.interviewcake.com/amazon-online-assessment", "2026-12"),
  dgGoogle: src("Design Gurus: Google interview guide", "https://www.designgurus.io/blog/google-interview-guide"),
  biGoogle: src("Business Insider: Google's AI interview changes (October 2026)", "https://www.businessinsider.com/google-interview-process-ai-gemini-coding-comprehension-software-engineer-2026-10", "2026-10-20"),
  amGoogle: src("AlgoMonster: Google's code-comprehension round", "https://algo.monster/ai-coding-interview/google"),
  bsGoogle: src("Business Standard: Google's in-person rounds (August 2025)", "https://www.business-standard.com/companies/news/google-ai-cheating-job-interviews-in-person-hiring-shift-sundar-pichai-125082600492_1.html", "2025-08-26"),
  dgMeta: src("Design Gurus: Meta interview handbook", "https://www.designgurus.io/company-guides/meta_interview_guide"),
  amMeta: src("AlgoMonster: Meta's AI coding round", "https://algo.monster/ai-coding-interview/meta"),
  ticMeta: src("TechInterview.coach: Meta's AI-assisted round", "https://techinterview.coach/blog/meta-ai-assisted-coding-interview"),
  metaLoop: src("Meta Careers: full-loop interview prep", "https://www.metacareers.com/swe-prep-onsite"),
  cmBooking: src("Codemia: Booking.com guide (2026)", "https://codemia.io/guides/booking-com-software-engineer"),
  dgBooking: src("Design Gurus: Booking.com, round by round", "https://www.designgurus.io/answers/detail/what-is-the-booking-com-interview-process-like-round-by-round"),
  adyenHire: src("Adyen Careers: how we hire", "https://careers.adyen.com/faqs"),
  adyenTips: src("Adyen: recruiters' interview tips (September 2025)", "https://www.adyen.com/knowledge-hub/interview-tips-from-our-global-recruitment-team", "2025-09-01"),
  zalando: src("Zalando Jobs: the technical interview (July 2023)", "https://jobs.zalando.com/en/blog/technical-interview-for-software-engineers", "2023-07-11"),
  dgZalando: src("Design Gurus: Zalando, round by round", "https://www.designgurus.io/answers/detail/what-is-the-zalando-interview-process-like-round-by-round"),
  gsHR: src("Goldman Sachs Careers: guide to HackerRank", "https://www.goldmansachs.com/careers/blog/guide-to-hackerrank"),
  cmGS: src("Codemia: Goldman Sachs guide (2026)", "https://codemia.io/guides/goldman-sachs-software-engineer"),
  amGS: src("AlgoMonster: Goldman Sachs guide", "https://algo.monster/interview-guides/goldman-sachs"),
  jpm: src("JPMorganChase Careers: experienced engineer hiring", "https://www.jpmorganchase.com/careers/explore-opportunities/programs/software-engineer-cohort"),
  dgJPM: src("Design Gurus: JPMorgan Chase, round by round", "https://www.designgurus.io/answers/detail/what-is-the-jpmorgan-chase-interview-process-like-round-by-round"),
  dgWalmart: src("Design Gurus: Walmart Global Tech, round by round", "https://www.designgurus.io/answers/detail/what-is-the-walmart-global-tech-interview-process-like-round-by-round"),
  cmWalmart: src("Codemia: Walmart guide (2026)", "https://codemia.io/guides/walmart-software-engineer"),
  // The help-centre page refuses automated fetches (HTTP 403); the same article was read through its public API.
  csGCA: Object.assign(src("CodeSignal Knowledge Base: the GCA's structure (October 2026)", "https://support.codesignal.com/hc/en-us/articles/360040370853-What-should-I-expect-when-I-take-the-General-Coding-Assessment-GCA-and-how-is-it-structured", "2026-10-13"), { via: "https://support.codesignal.com/api/v2/help_center/en-us/articles/360040370853.json" }),
  icGCA: src("Interview Cake: the CodeSignal GCA (December 2026)", "https://www.interviewcake.com/codesignal-general-coding-assessment", "2026-12"),
  hrScore: src("HackerRank Support: how coding answers are scored", "https://candidatesupport.hackerrank.com/articles/4513323466-evaluation-method-of-coding-questions"),
  hrJuly: src("HackerRank Support: July 2026 release notes", "https://support.hackerrank.com/zh-cn/articles/8142080826-july-2026-release-notes", "2026-07")
};

const ROUND_KINDS = ["method", "design", "driver"];

export default {
  // Shown before every OA simulation and mock (the Welcome screen has its own statement).
  integrity: `<p><b>Unapproved tools, including AI assistants, can disqualify you.</b> Amazon's recruiter guidance says so plainly, and assessment platforms log browser use and flag pasted or copied code. A round that allows AI allows only the assistant built into its platform.</p>
<p>So practise without help: no AI, no search, no written solutions, no paste. It is the only way to know what you can really do. The one exception here is the labelled, scripted assistant of the Module 28 codebase round.</p>`,

  // Five dimensions scored 1–4 against written anchors, plus the time to a working solution.
  // Anchor text is plain text (the app strips the leading "1 · ").
  rubric: {
    dimensions: [
      { id: "understanding", label: "Understanding and clarifying questions", anchors: [
        "1 · Started coding from a guess: no restatement and no questions, and the real contract (input range, duplicates, output format) turned out to be different.",
        "2 · Restated the problem, but asked questions only after getting stuck, or missed a constraint that changed the solution, such as n up to 100,000 or negative values.",
        "3 · Restated the contract, asked about ranges, duplicates, empty input and the output format, and confirmed it on one worked example before planning.",
        "4 · As 3, and also derived the target complexity from the constraints, named the edge cases to handle and said every assumption aloud before writing any code."
      ] },
      { id: "approach", label: "Approach, complexity and trade-offs", anchors: [
        "1 · No workable idea, or a pattern that does not fit the problem, and no cost stated.",
        "2 · A correct brute force with its cost, but no way to improve it without heavy hints.",
        "3 · The brute force and its cost, the bottleneck, then an optimal or near-optimal approach with its time and space, reached with at most one small hint.",
        "4 · Compared two approaches on time, space and simplicity, chose one for a stated reason, gave its invariant or dynamic-programming state, and adapted it to the follow-up's new constraint."
      ] },
      { id: "code", label: "Correct, idiomatic Java", anchors: [
        "1 · The code does not compile or does not run on the example, or it is too tangled to follow.",
        "2 · It runs, but fails ordinary cases or falls into a Java trap (Integer compared with ==, int overflow, a comparator that subtracts), and the names hide the intent.",
        "3 · Correct on the examples and most edge cases, with clear names, the right collections (ArrayDeque, HashMap, PriorityQueue) and small helper methods.",
        "4 · Correct on the edge cases at the first run, in idiomatic Java 21 (long where sums can overflow, Integer.compare, a record where it helps), with no dead code and easy to extend."
      ] },
      { id: "testing", label: "Testing and debugging", anchors: [
        "1 · Did not test, or declared the solution done without running or tracing it.",
        "2 · Ran only the given example, and when it failed, changed code by guesswork.",
        "3 · Chose edge cases before running (empty, one element, duplicates, extremes), traced one by hand, and fixed failures by finding the first wrong state.",
        "4 · As 3, and also caught a bug by tracing before the first run, explained its cause and its fix, and named the test that separates the fixed code from the bug."
      ] },
      { id: "communication", label: "Communication while coding", anchors: [
        "1 · Long silences: the interviewer could not tell what was being tried or why.",
        "2 · Narrated what was being typed rather than why, and missed or argued with hints.",
        "3 · Explained the plan before coding and each part while writing it, checked in at decisions and used hints well.",
        "4 · A clear running commentary: the plan, the invariant, the trade-offs and a short summary at each milestone, so a colleague could follow and step in at any point."
      ] }
    ],
    time: `<p><b>How it is recorded.</b> The clock starts with the main round, after the warm-up. Press <i>Mark a working solution</i> the first time your code passes the examples. In the paper round that is when the typed-in code first passes; in the codebase round, when your bug fix passes the project's tests. If nothing works by the end, tick <i>No working solution</i>. The “defend your submission” review has no new solution to time, so leave the minutes empty.</p>
<p><b>How it is judged.</b> For one familiar-pattern medium, 25 minutes or less is on target (the course aims for about 25–30), 26–35 is close, 36–45 is working but slow, and over 45 minutes, or no working solution, makes speed the next thing to repair. In a two-problem round, record the time for the first problem. The time sits beside the five scores and is never averaged into them: a fast solution that was never tested still scores low on testing.</p>
<p><b>Readiness.</b> The interview performance record (P4) asks for a working solution within 45 minutes in three consecutive mocks before the readiness review in Module 28.</p>`
  },

  // The six interview formats of A10 (the two OA styles are in oaFormats). Steps add up to `minutes`;
  // the 5-minute warm-up comes first, because performance drops when someone is watching.
  formats: [
    { id: "india-dsa", kind: "round", title: "Indian product-company DSA round", minutes: 45, warmup: 5,
      structure: `<p>One medium problem with a follow-up, or two easy-medium problems, solved live while you think aloud. Indian product companies and GCCs report a round like this alongside machine coding and design. Write clean Java and test aloud before you call it done.</p>`,
      steps: [
        { minutes: 5, label: "Clarify and work an example", html: "Restate the task; ask about ranges, duplicates, empty input and the output; work one example by hand." },
        { minutes: 5, label: "Brute force and its cost", html: "Say the simplest correct idea and what it costs before improving anything." },
        { minutes: 5, label: "Improve and agree the approach", html: "Name the bottleneck, the pattern that removes it and the invariant; get a yes before coding." },
        { minutes: 18, label: "Code while you explain", html: "Write the template you know with clear names, explaining each block." },
        { minutes: 7, label: "Test aloud and fix", html: "Trace the example and two edge cases line by line; fix the first wrong state." },
        { minutes: 5, label: "Complexity and the follow-up", html: "Give time and space, then answer the follow-up: what changes, and what it costs." }
      ],
      pick: { count: 1, difficulty: ["Medium"], kinds: ROUND_KINDS, followup: true },
      sources: [S.dgFlipkart, S.dgSwiggy, S.dgWalmart] },

    { id: "bigtech", kind: "round", title: "Big Tech coding round", minutes: 45, warmup: 5,
      structure: `<p>One medium-hard problem, or a medium whose second part changes a condition (a larger input, a stream, less memory). Google and Meta candidates report 45-minute rounds with one or two problems, and Google's editor often cannot run code, so you check correctness by tracing.</p>`,
      steps: [
        { minutes: 4, label: "Clarify the contract and the constraints", html: "Derive the target complexity from the input size before you plan." },
        { minutes: 6, label: "Brute force, bottleneck, better idea", html: "Compare two approaches and choose one for a stated reason." },
        { minutes: 20, label: "Code while you explain", html: "Clean Java in one pass; say the invariant before each loop." },
        { minutes: 5, label: "Trace a test by hand", html: "Run the example in your head with the variable values, then one edge case." },
        { minutes: 10, label: "Follow-up: change a constraint", html: "Adapt the solution to the new condition and give its new cost." }
      ],
      pick: { count: 1, difficulty: ["Medium", "Hard"], kinds: ROUND_KINDS, followup: true },
      sources: [S.dgGoogle, S.dgMeta] },

    { id: "eu-pair", kind: "pair", title: "European pair-programming round", minutes: 60, warmup: 5,
      structure: `<p>A medium problem in a domain such as travel or payments (here, Rail Saathi), solved with the interviewer as a colleague. Agree the tests first, ask questions early and keep the code runnable. Booking.com's pair-programming round is reported this way; Zalando's coding hour also grades how you clarify requirements.</p>`,
      steps: [
        { minutes: 5, label: "Understand the domain and the contract", html: "Ask what the data means in the domain and what a correct answer looks like." },
        { minutes: 10, label: "Agree the tests first", html: "Write three tests together: a typical case, an edge case and a large input, each with its reason." },
        { minutes: 10, label: "Approach and trade-offs, together", html: "Offer two options, invite the interviewer's view, then decide." },
        { minutes: 25, label: "Code together, testing as you go", html: "Small steps that run; explain each one and take suggestions." },
        { minutes: 10, label: "Run the tests, tidy up and extend", html: "Rename, remove duplication and discuss how a new rule would fit." }
      ],
      pick: { count: 1, difficulty: ["Medium"], kinds: ROUND_KINDS, sites: ["original"], followup: true },
      sources: [S.cmBooking, S.dgBooking, S.zalando] },

    { id: "defend", kind: "defend", title: "“Defend your submission” review", minutes: 30, warmup: 5,
      structure: `<p>Explain one of your own past solutions line by line: why this data structure and these loop bounds, why it is correct and what it costs. Then handle “what if” changes. Flipkart's machine-coding round is reported to end with a review of your own code.</p>`,
      steps: [
        { minutes: 5, label: "Walk through the approach", html: "Two minutes on the idea and the invariant, then the cost." },
        { minutes: 15, label: "Line by line: why this line?", html: "Justify each loop bound, condition, data structure and return." },
        { minutes: 10, label: "“What if” changes", html: "More data, duplicates, a new rule: say what changes and what it costs." }
      ],
      sources: [S.cmFlipkart] },

    { id: "paper", kind: "paper", title: "Paper round (for in-person interviews)", minutes: 45, warmup: 5,
      structure: `<p>Print the problem, solve it on paper while you talk, then type the code in unchanged and run the harness to see what broke. It rehearses in-person rounds, which Google has said it is adding again, and editors that cannot run code.</p>`,
      steps: [
        { minutes: 5, label: "Clarify and work an example", html: "On paper: the contract, one example and one edge case." },
        { minutes: 10, label: "Approach and complexity, out loud", html: "The brute force, the better idea and its cost." },
        { minutes: 20, label: "Write the code on paper", html: "Neat lines, no compiler; trace it once before you stop." },
        { minutes: 10, label: "Type it in unchanged and run the harness", html: "Note every compile error and failed test: they show what paper hides." }
      ],
      pick: { count: 1, difficulty: ["Medium"], kinds: ROUND_KINDS, followup: true },
      sources: [S.bsGoogle, S.amGoogle, S.dgGoogle] },

    { id: "ai-codebase", kind: "codebase", title: "AI-enabled codebase round (M28)", minutes: 60, warmup: 5,
      structure: `<p>Read, fix, extend and speed up the small Rail Saathi Java project with a scripted assistant that gives some right and some subtly wrong answers. Meta's AI-enabled round and Google's code-comprehension pilot are reported in this shape. Plan before you prompt, check every reply and log its mistakes.</p>`,
      steps: [
        { minutes: 10, label: "Read the project and run its tests", html: "Map the files and the tests before you ask the assistant anything." },
        { minutes: 15, label: "Find and fix the bug", html: "Reproduce it with a test, form a hypothesis, then confirm the fix." },
        { minutes: 20, label: "Add the feature", html: "Write your plan first, then prompt narrowly and read every line you keep." },
        { minutes: 15, label: "Make it faster", html: "Find the slow part, change the structure or algorithm, and give the new cost." }
      ],
      sources: [S.amMeta, S.ticMeta, S.biGoogle, S.amGoogle] }
  ],

  // The OA simulations (#/oa). The final OA (assessments.js) uses the HackerRank style.
  oaFormats: [
    { id: "codesignal", title: "OA simulation, CodeSignal style", minutes: 70, tasks: 4, difficulty: ["Easy", "Medium", "Medium", "Hard"], partialCredit: true,
      html: `<p>Modelled on CodeSignal's General Coding Assessment: four tasks, all open when the clock starts, and 70 minutes to split as you like. Each task earns credit for the tests it passes, and a full pass adds a bonus (reported).</p>
<p>Read all four first, then bank the first two quickly: Interview Cake, summarising CodeSignal's brief, gives average times of about 10, 15, 20 and 30 minutes. A partial answer to the last task is still worth submitting.</p>`,
      sources: [S.csGCA, S.icGCA] },
    { id: "hackerrank", title: "OA simulation, Amazon or HackerRank style", minutes: 90, tasks: 2, difficulty: ["Medium", "Hard"], stdin: true, partialCredit: true,
      html: `<p>Modelled on HackerRank-hosted tests such as Amazon's SDE II coding challenge: two questions in 90 minutes, Amazon says. HackerRank scores each answer by the test cases it passes, so partial solutions earn partial scores, but the output must match the expected format exactly.</p>
<p>Candidates report long story-style statements that hide a standard pattern, and hidden tests on large inputs that a slow solution fails. HackerRank's July 2026 release notes add stronger proctoring (phones in the webcam feed, AI tools on screen) and plagiarism detection. Here, tasks read standard input where the problem is judge-style.</p>`,
      sources: [S.amzOA2, S.hrScore, S.icAmazon, S.hrJuly] }
  ],

  // OA conditions, then the honour checklist (the OA screen also shows the checklist as tick boxes).
  oaRules: [
    "A fixed clock that cannot be paused or extended; when it runs out, the simulation submits what you have.",
    "All tasks are open from the start: read every statement first, then choose the order.",
    "Input from standard input where the task is judge-style, with output in exactly the expected format.",
    "Hidden edge-case and performance tests: you see the visible tests only, never the hidden inputs.",
    "Partial credit: every passed test counts, read from the pass pattern of the RESULT line your own run printed.",
    "Plain mode: this page's editor or a plain text editor, with no autocomplete and no paste.",
    "Honour checklist, ticked before the clock starts: every other tab and window closed; no AI assistants, search engines, notes or written solutions; plain mode; and time to stay until the end."
  ],

  companies: {
    checkedOn: CHECKED,
    note: `<p>Each row combines candidate reports, as collected by prep sites, with the company's own hiring pages where they exist. Every source was opened and checked on 24 December 2026. Formats differ by team, level and country and change often, so confirm yours with the recruiter. The table holds formats only: no interview questions, leaked or otherwise.</p>
<p>OA means online assessment; GCC means global capability centre, a multinational's own engineering office in India. GCC rows describe the firm's reported engineering loop, which its India centres may package differently. Pages from firms that sell hidden live-interview assistants were not used as sources.</p>`,
    rows: [
      { company: "Flipkart", region: "India", label: LABEL,
        rounds: "OA (campus and junior drives); machine coding, 90–120 min; live problem solving, 60–90 min; system design from mid level; hiring manager, about 45 min.",
        oa: "Varies by drive (SHL and Unstop reported): about 90 min for three problems. Experienced hires often skip it.",
        difficulty: "Medium to hard: one to four problems per live round, with the cost of each solution asked.",
        signature: "Machine coding: a runnable console program judged on class design and extensibility, then a review of your code.",
        ai: "No published policy found; assume none unless the recruiter says otherwise.",
        sources: [S.dgFlipkart, S.cmFlipkart] },
      { company: "Razorpay", region: "India", label: LABEL,
        rounds: "Recruiter call; OA; live machine coding, 60–150 min; problem solving in some loops; high-level design (senior); hiring manager, 40–60 min; short HR call.",
        oa: "HackerEarth or HackerRank, sometimes in-house. Campus: three coding problems and 15 multiple-choice questions in 90 min.",
        difficulty: "Varies by level: one experienced-hire OA was a single hard problem in three hours. Machine coding filters hardest.",
        signature: "Machine coding of a small working system; a new requirement often arrives part-way, so the class structure decides much of the result.",
        ai: "No published policy found; assume none unless the recruiter says otherwise.",
        sources: [S.dgRazorpay, S.cmRazorpay] },
      { company: "Swiggy", region: "India", label: LABEL,
        rounds: "OA, 75–90 min; machine coding, about 120 min (experienced hires); live problem solving, about 60 min; low-level or system design; hiring manager; short HR call.",
        oa: "HackerRank or HackerEarth; one reported set had three coding problems and a SQL question.",
        difficulty: "Medium (one OA set: easy, medium, hard); the live round asks for time and memory costs.",
        signature: "Machine coding and low-level design: several candidates report rejection at design after clearing the coding rounds.",
        ai: "No published policy found; machine-coding reports say no internet access and no outside code.",
        sources: [S.dgSwiggy] },
      { company: "Amazon", region: "Global", label: LABEL,
        rounds: "OA; an interview loop with at least one system design question; an outcome within five business days. Behavioural questions follow the Leadership Principles.",
        oa: "HackerRank. SDE II: two coding questions in 90 min, then short design and work-style sections. New grads: about 70 min of coding, surveys and a work simulation.",
        difficulty: "Medium, inside long story-style statements; hidden large-input tests can fail a correct but slow solution (reported).",
        signature: "From 2026 some OAs add a repository task with a built-in AI assistant: fix bugs in a small app, scored by its tests (reported).",
        ai: "Unapproved GenAI can disqualify (recruiter guidance, 2025); use only a built-in assistant, when allowed. OA: public docs allowed, browser use logged, no copy-paste.",
        sources: [S.amzOA2, S.amzLoop2, S.amzOAuni, S.amzAI, S.biAmazon, S.icAmazon] },
      { company: "Google", region: "Global", label: LABEL,
        rounds: "Recruiter screen; one or two 45-min technical screens; four or five onsite interviews (coding, design from L5, Googleyness and Leadership); a hiring committee decides.",
        oa: "Not in the loop reported for experienced hires; the technical screens come first.",
        difficulty: "Mostly medium to hard: two or three 45-min coding interviews, each with one or two problems and a changed condition.",
        signature: "Coding in an editor that often cannot run code (reported). A 2026 pilot adds code comprehension: read, debug and optimise a codebase with Gemini.",
        ai: "Gemini only in the pilot round, which assesses AI fluency; other coding rounds are AI-free (reported). Google has said at least one round will be in person (2025).",
        sources: [S.dgGoogle, S.biGoogle, S.amGoogle, S.bsGoogle] },
      { company: "Meta", region: "Global", label: LABEL,
        rounds: "Recruiter call; a 45-min CoderPad screen; a full loop of two coding rounds, system design or product architecture, and a behavioural round; team matching.",
        oa: "None reported: the CoderPad screen (one or two problems) comes first.",
        difficulty: "Medium to hard: about 20 min per problem in the screen; loop rounds slightly harder (reported).",
        signature: "The AI-enabled round (from October 2025): 60 min in CoderPad on one multi-part task in a small codebase: fix a bug, build, then handle larger inputs.",
        ai: "Only the built-in assistant, only in that round; the other coding round has no AI, and outside tools are banned (reported).",
        sources: [S.dgMeta, S.amMeta, S.ticMeta, S.metaLoop] },
      { company: "Booking.com", region: "Europe", label: LABEL,
        rounds: "HackerRank OA; recruiter screen, about 30 min; live technical or pair-programming round, about 60 min; system design (mid and senior); behavioural round on values.",
        oa: "HackerRank: two or three easy-to-medium problems in 60–90 min, or a small feature such as a REST API against hidden tests.",
        difficulty: "Easy to medium in the OA; the live round may pair an algorithm with SQL or a small API.",
        signature: "Pair programming with an engineer as a teammate: ask early, write tests as you go, and say how you would measure the result.",
        ai: "No published policy found; assume none unless the recruiter says otherwise.",
        sources: [S.cmBooking, S.dgBooking] },
      { company: "Adyen", region: "Europe", label: LABEL,
        rounds: "Published stages: application review, recruiter screen, team interview, skills assessment, leadership interview, final interview with a senior executive.",
        oa: "A technical skills test for engineers (a case-study presentation for other roles); no platform named.",
        difficulty: "Not published; recruiters say the test simulates real-world problems and that explaining your reasoning matters.",
        signature: "The Adyen Formula in every stage: link its eight principles to your own past work.",
        ai: "No published policy found; assume none unless the recruiter says otherwise.",
        sources: [S.adyenHire, S.adyenTips] },
      { company: "Zalando", region: "Europe", label: LABEL,
        rounds: "Published: recruiter call, 30 min; hiring manager, 30–60 min; coding, system design and general tech interviews, 1 hour each; about two to three weeks.",
        oa: "None in the published process; some roles add a coding challenge, and some candidates report an online test.",
        difficulty: "Medium (reported). The coding hour grades the requirements, the code structure, and the running time and memory.",
        signature: "The general tech interview: past projects, the technologies used, design patterns and computer-science fundamentals.",
        ai: "No published policy found; assume none unless the recruiter says otherwise.",
        sources: [S.zalando, S.dgZalando] },
      { company: "Goldman Sachs", region: "India GCC", label: LABEL,
        rounds: "HackerRank; a live CoderPad interview, 45–60 min, runnable code; a Superday of three to five interviews: data structures, design, resume and engineering practice, behavioural.",
        oa: "HackerRank (campus guide): Software Fundamentals, 30 min of data structures and algorithms; for engineering roles, Software Diagnostics, 45 min in an existing app.",
        difficulty: "Easy to medium in the OA; medium later, with follow-ups that tighten the constraints.",
        signature: "The Superday, including a round on testing, code review, Git workflows and production incidents (reported).",
        ai: "Only in Software Diagnostics: a built-in 'limited' assistant for navigation, syntax and the problem statement, never the full solution.",
        sources: [S.gsHR, S.cmGS, S.amGS] },
      { company: "JPMorgan Chase", region: "India GCC", label: LABEL,
        rounds: "Online coding assessment; HireVue video (students); a live technical screen; a Superday of three to four interviews: coding, code review, design (senior), behavioural.",
        oa: "An online skills-based coding assessment (JPMorganChase); reported as HackerRank, 60–90 min, two problems.",
        difficulty: "Mostly easy to medium, with more weight on fundamentals and behaviour than at top tech firms (reported).",
        signature: "The Superday code review: read a short piece of code and talk through its bugs, style problems and missing tests.",
        ai: "No published policy found; assume none unless the recruiter says otherwise.",
        sources: [S.jpm, S.dgJPM] },
      { company: "Walmart Global Tech", region: "India GCC", label: LABEL,
        rounds: "Recruiter screen with light technical questions; HackerRank OA; coding round, about 60 min; low- and high-level design; hiring manager, 45–60 min.",
        oa: "HackerRank, about 60 min, one or two problems; Python and SQL both appear.",
        difficulty: "Medium to hard in the OA; medium in the live coding rounds.",
        signature: "Design by level, from object modelling to retail-scale systems; STAR answers expected by the hiring manager.",
        ai: "No published policy found; 2026 reports say interviewers ask how you use and check AI tools.",
        sources: [S.dgWalmart, S.cmWalmart] }
    ]
  },

  // Behavioural prompts, each tied to a portfolio project of A9: answer with the situation, the task,
  // the action and the result, with a number. Hints are what to draw on, not a script.
  star: [
    { id: "star-p1-bug", project: "p1", prompt: "Tell me about a bug your own tests missed at first. How did you find it, and what stops it coming back?",
      hints: ["The randomised test against the JDK collection (100,000 operations) and the seed that reproduced the failure", "The smallest failing input you cut it down to, and the first wrong state in the trace", "The invariant that was broken, the fix, and the separating test you kept"] },
    { id: "star-p1-tradeoff", project: "p1", prompt: "Describe a design trade-off you made in a data structure, and how you decided.",
      hints: ["A choice such as the dynamic array's growth factor, chaining against open addressing, or recursion against an explicit stack in the AVL tree", "The measurement that settled it, from your benchmark table", "What the JDK does differently, and why that is reasonable for a general library"] },
    { id: "star-p1-measure", project: "p1", prompt: "Tell me about a time a measurement contradicted what you expected.",
      hints: ["A benchmark where your structure was slower (or faster) than the JDK equivalent", "What you checked before trusting the number: warm-up, boxing, input size", "What you changed or wrote down in the README afterwards, with the new figure"] },
    { id: "star-p1-quality", project: "p1", prompt: "How have you raised the quality bar on code you own?",
      hints: ["GitHub Actions running every test on each push", "Line coverage on the core classes, with the target and the figure you reached", "Javadoc that states each structure's invariant and costs, and a README written in your own words"] },
    { id: "star-p2-choice", project: "p2", prompt: "Tell me about a technical decision you had to justify to someone else. How did you make the case?",
      hints: ["An algorithm choice in the route planner, such as Dijkstra against BFS over (station, changes) states", "The decision table in the README: complexity, the edge cases each choice handles, the measured times", "What would make you change the decision later"] },
    { id: "star-p2-speed", project: "p2", prompt: "Describe a time you made something faster. How did you know, and by how much?",
      hints: ["The 200 ms target on the full dataset of a few thousand stations", "The measurement before and after, on the same input", "The change that mattered: a better structure, a heap with lazy deletion, precomputation"] },
    { id: "star-p2-edge", project: "p2", prompt: "Tell me about an edge case that would have hurt users if you had missed it.",
      hints: ["Unreachable stations, ties between equal routes, zero-length waits", "How you found it: a test written first, a trace, or a failing query", "The test that now pins the behaviour down"] },
    { id: "star-p2-scope", project: "p2", prompt: "Tell me about a time you had to cut scope to ship on time.",
      hints: ["The time budget for the project and what you deferred (A* search, an HTTP API)", "How you decided what stayed: which queries mattered most", "What you shipped, and what you would add next"] },
    { id: "star-p3-learn", project: "p3", prompt: "Tell me about a hard skill you learned quickly. What was your method?",
      hints: ["Insight cards, spaced retries and the retry results over weeks", "A pattern that moved from failed to mastered, with dates", "Your time-to-solve trend for mediums from the progress screen"] },
    { id: "star-p3-mistake", project: "p3", prompt: "Tell me about a mistake you kept repeating, and how you stopped it.",
      hints: ["The top category in your defect Pareto chart", "The change you made: a checklist line, a template, a habit before running", "How often it happened before and after"] },
    { id: "star-p4-feedback", project: "p4", prompt: "Tell me about a time you got critical feedback. What did you do with it?",
      hints: ["A low score on one rubric dimension in a mock", "The repair action you set and how you practised it", "The same dimension's scores in the mocks that followed"] },
    { id: "star-p4-pressure", project: "p4", prompt: "Describe a time you had to deliver under time pressure and your first approach failed.",
      hints: ["An OA simulation with the clock running down", "The moment you abandoned an approach, and why then", "The partial credit you banked and what you changed in the next simulation"] },
    { id: "star-p4-goal", project: "p4", prompt: "Tell me about a goal you set, how you tracked it, and whether you met it.",
      hints: ["The readiness targets: six mocks and four OA simulations logged, and a working solution within 45 minutes in three consecutive mocks", "How the performance record tracked it each week", "Where you fell short and what you did about it"] }
  ],

  // The interview protocol card: the seven steps the mock screen ticks off, in full, for a 45-minute round.
  protocol: `<ol>
<li><b>Clarify (3–5 min).</b> Restate the task in one sentence. Ask about the input size, value ranges (negatives, zero, overflow), duplicates, empty input and the exact output. Say the target you will design for: “n is up to 10<sup>5</sup>, so I am aiming for O(n log n) or better.”</li>
<li><b>Examples (2–3 min).</b> Work one small example by hand, then one edge case, and agree the expected outputs before any code.</li>
<li><b>Brute force (2 min).</b> Say the simplest correct idea and its cost, even if you will not write it. It shows you understand the task and gives you a fallback.</li>
<li><b>Improve (5 min).</b> Name the repeated work, the pattern that removes it and the invariant or state it keeps, with the new time and space. Ask “Shall I code this?” and wait for a yes.</li>
<li><b>Code (15–20 min).</b> Write the template you know, with clear names, and say what each block does and why. Keep helpers small. If an edge case must wait, say so and leave a short comment rather than going quiet.</li>
<li><b>Test aloud (5 min).</b> Trace the code on your example line by line with the variable values, then the edge cases you named at the start. Fix a bug by finding the first wrong state, not by changing code until it passes.</li>
<li><b>Complexity (2 min).</b> State the time and the space, and what changes if n grows tenfold, if the input arrives as a stream or if memory is tight.</li>
</ol>
<p><b>When you are stuck.</b> Say what you tried and why it fails. Go back to the brute force and look for the repeated work, or try a smaller or sorted input. Ask for a hint as a precise question: a hint you use costs less than a silence.</p>
<p><b>With ten minutes left.</b> Finish and test the simpler correct version, then describe the better one in words with its cost. A tested solution and a clear plan give the interviewer something to score; code that does not run gives nothing.</p>`
};
