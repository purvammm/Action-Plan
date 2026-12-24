// Module 9 · Strings: module-level content. The lessons live in m09-l1.js … m09-l4.js next to this
// file. Lab outputs were recorded with Java 21.0.13 on the harness files the build writes to
// labs/m09/P0151/ (P0151.java and StressP0151.java), with the solutions shown in the lab steps,
// and on labs/m09/BuildTiming.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;
const java = s => `<pre><code>${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P0151.java
DSA Mastery in Java · P0151 Reverse Words in a String · suite s19xqr99
Java 21.0.13.1 · 14 tests

FAIL  #1   visible      1.5 ms  three words, single spaces
      input:    s = "the night train"
      expected: "train night the"
      actual:   "the night train"
FAIL  #2   visible      0.1 ms  spaces at both ends and between the words
      input:    s = "  Mumbai   Pune  "
      expected: "Pune Mumbai"
      actual:   "  Mumbai   Pune  "
PASS  #3   visible      0.0 ms  one word
PASS  #4   hidden       0.1 ms  one letter
FAIL  #5   hidden       0.0 ms  one padded letter
...
FAIL  #13  perf         0.1 ms  n = 10 000 characters, runs of 1 to 3 spaces
FAIL  #14  perf         0.1 ms  n = 10 000 characters: 5000 one-letter words

12 of 14 tests did not pass.
Paste this line into the course page:
RESULT P0151 s19xqr99 2/14 00110000000000 0q4bpj4`;

const GOOD_RUN = `$ java --source 21 P0151.java
DSA Mastery in Java · P0151 Reverse Words in a String · suite s19xqr99
Java 21.0.13.1 · 14 tests

PASS  #1   visible      1.2 ms  three words, single spaces
PASS  #2   visible      0.2 ms  spaces at both ends and between the words
PASS  #3   visible      0.1 ms  one word
PASS  #4   hidden       0.1 ms  one letter
PASS  #5   hidden       0.1 ms  one padded letter
PASS  #6   hidden       0.1 ms  one leading space
PASS  #7   hidden       0.1 ms  one-letter words
PASS  #8   hidden       0.1 ms  two spaces between words
PASS  #9   hidden       0.2 ms  digits are part of words
PASS  #10  hidden       0.1 ms  case is kept
PASS  #11  hidden       0.1 ms  mixed runs of spaces
PASS  #12  hidden       0.1 ms  trailing spaces only
PASS  #13  perf         1.9 ms  n = 10 000 characters, runs of 1 to 3 spaces
PASS  #14  perf         1.1 ms  n = 10 000 characters: 5000 one-letter words

All tests passed.
Paste this line into the course page:
RESULT P0151 s19xqr99 14/14 11111111111111 07r0o6c

$ java --source 21 StressP0151.java 7 400
Stress test P0151 · seed 7 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS P0151 400 seed 7`;

const SLOW_RUN = `$ java --source 21 P0151.java
...
PASS  #13  perf         2.1 ms  n = 10 000 characters, runs of 1 to 3 spaces
PASS  #14  perf         1.4 ms  n = 10 000 characters: 5000 one-letter words

All tests passed.
Paste this line into the course page:
RESULT P0151 s19xqr99 14/14 11111111111111 07r0o6c`;

const TIMING_RUN = `$ java --source 21 BuildTiming.java
time in ms                   n=10000    n=20000    n=40000   growth
append from the back           0.06       0.15       0.34    2.3x
insert(0, word)                7.54      45.73     193.02    4.2x
word + " " + result           33.07     141.29     571.92    4.0x
growth = time at the largest n / time at the middle n; n = number of words
all three builders return the same text`;

const W1_RUN = `FAIL  #2   visible      0.1 ms  spaces at both ends and between the words
      input:    s = "  Mumbai   Pune  "
      expected: "Pune Mumbai"
      actual:   "Pune Mumbai "
...
5 of 14 tests did not pass.
RESULT P0151 s19xqr99 9/14 10110011110101 187mjeh`;

const GOOD = `class Solution {
    public String reverseWords(String s) {
        String[] words = s.trim().split("\\\\s+");
        StringBuilder sb = new StringBuilder(s.length());
        for (int i = words.length - 1; i >= 0; i--) {
            sb.append(words[i]);
            if (i > 0) sb.append(' ');
        }
        return sb.toString();
    }
}`;

const SLOW = `class Solution {
    public String reverseWords(String s) {
        StringBuilder sb = new StringBuilder();
        for (String w : s.trim().split("\\\\s+")) {
            if (sb.length() > 0) sb.insert(0, ' ');
            sb.insert(0, w);                       // planted: every insert shifts the whole builder
        }
        return sb.toString();
    }
}`;

export default {
  id: "m09",

  intro: `<p>String problems are array problems with traps. The array part you already know from modules 5 to 8: an index you own, two pointers, a window, a hash map. The traps are particular to text: a <code>char</code> is not always a character, a number written in text can be too big for any primitive type, <code>split</code> keeps empty strings, and building a result the wrong way turns an O(n) answer into O(n²). This module handles them in four lessons. Lesson 9.1 reads and builds text: chars and code points, <code>StringBuilder</code> costs, parsing integers with an overflow guard, splitting and trimming, and multiplying numbers kept as digit strings. Lesson 9.2 counts letters in a 26-slot array and designs signatures for grouping, with the longest common prefix and in-place compression. Lesson 9.3 finds palindromes by expanding around centres, with Manacher's linear-time idea in Go deeper. Lesson 9.4 processes nested text with a stack and ends with the monotonic stack that M11 develops.</p>
<p>It builds on overflow from lesson 2.1, strings in memory from 2.3, hash-map patterns from 5.3, two pointers and fixed windows from 6.2 and 6.3, and the call stack from 4.1. Practice session 1 runs <a href="#/problem/P0151">Reverse Words in a String</a> on the full time ladder, and the lab takes the same problem from the empty stub to a verified RESULT line, then measures three ways of building its answer that all pass the tests. Practice session 2 mixes an unnamed problem with array material: write the technique and the cue that chose it before you code.</p>
<p><b>The Phase 1 checkpoint.</b> The module, and Phase 1, ends with the checkpoint, a session of about 60 minutes. First come two unseen Rail Saathi problems of easy-to-medium difficulty on one 40-minute clock. They can draw on anything in Phase 1, modules 5 to 9, and like interview questions they do not say which technique they need, so read each statement and its constraints in full and write the technique with its reason in one line before coding. Then you write two Phase 1 templates, which the session names, from a blank editor in 10 minutes, with the invariant as a comment. A 10-minute debrief closes it: for each problem, the cue that pointed to the technique, the invariant, and the first wrong state of any miss. Passing completes Phase 1.</p>`,

  objectives: [
    "Read a number or a list of words from text in one staged scan, test for overflow before each multiplication, and say when Integer.parseInt's stricter contract is the better choice.",
    "Explain the difference between chars, code points and user-perceived characters, and name the Java calls that count each one.",
    "Build any result in O(total length) with one StringBuilder, and state the cost of append, insert, deleteCharAt, setLength, reverse and toString.",
    "Answer frequency questions with a 26-slot count array, and design a signature that is equal exactly for strings in the same group, rejecting arrays, unseparated counts and sums as keys.",
    "Find the longest palindromic substring and count palindromic substrings by expanding around all 2n − 1 centres, derive the O(n²) worst case, and describe what Manacher's algorithm reuses.",
    "Process nested text with a stack (matching, saved state, tokens), and use a monotonic stack for the smallest result after removals.",
    "Tell from a statement's cues whether a string problem needs a scan, counts, centres, a stack, a sliding window or DP."
  ],

  quiz: [
    { type: "single", q: "A staged scan has read the digits 214748364 into value, and the next digit is 7. What does the overflow guard decide?",
      options: [
        { t: "It fits: value becomes 2147483647, which is exactly Integer.MAX_VALUE", ok: true, why: "value equals MAX / 10 and the digit is not greater than MAX % 10 = 7, so 10 · value + digit ≤ MAX." },
        { t: "It overflows: value equals MAX / 10, so any further digit is too many", ok: false, why: "That would wrongly clamp the legal value 2147483647. Only digits 8 and 9 overflow here." },
        { t: "The guard cannot decide without computing value * 10 + digit first", ok: false, why: "Computing it first is the bug: the int wraps before any comparison. The guard decides from value and the digit alone." }
      ] },
    { type: "multi", q: "Which StringBuilder calls are O(1) on a builder of length n (append amortised)?",
      options: [
        { t: "charAt(i) and setCharAt(i, c)", ok: true, why: "Direct array access." },
        { t: "setLength(n - 1)", ok: true, why: "Only the length field changes, which is why a StringBuilder works as a stack of chars." },
        { t: "insert(0, c)", ok: false, why: "Every char shifts one place right: O(n). In a loop, that is the quadratic builder of the lab." },
        { t: "deleteCharAt(0)", ok: false, why: "Every later char shifts one place left: O(n)." },
        { t: "append(c)", ok: true, why: "Amortised O(1): the buffer roughly doubles when it is full." },
        { t: "toString()", ok: false, why: "It copies the n chars into a new String: O(n)." }
      ] },
    { type: "short", q: "How many parts does \"  Delhi   Agra  Jhansi \".split(\"\\\\s+\") return? (Answer with a number.)",
      answers: ["4", "four"], why: "The runs of spaces become single separators, but the text starts with one, so the first part is an empty string: [, Delhi, Agra, Jhansi]. trim() first gives the 3 stations (SplitAndBuild.java)." },
    { type: "single", q: "s = \"Train 🚆 at 9\", where the emoji is U+1F686. Which expression returns 12?",
      options: [
        { t: "s.codePointCount(0, s.length())", ok: true, why: "The emoji is one code point stored as two chars, so 13 chars hold 12 code points (Unicode.java)." },
        { t: "s.length()", ok: false, why: "length() counts UTF-16 code units: 13." },
        { t: "s.toCharArray().length", ok: false, why: "Also 13: a char array holds code units." }
      ] },
    { type: "order", q: "Order the stages of a staged scan that reads an int from the front of a string.",
      items: ["Skip the leading spaces (with an i < n test)", "Read at most one '+' or '-'", "Read digits, testing the overflow guard before each multiplication", "Apply the sign once to the non-negative magnitude"],
      why: "Each stage consumes only what its rule allows and checks the end of the string itself; the sign waits until the end, so the magnitude can be guarded against one bound." },
    { type: "single", q: "a and b are the 26 letter counts of two words. Which test is true exactly when the words are anagrams?",
      options: [
        { t: "Arrays.equals(a, b)", ok: true, why: "It compares the arrays slot by slot, and equal counts are exactly the anagram condition." },
        { t: "a.equals(b)", ok: false, why: "Arrays inherit equals from Object, so this compares references (P0242#w3)." },
        { t: "Arrays.hashCode(a) == Arrays.hashCode(b)", ok: false, why: "Different arrays can share a hash code; equal hashes are necessary, not sufficient." },
        { t: "a == b", ok: false, why: "Two separately built arrays are never the same object." }
      ] },
    { type: "match", q: "Match each question with its counting move.",
      pairs: [
        ["Valid Anagram", "+1 for s, −1 for t, then every slot must be 0"],
        ["Ransom Note", "Count the magazine, subtract the note, fail below 0"],
        ["First Unique Character", "Count everything, then scan again for a count of 1"],
        ["Group Anagrams", "A signature string as a HashMap key"],
        ["Longest Palindrome built from letters", "Every pair, plus one odd letter in the middle"]
      ],
      why: "All five keep 26 counters; they differ in whether two strings are compared, one spends another's budget, the counts are read back in a second pass, or the counts become a key." },
    { type: "short", q: "String Compression writes each run as its character, then its length if the run is longer than 1. How many chars does \"aabbbcccccccccccd\" (2 a's, 3 b's, 11 c's, 1 d) compress to?",
      answers: ["8", "eight"], why: "a2 (2), b3 (2), c11 (3: the length 11 takes two chars) and d (1): \"a2b3c11d\", 8 chars." },
    { type: "single", q: "Expanding from the even centre c = 3 (the gap between indices 3 and 4) stops with lo = 0 and hi = 7. What were the palindrome's length and start?",
      options: [
        { t: "Length 6, start 1", ok: true, why: "The palindrome is s[lo + 1 .. hi − 1] = s[1..6]: length hi − lo − 1 = 6, start c − (len − 1) / 2 = 3 − 2 = 1." },
        { t: "Length 8, start 0", ok: false, why: "That counts s[0] and s[7], the pair that failed or lay outside the string." },
        { t: "Length 6, start 0", ok: false, why: "c − len / 2 = 0 is the even-length off-by-one (P0005#w2)." }
      ] },
    { type: "multi", q: "Which questions does expanding around centres answer directly, with O(1) extra memory?",
      options: [
        { t: "The longest palindromic substring", ok: true, why: "Take the longest of the 2n − 1 expansions." },
        { t: "The number of palindromic substrings", ok: true, why: "Add one for every successful expansion step." },
        { t: "The longest palindromic subsequence", ok: false, why: "Characters may be skipped, so it needs DP over pairs of ends (516)." },
        { t: "Whether the letters can be rearranged into a palindrome", ok: false, why: "That only needs letter counts: at most one letter may have an odd count." }
      ] },
    { type: "single", q: "A route simplifier pushes station names with ArrayDeque.push and returns String.join(\"/\", stack). On \"/Delhi/Agra\" it returns \"Agra/Delhi\". Why?",
      options: [
        { t: "push adds at the front and iteration starts at the front, so the stack reads top first", ok: true, why: "Build with addLast and pollLast, or join a descendingIterator, to read from the origin (DequeOrder.java, P1047#w2)." },
        { t: "split(\"/\") returns the parts in reverse order", ok: false, why: "split keeps the text's order; the deque reverses it." },
        { t: "String.join sorts its arguments", ok: false, why: "join keeps the iteration order it is given." }
      ] },
    { type: "order", q: "Order one step of the smallest-code loop (each distinct letter exactly once, smallest in dictionary order) for a new letter c.",
      items: ["Skip c if it is already in the stack", "While the top is larger than c and occurs again later, pop it and clear its in-stack flag", "Push c", "Mark c as in the stack"],
      why: "A letter already placed stays; a larger letter that will come back is undone; then c takes its place and its flag records it (SmallestSummary.java)." },
    { type: "short", q: "How many expected closers are on the stack at most while checking \"{[()()]}\"?",
      answers: ["3", "three"], why: "Depth 1 after '{', 2 after '[', 3 after each '('; the pairs close before the next opens, so the maximum is 3." },
    { type: "match", q: "Match each statement cue with the technique it points to.",
      pairs: [
        ["k[...] groups nested inside each other", "A stack that saves the outer state"],
        ["\"Uses the same letters, in any order\"", "A 26-slot count array"],
        ["The longest stretch that reads the same both ways", "Expand around 2n − 1 centres"],
        ["Numbers far longer than a long", "Digit arrays with schoolbook arithmetic"],
        ["The smallest result after removing characters", "A monotonic stack"],
        ["Every substring of s that is an anagram of p", "A fixed sliding window of counts"]
      ],
      why: "Nesting needs remembered state, frequencies need counters, palindromes have centres, overlong numbers stay as digits, removals that should make the result small undo a larger character, and fixed-length substrings slide." }
  ],

  lab: {
    title: "Reverse Words in a String end to end, then measure three builders that all pass",
    problem: "P0151",
    files: ["labs/m09/BuildTiming.java"],
    goal: `<p>Run the course harness for <a href="#/problem/P0151">Reverse Words in a String</a> (LeetCode 151, the problem of practice session 1) from the empty stub to a verified RESULT line and a passing stress test. Then investigate a cost that the tests cannot see: plant a builder that inserts every word at the front, watch it pass all 14 tests, and measure how three builders grow when the input doubles. Do this lab after practice session 1, with your own solution.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>P0151.java</code> and <code>StressP0151.java</code> with the buttons on this page, and <code>BuildTiming.java</code> from the starter files, into one empty folder. The downloads contain your saved draft of P0151 if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m09/P0151/</code>, and <code>BuildTiming.java</code> is in <code>labs/m09/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, before any code of yours is in it:</p><pre><code class="language-bash">java --source 21 P0151.java</code></pre><p>12 of the 14 tests fail, but 2 pass, because the stub returns <code>s</code> unchanged and that is right for a single word with no spaces. A test that the empty stub passes cannot separate a right solution from a wrong one, so when you add tests of your own, start with ones the stub fails.</p>`,
      `<p>Before running your code, write down the expected answers of the three visible tests: <code>"the night train"</code> gives <code>"train night the"</code>; <code>"  Mumbai   Pune  "</code> gives <code>"Pune Mumbai"</code>; <code>"Delhi"</code> gives <code>"Delhi"</code>.</p>`,
      `<p>Replace the stub's <code>class Solution</code> in both files with your solution from practice session 1 (keep the class name and <code>public String reverseWords(String s)</code>). Run both commands, compare with the expected output, and paste the RESULT line into the "Run it locally" box on the P0151 page:</p><pre><code class="language-bash">java --source 21 P0151.java
java --source 21 StressP0151.java 7 400</code></pre><p>The expected output below comes from this solution:</p>${java(GOOD)}`,
      `<p>Investigation, prediction first. The harness's largest inputs have 10 000 characters. Copy <code>P0151.java</code> to a second folder and replace its <code>Solution</code> with this planted version, which writes every word at the front of the builder. Before running it, write down your prediction: will it pass the performance tests? Then run it.</p>${java(SLOW)}<pre><code class="language-bash">java --source 21 P0151.java</code></pre>`,
      `<p>Now measure. <code>BuildTiming.java</code> builds the reversed words of 10 000, 20 000 and 40 000 random words three ways: appending from the back, <code>insert(0, word)</code>, and <code>result = word + " " + result</code>. For each one, write down the growth you expect when the number of words doubles (the last column), then run it:</p><pre><code class="language-bash">java --source 21 BuildTiming.java</code></pre>`,
      `<p>Use your own numbers to extrapolate. With the course machine's run, <code>insert(0, word)</code> took about 193 ms for 40 000 words; at 4× per doubling, 10⁶ words (25 times as many) would take about 193 × 25² ms, roughly two minutes, while appending from the back would take about 0.34 × 25 ms, under 10 ms. Write one sentence on why the harness could not see this, and one on which test would have (an input far larger than the constraint, used only for timing). Optional: put your own solution's loop into the first builder of <code>BuildTiming.java</code> and check that it grows like the linear one.</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines, the pass patterns and the growth pattern must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution:</p>
${term(GOOD_RUN)}
<p>Step 5, the planted builder (the earlier tests are cut; all 14 pass):</p>
${term(SLOW_RUN)}
<p>Step 6, the timing run:</p>
${term(TIMING_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P0151 s19xqr99 14/14 11111111111111 07r0o6c</code>, and the stress test with <code>STRESS PASS P0151 400 seed 7</code>; pasting the RESULT line on the P0151 page records the attempt as passed locally. The planted builder must also print the 14/14 line: that is the point of the investigation. In the timing run, the two front-building versions must grow by about 4× when the words double (4.0× to 4.3× in five runs on the course machine, four on JDK 21 and one on JDK 25), and the append version by about 2×. Its times are below a millisecond, so its growth column is noisy (1.4× to 2.6× in the same five runs). The last line must say that all three builders return the same text.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it, and check again with java -version." },
      { problem: "Tests 2, 5, 6, 11 and 13 fail with an extra space at the end, for example expected \"Pune Mumbai\" but actual \"Pune Mumbai \", and the line reads RESULT P0151 s19xqr99 9/14 10110011110101 187mjeh", fix: "You split with \"\\\\s+\" without trimming first, so a leading space gives an empty first word, which you then write last with a separator before it. Call trim() before split, or skip empty words while you write (this is P0151#w1)." },
      { problem: "error: compilation failed (for example P0151.java:707: error: ';' expected), or every test says threw NoSuchMethodException: No method reverseWords taking 1 arguments in class Solution", fix: "Line numbers count from the top of the whole file, so scroll to your class at the bottom. For NoSuchMethodException, keep class Solution and the exact signature public String reverseWords(String s)." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Delete the second folder with the planted builder so that you do not paste its RESULT line by mistake; keep <code>BuildTiming.java</code> as a template for timing any two versions of a method at growing sizes.</p>`,
    reflection: "The planted builder passed all 14 tests and would take about two minutes on a million words. What would you add to your own testing routine (lesson 1.3) so that a quadratic step inside an otherwise linear solution shows up before an interviewer or a judge finds it?"
  },

  summary: `<p><b>Parsing and building (9.1).</b> A string is a read-only array: <code>charAt</code> O(1), every "change" a new copy. Scan in stages with your own index (spaces, sign, digits), each with its own <code>i &lt; n</code> test, and test <code>value &gt; MAX / 10 || (value == MAX / 10 &amp;&amp; digit &gt; 7)</code> <i>before</i> <code>value * 10 + digit</code>; apply the sign at the end. <code>Integer.parseInt</code> rejects spaces, trailing text and overflow. <code>split</code> keeps empty strings: use <code>trim().split("\\\\s+")</code>, and expect one empty string for an all-space field. Build in one <code>StringBuilder</code>; <code>insert(0, …)</code> and <code>+=</code> in a loop are O(n²). A <code>char</code> is a UTF-16 code unit: <code>length()</code> counts code units, <code>codePointCount</code> code points, <code>BreakIterator</code> visible characters. Numbers longer than a <code>long</code>: digit arrays, product digit i · j at place i + j + 1, O(mn).</p>
<p><b>Counting and signatures (9.2).</b> Only frequencies matter: <code>int[26]</code>, +1 for s and −1 for t, all zero means anagrams, after a length check: O(n), O(1) space. Count first, then decide (ransom note, first unique). A signature is equal exactly for one group: letters with counts (<code>a2n1s1t1</code>) or sorted letters, as a <code>String</code>; never an array, never unseparated counts or sums. Longest common prefix: scan columns, stop at the first mismatch. Compression in place: read and write indices, lengths written digit by digit.</p>
<p><b>Palindromes (9.3).</b> Check one string with two pointers inwards. Find palindromes by expanding around all 2n − 1 centres <code>(c, c)</code> and <code>(c, c + 1)</code>; the palindrome is <code>s[lo + 1 .. hi − 1]</code>, length <code>hi − lo − 1</code>, start <code>c − (len − 1) / 2</code>. Work = 2n + the number of palindromic substrings: O(n²) for one repeated letter, O(1) space. Subsequences need DP. Manacher reuses the mirror centre inside the palindrome reaching furthest right: O(n).</p>
<p><b>Stack-based processing (9.4).</b> Nesting closes the most recent open level, so push when a level opens and pop when it closes; fail on a closer with an empty stack, on a mismatch, and on anything left at the end. Save the outer state at an opener and combine at the closer (Decode String). A stack of tokens for <code>".."</code>; a <code>StringBuilder</code> as a char stack. <code>ArrayDeque.push</code> adds at the front, so joins read top first. Smallest result after removals: pop a larger top while the rule allows, then push: a monotonic stack, O(n) because each character is pushed and popped at most once.</p>
<p><b>Phase 1 checkpoint.</b> Two unseen problems from modules 5 to 9 in 40 minutes, two templates from a blank editor in 10, then the debrief. Write the technique and its cue before you code.</p>`,

  cheatsheet: `<p><b>Choosing the technique</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Technique</th><th>Invariant</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Read a number from text: spaces, sign, stop at a non-digit, clamp</td><td>Staged scan with a guard</td><td>value ≤ MAX, tested before value * 10 + digit</td><td>O(n), O(1)</td></tr>
<tr><td>Numbers longer than a long; "return the product as a string"</td><td>Digit arrays, schoolbook</td><td>a[i] · b[j] at place i + j + 1</td><td>O(mn)</td></tr>
<tr><td>Words with untidy spaces</td><td>trim().split("\\\\s+") or a hand scan</td><td>Never an empty word</td><td>O(n)</td></tr>
<tr><td>Same letters in any order; frequencies</td><td>int[26] counts</td><td>count[c] = copies in s − copies in t</td><td>O(n), O(1)</td></tr>
<tr><td>Group equivalent strings</td><td>Signature as a String key</td><td>Equal key ⇔ same group</td><td>O(n(L + 26)) expected</td></tr>
<tr><td>Anagrams of p inside s</td><td>Fixed window of counts (6.3)</td><td>Counts cover exactly the window</td><td>O(n)</td></tr>
<tr><td>Longest or number of palindromic substrings</td><td>Expand around 2n − 1 centres</td><td>s[lo + 1 .. hi − 1] is a palindrome</td><td>O(n²) worst, O(1)</td></tr>
<tr><td>Palindromic subsequence</td><td>DP over pairs of ends (M23)</td><td>dp[i][j] from dp[i + 1][j − 1]</td><td>O(n²)</td></tr>
<tr><td>Nested brackets, k[...], ".."</td><td>Stack of open levels</td><td>Innermost open level on top</td><td>O(n), O(depth)</td></tr>
<tr><td>Smallest result after removals</td><td>Monotonic stack</td><td>Pop a larger top while allowed</td><td>O(n) amortised</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// staged scan with the overflow guard
while (i &lt; n &amp;&amp; s.charAt(i) == ' ') i++;
if (i &lt; n &amp;&amp; (s.charAt(i) == '+' || s.charAt(i) == '-')) { if (s.charAt(i) == '-') sign = -1; i++; }
while (i &lt; n &amp;&amp; s.charAt(i) &gt;= '0' &amp;&amp; s.charAt(i) &lt;= '9') { int d = s.charAt(i++) - '0';
    if (v &gt; Integer.MAX_VALUE / 10 || (v == Integer.MAX_VALUE / 10 &amp;&amp; d &gt; 7)) return sign == 1 ? Integer.MAX_VALUE : Integer.MIN_VALUE;
    v = v * 10 + d; }

// anagram check
if (s.length() != t.length()) return false;
int[] count = new int[26];
for (int i = 0; i &lt; s.length(); i++) { count[s.charAt(i) - 'a']++; count[t.charAt(i) - 'a']--; }

// expand around a centre: call with (c, c) and (c, c + 1)
while (lo &gt;= 0 &amp;&amp; hi &lt; s.length() &amp;&amp; s.charAt(lo) == s.charAt(hi)) { lo--; hi++; }
return hi - lo - 1;                          // start = c - (len - 1) / 2

// brackets with expected closers
if (c == '(') st.push(')'); else if (c == '[') st.push(']'); else if (c == '{') st.push('}');
else if (st.isEmpty() || st.pop() != c) return false;
// ... after the loop: return st.isEmpty();

// monotonic stack: smallest result after removals
while (sb.length() &gt; 0 &amp;&amp; sb.charAt(sb.length() - 1) &gt; c &amp;&amp; allowedToDrop(top)) sb.setLength(sb.length() - 1);
sb.append(c);</code></pre>
<p><b>Costs</b></p>
<table>
<thead><tr><th>Operation</th><th>Cost</th></tr></thead>
<tbody>
<tr><td><code>charAt</code>, <code>length</code>, <code>sb.setCharAt</code>, <code>sb.setLength(len − 1)</code></td><td>O(1)</td></tr>
<tr><td><code>sb.append</code></td><td>amortised O(1) per char</td></tr>
<tr><td><code>substring</code>, <code>toCharArray</code>, <code>trim</code>, <code>sb.toString</code>, <code>sb.reverse</code></td><td>O(length)</td></tr>
<tr><td><code>sb.insert(i, …)</code>, <code>sb.deleteCharAt(i)</code></td><td>O(len − i): O(n) at the front</td></tr>
<tr><td><code>split(regex)</code></td><td>O(n), plus a regex compile unless the separator is one plain char (or a backslash and one non-alphanumeric char)</td></tr>
<tr><td><code>+=</code> or <code>insert(0, …)</code> in a loop of n steps</td><td>O(n²) chars copied</td></tr>
<tr><td><code>ArrayDeque</code> push, pop, peek, addLast, pollLast</td><td>amortised O(1)</td></tr>
</tbody>
</table>
<p><b>Traps</b></p>
<ul>
<li>Overflow test after the multiplication never fires; a <code>long</code> overflows after 19 digits.</li>
<li><code>split(" ")</code> keeps empty strings; <code>split</code> without <code>trim</code> keeps a leading one; trailing ones vanish unless the limit is −1.</li>
<li><code>Character.isDigit</code> accepts other scripts' digits; test <code>'0'..'9'</code> for ASCII.</li>
<li>Arrays as map keys and <code>a.equals(b)</code> on arrays compare references; counts need separators.</li>
<li><code>c - 'a'</code> only for lower-case letters; spaces and capitals throw.</li>
<li>Expand from even centres too; start is <code>c − (len − 1) / 2</code>; length is <code>hi − lo − 1</code>.</li>
<li>Check <code>isEmpty()</code> before <code>pop()</code>; return <code>isEmpty()</code> at the end; <code>push</code> prints top first.</li>
<li>Compare tokens with <code>equals</code>, never <code>==</code>.</li>
</ul>`,

  references: [
    { title: "Java SE 21 API: String", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/String.html" },
    { title: "Java SE 21 API: StringBuilder", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/StringBuilder.html" },
    { title: "Unicode Standard Annex #29: Unicode Text Segmentation (grapheme clusters)", url: "https://www.unicode.org/reports/tr29/" },
    { title: "CP-Algorithms: Manacher's algorithm", url: "https://cp-algorithms.com/string/manacher.html" },
    { title: "Java SE 21 API: ArrayDeque", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayDeque.html" }
  ]
};
