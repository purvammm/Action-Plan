// Module 21 · Greedy algorithms with proofs: module-level content. The lessons live in m21-l1.js …
// m21-l3.js next to this file. Lab outputs were recorded with Java 21.0.13 on the harness files the
// build writes to labs/m21/P0134/ (P0134.java and StressP0134.java) and on labs/m21/BreakGreedy.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P0134.java
DSA Mastery in Java · P0134 Gas Station · suite s0foptou
Java 21.0.13.1 · 18 tests

FAIL  #1   visible      1.7 ms  the biggest gain is not the start
      input:    gas = [4,0,3], cost = [1,5,1]
      expected: 2
      actual:   -1
PASS  #2   visible      0.1 ms  one unit of fuel short overall
...
FAIL  #16  perf         0.1 ms  n = 10^5 random stations, one valid start
FAIL  #17  perf         0.1 ms  n = 10^5 random stations, the valid start is the last one
PASS  #18  perf         0.1 ms  n = 10^5: every early start gets almost all the way round (answer -1)

13 of 18 tests did not pass.
Paste this line into the course page:
RESULT P0134 s0foptou 5/18 010001000001001001 1da51uu`;
const GOOD_RUN = `$ java --source 21 P0134.java
DSA Mastery in Java · P0134 Gas Station · suite s0foptou
Java 21.0.13.1 · 18 tests

PASS  #1   visible      1.5 ms  the biggest gain is not the start
PASS  #2   visible      0.1 ms  one unit of fuel short overall
PASS  #3   visible      0.1 ms  one station, enough fuel
PASS  #4   visible      0.0 ms  the deficit of station 0 must not follow the new start
PASS  #5   visible      0.0 ms  three failed starts, then a full lap
PASS  #6   hidden       0.0 ms  one station, not enough fuel
PASS  #7   hidden       0.0 ms  one station, nothing needed
PASS  #8   hidden       0.0 ms  the answer is station 0
PASS  #9   hidden       0.1 ms  the answer is the last station
PASS  #10  hidden       0.1 ms  the largest values
PASS  #11  hidden       0.0 ms  two resets, total exactly 0
PASS  #12  hidden       0.0 ms  a start survives to the end, but the total is negative
PASS  #13  hidden       0.1 ms  twelve stations
PASS  #14  hidden       0.1 ms  fifteen stations
PASS  #15  hidden       0.1 ms  twelve stations, total one short
PASS  #16  perf         1.8 ms  n = 10^5 random stations, one valid start
PASS  #17  perf         0.6 ms  n = 10^5 random stations, the valid start is the last one
PASS  #18  perf         0.3 ms  n = 10^5: every early start gets almost all the way round (answer -1)

All tests passed.
Paste this line into the course page:
RESULT P0134 s0foptou 18/18 111111111111111111 125srwt

$ java --source 21 StressP0134.java 134 500
Stress test P0134 · seed 134 · 500 random inputs
No difference found in 500 random inputs.
STRESS PASS P0134 500 seed 134`;
const BUG_RUN = `$ java --source 21 P0134.java
DSA Mastery in Java · P0134 Gas Station · suite s0foptou
Java 21.0.13.1 · 18 tests

PASS  #1   visible      1.7 ms  the biggest gain is not the start
PASS  #2   visible      0.1 ms  one unit of fuel short overall
PASS  #3   visible      0.0 ms  one station, enough fuel
FAIL  #4   visible      0.0 ms  the deficit of station 0 must not follow the new start
      input:    gas = [0,1,1], cost = [2,0,0]
      expected: 1
      actual:   2
FAIL  #5   visible      0.0 ms  three failed starts, then a full lap
      input:    gas = [1,2,3,4,5], cost = [3,4,5,1,2]
      expected: 3
      actual:   4
PASS  #6   hidden       0.0 ms  one station, not enough fuel
PASS  #7   hidden       0.1 ms  one station, nothing needed
PASS  #8   hidden       0.1 ms  the answer is station 0
PASS  #9   hidden       0.1 ms  the answer is the last station
PASS  #10  hidden       0.1 ms  the largest values
PASS  #11  hidden       0.1 ms  two resets, total exactly 0
PASS  #12  hidden       0.1 ms  a start survives to the end, but the total is negative
PASS  #13  hidden       0.0 ms  twelve stations
PASS  #14  hidden       0.1 ms  fifteen stations
PASS  #15  hidden       0.1 ms  twelve stations, total one short
FAIL  #16  perf         2.4 ms  n = 10^5 random stations, one valid start
PASS  #17  perf         0.8 ms  n = 10^5 random stations, the valid start is the last one
PASS  #18  perf         0.3 ms  n = 10^5: every early start gets almost all the way round (answer -1)

3 of 18 tests did not pass.
Paste this line into the course page:
RESULT P0134 s0foptou 15/18 111001111111111011 1tpa59o

$ java --source 21 StressP0134.java 134 500
Stress test P0134 · seed 134 · 500 random inputs

Mismatch on trial 93:
  input:        gas = [0,5,1], cost = [2,4,0]
  brute force:  1
  your answer:  2
Reproduce it with:  java --source 21 StressP0134.java 134 93
STRESS FAIL P0134 trial 93 seed 134`;
const BREAK_RUN = `$ java --source 21 BreakGreedy.java
Every input, shortest first: stations up to 5 (values 0 to 3), jump arrays up to 6 entries (values 0 to 3), 2 or 4 people for two cities (fares 1 to 4)
gas station: biggest gas - cost              wrong on 27179 of 612240
    first: gas [0, 1, 2], cost [3, 0, 0]: rule 2, answer 1
gas station: most gas                        wrong on 51101 of 612240
    first: gas [1, 1], cost [2, 0]: rule 0, answer 1
gas station: after the lowest running total  wrong on     0 of 612240
gas station: the reset rule                  wrong on     0 of 612240
jump game II: always the longest jump        wrong on   548 of   3056
    first: [2, 2, 0, 0]: rule -1, answer 2
jump game II: land on the biggest value      wrong on   724 of   3056
    first: [2, 1, 1, 0]: rule 3, answer 2
jump game II: levels                         wrong on     0 of   3056
two cities: cheapest A fares to A            wrong on 25040 of  65792
    first: [[1, 1], [1, 2]]: rule 3, answer 2
two cities: sorted by a - b                  wrong on     0 of  65792`;

export default {
  id: "m21",

  intro: `<p>Greedy algorithms are the shortest solutions in this course, often a sort and one loop, and among the easiest to get wrong, because a rule that looks right can fail on one input in a thousand. This module therefore treats every greedy idea as a claim that needs either a proof or a counterexample. It builds on the exchange argument for interval scheduling from lesson 13.2, on heaps and the regret heap from lessons 12.2 and 12.4, on BFS layers from lesson 18.3 and on induction from lesson 4.2, and it looks back at two greedy algorithms you have already proved: Dijkstra (20.3) and Kruskal (20.5). Module 22 starts where greedy stops, with dynamic programming.</p>
<p>Lesson 21.1 sets out when a greedy is correct: the greedy-choice property, exchange arguments, "greedy stays ahead", counterexamples such as coin change with tokens worth 1, 3 and 4, and the habit of trying to break a rule before you code it. Lesson 21.2 works through the classic problems with their reasons: the two jump games, gas station, partition labels, assigning cookies, two-city scheduling, candy and queue reconstruction. Lesson 21.3 adds sorting, <code>TreeMap</code> and heaps: hand of straights, task scheduling, merging triplets, patching an array, and the valid parenthesis string, solved by tracking a range of open counts. In the practice session every solution needs a written proof sketch or a counterexample before it counts: <a href="#/problem/P0134">Gas Station</a> first, then the Rail Saathi problem <a href="#/problem/RS22">Fewest Water Stops</a>, whose proof is a "greedy stays ahead" induction. Write the sketch in your notes before you code, and keep a counterexample for every rule you reject. The lab runs Gas Station end to end, plants a missing reset for the harness to catch, and puts nine greedy rules on trial against a brute force on every small input.</p>`,

  objectives: [
    "State the greedy-choice property and optimal substructure, and prove a greedy rule with an exchange argument, a \"greedy stays ahead\" induction or a lower bound that the greedy meets.",
    "Break a greedy rule before coding it: find a counterexample by hand (ties, extremes, two-item inputs) or with a brute-force search over every small input, as for coins {1, 3, 4} at 6.",
    "Solve the jump games, partition labels, assign cookies, two-city scheduling, candy and queue reconstruction in Java 21, each with its one-sentence reason.",
    "Choose a sort, a TreeMap or a PriorityQueue for a greedy whose next choice changes, and prove hand of straights, the regret heap for deadlines and patching an array.",
    "Carry a range of reachable states instead of a choice, as in the valid parenthesis string, and state its invariant with initialisation, maintenance and termination.",
    "Write a proof sketch or a counterexample for every greedy solution you submit, and say when a problem needs dynamic programming instead."
  ],

  quiz: [
    { type: "single", q: "Which statement is the greedy-choice property?",
      options: [
        { t: "Some optimal solution makes the same first choice as the greedy", ok: true, why: "Together with optimal substructure, this lets induction prove the whole greedy." },
        { t: "Every optimal solution makes the same first choice as the greedy", ok: false, why: "Too strong: there may be several optimal solutions, and one that agrees is enough." },
        { t: "Each choice of the greedy is the best one available at that moment", ok: false, why: "That describes what every greedy does, right or wrong; the property is about agreeing with an optimum." },
        { t: "The problem splits into overlapping subproblems", ok: false, why: "That is the mark of dynamic programming, which tries every choice." }
      ] },
    { type: "short", q: "Tokens worth 1, 3 and 4. What is the smallest amount for which \"the largest token that fits\" uses more tokens than necessary?",
      answers: ["6", "six"], why: "6 = 4 + 1 + 1 (three tokens) against 3 + 3 (two). Every smaller amount is paid optimally." },
    { type: "order", q: "Put the habit for a new greedy idea in order.",
      items: [
        "Say the rule in one sentence",
        "Try to break it by hand: ties, extremes and inputs of two or three items",
        "Compare it with a brute force on every small input",
        "Write the exchange argument or the stays-ahead induction",
        "Code it, or switch to DP if neither a proof nor a working rule appears"
      ],
      why: "Breaking a rule is cheapest before it is coded; the search finds counterexamples, and only the proof shows there are none." },
    { type: "match", q: "Match each greedy with the argument that proves it.",
      pairs: [
        ["Shortest request first at one counter", "A longer request just before a shorter one can be swapped for a gain"],
        ["Fewest points that stab every interval", "The intervals that forced a point are disjoint, so every plan needs that many"],
        ["Jump Game II by levels", "No route gets past the greedy's level end after k jumps"],
        ["Hand of Straights", "The smallest card left can only start a run"],
        ["Two City Scheduling", "Two people out of order in a − b can swap cities for a gain"]
      ],
      why: "Exchange arguments swap pieces of an optimal solution, stays-ahead arguments compare progress step by step, a met bound certifies the answer, and a forced choice needs no swap at all." },
    { type: "multi", q: "Which of these problems does a greedy rule solve exactly?",
      options: [
        { t: "Fractional knapsack: items may be split", ok: true, why: "Taking the best value per kilogram first is optimal when the last item can be cut." },
        { t: "0/1 knapsack: items are taken whole or not at all", ok: false, why: "The best ratio can leave capacity that a different set would fill; this needs DP." },
        { t: "Change in the rupee system with the largest note or coin first", ok: true, why: "The system is canonical: no amount below 500 + 200 fails, so none fails at all." },
        { t: "Change with tokens worth 1, 3 and 4", ok: false, why: "6 is the counterexample; this needs a DP over amounts." },
        { t: "The most non-overlapping intervals on one resource", ok: true, why: "Earliest end first, proved by an exchange or by stays ahead." },
        { t: "The most profit from non-overlapping intervals with profits", ok: false, why: "One valuable long interval can beat several short ones; this is weighted scheduling, a DP." }
      ] },
    { type: "short", q: "Jump Game II on nums = [2, 3, 0, 1, 4]: how many jumps does the level method count?",
      answers: ["2", "two"], why: "Level 1 is indices 1 and 2; from it, index 1 reaches 1 + 3 = 4, the last index, so two jumps." },
    { type: "single", q: "Why does handing out candies in one left-to-right pass fail?",
      options: [
        { t: "It cannot see a falling run to the right: for ratings [2, 1] it gives 1 and 1", ok: true, why: "The first child needs more than the second; a right-to-left pass, keeping the maximum, fixes it." },
        { t: "It gives too many candies on a rising run", ok: false, why: "On a rising run 1, 2, …, k is exactly the lower bound." },
        { t: "It needs the ratings sorted first", ok: false, why: "Sorting would destroy the neighbour relations the rules are about." },
        { t: "It fails only when two ratings are equal", ok: false, why: "Equal ratings impose no rule at all; the failure is a fall to the right." }
      ] },
    { type: "single", q: "Two City Scheduling: person p with difference d_p = a − b flies to A, and person q with a smaller difference d_q flies to B. What does swapping them do to the total?",
      options: [
        { t: "It changes by d_q − d_p, which is negative, so the swap saves money", ok: true, why: "Before: a_p + b_q; after: b_p + a_q; the difference is (a_q − b_q) − (a_p − b_p)." },
        { t: "It changes by d_p − d_q, so the swap costs money", ok: false, why: "The sign is the other way round: the person with the larger extra cost for A should be the one in B." },
        { t: "Nothing, because the same two fares are paid", ok: false, why: "Different fares are paid after the swap: b_p and a_q instead of a_p and b_q." }
      ] },
    { type: "multi", q: "Which statements about Partition Labels are true?",
      options: [
        { t: "end only grows: end = Math.max(end, last[c])", ok: true, why: "A block must reach the last copy of every letter in it." },
        { t: "Cutting at the first allowed point gives the most blocks", ok: true, why: "Greedy stays ahead: every valid partition's k-th cut is at or after the greedy's." },
        { t: "The letters must be sorted first", ok: false, why: "The order of the string is what defines the blocks; sorting would destroy it." },
        { t: "It runs in O(n) time with an int[26] of last positions", ok: true, why: "One pass to record the last positions, one pass to cut." },
        { t: "A cut can be made before end as soon as a new letter appears", ok: false, why: "That would split the copies of a letter whose last copy lies beyond the cut." }
      ] },
    { type: "short", q: "Valid Parenthesis String: is \"**((\" valid? Answer true or false.",
      answers: ["false"], why: "The ranges are [0, 1], [0, 2], [1, 3] and [2, 4]: lo ends at 2, so every reading leaves at least two brackets open." },
    { type: "single", q: "Most jobs finished by their deadlines on one machine. Which method is correct?",
      options: [
        { t: "Take jobs by deadline; keep durations in a max-heap; when the total passes the current deadline, poll the longest", ok: true, why: "The Moore–Hodgson rule: it keeps a largest on-time set with the smallest total time." },
        { t: "Take the shortest jobs first until one would be late", ok: false, why: "(2 h, by 2) and (1 h, by 3): shortest first finishes one job, deadline order both." },
        { t: "Take jobs by deadline and skip a job whenever it would be late", ok: false, why: "Skipping the new job is not always best; dropping an earlier long job can leave more time." },
        { t: "Take jobs by deadline; when late, drop the job with the earliest deadline", ok: false, why: "That job's deadline says nothing about how much time dropping it frees." }
      ] },
    { type: "single", q: "Patching Array: every amount below miss is payable and the next number is larger than miss. Why add miss itself?",
      options: [
        { t: "Any larger number leaves miss unpayable, and any smaller number extends the payable range less", ok: true, why: "So the patch of miss is both necessary in size and the best possible, doubling the range." },
        { t: "Because miss is always a power of two", ok: false, why: "miss is a power of two only while nothing but patches has been used; with [1, 5, 10] it reaches 13 and 23." },
        { t: "To keep the numbers sorted", ok: false, why: "Order has nothing to do with it; the argument is about which amounts become payable." }
      ] },
    { type: "single", q: "Task Scheduler with tasks A A A B B B and cooldown n = 2: how many slots does the schedule need?",
      options: [
        { t: "8", ok: true, why: "f = 3 and t = 2 tasks share it: (3 − 1)(2 + 1) + 2 = 8, which is more than the 6 tasks." },
        { t: "6", ok: false, why: "That ignores the cooldown: two A's would need two slots between them." },
        { t: "7", ok: false, why: "That counts only one most frequent task; both A and B occur 3 times (P0621#w4)." },
        { t: "9", ok: false, why: "That adds a full idle round after the last copies; the last row of the frame holds only A and B." }
      ] }
  ],

  lab: {
    title: "Gas Station end to end, a missing reset, and nine greedy rules on trial",
    problem: "P0134",
    files: ["labs/m21/BreakGreedy.java"],
    goal: `<p>Run the course harness for <a href="#/problem/P0134">Gas Station</a> (LeetCode 134, the first problem of the practice session) from the empty stub to a verified RESULT line and a passing stress test, with the proof sketch you wrote in the practice session in front of you. Then plant the most common bug, a new start that keeps the old deficit, predict what it breaks and let the harness and the stress test find it. Finally, run <code>BreakGreedy.java</code>, which compares nine greedy rules for Gas Station, Jump Game II and Two City Scheduling with a brute force on every small input, so that the first counterexample of each wrong rule is one of the smallest there are. Do this lab after the practice session, with your own solution.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>P0134.java</code> and <code>StressP0134.java</code> with the buttons on this page, and <code>BreakGreedy.java</code> from the starter files, into one empty folder. The harness downloads contain your saved draft of Gas Station if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m21/P0134/</code>, and <code>BreakGreedy.java</code> is in <code>labs/m21/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub:</p><pre><code class="language-bash">java --source 21 P0134.java</code></pre><p>The stub returns −1, so 13 of the 18 tests fail, but 5 pass: the ones whose answer really is −1. A test that the empty stub passes cannot tell a right solution from a wrong one.</p>`,
      `<p>Before you run your code, copy your proof sketch from the practice session into your notes, in three sentences: why a run that starts at s and first runs dry at station i rules out every station from s to i as a start; why the stations before the final start can then be ignored; and why the final start completes the lap when the total gas is at least the total cost. Then write the expected answers of the five visible tests: <code>[4, 0, 3]</code> with <code>[1, 5, 1]</code> gives 2; <code>[2, 3, 4]</code> with <code>[3, 4, 3]</code> gives −1; <code>[5]</code> with <code>[4]</code> gives 0; <code>[0, 1, 1]</code> with <code>[2, 0, 0]</code> gives 1; <code>[1, 2, 3, 4, 5]</code> with <code>[3, 4, 5, 1, 2]</code> gives 3.</p>`,
      `<p>Replace the stub's <code>class Solution</code> at the bottom of <code>P0134.java</code>, and the one in <code>StressP0134.java</code> (keep the <code>class Brute</code> that follows it there), with your solution. Keep <code>public int canCompleteCircuit(int[] gas, int[] cost)</code>. Run both commands and paste the RESULT line into the "Run it locally" box on the Gas Station page:</p><pre><code class="language-bash">java --source 21 P0134.java
java --source 21 StressP0134.java 134 500</code></pre>`,
      `<p>Plant the bug: delete the line that empties the tank when the start moves (in the reference it is <code>tank = 0;</code>, right after <code>start = i + 1;</code>). Before running, predict which visible tests now fail, and which sentence of your proof sketch the bug breaks. Run both commands again. The stress test stops at a three-station input; trace it by hand with the bug and without it.</p>`,
      `<p>Undo the bug. Run the investigation, prediction first: which of the nine rules do you expect never to be wrong, and what do you expect the smallest counterexample of "start where gas − cost is largest" to look like?</p><pre><code class="language-bash">java --source 21 BreakGreedy.java</code></pre><p>Trace each printed counterexample by hand: the rule's choice, the brute force's choice, and the station (or index, or person) where the rule goes wrong. Then run <code>java --source 21 BreakGreedy.java 4</code>, which stops at four stations and five jump entries: the first counterexamples stay the same, and only the counts change.</p>`,
      `<p>Write an insight card for Gas Station: the trigger is "a circular route, a running total that must never go negative, and a start to choose", the technique is one pass with a running tank that restarts after every failure, plus the total, the invariant is "no station before start can begin a full lap, and tank is the fuel since start", and the trap is "carrying the deficit into the new start, or forgetting the total".</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines and the counts must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution:</p>
${term(GOOD_RUN)}
<p>Step 5, the missing reset, applied to the reference solution:</p>
${term(BUG_RUN)}
<p>Step 6, the investigation:</p>
${term(BREAK_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P0134 s0foptou 18/18 111111111111111111 125srwt</code>, and the stress test with <code>STRESS PASS P0134 500 seed 134</code>; pasting the RESULT line on the Gas Station page records the attempt as passed locally. Without the reset, a solution shaped like the reference prints <code>RESULT P0134 s0foptou 15/18 111001111111111011 1tpa59o</code>, failing visible tests 4 and 5, and the stress test stops at trial 93 with <code>gas = [0,5,1], cost = [2,4,0]</code>. Your hand trace: station 0 leaves the tank at −2, so the start moves to 1, but without the reset the −2 stays; after station 1 the tank is −1, the start moves to 2, and with a total of 0 the answer is 2. With the reset the tank restarts at 0, station 1 leaves 1 and station 2 leaves 2, so 1 is the answer, and the lap from 1 passes station 0 with exactly 0 left. <code>BreakGreedy</code> must report four rules wrong on 0 inputs, and these first counterexamples: <code>gas [0, 1, 2], cost [3, 0, 0]</code> for the biggest gain (station 2 gains most, but its lap fails at station 0; station 1 works), <code>[2, 2, 0, 0]</code> for the longest jump, and <code>[[1, 1], [1, 2]]</code> for the cheapest A fares.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it, and check again with java -version." },
      { problem: "Every test says threw NoSuchMethodException: No method canCompleteCircuit taking 2 arguments in class Solution, and the RESULT line reads 0/18", fix: "The harness calls the method by its exact name and parameter types. Keep class Solution and public int canCompleteCircuit(int[] gas, int[] cost), even if your practice version used another name." },
      { problem: "Only test 18 fails, with TLE (stopped after 1000 ms), and the RESULT line reads 17/18 111111111111111110 11vt67u", fix: "Your solution drives a lap from every station, O(n²): about 5 · 10⁹ steps on the test where every early start gets almost all the way round. The proof's first sentence is the fix: after a run fails at station i, restart at i + 1 instead of at the next station after the old start." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep <code>BreakGreedy.java</code>: its <code>trial</code> method and input generators are a ready harness for the next greedy rule you are unsure about, and a rule it cannot break is a rule worth proving.</p>`,
    reflection: "\"Start where gas − cost is largest\" is wrong on only about 4 % of the small inputs, so a few hand-picked tests could easily pass it. Which sentence of your proof sketch rules it out, and how would you explain to an interviewer the difference between \"my rule passed every test I tried\" and \"my rule is correct\"?"
  },

  summary: `<p><b>When greedy is correct (21.1).</b> A greedy makes one choice per step and never undoes it. It is correct when some optimal solution makes its first choice (the greedy-choice property) and the rest is the same problem (optimal substructure); the loop invariant is "some optimal solution agrees with every choice so far". Proofs: an exchange argument (swap the optimum's choice for the greedy's; for one counter, swap a longer request standing before a shorter one and save the difference), "greedy stays ahead" (the greedy's k-th step is never behind), or a lower bound the greedy meets. Counterexamples end the discussion: tokens {1, 3, 4} at 6. Habit: say the rule, try ties, extremes and two-item inputs, brute-force every small input, then prove; if there is no proof, use DP.</p>
<p><b>Classic problems (21.2).</b> Jump Game: scan while i ≤ reach, reach = max(reach, i + nums[i]). Jump Game II: levels, a BFS on a line; count a jump when i reaches end. Gas Station: a failed run rules out its stations; the total decides −1. Partition Labels: end = max last occurrence, cut at i == end. Assign Cookies: both sorted, the smallest cookie that fits the least greedy child. Two City: sort by a − b, first half to A. Candy: a pass from each side, keep the maximum. Queue Reconstruction: tallest first, insert at index k.</p>
<p><b>Sorting and heaps (21.3).</b> Fixed keys: sort once; changing candidates: <code>PriorityQueue</code> or <code>TreeMap</code>. Hand of Straights: the smallest card is forced to start a run. Task Scheduler: max(tasks, (f − 1)(n + 1) + t). Merge Triplets: merge every triplet that is nowhere above the target. Patching: <code>long miss</code>, add miss when the next number is larger. Deadlines: by deadline, max-heap of durations, drop the longest when late. Valid Parenthesis String: carry [lo, hi], fail when hi &lt; 0, clamp lo at 0, valid iff lo == 0.</p>
<p><b>Traps.</b> Longest jump; reach from unreachable indices; landing by value instead of reach; one-pass candy; sorting two cities by one fare; end = last[c]; deciding stars on the spot; letting lo go negative; an int miss; a min-heap where the rule needs the longest; a passing stress test mistaken for a proof.</p>`,

  cheatsheet: `<p><b>Choosing the technique</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Greedy rule</th><th>Why it is safe</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Can you reach the end; fewest jumps</td><td>Farthest reach; levels</td><td>Reachable set is a prefix (stays ahead)</td><td>O(n)</td></tr>
<tr><td>Circular route, running total ≥ 0, choose a start</td><td>Restart after each failure; check the total</td><td>A failed run rules out its stations</td><td>O(n)</td></tr>
<tr><td>Most parts, each key in one part</td><td>Cut when i reaches the max last occurrence</td><td>Earliest allowed cut (stays ahead)</td><td>O(n)</td></tr>
<tr><td>Match items to needs, most matched</td><td>Sort both, smallest that fits</td><td>Exchange</td><td>O(n log n)</td></tr>
<tr><td>Split evenly between two options</td><td>Sort by a − b</td><td>Exchange of an out-of-order pair</td><td>O(n log n)</td></tr>
<tr><td>Rules about both neighbours, minimum total</td><td>Two passes, keep the max</td><td>Each pass is a lower bound</td><td>O(n)</td></tr>
<tr><td>Rebuild an order from "k taller in front"</td><td>Tallest first, insert at k</td><td>Later inserts are shorter</td><td>O(n²)</td></tr>
<tr><td>Runs of w consecutive values</td><td>TreeMap, start at firstKey()</td><td>Forced choice</td><td>O(n log n)</td></tr>
<tr><td>Most jobs by their deadlines</td><td>By deadline, max-heap, drop the longest</td><td>Largest set with least total time</td><td>O(n log n)</td></tr>
<tr><td>Fewest numbers to add so every sum 1..n is reachable</td><td>long miss; add miss when needed</td><td>The best possible patch</td><td>O(m + log n)</td></tr>
<tr><td>Wildcards in one kind of bracket</td><td>Carry [lo, hi]</td><td>Reachable counts form a range</td><td>O(n), O(1)</td></tr>
<tr><td>Values and a capacity; a counterexample exists</td><td>No greedy: DP</td><td>The first choice is not safe</td><td>module 22</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// fewest jumps by levels (-1 if stuck)
for (int i = 0; i &lt; n - 1; i++) { reach = Math.max(reach, i + nums[i]);
    if (i == end) { if (reach == end) return -1; jumps++; end = reach; } }

// partition: cut when every letter of the block is finished
end = Math.max(end, last[c]); if (i == end) { sizes.add(i - start + 1); start = i + 1; }

// two options, even split
Arrays.sort(p, Comparator.comparingInt(c -&gt; c[0] - c[1]));   // first half to A

// most jobs by their deadlines
PriorityQueue&lt;Integer&gt; taken = new PriorityQueue&lt;&gt;(Comparator.reverseOrder());
for (int[] j : byDeadline) { taken.add(j[0]); time += j[0]; if (time &gt; j[1]) time -= taken.poll(); }

// wildcards: range of open counts
lo += (c == '(') ? 1 : -1;  hi += (c == ')') ? -1 : 1;  if (hi &lt; 0) return false;  lo = Math.max(lo, 0);
return lo == 0;</code></pre>
<p><b>Proof checklist</b></p>
<ul>
<li>Exchange: take an optimum, swap one of its choices for the greedy's, show it is still allowed and no worse.</li>
<li>Stays ahead: define the progress after k steps, prove by induction the greedy is never behind.</li>
<li>Bound: show every solution pays at least X, and the greedy pays exactly X.</li>
<li>Forced: show every valid solution must make the greedy's choice.</li>
<li>No proof after ten minutes and a brute force finds a counterexample: switch to DP.</li>
</ul>`,

  references: [
    { title: "Jeff Erickson, Algorithms, chapter 4: Greedy Algorithms (free PDF)", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/book/04-greedy.pdf" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 6: greedy algorithms", url: "https://cses.fi/book/book.pdf" },
    { title: "USACO Guide: Greedy Algorithms with Sorting", url: "https://usaco.guide/silver/greedy-sorting" },
    { title: "CP-Algorithms: Scheduling jobs on one machine", url: "https://cp-algorithms.com/schedules/schedule_one_machine.html" }
  ]
};
