// Module 6 · Two pointers and sliding windows: module-level content. The lessons live in
// m06-l1.js … m06-l6.js next to this file. Lab outputs were recorded with Java 21.0.13 on the
// harness files the build writes to labs/m06/P0209/ (P0209.java and StressP0209.java) and on
// labs/m06/NegativeWindow.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P0209.java
DSA Mastery in Java · P0209 Minimum Size Subarray Sum · suite s1w5daqr
Java 21.0.13.1 · 15 tests

FAIL  #1   visible      3.9 ms  the shortest window is in the middle
      input:    target = 6, nums = [3,1,2,4,1]
      expected: 2
      actual:   0
FAIL  #2   visible      0.1 ms  one element reaches the target
      input:    target = 4, nums = [1,4,4]
      expected: 1
      actual:   0
PASS  #3   visible      0.1 ms  no window reaches the target
...
PASS  #13  perf         0.0 ms  n = 10^5, target 10^9: no window reaches it
FAIL  #14  perf         0.1 ms  n = 10^5, target 5 * 10^6
FAIL  #15  perf         0.1 ms  n = 10^5 ones, target 10^5

12 of 15 tests did not pass.
Paste this line into the course page:
RESULT P0209 s1w5daqr 3/15 001000100000100 1o0iyet`;
const GOOD_RUN = `$ java --source 21 P0209.java
DSA Mastery in Java · P0209 Minimum Size Subarray Sum · suite s1w5daqr
Java 21.0.13.1 · 15 tests

PASS  #1   visible      2.7 ms  the shortest window is in the middle
PASS  #2   visible      0.1 ms  one element reaches the target
PASS  #3   visible      0.1 ms  no window reaches the target
PASS  #4   visible      0.1 ms  the whole array sums to exactly the target
PASS  #5   hidden       0.1 ms  one element equal to the target
PASS  #6   hidden       0.1 ms  a large value lets the window shrink twice
PASS  #7   hidden       0.1 ms  two elements, too small
PASS  #8   hidden       0.1 ms  only the whole array
PASS  #9   hidden       0.0 ms  one large value
PASS  #10  hidden       0.1 ms  equal values
PASS  #11  hidden       0.1 ms  the shortest window is at the end
PASS  #12  hidden       0.1 ms  several windows of the same length
PASS  #13  perf         1.2 ms  n = 10^5, target 10^9: no window reaches it
PASS  #14  perf         1.1 ms  n = 10^5, target 5 * 10^6
PASS  #15  perf         0.3 ms  n = 10^5 ones, target 10^5

All tests passed.
Paste this line into the course page:
RESULT P0209 s1w5daqr 15/15 111111111111111 0tbu71n

$ java --source 21 StressP0209.java 9 400
Stress test P0209 · seed 9 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS P0209 400 seed 9`;
const NEG_RUN = `$ java --source 21 NegativeWindow.java
Window against brute force on 1000 random inputs with values -3..5 (seed 6)
First mismatch, trial 11: target = 4, nums = [0, 1, -2, -1, -2, 4], window 0, brute force 1
window wrong on 115 of 1000 inputs; prefix-sum deque wrong on 0`;

export default {
  id: "m06",

  intro: `<p>Two pointers and sliding windows are two of the most common patterns in coding interviews, and both turn an O(n²) search over pairs or subarrays into one O(n) scan. The skill this module trains is saying <i>why</i> a pointer may move before you write the loop: every move gives something up for good, and the invariant is the sentence that proves nothing useful was lost. It builds on index ownership from lesson 5.1, the hash-map patterns of 5.3, prefix sums from 5.4 and the amortised argument of 3.4. You learn opposite-end pointers on sorted data with the elimination argument (lesson 6.1); same-direction scans, the three-region Dutch flag partition, palindromes and trapping rain water (6.2); fixed-size windows with running sums and count arrays (6.3); variable windows with the valid-window invariant, expand then shrink, and why the scan is amortised O(n) (6.4); counting windows and "exactly K" as atMost(K) − atMost(K − 1) (6.5); and when windows fail, so that prefix sums with a hash map or a monotonic deque take over, and when a problem becomes a window once you look at what is kept (6.6).</p>
<p>Three practice sessions follow the lessons: <a href="#/problem/P0015">3Sum</a> after 6.2, <a href="#/problem/P0209">Minimum Size Subarray Sum</a> after 6.4, and a final session with an unnamed problem where two pointers, a window and prefix sums all look plausible. In that last session you write your justification before any code, in four lines: the technique, the cue in the statement that chose it, why it is correct and why the other two are not, and its cost. The habit is the point of the session: in an interview, those four lines are what you say before you start typing. The lab runs Minimum Size Subarray Sum end to end on your machine and then breaks the window on purpose with negative numbers.</p>`,

  objectives: [
    "Recognise from a statement and its constraints whether opposite-end pointers, a same-direction scan, a fixed window, a variable window, a counting window or prefix sums fit, and write a four-line justification for the choice before coding.",
    "State the invariant of each scan as a code comment and argue correctness with it: the elimination argument for opposite ends, the three regions of the Dutch flag, and the valid-window invariant for windows.",
    "Write from a blank editor, in Java 21, the pair walk on sorted data, the three-way partition, the fixed window, the longest and shortest variable windows, and atMost-based counting.",
    "Derive O(n) for every scan with the argument that each pointer moves at most n times, and name the cost of each Java call used (int[26] against HashMap, Arrays.equals, ArrayDeque).",
    "Count subarrays with exactly K of something as atMost(K) − atMost(K − 1), adding right − left + 1 per step.",
    "Explain why negative values break a sliding window, switch to prefix sums with a hash map or a monotonic deque, and turn a problem about removing from both ends into a window over the kept block."
  ],

  quiz: [
    { type: "single", q: "Why is the opposite-end pair walk on a sorted array of length n O(n)?",
      options: [
        { t: "Each step moves exactly one pointer inwards, so right − left falls by 1 per step from n − 1", ok: true, why: "At most n − 1 steps, each O(1), and the elimination argument proves that the skipped pairs cannot be the answer." },
        { t: "Sorting makes every comparison O(1)", ok: false, why: "Comparisons of two ints are O(1) anyway; sorting makes the elimination argument true, not the comparison cheaper." },
        { t: "It skips duplicate values, so it never sees more than the distinct values", ok: false, why: "Duplicate skipping is for listing distinct answers; the bound comes from the pointers moving inwards." },
        { t: "It uses binary search to place the second pointer", ok: false, why: "That would be the O(n log n) alternative; the walk uses no binary search." }
      ] },
    { type: "multi", q: "Which of these are solved correctly by opposite-end pointers in the stated time?",
      options: [
        { t: "Two Sum II on an already sorted array, returning 1-based positions, in O(n)", ok: true, why: "The sorted order makes every elimination safe." },
        { t: "3Sum, listing distinct triples, in O(n²) after one sort", ok: true, why: "Fix the first value, walk the rest, and skip copies after use." },
        { t: "Two Sum (LeetCode 1) returning original indices, after sorting the values alone", ok: false, why: "Sorting the values loses their positions; sort (value, index) pairs or use a hash map." },
        { t: "Squares of a Sorted Array in O(n), filling the output from the back", ok: true, why: "The largest square is at one of the two ends, so each step finishes one end." },
        { t: "Longest Substring Without Repeating Characters", ok: false, why: "That is a contiguous substring with a rule: a variable window, whose pointers both move forwards." }
      ] },
    { type: "short", q: "The container walk of lesson 6.1 runs on height = [2, 4, 1, 5, 3]. What does it return?",
      answers: ["9"], why: "(0, 4) holds 8, then the shorter left line goes; (1, 4) holds 3 × 3 = 9; (1, 3) holds 8; (2, 3) holds 1. Best 9, the second input of the lesson's trace table." },
    { type: "order", q: "Order the four regions of the array during the Dutch flag partition, from index 0 to n − 1.",
      items: ["0s: [0, low)", "1s: [low, mid)", "not examined yet: [mid, high]", "2s: (high, n − 1]"],
      why: "low and high bound the finished 0s and 2s, mid marks the next value to examine, and the loop runs while mid <= high, until the unexamined region is empty." },
    { type: "single", q: "Valid Palindrome II (one deletion allowed): the first mismatch is s[i] != s[j]. What do you check?",
      options: [
        { t: "Whether s[i + 1..j] or s[i..j − 1] is a palindrome", ok: true, why: "Everything outside [i, j] already matches, so the deleted character must be s[i] or s[j]; two plain checks decide it in O(n)." },
        { t: "Whether s[i + 1..j] is a palindrome, deleting on the left only", ok: false, why: "Some strings need the right character deleted instead, so one side alone gives wrong answers." },
        { t: "Every string with one character deleted", ok: false, why: "Correct but O(n²): n deletions, each checked in O(n)." },
        { t: "Skip both s[i] and s[j] and continue", ok: false, why: "That deletes two characters, which the contract does not allow." }
      ] },
    { type: "match", q: "Match each statement with the technique it points to.",
      pairs: [
        ["Sorted array, a pair with a target sum, O(1) extra space", "Opposite-end pointers"],
        ["Group the 0s, 1s and 2s in place in one pass", "Three-way partition"],
        ["Every candidate has length k; find the best sum", "Fixed-size window"],
        ["Longest substring with at most k distinct letters", "Variable window, longest valid"],
        ["Count subarrays with exactly K odd numbers", "atMost(K) − atMost(K − 1)"],
        ["Count subarrays with sum k when values may be negative", "Prefix sums with a hash map"]
      ],
      why: "Sorted pairs eliminate from the ends; a few kinds of value get regions; equal-length candidates slide; a rule that shrinking repairs gives a longest window; exact counts split into two at-most counts; negative values call for prefix sums." },
    { type: "single", q: "Find All Anagrams with m = |p|, in the single-loop shape. At which step right is the first full window checked?",
      options: [
        { t: "right = m − 1", ok: true, why: "The window [right − m + 1, right] first has m letters when right = m − 1, and its start is 0." },
        { t: "right = m", ok: false, why: "That skips the window that starts at index 0." },
        { t: "right = 0", ok: false, why: "The window holds one letter there, unless m = 1." }
      ] },
    { type: "multi", q: "Which summaries can a fixed window update in O(1) when one element enters and one leaves?",
      options: [
        { t: "A running sum", ok: true, why: "Add the entering value, subtract the leaving one." },
        { t: "An int[26] array of letter counts", ok: true, why: "Increment one slot, decrement another." },
        { t: "The number of letters whose counts match a pattern's", ok: true, why: "Only the two letters that changed can change it, so adjust it for those two." },
        { t: "The maximum value in the window", ok: false, why: "When the maximum leaves, one number cannot tell you the next one; that needs a monotonic deque." }
      ] },
    { type: "short", q: "What does Longest Substring Without Repeating Characters return for \"abba\"?",
      answers: ["2"], why: "\"ab\" and \"ba\" have length 2; \"abb\" and \"bba\" repeat a letter. A version that jumps left back to an old copy of a reports 3 (P0003#w2)." },
    { type: "single", q: "On a year of 100 000 days, the shrink loop inside the for loop ran 99 837 times in total. What does that say about the cost?",
      options: [
        { t: "left can move at most n times over the whole run, so the scan is O(n) whatever the data", ok: true, why: "left only moves forwards and never passes right + 1; the total of the inner loop is bounded by n, not by n per step." },
        { t: "The data happened to be kind; on other data the scan can be O(n²)", ok: false, why: "The bound holds for every input: the inner loop's total can never exceed n." },
        { t: "The inner loop costs O(log n) per step on average", ok: false, why: "The amortised cost per step of right is O(1): at most n shrinks spread over n steps." }
      ] },
    { type: "order", q: "Put one step of a shortest-valid window (for example, at least k AC coaches) in order.",
      items: [
        "Add the element at right to the state",
        "Test whether the window is valid",
        "Record right − left + 1",
        "Remove the element at left from the state and move left",
        "Test again, and repeat the last two steps while the window is still valid"
      ],
      why: "A shortest question records inside the loop, while the window is valid, before each shrink; after the loop the window has just become invalid." },
    { type: "short", q: "For one list of bookings, atMost(2) = 14 and atMost(1) = 7. How many subarrays have exactly 2 distinct destinations?",
      answers: ["7"], why: "exactly(2) = atMost(2) − atMost(1) = 14 − 7 = 7, as DestinationMix.java confirms against a brute force." },
    { type: "single", q: "Binary Subarrays With Sum, nums = [0, 0], goal = 0. A window shrinks while its sum is above the goal and adds 1 whenever the sum equals the goal. Why does it report 2 instead of 3?",
      options: [
        { t: "For a fixed right, several starts give the sum 0, and adding 1 per end counts only one of them", ok: true, why: "At right = 1 both [0, 0] and the second [0] qualify. atMost(goal) − atMost(goal − 1) counts every start (P0930#w2 is this version)." },
        { t: "The window never examines the second 0", ok: false, why: "It does: at right = 1 the sum is 0 and it adds 1, but two subarrays end there." },
        { t: "The sum overflows", ok: false, why: "The values are 0; the error is in how many starts are counted." }
      ] },
    { type: "multi", q: "Values may be negative. Which approaches are correct?",
      options: [
        { t: "Count subarrays with sum exactly k: prefix sums with a hash map", ok: true, why: "The lookup of sum − k does not depend on the signs." },
        { t: "Shortest subarray with sum at least k: prefix sums with a monotonic deque of starts", ok: true, why: "That is LeetCode 862's method, O(n)." },
        { t: "Longest subarray with sum at most k: a variable window that shrinks while the sum is above k", ok: false, why: "Dropping a negative value raises the sum, so the shrink step is not a safe, final decision." },
        { t: "Largest sum of k consecutive values: a fixed window with a running sum", ok: true, why: "A fixed window visits every window of length k, so the signs do not matter." }
      ] },
    { type: "single", q: "Minimum Operations to Reduce X to Zero removes elements from the two ends. Which observation turns it into a sliding window?",
      options: [
        { t: "The removed elements are a prefix and a suffix, so the kept part is one contiguous block whose sum is total − x", ok: true, why: "Fewer removals means a longer block, and with positive values the longest block with that sum is a variable window." },
        { t: "Always remove the larger of the two ends", ok: false, why: "That greedy fails: on [1, 3, 2] with x = 4 it takes the 2 and cannot finish (P1658#w1)." },
        { t: "Sort the array first so that the ends hold the largest values", ok: false, why: "Sorting changes which elements are at the ends, so it changes the problem." }
      ] }
  ],

  lab: {
    title: "Minimum Size Subarray Sum end to end, then break the window with negative numbers",
    problem: "P0209",
    files: ["labs/m06/NegativeWindow.java"],
    goal: `<p>Run the course harness for <a href="#/problem/P0209">Minimum Size Subarray Sum</a> (LeetCode 209, the problem of practice session 2) from the empty stub to a verified RESULT line and a passing stress test. Then investigate the contract's quiet assumption: run the same window on inputs with negative values against a brute force, trace the first failure by hand, and name the sentence of the invariant that broke. Do this lab after practice session 2, with your own solution.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>P0209.java</code> and <code>StressP0209.java</code> with the buttons on this page, and <code>NegativeWindow.java</code> from the starter files, into one empty folder. The downloads contain your saved draft of P0209 if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m06/P0209/</code>, and <code>NegativeWindow.java</code> is in <code>labs/m06/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, before any code of yours is in it:</p><pre><code class="language-bash">java --source 21 P0209.java</code></pre><p>12 of the 15 tests fail, but 3 pass, because the stub returns 0 and 0 is the right answer when no window reaches the target. Remember this when you judge your own tests: a test that the empty stub passes cannot separate a right solution from a wrong one.</p>`,
      `<p>Before running your code, write down the expected answers of the four visible tests: target 6 with <code>[3, 1, 2, 4, 1]</code> gives 2; target 4 with <code>[1, 4, 4]</code> gives 1; target 11 with <code>[1, 1, 1, 1, 1]</code> gives 0; target 5 with <code>[2, 3]</code> gives 2.</p>`,
      `<p>Replace the stub's <code>class Solution</code> in both files with your solution from practice session 2 (keep the class name and <code>public int minSubArrayLen(int target, int[] nums)</code>). Run both commands and compare with the expected output, then paste the RESULT line into the "Run it locally" box on the P0209 page:</p><pre><code class="language-bash">java --source 21 P0209.java
java --source 21 StressP0209.java 9 400</code></pre>`,
      `<p>Investigation, prediction first. <code>NegativeWindow.java</code> runs the window from lesson 6.4 on 1 000 small random arrays with values from −3 to 5, which 209's contract forbids, and compares it with a brute force and with the prefix-sum deque of lesson 6.6. Before running it, write down your prediction: will the window be wrong, and if it is, will it report windows that are too long, too short, or none at all? Then run it:</p><pre><code class="language-bash">java --source 21 NegativeWindow.java</code></pre>`,
      `<p>Trace the first mismatch by hand: target 4 and <code>nums = [0, 1, -2, -1, -2, 4]</code>. Write one row of (right, left, sum) after each step of the window. Find the first state where the window can no longer report the answer, and name the assumption from lesson 6.4 that failed. Then trace the deque on the same input and see which start it keeps for the end at index 6 of the prefix array.</p>`,
      `<p>Optional: replace the body of <code>window</code> in <code>NegativeWindow.java</code> with your own <code>minSubArrayLen</code> body and run two other seeds. With the course's window, seed 11 is wrong on 127 of 1 000 inputs and seed 12 on 112, and the deque is wrong on none; yours should fail in the same way.</p><pre><code class="language-bash">java --source 21 NegativeWindow.java 11 1000
java --source 21 NegativeWindow.java 12 1000</code></pre>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines and the counts must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct window:</p>
${term(GOOD_RUN)}
<p>Step 5, the investigation:</p>
${term(NEG_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P0209 s1w5daqr 15/15 111111111111111 0tbu71n</code>, and the stress test with <code>STRESS PASS P0209 400 seed 9</code>; pasting the RESULT line on the P0209 page records the attempt as passed locally. <code>NegativeWindow</code> must report trial 11 as the first mismatch and <code>window wrong on 115 of 1000 inputs; prefix-sum deque wrong on 0</code>. In your trace for step 6 the window's sum goes 0, 1, −1, −2, −4, 0: it never reaches 4, so the window never shrinks, and at right = 5 it still holds the negative values while <code>[4]</code> alone is the answer. The assumption that failed is "if [left, right] is invalid, every window that ends at right and starts later is invalid too", which needs non-negative values. The deque gets it right: when the last prefix sum (0, at index 6) arrives, it holds only start 5, whose prefix sum −4 is the smallest, and records 6 − 5 = 1.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it, and check again with java -version." },
      { problem: "error: compilation failed (for example P0209.java:630: error: ';' expected), or every test says threw NoSuchMethodException: No method minSubArrayLen taking 2 arguments in class Solution", fix: "The line number counts from the top of the whole file, so scroll to your class at the bottom. For NoSuchMethodException, keep class Solution and the exact signature public int minSubArrayLen(int target, int[] nums), with target first." },
      { problem: "Tests 13 and 15 report TLE (stopped after 500 ms and after 1000 ms), and the RESULT line reads 13/15 111111111111010.", fix: "Your solution restarts from every start, O(n²): about 5 · 10⁹ steps on the 10⁵ ones of test 15. Keep one window: expand on the right, record and shrink while the sum is at least the target. Each index enters and leaves once." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep the folder: <code>NegativeWindow.java</code> is a small template for testing any method outside its contract against a brute force.</p>`,
    reflection: "The window passed all 15 harness tests and 400 stress inputs, yet it was wrong on 115 of 1 000 inputs with negative values. Which sentence of its invariant depends on the contract's \"positive integers\", and which item of your edge-case checklist would have made you ask about it before coding?"
  },

  summary: `<p><b>Opposite ends (6.1).</b> On sorted data, compare the two ends; one comparison proves one end cannot be in any answer (the elimination argument), so it goes. Invariant: every pair with an index outside [left, right] is ruled out. Pair sum: too small, <code>left++</code>; too large, <code>right--</code>. Container: drop the shorter line. 3Sum: sort, fix the first value, walk the rest, skip copies after use: O(n²). The walk is at most n − 1 steps, O(n) time, O(1) space, plus O(n log n) to sort.</p>
<p><b>Same direction and partitions (6.2).</b> Fast and slow: <code>a[0..write)</code> holds the kept values of <code>a[0..read)</code> in order. Dutch flag: [0, low) 0s, [low, mid) 1s, [mid, high] unexamined, (high, n − 1] 2s; a 2 swapped with high does not move mid; loop while <code>mid &lt;= high</code>. Palindromes: converging pointers that skip; one deletion means two range checks. Trapping rain water: water above a bar is min(left wall, right wall) − height; prefix maxima in O(n) space or two pointers that settle the lower end in O(1).</p>
<p><b>Fixed windows (6.3).</b> <code>nums[right]</code> enters, <code>nums[right − k]</code> leaves once right ≥ k, and from right = k − 1 the window is full; record the start <code>right − k + 1</code>. Summaries: a sum, a count, an <code>int[26]</code> (anagrams: <code>Arrays.equals</code> or a matches counter). Works with any signs. Not for the window maximum.</p>
<p><b>Variable windows (6.4).</b> Validity must be monotone. Longest: expand, shrink while invalid, record. Shortest: expand, record and shrink while valid. left only moves forwards, so at most 2n moves: O(n) amortised.</p>
<p><b>Counting windows (6.5).</b> For an at-most rule, each right adds <code>right − left + 1</code>; exactly(K) = atMost(K) − atMost(K − 1), with atMost(−1) = 0 and a <code>long</code> counter.</p>
<p><b>When windows fail (6.6).</b> Negative values make shrinking unsafe. Exact sums: prefix sums with a hash map. Shortest sum of at least k: prefix sums with a monotonic deque (862). Removals from both ends: look at the kept block (1423, 1658). <b>Before coding, say in four lines:</b> the technique, the cue, why it is correct and why the look-alikes are not, and the cost.</p>`,

  cheatsheet: `<p><b>Choosing the technique</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Technique</th><th>Invariant</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Sorted (or sortable), a pair or triple with a target, O(1) space</td><td>Opposite-end pointers</td><td>Pairs outside [left, right] are ruled out</td><td>O(n) after an O(n log n) sort; 3Sum O(n²)</td></tr>
<tr><td>Group two or three kinds in place, one pass</td><td>Partition (Dutch flag)</td><td>[0, low) · [low, mid) · [mid, high] unknown · (high, n − 1]</td><td>O(n), O(1)</td></tr>
<tr><td>Remove or keep in place, order preserved</td><td>Fast/slow scan</td><td>a[0..write) = kept values of a[0..read)</td><td>O(n), O(1)</td></tr>
<tr><td>Every candidate has length k (or |p|)</td><td>Fixed window</td><td>State covers exactly nums[right − k + 1..right]</td><td>O(n); O(26n) with Arrays.equals</td></tr>
<tr><td>Longest or shortest stretch with a monotone rule, values ≥ 0</td><td>Variable window</td><td>After shrinking, [left, right] is valid and left is minimal</td><td>O(n) amortised</td></tr>
<tr><td>Count stretches with exactly K of something</td><td>atMost(K) − atMost(K − 1)</td><td>Valid starts for right are [left, right]</td><td>Two O(n) passes</td></tr>
<tr><td>Exact sum, negatives allowed</td><td>Prefix sums + hash map</td><td>The map holds the prefixes before j</td><td>O(n) expected, O(n) space</td></tr>
<tr><td>Shortest sum ≥ k, negatives allowed</td><td>Prefix sums + monotonic deque</td><td>Starts with increasing prefix sums</td><td>O(n), O(n) space</td></tr>
<tr><td>Remove from both ends to reach a total</td><td>Window over the kept block</td><td>Kept block sums to total − x</td><td>O(n)</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// opposite ends (sorted)
while (left &lt; right) { long s = (long) a[left] + a[right];
    if (s == t) return ...; if (s &lt; t) left++; else right--; }

// Dutch flag
while (mid &lt;= high) { if (a[mid] == 0) swap(a, low++, mid++);
    else if (a[mid] == 1) mid++; else swap(a, mid, high--); }

// fixed window of size k
for (int r = 0; r &lt; n; r++) { add(a[r]); if (r &gt;= k) remove(a[r - k]);
    if (r &gt;= k - 1) check(r - k + 1); }

// longest valid                          // shortest valid
for (r...) { add(a[r]);                   for (r...) { add(a[r]);
  while (!valid()) remove(a[l++]);          while (valid()) { best = min(best, r - l + 1);
  best = max(best, r - l + 1); }                              remove(a[l++]); } }

// counting: atMost(k), then exactly(k) = atMost(k) - atMost(k - 1)
if (k &lt; 0) return 0; ... while (!valid()) remove(a[l++]); count += r - l + 1;</code></pre>
<p><b>Traps</b></p>
<ul>
<li><code>left &lt; right</code> for pairs; <code>mid &lt;= high</code> for the flag; a 2 from high leaves mid where it is.</li>
<li>Width is <code>right − left</code>; a fixed window's start is <code>right − k + 1</code>; count <code>right − left + 1</code> per step.</li>
<li>Shrink with <code>while</code>, not <code>if</code>; record after the loop (longest) or inside it (shortest).</li>
<li>Remove <code>a[left]</code> from the state before <code>left++</code>; remove map keys whose count reaches 0.</li>
<li><code>int[26]</code> only for lower-case letters; <code>int[128]</code> for ASCII; <code>long</code> for sums, products of counts and subarray counts.</li>
<li>Negative values: no variable window on sums. Fixed windows are still fine.</li>
</ul>
<p><b>The four-line justification (practice session 3)</b></p>
<p>Technique · the cue that chose it · why it is correct and why the look-alikes fail · time and space.</p>`,

  references: [
    { title: "USACO Guide: Two Pointers", url: "https://usaco.guide/silver/two-pointers" },
    { title: "USACO Guide: Sliding Window", url: "https://usaco.guide/gold/sliding-window" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 8 (two pointers, sliding windows, amortised analysis)", url: "https://cses.fi/book/book.pdf" },
    { title: "CP-Algorithms: Minimum stack / minimum queue", url: "https://cp-algorithms.com/data_structures/stack_queue_modification.html" },
    { title: "Java SE 21 API: ArrayDeque", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayDeque.html" }
  ]
};
