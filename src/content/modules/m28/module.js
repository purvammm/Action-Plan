// Module 28 · Interview mode: module-level content. The lessons live in m28-l1.js … m28-l3.js next
// to this file; the final OA simulation (m28-oa) and the final mock interview with the readiness
// review (m28-cp) are defined in the outline and run by the OA, Mock and Session screens. The lab is
// the codebase round on the learner's machine: the project is labs/m28/rail-saathi (also offered as
// rail-saathi.zip on #/codebase, from COURSE.codebase), and its outputs below were recorded with
// Java 21.0.13 by practice/banks/codebase/verify.mjs and the commands in the steps. The project's
// Java files are not listed in lab.files, because the example runner compiles lab files one at a
// time and a multi-package project only compiles as a whole (verify.mjs compiles and runs it).
// Nothing on this page names the techniques of the final OA's problems.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STARTER_RUN = `$ javac -d out $(find src test -name '*.java')
$ java -cp out railsaathi.TestRunner
PASS  SeatMap: labels count coaches and berths from 1
PASS  SeatMap: a journey leaves its seat free from the stop where it ends
PASS  SeatMap: firstFree gives the lowest seat free for the whole journey
PASS  SeatMap: a seat cannot be sold twice on one segment
PASS  SeatMap: release frees the journey's segments
PASS  SeatMap: a journey must go forward and stay on the route
PASS  Fare: distance times the rate, plus the reservation fee
PASS  Fare: short journeys are charged as 50 km
PASS  Fare: concessions apply to the distance part only
PASS  Fare: a concession is rounded down to a whole paisa
PASS  Fare: children under 5 cannot be booked on their own
PASS  Booking: the first booking gets S1-01, the first PNR and its fare
PASS  Booking: a seat is reused by a journey that starts where another ends
PASS  Booking: a full class puts the passenger on the waitlist
PASS  Booking: a cancelled seat can be booked again
FAIL  Booking: cancelling a booking keeps the next passenger's seat
      Chitra's seat (Bilal holds S1-01 from VDR): expected S1-02 but was S1-01
PASS  Booking: cancelling promotes the first waiting passenger who fits
PASS  Booking: one freed seat can confirm several shorter journeys
PASS  Booking: a waiting passenger who cancels leaves the waitlist
PASS  Booking: status shows a cancellation
PASS  Booking: a booking can be cancelled only once
PASS  Booking: unknown PNRs, trains and stations are refused
PASS  Booking: a rejected request uses no PNR
PASS  Booking: the chart lists confirmed passengers by seat, then by boarding stop
FAIL  GroupBooking: a group gets the lowest free seats, in order, with consecutive PNRs
      UnsupportedOperationException: group booking is not built yet (at BookingService.java:92)
FAIL  GroupBooking: a group that cannot be seated together books nobody
      UnsupportedOperationException: group booking is not built yet (at BookingService.java:92)
FAIL  GroupBooking: a seat sold later in the journey is not free for the group
      UnsupportedOperationException: group booking is not built yet (at BookingService.java:92)
FAIL  GroupBooking: a group has 1 to 6 passengers
      an empty group: expected IllegalArgumentException but got UnsupportedOperationException: group booking is not built yet
FAIL  GroupBooking: a member the fare rules refuse means nobody is booked
      a group with a 4-year-old: expected IllegalArgumentException but got UnsupportedOperationException: group booking is not built yet
FAIL  GroupBooking: each member pays the fare for their own age
      UnsupportedOperationException: group booking is not built yet (at BookingService.java:92)

23 of 30 tests passed, 7 failed`;
const FILTER_RUN = `$ java -cp out railsaathi.TestRunner "keeps the next"
FAIL  Booking: cancelling a booking keeps the next passenger's seat
      Chitra's seat (Bilal holds S1-01 from VDR): expected S1-02 but was S1-01

0 of 1 tests passed, 1 failed`;
const AFTER_BUG = `$ java -cp out railsaathi.TestRunner
...
PASS  Booking: cancelling a booking keeps the next passenger's seat
...
24 of 30 tests passed, 6 failed`;
const GROUP_RUN = `$ java -cp out railsaathi.TestRunner GroupBooking
PASS  GroupBooking: a group gets the lowest free seats, in order, with consecutive PNRs
PASS  GroupBooking: a group that cannot be seated together books nobody
PASS  GroupBooking: a seat sold later in the journey is not free for the group
PASS  GroupBooking: a group has 1 to 6 passengers
PASS  GroupBooking: a member the fare rules refuse means nobody is booked
PASS  GroupBooking: each member pays the fare for their own age

6 of 6 tests passed`;
const TIMING_RUN = `$ java -cp out railsaathi.Timing          (after tasks 1 and 2, before task 3)
Rail Saathi busy day: 20000 bookings on 13 trains, 20000 status lookups, 978 cancellations
book          90 ms
status      2026 ms
cancel      2220 ms
total       4337 ms
checksum  295733e0360ede0a (a speed-up must not change this)
$ java -cp out railsaathi.Timing          (after task 3)
Rail Saathi busy day: 20000 bookings on 13 trains, 20000 status lookups, 978 cancellations
book         100 ms
status         6 ms
cancel         4 ms
total        112 ms
checksum  295733e0360ede0a (a speed-up must not change this)`;

export default {
  id: "m28",

  intro: `<p>This module turns skill into performance on the day. The earlier modules taught the patterns one at a time; here you practise what interviews actually test on top of them: choosing a technique under a clock when nothing names it, working inside code you did not write, and using an AI assistant well where it is allowed and not at all where it is not. Lesson 28.1 is about speed and selection: two-minute triage from the constraints and the cue words, the order of tasks in an online assessment, when to abandon an approach, correct code the first time from your templates, the last ten minutes, and revision mode in the final week. Lesson 28.2 is about reading, debugging and extending unfamiliar Java, practised on the Rail Saathi booking module, a small multi-file project with a test suite, as in the code-comprehension rounds that some companies introduced in 2025 and 2026. Lesson 28.3 adds a scripted, offline AI assistant to the same project: you plan first, prompt second, check every reply and log what it got wrong, and you learn the integrity rules for rounds where AI is not allowed.</p>
<p>The module, and the course's module sessions, end with two assessments. The <b>final OA simulation</b> (<a href="#/oa/m28-oa">m28-oa</a>) runs for 90 minutes in the HackerRank style: three unseen judge-style problems, one easier and two hard, reading standard input, with hidden edge-case and performance tests, partial credit for every test passed, and plain mode, so no autocomplete and no pasting. You tick the honour checklist (no other tabs, no AI) before the clock starts, and the clock cannot be paused. The problems were held back for this session, and like real ones they do not say which technique they need, so use the triage of lesson 28.1 on each. In this course a pass is full marks on at least one problem and at least 60% of all the tests.</p>
<p>The <b>final checkpoint</b> (<a href="#/mock/m28-cp">m28-cp</a>) is a full mock interview in the format you choose, scored on the rubric's five dimensions with the time to a working solution, followed by a 20-minute <b>readiness review</b> on the session page. Read three pieces of evidence rather than your feelings: the <a href="#/atlas">pattern mastery map</a>, and the retention rates and time-to-solve trend on <a href="#/progress">Progress</a>. Then write down the three skills you will keep practising in maintenance mode, each with the evidence that chose it, for example "intervals: two failed code retries at +30 days". The mock passes with a working solution inside 45 minutes and at least 3 of 4 on every rubric dimension. After this session the app switches to maintenance mode, which keeps your retries, cards and a weekly mixed set or mock going while you work on other courses.</p>`,

  objectives: [
    "Turn a statement's constraints and cue words into a target complexity and two or three candidate techniques within two minutes, and write a one-line plan with its invariant.",
    "Plan the time of a 70-minute or 90-minute online assessment with partial credit, and use a brute force to bank credit and to check faster code.",
    "Name the four signals for abandoning an approach and switch without patching, saying the counterexample aloud.",
    "Find your way around an unfamiliar multi-file Java project in ten minutes and fix a bug by finding the first wrong state from a failing test.",
    "Add a feature to unfamiliar code without breaking its invariants, and make a slow operation faster by measuring before and after with an unchanged checksum.",
    "Plan, prompt and verify in an AI-enabled round, log the assistant's mistakes by category, and state the integrity rules for rounds where AI is not allowed."
  ],

  quiz: [
    { type: "single", q: "An online assessment gives four tasks in 70 minutes, with partial credit for every hidden test passed. How do you spend the first three minutes?",
      options: [
        { t: "Read all four tasks and mark each one sure, likely or hard", ok: true, why: "The order of work is worth points: the sure tasks first, then brute forces that bank partial credit on the rest." },
        { t: "Start the first task at once, since the tasks are usually in order of difficulty", ok: false, why: "Difficulty varies, and starting blind risks spending half the time on a task you would have left for later." },
        { t: "Read the hardest task carefully and start with it, because it is worth the most", ok: false, why: "With partial credit, finishing the sure tasks first banks the most points per minute; the hard task gets a brute force first." }
      ] },
    { type: "short", q: "A constraint line says n ≤ 500. Which complexity class is the largest that fits in about 10⁸ steps? (Write it as O(…).)",
      answers: ["O(n^3)", "O(n³)", "n^3", "n³", "O(n*n*n)", "cubic"],
      why: "500³ = 1.25·10⁸, at the edge of the budget, so three nested loops (for example interval DP or all-pairs shortest paths) are the intended ceiling; 500⁴ would be far over it." },
    { type: "match", q: "Match each moment of a timed round with the right move.",
      pairs: [
        ["A random check finds an input where your greedy fails", "Drop the greedy and switch to the next candidate"],
        ["You are about to add a third special case", "Stop patching: the idea does not fit"],
        ["Minute 62 of 70 and the fast version still fails a sample", "Submit the brute force you kept"],
        ["You cannot state the invariant at the one-third checkpoint", "Fall back to the brute force or the next candidate"]
      ],
      why: "A counterexample, the special-case spiral, a cost that does not fit and a missing invariant are the four signals to abandon an approach; in the last ten minutes, a working slow version beats an unfinished fast one." },
    { type: "order", q: "Put the last ten minutes of an online assessment in order.",
      items: [
        "Stop starting new tasks or rewrites",
        "Compile every task and run its samples",
        "Put the brute force back wherever the fast version still fails a sample",
        "Check the output format: spelling, spaces and line breaks",
        "Submit before the clock does it for you"
      ],
      why: "Nothing new, then make what you have count: the sample runs show which tasks are safe, the brute force replaces any fast version that fails, the format is what the checker compares, and a submission in time is worth more than a perfect one too late." },
    { type: "single", q: "Your interview is in six days. Which plan fits the final week?",
      options: [
        { t: "Revision mode, no new topics: due cards, idea retries for weak patterns, one template and one timed problem a day, mocks early in the week, sleep", ok: true, why: "Retrieval and spacing strengthen what you know; a new topic this late adds confusion without time to consolidate it." },
        { t: "Three new advanced topics, so that nothing in the interview is unfamiliar", ok: false, why: "Six days is too little to make a new topic reliable, and it takes time from retrieval of the patterns that come up most." },
        { t: "As many new problems as possible, with a mock the night before", ok: false, why: "Volume without retrieval builds familiarity, and a late mock costs the sleep you need on the day." }
      ] },
    { type: "order", q: "Put the route from a failing test to a fix in unfamiliar code in order.",
      items: [
        "Run the failing test on its own and read its message",
        "Restate the scenario in your own words",
        "Check the documented rule after each step to find the first wrong state",
        "Read the code that step runs and compare it with its mirror operation",
        "Fix the cause with the smallest change that follows the rules",
        "Run the whole test suite"
      ],
      why: "The message and the scenario say what to look for, the first wrong state says where, the mirror operation often shows how, and the whole suite proves the fix did not move the bug elsewhere." },
    { type: "single", q: "The Rail Saathi timing harness takes about 0.8 s for 10 000 bookings and about 4.4 s for 20 000. What does that tell you?",
      options: [
        { t: "The cost grows faster than the input, so some operation repeats O(n) work for each of about n requests", ok: true, why: "Twice the work costing nearly six times the time means a superlinear cost; look for a scan inside the hot path." },
        { t: "It is JIT warm-up, which a second run would remove", ok: false, why: "Warm-up is a small, roughly fixed cost, and every java command starts a fresh JVM; it cannot explain a cost that grows with n." },
        { t: "The machine is slow; on a faster laptop both runs would be fine", ok: false, why: "A faster machine divides both times by the same factor; the ratio between them, which shows the growth, stays." }
      ] },
    { type: "multi", q: "You add group booking to the Rail Saathi module. Which of these are good practice?",
      options: [
        { t: "Copy the shape of the closest existing method: its validation, its exceptions, how it issues PNRs", ok: true, why: "Following the code's conventions keeps the new feature consistent and reviewable." },
        { t: "Check everything that can fail before changing any state", ok: true, why: "That is what makes \"all or nothing\" true: no seat, waitlist place or PNR is used by a refused request." },
        { t: "Reuse the existing checks through a small private helper", ok: true, why: "One copy of the checks means one place to fix, and both methods refuse the same bad input." },
        { t: "Change book() so that it matches the new method more closely, even if its tests then change", ok: false, why: "Other public methods must keep their behaviour; changing them to suit the feature breaks callers and tests you were not asked to touch." }
      ] },
    { type: "single", q: "Bookings in the Rail Saathi module are records, and a change of status replaces a record in the bookings list. Which index makes status lookups fast and stays correct?",
      options: [
        { t: "A HashMap from PNR to the booking's position in the list, filled where bookings are appended", ok: true, why: "Bookings are never removed and replacements keep their position, so the stored index never goes stale; each lookup is O(1) expected." },
        { t: "A HashMap from PNR to the Booking record, filled when a booking is made", ok: false, why: "Cancellations and promotions put new records into the list, and the map keeps returning the old ones." },
        { t: "Changing the list to a LinkedList", ok: false, why: "get(i) on a linked list walks node by node, so a scan that calls it becomes far slower, not faster." }
      ] },
    { type: "match", q: "Match each kind of flawed assistant reply with the check that catches it.",
      pairs: [
        ["An off-by-one at a boundary", "Test both sides of the boundary"],
        ["A false claim about the JDK", "The Javadoc, or a three-line experiment"],
        ["It passes the visible test and breaks another", "Run the whole test suite"],
        ["An unmeasured claim about speed", "Measure, at two sizes"]
      ],
      why: "Each flaw has a mechanical check. Using the checks every time, not only when a reply looks odd, is what protects you from confident wrong answers." },
    { type: "single", q: "What did Prather and colleagues (2024) observe when novice programmers used generative AI tools?",
      options: [
        { t: "Students who did well used the tools to write code they already intended to write; students who struggled had their difficulties compounded, and some finished with an illusion of competence", ok: true, why: "The difference was having a plan to judge the tool's output by, which is why AI-enabled rounds reward planning first." },
        { t: "Every student finished faster and understood more", ok: false, why: "The study found a widening gap between students who accelerated and students who struggled." },
        { t: "The tools made no difference to anyone's process", ok: false, why: "The tools changed how students worked, helping some and harming others." }
      ] },
    { type: "multi", q: "An online assessment says that AI tools are not allowed. Which of these break that rule?",
      options: [
        { t: "An IDE plugin that completes code with a language model", ok: true, why: "It is an AI assistant, whether you call it autocomplete or not. Switch it off or use the plain editor." },
        { t: "Asking a chatbot on your phone for the syntax of a method", ok: true, why: "A second device is still outside help, and \"just syntax\" is still AI help." },
        { t: "A browser extension that suggests code in the editor", ok: true, why: "Any tool that generates code for you counts." },
        { t: "Tracing your own code by hand on paper", ok: false, why: "Your own reasoning is exactly what the assessment wants to see." }
      ] },
    { type: "single", q: "In an AI-enabled round, a reply turns out to be correct after you check it. What is the best response?",
      options: [
        { t: "Use it, say that you checked it with the tests and the docs, and move on", ok: true, why: "The aim is calibrated trust: check once, then use a correct reply without losing time." },
        { t: "Rewrite it yourself anyway, since assistant code cannot be trusted", ok: false, why: "That throws away time; doubting a correct reply is also a judgement error the log should show." },
        { t: "Paste the next reply without checking, since this one was right", ok: false, why: "One correct reply says nothing about the next; every reply gets the same checks." }
      ] },
    { type: "multi", q: "Which pieces of evidence does the readiness review after the final mock use?",
      options: [
        { t: "The pattern mastery map", ok: true, why: "It shows which patterns are mastered and which are only learned or practised." },
        { t: "The retention rates of idea and code retries", ok: true, why: "Delayed retention is the course's main measure of learning, not performance during practice." },
        { t: "The time-to-solve trend for mediums", ok: true, why: "It shows whether familiar-pattern mediums are getting into the 25 to 30 minute range." },
        { t: "The number of problems solved this week", ok: false, why: "That measures activity, not readiness; the review chooses the three skills to keep practising from the evidence above." }
      ] }
  ],

  lab: {
    title: "The codebase round on your machine",
    goal: `<p>Do the whole <a href="#/codebase">codebase round</a> on your laptop, as you would in a 60-minute code-comprehension round: read the Rail Saathi booking module, fix its bug, add group booking, and make status and cancellation fast, proving each step with the project's own tests and timing harness. Then judge the scripted assistant's replies on the codebase page and download your log. Suggested times: 10 minutes reading, 15 for the bug, 20 for the feature, 15 for the speed-up.</p>`,
    setup: `<p>You need JDK 21 or newer (check with <code>java -version</code>; the M1 lab covers the install). Download <b>rail-saathi.zip</b> with the button on the <a href="#/codebase">codebase round</a> page, or copy the folder <code>labs/m28/rail-saathi/</code> from the repository, and unzip it into a working folder. Open the folder in your editor, but switch off any AI completion plugin first: this lab, like the round, is done without an assistant until step 7. Work in WSL (or Linux or macOS) so that the commands below run as shown.</p>`,
    steps: [
      `<p>Read <code>README.md</code> and write down every rule it states. Then compile everything and take a baseline run from the <code>rail-saathi</code> folder:</p><pre><code class="language-bash">javac -d out $(find src test -name '*.java')
java -cp out railsaathi.TestRunner</code></pre><p>Write your five-line map (lesson 28.2) before you change anything.</p>`,
      `<p>Task 1, the bug. Run the failing booking test on its own, restate its scenario, and find the first wrong state:</p><pre><code class="language-bash">java -cp out railsaathi.TestRunner "keeps the next"</code></pre><p>Fix the cause, recompile with the <code>javac</code> command from step 1, and run all the tests again. Then write one sentence: which segment the old code freed, and whose it was.</p>`,
      `<p>Task 2, the feature. Implement <code>BookingService.bookGroup</code> from its Javadoc, then run the acceptance tests and the whole suite:</p><pre><code class="language-bash">javac -d out $(find src test -name '*.java')
java -cp out railsaathi.TestRunner GroupBooking
java -cp out railsaathi.TestRunner</code></pre>`,
      `<p>Task 3, measure first. Before you change anything for this task, time a busy day at two sizes, and write down the times and the checksum of the full-size run:</p><pre><code class="language-bash">java -cp out railsaathi.Timing 10000
java -cp out railsaathi.Timing</code></pre><p>Read the slow phases' call paths and decide what is repeated, and why it costs what it costs, before you edit.</p>`,
      `<p>Make the slow operations fast without changing behaviour, recompile, and check all three conditions: every test passes, the checksum is unchanged, and the total time has fallen at least tenfold.</p><pre><code class="language-bash">javac -d out $(find src test -name '*.java')
java -cp out railsaathi.TestRunner
java -cp out railsaathi.Timing</code></pre>`,
      `<p>Run the doubling experiment again on your faster version (<code>Timing 10000</code>, then <code>Timing</code>) and compare the growth with step 4. Write the old and new complexity of a status lookup in one line.</p>`,
      `<p>On the <a href="#/codebase">codebase round</a> page, write a plan for each task, then ask the scripted assistant its questions and judge each reply as correct, subtly wrong or unsure, with your reason, before you see the verdict. Where a reply proposes a change, you can apply it to a copy of your project and run the tests to check your verdict. Download the log of what the assistant got wrong.</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 on the machine that built the course. Your times will differ; the test lines and the checksums must not. Step 1, the starter: 23 of 30 tests pass, and the failures are the bug's test and the six acceptance tests of task 2.</p>
${term(STARTER_RUN)}
<p>Step 2, the failing test on its own before the fix, then the end of the full run after it:</p>
${term(FILTER_RUN)}
${term(AFTER_BUG)}
<p>Step 3, the acceptance tests once <code>bookGroup</code> is written (the full run then ends with <code>30 of 30 tests passed</code>):</p>
${term(GROUP_RUN)}
<p>Steps 4 and 5, the busy day before and after the speed-up. In this run the total fell from 4 337 ms to 112 ms, about 39 times faster. In the same series of runs the 10 000-booking day took 765 ms on the starter and 83 ms on the finished version, so doubling the day multiplied the old time by more than five and the new one by less than two.</p>
${term(TIMING_RUN)}`,
    verify: `<p>You are done when the full run prints <code>30 of 30 tests passed</code> and <code>Timing</code> prints <code>checksum  295733e0360ede0a</code> both before and after your speed-up. That checksum belongs to the code with the bug fixed; the starter, with the bug still in it, prints <code>9ea5d81855d14a14</code>, because the bug changes which seats cancellations free. If the bug is fixed and your checksum differs, your speed-up changed behaviour. The total time should fall at least tenfold, and doubling the size should now roughly double the time, not multiply it by five or six.</p>`,
    fixes: [
      { problem: "Error: Could not find or load main class railsaathi.TestRunner, caused by java.lang.ClassNotFoundException: railsaathi.TestRunner", fix: "The classes are not where -cp points. Run the commands from the rail-saathi folder (the one with README.md, src and test), compile first, and keep -cp out exactly as written." },
      { problem: "error: package railsaathi.fares does not exist (or many \"cannot find symbol\" errors) when you compile", fix: "You compiled one file on its own. Compile all the files together, as one group: javac -d out $(find src test -name '*.java'). The $(find …) part works in bash, so run it in WSL; in Windows PowerShell a version that lists the files is javac -d out (Get-ChildItem -Recurse -Filter *.java src, test).FullName (not run on the course machine)." },
      { problem: "error: cannot find symbol, symbol: method getFirst(), in Train.java and GroupBookingTest.java", fix: "Your JDK is older than 21: getFirst() on a List arrived with sequenced collections in Java 21 (JDK 17 prints exactly this). Install JDK 21 or newer, check java -version, and compile again." }
    ],
    cleanup: `<p>Delete the compiled classes with <code>rm -rf out</code> when you have finished; they are rebuilt by every compile. Keep your changed project if you want to compare it with the model answers on the codebase page later. Nothing runs in the cloud and nothing costs money.</p>`,
    reflection: "Which of the three tasks did the starter's tests guard least well, and what single test would you add so that the next person to make the same mistake sees it at once?"
  },

  summary: `<p><b>Speed and selection (28.1).</b> Triage in two minutes: the constraints set the target (n up to 20: 2ⁿ; 500: n³; 5 000: n²; 10⁵ to 10⁶: n log n or n), the output's shape and the cue words give two or three candidates, the anti-cues remove some, and a one-line plan names the technique, the invariant and the cost. In an OA, read every task first, do the sure ones in full, and write a brute force first on the rest: it banks partial credit, checks the fast version and is the fallback. Abandon an approach on a counterexample, a third special case, a cost that does not fit, or no invariant by a third of the time. Write timed code from templates with the five-point check (bounds, empty and one-element input, long, I/O, format). In the last ten minutes start nothing new. In the final week use revision mode and learn nothing new.</p>
<p><b>Unfamiliar code (28.2).</b> Map first: the README's rules, the packages and the entry point, the data types and units, a baseline test run, then a five-line map said aloud. Ask who owns and changes each piece of state, what the units are, which end of each range is exclusive, and what never changes. Debug from the failing test to the first wrong state by checking the documented rule after each step; compare the code with its mirror operation; fix the cause minimally; run the whole suite. Extend by copying the nearest feature's shape and checking everything before changing state. Speed up by measuring at two sizes, removing the O(n) call that runs n times, and keeping a checksum identical.</p>
<p><b>AI-enabled rounds (28.3).</b> Plan first, prompt second with the failing test, the method and the rule, verify every reply (read every line, the whole suite, the boundary case, the Javadoc or a short experiment, a measurement), and log what the assistant got wrong: off-by-ones, missed edge cases, changes that pass the visible test and break another, false claims about the JDK, stale state and unmeasured speed claims. Where AI is not allowed, no assistant in any form; ask the recruiter in writing if unsure.</p>
<p><b>The finish.</b> The final OA: 90 minutes, three unseen judge-style problems, partial credit, plain mode; a pass is one problem in full and 60% of all tests. The final mock is scored on the rubric (a working solution inside 45 minutes and at least 3 on every dimension), then the readiness review chooses, from the mastery map, the retention rates and the time-to-solve trend, the three skills you keep practising in maintenance mode.</p>`,

  cheatsheet: `<p><b>Two-minute triage</b></p>
<ol>
<li>Constraints → target: n ≤ 20 → 2ⁿ · 500 → n³ · 5 000 → n² · 10⁵–10⁶ → n log n or n · a value up to 10⁹ or 10¹⁸ → binary search on the answer or a formula.</li>
<li>Output: count, best value, yes or no, one witness, all solutions; "modulo 10⁹ + 7" → count, do not list.</li>
<li>Cues → two or three candidates (the table in lesson 28.1).</li>
<li>Anti-cues: negatives break windows; weights break BFS; try to break every greedy.</li>
<li>One line: technique · invariant · cost.</li>
</ol>
<table>
<thead><tr><th>Moment</th><th>Move</th></tr></thead>
<tbody>
<tr><td>OA, minute 0</td><td>Read every task; mark sure, likely, hard</td></tr>
<tr><td>A task you may not finish</td><td>Brute force first; keep it in the file</td></tr>
<tr><td>A third of the time gone</td><td>Can you say the plan and its invariant? If not, switch</td></tr>
<tr><td>A counterexample, or a third special case</td><td>Abandon the approach; say the failing input aloud</td></tr>
<tr><td>Last ten minutes</td><td>Nothing new; compile, samples, format, brute force where needed, submit</td></tr>
<tr><td>Final week</td><td>Revision mode; cards, idea retries, one template and one timed problem a day; mocks early; sleep</td></tr>
</tbody>
</table>
<p><b>Before you run timed code:</b> loop bounds (&lt; or &lt;=) · empty and one-element input · long for sums and products · BufferedReader and one StringBuilder · the exact output format · trace the sample by hand.</p>
<p><b>Unfamiliar code</b></p>
<table>
<thead><tr><th>Task</th><th>Routine</th></tr></thead>
<tbody>
<tr><td>First ten minutes</td><td>README rules → packages and entry point → data types and units → baseline test run → five-line map aloud</td></tr>
<tr><td>Fix a bug</td><td>Run the test alone → restate the scenario → check the rule after each step → first wrong state → compare with the mirror operation → smallest fix → whole suite</td></tr>
<tr><td>Add a feature</td><td>Copy the nearest feature's shape → list the rules to keep → check everything, then change state → acceptance tests → whole suite</td></tr>
<tr><td>Make it faster</td><td>Measure at n and 2n → find the O(n) call made n times → index or cache it safely → same checksum → measure again</td></tr>
</tbody>
</table>
<p><b>Reading questions:</b> who owns and changes this state? · which units? · which end of the range is exclusive? · what never changes, and who replaces it? · what does the test assert, exactly?</p>
<p><b>An AI-enabled round</b></p>
<table>
<thead><tr><th>Step</th><th>What you do</th></tr></thead>
<tbody>
<tr><td>Plan</td><td>The change, the rule it must follow, the test that proves it, written before any prompt</td></tr>
<tr><td>Prompt</td><td>The failing test and its message, the method, the rule; one question; ask for the reasoning</td></tr>
<tr><td>Verify</td><td>Every line read · whole suite · the boundary case · JDK claims in the Javadoc or a short experiment · speed claims measured</td></tr>
<tr><td>Decide and log</td><td>Use, fix or reject, said aloud; log the claim, the check and the result</td></tr>
</tbody>
</table>
<p><b>Flaws to expect:</b> an off-by-one at a boundary · a missed edge case · passes the visible test, breaks another · a false claim about the JDK · stale state · an unmeasured speed claim.</p>
<p><b>No AI allowed:</b> no chat, no IDE completion plugin, no extension, no second device, not even for syntax; tick the honour checklist honestly; ask the recruiter in writing if unsure.</p>
<p><b>Commands for the Rail Saathi module</b></p>
<pre><code class="language-bash">javac -d out $(find src test -name '*.java')      # compile everything, as one group
java -cp out railsaathi.TestRunner                # every test
java -cp out railsaathi.TestRunner GroupBooking   # only tests whose name contains GroupBooking
java -cp out railsaathi.Timing 10000              # a smaller busy day, for the doubling experiment
java -cp out railsaathi.Timing                    # the busy day: times and the checksum
java -XX:StartFlightRecording=filename=rec.jfr -cp out railsaathi.Timing
jfr view hot-methods rec.jfr                      # the methods with the most samples</code></pre>
<p><b>The finish:</b> final OA, 90 minutes, pass = one problem in full and 60% of all tests · final mock, pass = working inside 45 minutes and at least 3 on every rubric dimension · readiness review: mastery map, retention rates, time-to-solve trend → three skills for maintenance mode.</p>`,

  references: [
    { title: "CodeSignal: how the General Coding Assessment is structured", url: "https://support.codesignal.com/hc/en-us/articles/360040370853-What-should-I-expect-when-I-take-the-General-Coding-Assessment-GCA-and-how-is-it-structured" },
    { title: "Java SE 21: the javac command", url: "https://docs.oracle.com/en/java/javase/21/docs/specs/man/javac.html" },
    { title: "Prather et al. (2024): The Widening Gap: The Benefits and Harms of Generative AI for Novice Programmers", url: "https://doi.org/10.1145/3632620.3671116" },
    { title: "Business Insider (7 May 2026): Google plans to let software engineers use AI assistants in job interviews", url: "https://www.businessinsider.com/google-job-interview-software-engineers-ai-assistant-coding-2026-5" },
    { title: "Wired (July 2025): Meta Is Going to Let Job Candidates Use AI During Coding Tests", url: "https://www.wired.com/story/meta-ai-job-interview-coding/" }
  ]
};
