// Module 3 · Complexity you can derive: module-level content. The lessons live in m03-l1.js …
// m03-l4.js next to this file. The lab is the module's practice session (m03-p1): ten snippets
// (practice/examples/m03-p1/S01 … S10, timings recorded in practice/examples/m03-p1/timings.txt
// on the course machine) and Find the Duplicate Number (P0287) run end to end with the harness
// that the build writes to labs/m03/P0287/. All outputs below come from real runs with Java
// 21.0.13.1 on 24 December 2026. SNIPPETS repeats the snippet methods exactly as they are in the
// files, so that the derivation can be done on a phone; keep the two in step.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const SNIPPETS = [
  { file: "S01OnePass.java", what: "add up the passengers of n trains", sizes: "n = 1 000 000 to 16 000 000, doubling", code: "static long totalPassengers(int[] passengers) {\n    long total = 0;\n    for (int p : passengers) total += p;\n    return total;\n}" },
  { file: "S02AllPairs.java", what: "count the pairs of trains that leave at the same minute", sizes: "n = 2 000 to 32 000, doubling", code: "static long sameMinutePairs(int[] minute) {\n    long pairs = 0;\n    for (int i = 0; i < minute.length; i++)\n        for (int j = i + 1; j < minute.length; j++)\n            if (minute[i] == minute[j]) pairs++;\n    return pairs;\n}" },
  { file: "S03ViaStation.java", what: "shortest travel times between all pairs of n stations, changing anywhere", sizes: "n = 125 to 1 000, doubling", code: "static long allPairsTimes(int[][] direct) {\n    int n = direct.length;\n    int[][] t = new int[n][];\n    for (int i = 0; i < n; i++) t[i] = direct[i].clone();\n    for (int via = 0; via < n; via++)\n        for (int i = 0; i < n; i++)\n            for (int j = 0; j < n; j++)\n                if (t[i][via] + t[via][j] < t[i][j]) t[i][j] = t[i][via] + t[via][j];\n    return t[0][n - 1];\n}" },
  { file: "S04Strides.java", what: "for every stride s, add up the passengers of trains 0, s, 2s, ...", sizes: "n = 500 000 to 8 000 000, doubling", code: "static long strideSamples(int[] passengers) {\n    int n = passengers.length;\n    long total = 0;\n    for (int s = 1; s <= n; s++)\n        for (int i = 0; i < n; i += s)\n            total += passengers[i];\n    return total;\n}" },
  { file: "S05SortThenScan.java", what: "count bookings that share a seat number: sort a copy, compare neighbours", sizes: "n = 250 000 to 4 000 000, doubling", code: "static long sharedSeats(int[] seat) {\n    int[] sorted = seat.clone();\n    Arrays.sort(sorted);\n    long shared = 0;\n    for (int i = 1; i < sorted.length; i++)\n        if (sorted[i] == sorted[i - 1]) shared++;\n    return shared;\n}" },
  { file: "S06StringConcat.java", what: "join n platform codes into one String with +=", sizes: "n = 5 000 to 80 000, doubling", code: "static long joinCodes(char[] platform) {\n    String codes = \"\";\n    for (char c : platform) codes += c;\n    return codes.length();\n}" },
  { file: "S07Builder.java", what: "join n platform codes with a StringBuilder", sizes: "n = 1 000 000 to 16 000 000, doubling", code: "static long joinCodes(char[] platform) {\n    StringBuilder codes = new StringBuilder();\n    for (char c : platform) codes.append(c);\n    return codes.toString().length();\n}" },
  { file: "S08RemoveFront.java", what: "serve a waitlist of n passengers from the front of an ArrayList", sizes: "n = 10 000 to 160 000, doubling", code: "static long serveWaitlist(List<Integer> waitlist) {\n    long served = 0;\n    while (!waitlist.isEmpty()) served += waitlist.remove(0);\n    return served;\n}" },
  { file: "S09PlainRecursion.java", what: "count the ways to cover n stops with tickets for 1 or 2 stops", sizes: "n = 30 to 38, in steps of 2", code: "static long ways(int n) {\n    if (n <= 1) return 1;\n    return ways(n - 1) + ways(n - 2);\n}" },
  { file: "S10NextBusier.java", what: "for every train, find the next train with more passengers", sizes: "n = 250 000 to 4 000 000, doubling", code: "static int[] nextBusier(int[] passengers) {\n    int[] next = new int[passengers.length];\n    Arrays.fill(next, -1);\n    Deque<Integer> waiting = new ArrayDeque<>();\n    for (int i = 0; i < passengers.length; i++) {\n        while (!waiting.isEmpty() && passengers[waiting.peek()] < passengers[i])\n            next[waiting.pop()] = i;\n        waiting.push(i);\n    }\n    return next;\n}" }
];

// Recorded on the course machine (practice/examples/m03-p1/timings.txt): every "x previous" ratio,
// next to the derivation and the ratio it predicts.
const RECORDED = [
  ["S01", "Θ(n): one addition per train", "×2", "1.99, 2.04, 2.24, 3.82"],
  ["S02", "Θ(n²): n(n − 1)/2 comparisons", "×4", "3.61, 4.07, 3.82, 4.31"],
  ["S03", "Θ(n³): n³ updates", "×8", "6.11, 6.16, 6.88"],
  ["S04", "Θ(n log n): n/1 + n/2 + … + n/n", "a little over ×2", "2.82, 2.61, 2.46, 2.86"],
  ["S05", "Θ(n log n): the sort, then one pass", "a little over ×2", "2.00, 2.18, 2.12, 2.11"],
  ["S06", "Θ(n²): 1 + 2 + … + n characters copied", "×4", "3.15, 3.52, 3.92, 4.37"],
  ["S07", "Θ(n): amortised O(1) appends", "×2", "2.07, 1.98, 2.14, 1.96"],
  ["S08", "Θ(n²): each remove(0) shifts the rest", "×4", "7.63, 4.86, 4.12, 4.19"],
  ["S09", "Θ(φⁿ) with φ ≈ 1.618", "about ×2.62 per +2", "2.62, 2.67, 2.57, 2.59"],
  ["S10", "Θ(n): each index pushed once, popped at most once", "×2", "2.00, 2.13, 1.88, 2.05"]
];

const S02_RUN = `$ java --source 21 S02AllPairs.java
S02 count the pairs of trains that leave at the same minute
Java 21.0.13.1 on Intel(R) Xeon(R) Platinum 8488C, 8 logical CPUs, Linux
           n    ms per call   x previous
       2,000          0.540
       4,000           1.95        x3.61
       8,000           7.93        x4.07
      16,000           30.3        x3.82
      32,000            130        x4.31`;
const S01_RUN = `$ java --source 21 S01OnePass.java
S01 add up the passengers of n trains
Java 21.0.13.1 on Intel(R) Xeon(R) Platinum 8488C, 8 logical CPUs, Linux
           n    ms per call   x previous
   1,000,000          0.128
   2,000,000          0.255        x1.99
   4,000,000          0.521        x2.04
   8,000,000           1.17        x2.24
  16,000,000           4.46        x3.82`;
const STUB_RUN = `$ java --source 21 P0287.java
DSA Mastery in Java · P0287 Find the Duplicate Number · suite s13oaugs
Java 21.0.13.1 · 15 tests

FAIL  #1   visible      1.3 ms  the smallest input, n = 1
      input:    nums = [1,1]
      expected: 1
      actual:   0
...
FAIL  #15  perf         0.1 ms  n = 100 000, the walk visits every index (tail n/2, cycle n/2 + 1)

15 of 15 tests did not pass.
Paste this line into the course page:
RESULT P0287 s13oaugs 0/15 000000000000000 11r7ce6`;
const GOOD_RUN = `$ java --source 21 P0287.java
DSA Mastery in Java · P0287 Find the Duplicate Number · suite s13oaugs
Java 21.0.13.1 · 15 tests

PASS  #1   visible      1.4 ms  the smallest input, n = 1
PASS  #2   visible      0.1 ms  one value twice
PASS  #3   visible      0.1 ms  the repeated value three times, 1 missing
PASS  #4   visible      0.1 ms  the pointers first meet at 1, not at the answer
PASS  #5   hidden       0.1 ms  one value fills the array
PASS  #6   hidden       0.1 ms  the repeated pair at the end
PASS  #7   hidden       0.0 ms  the value 1 three times
PASS  #8   hidden       0.0 ms  unsorted, n = 2
PASS  #9   hidden       0.0 ms  descending, then the largest again
PASS  #10  hidden       0.0 ms  a long tail into a cycle of one index
PASS  #11  hidden       0.0 ms  a tail of one step into a long cycle
PASS  #12  hidden       0.1 ms  the largest value repeated
PASS  #13  perf         2.0 ms  n = 100 000, the repeated pair in the last two places
PASS  #14  perf         0.1 ms  n = 100 000, one value fills half of the array
PASS  #15  perf         1.4 ms  n = 100 000, the walk visits every index (tail n/2, cycle n/2 + 1)

All tests passed.
Paste this line into the course page:
RESULT P0287 s13oaugs 15/15 111111111111111 06ff0of

$ java --source 21 StressP0287.java 13 400
Stress test P0287 · seed 13 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS P0287 400 seed 13`;
const PAIRS_RUN = `$ java --source 21 P0287.java
...
PASS  #12  hidden       0.0 ms  the largest value repeated
TLE   #13  perf       300.3 ms  n = 100 000, the repeated pair in the last two places
      stopped after 300 ms (time limit)
PASS  #14  perf         0.3 ms  n = 100 000, one value fills half of the array
PASS  #15  perf       160.3 ms  n = 100 000, the walk visits every index (tail n/2, cycle n/2 + 1)

1 of 15 tests did not pass.
Paste this line into the course page:
RESULT P0287 s13oaugs 14/15 111111111111011 1943wfk`;
const PAIRS = `class Solution {
    public int findDuplicate(int[] nums) {
        for (int i = 0; i < nums.length; i++) {
            for (int j = i + 1; j < nums.length; j++) {
                if (nums[i] == nums[j]) return nums[i];
            }
        }
        return -1;
    }
}`;

export default {
  id: "m03",

  intro: `<p>Complexity is a tool for choosing an approach before you write it, not a label you add at the end. This module teaches you to derive costs instead of recalling them: count the steps of loops, including the ones hidden in library calls, and keep the term that grows fastest (lesson 3.1); turn a constraint line into a target complexity with the table and the rule of thumb of about 10⁸ simple steps per second, and read the value ranges for <code>long</code> and modulo hints (3.2); solve the recurrences of recursive methods with recursion trees and a lite master theorem, and cost memoised recursion as states times transitions (3.3); and prove that a doubling array, a monotonic stack and a two-pointer scan are linear overall, while counting the space that recursion frames, hidden copies and the output take (3.4).</p>
<p>It builds on the tracing habit of M1 and the collection costs of lesson 2.4, and every later problem page uses its constraints table. Each claim about Java speed in this module comes from a real run on the course machine, and the practice session asks you to repeat the runs on your own laptop: derive the cost of ten short snippets, predict how each one's time grows as n doubles, compare with recorded timings, and then solve <a href="#/problem/P0287">Find the Duplicate Number</a>, a problem whose constraints choose the method for you. That session is this module's lab.</p>`,

  objectives: [
    "Count the basic steps of a loop nest, including inner bounds that depend on outer variables and the loops hidden in Java library calls, and give the tight bound in O, Ω or Θ for the best, worst and average case.",
    "Turn a constraint line into a target complexity with the constraints table and the rule of thumb of about 10⁸ simple operations per second, and choose int or long and the modulo handling from the value ranges.",
    "Write the recurrence of a recursive method, solve it with a recursion tree or the lite master theorem, and cost a memoised recursion as states times transitions.",
    "Show with the aggregate and the potential method that n appends to a doubling array cost O(n), and explain why a monotonic stack and a two-pointer scan are O(n) overall.",
    "Count the space of a solution: recursion depth against Java's default stack, hidden copies (substring, +=, clone, slices) and the size of the output.",
    "Predict how a snippet's running time grows when n doubles, measure it, and explain any gap between prediction and measurement (cache, JIT warm-up, lower-order terms)."
  ],

  quiz: [
    { type: "single", q: "How many times does body() run?  for (int i = 0; i < n; i++) for (int j = 0; j < i; j++) body();",
      options: [
        { t: "n²", ok: false, why: "That multiplies the loop bounds, but the inner loop runs i times in round i, not n times." },
        { t: "n(n − 1)/2", ok: true, why: "0 + 1 + 2 + … + (n − 1) = n(n − 1)/2, which is Θ(n²)." },
        { t: "n(n + 1)/2", ok: false, why: "That is 1 + 2 + … + n, which would need j ≤ i. Here round i runs j = 0 … i − 1." },
        { t: "n log n", ok: false, why: "Nothing halves or doubles; the inner bound grows by one per round, so the sum is quadratic." }
      ] },
    { type: "multi", q: "A method scans an array of n values and returns as soon as it finds a negative one. Which statements are true?",
      options: [
        { t: "Its best case is Θ(1)", ok: true, why: "If the first value is negative, it returns after one check." },
        { t: "Its worst case is Θ(n)", ok: true, why: "With no negative value it checks all n." },
        { t: "Because its best case is Θ(1), the method is O(1)", ok: false, why: "O(1) would need a constant bound for every input. The best case is one input; the worst case is n checks." },
        { t: "It is O(n) for every input", ok: true, why: "No input makes it check more than n values, so n is an upper bound on every case." }
      ] },
    { type: "short", q: "What is the tight bound of: for (int s = 1; s <= n; s++) for (int i = 0; i < n; i += s) step();",
      answers: ["Θ(n log n)", "O(n log n)", "n log n", "nlogn", "theta(n log n)", "Θ(n ln n)", "n ln n"], why: "Stride s visits about n/s positions, so the total is n(1 + 1/2 + … + 1/n), and the harmonic sum grows like ln n. The counting example showed ×2.15 per doubling, a little more than 2." },
    { type: "match", q: "Match each constraint with the most expensive class it usually allows in about a second.",
      pairs: [["n ≤ 10", "O(n!)"], ["n ≤ 20", "O(2ⁿ · n)"], ["n ≤ 500", "O(n³)"], ["n ≤ 5 000", "O(n²)"], ["n ≤ 10⁶", "O(n log n)"], ["a single value up to 10¹⁸", "O(log n)"]],
      why: "Each row divides a budget of about 10⁸ operations by the growth of the class: 10! ≈ 3.6·10⁶, 2²⁰ · 20 ≈ 2·10⁷, 500³ = 1.25·10⁸, 5000² = 2.5·10⁷, 10⁶ · 20 = 2·10⁷, and log₂ 10¹⁸ ≈ 60." },
    { type: "single", q: "n ≤ 10⁵ amounts, each between 1 and 10⁹, and you need their total. Which type holds the total?",
      options: [
        { t: "int, because every amount fits in an int", ok: false, why: "The total can reach 10¹⁴, about 47 000 times Integer.MAX_VALUE, and an int would wrap round silently." },
        { t: "long, because the total can reach 10¹⁴", ok: true, why: "A long holds values up to about 9.2·10¹⁸, so 10¹⁴ is far inside its range." },
        { t: "BigInteger, because 10⁵ × 10⁹ is too large for a long", ok: false, why: "10¹⁴ fits in a long with room to spare; BigInteger would be correct but slower and unnecessary." },
        { t: "int, with Math.addExact to be safe", ok: false, why: "addExact throws ArithmeticException on overflow, which is useful in tests, but it does not make the sum fit." }
      ] },
    { type: "single", q: "On the course machine a tight loop did about 4·10⁹ additions per second, while boxed HashMap lookups ran at about 3·10⁷ per second. What does this mean for the rule of thumb of 10⁸ simple operations per second?",
      options: [
        { t: "The rule is wrong: Java does 4·10⁹ operations per second", ok: false, why: "Only the simplest steps on data already in the cache run that fast; real solutions mix in heavier steps, input reading and a slower judge." },
        { t: "It is a planning number: count the steps, then ask how heavy the inner step is", ok: true, why: "10⁸ sits between the extremes and leaves a safety margin; near the edge of a row of the table the inner step decides." },
        { t: "HashMap lookups are O(n), which explains the gap", ok: false, why: "They are O(1) expected. The gap is the constant: hashing, following references and boxing cost dozens of simple steps." },
        { t: "It applies to C++ only; Java needs its own table", ok: false, why: "The JIT compiles hot Java loops to machine code, so the same order of magnitude holds; the measurement was made in Java." }
      ] },
    { type: "single", q: "Solve T(n) = 2T(n/2) + n² with the lite master theorem.",
      options: [
        { t: "Θ(n log n)", ok: false, why: "That is T(n) = 2T(n/2) + n. Here the work outside the calls is n², not n." },
        { t: "Θ(n² log n)", ok: false, why: "That is the a = bᵈ case. Here a = 2 and bᵈ = 2² = 4, so the work shrinks down the tree." },
        { t: "Θ(n²)", ok: true, why: "a = 2 < bᵈ = 4: each level does half the work of the one above, so the top level, n², dominates." },
        { t: "Θ(n³)", ok: false, why: "That would need a > bᵈ with log_b a = 3, for example 8T(n/2) + n²." }
      ] },
    { type: "match", q: "Match each recurrence with its solution.",
      pairs: [["T(n) = T(n − 1) + 1", "Θ(n)"], ["T(n) = T(n − 1) + n", "Θ(n²)"], ["T(n) = 2T(n − 1) + 1", "Θ(2ⁿ)"], ["T(n) = 2T(n/2) + n", "Θ(n log n)"], ["T(n) = T(n/2) + 1", "Θ(log n)"]],
      why: "A chain of n calls with constant work is Θ(n); with work n, n − 1, … it is n(n + 1)/2; doubling calls per level give 2ⁿ⁺¹ − 1; halving with linear work does n per level for log n levels; halving with constant work takes log n steps." },
    { type: "short", q: "A memoised recursion f(i, j) has 0 ≤ i < 1000 and 0 ≤ j < 1000, and each state loops over 3 choices. About how many operations does it take? Write the number.",
      answers: ["3000000", "3,000,000", "3 000 000", "3e6", "3*10^6", "3 x 10^6", "3·10^6", "3 million", "3000000 operations"], why: "States × transitions = 1000 · 1000 · 3 = 3·10⁶, plus the memo's 10⁶ entries in memory. Without the memo the same recursion could be exponential." },
    { type: "single", q: "An ArrayList grows by half its capacity when it is full, copying every element. Why do n calls to add cost O(n) in total?",
      options: [
        { t: "The copies form a geometric series, so they add up to a constant times n", ok: true, why: "Each copy is about 1.5 times the previous one, so all of them together are a constant times the final size: 2.43 copies per append in the worked example." },
        { t: "System.arraycopy copies an array in O(1)", ok: false, why: "Copying k elements takes Θ(k) time; the saving comes from how rarely the copies happen." },
        { t: "add never copies, because Java reserves enough memory up front", ok: false, why: "The default capacity is 10; beyond that, every growth allocates a new array and copies." },
        { t: "Because random inputs rarely trigger a copy", ok: false, why: "Amortised cost assumes nothing about the inputs: every sequence of n appends costs O(n)." }
      ] },
    { type: "multi", q: "Which loops are O(n) overall for n elements?",
      options: [
        { t: "A monotonic stack: each index is pushed once, and a while loop pops smaller ones", ok: true, why: "At most n pops over the whole loop, because nothing is popped that was not pushed." },
        { t: "Two pointers left ≤ right that only move forward, with a while loop that moves left", ok: true, why: "Each pointer moves at most n times, so the inner loop's body runs at most n times in total." },
        { t: "for (char c : chars) s += c; with a String s", ok: false, why: "Each += copies the whole string so far: 1 + 2 + … + n characters, Θ(n²) (snippet S06)." },
        { t: "while (!list.isEmpty()) list.remove(0); on an ArrayList", ok: false, why: "Each remove(0) shifts every remaining element: Θ(n²) in total (snippet S08)." },
        { t: "for (char c : chars) sb.append(c); with a StringBuilder", ok: true, why: "append is amortised O(1) because the buffer grows to twice its size plus 2 (snippet S07)." }
      ] },
    { type: "order", q: "Put the steps of a potential-method argument in order.",
      items: [
        "Choose a potential Φ of the state that starts at 0 and is never negative",
        "Work out the actual cost of each kind of operation",
        "Add the change in Φ to get each operation's amortised cost",
        "Show that every amortised cost is at most a constant c",
        "Conclude that n operations cost at most c·n in total"
      ],
      why: "The amortised costs add up to the actual costs plus the final potential minus the starting one; with Φ starting at 0 and never negative, the actual total is at most the amortised total." },
    { type: "short", q: "A recursive DFS walks a path of 10⁵ stations with Java's default settings. Which error is the most likely?",
      answers: ["StackOverflowError", "java.lang.StackOverflowError", "a StackOverflowError", "stack overflow"], why: "Every pending call holds a frame on the thread stack. On the course machine a small recursive method overflowed the default stack after 10 841 to 29 476 nested calls, and the JVM does not remove tail calls. Use an explicit ArrayDeque, or a thread with a bigger stack where allowed." },
    { type: "single", q: "Snippet S06 joins n platform codes with String +=. Its recorded time grew about 4 times each time n doubled. Why?",
      options: [
        { t: "Each += builds a new string and copies the old one, so the copies total 1 + 2 + … + n characters", ok: true, why: "That is n(n + 1)/2 characters, Θ(n²), so doubling n multiplies the work by about 4." },
        { t: "The garbage collector slows the loop down in an O(n log n) way", ok: false, why: "Garbage collection adds a constant per discarded string here; the quadratic part is the copying." },
        { t: "Converting each char to a String is O(n)", ok: false, why: "Turning one char into a string is O(1); the cost is in copying the growing result every time." },
        { t: "It is noise: Java turns += into a StringBuilder, so the loop is linear", ok: false, why: "Each += makes a new String containing the old one, so the copy happens every time; only one builder across the loop (S07) is linear." }
      ] },
    { type: "multi", q: "Find the Duplicate Number: n ≤ 10⁵, nums must not change, and only O(1) extra space. Which approaches do the constraints rule out?",
      options: [
        { t: "A HashSet of the values seen so far", ok: true, why: "Ruled out: up to n boxed values is O(n) extra space. The harness cannot see memory, so this rule is yours to check." },
        { t: "Arrays.sort(nums), then comparing neighbours", ok: true, why: "Ruled out: it reorders the caller's array, and the harness reports \"nums was modified\"." },
        { t: "Sorting a copy, then comparing neighbours", ok: true, why: "Ruled out: the copy is O(n) extra space." },
        { t: "Comparing every pair of positions", ok: true, why: "Ruled out by the size: about 5·10⁹ comparisons at n = 10⁵. In the lab its first performance test stopped at the 300 ms limit." },
        { t: "A method that only reads nums and keeps a few int variables, in O(n log n) or better", ok: false, why: "This is what the constraints leave, and the problem page shows two methods of exactly this kind." }
      ] }
  ],

  lab: {
    title: "Ten snippets at growing n, then Find the Duplicate Number",
    problem: "P0287",
    goal: `<p>This lab is the module's practice session. First you derive the cost of ten short Java snippets, predict how each one's running time grows as n doubles, and check your predictions with real runs on your laptop and with timings recorded on the course machine. Then you solve <a href="#/problem/P0287">Find the Duplicate Number</a> (LeetCode 287) on the time ladder, a problem chosen because its constraints rule out almost every first idea, and run it end to end with the harness, including a timing comparison with the brute force.</p>`,
    setup: `<p>You need JDK 21 or newer, as in the M1 lab (<code>java -version</code> must print 21 or higher). Download the starter files below into one empty folder: the ten snippets <code>S01OnePass.java</code> to <code>S10NextBusier.java</code>, <code>OpsPerSecond.java</code> from lesson 3.2 and <code>timings.txt</code>, the recorded timings to compare with (the zip keeps the repository's folders, so the individual buttons are simpler). Download <code>P0287.java</code> and <code>StressP0287.java</code> with the harness buttons into the same folder. In the repository the snippets and the timings live in <code>practice/examples/m03-p1/</code>, <code>OpsPerSecond.java</code> in <code>practice/examples/m03-l2/</code>, and the harness files in <code>labs/m03/P0287/</code>. For timing, plug the laptop in and close heavy programs: power saving and a busy processor both change the numbers.</p>`,
    steps: [
      `<p>Measure your machine first. The output is your own version of the rule of thumb from lesson 3.2; compare it with the course machine's numbers in that lesson.</p><pre><code class="language-bash">java --source 21 OpsPerSecond.java</code></pre>`,
      `<p>Derive before you run. For each snippet below, write in your notes the cost as a function of n (count the basic steps, including those inside library calls) and the number you expect in the "x previous" column, the ratio of the time at one n to the time at the previous n. Do not scroll down to the expected output yet.</p>${SNIPPETS.map((s, i) => `<p><b>S${String(i + 1).padStart(2, "0")}</b> ${esc(s.what)} (<code>${s.file}</code>, ${s.sizes})</p><pre><code>${esc(s.code)}</code></pre>`).join("")}`,
      `<p>Run all ten, one after the other (about a minute on the course machine, perhaps two on a laptop). In WSL or any bash:</p><pre><code class="language-bash">for f in S0*.java S10*.java; do java --source 21 "$f"; echo; done</code></pre><p>In Windows PowerShell:</p><pre><code class="language-powershell">Get-ChildItem S0*.java, S10*.java | ForEach-Object { java --source 21 $_.Name; "" }</code></pre><p>Each file warms its snippet up for half a second, then prints the median time per call for each n and the ratio to the previous n.</p>`,
      `<p>Compare three columns for every snippet: your prediction, your laptop's ratios, and the recorded ratios in the expected output. Where they disagree, decide in one sentence whether your derivation was wrong or the machine added a constant effect (the cache, the JIT, the garbage collector, or a lower-order term that has not faded yet). Run a snippet a second time if one ratio looks odd: another program may have competed for the processor.</p>`,
      `<p>Now the problem. Open the practice session and attempt <a href="#/problem/P0287">Find the Duplicate Number</a> on the time ladder, starting with the six questions. In the constraints question, list every approach the constraints rule out and why, before you look for one they allow. Before writing your solution, run the harness on the empty stub to check the toolchain:</p><pre><code class="language-bash">java --source 21 P0287.java</code></pre>`,
      `<p>Put your class into both files (keep <code>class Solution</code> and <code>public int findDuplicate(int[] nums)</code>), run the harness and the stress test, and paste the RESULT line into the problem page:</p><pre><code class="language-bash">java --source 21 P0287.java
java --source 21 StressP0287.java 13 400</code></pre>`,
      `<p>The timing comparison. Replace your class in <code>P0287.java</code> with the brute force below, which respects both rules but compares every pair. Predict which test it fails and how its time on test 15 compares with your solution's, then run it.</p><pre><code>${esc(PAIRS)}</code></pre><pre><code class="language-bash">java --source 21 P0287.java</code></pre><p>Finally, think about a <code>HashSet</code> version: it passes all 15 tests, because the harness checks that <code>nums</code> is unchanged but cannot measure memory. Write down which rule it breaks, then restore your own class.</p>`
    ],
    expected: `<p>All runs below were recorded on the course machine (Intel Xeon Platinum 8488C, 8 logical CPUs, Linux; Java 21.0.13.1, Amazon Corretto) on 24 December 2026. Your laptop will give other milliseconds: compare the ratios, and for the problem compare the RESULT lines, which must match exactly.</p>
<p><b>The ten snippets.</b> The full outputs are in <code>timings.txt</code>. Two of them:</p>
${term(S02_RUN)}
${term(S01_RUN)}
<p>All ten, with the derivation (the milliseconds are in <code>timings.txt</code>):</p>
<table>
<thead><tr><th>Snippet</th><th>Derived cost</th><th>Predicted "x previous"</th><th>Recorded "x previous"</th></tr></thead>
<tbody>
${RECORDED.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join("\n")}
</tbody>
</table>
<p>Where the recorded ratios leave the prediction, the cause is the machine, not the derivation. <b>S01</b> jumped ×3.82 from 8 to 16 million passengers: the array grew from 32 MB to 64 MB, most likely too big for the processor's cache, so each addition waited for main memory. The step count still only doubled. <b>S03</b> sits between ×6 and ×7 and climbs towards 8, most likely because the n² starts of the inner loop still cost something next to the n³ updates at these sizes. <b>S04</b> runs at ×2.5 to ×2.9 instead of about ×2.1, most likely because its reads with large strides land on parts of the array that are not in the cache, which gets worse as the array grows past one cache after another. <b>S08</b>'s first ratio, ×7.63, is probably inflated in a similar way: at n = 10 000 the list's array of references is small enough to stay in the fastest cache. <b>S06</b> starts at ×3.15 and rises towards 4 as the copying swamps the constant cost of each step. A second run on the same machine once gave ×6.26 for S02 at n = 16 000, because another program was busy: rerun before you trust one odd ratio.</p>
<p><b>Find the Duplicate Number.</b> Step 5, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 6, a correct solution and the stress test:</p>
${term(GOOD_RUN)}
<p>Step 7, the brute force that compares every pair (the first 11 tests are cut; they all pass):</p>
${term(PAIRS_RUN)}
<p>The brute force passes every small test and even test 15, where the repeated pair is found early, but on test 13 the pair sits in the last two places, so it would need about n²/2 = 5·10⁹ comparisons, and the harness stops it at the 300 ms limit. A correct linear solution took 2.0 ms on the same input.</p>`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P0287 s13oaugs 15/15 111111111111111 06ff0of</code>, and the stress test with <code>STRESS PASS P0287 400 seed 13</code>. The brute force must give <code>RESULT P0287 s13oaugs 14/15 111111111111011 1943wfk</code>: only test 13 fails, by time. For the snippets, check that at the largest sizes your ratios fall in the bands of your derivations: about ×2 for S01, S07 and S10, between 2 and 3 for S04 and S05, about ×4 for S02, S06 and S08, between 6 and 8 for S03, and about 2.6 per step of 2 for S09.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it (sdk use java with a 21 or 25 version in WSL, or JAVA_HOME and PATH on Windows), then check java -version." },
      { problem: "The ratios jump around, for example ×6 and then ×2 for S02, or a snippet takes far longer than the recorded times.", fix: "Something else is using the processor, or the laptop is saving power. Plug it in, close the browser tabs and programs you do not need, and run the snippet again. Compare the ratios at the largest sizes, where the constant effects matter least." },
      { problem: "The harness prints actual: \"nums was modified\" for some tests.", fix: "Your solution changes the array, for example by sorting it or by marking values as negative. The contract forbids that, so the harness compares nums with a copy taken before the call. Find a method that only reads nums." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep <code>timings.txt</code> and your own outputs: comparing the two is a useful reminder of how much the machine matters, and how little it changes the ratios.</p>`,
    reflection: "Which snippet's measured ratio surprised you most, and was the surprise in your derivation or in the machine (the cache, the JIT, the garbage collector, a lower-order term)? How would you tell the two apart next time?",
    files: [
      ...SNIPPETS.map(s => "practice/examples/m03-p1/" + s.file),
      "practice/examples/m03-l2/OpsPerSecond.java",
      "practice/examples/m03-p1/timings.txt"
    ]
  },

  summary: `<p><b>Counting work (3.1).</b> T(n) is the number of basic steps for an input of size n. Add up loops round by round instead of multiplying their bounds: every pair i &lt; j is n(n − 1)/2; halving is log₂ n; blocks of 1, 2, 4, … stay below 2n; strides n/1 + n/2 + … + n/n make about n ln n. Keep the dominant term and drop constants. O is an upper bound, Ω a lower bound, Θ both. Best, worst and average cases are different inputs, each with its own Θ; give the worst case unless asked. Library calls are loops too (<code>contains</code>, <code>substring</code>, <code>+=</code>, <code>remove(0)</code>). Constants decide at small n: at n = 10 the recorded O(n²) solution was as fast as the O(n log n) one.</p>
<p><b>Constraints (3.2).</b> Rule of thumb: about 10⁸ simple steps per second in Java. Measured on the course machine: additions about 4·10⁹ per second, pair comparisons about 10⁹, random reads in 64 MB about 10⁸, boxed <code>HashMap</code> lookups about 3·10⁷. Table: n ≤ 10 n!, 20 2ⁿ, 500 n³, 5 000 n², about 10⁶ n log n or n, larger values log n or O(1). Read every bound (q, k, grid sides, sums over test cases). Sums of many values up to 10⁹ need <code>long</code>; an overflowed <code>int</code> can look plausible; "modulo 10⁹ + 7" means reduce at every step and multiply in <code>long</code>.</p>
<p><b>Recurrences (3.3).</b> Write T(n) from the calls and the work outside them, then add up the recursion tree level by level. 2T(n/2) + n is Θ(n log n); T(n − 1) + n is Θ(n²); 2T(n − 1) + 1 is Θ(2ⁿ). For a·T(n/b) + nᵈ compare a with bᵈ: smaller gives Θ(nᵈ), equal Θ(nᵈ log n), larger Θ(n^(log_b a)). Memoised recursion costs states × transitions in time, plus one memo entry per state and the stack depth in space; the not-computed mark must never be a real answer.</p>
<p><b>Amortised and space (3.4).</b> Amortised cost is the total over the worst sequence divided by its length. Doubling copies fewer than 2n elements (aggregate); Φ = 2·size − capacity makes every append cost 3 (potential). <code>ArrayList</code> grows ×1.5, <code>StringBuilder</code> ×2 + 2; growing by a fixed step is Θ(n²). A monotonic stack pushes and pops each index at most once, and forward-only pointers move at most n times each: O(n) overall. Space is the peak: recursion depth (the default stack overflowed after 10 841 to 29 476 small frames on the course machine, and tail calls are not removed), hidden copies (<code>substring</code>, <code>+=</code>, <code>clone</code>, slices) and the output.</p>
<p><b>Practice.</b> Predict the ratio when n doubles, then measure; explain the gaps by the machine (cache, JIT, garbage collector, lower-order terms) only after checking the derivation. Let the constraints choose the method: for Find the Duplicate Number they rule out a set, sorting and all pairs.</p>`,

  cheatsheet: `<p><b>Counting loops</b></p>
<table>
<thead><tr><th>Loop shape</th><th>Steps</th><th>Class</th></tr></thead>
<tbody>
<tr><td><code>for i &lt; n</code></td><td>n</td><td>Θ(n)</td></tr>
<tr><td><code>for i &lt; n, for j = i + 1 … n − 1</code></td><td>n(n − 1)/2</td><td>Θ(n²)</td></tr>
<tr><td><code>for (size = n; size &gt; 1; size /= 2)</code></td><td>⌊log₂ n⌋</td><td>Θ(log n)</td></tr>
<tr><td><code>for (len = 1; len &lt; n; len *= 2) for i &lt; len</code></td><td>&lt; 2n</td><td>Θ(n)</td></tr>
<tr><td><code>for (i = 1; i &lt; n; i *= 2) for j &lt; n</code></td><td>n·⌈log₂ n⌉</td><td>Θ(n log n)</td></tr>
<tr><td><code>for s = 1 … n, for (i = 0; i &lt; n; i += s)</code></td><td>≈ n ln n</td><td>Θ(n log n)</td></tr>
</tbody>
</table>
<p><b>Constraints to target</b> (about 10⁸ simple steps per second; a rule of thumb)</p>
<table>
<thead><tr><th>n up to</th><th>10</th><th>20</th><th>500</th><th>5 000</th><th>about 10⁶</th><th>10⁹ to 10¹⁸ (a value)</th></tr></thead>
<tbody><tr><td>Allows</td><td>n!</td><td>2ⁿ, 2ⁿ·n</td><td>n³</td><td>n²</td><td>n log n, n</td><td>log n, O(1); √n up to about 10¹²</td></tr></tbody>
</table>
<p>Types: <code>int</code> ≤ 2 147 483 647 ≈ 2.1·10⁹; <code>long</code> ≤ 9.2·10¹⁸. A sum of n values up to 10⁹ needs <code>long</code> once n is above 2. Modulo: <code>(long) a * b % MOD</code> after every step; <code>Math.floorMod</code> for negatives. Memory: <code>int[10⁷]</code> = 40 MB; an n × n table needs n up to a few thousand.</p>
<p><b>Recurrences</b></p>
<table>
<thead><tr><th>Recurrence</th><th>Solution</th><th>Example</th></tr></thead>
<tbody>
<tr><td>T(n/2) + 1</td><td>Θ(log n)</td><td>binary search</td></tr>
<tr><td>2T(n/2) + 1</td><td>Θ(n)</td><td>visit a balanced tree</td></tr>
<tr><td>T(n/2) + n</td><td>Θ(n)</td><td>quickselect with halving pivots</td></tr>
<tr><td>2T(n/2) + n</td><td>Θ(n log n)</td><td>merge sort</td></tr>
<tr><td>T(n − 1) + 1</td><td>Θ(n)</td><td>a walk along a list</td></tr>
<tr><td>T(n − 1) + n</td><td>Θ(n²)</td><td>peel the largest, slices passed down</td></tr>
<tr><td>2T(n − 1) + 1</td><td>Θ(2ⁿ)</td><td>every subset</td></tr>
<tr><td>T(n − 1) + T(n − 2) + 1</td><td>Θ(φⁿ), φ ≈ 1.618</td><td>plain Fibonacci-style recursion</td></tr>
</tbody>
</table>
<p>Lite master theorem, T(n) = a·T(n/b) + Θ(nᵈ): a &lt; bᵈ → Θ(nᵈ); a = bᵈ → Θ(nᵈ log n); a &gt; bᵈ → Θ(n^(log_b a)). Memoised recursion: time = states × transitions; space = states + stack depth.</p>
<p><b>Java costs that hide work</b></p>
<table>
<thead><tr><th>Call</th><th>Cost</th></tr></thead>
<tbody>
<tr><td><code>ArrayList.add(x)</code>, <code>StringBuilder.append(c)</code></td><td>O(1) amortised (×1.5 and ×2 + 2 growth)</td></tr>
<tr><td><code>list.add(0, x)</code>, <code>list.remove(0)</code>, <code>list.contains(x)</code></td><td>O(n)</td></tr>
<tr><td><code>HashMap</code> / <code>HashSet</code> get, put, add</td><td>O(1) expected, amortised (doubles past 0.75 full)</td></tr>
<tr><td><code>s.substring(a, b)</code>, <code>s += c</code></td><td>O(b − a), O(length of s): copies</td></tr>
<tr><td><code>clone()</code>, <code>Arrays.copyOf</code>, <code>toCharArray()</code>, <code>new ArrayList&lt;&gt;(list)</code></td><td>O(n) time and space</td></tr>
<tr><td><code>Arrays.sort</code></td><td>O(n log n)</td></tr>
<tr><td><code>list.subList</code>, <code>Arrays.asList</code></td><td>O(1): views, no copy</td></tr>
</tbody>
</table>
<p><b>Whole-loop bounds:</b> pushes and pops of a monotonic stack ≤ 2n; forward-only pointers ≤ 2n moves; doubling copies &lt; 2n. <b>Space:</b> count the peak; recursion depth × frame (default stack: about 10⁴ to 3·10⁴ small frames measured; no tail-call removal); output size is a lower bound on time.</p>
<p><b>Timing your own code:</b> double n and read the ratio: ×2 linear, a little over ×2 n log n, ×4 quadratic, ×8 cubic, +constant logarithmic. Warm up first, take a median, expect bumps where the data outgrows a cache.</p>`,

  references: [
    { title: "Laaksonen: Competitive Programmer's Handbook (free), chapter 2: Time complexity", url: "https://cses.fi/book/book.pdf" },
    { title: "USACO Guide: Time Complexity", url: "https://usaco.guide/bronze/time-comp" },
    { title: "Erickson: Algorithms, Appendix II: Solving Recurrences", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/notes/99-recurrences.pdf" },
    { title: "Erickson: lecture notes on Amortized Analysis", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/notes/09-amortize.pdf" },
    { title: "Java SE 21 API: java.util.ArrayList", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayList.html" }
  ]
};
