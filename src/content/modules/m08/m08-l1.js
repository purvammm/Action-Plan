// Lesson 8.1 · One template, proved. Outputs below come from Java 21 runs of the files in
// practice/examples/m08-l1/ (checked by tools/run-examples.mjs).
const CELL = 54;
const strip = (y, marks, cls) => marks.map((m, i) => `<rect class="${cls(i)}" x="${20 + i * CELL}" y="${y}" width="48" height="40" rx="6"/><text class="t" x="${44 + i * CELL}" y="${y + 26}" text-anchor="middle">${m}</text>`).join("");
const row = (x0, y, marks, cls) => marks.map((m, i) => `<rect class="${cls(i)}" x="${x0 + i * 60}" y="${y}" width="54" height="36" rx="6"/><text class="t" x="${x0 + 27 + i * 60}" y="${y + 24}" text-anchor="middle">${m}</text>`).join("");

export default {
  id: "m08-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m01-l2", "m03-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Binary search looks at the middle of a sorted range, decides which half cannot hold the answer, and throws that half away. Twenty looks are enough for a million items. The halving is the easy part. The hard part is saying exactly what the two ends of the range mean, so that the loop always stops, and stops at the right place.</p>`,
  analogy: {
    text: `<p>Finding your train in the thick printed timetable at a station. You open it near the middle, see that the train numbers on that page are larger than yours, and from then on you ignore that page and everything after it. Each look halves the pages still in play, and you stop when one page is left.</p>`,
    limit: `<p>A person never opens a page they have already ruled out, and stops when the train is not there. Code has no such instinct: it needs an invariant to know what is ruled out, and a loop whose range can grow again, like the midpoint bug in this lesson, runs for ever.</p>`
  },
  how: `<p><b>Turn the search into a yes/no question.</b> For a sorted array and a target, ask at each index i: "is <code>nums[i] &gt;= target</code>?". Because the array is sorted, the answers are false for a prefix of the indices and true for the rest: F F F T T T. A question with that shape is called <i>monotone</i>, and what we want is the boundary, the first index where the answer is true. If the target occurs at all, it can only be there. "The first train at or after 08:20", "the first build that fails" and "the smallest speed that is fast enough" are the same search with a different question.</p>
<p><b>The invariant.</b> Keep two indices, lo and hi, with this meaning: the question is false at every index before lo, and true at every index from hi on. The indices in [lo, hi) are not known yet (the first diagram). Start with <code>lo = 0</code> and <code>hi = n</code>, when nothing is known. Index n does not exist; it stands for "every value is smaller than the target", a true answer just past the end that the loop never reads.</p>
<p><b>The midpoint.</b> <code>int mid = lo + (hi - lo) / 2;</code> takes half the width of the unknown range, rounded down, and adds it to lo. While lo &lt; hi this gives lo ≤ mid &lt; hi, so mid is always inside the unknown part. <code>(lo + hi) / 2</code> is the same number in arithmetic but not in Java: with lo = 1 500 000 000 and hi = 2 000 000 000, an answer range that lesson 8.4 will meet, the sum passes 2³¹ − 1 and <code>Overflow.java</code> prints −397 483 648. <code>(lo + hi) &gt;&gt;&gt; 1</code> is also safe for non-negative ints, and it is what the JDK's own <code>Arrays.binarySearch</code> uses.</p>
<p><b>Each branch shrinks the range.</b> If the answer at mid is true, mid may be the first true index, so it stays inside: <code>hi = mid</code>. If it is false, mid and everything before it are false: <code>lo = mid + 1</code>. Because lo ≤ mid &lt; hi, both make hi − lo smaller. For a width w the new width is ⌊w/2⌋ or ⌈w/2⌉ − 1, at most half (the second diagram).</p>
<p><b>Why it stops, and where.</b> hi − lo is a non-negative integer that drops on every iteration, so the loop must end, and it ends with lo == hi. By the invariant everything before lo is false and everything from hi = lo on is true, so lo is the first true index, or n when there is none. Because the width at least halves each time, the loop runs at most ⌊log₂ n⌋ + 1 times. <code>ProbeCount.java</code> tries every n from 1 to 4 096 with every possible boundary, and the worst case equals that bound every time: 14 iterations for n = 10⁴, 20 for 10⁶, and 31 for an answer range of 2·10⁹.</p>
<p><b>Closed or half-open.</b> The classic exact-match search keeps a <i>closed</i> range [lo, hi] with <code>hi = n - 1</code> and the invariant "if the target is present, it is in nums[lo..hi]". It tests for equality and returns on a match; otherwise both branches exclude mid (<code>lo = mid + 1</code> or <code>hi = mid - 1</code>), and the range is empty only when lo &gt; hi, so the loop runs <code>while (lo &lt;= hi)</code>. Both conventions are correct. Bugs come from taking one part from each:</p>
<table>
<thead><tr><th></th><th>Half-open [lo, hi): first true</th><th>Closed [lo, hi]: exact match</th></tr></thead>
<tbody>
<tr><td>Start</td><td><code>lo = 0, hi = n</code></td><td><code>lo = 0, hi = n - 1</code></td></tr>
<tr><td>Loop while</td><td><code>lo &lt; hi</code></td><td><code>lo &lt;= hi</code></td></tr>
<tr><td>Test true</td><td><code>hi = mid</code> (mid may be the answer)</td><td><code>return mid</code> on equality</td></tr>
<tr><td>Otherwise</td><td><code>lo = mid + 1</code></td><td><code>lo = mid + 1</code> or <code>hi = mid - 1</code></td></tr>
<tr><td>After the loop</td><td>lo == hi is the boundary (n if none)</td><td>lo &gt; hi: not present</td></tr>
<tr><td>Mixed-up versions</td><td><code>&lt;=</code> with <code>hi = mid</code> loops; <code>hi = mid - 1</code> skips the answer</td><td><code>hi = mid</code> with <code>&lt;=</code> loops when lo == hi</td></tr>
</tbody>
</table>
<p>This course uses the half-open "first true" search as <i>the</i> template, because the same five lines answer boundaries (8.2), rotated arrays (8.3), answers (8.4) and matrices (8.5). For "the largest x such that…" the question runs true, then false: search for the first false and subtract one. The loop stays the same.</p>
<p><b>Your own bug, replayed.</b> In the 90-day guide your search for the first position in LeetCode 34 had <code>int mid = left = (right - left) / 2;</code>. The line is a chained assignment, so it stores half the width, an offset, in left and in mid; the midpoint is that offset <i>added to</i> left. The termination proof needs left ≤ mid ≤ right on every iteration. With bounds (2, 3) the line gives mid = 0, outside the range, and moves left back from 2 to 0, so the range grows instead of shrinking. On [1, 3, 5, 7] with target 7 the header states go (0, 3), (2, 3), (1, 3), (2, 3): a state repeats, and the loop never ends (the third diagram). The trace below replays it with predictions, and the built-in lesson <a href="#/bugs/lc34-midpoint">The binary search that could run forever</a> keeps it in your review deck.</p>`,
  diagrams: [
    {
      id: "invariant", title: "The invariant of the one template",
      alt: "Eleven cells for indices 0 to 10, where index 10 is n, one past the end. Cells 0 to 2 are marked F: the question is false there, and lo points at index 3. Cells 3 to 6 are marked with a question mark: not known yet. hi points at index 7; cells 7 to 9 are marked T, and the cell for n is also T but is never read. Below: false before lo, unknown in [lo, hi), true from hi on, so the first true index lies in [lo, hi].",
      svg: `<svg viewBox="0 0 640 206" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="185" y="22" text-anchor="middle">lo</text><path class="ar" d="M 185 28 L 185 50"/>
<text class="t t-b" x="401" y="22" text-anchor="middle">hi</text><path class="ar" d="M 401 28 L 401 50"/>
<g>${strip(56, ["F", "F", "F", "?", "?", "?", "?", "T", "T", "T", "T"], i => (i < 3 ? "c-mute" : i < 7 ? "c-box" : i < 10 ? "c-hl" : "c-alt"))}</g>
<g>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<text class="t-s" x="${44 + i * CELL}" y="114" text-anchor="middle">${i}</text>`).join("")}<text class="t-s" x="584" y="114" text-anchor="middle">n</text></g>
<text class="t-s" x="98" y="144" text-anchor="middle">false: [0, lo)</text>
<text class="t-s" x="293" y="144" text-anchor="middle">not known yet: [lo, hi)</text>
<text class="t-s" x="482" y="144" text-anchor="middle">true: [hi, n)</text>
<text class="t-s" x="584" y="160" text-anchor="middle">never read</text>
<text class="t t-b" x="320" y="194" text-anchor="middle">The first true index always lies in [lo, hi].</text>
</svg>`
    },
    {
      id: "shrink", title: "Both branches shrink the unknown range",
      alt: "Top row: an unknown range of width 7, indices 0 to 6, with mid = 0 + 7 / 2 = 3 highlighted. Middle row: if the question is true at mid, hi becomes 3; indices 3 to 6 are known to be true and the unknown range is 0 to 2, width 3. Bottom row: if it is false, lo becomes 4; indices 0 to 3 are known to be false and the unknown range is 4 to 6, width 3. Either way the width drops from 7 to 3, at most half.",
      svg: `<svg viewBox="0 0 600 262" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="100" y="18">lo = 0, hi = 7, width 7: mid = 0 + 7 / 2 = 3</text>
<g>${row(100, 26, ["?", "?", "?", "mid", "?", "?", "?"], i => (i === 3 ? "c-alt" : "c-box"))}</g>
<text class="t-s" x="100" y="100">true at mid: hi = mid = 3, unknown [0, 3), width 3</text>
<g>${row(100, 108, ["?", "?", "?", "T", "T", "T", "T"], i => (i >= 3 ? "c-hl" : "c-box"))}</g>
<text class="t-s" x="100" y="182">false at mid: lo = mid + 1 = 4, unknown [4, 7), width 3</text>
<g>${row(100, 190, ["F", "F", "F", "F", "?", "?", "?"], i => (i <= 3 ? "c-mute" : "c-box"))}</g>
<text class="t t-b" x="300" y="252" text-anchor="middle">New width: w / 2 or (w − 1) / 2, rounded down: at most half.</text>
</svg>`
    },
    {
      id: "bug-cycle", title: "Your midpoint line on [1, 3, 5, 7] with target 7",
      alt: "Four states at the loop header, top to bottom. (0, 3): the line sets mid = left = 1; nums[1] = 3 is below 7, so left = 2. (2, 3), the first wrong state: the line sets mid = left = 0, outside [2, 3]; nums[0] = 1 is below 7, so left = 1. (1, 3): the line sets mid = left = 1; 3 is below 7, so left = 2. (2, 3) again: a state seen before, so the loop repeats for ever and never looks at index 3, where 7 is.",
      svg: `<svg viewBox="0 0 640 236" xmlns="http://www.w3.org/2000/svg">
<rect class="c-box" x="16" y="14" width="80" height="36" rx="6"/><text class="t t-m" x="56" y="37" text-anchor="middle">(0, 3)</text>
<text class="t-s" x="112" y="36">mid = left = (3 − 0) / 2 = 1; nums[1] = 3 &lt; 7, so left = 2</text>
<path class="ar" d="M 56 52 L 56 68"/>
<rect class="c-alt" x="16" y="72" width="80" height="36" rx="6"/><text class="t t-m" x="56" y="95" text-anchor="middle">(2, 3)</text>
<text class="t-s" x="112" y="88">mid = left = (3 − 2) / 2 = 0: outside [2, 3], and left moves back</text>
<text class="t-s" x="112" y="104">nums[0] = 1 &lt; 7, so left = 1 (the first wrong state)</text>
<path class="ar" d="M 56 110 L 56 126"/>
<rect class="c-box" x="16" y="130" width="80" height="36" rx="6"/><text class="t t-m" x="56" y="153" text-anchor="middle">(1, 3)</text>
<text class="t-s" x="112" y="152">mid = left = (3 − 1) / 2 = 1; nums[1] = 3 &lt; 7, so left = 2</text>
<path class="ar" d="M 56 168 L 56 184"/>
<rect class="c-hl" x="16" y="188" width="80" height="36" rx="6"/><text class="t t-m" x="56" y="211" text-anchor="middle">(2, 3)</text>
<text class="t t-b" x="112" y="211">Seen before: the loop repeats for ever and never reads index 3.</text>
</svg>`
    }
  ],
  example: {
    title: "The first train at or after a time, and your bug against the fix",
    tabs: [
      { label: "FirstTrain.java", file: "practice/examples/m08-l1/FirstTrain.java",
        output: "Departures: [05:30, 05:45, 06:50, 07:45, 08:45, 10:00, 10:15, 13:10]\nFirst train at or after 08:20:\n  lo=0 hi=8 width=8 mid=4  08:45 >= 08:20? true  -> hi = 4\n  lo=0 hi=4 width=4 mid=2  06:50 >= 08:20? false -> lo = 3\n  lo=3 hi=4 width=1 mid=3  07:45 >= 08:20? false -> lo = 4\n  stop: lo = hi = 4 after 3 iterations\n  answer: index 4, 08:45\nFirst train at or after 05:00:\n  lo=0 hi=8 width=8 mid=4  08:45 >= 05:00? true  -> hi = 4\n  lo=0 hi=4 width=4 mid=2  06:50 >= 05:00? true  -> hi = 2\n  lo=0 hi=2 width=2 mid=1  05:45 >= 05:00? true  -> hi = 1\n  lo=0 hi=1 width=1 mid=0  05:30 >= 05:00? true  -> hi = 0\n  stop: lo = hi = 0 after 4 iterations\n  answer: index 0, 05:30\nFirst train at or after 14:00:\n  lo=0 hi=8 width=8 mid=4  08:45 >= 14:00? false -> lo = 5\n  lo=5 hi=8 width=3 mid=6  10:15 >= 14:00? false -> lo = 7\n  lo=7 hi=8 width=1 mid=7  13:10 >= 14:00? false -> lo = 8\n  stop: lo = hi = 8 after 3 iterations\n  answer: index 8 = n, no train left today\nA departure at exactly 10:00?\n  lo=0 hi=7 mid=3  07:45\n  lo=4 hi=7 mid=5  10:00\n  answer: 5\nA departure at exactly 10:05?\n  lo=0 hi=7 mid=3  07:45\n  lo=4 hi=7 mid=5  10:00\n  lo=6 hi=7 mid=6  10:15\n  answer: -1\n" },
      { label: "MidpointReplay.java", file: "practice/examples/m08-l1/MidpointReplay.java",
        output: "[1, 3, 5, 7], target 7\n  buggy: (0, 3) (2, 3) (1, 3) (2, 3) -> state repeats: the loop never ends\n  fixed: (0, 3) (2, 3) (3, 3) -> returns 3\n[5, 7, 7, 8, 8, 10], target 8\n  buggy: (0, 5) (3, 5) (2, 5) (2, 5) -> state repeats: the loop never ends\n  fixed: (0, 5) (3, 5) (3, 3) -> returns 3\n[1, 3, 5, 7], target 1\n  buggy: (0, 3) -> returns -1\n  fixed: (0, 3) (0, 0) -> returns 0\n[1, 3, 5, 7], target 3\n  buggy: (0, 3) -> returns 1\n  fixed: (0, 3) (0, 0) -> returns 1\n" },
      { label: "ProbeCount.java", file: "practice/examples/m08-l1/ProbeCount.java",
        output: "Every n from 1 to 4096, every boundary position: the worst case differs from floor(log2 n) + 1 for 0 values of n\nn = 1: worst case 1, floor(log2 n) + 1 = 1\nn = 2: worst case 2, floor(log2 n) + 1 = 2\nn = 3: worst case 2, floor(log2 n) + 1 = 2\nn = 4: worst case 3, floor(log2 n) + 1 = 3\nn = 7: worst case 3, floor(log2 n) + 1 = 3\nn = 8: worst case 4, floor(log2 n) + 1 = 4\nn = 10,000: worst case 14, floor(log2 n) + 1 = 14\nn = 100,000: worst case 17, floor(log2 n) + 1 = 17\nn = 1,000,000: worst case 20, floor(log2 n) + 1 = 20\nn = 2,000,000,000 (an answer range, not an array): floor(log2 n) + 1 = 31\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 FirstTrain.java</code> (and likewise for the others). <code>FirstTrain</code> shows the width falling 8, 4, 1 and the loop stopping when lo meets hi, including the case where no train is left (lo = n). Its second method is the closed convention for an exact match, which returns early or ends with lo &gt; hi. <code>MidpointReplay</code> runs your line and the fixed line side by side: the buggy version cycles on target 7, returns −1 for target 1 because the first run of the line moves left past index 0 before anything is compared, and is right for target 3 by luck. That last case is why a single passing test proves little. <code>ProbeCount</code> checks the iteration bound from the proof by trying every boundary position: the template only ever sees the F…F T…T pattern, never the values.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The first-train search from the worked example runs with t = 06:00 (360) on the same eight departures. Which index does it return, and after how many iterations? Answer as <code>index iterations</code>.</p>`,
      answer: "2 3", accept: ["2 3", "2, 3", "index 2 after 3 iterations", "2 after 3", "index 2, 3 iterations"],
      explain: `<p>(0, 8): mid = 4, 08:45 ≥ 06:00, so hi = 4. (0, 4): mid = 2, 06:50 ≥ 06:00, so hi = 2. (0, 2): mid = 1, 05:45 is earlier, so lo = 2. Now lo = hi = 2: the 06:50 train, after 3 iterations. <code>SixOClock.java</code> prints <code>index 2 after 3 iterations</code>.</p>` },
    { type: "choose", q: `<p>Your loop is <code>while (lo &lt; hi)</code> and the true branch is <code>hi = mid</code>, with <code>mid = lo + (hi - lo) / 2</code>. Which line must the false branch run?</p>`,
      options: [
        { t: "lo = mid + 1;", ok: true, why: "mid is known to be false, so it leaves the range; with lo ≤ mid < hi the width shrinks on both branches." },
        { t: "lo = mid;", ok: false, why: "When hi = lo + 1 the midpoint is lo itself, so lo = mid changes nothing and the loop never ends (P0704#w2 is exactly this version)." },
        { t: "hi = mid - 1;", ok: false, why: "A false answer at mid says nothing about the indices after it; moving hi down throws away the part that holds the boundary." }
      ] },
    { type: "fixbug", q: `<p>This is your search for the first position from LeetCode 34. On <code>[1, 3, 5, 7]</code> with target 7 it never returns. Fix the line that breaks the invariant.</p>`,
      code: "int left = 0, right = nums.length - 1, found = -1;\nwhile (left <= right) {\n    int mid = left = (right - left) / 2;\n    if (nums[mid] == target) {\n        found = mid;\n        right = mid - 1;\n    } else if (nums[mid] < target) {\n        left = mid + 1;\n    } else {\n        right = mid - 1;\n    }\n}\nreturn found;",
      answer: "int mid = left + (right - left) / 2;",
      accept: ["int mid = left + (right - left) / 2;", "int mid = left + (right - left) / 2", "mid = left + (right - left) / 2", "int mid = (left + right) >>> 1;", "int mid = (left + right) >>> 1"],
      explain: `<p>The midpoint is an offset added to left: 0 ≤ (right − left) / 2 ≤ right − left gives left ≤ mid ≤ right, so every branch moves left up or right down and the range shrinks. The buggy line assigns the offset instead, so with bounds (2, 3) it gives mid = 0 and sets left back to 0. <code>MidpointReplay.java</code> prints the buggy states <code>(0, 3) (2, 3) (1, 3) (2, 3)</code> and the fixed ones <code>(0, 3) (2, 3) (3, 3) -&gt; returns 3</code>. <code>Overflow.java</code> confirms how Java reads the line: with left = 2 and right = 3 it leaves <code>mid = 0, left = 0</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m08-l1/SixOClock.java", run: true, output: "index 2 after 3 iterations\n" },
    { file: "practice/examples/m08-l1/Overflow.java", run: true, output: "(lo + hi) / 2      = -397483648\nlo + (hi - lo) / 2 = 1750000000\n(lo + hi) >>> 1    = 1750000000\nint mid = left = (right - left) / 2 with left = 2, right = 3: mid = 0, left = 0\n" }
  ],
  mistakes: [
    { mistake: `<p>Mixing the two conventions: <code>while (lo &lt;= hi)</code> with <code>hi = mid</code>.</p>`, fix: `<p>In a half-open range, lo == hi means "nothing left to decide". The extra iteration takes mid = lo = hi; if the test is true, <code>hi = mid</code> changes nothing and the loop spins (P0704#w1). Pick one row of the table and copy all of it: <code>&lt;</code> with <code>hi = mid</code>, or <code>&lt;=</code> with <code>hi = mid - 1</code>.</p>` },
    { mistake: `<p>Writing <code>lo = mid</code> in the false branch.</p>`, fix: `<p>The midpoint rounds down, so when hi = lo + 1, mid = lo and <code>lo = mid</code> makes no progress. A false mid is ruled out: <code>lo = mid + 1</code>. If you ever need <code>lo = mid</code>, you are searching for a last true: search for the first false instead and subtract one.</p>` },
    { mistake: `<p>Writing <code>hi = mid - 1</code> in the true branch of a first-true search.</p>`, fix: `<p>A true mid may be the very boundary you want, so it must stay in the range. In [1, 3, 5] with target 3 the first probe is the answer, and <code>hi = mid - 1</code> throws it away (P0704#w3).</p>` },
    { mistake: `<p>Computing the midpoint as anything but an offset added to lo: <code>(lo + hi) / 2</code>, or an assignment such as <code>int mid = left = (right - left) / 2;</code>.</p>`, fix: `<p><code>(lo + hi) / 2</code> overflows once lo + hi passes 2³¹ − 1 (−397 483 648 for 1.5·10⁹ and 2·10⁹), and the assignment stores the half-width in left. Write <code>lo + (hi - lo) / 2</code> from memory, then check it on (2, 3): 2 + 1 / 2 = 2, inside the range.</p>` },
    { mistake: `<p>Reading <code>nums[lo]</code> after the loop without checking <code>lo &lt; n</code>.</p>`, fix: `<p>When every value is smaller than the target, the search correctly ends at lo = n, and <code>nums[n]</code> throws <code>ArrayIndexOutOfBoundsException</code> (P0704#w4). n is a legal answer meaning "none": test <code>lo &lt; nums.length</code> first.</p>` }
  ],
  production: `<p>The JDK's <code>Arrays.binarySearch</code> and <code>Collections.binarySearch</code> are closed-convention searches; the Java 21 source computes <code>int mid = (low + high) &gt;&gt;&gt; 1;</code> and returns <code>-(low + 1)</code> when the key is missing (lesson 8.2). That shift is the fix for a real bug: in 2006 Joshua Bloch described how the JDK's own <code>binarySearch</code> had used <code>(low + high) / 2</code> for about nine years, which fails once an array holds around 2³⁰ elements. <code>git bisect</code> is this lesson's template run by hand over a commit history: "is this commit bad?" is false and then true, and about 10 test builds find the first bad commit among 1 000. Database B-tree indexes, such as PostgreSQL's, binary-search the sorted keys inside each page they visit, so a lookup is a few page reads with a binary search in each. In Rail Saathi the "next train from this station" screen is the first-train search of the worked example, over a timetable that changes only when a new schedule is published.</p>`,
  deeper: `<p><b>The round-up midpoint.</b> Some code searches for the last true directly, keeping lo true: <code>if (pred(mid)) lo = mid; else hi = mid - 1;</code>. That needs <code>mid = lo + (hi - lo + 1) / 2</code>, rounding up, because with the ordinary midpoint hi = lo + 1 gives mid = lo and <code>lo = mid</code> never moves. Two midpoints are two chances to get it wrong; "first false minus one" keeps one loop.</p>
<p><b>The two-sentinel style.</b> CP-Algorithms and many competitive programmers write <code>l = -1, r = n, while (r - l &gt; 1)</code>, with pred(l) false and pred(r) true as virtual sentinels and both updates <code>l = m</code> or <code>r = m</code>. It is the same invariant with lo = l + 1, and it ends with r as the first true. Know it so that you can read other people's code; write one style yourself.</p>
<p><b>Why ⌊log₂ n⌋ + 1 is the best possible.</b> A search over n indices can end in n + 1 ways (the boundary at 0, 1, …, n), and every yes/no comparison at most halves the possibilities, so some input needs at least ⌈log₂(n + 1)⌉ comparisons. That number equals ⌊log₂ n⌋ + 1, exactly the template's worst case: no comparison-based search does better.</p>
<p><b>Unknown upper bounds.</b> When the range has no known end (the first bad version among an unbounded number, an answer that could be huge), double hi until the question is true, then binary search between the last two values: O(log answer) probes. This is exponential, or galloping, search. The JDK uses it inside <code>java.util.TimSort</code>, the merge sort behind <code>Arrays.sort</code> for objects: when one run keeps winning a merge, <code>gallopLeft</code> doubles an offset until it passes the key and then runs this lesson's half-open lower bound, <code>while (lastOfs &lt; ofs)</code> with the midpoint <code>lastOfs + ((ofs - lastOfs) &gt;&gt;&gt; 1)</code> (Java 21 source).</p>
<p><b>Recursion.</b> A recursive binary search costs O(log n) stack frames and gains nothing; the loop is O(1) space. Recursion matters only when the halving is part of a larger divide and conquer.</p>`,
  interview: {
    answer: `<p>"The data is sorted, so I'll binary search, but first I turn the question into a yes/no test that's false and then true: here, is nums[i] at least the target? I keep lo and hi with the invariant that the test is false everywhere before lo and true from hi on, starting with lo zero and hi equal to n. While lo is less than hi, I take mid as lo plus half the gap, which can't overflow and keeps mid inside the range. If the test is true, mid might be the first true index, so hi becomes mid; if it's false, lo becomes mid plus one. Both branches shrink hi minus lo, which is a non-negative integer, so the loop terminates, after at most about log₂ n plus one steps, twenty for a million elements. When lo meets hi it's the boundary, or n if nothing qualified, so I check lo is in range before reading nums[lo]. That's O(log n) time and O(1) space. I'd test one element, a target below everything, one above everything, and duplicates."</p>`,
    followups: [
      { q: "How do you know your loop terminates, and after how many iterations?", a: "lo ≤ mid < hi, so hi = mid lowers hi and lo = mid + 1 raises lo: hi − lo is a non-negative integer that drops every time, to at most half. So the loop ends, after at most ⌊log₂ n⌋ + 1 iterations: 14 for 10⁴, 20 for 10⁶." },
      { q: "How would you return the last position of the target instead of the first?", a: "Search for the first index whose value is greater than the target, with the same loop and the test nums[mid] > target, then subtract one. If that index minus one is negative or doesn't hold the target, it isn't present." }
    ]
  },
  recall: {
    line: "First true of a monotone question: lo = 0, hi = n; while (lo < hi) { mid = lo + (hi − lo) / 2; true → hi = mid; false → lo = mid + 1 }. hi − lo shrinks every time: at most ⌊log₂ n⌋ + 1 iterations.",
    cards: [
      { front: "Which cues in a statement point to binary search on an index?", back: "Sorted data, or a yes/no question over indices that flips once from false to true, plus an O(log n) bound or many queries on data that does not change." },
      { front: "What is the invariant of the one template (first true on [lo, hi))?", back: "The test is false at every index before lo and true at every index from hi on, so the first true index lies in [lo, hi]. Start with lo = 0, hi = n." },
      { front: "Why does the half-open template terminate, and after how many iterations at most?", back: "lo ≤ mid < hi, so hi = mid and lo = mid + 1 both shrink hi − lo, a non-negative integer, to at most half: at most ⌊log₂ n⌋ + 1 iterations (14 for 10⁴, 20 for 10⁶)." },
      { front: "What goes wrong with int mid = left = (right - left) / 2; ?", back: "It assigns the half-width to left and mid instead of adding it to left: mid can fall outside [left, right] and left moves back, so states repeat. On [1, 3, 5, 7] with target 7: (2, 3) → (1, 3) → (2, 3). Fix: int mid = left + (right - left) / 2;" },
      { front: "Which Java trap hides in (lo + hi) / 2?", back: "int overflow once lo + hi passes 2³¹ − 1: lo = 1.5·10⁹ and hi = 2·10⁹ give −397 483 648. Use lo + (hi − lo) / 2, or (lo + hi) >>> 1 for non-negative ints." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Binary search", url: "https://cp-algorithms.com/num_methods/binary_search.html" },
    { title: "Java SE 21 API: Arrays.binarySearch(int[], int)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html#binarySearch(int%5B%5D,int)" },
    { title: "Joshua Bloch, Extra, Extra: Read All About It: Nearly All Binary Searches and Mergesorts are Broken (Google Research blog, 2006)", url: "https://research.google/blog/extra-extra-read-all-about-it-nearly-all-binary-searches-and-mergesorts-are-broken/" }
  ],
  quick: [
    { type: "single", q: "With lo = 0 and hi = n, which loop condition goes with hi = mid and lo = mid + 1?",
      options: [
        { t: "while (lo < hi)", ok: true, why: "The half-open range [lo, hi) is empty exactly when lo == hi, and then lo is the boundary." },
        { t: "while (lo <= hi)", ok: false, why: "When lo == hi and the test is true, mid = lo = hi and hi = mid changes nothing: an infinite loop." },
        { t: "while (lo + 1 < hi)", ok: false, why: "It stops with one index still unknown and returns lo without testing it, so it can return a false index as the boundary." }
      ] },
    { type: "short", q: "The template searches an array of 1 000 000 elements. At most how many iterations can the loop run?",
      answers: ["20", "twenty"], why: "⌊log₂ 10⁶⌋ + 1 = 19 + 1 = 20, and ProbeCount.java measures exactly 20 as the worst case over every boundary position." },
    { type: "single", q: "left = 2 and right = 3. After int mid = left = (right - left) / 2; what do mid and left hold?",
      options: [
        { t: "mid = 0 and left = 0", ok: true, why: "(3 − 2) / 2 = 0 is assigned to left, and the value of that assignment, 0, to mid. Overflow.java prints mid = 0, left = 0." },
        { t: "mid = 2 and left = 2", ok: false, why: "That is what left + (right − left) / 2 would give: the offset added to left, which is the fix." },
        { t: "mid = 0 and left = 2", ok: false, why: "A chained assignment writes every variable in the chain, so left changes too; that is what moves left backwards in the replay." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "The data is sorted (or can be sorted once and then queried many times), and the statement asks for O(log n)",
      "\"The first, last or smallest index such that ...\": a yes/no question over indices that is false and then true",
      "Many queries on data that does not change: q · log n instead of q · n",
      "An insert position, the number of values below x, or the nearest value: a boundary rather than an exact match"
    ],
    not: [
      "Not for a single query on unsorted data: a scan is O(n), and sorting first already costs O(n log n)",
      "Not when the question flips more than once, such as \"exactly k\" or \"equal to\" over unsorted values: binary search needs one boundary",
      "Not on a linked list or a stream: each probe needs random access; use a TreeMap (8.6) or one pass",
      "Not when the answer is a pair spread across a sorted array: opposite-end pointers do it in O(n) (6.1)"
    ]
  },
  idea: "Turn the search into a yes/no question that is false and then true, keep the boundary between two indices whose meaning never changes, and halve the unknown part with every look.",
  invariant: "// pred(i) is false for every i < lo and true for every i >= hi; the first true index lies in [lo, hi]",
  correctness: `<p><b>Invariant.</b> pred(i) is false for every index i &lt; lo, and true for every index i ≥ hi inside the range (with hi = n standing for "true", never read).</p>
<p><b>Initialisation.</b> lo = 0 and hi = n: there is no index below 0 and no real index from n on, so both halves of the invariant hold trivially.</p>
<p><b>Maintenance.</b> The loop runs only while lo &lt; hi, so mid = lo + ⌊(hi − lo)/2⌋ satisfies lo ≤ mid &lt; hi and is a real index. If pred(mid) is true, monotonicity makes pred true at every index ≥ mid, so <code>hi = mid</code> keeps the second half of the invariant. If pred(mid) is false, monotonicity makes it false at every index ≤ mid, so <code>lo = mid + 1</code> keeps the first half. Neither assignment touches the other half.</p>
<p><b>Termination.</b> The measure hi − lo is a non-negative integer. With lo ≤ mid &lt; hi, the new value is mid − lo &lt; hi − lo or hi − (mid + 1) &lt; hi − lo, so it strictly decreases and the loop must stop, with lo == hi. Then every index before lo is false and every index from lo on is true: lo is the first true index, or n if pred is false everywhere. For a sorted array and pred(i) = nums[i] ≥ target, if the target occurs at j then nums[j] ≥ target gives j ≥ lo, and nums[lo] is the smallest value ≥ target, so the target occurs exactly when lo &lt; n and nums[lo] == target.</p>
<p><b>The closed variant</b> keeps "if the target is present, it is in nums[lo..hi]". A match returns; otherwise the sorted order rules out mid and one side of it, and both updates exclude mid, so hi − lo + 1 strictly decreases until the range is empty (lo &gt; hi), when the target cannot be present.</p>
<p><b>Where the bug broke it.</b> <code>int mid = left = (right - left) / 2;</code> violates left ≤ mid, and it changes left without any comparison justifying the change, so the measure can grow and a state can repeat.</p>`,
  cost: `<p><b>Iterations.</b> Let w = hi − lo. One iteration leaves ⌊w/2⌋ (true branch) or ⌈w/2⌉ − 1 (false branch), both at most ⌊w/2⌋. Starting from n, after k iterations w ≤ n / 2ᵏ, and w reaches 0 after at most ⌊log₂ n⌋ + 1 iterations: 14 for n = 10⁴, 17 for 10⁵, 20 for 10⁶, 31 for a range of 2·10⁹ (checked exhaustively up to n = 4 096 by <code>ProbeCount.java</code>).</p>
<p><b>Time.</b> Each iteration does O(1) work plus one evaluation of the test: O(log n) for an array, O(log n · cost of the test) in general (lesson 8.4's tests cost O(n) each). For q queries on data that does not change: one O(n log n) sort, then O(q log n).</p>
<p><b>Space.</b> Three ints: O(1). A recursive version uses O(log n) stack frames for nothing.</p>
<p><b>Java collections.</b> <code>int[]</code> access and <code>ArrayList.get</code> are O(1), so a probe is O(1). <code>LinkedList.get(i)</code> walks i nodes, so binary search on a linked list cannot be O(log n): the JDK 21 <code>Collections.binarySearch</code> switches to an iterator-based version for lists that are not <code>RandomAccess</code> once they hold 5 000 or more elements (the <code>BINARYSEARCH_THRESHOLD</code> constant), which still makes O(n) node steps but only O(log n) comparisons. Boxed <code>List&lt;Integer&gt;</code> searches also pay an unboxing per comparison.</p>`,
  template: {
    file: "practice/templates/m08-l1.java",
    varies: `<p>The loop never changes. What varies is the <b>question</b> (<code>nums[i] &gt;= target</code>, <code>nums[i] &gt; target</code>, <code>isBad(i)</code>, <code>works(x)</code>), the <b>range</b> (indices [0, n), or an answer range whose top is known to be true), and what you <b>read after the loop</b>: lo itself (an insert position, a first bad version), lo − 1 for a last true, or a check such as <code>lo &lt; n &amp;&amp; nums[lo] == target</code> for an exact match. In an interview, write the question inline instead of passing an <code>IntPredicate</code>.</p>`
  },
  trace: {
    widget: "binary-search", engine: "midpoint-bug",
    input: { nums: [1, 3, 5, 7], target: 7 },
    intro: `<p>This is the search for the first position from your LeetCode 34 attempt, with your midpoint line exactly as you typed it. Predict mid after each run of the line (it overwrites left as well), then which branch runs. Catch two moments: the first state where mid falls outside [left, right], and the first state at the loop header that you have already seen. The fix and its proof are above; the built-in lesson <a href="#/bugs/lc34-midpoint">The binary search that could run forever</a> replays the same input as a step-through page.</p>`,
    second: { input: { nums: [5, 7, 7, 8, 8, 10], target: 8 }, columns: ["left", "right", "mid", "found"],
      intro: `<p>Now trace the same buggy method on <code>[5, 7, 7, 8, 8, 10]</code> with target 8, LeetCode 34's own first example, without the visualiser. Write one row after each run of the midpoint line (left is the value the line has just written) and one after each comparison. Stop when a row repeats an earlier one, then name the row that holds the first wrong state.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in the one template",
    code: "static int firstTrue(int lo, int hi, IntPredicate pred) {\n    // Invariant: pred is false before lo and true from hi on.\n    while (lo [[1]] hi) {\n        int mid = [[2]];\n        if (pred.test(mid)) [[3]];\n        else [[4]];\n    }\n    return [[5]];\n}",
    blanks: [
      { answer: "<", options: ["<", "<=", "+ 1 <"], why: "The half-open range is empty when lo == hi. With <= the loop runs once more with mid = lo = hi, and hi = mid changes nothing (P0704#w1). lo + 1 < hi stops with one index untested." },
      { answer: "lo + (hi - lo) / 2", options: ["lo + (hi - lo) / 2", "(lo + hi) / 2", "lo = (hi - lo) / 2", "(hi - lo) / 2"], why: "Half the width added to lo keeps lo ≤ mid < hi and cannot overflow. (lo + hi) / 2 overflows past 2³¹ − 1; lo = (hi - lo) / 2 is your LeetCode 34 line, which overwrites lo; (hi - lo) / 2 alone is an offset, not a position." },
      { answer: "hi = mid", options: ["hi = mid", "hi = mid - 1", "lo = mid"], why: "A true mid may be the first true index, so it stays in the range. hi = mid - 1 throws it away (P0704#w3); lo = mid moves the wrong end." },
      { answer: "lo = mid + 1", options: ["lo = mid + 1", "lo = mid", "hi = mid - 1"], why: "A false mid is ruled out. lo = mid makes no progress when hi = lo + 1 (P0704#w2); hi = mid - 1 discards the part that holds the boundary." },
      { answer: "lo", options: ["lo", "lo - 1", "lo + 1"], why: "When the loop ends lo == hi, the first true index (or the original hi if nothing is true). lo − 1 is the last false, which is what a last-true search reads." }
    ]
  },
  ladder: {
    warmup: ["P0035"],
    core: ["P0704", "P0744"],
    stretch: ["P0034"],
    disguised: ["P0528"],
    deeper: [
      { title: "Codeforces EDU (ITMO Academy pilot course): Binary search, steps 1 to 4 (free account needed)", url: "https://codeforces.com/edu/course/2/lesson/6" },
      { title: "AtCoder ABC 143 D Triangles", url: "https://atcoder.jp/contests/abc143/tasks/abc143_d" }
    ]
  },
  bugs: [{ ref: "P0034#w1" }, { ref: "P0704#w1" }, { ref: "P0704#w2" }, { ref: "P0704#w3" }],
  whatIf: [
    { q: "What if the array has duplicates and you must return the first copy of the target?", a: "The half-open template already returns the first index with nums[i] >= target, which is the first copy when the target occurs. The closed exact-match search does not: it returns whichever copy it hits first. Lesson 8.2 builds every boundary from this." },
    { q: "What if the values sit in a linked list instead of an array?", a: "Each probe would walk up to n nodes, so the search becomes O(n) and gains nothing over a scan. Keep the data in an array or ArrayList, or in a TreeMap or TreeSet, which is a balanced search tree with O(log n) queries (8.6)." },
    { q: "What if there is no array at all, only a function isBad(version) that is false and then true?", a: "Nothing changes: the template only ever calls the question at mid. Search [1, n + 1) for the first true. That is First Bad Version, and the same move turns into binary search on the answer in lesson 8.4." },
    { q: "What if the range of candidates goes up to 4·10⁹ or 10¹⁸?", a: "int cannot hold the bounds, and lo + hi overflows even sooner. Use long lo, hi and mid with mid = lo + (hi − lo) / 2; the loop is unchanged and runs at most about 63 times." }
  ],
  contrast: {
    pattern: "two-pointers",
    text: `<p><b>Binary search or opposite-end pointers?</b> Both need sorted data. Use binary search when each question is about one value or one boundary: is x present, where would x go, how many values are below x, many times over. Use two pointers when the question is about a pair across the array, such as two values with a given sum: binary searching the partner of every element costs O(n log n), while the pair walk of lesson 6.1 is O(n). The cue is "one target per query" against "a relation between two elements".</p>`
  }
};
