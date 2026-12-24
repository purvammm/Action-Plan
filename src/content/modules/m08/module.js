// Module 8 · Binary search in all its forms: module-level content. The lessons live in
// m08-l1.js … m08-l6.js next to this file. Lab outputs were recorded with Java 21.0.13 on the
// harness files the build writes to labs/m08/P1011/ (P1011.java and StressP1011.java) and on
// labs/m08/MonotoneP1011.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;
const java = s => `<pre><code>${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P1011.java
DSA Mastery in Java · P1011 Capacity To Ship Packages Within D Days · suite s0mt0okm
Java 21.0.13.1 · 15 tests

FAIL  #1   visible      3.6 ms  ten packages in five days
      input:    weights = [1,2,3,4,5,6,7,8,9,10], days = 5
      expected: 15
      actual:   0
FAIL  #2   visible      0.1 ms  six packages in three days
      input:    weights = [3,2,2,4,1,4], days = 3
      expected: 6
      actual:   0
...
FAIL  #14  perf         0.0 ms  n = 50 000 random weights, random days
FAIL  #15  perf         0.1 ms  n = 50 000 packages of 500 in one day

15 of 15 tests did not pass.
Paste this line into the course page:
RESULT P1011 s0mt0okm 0/15 000000000000000 1p7tqp7`;
const GOOD_RUN = `$ java --source 21 P1011.java
DSA Mastery in Java · P1011 Capacity To Ship Packages Within D Days · suite s0mt0okm
Java 21.0.13.1 · 15 tests

PASS  #1   visible      3.5 ms  ten packages in five days
PASS  #2   visible      0.1 ms  six packages in three days
PASS  #3   visible      0.1 ms  almost one package per day
PASS  #4   visible      0.0 ms  one package
PASS  #5   hidden       0.0 ms  the heaviest package sets the floor
PASS  #6   hidden       0.1 ms  one day: the total
PASS  #7   hidden       0.0 ms  one package per day
PASS  #8   hidden       0.0 ms  two equal halves
PASS  #9   hidden       0.0 ms  the heaviest packages, one day
PASS  #10  hidden       0.0 ms  a heavy package at the end
PASS  #11  hidden       0.1 ms  uneven weights
PASS  #12  hidden       0.1 ms  the second day is exactly full
PASS  #13  hidden       0.1 ms  eight packages in five days
PASS  #14  perf         6.5 ms  n = 50 000 random weights, random days
PASS  #15  perf         1.2 ms  n = 50 000 packages of 500 in one day

All tests passed.
Paste this line into the course page:
RESULT P1011 s0mt0okm 15/15 111111111111111 0vhmkuy

$ java --source 21 StressP1011.java 1011 400
Stress test P1011 · seed 1011 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS P1011 400 seed 1011`;
const EXACT_RUN = `$ java --source 21 P1011.java
DSA Mastery in Java · P1011 Capacity To Ship Packages Within D Days · suite s0mt0okm
Java 21.0.13.1 · 15 tests

FAIL  #1   visible      3.8 ms  ten packages in five days
      input:    weights = [1,2,3,4,5,6,7,8,9,10], days = 5
      expected: 15
      actual:   55
FAIL  #2   visible      0.1 ms  six packages in three days
      input:    weights = [3,2,2,4,1,4], days = 3
      expected: 6
      actual:   16
FAIL  #3   visible      0.1 ms  almost one package per day
      input:    weights = [1,2,3,1,1], days = 4
      expected: 3
      actual:   8
PASS  #4   visible      0.0 ms  one package
PASS  #5   hidden       0.0 ms  the heaviest package sets the floor
PASS  #6   hidden       0.0 ms  one day: the total
FAIL  #7   hidden       0.1 ms  one package per day
      input:    weights = [5,5,5,5], days = 4
      expected: 5
      actual:   20
PASS  #8   hidden       0.0 ms  two equal halves
PASS  #9   hidden       0.0 ms  the heaviest packages, one day
PASS  #10  hidden       0.0 ms  a heavy package at the end
FAIL  #11  hidden       0.0 ms  uneven weights
      input:    weights = [2,3,1,4,2,5], days = 3
      expected: 6
      actual:   17
PASS  #12  hidden       0.0 ms  the second day is exactly full
FAIL  #13  hidden       0.0 ms  eight packages in five days
      input:    weights = [10,50,100,100,50,100,100,100], days = 5
      expected: 160
      actual:   610
FAIL  #14  perf         5.1 ms  n = 50 000 random weights, random days
PASS  #15  perf         1.9 ms  n = 50 000 packages of 500 in one day

7 of 15 tests did not pass.
Paste this line into the course page:
RESULT P1011 s0mt0okm 8/15 000111011101001 0kb64kd

$ java --source 21 StressP1011.java 1011 400
Stress test P1011 · seed 1011 · 400 random inputs

Mismatch on trial 60:
  input:        weights = [5,8,8], days = 3
  brute force:  8
  your answer:  21
Reproduce it with:  java --source 21 StressP1011.java 1011 60
STRESS FAIL P1011 trial 60 seed 1011`;
const MIDBUG_RUN = `$ java --source 21 P1011.java
DSA Mastery in Java · P1011 Capacity To Ship Packages Within D Days · suite s0mt0okm
Java 21.0.13.1 · 15 tests

FAIL  #1   visible      4.1 ms  ten packages in five days
      input:    weights = [1,2,3,4,5,6,7,8,9,10], days = 5
      expected: 15
      actual:   22
PASS  #2   visible      0.1 ms  six packages in three days
FAIL  #3   visible      0.1 ms  almost one package per day
      input:    weights = [1,2,3,1,1], days = 4
      expected: 3
      actual:   2
PASS  #4   visible      0.0 ms  one package
FAIL  #5   hidden       0.1 ms  the heaviest package sets the floor
      input:    weights = [1,3], days = 2
      expected: 3
      actual:   1
TLE   #6   hidden    3000.2 ms  one day: the total
      input:    weights = [1,2], days = 1
      expected: 3
      stopped after 3000 ms (time limit)
FAIL  #7   hidden       0.1 ms  one package per day
      input:    weights = [5,5,5,5], days = 4
      expected: 5
      actual:   7
TLE   #8   hidden    3000.2 ms  two equal halves
      input:    weights = [5,5,5,5], days = 2
      expected: 10
      stopped after 3000 ms (time limit)
SKIP  #9   not run: two earlier tests hit the time limit
...
SKIP  #15  not run: two earlier tests hit the time limit

13 of 15 tests did not pass.
Paste this line into the course page:
RESULT P1011 s0mt0okm 2/15 010100000000000 0nnhqzn`;
const MONO_RUN = `$ java --source 21 MonotoneP1011.java
weights [4, 2, 5, 1, 3], 2 days, capacities 5..15:
  days needed <= 2: FFFFTTTTTTT
  days needed == 2: FFFFTTTTTTF
  search with <=: 9, with ==: 9, scan: 9
weights [5, 8, 8], 3 days, capacities 8..21:
  days needed <= 3: TTTTTTTTTTTTTT
  days needed == 3: TTTTTFFFFFFFFF
  search with <=: 8, with ==: 21, scan: 8
1000 random inputs (seed 8): <= wrong on 0, == wrong on 444
n = 50000, 17 days: capacity 737867 after 24 checks; a scan upwards from 500 would make 737368`;

const EXACT_LINE = "if (daysNeeded(weights, mid) == days) hi = mid;      // planted: \"exactly\" instead of \"at most\"";
const MIDBUG_LINE = "int mid = lo = (hi - lo) / 2;                          // planted: the 90-day guide's midpoint line";

export default {
  id: "m08",

  intro: `<p>Binary search is five lines long, and it is where off-by-one errors and infinite loops live: your own LeetCode 34 attempt ran out of time because of one midpoint line. This module therefore teaches a single invariant-based template, "find the first index where a yes/no question becomes true", proves that it stops and where, and then reuses those same five lines everywhere: for boundaries such as first, last, count and insert position (lesson 8.2), for rotated and unimodal arrays (8.3), for answers such as the slowest speed or the smallest capacity that works (8.4), for matrices and real numbers (8.5), and inside Java's <code>TreeMap</code> and <code>TreeSet</code>, whose floor and ceiling queries are the same search on a structure that stays sorted (8.6). It builds on tracing and the first wrong state from lesson 1.2, the O(log n) recurrence from 3.3, the constraint table from 3.2, and sorting from module 7, which is what makes most of these searches possible.</p>
<p>Two practice sessions follow the lessons. The first, after lesson 8.4, is <a href="#/problem/P1011">Capacity To Ship Packages Within D Days</a> on the full time ladder: write the monotonicity argument in one sentence before any code. The second pairs an original Rail Saathi problem with <a href="#/problem/P0410">Split Array Largest Sum</a> as the stretch; Median of Two Sorted Arrays (4) and Find K-th Smallest Pair Distance (719) wait in the extra bank. The lab runs Capacity To Ship end to end on your machine, then plants two bugs, an "exactly D days" check and your own midpoint line, and lets the harness and a monotonicity check show what each one does.</p>`,

  objectives: [
    "Write the first-true binary search from a blank editor in Java 21, state its invariant as a comment, and prove that it terminates with the measure hi − lo, including the bound of ⌊log₂ n⌋ + 1 iterations.",
    "Trace a broken binary search (your LeetCode 34 midpoint line, lo = mid, a closed loop with half-open updates) to its first wrong state, name the broken part of the invariant and fix it.",
    "Answer first, last, count, range and insert-position questions with lower and upper bounds, and decode what Arrays.binarySearch returns for a missing key or for duplicates.",
    "Search rotated sorted arrays and find peaks with one decisive comparison per probe, and explain with an adversary argument why duplicates force O(n) in the worst case.",
    "Recognise binary search on the answer, write the monotonicity argument before the code, choose bounds that contain the answer, and write an exact O(n) greedy check with long arithmetic.",
    "Search a matrix through flat ids or a counting check, and a real-valued answer with a justified number of halvings that always terminates.",
    "Choose between TreeMap or TreeSet floor and ceiling queries and your own search over a sorted array, using measured costs in time and memory."
  ],

  quiz: [
    { type: "single", q: "The half-open template starts with lo = 0 and hi = n. Which combination is correct?",
      options: [
        { t: "while (lo < hi), true → hi = mid, false → lo = mid + 1", ok: true, why: "lo ≤ mid < hi, so both branches shrink hi − lo, and lo == hi is the boundary when the loop ends." },
        { t: "while (lo <= hi), true → hi = mid, false → lo = mid + 1", ok: false, why: "When lo == hi and the test is true, mid = lo = hi and hi = mid changes nothing: an infinite loop (P0704#w1)." },
        { t: "while (lo < hi), true → hi = mid - 1, false → lo = mid + 1", ok: false, why: "A true mid may be the first true index; hi = mid − 1 throws it away (P0704#w3)." },
        { t: "while (lo < hi), true → hi = mid, false → lo = mid", ok: false, why: "When hi = lo + 1 the midpoint is lo, and lo = mid makes no progress (P0704#w2)." }
      ] },
    { type: "order", q: "Put the termination argument of the half-open template in order.",
      items: [
        "The loop body runs only while lo < hi",
        "So mid = lo + (hi − lo) / 2 satisfies lo ≤ mid < hi",
        "So hi = mid lowers hi and lo = mid + 1 raises lo: hi − lo strictly decreases",
        "hi − lo is a non-negative integer, so it cannot decrease for ever: the loop ends with lo == hi",
        "By the invariant, everything before lo is false and everything from lo on is true: lo is the first true index"
      ],
      why: "The measure hi − lo needs a strict decrease on every iteration, which needs mid strictly below hi, which needs the loop condition lo < hi. The invariant then says what lo means at the end." },
    { type: "short", q: "Your LeetCode 34 line int mid = left = (right - left) / 2; runs with left = 2 and right = 3. Which index does mid hold afterwards?",
      answers: ["0", "zero"], why: "(3 − 2) / 2 = 0 is assigned to left and to mid, outside the range [2, 3]: the first wrong state of the replay in lesson 8.1." },
    { type: "short", q: "What does Arrays.binarySearch(new int[]{10, 20, 30, 40}, 45) return?",
      answers: ["-5", "−5"], why: "45 is missing and larger than every element, so the insertion point is the length, 4, and the result is −4 − 1 = −5, as BinarySearchReturn.java prints." },
    { type: "multi", q: "nums is sorted and may contain duplicates. Which expressions are correct?",
      options: [
        { t: "Copies of x: upperBound(x) − lowerBound(x)", ok: true, why: "The copies fill exactly [lowerBound(x), upperBound(x)), so the difference counts them, 0 when x is missing." },
        { t: "Values in [a, b]: upperBound(b) − lowerBound(a)", ok: true, why: "Indices from the first value ≥ a up to, but not including, the first value > b." },
        { t: "Last copy of x: Arrays.binarySearch(nums, x)", ok: false, why: "With duplicates binarySearch returns some copy: 3 for seven 7s." },
        { t: "Values below x: lowerBound(x)", ok: true, why: "lowerBound(x) is the length of the prefix of values smaller than x." },
        { t: "End of the copies of x for every int x: lowerBound(x + 1)", ok: false, why: "x + 1 overflows at Integer.MAX_VALUE; upperBound(x), with the strict test, has no addition." }
      ] },
    { type: "single", q: "Why does the minimum search of a rotated array compare nums[mid] with nums[n − 1] and not with nums[0]?",
      options: [
        { t: "With the last value the question is false and then true even when the array was not rotated at all", ok: true, why: "An unrotated array answers true everywhere and the minimum is index 0. Against nums[0] it never becomes true, so the search ends at the wrong index (P0033#w1)." },
        { t: "Because nums[n − 1] is always the largest value", ok: false, why: "In a rotated array the last value belongs to the second run and is usually not the largest." },
        { t: "Reading the last element is faster than reading the first", ok: false, why: "Both are O(1) array reads; the reason is correctness on unrotated input." }
      ] },
    { type: "multi", q: "Which statements are true?",
      options: [
        { t: "Find Peak Element works on unsorted arrays because each comparison keeps a half that still contains a peak", ok: true, why: "If nums[mid] < nums[mid + 1] a peak lies to the right, otherwise at mid or to the left; the invariant is 'the range holds a peak'." },
        { t: "With duplicates allowed, the minimum of a rotated array can still be found in O(log n) in the worst case", ok: false, why: "Ones with a single 0 defeat every comparison: a probe that reads 1 rules out only its own index, so n − 1 probes can be needed (999 998 for n = 10⁶ in DuplicatesCost.java)." },
        { t: "The peak search must start with hi = n − 1", ok: true, why: "It reads nums[mid + 1], which exists only while mid < n − 1; with hi = n a rising array reads past the end." },
        { t: "The one-pass rotated search can use a strict nums[lo] < nums[mid] to find the sorted half", ok: false, why: "When lo == mid the one-element left half is sorted, and the strict test sends the search to the wrong half (P0033#w2)." }
      ] },
    { type: "match", q: "Match each problem with the monotone check that its binary search on the answer uses.",
      pairs: [
        ["Koko Eating Bananas (875)", "Σ ⌈p / k⌉ ≤ h at speed k"],
        ["Capacity To Ship Packages (1011)", "Greedy days needed at capacity C ≤ D"],
        ["Split Array Largest Sum (410)", "Greedy pieces needed with cap c ≤ k"],
        ["Minimum Number of Days to Make m Bouquets (1482)", "Bouquets of k adjacent bloomed flowers on day d ≥ m"],
        ["Minimum Time to Complete Trips (2187)", "Σ ⌊t / time[i]⌋ ≥ totalTrips by time t"],
        ["The inspection posts of lesson 8.4", "Greedy posts placed with gap g ≥ k"]
      ],
      why: "Each check is one O(n) pass, and each is monotone: a faster speed, a bigger ship, a larger cap, a later day or more time never hurts; a smaller gap never places fewer posts. That sentence comes before the code." },
    { type: "single", q: "Which check would make a binary search on the capacity in Capacity To Ship wrong?",
      options: [
        { t: "daysNeeded(capacity) == days", ok: true, why: "Not monotone: a large capacity can finish in fewer days than allowed, which is fine but fails this test. In the lab it passes 8 of 15 tests and the stress test catches it on [5, 8, 8] with 3 days." },
        { t: "daysNeeded(capacity) <= days", ok: false, why: "This is the correct check: a larger capacity never needs more days." },
        { t: "!(daysNeeded(capacity) > days)", ok: false, why: "It is the same test as ≤, written the long way, and it is monotone." }
      ] },
    { type: "short", q: "A binary search on the answer covers the integers 1 to 10⁹ and each check is O(n). At most how many checks does it make?",
      answers: ["30", "thirty"], why: "⌊log₂ 10⁹⌋ + 1 = 29 + 1 = 30 checks, so Koko with 10⁴ piles costs about 3·10⁵ steps." },
    { type: "short", q: "A matrix has 4 rows and 6 columns, and its rows continue one another. Which cell holds flat id 17? Answer as `row column`.",
      answers: ["2 5", "2, 5", "(2, 5)", "(2,5)"], why: "Row 17 / 6 = 2 and column 17 % 6 = 5: divide by the number of columns, not rows (P0074#w1)." },
    { type: "single", q: "A real-valued binary search must return the answer to within 10⁻⁶ on an interval of width 1 000. Which stopping rule is safe and sufficient?",
      options: [
        { t: "Exactly 100 halvings with lo = mid or hi = mid", ok: true, why: "100 ≥ ⌈log₂(1 000 / 10⁻⁶)⌉ = 30, and a fixed count always ends; Halvings.java needs 30." },
        { t: "while (hi - lo > 1e-12) with lo = mid + 1", ok: false, why: "+ 1 jumps a whole unit on doubles, and a tolerance below the gap between doubles at the answer's size may never be reached." },
        { t: "while (lo < hi) with lo = mid or hi = mid", ok: false, why: "Two doubles may never become equal this way: once they are neighbours, mid equals one of them and the loop stops making progress without ending." }
      ] },
    { type: "match", q: "Match each TreeSet method with what it returns.",
      pairs: [
        ["floor(x)", "The largest element ≤ x, or null"],
        ["ceiling(x)", "The smallest element ≥ x, or null"],
        ["lower(x)", "The largest element < x, or null"],
        ["higher(x)", "The smallest element > x, or null"]
      ],
      why: "floor and ceiling include x, lower and higher exclude it, and every one returns null when nothing qualifies, which is why unboxing the result into an int can throw NullPointerException." },
    { type: "single", q: "10⁶ keys are loaded once and never change, and you must also answer 10⁵ queries \"how many keys are below x\". What do you use?",
      options: [
        { t: "A sorted int[] and lowerBound(x) per query", ok: true, why: "O(log n) per query with no boxing. headSet(x).size() on a TreeSet counts the view by iterating it, O(k): over 2 s for 200 queries in RankCost.java." },
        { t: "A TreeSet<Integer> and headSet(x).size()", ok: false, why: "Correct but O(k) per query, because the JDK counts a view by walking it." },
        { t: "A HashSet<Integer> and a counter per query", ok: false, why: "A hash set has no order, so counting the keys below x means scanning all of them, O(n) per query." }
      ] }
  ],

  lab: {
    title: "Capacity To Ship end to end, then plant an \"exactly\" check and your own midpoint line",
    problem: "P1011",
    files: ["labs/m08/MonotoneP1011.java"],
    goal: `<p>Run the course harness for <a href="#/problem/P1011">Capacity To Ship Packages Within D Days</a> (LeetCode 1011, the problem of practice session 1) from the empty stub to a verified RESULT line and a passing stress test. Then plant two bugs and predict their effect before each run: a check for "exactly D days", which is not monotone, and the midpoint line from your 90-day-guide attempt at LeetCode 34. Finally, print the whole row of verdicts with <code>MonotoneP1011.java</code>, which is the monotonicity argument of lesson 8.4 made visible. Do this lab after practice session 1, with your own solution.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>P1011.java</code> and <code>StressP1011.java</code> with the buttons on this page, and <code>MonotoneP1011.java</code> from the starter files, into one empty folder. The harness downloads contain your saved draft of Capacity To Ship if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m08/P1011/</code>, and <code>MonotoneP1011.java</code> is in <code>labs/m08/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, to check the toolchain on its own:</p><pre><code class="language-bash">java --source 21 P1011.java</code></pre><p>The stub returns 0, which is never a valid capacity, so all 15 tests fail and the RESULT line reads <code>0/15</code>.</p>`,
      `<p>Before you write any code, write three lines in your notes: the monotonicity sentence ("if capacity C ships everything in D days, C + 1 does too, because …"), the bounds (lo = the heaviest package, hi = the total weight, and why each is safe), and the expected answers of the four visible tests: 15 for <code>[1..10]</code> in 5 days, 6 for <code>[3, 2, 2, 4, 1, 4]</code> in 3, 3 for <code>[1, 2, 3, 1, 1]</code> in 4, and 7 for <code>[7]</code> in 1.</p>`,
      `<p>Replace the stub's <code>class Solution</code> at the bottom of <code>P1011.java</code>, and the one in <code>StressP1011.java</code> (keep the <code>class Brute</code> that follows it there), with your solution from practice session 1. Keep <code>public int shipWithinDays(int[] weights, int days)</code>. Run both commands and paste the RESULT line into the "Run it locally" box on the Capacity To Ship page:</p><pre><code class="language-bash">java --source 21 P1011.java
java --source 21 StressP1011.java 1011 400</code></pre>`,
      `<p>Plant the first bug: change your check to "exactly" instead of "at most", as below. Before running, predict which of the four visible tests still pass and whether the stress test will notice. Then run both commands again.</p>${java(EXACT_LINE)}<p>The stress test stops at a three-package input. Trace the search on it by hand: lo = 8 and hi = 21, so the first probe is 14; how many days does capacity 14 need, and which way does the "exactly" test send the search?</p>`,
      `<p>Undo the first bug and plant the second: replace your midpoint line with the one from your LeetCode 34 attempt.</p>${java(MIDBUG_LINE)}<p>Predict the two symptoms before running <code>java --source 21 P1011.java</code> (skip the stress test here: each looping trial would wait 5 s). Then trace test 6, <code>weights = [1, 2]</code> in 1 day, by hand from (lo, hi) = (2, 3), as in lesson 8.1, until a state repeats.</p>`,
      `<p>Undo the second bug. Run the investigation, which prints the verdict of both checks for every capacity on two small inputs, counts how often each search disagrees with a scan over 1 000 random inputs, and counts the checks on a large input:</p><pre><code class="language-bash">java --source 21 MonotoneP1011.java</code></pre><p>Optional: run seeds 9 and 10 (<code>java --source 21 MonotoneP1011.java 9 1000</code>); the "==" search is wrong on 448 and 434 of 1 000 inputs there, and the "&lt;=" search on none.</p>`,
      `<p>Write an insight card for Capacity To Ship: the trigger is "the smallest capacity that ships in D days, items in order", the technique is binary search on the capacity with a greedy day count, the invariant is "every capacity below lo needs more than D days, capacity hi is enough", and the trap is "an 'exactly D days' check, or a midpoint that is not lo plus half the gap".</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines and the counts must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution:</p>
${term(GOOD_RUN)}
<p>Step 5, the "exactly" check:</p>
${term(EXACT_RUN)}
<p>Step 6, your midpoint line (after two time limits the harness skips the remaining tests; the cut lines are SKIP lines):</p>
${term(MIDBUG_RUN)}
<p>Step 7, the investigation:</p>
${term(MONO_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P1011 s0mt0okm 15/15 111111111111111 0vhmkuy</code> and the stress test with <code>STRESS PASS P1011 400 seed 1011</code>; pasting the RESULT line on the Capacity To Ship page records the attempt as passed locally. The "exactly" version must print <code>RESULT P1011 s0mt0okm 8/15 000111011101001 0kb64kd</code> and stop the stress test at trial 60, <code>weights = [5,8,8], days = 3</code>: capacity 14 ships in 2 days, which is allowed, but "2 == 3" is false, so the search moves right and ends at 21. The midpoint version must print <code>RESULT P1011 s0mt0okm 2/15 010100000000000 0nnhqzn</code>: wrong answers on tests 1, 3, 5 and 7, and time limits on 6 and 8. Your hand trace of test 6 must cycle (2, 3) → (1, 3) → (2, 3), the same states as the LeetCode 34 replay. <code>MonotoneP1011</code> must show a row with one F-to-T boundary for "&lt;=", a row that turns back to F for "==", 0 and 444 wrong answers, and 24 checks against 737 368 for a scan.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it, and check again with java -version." },
      { problem: "StressP1011.java stops with Exception in thread \"main\" java.lang.ClassNotFoundException: Brute, or every test says threw NoSuchMethodException: No method shipWithinDays taking 2 arguments in class Solution", fix: "You replaced everything from class Solution to the end of the stress file and deleted class Brute, its oracle; download the file again (or copy it from labs/m08/P1011/) and replace only the Solution class. For NoSuchMethodException, keep class Solution and the exact signature public int shipWithinDays(int[] weights, int days)." },
      { problem: "Two tests show TLE (stopped after 3000 ms), the rest show SKIP, and you did not plant anything", fix: "Your loop does not shrink its range on some input. Check the three lines that the termination proof needs: while (lo < hi), int mid = lo + (hi - lo) / 2, and lo = mid + 1 in the branch that rules mid out. Then trace the first TLE test by hand until a state repeats." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep the folder: <code>MonotoneP1011.java</code> is a template for checking any binary-search-on-the-answer check before you trust it; replace <code>daysNeeded</code> with the check of the next problem.</p>`,
    reflection: "The \"exactly D days\" check passed 8 of the 15 tests, including one package and one day. Which sentence of your monotonicity argument does it break, and which small input, written before any code, would have exposed it?"
  },

  summary: `<p><b>One template (8.1).</b> Find the first index where a monotone yes/no question becomes true. <code>lo = 0, hi = n; while (lo &lt; hi) { mid = lo + (hi - lo) / 2; if (pred(mid)) hi = mid; else lo = mid + 1; }</code>. Invariant: false before lo, true from hi on. It terminates because lo ≤ mid &lt; hi makes hi − lo, a non-negative integer, shrink on every branch, to at most half: ⌊log₂ n⌋ + 1 iterations, 20 for 10⁶. Closed convention for an exact match: <code>hi = n - 1</code>, <code>while (lo &lt;= hi)</code>, both branches exclude mid. Bugs come from mixing the two, from <code>lo = mid</code>, from <code>(lo + hi) / 2</code> overflow and from midpoints such as <code>int mid = left = (right - left) / 2;</code>, which cycled (2, 3) → (1, 3) → (2, 3) on LeetCode 34.</p>
<p><b>Boundaries (8.2).</b> lowerBound(x): first ≥ x; upperBound(x): first &gt; x. The copies of x are [lb, ub): first, last = ub − 1, count = ub − lb, range [a, b] = ub(b) − lb(a), insert position = lb. <code>Arrays.binarySearch</code>: an index if found (any copy among duplicates), otherwise −(insertion point) − 1; decode with −(r + 1) or ~r.</p>
<p><b>Rotated and unimodal (8.3).</b> Distinct values: the first i with nums[i] ≤ nums[n − 1] is the minimum; then search the one run that can hold the target, or keep the sorted half in one pass. Peaks: nums[mid] &gt; nums[mid + 1] → hi = mid, else lo = mid + 1, hi starting at n − 1. Duplicates: hi-- on ties, O(n) worst case, and no algorithm does better.</p>
<p><b>On the answer (8.4).</b> Write "if x works, x + 1 works, because …" first. lo = the smallest value that can work, hi = one that surely does; an O(n) greedy check; long sums; O(n log range). Maximise = first failure − 1. "Exactly k" checks are not monotone.</p>
<p><b>Matrices and reals (8.5).</b> Rows that continue each other: flat id i is (i / cols, i % cols). Rows and columns sorted: staircase walk; k-th smallest = smallest v with count(≤ v) ≥ k. Reals: lo = mid or hi = mid, ⌈log₂(W/ε)⌉ halvings or a fixed 100; never <code>while (hi - lo &gt; eps)</code> with eps below the gap between doubles.</p>
<p><b>Ordered maps (8.6).</b> floor ≤, ceiling ≥, lower &lt;, higher &gt;, each O(log n), each null when none; a version as of t is <code>floorEntry(t)</code>. Data loaded once or appended in order: a sorted array and your own search, several times faster and over ten times smaller. <code>headSet(x).size()</code> is O(k).</p>`,

  cheatsheet: `<p><b>Choosing the search</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Search</th><th>Invariant or check</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Sorted array, O(log n), exact match</td><td>Closed search or lowerBound + check</td><td>Target in [lo, hi] / false before lo, true from hi</td><td>O(log n)</td></tr>
<tr><td>First, last, count, insert position, nearest</td><td>lowerBound and upperBound</td><td>Copies of x are [lb, ub)</td><td>O(log n) each</td></tr>
<tr><td>Sorted, then rotated; distinct values</td><td>First i with nums[i] ≤ last, then one run</td><td>Run test is false then true</td><td>O(log n); O(n) with duplicates</td></tr>
<tr><td>Values rise then fall; a peak</td><td>Compare mid with mid + 1</td><td>[lo, hi] holds a peak</td><td>O(log n)</td></tr>
<tr><td>Minimise the maximum, maximise the minimum, smallest speed or capacity</td><td>Binary search on the answer</td><td>Monotone check, O(n) greedy</td><td>O(n log range)</td></tr>
<tr><td>Matrix whose rows continue each other</td><td>Flat ids</td><td>id → (id / cols, id % cols)</td><td>O(log(m·n))</td></tr>
<tr><td>Rows and columns sorted; k-th smallest</td><td>Search on the value</td><td>Staircase count ≤ v</td><td>O((m + n) log range)</td></tr>
<tr><td>Real answer to a tolerance</td><td>Bisection</td><td>lo = mid or hi = mid</td><td>⌈log₂(W/ε)⌉ or 100 steps</td></tr>
<tr><td>"As of", "next after", "nearest" on changing data</td><td>TreeMap / TreeSet</td><td>floor, ceiling, lower, higher</td><td>O(log n) per call</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// first true of a monotone pred on [lo, hi): the one template
while (lo &lt; hi) { int mid = lo + (hi - lo) / 2;
    if (pred(mid)) hi = mid; else lo = mid + 1; }
return lo;                                   // hi if pred is false everywhere

// boundaries
lowerBound: pred = nums[mid] &gt;= x            upperBound: pred = nums[mid] &gt; x
count(x) = ub - lb;  last = ub - 1;  insert at lb;  range [a, b] = ub(b) - lb(a)

// Arrays.binarySearch: r &gt;= 0 found (any copy); else insertion point = -(r + 1) = ~r

// on the answer (minimise); maximise = first failure - 1
long lo = smallestPossible, hi = surelyWorks;
while (lo &lt; hi) { long mid = lo + (hi - lo) / 2;
    if (works(mid)) hi = mid; else lo = mid + 1; }

// reals
for (int step = 0; step &lt; 100; step++) { double mid = lo + (hi - lo) / 2;
    if (ok(mid)) hi = mid; else lo = mid; }</code></pre>
<p><b>Traps</b></p>
<ul>
<li>Never <code>(lo + hi) / 2</code> for large bounds, and never an assignment in the midpoint line: <code>int mid = left = (right - left) / 2;</code> loops.</li>
<li><code>&lt;</code> goes with <code>hi = mid</code>; <code>&lt;=</code> goes with <code>hi = mid - 1</code>; never <code>lo = mid</code> with the round-down midpoint.</li>
<li>Check <code>lo &lt; n</code> before reading <code>nums[lo]</code>; −1 and n mean "none".</li>
<li><code>Arrays.binarySearch</code> returns any copy; a missing key gives −(insertion point) − 1.</li>
<li>Rotated: compare with the last value; one-pass test is <code>nums[lo] &lt;= nums[mid]</code>; peaks start with <code>hi = n - 1</code>.</li>
<li>Answers: monotonicity sentence first; "at most k", never "exactly k"; long sums; ceiling as <code>(p + k - 1) / k</code>.</li>
<li>Matrices: divide by the number of columns. Reals: no <code>+ 1</code>, fixed iterations.</li>
<li>TreeMap and TreeSet return <code>null</code>: do not unbox into an int; <code>headSet(x).size()</code> is O(k).</li>
</ul>`,

  references: [
    { title: "CP-Algorithms: Binary search", url: "https://cp-algorithms.com/num_methods/binary_search.html" },
    { title: "USACO Guide: Binary search", url: "https://usaco.guide/silver/binary-search" },
    { title: "Java SE 21 API: Arrays.binarySearch", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html#binarySearch(int%5B%5D,int)" },
    { title: "Java SE 21 API: TreeMap", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/TreeMap.html" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 3 (sorting and binary search)", url: "https://cses.fi/book/book.pdf" }
  ]
};
