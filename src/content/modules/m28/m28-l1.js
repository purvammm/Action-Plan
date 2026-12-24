// Lesson 28.1 · Speed and selection. A method lesson: two-minute triage from the constraints and
// the statement's cues, the order of tasks in an online assessment, when to abandon an approach,
// correct code the first time from templates, the last ten minutes, and revision mode in the final
// week. The worked example and its output come from practice/examples/m28-l1/LateRun.java (JDK 21).
// The first problem (CSES 1640) is a 15-minute warm-up; nothing here gives its technique away.
const CUES = [
  ["\"contiguous\", \"subarray\", \"substring\", \"consecutive days\" with \"at most\" or \"longest\"", "a sliding window if values cannot be negative; prefix sums and a hash map if they can, or if the sum must be exact", "6.4, 5.4"],
  ["\"sorted\", \"rotated\", \"the smallest value such that\", \"minimise the maximum\"", "binary search, on an index or on the answer", "8.1, 8.4"],
  ["\"fewest moves\", \"shortest path\", every step costs the same", "BFS; with weights, Dijkstra; with weights of 0 and 1, 0-1 BFS", "18.3, 20.3, 20.4"],
  ["\"next greater\", \"previous smaller\", \"span\", a histogram", "a monotonic stack", "11.3"],
  ["\"top k\", \"kth largest\", \"merge k sorted\", a running median", "a heap", "12.3"],
  ["\"intervals\", \"overlap\", \"meeting rooms\", \"platforms needed\"", "sort by start or end, then a sweep", "13.1–13.3"],
  ["\"groups\", \"connected\", \"merge accounts\", edges arriving one by one", "union-find, or BFS once the graph is complete", "19.1"],
  ["\"number of ways\", \"minimum cost\" with choices, \"modulo 10⁹ + 7\"", "dynamic programming", "22.1"],
  ["n ≤ 20 and \"all combinations\" or \"every arrangement\"", "backtracking, or a bitmask over subsets", "17.1, 23.5"],
  ["\"prefix\", \"dictionary of words\", \"starts with\"", "a trie", "16.1"]
];
const PLAN = [
  [0, 3, "1", "c-mute"], [3, 25, "2", "c-ok"], [25, 45, "3", "c-hl"], [45, 60, "4", "c-hatch"], [60, 70, "5", "c-alt"]
];
const STEPS = [
  ["0–3", "Read all four tasks; mark each sure, likely or hard"],
  ["3–25", "The sure tasks, in full, checked on their samples"],
  ["25–45", "The likely task: brute force first, then the fast version"],
  ["45–60", "The hard task: a brute force for partial credit"],
  ["60–70", "Start nothing new: compile, run the samples, submit"]
];
const X = m => 20 + m * 8;

export default {
  id: "m28-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m03-l2", "m27-l2"],

  simple: `<p>In an interview or an online assessment, speed comes less from typing fast than from choosing fast. You read the constraints and the cue words, pick a technique within two minutes, and avoid spending twenty minutes on an idea that cannot work. This lesson gives you a triage routine, rules for when to drop an approach, a plan for the last ten minutes, and a way to revise in the final week before an interview.</p>`,

  analogy: {
    text: `<p>A booking clerk at the Vadodara counter on the evening before Diwali has a queue out of the door. A ticket on the next train takes a minute, so she serves it at once. A family tour with four changes of train and three concessions takes twenty, so she asks them to wait at the enquiry desk and comes back to them when the quick requests are done. Nobody waits behind the one hard case, and the hard case still gets her full attention later.</p>`,
    limit: `<p>In an online assessment the hard task may carry the most points, so "later" must really come; and in an interview there is only one problem, so the triage is between approaches, not between tasks.</p>`
  },

  how: `<p><b>Two-minute triage.</b> Before you design anything, run the same five steps on every statement. Write the result down as one line; that line is your plan.</p>
<ol>
<li><b>Constraints first.</b> They set the target complexity, with the table from lesson 3.2 and its budget of about 10⁸ simple steps a second: n up to 20 allows 2ⁿ, 500 allows n³, 5 000 allows n², and 10⁵ to 10⁶ needs n log n or n. A single value up to 10⁹ or 10¹⁸ points to binary search on the answer or a formula. Value ranges also decide the types: a sum of 2·10⁵ values up to 10⁹ needs a <code>long</code>.</li>
<li><b>The shape of the output.</b> A count, a best value, yes or no, one witness, or every solution. "Modulo 10⁹ + 7" means the true count is huge, so you are meant to count, not list.</li>
<li><b>The cue words</b> name two or three candidate techniques (the table below).</li>
<li><b>The anti-cues.</b> Check what would break each candidate: negative numbers break a sliding window, weights break BFS, and a greedy that "feels right" needs an attempt to break it before you trust it.</li>
<li><b>The one-line plan:</b> technique, invariant, cost. For example: "window over days; inside it at most k late days; O(n)". If you cannot write the invariant, you do not have a plan yet.</li>
</ol>
<table>
<thead><tr><th>When the statement says</th><th>Think of</th><th>Lessons</th></tr></thead>
<tbody>
${CUES.map(([a, b, c]) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td></tr>`).join("\n")}
</tbody>
</table>
<p>The cues are a starting point, not a lookup table: the weekly mixed sets and the statement-to-pattern drill exist because the hard part is choosing when nothing names the technique. Interleaved practice builds exactly that. In a randomised trial in 54 seventh-grade maths classes, students whose practice mixed different kinds of problems scored 61% on a surprise test a month later, against 38% for students who practised one kind at a time (Rohrer and colleagues, 2020).</p>
<p><b>The order of tasks in an online assessment.</b> CodeSignal's General Coding Assessment, for example, gives four tasks of varying difficulty in 70 minutes and lets you split the time as you like; this course's HackerRank-style format gives two or three problems in 90 minutes, read from standard input. With partial credit for every hidden test passed, the order matters as much as the code:</p>
<ul>
<li>Read every task before you code, about 45 seconds each, and mark it sure, likely or hard.</li>
<li>Do the sure tasks first, completely, including their samples and one edge case.</li>
<li>On a likely or hard task, write the brute force first. It passes the small hidden tests, so it banks partial credit, and it becomes the oracle for the faster version.</li>
<li>Keep the last ten minutes for checking and submitting, not for a new idea.</li>
</ul>
<p><b>When to abandon an approach.</b> Decide by checkpoints, not by how hopeful you feel. At about a third of your time budget (5 minutes of a 15-minute task, 15 of a 45-minute round) you should be able to say the one-line plan. Abandon the current approach when any of these is true:</p>
<ul>
<li><b>A counterexample:</b> a hand test, or a random check against the brute force, finds an input where it fails. One failing input is enough: an approach that is right on most inputs is still wrong, and the hidden tests are chosen to find the rest.</li>
<li><b>The special-case spiral:</b> you are about to add a third special case to make the examples pass. Each patch is a sign that the idea does not fit the problem.</li>
<li><b>The cost does not fit:</b> its count at the limit is far above 10⁸ and you cannot see how to cut it.</li>
<li><b>No invariant:</b> after the checkpoint you still cannot say what stays true after each step.</li>
</ul>
<p>The minutes already spent are gone whichever way you choose; only the minutes left matter, so the sunk cost is not a reason to stay. Fall back to the brute force (write it now if you have not yet), or move to the next candidate from your triage. In an interview, say it aloud: "This greedy fails on [30, 30, 30, 0] with k = 2; I'll switch to a sliding window." That is scored as testing and judgement, not as failure.</p>
<p><b>Correct code the first time, from templates.</b> Most bugs in timed code are in the parts you write from scratch, so write as little from scratch as you can. Write the template's skeleton and its invariant comment first (the ones in your pattern handbook, P3), then fill in only what varies between problems. Before you run anything, check the five things that fail most often: loop bounds (<code>&lt;</code> or <code>&lt;=</code>), empty and one-element input, <code>long</code> for sums and products, the input and output code (<code>BufferedReader</code> with a tokenizer, one <code>StringBuilder</code> for output, from lesson 2.6), and the exact output format. Then trace the sample by hand. Outcome 3 of the course is the test of readiness: every Tier 1 and Tier 2 template from a blank editor, correct on edge cases, in under 10 minutes.</p>
<p><b>The last ten minutes.</b> Stop starting things. In an online assessment: make every task compile and pass its samples; where the fast version is not working, submit the brute force (which is why you never delete a working version, only rename it); check the output format, spelling and line breaks; submit before the clock does it for you. In an interview: get one version working, test it aloud on the sample and one edge case, then say what is left: "There's an off-by-one risk when k equals n; I'd test that next. The complexity is O(n) time and O(1) space." A clear account of the remaining risk scores better than a half-finished rewrite.</p>
<p><b>The final online assessment and the final mock.</b> This module ends with both. The final OA is 90 minutes in the HackerRank style: unseen judge-style problems, standard input, hidden edge-case and performance tests, partial credit and plain mode, with the honour checklist ticked first. The final mock is scored on the rubric and followed by the readiness review. Use this lesson's routine in both, and log what happened honestly, because the readiness review reads those logs.</p>
<p><b>Revision mode in the final week.</b> The ⚡ button in the top bar (Revision mode in the menu on a phone) hides the long explanations. A lesson then shows only its recognition cues, common bugs and mistakes, the interview answer and the quick recall; a module page keeps its summary and cheat sheet. In the last week before an interview, learn nothing new. Each day: the due cards, idea retries for your weakest patterns, one template from a blank editor and one timed problem. Put the two mocks of that week early, not on the last day, and spend the day before on the cheat sheets in revision mode and a full night's sleep.</p>`,

  diagrams: [
    {
      id: "oa-plan", title: "A plan for a 70-minute online assessment with four tasks",
      alt: `A horizontal bar for 70 minutes, divided into five numbered parts, with the minute marks 0, 3, 25, 45, 60 and 70 underneath. Part 1, minutes 0 to 3: read all four tasks and mark each sure, likely or hard. Part 2, minutes 3 to 25: the sure tasks, in full, checked on their samples. Part 3, minutes 25 to 45: the likely task, brute force first, then the fast version. Part 4, minutes 45 to 60: the hard task, a brute force for partial credit. Part 5, minutes 60 to 70: start nothing new; compile, run the samples and submit.`,
      svg: `<svg viewBox="0 0 600 290" xmlns="http://www.w3.org/2000/svg">
${PLAN.map(([a, b, n, cls]) => `<rect class="${cls}" x="${X(a)}" y="24" width="${(b - a) * 8}" height="44" rx="4"/><text class="t t-b" x="${X(a) + (b - a) * 4}" y="51" text-anchor="middle">${n}</text>`).join("")}
${[0, 3, 25, 45, 60, 70].map(m => `<text class="t-s" x="${X(m)}" y="88" text-anchor="middle">${m}</text>`).join("")}
<text class="t-s" x="300" y="106" text-anchor="middle">minutes</text>
${STEPS.map(([m, s], i) => `<text class="t t-b" x="20" y="${140 + i * 30}">${i + 1}</text><text class="t-s" x="40" y="${140 + i * 30}">${m}</text><text class="t" x="100" y="${140 + i * 30}">${s}</text>`).join("")}
</svg>`
    }
  ],

  example: {
    title: "An OA task under the clock, with the decisions as comments",
    tabs: [
      { label: "LateRun.java", file: "practice/examples/m28-l1/LateRun.java",
        output: "sample [5, 9, 40, 0, 3, 22, 18, 7], k = 1: brute 5, reset greedy 5, window 5\nreset greedy: wrong on [30, 30, 30, 0], k = 2: brute 3, got 2 (abandon it)\nwindow: agrees with brute on all 1600 inputs\nat n = 200000 the brute force checks up to 20000100000 runs; the window moves its two ends at most 400000 times\n" }
    ],
    note: `<p>Run it with <code>java --source 21 LateRun.java</code>. The task: Rail Saathi's punctuality log has one delay per day, a day is late when its delay is over 15 minutes, and you return the longest run of consecutive days with at most k late days, for n up to 2·10⁵. The comments in the file are the clock:</p>
<ol>
<li><b>Minutes 0–2, triage.</b> n up to 2·10⁵ means O(n log n) or better. "Longest run of consecutive days" with a rule that a longer run can only break points to a variable sliding window. Plan: "window over days; at most k late days inside; O(n)".</li>
<li><b>Minutes 3–5, the brute force.</b> Every start, every end, stop at the (k + 1)-th late day: obviously correct, and enough for the small hidden tests.</li>
<li><b>Minutes 6–8, a tempting shortcut.</b> "When a (k + 1)-th late day arrives, start a new run there." It matches the sample (5, 5, 5 on the first line), which is why it feels finished.</li>
<li><b>Minute 9, the random check.</b> Small random inputs, shortest first, against the brute force. The shortcut fails on [30, 30, 30, 0] with k = 2: the best run is the last three days, which starts in the middle of the shortcut's run. One counterexample is the signal to abandon it, and the input is short enough to explain aloud.</li>
<li><b>Minutes 10–14, the template.</b> The variable window from lesson 6.4, written from memory with its invariant. At minute 15 the same random check finds no disagreement in 1 600 inputs.</li>
<li><b>Minute 16, the cost check.</b> At the limit the brute force would examine about 2·10¹⁰ runs, hundreds of times the budget, while the window moves each end at most n times. Keep the brute force in the file anyway: if the window had a bug at minute 60, it would be the fallback.</li>
</ol>`
  },

  tryIt: [
    { type: "order",
      q: `<p>Put the two-minute triage in order.</p>`,
      items: [
        "Read the constraints and set the target complexity",
        "Note what the output is: a count, a best value, yes or no, or a list",
        "Match the cue words to two or three candidate techniques",
        "Check the anti-cues: negatives, weights, a greedy that might break",
        "Write the one-line plan: technique, invariant, cost"
      ],
      explain: `<p>The constraints come first because they rule out most candidates before you think about any of them. The cue words then suggest candidates, the anti-cues remove the ones that break, and the plan is only ready when you can write its invariant.</p>` },
    { type: "choose",
      q: `<p>Minute 18 of a 45-minute round. Your greedy passes the sample, but your own test [30, 30, 30, 0] with k = 2 gives 2 instead of 3. What do you do?</p>`,
      options: [
        { t: "Add a special case for runs that start with a late day, and test again", ok: false, why: "That starts the special-case spiral: the patch fixes this input, and the next failing input needs another patch, because the idea itself does not fit." },
        { t: "Say the counterexample aloud, keep the brute force as the fallback, and switch to the next candidate from the triage, testing it on the same input", ok: true, why: "One counterexample is enough to drop a greedy. Saying it aloud shows testing and judgement, and the failing input becomes the first test of the new approach." },
        { t: "Carry on: the interviewer will probably only run the sample", ok: false, why: "Interviewers ask for edge cases and often have their own; a known-wrong solution also scores badly on correctness and on testing." }
      ] },
    { type: "predict",
      q: `<p>A constraint line says: "n ≤ 2 000 trains; for every pair of trains, report whether their routes share a station" (each check is O(1)). Which is the slowest complexity class that fits comfortably in about 10⁸ simple steps: O(n), O(n log n), O(n²) or O(n³)?</p>`,
      answer: "O(n^2)", accept: ["O(n^2)", "O(n²)", "n^2", "n²", "O(n*n)", "quadratic"],
      explain: `<p>2 000² is 4·10⁶ pair checks, far inside the budget, while 2 000³ is 8·10⁹, eighty times over it. The statement asks about every pair, so O(n²) is also the natural shape here: there is no reason to aim lower.</p>` }
  ],

  mistakes: [
    { mistake: `<p>Reading the statement three times and the constraints never, then designing an O(n²) solution for n = 2·10⁵.</p>`,
      fix: `<p>Read the constraints first and write the target complexity next to the problem before you think about techniques. They rule out most ideas in seconds.</p>` },
    { mistake: `<p>Spending 25 minutes on an approach whose invariant you cannot state, because you have "almost got it".</p>`,
      fix: `<p>Set a checkpoint at a third of the time budget. If you cannot say the one-line plan with its invariant by then, fall back to the brute force or the next candidate. Time already spent does not come back by staying.</p>` },
    { mistake: `<p>Optimising before anything works, and overwriting the working brute force with the fast version.</p>`,
      fix: `<p>Write the brute force first and keep it, renamed, in the file. It banks partial credit, it is the oracle for a random check, and it is the fallback at minute 60.</p>` },
    { mistake: `<p>Starting the hard task, or a rewrite, in the last ten minutes.</p>`,
      fix: `<p>In the last ten minutes start nothing new: compile everything, run the samples, check the output format and submit. In an interview, describe the remaining risk instead of rewriting.</p>` },
    { mistake: `<p>Treating the final week like any other: new topics, a pile of new problems, a mock the night before.</p>`,
      fix: `<p>Switch on revision mode and learn nothing new. Do due cards, idea retries, one template and one timed problem a day, the mocks early in the week, and sleep properly before the day.</p>` }
  ],

  production: `<p>The same habits run incidents at work. When a release breaks Rail Saathi's booking page, the first move is to restore service, usually by rolling back to the last good version, and only then to find the root cause: the working brute force comes first there too. Teams time-box investigations ("spend two hours on this approach, then decide"), which is the abandonment checkpoint in another form, and they keep feature flags so that a risky change can be switched off without a new deployment. Kent Beck's often-quoted order, "make it work, make it right, make it fast", is the brute-force-first rule. Estimating before building is the triage step: a back-of-the-envelope count of requests and data size decides whether a design can work before anyone writes it, exactly as the constraint table decides whether an algorithm can.</p>`,

  deeper: `<p><b>Why mixed practice builds choosing.</b> In blocked practice the chapter heading tells you the technique, so you never practise picking it. In Rohrer and colleagues' trial the assignments were either interleaved, arranged so that no two consecutive problems needed the same strategy, or blocked, for four months; then both groups did the same interleaved review. The 61% against 38% on the surprise test a month later is an effect size of d = 0.83, large for a classroom study. The weekly mixed sets and the drills in this course follow the same design, which is why they feel harder than a module's own practice.</p>
<p><b>The arithmetic of partial credit.</b> Suppose, as an illustration, that a hard task's hidden tests are half small and half large. A brute force written in 8 minutes passes the small half; a fast version that is not finished passes nothing. Unless you are confident of finishing the fast version in the time left, the brute force first is the better bet, and it is still useful afterwards as the oracle. The same reasoning says: when two tasks remain and time is short, finish the one closer to working.</p>
<p><b>Two problems in one round.</b> Some rounds give two easy-medium problems in 45 minutes. Triage both at the start (a minute each), solve the one you are surer of first, and say how you are splitting the time. Keep the test-aloud step for both; it is the step candidates drop under time pressure, and the one that catches the bugs.</p>
<p><b>When the cue table misleads.</b> Statements are sometimes written to hide the pattern. "The smallest daily capacity that ships every parcel within d days" does not say "binary search" (the M8 lab problem), and "the number of ways to climb the stairs" does not say "dynamic programming". When no cue fits, go back to the brute force and ask what it repeats; the repeated work names the structure, as in lesson 1.1.</p>`,

  interview: {
    answer: `<p>"First I read the constraints, because they give me the target: with n up to two times ten to the five I'm aiming for n log n or better. Then I look at what's being asked and the cue words, which usually give me two or three candidates. I state a brute force so that I always have something correct, and then I pick the candidate whose invariant I can actually say, and try it on the example and an edge case. If I find a counterexample, or I'm adding a third special case, I switch rather than patch."</p>`,
    followups: [
      { q: "What do you do when you are running out of time?", a: "Stop adding features and get one version working, even the brute force. Test it aloud on the sample and one edge case, then say what is left: the risk I would test next, the optimisation I would make, and the complexity of what I have." },
      { q: "How do you know a greedy choice is wrong before you have coded it?", a: "I try to break it on small inputs, by hand or with a quick random check against a brute force. One counterexample settles it. If I cannot break it, I look for an exchange argument: why swapping my choice into any optimal solution keeps it optimal." }
    ]
  },

  recall: {
    line: "Constraints first, then the output and the cues, then a one-line plan with its invariant; brute force first and keep it; abandon on a counterexample, a third special case, a cost that does not fit, or no invariant; in the last ten minutes start nothing new.",
    cards: [
      { front: "What do you read first in a problem, and what does it give you?", back: "The constraints. They set the target complexity: n up to 20 allows 2ⁿ, 500 allows n³, 5 000 allows n², 10⁵ to 10⁶ needs n log n or n; a value up to 10⁹ or 10¹⁸ suggests binary search on the answer or a formula." },
      { front: "Four signals that you should abandon an approach?", back: "A counterexample (hand test or random check); a third special case to make examples pass; a cost at the limit far above 10⁸ with no way down; no invariant you can state by the checkpoint at a third of your time." },
      { front: "The last ten minutes of an online assessment?", back: "Start nothing new. Make every task compile and pass its samples, submit the brute force where the fast version is not working, check the output format, and submit before the clock does." },
      { front: "What changes in the final week before an interview?", back: "Revision mode and no new topics: due cards, idea retries, one template from a blank editor and one timed problem a day, mocks early in the week, and sleep." }
    ]
  },

  references: [
    { title: "USACO Guide: Time Complexity (common complexities and constraints)", url: "https://usaco.guide/bronze/time-comp" },
    { title: "CodeSignal: how the General Coding Assessment is structured", url: "https://support.codesignal.com/hc/en-us/articles/360040370853-What-should-I-expect-when-I-take-the-General-Coding-Assessment-GCA-and-how-is-it-structured" },
    { title: "Rohrer, Dedrick, Hartwig and Cheung (2020): A randomized controlled trial of interleaved mathematics practice", url: "https://doi.org/10.1037/edu0000367" }
  ],

  quick: [
    { type: "single", q: "An OA task gives n ≤ 10⁵ departure times and q ≤ 10⁵ queries, each asking how many trains leave between two times. Which plan fits the constraints?",
      options: [
        { t: "Scan all n departures for every query: O(n · q)", ok: false, why: "About 10¹⁰ steps, a hundred times the budget of roughly 10⁸." },
        { t: "Sort the departures once, then answer each query with two binary searches: O((n + q) log n)", ok: true, why: "About 5·10⁶ steps (1.7·10⁶ for the sort, two searches of about 17 steps for each of 10⁵ queries), well inside the budget." },
        { t: "Try every subset of trains: O(2ⁿ)", ok: false, why: "Subsets fit only for n up to about 20, and the question does not ask about subsets at all." }
      ] },
    { type: "multi", q: "Which of these are good reasons to abandon your current approach?",
      options: [
        { t: "A random check against your brute force finds an input where it fails", ok: true, why: "One counterexample shows the approach is wrong, not unlucky." },
        { t: "You are about to add a third special case to make the examples pass", ok: true, why: "Repeated patches mean the idea does not fit the problem; the next input will need another." },
        { t: "You have already spent 20 minutes on it", ok: false, why: "That is the sunk cost: the 20 minutes are gone either way. Only the time left, and whether the approach can work, should decide." },
        { t: "At the checkpoint you still cannot say what stays true after each step", ok: true, why: "Without an invariant you cannot argue correctness or find your bugs, so the plan is not ready." }
      ] },
    { type: "short", q: "In an OA with partial credit, what do you write first for a task you are not sure you can solve fully? (Two words.)",
      answers: ["brute force", "the brute force", "a brute force", "brute-force"],
      why: "A brute force passes the small hidden tests and banks partial credit; it is also the oracle for checking a faster version and the fallback in the last ten minutes." }
  ],

  extraFiles: []
};
