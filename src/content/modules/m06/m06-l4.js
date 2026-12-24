// Lesson 6.4 · Variable windows.
const S = ["a", "b", "c", "b", "d", "e"];
const row = (y, cls) => S.map((ch, i) => `<rect class="${cls(i)}" x="${60 + i * 80}" y="${y}" width="64" height="40" rx="6"/><text class="t" x="${92 + i * 80}" y="${y + 26}" text-anchor="middle">${ch}</text>`).join("");

export default {
  id: "m06-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m06-l3", "m03-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A variable window grows and shrinks. You push its right end forward one step at a time, and whenever the window breaks the rule you care about (too many late days, a repeated letter), you pull its left end forward until the rule holds again. Neither end ever moves backwards, so the whole scan takes at most about 2n steps, however often the window shrinks.</p>`,
  analogy: {
    text: `<p>A caterpillar crawling along a branch. Its head reaches forward one step at a time; when its body is stretched further than it can hold, the tail moves up until the caterpillar is comfortable again. Neither the head nor the tail ever goes back, so after crawling the whole branch each of them has covered its length exactly once.</p>`,
    limit: `<p>A caterpillar's length is fixed by its body, whereas the window's length is set only by the rule, and the rule has to be one that moving the tail can repair: with negative numbers in a sum it cannot, which is the subject of lesson 6.6.</p>`
  },
  how: `<p><b>Valid windows.</b> Many questions ask for the longest or the shortest contiguous stretch that obeys a rule: at most k zeros, no repeated character, a sum of at least the target, every character of t covered. Call a window <i>valid</i> when it obeys the rule. A variable window works when validity is <i>monotone</i>. For "longest" questions, every window inside a valid window must be valid too, so shrinking never breaks it. For "shortest" questions, every window that contains a valid window must be valid too, so growing never breaks it.</p>
<p><b>Longest valid: expand, shrink until valid, record.</b> For each right, add <code>s[right]</code> to the state. While the window is invalid, remove <code>s[left]</code> and move left on. Now the window is valid, and left is the smallest start that makes a window ending at right valid, so <code>right − left + 1</code> is the longest valid window that ends here: record it (diagram). Longest Substring Without Repeating Characters (3), Longest Repeating Character Replacement (424: valid when length − the most frequent count ≤ k) and Max Consecutive Ones III (1004: at most k zeros) all have this shape.</p>
<p><b>Shortest valid: expand, then record and shrink while valid.</b> For each right, add <code>s[right]</code>. While the window is valid, record its length, then remove <code>s[left]</code> and move left on. The record happens inside the loop, before each shrink, because that is where the window is valid, and it gets shorter with every step. Minimum Size Subarray Sum (209: positive values, sum ≥ target) and Minimum Window Substring (76: the window covers every character of t) have this shape.</p>
<p><b>The difference in one line.</b> Longest: shrink until valid, then record after the loop. Shortest: record inside the loop, then shrink while valid. Mixing them up records invalid windows or skips valid ones.</p>
<p><b>Why a loop inside a loop is still O(n).</b> right moves n times. left only moves forwards and never passes right + 1, so over the whole run it moves at most n times in total, however those moves are spread over the steps of right. Each move does O(1) work, so the scan makes at most 2n moves: amortised O(1) per element. It is the aggregate argument of lesson 3.4: count the total work over the whole run, not the worst single step.</p>
<p><b>What the state is.</b> Whatever lets you test validity in O(1) after each move: a counter of zeros; an <code>int[128]</code> of character counts, where only the character that just entered can be repeated, so the while condition tests just that one; a running sum; or for 76 a <code>need</code> array plus <code>missing</code>, the number of characters of t still uncovered, with the window valid exactly when <code>missing == 0</code>.</p>`,
  diagrams: [
    {
      id: "expand-shrink", title: "Expand, then shrink until valid",
      alt: "The string a b c b d e at indices 0 to 5. At right = 3 the second b enters: the window 0 to 3, a b c b, holds b twice, so it is invalid. The shrink loop removes a at index 0 and then b at index 1, so left jumps from 0 to 2 in one step of right, and the window c b at indices 2 to 3 is valid. Over the whole scan left still moves at most 6 times in total.",
      svg: `<svg viewBox="0 0 600 260" xmlns="http://www.w3.org/2000/svg">
<g>${S.map((ch, i) => `<text class="t-s" x="${92 + i * 80}" y="28" text-anchor="middle">${i}</text>`).join("")}</g>
<text class="t-s" x="8" y="62">expand</text>
<g>${row(38, i => (i <= 3 ? "c-alt" : "c-box"))}</g>
<text class="t-s" x="60" y="100">right = 3: b enters and count[b] = 2, so [0, 3] is invalid</text>
<text class="t-s" x="8" y="152">shrink</text>
<g>${row(128, i => (i <= 1 ? "c-mute" : i <= 3 ? "c-hl" : "c-box"))}</g>
<text class="t-s" x="92" y="190" text-anchor="middle">a leaves</text>
<text class="t-s" x="172" y="190" text-anchor="middle">b leaves</text>
<text class="t-s" x="60" y="214">left moves from 0 to 2 in one step of right; [2, 3] = "cb" is valid (best stays 3)</text>
<text class="t t-b" x="60" y="246">Over the whole scan: right moves 6 times, left at most 6.</text>
</svg>`
    }
  ],
  example: {
    title: "Punctuality stretches and AC coach runs",
    tabs: [
      { label: "OnTimeStretches.java", file: "practice/examples/m06-l4/OnTimeStretches.java",
        output: "days OOLOLLOOOLOOLO: longest stretch with at most 2 late = 8 (brute force 8)\n  right moved 14 times, left moved 6 times\ncoaches GSAGSAAGSSAGAS: shortest run with 3 AC = 5 (brute force 5)\nn = 100000, k = 50: best 262, right moves 100000, left moves 99837 (never more than n each)\n" }
    ],
    note: `<p>Run it with <code>java --source 21 OnTimeStretches.java</code>. The two methods are the two shapes side by side: <code>longestWithFewLate</code> shrinks until valid and records after its while loop; <code>shortestWithAc</code> records inside its while loop, before each shrink. The brute forces try every start, O(n²), and agree. The last line counts the moves on a year of 100 000 seeded random days: right moves 100 000 times and left 99 837 times, so the inner loop ran 99 837 times in total, not per step.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The longest-valid loop for "at most k late days" runs on <code>"LOOLOOL"</code> with k = 1. What does it return, and where is left after the last step? Answer as <code>best left</code>.</p>`,
      answer: "5 4", accept: ["5 4", "5, 4", "best 5 left 4", "5 and 4"],
      explain: `<p>The window grows to "LOO" (3). At right = 3 the second L enters; the first L leaves and left = 1. "OOLOO" (1 to 5) has length 5. At right = 6 the third L enters, and left must pass O, O and L to reach 4, so the last window is 4 to 6. <code>LateWindow.java</code> prints <code>best 5, left after each step: 0 0 0 1 1 1 4</code>.</p>` },
    { type: "choose", q: `<p>In a shortest-valid loop (for example, the shortest run with at least k AC coaches), where must the length be recorded?</p>`,
      options: [
        { t: "Inside the while loop that runs while the window is valid, before left moves", ok: true, why: "That is exactly where the window is valid, and each pass of the loop measures a shorter valid window." },
        { t: "After the while loop, as in the longest-valid shape", ok: false, why: "After the loop the window has just become invalid, so its length is not an answer." },
        { t: "Before the while loop, right after the element enters", ok: false, why: "The window may still be invalid there, and the shorter valid windows found by shrinking would never be recorded." }
      ] },
    { type: "fixbug", q: `<p>This method should return the length of the shortest run with at least k AC coaches ('A'). On <code>"GGAA"</code> with k = 2 it returns 4 instead of 2. Fix the line that starts the shrink.</p>`,
      code: "for (int right = 0; right < coaches.length(); right++) {\n    if (coaches.charAt(right) == 'A') ac++;\n    if (ac >= k) {\n        best = Math.min(best, right - left + 1);\n        if (coaches.charAt(left) == 'A') ac--;\n        left++;\n    }\n}",
      answer: "while (ac >= k) {",
      accept: ["while (ac >= k) {", "while (ac >= k)", "while(ac>=k){", "while (ac >= k){"],
      explain: `<p>With <code>if</code>, the window shrinks by one step per expansion. At right = 3 it records "GGAA" (4) and drops one G, but "GAA" and "AA" are still valid and are never measured. A <code>while</code> keeps recording and shrinking until the window is invalid. <code>ShrinkBug.java</code> prints <code>buggy: 4, fixed: 2</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m06-l4/LateWindow.java", run: true, output: "best 5, left after each step: 0 0 0 1 1 1 4\n" },
    { file: "practice/examples/m06-l4/ShrinkBug.java", run: true, output: "buggy: 4, fixed: 2\n" },
    { file: "practice/examples/m06-l4/NonShrinking.java", run: true, output: "200000 random 0/1 arrays, mismatches: 0\n" }
  ],
  mistakes: [
    { mistake: `<p>Shrinking once (<code>if</code>) instead of until valid (<code>while</code>).</p>`, fix: `<p>One step of right can require several steps of left: on "abbc" the window must lose both "a" and the first "b". With <code>if</code>, Longest Substring Without Repeating Characters reports 3 for "abbc" instead of 2, and shortest-valid loops miss shorter windows.</p>` },
    { mistake: `<p>Recording in the wrong place: inside the shrink loop for a longest question, or after it for a shortest question.</p>`, fix: `<p>Record where the window is valid: after "shrink until valid" for longest, before each shrink inside "while valid" for shortest.</p>` },
    { mistake: `<p>Moving left without removing <code>s[left]</code> from the state.</p>`, fix: `<p>The counts then describe letters that are no longer in the window, and the validity test lies. Write the removal and <code>left++</code> together, or as <code>count[s.charAt(left++)]--</code>.</p>` },
    { mistake: `<p>Jumping left to the last index of the repeated character + 1 without taking the maximum with the current left.</p>`, fix: `<p>The last copy may already be outside the window, and left would move backwards: "abba" gives 3 instead of 2. Use <code>left = Math.max(left, last[c] + 1)</code>.</p>` },
    { mistake: `<p>Sizing the count array for lower-case letters (<code>int[26]</code> with <code>c − 'a'</code>) when the input may hold spaces, digits and symbols.</p>`, fix: `<p>A space gives index ' ' − 'a' = −65 and an <code>ArrayIndexOutOfBoundsException</code>. Read the constraints; use <code>int[128]</code> for ASCII.</p>` }
  ],
  production: `<p>Variable windows appear wherever a system keeps "the recent events that still matter". A rate limiter that allows at most N requests in any 60 seconds keeps a queue of timestamps, adds each request at the back and evicts from the front while the oldest is too old: a variable window over time, amortised O(1) per request. Log and trace analysis asks for the shortest time span that contains one event of each kind (the shape of Minimum Window Substring over an event stream). Networking uses the word too: TCP's sliding window bounds the bytes in flight between the oldest unacknowledged byte and the limit the receiver allows, and its left edge only moves forwards as acknowledgements arrive, although it is a flow-control limit rather than a search. In Rail Saathi, "the longest run of days with at most two late arrivals" is the punctuality report, and "the shortest stretch of a route that passes through every zone on a ticket" is a shortest covering window.</p>`,
  deeper: `<p><b>The window that never shrinks.</b> For a longest question whose validity test looks at the whole window (such as <code>zeros &gt; k</code>), replacing <code>while</code> by <code>if</code> still returns the right length: the window then never gets shorter, slides along at the best length found so far, and grows only when the grown window is valid. The final window may be invalid, but its length is the answer. The trick fails when the test looks only at the entering element, as in Longest Substring Without Repeating Characters (an invalid window can then grow: "abbc"), and it breaks shortest questions ("GGAA" in the try-it above). <code>NonShrinking.java</code> compares the two versions for "at most k zeros" on 200 000 seeded random arrays and finds no mismatch. In an interview, write <code>while</code> and say why.</p>
<p><b>Jumping instead of crawling.</b> For "no repeats", store the last index of every character and set <code>left = Math.max(left, last[c] + 1)</code>. It is still O(n), with fewer steps, and the maximum is essential.</p>
<p><b>The maxCount shortcut in 424.</b> The window is valid when its length minus its most frequent count is at most k. Keeping <code>maxCount</code> as the highest count ever seen, never lowered, still gives the right answer, because a longer window can only beat the best when some letter reaches a higher count. It turns O(26n) into O(n), but it is subtle and easy to defend badly; the O(26n) version is fine at n = 10⁵.</p>
<p><b>When validity is not monotone.</b> "Exactly k distinct values" is neither preserved by shrinking nor by growing, so the windows with that property do not form a range for each right. Count them as atMost(k) − atMost(k − 1) (lesson 6.5). A sum rule with negative values is not monotone either (lesson 6.6).</p>`,
  interview: {
    answer: `<p>"The question asks for the longest contiguous stretch where the rule holds, and the rule can only break as the stretch grows, so I'll use a variable sliding window. I move right one step at a time and add its element to my state, here a count of zeros. While the window has more than k zeros, I remove the element at left and move left forward. After that the window is valid and left is the smallest start that works for this right, so right minus left plus one is the best window ending here, and I keep the maximum. The invariant is: after shrinking, the window is valid and cannot start any earlier. Both pointers only move forward, so left moves at most n times over the whole run and the total is O(n), with O(1) extra space. For the shortest valid window I'd flip it: while the window is valid, record its length, then shrink. I'd test k = 0, no zeros at all, all zeros, and the best window at the very end."</p>`,
    followups: [
      { q: "There's a while loop inside a for loop. Why isn't this O(n²)?", a: "Because left only moves forward and never passes right + 1, the inner loop runs at most n times over the whole scan, not n times per step of right. With right's n steps that's at most 2n moves, so O(n) in total, amortised O(1) per element." },
      { q: "Would this still work if values could be negative and the rule were a sum of at most k?", a: "No. With negatives, removing an element can make the sum go up, so shrinking doesn't restore validity and a start can be dropped too early. I'd switch to prefix sums with a structure over them, which lesson 6.6 covers." }
    ]
  },
  recall: {
    line: "Longest valid: expand, shrink while invalid, record after. Shortest valid: expand, record and shrink while valid. left only moves forwards, so at most 2n moves: O(n).",
    cards: [
      { front: "Which cue points to a variable sliding window?", back: "The longest or shortest contiguous stretch with a rule that shrinking repairs (longest) or growing keeps (shortest), with non-negative values when the rule is a sum." },
      { front: "Invariant of the longest-valid loop, after the shrink loop?", back: "[left, right] is valid, and left is the smallest start that keeps a window ending at right valid; so record right − left + 1." },
      { front: "Where do you record in a longest-valid loop and in a shortest-valid loop?", back: "Longest: after shrinking until valid. Shortest: inside the loop that runs while the window is valid, before each shrink." },
      { front: "Why is the expand-and-shrink scan O(n) despite the nested loop?", back: "right moves n times and left moves at most n times in total, because it never goes back: at most 2n O(1) moves." },
      { front: "Java trap: int[26] with c - 'a' for Longest Substring Without Repeating Characters?", back: "The input can contain spaces, digits and symbols: ' ' - 'a' = -65 throws ArrayIndexOutOfBoundsException. Use int[128] for ASCII." }
    ]
  },
  references: [
    { title: "USACO Guide: Two Pointers (the sliding window variation)", url: "https://usaco.guide/silver/two-pointers" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 8 (two pointers and amortised analysis)", url: "https://cses.fi/book/book.pdf" }
  ],
  quick: [
    { type: "single", q: "In a longest-valid loop, when do you record right − left + 1?",
      options: [
        { t: "After the loop that shrinks while the window is invalid", ok: true, why: "Only then is the window valid, and it is the longest valid window ending at right." },
        { t: "Inside the shrink loop, before each step of left", ok: false, why: "Inside that loop the window is invalid, so its length is not an answer." },
        { t: "Right after the new element enters", ok: false, why: "The new element may have made the window invalid." }
      ] },
    { type: "short", q: "During the whole scan of an array of length n, at most how many times does left move in total?",
      answers: ["n", "n times", "at most n"], why: "left starts at 0, only moves forwards and never passes right + 1 ≤ n, so its total movement is at most n." },
    { type: "single", q: "For which rule is a variable window NOT safe?",
      options: [
        { t: "The sum of the window is at most k, and values may be negative", ok: true, why: "Removing a negative value raises the sum, so shrinking does not reliably repair an invalid window." },
        { t: "The window contains at most k zeros", ok: false, why: "Removing elements can only lower the zero count, so shrinking repairs it." },
        { t: "No character occurs twice in the window", ok: false, why: "Removing characters can only remove repeats." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "The longest or shortest contiguous subarray or substring with a rule: at most k of something, no repeats, a sum of at least a target, covers every character of t",
      "Shrinking a valid window keeps it valid (longest), or growing a valid window keeps it valid (shortest)",
      "All values are non-negative when the rule is about a sum",
      "n up to 10⁵ or more, so trying all O(n²) start and end pairs is too slow"
    ],
    not: [
      "Not when values can be negative and the rule is about a sum: shrinking can raise the sum; use prefix sums (6.6)",
      "Not when you must count subarrays with exactly k of something: use atMost(k) − atMost(k − 1) (6.5)",
      "Not for a subsequence, where the chosen elements need not be adjacent: that is usually DP or greedy"
    ]
  },
  idea: "Grow the window on the right and move its left end forward only as far as the rule requires; both ends only move forwards, so every element enters once and leaves at most once.",
  invariant: "// after shrinking: window [left, right] is valid, and no window [i, right] with i < left is valid",
  correctness: `<p><b>Longest valid, as a loop invariant.</b> Assume every window inside a valid window is valid. Claim: after the shrink loop at step right, [left, right] is valid and no window [i, right] with i &lt; left is valid. <i>Initialisation:</i> before step 0, left = 0 and there are no earlier starts. <i>Maintenance:</i> for any start i below the previous left, [i, right − 1] was invalid, so [i, right], which contains it, is invalid as well (if it were valid, the window inside it would be too). The shrink loop then moves left forwards exactly until [left, right] is valid; it always stops, at the latest at right + 1, where the window is empty. So every start before the new left is invalid, which restores the claim. <i>Termination:</i> at each step the longest valid window ending at right is [left, right], and it is recorded; the maximum over all right is the longest valid window overall.</p>
<p><b>Shortest valid.</b> Assume every window that contains a valid window is valid. Claim: when the shrink loop ends at step right, [left, right] is invalid, and every start i &lt; left has had its shortest valid window recorded. A start i leaves only when [i, right] is valid; [i, right − 1] was invalid, or i would have left at an earlier step, so [i, right] is the shortest valid window that starts at i, and it is recorded just before i leaves. At the end, [left, n − 1] is invalid, so by monotonicity no window starting at left or later is valid. Every valid window's start has therefore had its shortest window recorded, and the minimum of those is the answer.</p>`,
  cost: `<p><b>Moves.</b> right takes n values. left never decreases and never exceeds right + 1, so the shrink loop runs at most n times over the whole scan. Each expansion and each shrink does O(1) work on the state, so the scan is O(n) time, amortised O(1) per element.</p>
<p><b>State.</b> A counter or a running sum: O(1) space. An <code>int[128]</code> for ASCII is 512 bytes; an <code>int[65536]</code> indexed by any <code>char</code> is 256 KB, allocated once. A <code>HashMap</code> state is O(1) expected per update, plus boxing. Some validity tests cost more than O(1): 424 scans the 26 counts for the most frequent letter, O(26n) in total, and 76 builds <code>need</code> from t first, O(|s| + |t|).</p>
<p><b>The brute force.</b> All n(n + 1)/2 windows, each tested incrementally in O(1): O(n²), about 5 · 10⁹ steps at n = 10⁵, far too slow.</p>`,
  template: {
    file: "practice/templates/m06-l4.java",
    varies: `<p>What varies between problems: the <b>state</b> (a counter, a count array, a sum, or need plus missing), the <b>validity test</b> (zeros ≤ k, count[c] ≤ 1, length − maxCount ≤ k, sum ≥ target, missing == 0), and the <b>shape</b>: longest (shrink until valid, record after the loop) or shortest (record, then shrink, while valid). When only the entering element can break the rule, test just that element in the while condition.</p>`
  },
  trace: {
    widget: "array", engine: "longest-distinct",
    input: { s: "abcbde" },
    intro: `<p>The rule here is "no character twice". Predict each step: which character enters, whether the window must shrink and how far left moves, and the best length so far. At right = 3 the window shrinks twice in a row: predict both steps.</p>`,
    second: { input: { s: "acbca" }, columns: ["left", "right", "c", "best"],
      intro: `<p>Now fill the table for a second input without the visualiser: one row after each expansion, after each shrink step and after each new best. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the shortest-valid window in order and indent it",
    lines: [
      { code: "int left = 0, count = 0, best = Integer.MAX_VALUE;", indent: 0 },
      { code: "for (int right = 0; right < nums.length; right++) {", indent: 0 },
      { code: "if (nums[right] == target) count++;", indent: 1 },
      { code: "while (count >= k) {", indent: 1 },
      { code: "best = Math.min(best, right - left + 1);", indent: 2 },
      { code: "if (nums[left] == target) count--;", indent: 2 },
      { code: "left++;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return best == Integer.MAX_VALUE ? 0 : best;", indent: 0 }
    ],
    distractors: [
      { code: "if (count >= k) {", indent: 1, defect: "invariant", why: "One shrink per expansion leaves shorter valid windows unmeasured: on GGAA with k = 2 it returns 4 instead of 2 (the same slip is P0209#w2)." },
      { code: "while (count > k) {", indent: 1, defect: "off-by-one", why: "A window with exactly k copies is valid too; the strict test skips it (like testing sum > target in P0209#w1)." },
      { code: "return best;", indent: 0, defect: "edge-case", why: "When no window is valid, best is still Integer.MAX_VALUE; the contract asks for 0 (P0209#w3)." }
    ]
  },
  ladder: {
    warmup: ["P1004", "P1493"],
    core: ["P0003", "P0424", "P0209"],
    stretch: ["P0076", "P1695"],
    disguised: ["P0904", "P0713"],
    deeper: [
      { title: "CSES 1141 Playlist", url: "https://cses.fi/problemset/task/1141" },
      { title: "CSES 1660 Subarray Sums I", url: "https://cses.fi/problemset/task/1660" }
    ]
  },
  bugs: [{ ref: "P0003#w1" }, { ref: "P0003#w2" }, { ref: "P0424#w2" }, { ref: "P0076#w2" }],
  whatIf: [
    { q: "What if values can be negative and the rule is a sum of at least k?", a: "Shrinking can raise the sum and growing can lower it, so validity is not monotone and the window drops starts too early. Use prefix sums with a monotonic deque of start indices (862, lesson 6.6)." },
    { q: "What if you need the number of valid windows instead of the longest one?", a: "For an 'at most' rule, after shrinking every start in [left, right] is valid with this right, so add right − left + 1 at each step. That is lesson 6.5." },
    { q: "What if the elements arrive as a stream and you must report the best window after each one?", a: "The scan is already online: each new element is one expansion plus some shrinks. Keep the elements of the current window in an ArrayDeque if you need them to shrink later; memory is the window size, not the stream." },
    { q: "What if the alphabet is all of Unicode?", a: "An array indexed by char becomes 65 536 ints, which is still fine once; for code points beyond char, or many short calls, use a HashMap<Integer, Integer> and remove keys whose count reaches 0." }
  ],
  contrast: {
    pattern: "prefix-sums",
    text: `<p><b>Variable window or prefix sums with a hash map?</b> Look at the signs and the question. With all values positive (or non-negative) and a question about the longest or shortest stretch, a window is correct and uses O(1) space: Minimum Size Subarray Sum (209). With negative values allowed, or a count of subarrays with an exact sum, use prefix sums with a map: Subarray Sum Equals K (560). Saying which of the two applies, and why, before coding is exactly what practice session 3 asks for.</p>`
  }
};
