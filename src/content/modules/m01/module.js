// Module 1 · How to practise, trace, test and explain: module-level content. The lessons live in
// m01-l1.js … m01-l4.js next to this file; the baseline diagnostic (m01-diag) is defined in the
// outline and run by the Session screen. Lab outputs were recorded with Java 21.0.13 on the
// harness files the build writes to labs/m01/P0001/ (P0001.java and StressP0001.java).
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P0001.java
DSA Mastery in Java · P0001 Two Sum · suite s0t7c44j
Java 21.0.13.1 · 11 tests

FAIL  #1   visible      2.9 ms  the pair is not adjacent
      input:    nums = [2,9,5,11], target = 7
      expected: [0,2]
      actual:   []
...
FAIL  #11  perf         0.1 ms  n = 10 000, the only pair at the last two positions

11 of 11 tests did not pass.
Paste this line into the course page:
RESULT P0001 s0t7c44j 0/11 00000000000 1q87qkz`;
const GOOD_RUN = `$ java --source 21 P0001.java
DSA Mastery in Java · P0001 Two Sum · suite s0t7c44j
Java 21.0.13.1 · 11 tests

PASS  #1   visible      4.5 ms  the pair is not adjacent
PASS  #2   visible      0.1 ms  4 + 4 would also make 8, but there is only one 4
PASS  #3   visible      0.1 ms  two equal values, the smallest input
PASS  #4   hidden       0.0 ms  negative values and a negative target
PASS  #5   hidden       0.1 ms  zeros with target 0
PASS  #6   hidden       0.1 ms  values at the limits
PASS  #7   hidden       0.0 ms  the sum is close to the int limit
PASS  #8   hidden       0.0 ms  target - nums[0] is 2 * 10^9, still an int
PASS  #9   hidden       0.0 ms  50 + 50 would match, but 75 + 25 is the pair
PASS  #10  hidden       0.0 ms  the pair is at the end
PASS  #11  perf         1.7 ms  n = 10 000, the only pair at the last two positions

All tests passed.
Paste this line into the course page:
RESULT P0001 s0t7c44j 11/11 11111111111 1f3gwd2

$ java --source 21 StressP0001.java 7 400
Stress test P0001 · seed 7 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS P0001 400 seed 7`;
const BUG_RUN = `$ java --source 21 StressP0001.java 7 400
Stress test P0001 · seed 7 · 400 random inputs

Mismatch on trial 13:
  input:        nums = [-2,-2], target = -4
  brute force:  [0,1]
  your answer:  [0,0]
Reproduce it with:  java --source 21 StressP0001.java 7 13
STRESS FAIL P0001 trial 13 seed 7

$ java --source 21 P0001.java
...
3 of 11 tests did not pass.
Paste this line into the course page:
RESULT P0001 s0t7c44j 8/11 10010111111 1wwrczb`;
const PLANTED = `class Solution {
    public int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            seen.put(nums[i], i);   // planted bug
            Integer j = seen.get(target - nums[i]);
            if (j != null) return new int[]{j, i};
        }
        return new int[0];
    }
}`;

const DEFECTS = [
  "Contract misread", "Constraint ignored", "Wrong technique", "Off-by-one or loop bound",
  "State leaked or not reset (aliases, shared arrays)", "Invariant not stated or broken",
  "Update order (record before query, move before check)", "Edge case missed", "Overflow",
  "Boxed equality or a collection-API trap", "Null or pointer order", "Visited marked at the wrong time",
  "Recursion base case or return value", "Greedy choice not justified", "Negative modulo or integer division",
  "Complexity too high (time limit exceeded)", "Input or output handling", "Other"
];

export default {
  id: "m01",

  intro: `<p>This module is about how you practise rather than what you practise, and it decides whether the rest of the course builds skill you can use on an unseen interview problem or only a feeling of familiarity. You learn the method that every later session runs on: the problem-solving stages, the six questions, the time ladder, retries from a blank editor, insight cards and the defect log (lesson 1.1); tracing code by hand with an accurate picture of Java's memory, starting with your own LeetCode 34 midpoint bug (1.2); testing your own code with a checklist, an oracle and a stress test, using the harness on your machine (1.3); and explaining while you code, the way interviewers score it (1.4). It builds on the habits of your 90-day guide and makes each of them explicit.</p>
<p>The module ends with the baseline diagnostic: one tracing task, then <a href="#/problem/RS01">Busiest Coach</a> (an easy Rail Saathi original) and <a href="#/problem/P1679">Max Number of K-Sum Pairs</a> (LeetCode 1679, an easy-medium) on the time ladder, each logged with its defect categories. It is not a test you can fail. Its results seed your first retry queue and your weakest-pattern list, so it is only useful if you log it honestly.</p>`,

  objectives: [
    "Name the six problem-solving stages, say which one you are stuck in, and answer the six questions for a new problem before writing code.",
    "Follow the time ladder and the solution protocol, and turn an attempt's outcome into the right retries, an insight card and a defect-log entry.",
    "Explain, with the evidence, why rereading and solution videos build recognition rather than recall, and why the integrity rule protects your record.",
    "Trace a loop into a trace table and predict the output of Java code that uses references, aliases and array parameters.",
    "Find the first wrong state of a bug and give a separating test for it, as in the lesson from your LeetCode 34 midpoint bug.",
    "Test your own code with expected outputs written first, the edge-case checklist, a brute-force oracle and a seeded stress test, and run the course harness on your machine.",
    "Run the interview protocol aloud with think-aloud phrases, use a hint on the example, and recover from a mistake by naming, fixing and re-testing it."
  ],

  quiz: [
    { type: "single", q: "You open the full solution of a practice problem at minute 40 and log the attempt honestly. Which retries does the app schedule?",
      options: [
        { t: "One idea retry at +14 days", ok: false, why: "That is the schedule for a clean solve, with no hints and within time." },
        { t: "An idea retry at +3 days and a code retry at +14 days", ok: false, why: "That is the schedule for a problem solved with hints." },
        { t: "Idea retries at +1 and +3 days, and code retries at +7 and +30 days", ok: true, why: "Reading the solution (or failing) gets the densest schedule, because that problem is the least secure." },
        { t: "None: a problem whose solution you read is marked as done", ok: false, why: "Reading a solution builds recognition; the retries check whether you can produce it from a blank editor." }
      ] },
    { type: "match", q: "Match each bug from this module with the defect-log category you would file it under.",
      pairs: [
        ["Your LeetCode 34 line overwrote left with half the interval's width", "Invariant not stated or broken"],
        ["Two Sum inserted the current value before looking up its partner", "Update order (record before query, move before check)"],
        ["withFee wrote the fee into the caller's array through a copied reference", "State leaked or not reset (aliases, shared arrays)"],
        ["Every window of k hours was summed again, with n up to 10^5", "Complexity too high (time limit exceeded)"]
      ],
      why: "The midpoint line breaks the promise that the interval only shrinks; inserting first reads state that should not exist yet; the alias leaks a change to the caller; and O(n · k) is too slow for the constraints. A named category says what to drill." },
    { type: "multi", q: "Which statements are supported by the studies cited in lesson 1.1?",
      options: [
        { t: "Five minutes after studying, rereading gave slightly better recall than taking a recall test", ok: true, why: "Roediger and Karpicke found 81% against 75% on the five-minute test." },
        { t: "A week later, material that had been tested was remembered better than material that had been reread", ok: true, why: "56% against 42% in the first experiment, and 61% against 40% for three tests against only rereading in the second." },
        { t: "Students who only reread were less confident about remembering the passage", ok: false, why: "The reverse: they were the most confident, and they recalled the least after a week." },
        { t: "Dunlosky and colleagues rated rereading as a high-utility technique", ok: false, why: "They rated it low utility; practice testing and distributed practice were the two high-utility techniques." }
      ] },
    { type: "short", q: "Three of an insight card's four fields are the technique, the invariant and the trap. What is the fourth field called, the one that records the words in a statement that should point you to the technique?",
      answers: ["trigger", "the trigger"], why: "The trigger is the cue you want to spot in an unseen statement; the card is written so that stage 2, looking for related problems, becomes a search through your cards." },
    { type: "single", q: "Minute 25 of a weekday practice attempt: you are stuck, and an AI assistant is one browser tab away. What does the integrity rule say?",
      options: [
        { t: "Ask the assistant for a small hint, and log the attempt as a clean solve if you finish", ok: false, why: "Outside help during an attempt is not allowed, and logging it as clean would make the retry schedule and the progress numbers wrong." },
        { t: "Do not use it; keep working until hint 2 unlocks at minute 28, and log the stage you are stuck in", ok: true, why: "No AI assistants in practice, OA simulations or mocks, except the explicit simulation in M28. The ladder gives the next help at 28 minutes." },
        { t: "Use it, because interviews in 2026 allow AI assistants", ok: false, why: "Only some formats allow an assistant, and M28 simulates them explicitly. In most OAs and interviews, unapproved tools can disqualify a candidate." }
      ] },
    { type: "single", q: "Your LeetCode 34 search runs int mid = left = (right - left) / 2; with left = 2 and right = 3. What happens on that line?",
      options: [
        { t: "mid becomes 2 and left stays 2", ok: false, why: "That would be the fixed line, left + (right - left) / 2." },
        { t: "left and mid both become 0", ok: true, why: "The chained assignment stores (3 − 2) / 2 = 0 in left, then copies it into mid: a midpoint outside [2, 3], and left moves backwards. This is the first wrong state." },
        { t: "It does not compile, because mid and left are assigned on one line", ok: false, why: "An assignment is an expression in Java, so a = b = x is legal and runs right to left." }
      ] },
    { type: "short", q: "What does this print?  static void bump(int[] a, int x) { a[0]++; x++; }  …  int[] v = {1}; int x = 1; bump(v, x); System.out.println(v[0] + \" \" + x);",
      answers: ["2 1"], why: "The method gets a copy of the reference to v's array, so a[0]++ changes the caller's array (2). It gets a copy of the int x, so x++ changes only its own copy (the caller's x stays 1)." },
    { type: "multi", q: "Which of these give you a second array holding the same values as int[] a, so that changing one never changes the other?",
      options: [
        { t: "int[] b = a;", ok: false, why: "This copies the reference: a and b are aliases for one array." },
        { t: "int[] b = a.clone();", ok: true, why: "clone() on an int array creates a new array with the same values." },
        { t: "int[] b = Arrays.copyOf(a, a.length);", ok: true, why: "copyOf allocates a new array and copies the values into it." },
        { t: "int[] b = new int[a.length];", ok: false, why: "This is a second array, but it holds zeros, not a's values." }
      ] },
    { type: "order", q: "Put the testing routine from lesson 1.3 in order.",
      items: [
        "Work out the expected outputs by hand for the example and the checklist items",
        "Run the hand tests",
        "Write a brute-force oracle from the contract alone",
        "Run a seeded stress test on small random inputs",
        "Turn any failing input into a permanent hand test, then fix and rerun"
      ],
      why: "Expected outputs come first so that you cannot talk yourself into a wrong output; the oracle and the stress test then search for the cases you did not think of, and every failure becomes a test." },
    { type: "single", q: "Why does a stress test use many small random inputs instead of a few large ones?",
      options: [
        { t: "Small inputs make ties and edge cases common, and a failing input stays short enough to trace by hand", ok: true, why: "With values 0 to 4 and lengths 0 to 8, duplicates, empty inputs and runs that reach the end appear constantly, and a failure like [1, 2, 4] can be traced in a minute." },
        { t: "Large inputs would make the brute-force oracle give wrong answers", ok: false, why: "The oracle stays correct on large inputs; it only becomes slow." },
        { t: "Random large inputs cannot be reproduced from a seed", ok: false, why: "A seed reproduces inputs of any size; the problem with large ones is that you cannot trace them." }
      ] },
    { type: "short", q: "StressP0001.java, run with seed 7 and 400 trials, reports a mismatch on trial 13. Which command reproduces exactly that failure?",
      answers: ["java --source 21 StressP0001.java 7 13", "java --source 21 StressP0001.java 7 13."], why: "The first argument is the seed and the second the number of trials: seed 7 regenerates the same inputs, and 13 trials stop on the failing one." },
    { type: "single", q: "A plain java --source 21 Check.java run reaches the line assert best >= run; with best = 1 and run = 3. What happens?",
      options: [
        { t: "Nothing: assertions are skipped unless the JVM runs with -ea", ok: true, why: "Assertions are disabled by default. With java -ea --source 21 Check.java the line throws AssertionError." },
        { t: "The program stops with AssertionError", ok: false, why: "Only with -ea (enable assertions). Without it the condition is not even evaluated." },
        { t: "The compiler rejects the file because the assertion can fail", ok: false, why: "The compiler does not evaluate assertions; whether one fails is decided at run time, and only when assertions are enabled." }
      ] },
    { type: "single", q: "The interviewer gives you a hint that you do not fully understand. What is the best response?",
      options: [
        { t: "Say \"Yes, of course\" and continue with your current approach", ok: false, why: "Pretending to understand wastes the hint and can lead you further from the solution." },
        { t: "Repeat the hint in your own words and ask one short question about the part that is unclear, then try it on the example", ok: true, why: "It shows that you listen and reason, and the example turns the hint into something you can check." },
        { t: "Explain why your current approach is better", ok: false, why: "Arguing with a hint is scored badly; the interviewer usually gives one because the current path is not working." }
      ] },
    { type: "match", q: "Match each step of the interview protocol with something you would say during it.",
      pairs: [
        ["Clarify", "\"Can the array be empty, and can values repeat?\""],
        ["Brute force", "\"Summing every window is O(n · k), too slow for n = 10^5.\""],
        ["Test aloud", "\"Let me trace the example through the code.\""],
        ["Complexity", "\"One pass, so O(n) time and O(1) extra space.\""]
      ],
      why: "Each step has its own kind of sentence: questions about the contract, a cost for the slow idea, a trace of your own code, and a summary of time and space with the reason." },
    { type: "multi", q: "What did Behroozi and colleagues (2020) report about solving a whiteboard problem while being watched?",
      options: [
        { t: "61.5% of the watched participants failed the task, against 36.3% of those working alone", ok: true, why: "Being watched while thinking aloud nearly doubled the failure rate." },
        { t: "The watched participants showed higher stress and cognitive load", ok: true, why: "Both were measured, and both were significantly higher in the public setting." },
        { t: "Thinking aloud with nobody watching caused the whole drop", ok: false, why: "The study combined being watched with thinking aloud in one condition, so it cannot separate the two." },
        { t: "The watched group's median score was 3 of 3 test cases", ok: false, why: "The watched group's median was 1 of 3; the private group's was 3 of 3." }
      ] }
  ],

  lab: {
    title: "Run Two Sum through the harness, then catch a planted bug",
    problem: "P0001",
    goal: `<p>Set up Java 21 or newer on your laptop, run the course harness for <a href="#/problem/P0001">Two Sum</a> (LeetCode 1, lesson 1.1's first problem) from the empty stub to a verified RESULT line, then plant a real bug, watch the stress test find it, reproduce the failure from its seed, and fix it. After this lab every later problem runs the same way.</p>`,
    setup: `<p>You need a JDK, version 21 or newer, in WSL 2 or on Windows. In WSL, install SDKMAN!, run <code>sdk list java</code>, pick a Temurin build of version 21 or 25 (its identifier ends in <code>-tem</code>) and install it with <code>sdk install java</code> followed by that identifier. On Windows, use the Eclipse Temurin or Amazon Corretto installer and let it add Java to the PATH. Open a new terminal afterwards. Then download <code>P0001.java</code> and <code>StressP0001.java</code> with the buttons on this page into an empty folder. The downloads contain your saved draft of Two Sum if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m01/P0001/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, before any code of yours is in it. This proves that the toolchain works on its own. From the folder with the files:</p><pre><code class="language-bash">java --source 21 P0001.java</code></pre><p>Every test fails, because the stub returns an empty array, and the last line is a RESULT line with <code>0/11</code>. If your download already contained your draft, use the stub file from <code>labs/m01/P0001/</code> for this step.</p>`,
      `<p>Write down the expected answers before running your code: <code>[4, 1, 7]</code> with target 8 gives <code>[1, 2]</code>; <code>[3, 3]</code> with target 6 gives <code>[0, 1]</code>; <code>[-3, 8, -7, 5]</code> with target −10 gives <code>[0, 2]</code>. These are tests 2, 3 and 4 of the harness.</p>`,
      `<p>Replace the stub's <code>class Solution</code> at the bottom of both files with your Two Sum from lesson 1.1 (keep the class name and the method <code>public int[] twoSum(int[] nums, int target)</code>). Run both commands and compare with the expected output:</p><pre><code class="language-bash">java --source 21 P0001.java
java --source 21 StressP0001.java 7 400</code></pre><p>Paste the RESULT line into the "Run it locally" box on the Two Sum page.</p>`,
      `<p>Plant a bug. Replace your class in <code>StressP0001.java</code> with this version, which inserts the current value before looking up its partner. Before running, predict the shape of the first input that will break it.</p><pre><code>${esc(PLANTED)}</code></pre><pre><code class="language-bash">java --source 21 StressP0001.java 7 400</code></pre>`,
      `<p>Reproduce the failure with the command the stress test printed, which runs only as many trials as it takes to reach the failing input:</p><pre><code class="language-bash">java --source 21 StressP0001.java 7 13</code></pre><p>Trace the buggy method by hand on that input and name its first wrong state. Then put the same buggy class into <code>P0001.java</code> and run it, to see which harness tests the bug fails.</p>`,
      `<p>Fix the bug (look up first, then insert), run both commands from step 4 again, and log the lab's lesson as an insight card for Two Sum: the trap is "inserting before the lookup lets an element pair with itself".</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct Two Sum:</p>
${term(GOOD_RUN)}
<p>Steps 5 and 6, the planted bug (the harness lines are cut to the summary; it fails tests 2, 3 and 5):</p>
${term(BUG_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P0001 s0t7c44j 11/11 11111111111 1f3gwd2</code>, and pasting it on the Two Sum page records the attempt as "Passed (local run)". The stress test with the planted bug must stop on trial 13 with <code>nums = [-2,-2], target = -4</code>, where the bug returns <code>[0,0]</code>: index 0 pairs with itself. After the fix, both commands pass again.</p>`,
    fixes: [
      { problem: "The terminal cannot find java: bash says \"java: command not found\", and PowerShell says that the term 'java' is not recognised as a cmdlet or program.", fix: "No JDK is on the PATH. Install one as described in the setup, open a new terminal, and check again with java -version. On Windows, rerun the installer with the PATH option ticked if needed." },
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21: JDK 17 prints exactly this. Install JDK 21 or newer, or switch to it (sdk use java with a 21 or 25 version in WSL, or JAVA_HOME and PATH on Windows), then check java -version." },
      { problem: "error: compilation failed (for example P0001.java:623: error: ';' expected), or every test says threw NoSuchMethodException: No method twoSum taking 2 arguments in class Solution", fix: "The line number counts from the top of the whole file, so scroll to your class at the bottom. For NoSuchMethodException, you renamed the class or changed the method signature: keep class Solution and public int[] twoSum(int[] nums, int target)." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep the folder: you will use the same two commands for every LeetCode-style problem in the course.</p>`,
    reflection: "The planted bug passed 8 of the 11 harness tests and needed 13 random inputs to show up. Which item of the edge-case checklist would have caught it in your own hand tests, and why did the first 12 random inputs miss it?"
  },

  summary: `<p><b>The method (1.1).</b> Six stages: reinterpret the prompt, look for related problems, search for an approach, evaluate it, implement, evaluate the implementation. Six questions before code: the contract, the constraints and target complexity, one example by hand (stage 1); the brute force and its cost, the bottleneck (stage 3); the invariant and the input that breaks it (stage 4). The time ladder: hint 1 at 20 minutes, hint 2 at 28, the key idea at 33, the solution at 40 (weekday stop), hard cap 60; log the stage you are stuck in at every hint. Retries from a blank editor by outcome: clean, idea +14; hinted, idea +3 and code +14; read or failed, idea +1 and +3, code +7 and +30. An insight card (trigger, technique, invariant, trap) and a defect-log category for every attempt. Rereading and videos build recognition; tests build recall (after a week, 56% against 42% recall in Roediger and Karpicke's first experiment). No outside help in attempts, OAs or mocks.</p>
<p><b>Tracing (1.2).</b> A trace table: one column per changing variable, one row per step, including the first and last iteration and the final check. Frames hold variables; arrays and objects live on the heap; reference variables hold arrows. <code>int[] b = a</code> makes an alias; <code>clone()</code> makes a copy. Arguments are passed by value, and for an array that value is a reference. Your LeetCode 34 line <code>int mid = left = (right - left) / 2;</code> overwrites <code>left</code> with half the width: on [1, 3, 5, 7] it loops for ever for target 7 and returns −1 for target 1. Fix: <code>left + (right - left) / 2</code>.</p>
<p><b>Testing (1.3).</b> Expected outputs before running. The checklist: empty, one, two, duplicates, all equal, negatives, zero, maximum values and overflow, sorted, reverse-sorted. A brute-force oracle written from the contract. A stress test: small random inputs, a fixed seed, stop at the first disagreement. Asserts run only with <code>-ea</code>. The harness: <code>java --source 21 P0001.java</code>, then paste the RESULT line; <code>java --source 21 StressP0001.java 7 400</code>.</p>
<p><b>Explaining (1.4).</b> Clarify, examples, brute force, improve, code, test aloud, complexity. Narrate decisions, not keystrokes. Use a hint on the example aloud. Name, fix and re-test your own bugs. Being watched while thinking aloud nearly doubled the failure rate in Behroozi and colleagues' study (61.5% against 36.3%), so practise while recorded or watched.</p>`,

  cheatsheet: `<p><b>The six stages and the six questions</b></p>
<table>
<thead><tr><th>Stage</th><th>What you do</th></tr></thead>
<tbody>
<tr><td>1 Reinterpret the prompt</td><td>Q1 the contract · Q2 the constraints and target complexity · Q3 one example by hand</td></tr>
<tr><td>2 Look for related problems</td><td>Insight cards and statement cues</td></tr>
<tr><td>3 Search for an approach</td><td>Q4 the brute force and its cost · Q5 the bottleneck</td></tr>
<tr><td>4 Evaluate the approach</td><td>Q6 the invariant and the input that breaks it</td></tr>
<tr><td>5 Implement</td><td>Code from the invariant, one subgoal at a time</td></tr>
<tr><td>6 Evaluate the implementation</td><td>Tests chosen before running, then the harness</td></tr>
</tbody>
</table>
<p><b>The time ladder and the retries</b></p>
<table>
<thead><tr><th>Minute</th><th>0</th><th>20</th><th>28</th><th>33</th><th>40</th><th>60</th></tr></thead>
<tbody><tr><td>Unlocks</td><td>work alone</td><td>hint 1: a direction</td><td>hint 2: invariant or state</td><td>key idea</td><td>full solution; weekday stop</td><td>hard cap (weekends)</td></tr></tbody>
</table>
<table>
<thead><tr><th>Outcome</th><th>Idea retries (3 min, review block)</th><th>Code retries (12–15 min, Saturday)</th></tr></thead>
<tbody>
<tr><td>Clean solve</td><td>+14</td><td>none</td></tr>
<tr><td>Solved with hints</td><td>+3</td><td>+14</td></tr>
<tr><td>Read the solution, or failed</td><td>+1, +3</td><td>+7, +30</td></tr>
</tbody>
</table>
<p><b>After reading a solution:</b> close it, explain it aloud, write it from a blank editor, run the harness, log "read the solution". <b>Insight card:</b> trigger · technique · invariant · trap. <b>Integrity:</b> no AI assistants or solution sites in attempts, OAs or mocks (M28's simulation excepted); a lookup counts as a hint.</p>
<p><b>Defect categories</b></p>
<p>${DEFECTS.join(" · ")}</p>
<p><b>Tracing and the Java memory model</b></p>
<ul>
<li>One column per changing variable, one row per step (values after the step); include the first iteration, the last and the final loop check.</li>
<li>Frames hold parameters and locals; arrays and objects live on the heap; a reference variable holds an arrow.</li>
<li><code>int[] b = a;</code> aliases; <code>a.clone()</code> or <code>Arrays.copyOf(a, a.length)</code> copies; <code>==</code> is identity, <code>Arrays.equals</code> compares values.</li>
<li>Arguments are passed by value: <code>s[0] = 9</code> in a method is seen by the caller, <code>s = new int[3]</code> is not.</li>
<li>Midpoint: <code>int mid = left + (right - left) / 2;</code> never <code>int mid = left = (right - left) / 2;</code>.</li>
<li>Lesson from a bug: the line, the input, expected and observed, the first wrong state, the cause, the fix, a separating test.</li>
</ul>
<p><b>The edge-case checklist</b></p>
<p>Empty · one element · two elements · duplicates · all equal · negatives · zero · maximum values and overflow · sorted · reverse-sorted.</p>
<p><b>Harness commands</b></p>
<pre><code class="language-bash">java -version                              # 21 or newer
java --source 21 P0001.java                # visible, hidden and performance tests, then RESULT
java --source 21 StressP0001.java 7 400    # seed 7, 400 random inputs against the brute force
java --source 21 StressP0001.java 7 13     # reproduce a mismatch reported on trial 13
java -ea --source 21 File.java             # run with assertions enabled
java -DlimitFactor=2 --source 21 P0001.java   # double the time limits on a slow machine
bash run-tests.sh                          # judge-style problems, WSL
powershell -ExecutionPolicy Bypass -File run-tests.ps1   # judge-style problems, Windows</code></pre>
<p><b>The interview protocol</b></p>
<table>
<thead><tr><th>Step</th><th>A phrase to start with</th></tr></thead>
<tbody>
<tr><td>Clarify</td><td>"Let me restate it… Can the input be empty? Can values repeat?"</td></tr>
<tr><td>Examples</td><td>"Let me work a small example by hand: I expect…"</td></tr>
<tr><td>Brute force</td><td>"The straightforward way is…, which costs…"</td></tr>
<tr><td>Improve</td><td>"The brute force repeats…; if I keep…, each step is O(1). The invariant is…"</td></tr>
<tr><td>Code</td><td>"I'll build…, then…; I'm using a long because…"</td></tr>
<tr><td>Test aloud</td><td>"Let me trace the example through the code… now the edge cases."</td></tr>
<tr><td>Complexity</td><td>"O(…) time because…, O(…) extra space because…"</td></tr>
</tbody>
</table>
<p><b>A hint:</b> repeat it, try it on the example, say what it changes. <b>A mistake:</b> name it, fix it, trace again. <b>Practise watched:</b> record yourself, a friend on a screen share, timed mocks.</p>`,

  references: [
    { title: "Loksa et al. (2016): Programming, Problem Solving, and Self-Awareness: Effects of Explicit Guidance", url: "https://faculty.washington.edu/ajko/papers/Loksa2016ProgrammingProblemSolving.pdf" },
    { title: "Roediger and Karpicke (2006): Test-Enhanced Learning: Taking Memory Tests Improves Long-Term Retention", url: "https://doi.org/10.1111/j.1467-9280.2006.01693.x" },
    { title: "Dunlosky et al. (2013): Improving Students' Learning With Effective Learning Techniques", url: "https://doi.org/10.1177/1529100612453266" },
    { title: "Lopez et al. (2008): Relationships between reading, tracing and writing skills in introductory programming", url: "https://doi.org/10.1145/1404520.1404531" },
    { title: "Behroozi et al. (2020): Does Stress Impact Technical Interview Performance? (open copy)", url: "https://par.nsf.gov/servlets/purl/10196170" }
  ]
};
