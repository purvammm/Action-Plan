// Lesson 28.2 · Reading, debugging and extending unfamiliar Java. A method lesson built on the
// Rail Saathi booking module (labs/m28/rail-saathi, COURSE.codebase, the #/codebase screen): the
// first ten minutes in an unknown project, reading questions, debugging from a failing test to the
// first wrong state, extending without breaking invariants, and making it faster by measuring.
// The lesson teaches the routine and leaves the three tasks to the learner: it never names the bug,
// the missing step of the feature or the slow method. Outputs come from JDK 21 runs of
// practice/examples/m28-l2/FirstWrongState.java and Ranges.java; the JFR commands in "Go deeper"
// were run on the starter project.
const MAP = [
  ["README", "the rules and the model in words: what a journey uses, how seats are chosen, what a cancellation does", "every rule, as an invariant you could check"],
  ["Package list", "where each concern lives (network, fares, seats, booking)", "the entry point: the class the tests call most"],
  ["Data types", "records, enums, their fields and units (paise, km, stop numbers)", "which objects never change, and who replaces them"],
  ["Tests", "examples of correct behaviour, with the exact expected values", "the scenario of each failing test, in your own words"],
  ["One call path", "the methods one operation passes through, top-down", "every write to shared state on that path"]
];

export default {
  id: "m28-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m28-l1", "m01-l2"],

  simple: `<p>Some interviews now give you a small project you have never seen and ask you, in about an hour, to fix a bug, add a feature and make something faster. The skill is finding your way quickly: read the README and the tests first, follow one path through the code, change as little as you can, and prove each change with a test. This lesson gives you a routine for each of the three tasks. You then use it on the Rail Saathi booking module.</p>`,

  analogy: {
    text: `<p>You change trains at a big junction you have never used, with eight minutes to make the connection. You do not walk every platform. You read the departure board, find your train's platform on the map, and follow the signs along that one route, checking each sign against the board as you go.</p>`,
    limit: `<p>Station signs are usually right. In code, a comment or a README can be out of date or simply wrong, so treat every sentence in them as a claim to check against the tests and the code, not as a fact.</p>`
  },

  how: `<p><b>What the round looks like.</b> In May 2026 Business Insider reported, from an internal Google document, a pilot "code comprehension" round in which candidates read, debug and optimise an existing codebase, with an approved AI assistant. Meta's AI-enabled round, reported from October 2025, also hands candidates a multi-file project for 60 minutes. The course's version is the <a href="#/codebase">codebase round</a>: the Rail Saathi booking module, ten source files and a plain-Java test suite, with three tasks: find and fix a bug, add group booking, and make status and cancellation fast. In this lesson you do the tasks on your own, the way a round without an assistant runs; lesson 28.3 adds the scripted assistant.</p>
<p><b>The first ten minutes: build a map.</b> Resist opening files at random. Go through them in this order and write notes as you go:</p>
<table>
<thead><tr><th>Read</th><th>For</th><th>Write down</th></tr></thead>
<tbody>
${MAP.map(([a, b, c]) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td></tr>`).join("\n")}
</tbody>
</table>
<p>Then compile and run the tests before you change anything. This baseline tells you which failures were there before you, so that you never chase a failure you did not cause, and never miss one you did. Finish with a five-line map: the entry point, where the state lives, the main rule, what changes when, and the baseline. Say the map aloud: it shows the interviewer that you are reading with a purpose.</p>
<p><b>Questions to ask of every piece of code.</b></p>
<ul>
<li><b>Who owns this state, and who changes it?</b> Search for every write: in the booking module, every call that adds to or replaces an entry of <code>bookings</code>, and every call that changes a seat map. A bug that corrupts state is usually at a write.</li>
<li><b>What are the units?</b> Paise or rupees, kilometres, stop numbers or segment numbers. Mixing two units is a classic bug in code you did not write.</li>
<li><b>Is each range inclusive or exclusive?</b> The JDK's range methods (<code>substring</code>, <code>subList</code>, <code>Arrays.fill</code> and others) take a start that is included and an end that is not. Code written by someone who thought otherwise is wrong by one at exactly one end.</li>
<li><b>What never changes?</b> A record cannot be modified, so "changing" a booking means creating a new one and replacing the old one. Anything that kept a reference to the old one now holds stale data.</li>
<li><b>What exactly does the test check?</b> Read the assertion and its message, not only the test's name.</li>
</ul>
<p><b>Debugging from a failing test.</b> The route from a red line to a fix:</p>
<ol>
<li>Run only that test (the runner in the booking module takes part of a test name as a filter) and read the message: what was expected, what came instead.</li>
<li>Restate the scenario in words: who books what, in which order, and what should be true at the end.</li>
<li>Find the <b>first wrong state</b>, the first step after which the program's state differs from what the rules say it should be (lesson 1.2). Write the README's rule as a check, replay the scenario, and evaluate the check after every step, in a scratch test or with temporary prints. The step where it first fails is where to read.</li>
<li>Read the code that step runs. Compare it with its twin: an operation that undoes another (a remove and its add, a close and its open) should mirror it exactly, and a difference between the two is a strong lead.</li>
<li>Fix the cause with the smallest change that makes the code follow the rules. Run the whole suite, not only the test you were fixing.</li>
<li>Ask why the suite did not catch it sooner, and say which test would have: usually one that checks what must <i>not</i> change.</li>
</ol>
<p>The symptom often appears later than the cause, sometimes in a different part of the program. That is why you hunt for the first wrong state rather than staring at the line that crashed or the value that came out wrong.</p>
<p><b>Extending without breaking anything.</b> Find the existing feature closest to the new one and copy its shape: how it validates input, which exceptions it throws, how it issues identifiers, which units it uses. List the rules the new feature must keep, both the ones in its specification and the general ones in the README (here, for example, that a refused request uses no PNR). Then order the work so that nothing changes until nothing can fail: check everything first, then change state. Reuse the existing checks through a small private helper rather than copying them. Do not change the behaviour of other public methods, and finish with the acceptance tests and the whole suite.</p>
<p><b>Making it faster.</b> Measure before you change anything: run the timing harness, then run it again at double the size. If doubling the work much more than doubles the time, the cost grows faster than linearly, and something is being repeated. Read the slow phase's call path and ask of each call what it costs and how often it runs; an O(n) call made n times is the usual culprit. Choose a structure that answers the repeated question directly, keep the behaviour identical (the harness's checksum is a characterisation check: same inputs, same answers), measure again, and report the factor and the new complexity.</p>
<p><b>Talk while you work.</b> Say the map, the hypothesis and the evidence: "The failure appears after a cancellation, so I'll check the seat map after each step of the scenario." Interviewers score the reasoning as well as the fix.</p>
<p><b>This session.</b> After the lesson, download the project from the <a href="#/codebase">codebase round</a> and do the first ten minutes of reading and tasks 1 and 2 on your machine, without any assistant; the module's lab has every command and the expected output. Task 3 and the scripted assistant come with lesson 28.3.</p>`,

  diagrams: [
    {
      id: "project-map", title: "The Rail Saathi booking module: who calls what",
      alt: "A map of the booking module. At the top left, TestRunner and the tests call BookingService, the entry point in the middle, which offers book, bookGroup, cancel, status, chart and waitlist. At the top right is the list of bookings, every booking in PNR order, which BookingService reads and replaces. Below BookingService are four boxes it calls: SeatMap, one per class, with firstFree, reserve, release and label; Waitlist, one per class, with add, remove and inOrder; FareCalculator with fare by class, kilometres and age; and Train with its stops, indexOf and distanceKm.",
      svg: `<svg viewBox="0 0 640 320" xmlns="http://www.w3.org/2000/svg">
<rect class="c-mute" x="10" y="14" width="190" height="56" rx="8"/><text class="t t-b" x="105" y="38" text-anchor="middle">TestRunner, tests</text><text class="t-s" x="105" y="57" text-anchor="middle">public API only</text>
<rect class="c-hl" x="215" y="104" width="210" height="76" rx="8"/><text class="t t-b" x="320" y="128" text-anchor="middle">BookingService</text><text class="t-s" x="320" y="148" text-anchor="middle">book · bookGroup · cancel</text><text class="t-s" x="320" y="166" text-anchor="middle">status · chart · waitlist</text>
<rect class="c-alt" x="440" y="14" width="190" height="56" rx="8"/><text class="t t-b" x="535" y="38" text-anchor="middle">bookings</text><text class="t-s" x="535" y="57" text-anchor="middle">List of Booking, PNR order</text>
<path class="ar" d="M 150 72 L 250 102"/><path class="ar" d="M 395 102 L 490 72"/>
${[["SeatMap", "one per class", "firstFree · reserve", "release · label"], ["Waitlist", "one per class", "add · remove", "inOrder"], ["FareCalculator", "paise", "fare(class, km,", "age)"], ["Train", "stops in order", "indexOf", "distanceKm"]].map(([t, s, a, b], i) => `<rect class="c-box" x="${10 + i * 158}" y="226" width="148" height="86" rx="8"/><text class="t t-b" x="${84 + i * 158}" y="250" text-anchor="middle">${t}</text><text class="t-s" x="${84 + i * 158}" y="268" text-anchor="middle">${s}</text><text class="t-s" x="${84 + i * 158}" y="286" text-anchor="middle">${a}</text><text class="t-s" x="${84 + i * 158}" y="302" text-anchor="middle">${b}</text><path class="ar" d="M ${320 + (i - 1.5) * 50} 182 L ${84 + i * 158} 224"/>`).join("")}
</svg>`
    }
  ],

  example: {
    title: "Finding the first wrong state with the documented invariant",
    tabs: [
      { label: "FirstWrongState.java", file: "practice/examples/m28-l2/FirstWrongState.java",
        output: "1  book   A1  confirmed         free 2  confirmed [A1]                waiting []       ok\n2  book   B2  confirmed         free 1  confirmed [A1, B2]            waiting []       ok\n3  book   C3  confirmed         free 0  confirmed [A1, B2, C3]        waiting []       ok\n4  book   W1  waiting           free 0  confirmed [A1, B2, C3]        waiting [W1]     ok\n5  book   W2  waiting           free 0  confirmed [A1, B2, C3]        waiting [W1, W2] ok\n6  cancel W2  left the waitlist free 1  confirmed [A1, B2, C3]        waiting [W1]     BROKEN: free is 1 but 3 - 3 = 0\n7  cancel A1  seat freed        free 1  confirmed [B2, C3, W1]        waiting []       BROKEN: free is 1 but 3 - 3 = 0\n8  book   D4  confirmed         free 0  confirmed [B2, C3, W1, D4]    waiting []       BROKEN: free is 0 but 3 - 4 = -1\nsymptom: after step 8, 4 passengers are confirmed in 3 seats\nfirst wrong state: after step 6 (cancel W2), 2 steps earlier\nwith the fix: the invariant holds after all 8 steps, 3 confirmed in 3 seats\n" }
    ],
    note: `<p>Run it with <code>java --source 21 FirstWrongState.java</code>. It is a one-coach ledger, smaller than the booking module and with a different bug, so that the method stands out. The ledger keeps a counter of free seats next to the set of confirmed PNRs, and its documented rule is the invariant <code>free == capacity - confirmed.size()</code>.</p>
<ul>
<li>The <b>symptom</b> is a double booking: after step 8, four passengers hold three seats. Reading the code that ran at step 8 (<code>book</code>) finds nothing wrong, because <code>book</code> trusted the counter.</li>
<li>The invariant check points two steps earlier, at step 6: cancelling a <i>waiting</i> passenger added a free seat that does not exist. The line <code>free++</code> runs for every cancellation, before the code even knows whether the PNR held a seat.</li>
<li>Step 7 looks perfect on a chart (three passengers in three seats), which is why checking only the visible result misses the bug.</li>
<li>The fix moves <code>free++</code> into the branch where a confirmed booking was really removed, and the same replay then keeps the invariant after all eight steps.</li>
</ul>
<p>In the booking module the README gives you the rules to turn into checks, for example that a seat is sold on a segment exactly when one confirmed booking's journey covers that segment. Replaying a failing test's scenario with such a check after every step is the fastest honest way to the first wrong state.</p>`
  },

  tryIt: [
    { type: "order",
      q: `<p>You open an unfamiliar project in a code-comprehension round. Put your first ten minutes in order.</p>`,
      items: [
        "Read the README and write down each rule it states",
        "Skim the package list and find the entry point",
        "Read the data types: their fields, units and which ones never change",
        "Compile and run the tests to get a baseline",
        "Say a five-line map aloud before changing anything"
      ],
      explain: `<p>The README gives you the rules, the packages and the entry point tell you where to look, the data types tell you what the code manipulates, and the baseline run tells you which failures were already there. The map is the proof that you are ready to change something; saying it aloud lets the interviewer correct you early.</p>` },
    { type: "predict",
      q: `<p>Three JDK calls that take a range. <code>Ranges.java</code> prints <code>"VADODARA".substring(2, 5)</code>, then <code>List.of("AMD", "NAD", "VDR", "BRH", "SUR").subList(1, 3)</code>, then this array:</p>
<pre><code>int[] berths = new int[6];
Arrays.fill(berths, 1, 4, 9);
System.out.println(Arrays.toString(berths));</code></pre>
<p>What is the third line of output?</p>`,
      answer: "[0, 9, 9, 9, 0, 0]", accept: ["[0, 9, 9, 9, 0, 0]", "0, 9, 9, 9, 0, 0", "[0,9,9,9,0,0]", "0 9 9 9 0 0"],
      explain: `<p><code>Arrays.fill(a, from, to, v)</code> fills indices 1, 2 and 3: the start is included and the end is not. The first two lines follow the same rule: <code>DOD</code> (characters 2, 3 and 4) and <code>[NAD, VDR]</code> (elements 1 and 2). When you read unfamiliar code, check every range call against this convention; a <code>+ 1</code> or <code>- 1</code> next to one is either deliberate or a bug, and the comment above it will not always tell you which.</p>` },
    { type: "write",
      q: `<p>Open the <a href="#/codebase">codebase round</a>, or unzip the project, and spend ten minutes on the map routine. Then write the Rail Saathi module's five-line map: the entry point, where the state lives, the rule that decides seats, what a cancellation changes, and the test baseline.</p>`,
      answer: `<ol>
<li><b>Entry point:</b> <code>BookingService</code>: book, bookGroup, cancel, status, chart and waitlist. The tests use only the public API.</li>
<li><b>State:</b> <code>bookings</code>, a list of every booking in PNR order that never shrinks; one <code>SeatMap</code> and one <code>Waitlist</code> for each class of each train.</li>
<li><b>Seats:</b> a journey from stop <code>from</code> to stop <code>to</code> uses segments <code>from</code> to <code>to - 1</code>; it gets the lowest seat free on all of them, otherwise the end of the waitlist.</li>
<li><b>Cancellation:</b> frees the seat's segments, then confirms, in waitlist order, every waiting passenger whose journey now fits in that seat. Bookings are records, so every change of status replaces a record in the list.</li>
<li><b>Baseline:</b> 23 of 30 tests pass. One booking test fails (a seat ends up with two passengers after a cancellation), and the six <code>GroupBooking</code> acceptance tests fail because <code>bookGroup</code> is not written yet.</li>
</ol>`,
      explain: `<p>Check your map against the model: each line should be something you could point to in the code or the README. If your baseline differs, you probably compiled an older copy or ran the tests from another folder. The map deliberately says nothing about where the bug is; that is the next task.</p>` }
  ],

  mistakes: [
    { mistake: `<p>Reading every file from top to bottom before running anything, and running out of time before the first change.</p>`,
      fix: `<p>Build the map in ten minutes: README, packages and entry point, data types, the baseline test run. Then read along the one call path your task needs.</p>` },
    { mistake: `<p>Changing code before running the tests, then not knowing which failures you caused.</p>`,
      fix: `<p>Always take a baseline run first and write down what fails. Compare every later run with it.</p>` },
    { mistake: `<p>Fixing the symptom: changing the expected value in the test, special-casing the scenario, or removing the behaviour the failing test protects.</p>`,
      fix: `<p>Find the first wrong state and fix the cause. A fix is only done when the target test passes, every other test still passes, and the code follows the rule the README states.</p>` },
    { mistake: `<p>Refactoring half the project while adding a feature, because the existing code "could be cleaner".</p>`,
      fix: `<p>Make the smallest change that follows the existing conventions, and mention the refactor you would do with more time. Large changes in a timed round create new bugs and are hard for the interviewer to follow.</p>` },
    { mistake: `<p>Optimising what looks slow (a loop that seems heavy) without measuring, while the real cost is elsewhere.</p>`,
      fix: `<p>Measure first, at two sizes. Then find the call that costs O(n) and runs n times on the slow path, change that, and keep the checksum the same.</p>` }
  ],

  production: `<p>This is most of a working week. You join a team and inherit a service; you are on call and the alert is in code you have never read; you review a colleague's pull request. Michael Feathers' <i>Working Effectively with Legacy Code</i> (2004) gave the industry the term "characterisation test": a test that pins down what the code does now, before you change it, which is the role of the timing harness's checksum here. <code>git bisect</code> finds the commit that introduced a regression by binary search over the history, the same halving idea as M8 applied to versions. For performance, teams rely on profilers rather than intuition: the JDK ships JDK Flight Recorder, which samples a running program cheaply enough to use in production, and the <code>jfr</code> tool summarises the recording. Searching for every write to a piece of state, as in this lesson, is what "find usages" in IntelliJ IDEA or VS Code does for you.</p>`,

  deeper: `<p><b>Profiling instead of reading.</b> For the third task, a sampling profiler answers "where does the time go?" in seconds. With JDK 21, run the harness under JDK Flight Recorder and ask for the hottest methods:</p>
<pre><code class="language-bash">java -XX:StartFlightRecording=filename=rec.jfr -cp out railsaathi.Timing
jfr view hot-methods rec.jfr</code></pre>
<p>Try it on the starter after you have found the slow path by reading: it is a good check of your reasoning. In a round, say which tool you would use even when you cannot run it.</p>
<p><b>Reading tests as specifications.</b> A good test name states a rule ("a rejected request uses no PNR"), and its assertions give exact values. When the README and a test disagree, the test is usually the more recent truth, but say the disagreement aloud and ask which one the interviewer wants you to follow.</p>
<p><b>Mirror operations.</b> Many bugs in unfamiliar code are asymmetries between an operation and its inverse: <code>add</code> and <code>remove</code>, <code>open</code> and <code>close</code>, <code>lock</code> and <code>unlock</code>, <code>push</code> and <code>pop</code>. Put the two side by side and compare them line by line; they should touch exactly the same state with opposite effects. A test that does an operation, undoes it, and checks that <i>everything</i> is back as it was is a cheap separating test for this whole class of bug.</p>
<p><b>Feature flags and small commits.</b> In real projects, a feature like group booking would be built behind a flag and committed in small steps, each with its tests. In a round, the equivalent is to get one acceptance test passing at a time and rerun the whole suite after each.</p>`,

  interview: {
    answer: `<p>"Before I change anything I'll build a quick map: the README for the rules, the packages and the entry point, the data types, and a baseline run of the tests, so I know what was failing before me. For the bug I'll start from the failing test, restate its scenario, and check the documented rule after each step to find the first wrong state, then fix the cause and rerun everything. For the feature I'll copy the shape of the closest existing method and check everything before changing state. For speed I'll measure first."</p>`,
    followups: [
      { q: "The README and the code disagree. Which do you trust?", a: "Neither blindly. I check the tests, which are executable examples, say the disagreement aloud, and ask which behaviour is intended. If I must choose alone, I keep the behaviour the tests encode and note the README fix." },
      { q: "Your fix makes the failing test pass. Are you done?", a: "Not yet. I run the whole suite, check that the change follows the documented rule rather than the test's one scenario, and add or point to the test that would have caught the bug earlier, usually one that checks what must not change." }
    ]
  },

  recall: {
    line: "Map first (README, entry point, data types, baseline run); debug from the failing test to the first wrong state; extend by checking everything before changing state; measure before and after, keeping the checksum.",
    cards: [
      { front: "Your first ten minutes in an unfamiliar project?", back: "README (write down the rules), packages and the entry point, the data types and their units, a baseline test run, then a five-line map said aloud." },
      { front: "How do you get from a failing test to the cause in code you did not write?", back: "Run the test alone and read the message, restate the scenario, check the documented rule after each step to find the first wrong state, compare the code with its mirror operation, fix the cause, run the whole suite." },
      { front: "What order of work keeps a new feature from breaking invariants?", back: "Check everything that can fail first (input, journey, fares, availability), then change state; reuse the existing checks; keep other methods' behaviour unchanged; finish with the acceptance tests and the whole suite." },
      { front: "How do you make code faster without breaking it?", back: "Measure at two sizes, find the O(n) call that runs n times, replace it with a structure that answers directly, keep a checksum or characterisation test identical, measure again and report the factor." }
    ]
  },

  references: [
    { title: "Java SE 21: the javac command (compiling many source files together)", url: "https://docs.oracle.com/en/java/javase/21/docs/specs/man/javac.html" },
    { title: "Java SE 21: the jfr command (JDK Flight Recorder recordings and views)", url: "https://docs.oracle.com/en/java/javase/21/docs/specs/man/jfr.html" },
    { title: "Business Insider (7 May 2026): Google plans to let software engineers use AI assistants in job interviews", url: "https://www.businessinsider.com/google-job-interview-software-engineers-ai-assistant-coding-2026-5" }
  ],

  quick: [
    { type: "single", q: "A test fails in a project you have never seen. What do you do first?",
      options: [
        { t: "Run that test on its own and read its message: what was expected and what came instead", ok: true, why: "It reproduces the failure quickly and tells you what to look for; then you restate the scenario and hunt for the first wrong state." },
        { t: "Read every class in the project from top to bottom", ok: false, why: "Too slow for a timed round, and reading without a question rarely finds a bug." },
        { t: "Change the expected value in the test to what the code returns", ok: false, why: "That deletes the evidence instead of fixing the cause." }
      ] },
    { type: "short", q: "What is the name for the first step after which a program's state differs from what the rules say it should be? (Three words.)",
      answers: ["first wrong state", "the first wrong state"],
      why: "The first wrong state is where the bug acts; the symptom (a crash or a wrong output) often appears several steps later, in other code." },
    { type: "multi", q: "Which of these show that a bug fix is complete?",
      options: [
        { t: "The failing test now passes", ok: true, why: "Necessary, but not enough on its own." },
        { t: "Every test that passed before still passes", ok: true, why: "A fix that breaks another behaviour has moved the bug, not removed it." },
        { t: "The changed code follows the rule the README states", ok: true, why: "Otherwise the fix may only suit the test's one scenario." },
        { t: "The change is as large as possible, so that nearby code is cleaned up too", ok: false, why: "Large changes add risk and hide the fix; make the smallest change that follows the rules." }
      ] }
  ],

  extraFiles: [
    { file: "practice/examples/m28-l2/Ranges.java", run: true, output: "DOD\n[NAD, VDR]\n[0, 9, 9, 9, 0, 0]\n" }
  ]
};
