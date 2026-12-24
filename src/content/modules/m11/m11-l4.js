// Lesson 11.4 · Monotonic stack applications: the histogram, its 2-D extension, convoys (car fleet),
// spans, and the contribution technique with careful handling of equal values.
const H = [2, 4, 5, 3, 1];
const hb = (v, i) => `<rect class="${i === 3 ? "c-hl" : i === 0 || i === 4 ? "c-alt" : "c-box"}" x="${40 + i * 100}" y="${200 - v * 30}" width="76" height="${v * 30}" rx="4"/><text class="t" x="${78 + i * 100}" y="${192 - v * 30}" text-anchor="middle">${v}</text><text class="t-s" x="${78 + i * 100}" y="220" text-anchor="middle">${i}</text>`;
const A = [3, 1, 3, 2];
const ac = (v, i) => `<rect class="${i === 2 ? "c-hl" : "c-box"}" x="${60 + i * 110}" y="70" width="90" height="40" rx="6"/><text class="t" x="${105 + i * 110}" y="96" text-anchor="middle">${v}</text><text class="t-s" x="${105 + i * 110}" y="128" text-anchor="middle">${i}</text>`;

export default {
  id: "m11-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m11-l3", "m05-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Many hard-looking questions become easy if you fix one element as the one that limits the answer: the lowest bar of a rectangle, the smallest value of a stretch, the slowest train in a convoy. Then each element only needs to know how far it reaches before something beats it on each side, and the monotonic stack of lesson 11.3 finds those limits for every element in one pass. Add up or compare what each element can claim, and you have the answer.</p>`,
  analogy: {
    text: `<p>A Rail Saathi platform at Vijayawada has a row of pillars of different heights, and an advertiser wants the largest rectangular banner that fits under them. Pick a pillar as the lowest point of the banner: the banner can stretch left and right until it meets a lower pillar. Do that for every pillar, keep the biggest banner, and nothing has been missed, because every banner has some lowest pillar under it.</p>`,
    limit: `<p>Measuring every pillar in both directions with a tape would take a long walk per pillar; the stack finds all the stopping points in one walk along the platform, which the analogy does not show.</p>`
  },
  how: `<p><b>Fix the limiting element.</b> Every rectangle in a histogram has a lowest bar, every subarray has a minimum, every convoy has a slowest train at its front. So instead of enumerating the candidates (O(n²) rectangles or subarrays), go through the elements and ask what each one limits. That question always needs the nearest element on each side that beats it, which is the nearest-smaller (or greater) question of lesson 11.3.</p>
<p><b>Largest rectangle in a histogram (84).</b> The widest rectangle whose height is exactly <code>heights[i]</code> stretches left to the nearest lower bar and right to the nearest lower bar; if they sit at <code>left</code> and <code>right</code>, its width is <code>right − left − 1</code>. The best of these n rectangles is the answer. One pass finds both boundaries: keep bar indices with strictly increasing heights. When a bar no taller than the top arrives at i, the top cannot extend past i, so pop it. Its right boundary is i, and its left boundary is the bar now on top (or −1 if the stack is empty), because that bar is lower and everything between them was taller and already popped. Treat index n as a bar of height 0, so that every bar is popped and measured. Each bar is pushed once and popped once: O(n).</p>
<p><b>Equal heights.</b> With <code>&gt;=</code> in the pop test, a bar is popped by an equal bar, and its rectangle is measured too narrow. That is harmless: the last bar of a run of equal heights is popped by a truly lower bar, and its measured width covers the whole run, so the maximum is still found. The trace below shows it with two bars of height 4.</p>
<p><b>The 2-D extension (85).</b> In a 0/1 matrix, the largest rectangle of 1s has a bottom row. For each row, let <code>heights[c]</code> be the number of consecutive 1s ending at that row in column c (reset to 0 at a 0). Every all-1 rectangle whose bottom edge is on this row is a rectangle in that histogram, so running the histogram scan on each row and keeping the best gives the answer in O(rows × cols).</p>
<p><b>Spans (901).</b> The span of today's price is the number of consecutive days up to today whose price was not higher. Keep (price, span) pairs with strictly decreasing prices: a new price pops every pair it is at least as high as and adds their spans to its own. That is the previous-greater question answered online, one call per day, O(1) amortised.</p>
<p><b>Convoys: car fleet (853).</b> On a single track, a faster train that catches a slower one ahead must stay behind it. Sort the trains by position, nearest the terminus first, and compute each one's arrival time if it ran alone, as a <code>double</code>. Walking backwards from the front, a train whose time is not later than the convoy ahead catches it and joins; a train with a later time starts a new convoy. The convoy times form an increasing stack, and only its top is ever compared, so a running maximum does the same job. O(n log n) for the sort.</p>
<p><b>The contribution technique (907).</b> To add up the minimum of every subarray, turn the sum around: for each element, count the subarrays in which it is the minimum and add <code>arr[i] × count</code>. If the nearest smaller element on the left is at p and on the right at q, then <code>arr[i]</code> is the minimum of every subarray that starts in <code>p + 1 .. i</code> and ends in <code>i .. q − 1</code>: <code>(i − p) × (q − i)</code> subarrays, choosing a start and an end independently. Two monotonic-stack passes give all the boundaries, so the whole sum is O(n) instead of O(n²).</p>
<p><b>Careful with equal values.</b> In <code>[2, 2]</code> the subarray <code>[2, 2]</code> has two minimums, and it must be counted exactly once. Break the tie by position: make one boundary strict and the other not. With "strictly smaller" on the left and "smaller or equal" on the right, each subarray belongs to the rightmost copy of its minimum: the left boundary passes over equal values, the right one stops at them. If both sides are strict, both copies claim the subarray and it is counted twice (P0907#w1); if neither is, nobody claims it (P0907#w2). The worked example shows both failures on a maximum version, and a random test on arrays full of ties.</p>
<p><b>Overflow.</b> With 3 · 10⁴ values up to 3 · 10⁴, one contribution can reach 3 · 10⁴ × 1.5 · 10⁴ × 1.5 · 10⁴ ≈ 6.75 · 10¹², far beyond <code>int</code>. Cast to <code>long</code> before the first multiplication, and reduce modulo 10⁹ + 7 after each addition (P0907#w3).</p>`,
  diagrams: [
    {
      id: "lowest-bar", title: "Fix the lowest bar: it stretches to the nearest lower bar on each side",
      alt: "Five bars with heights 2, 4, 5, 3, 1 at indices 0 to 4. Bar 3, of height 3, is fixed as the lowest bar of a rectangle. Its nearest lower bar on the left is bar 0 (height 2) and on the right bar 4 (height 1), so the rectangle of height 3 covers bars 1 to 3: width 4 − 0 − 1 = 3 and area 9.",
      svg: `<svg viewBox="0 0 560 280" xmlns="http://www.w3.org/2000/svg">
<g>${H.map(hb).join("")}</g>
<rect class="ln-dash" x="140" y="110" width="276" height="90"/>
<path class="ln" d="M 20 200 L 540 200"/>
<text class="t-s" x="20" y="248">left = 0 (height 2 is lower) · right = 4 (height 1 is lower)</text>
<text class="t t-b" x="20" y="272">width = 4 − 0 − 1 = 3, so the dashed rectangle has area 3 × 3 = 9</text>
</svg>`
    },
    {
      id: "contribution", title: "Count the subarrays an element limits",
      alt: "The array 3, 1, 3, 2 at indices 0 to 3. The 3 at index 2 is the rightmost maximum of every subarray that starts at 0, 1 or 2 and ends at 2 or 3: 3 starts times 2 ends gives 6 subarrays, so it contributes 3 × 6 = 18. The left boundary passes over the equal 3 at index 0 because it stops only at a strictly bigger value; the right boundary would stop at an equal value.",
      svg: `<svg viewBox="0 0 560 230" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="60" y="30">starts: 0, 1, 2 (left passes the equal 3)</text>
<path class="ar" d="M 60 46 L 330 46"/>
<g>${A.map(ac).join("")}</g>
<path class="ar" d="M 280 150 L 500 150"/>
<text class="t-s" x="280" y="174">ends: 2, 3</text>
<text class="t" x="20" y="206">a[2] = 3 owns 3 × 2 = 6 subarrays and adds 3 × 6 = 18</text>
</svg>`
    }
  ],
  example: {
    title: "Busiest-day sums, convoys and sales spans",
    tabs: [
      { label: "CrowdContribution.java", file: "practice/examples/m11-l4/CrowdContribution.java",
        output: "crowd [3, 1, 3, 2]\n i  crowd  left  right  stretches  contribution\n 0      3     1      2          2             6\n 1      1     1      1          1             1\n 2      3     3      2          6            18\n 3      2     1      1          1             2\none strict, one not: 27   all stretches by brute force: 27\nboth strict:         33   (the stretches with both 3s counted twice)\nneither strict:      21   (those stretches counted by no one)\nwrong on 1000 random arrays: one strict 0, both strict 663, neither 663\n" },
      { label: "ConvoySpan.java", file: "practice/examples/m11-l4/ConvoySpan.java",
        output: "Convoys to the terminus at km 120:\n  train at km  95, speed 1: alone it arrives at 25.00 -> starts a new convoy\n  train at km  70, speed 2: alone it arrives at 25.00 -> joins the convoy ahead\n  train at km  60, speed 1: alone it arrives at 60.00 -> starts a new convoy\n  train at km  40, speed 1: alone it arrives at 80.00 -> starts a new convoy\n  train at km  10, speed 2: alone it arrives at 55.00 -> joins the convoy ahead\n  train at km   0, speed 3: alone it arrives at 40.00 -> joins the convoy ahead\n  3 convoys arrive\nSales [310, 280, 290, 340, 300, 300, 360]\n  spans 1 1 2 4 1 2 7\n" }
    ],
    note: `<p>Run them with <code>java --source 21 CrowdContribution.java</code> and <code>java --source 21 ConvoySpan.java</code>. The first one sums the busiest crowd of every stretch of days, the maximum version of 907, so its boundaries stop at <i>bigger</i> values. Its table shows the tie rule at work: the 3 at index 0 owns only 2 stretches, because its right boundary stops at the equal 3 at index 2, which owns the 6 stretches that contain both. In the convoys, the train at km 70 arrives exactly when the one at km 95 does, so it counts as caught. In the spans, the second 300 swallows the first, because the span counts days with sales not higher than today's.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>What is the area of the largest rectangle in the histogram <code>[3, 1, 3, 2, 2]</code>?</p>`,
      answer: "6", accept: ["6"],
      explain: `<p>Fix each bar as the lowest: the 1 spans all five bars (5); the 2 at index 3 spans bars 2 to 4 (2 × 3 = 6); each 3 alone gives 3. The best is 6, over bars 2..4. <code>HistogramPredict.java</code> checks it by trying every range: <code>largest rectangle 6 over bars 2..4</code>.</p>` },
    { type: "choose", q: `<p>In the contribution technique for the sum of subarray minimums, which boundary rule counts every subarray of <code>[2, 2]</code> exactly once?</p>`,
      options: [
        { t: "Left: nearest strictly smaller; right: nearest smaller or equal", ok: true, why: "The subarray [2, 2] then belongs to the rightmost 2 only: 2 × 1 + 2 × 2 = 6, the true total (2 + 2 + 2)." },
        { t: "Both sides: nearest strictly smaller", ok: false, why: "Both 2s extend over each other, so both claim [2, 2]: the sum comes out as 8 (P0907#w1)." },
        { t: "Both sides: nearest smaller or equal", ok: false, why: "Each 2 stops at the other, so neither claims [2, 2]: the sum comes out as 4 (P0907#w2)." }
      ] },
    { type: "fixbug", q: `<p>The convoy count says one convoy for two trains heading to the terminus at km 12: train A at km 1 with speed 3, behind train B at km 5 with speed 2. A arrives later than B, so it can never catch it. Fix the line that computes the arrival time.</p>`,
      code: "double alone = (terminus - km[i]) / speed[i];\nboolean joins = !arrival.isEmpty() && alone <= arrival.peek();\nif (!joins) arrival.push(alone);",
      answer: "double alone = (double) (terminus - km[i]) / speed[i];",
      accept: ["double alone = (double) (terminus - km[i]) / speed[i];", "double alone = (double) (terminus - km[i]) / speed[i]", "(double) (terminus - km[i]) / speed[i]"],
      explain: `<p>Both operands are <code>int</code>, so Java divides as integers and only then widens to <code>double</code>: 11 / 3 and 7 / 2 both become 3.0, and A seems to arrive together with B. Cast before dividing: 3.667 against 3.5, two convoys. <code>FleetDivision.java</code> prints <code>buggy: A 3.0, B 3.0 -&gt; 1 convoy</code> and <code>fixed: A 3.667, B 3.500 -&gt; 2 convoys</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m11-l4/HistogramPredict.java", run: true, output: "largest rectangle 6 over bars 2..4\n" },
    { file: "practice/examples/m11-l4/FleetDivision.java", run: true, output: "buggy: A 3.0, B 3.0 -> 1 convoy\nfixed: A 3.667, B 3.500 -> 2 convoys\n" }
  ],
  mistakes: [
    { mistake: `<p>Scanning the histogram only to i = n − 1, with no height-0 bar at the end.</p>`,
      fix: `<p>A bar is measured only when something pops it, so the bars still on the stack are never measured: rising bars <code>[1, 2, 3]</code> give 0 instead of 4 (P0084#w1). Run i to n with <code>h = 0</code> there, or empty the stack after the loop.</p>` },
    { mistake: `<p>Measuring the popped bar's width from its own index, <code>i − popped</code>.</p>`,
      fix: `<p>The rectangle also extends left over every taller bar that was popped before it, as far as the bar now on top: width <code>i − left − 1</code> with <code>left</code> the new top or −1 (P0084#w2). Off by one the other way, <code>i − left</code>, counts the lower bar itself (P0084#w3).</p>` },
    { mistake: `<p>Using the same strictness on both sides in the contribution technique.</p>`,
      fix: `<p>Both strict double-counts subarrays with repeated minimums; both non-strict drops them (P0907#w1, P0907#w2). One side strict, the other not. Test <code>[2, 2]</code>: the answer is 6.</p>` },
    { mistake: `<p>Computing <code>arr[i] * left * right</code> in <code>int</code> and assigning it to a <code>long</code>.</p>`,
      fix: `<p>The right-hand side overflows before the assignment widens it (P0907#w3). Write <code>(long) arr[i] * left * right</code>, so the first multiplication is already done in <code>long</code>, and take the modulo after each addition.</p>` },
    { mistake: `<p>Comparing convoy arrival times computed with integer division.</p>`,
      fix: `<p><code>(target − position) / speed</code> on <code>int</code>s drops the fraction, so trains that arrive at different times look equal. Cast to <code>double</code> before dividing, or compare <code>(target − p1) * s2</code> with <code>(target − p2) * s1</code> in <code>long</code> to avoid floating point entirely.</p>` }
  ],
  production: `<p>The histogram scan answers "what is the largest free rectangle" questions on occupancy grids: where a new panel or poster fits on a wall of display slots, where a booking screen can place a seat block in a coach layout, or which empty region of a bitmap is largest, row by row as in 85. A price-analysis feature that shows, for each day, how many previous days the price stayed at or below today's level is the span of 901, kept up to date in O(1) amortised per new price with the stack. The contribution idea, "how much of the total does each element own", is how analysts attribute aggregates computed over every time range: for example, how much of the sum of worst-case latencies over all windows each slow request is responsible for. For Rail Saathi, the convoy count tells a single-line section planner how many separate arrivals the terminus platform must handle when trains cannot overtake between loops.</p>`,
  deeper: `<p><b>Why the one-pass histogram is correct with ties.</b> Suppose bars j &lt; k have equal height and nothing lower between them. With the <code>&gt;=</code> pop test, k pops j and measures j's rectangle only up to k − 1. But j's true rectangle (height h, from j's left boundary to the first lower bar on the right) is also k's rectangle: k's left boundary, read after popping j, is j's left boundary. So the true area is still recorded, by k. Using <code>&gt;</code> instead keeps equal bars on the stack; then the first bar of a run is popped last, after the others, and its left boundary is the true nearest lower bar, so that version also finds the full width.</p>
<p><b>Other contribution problems.</b> Sum of Subarray Ranges (2104) is the sum of maximums minus the sum of minimums: two contribution passes, O(n); Codeforces 817D asks the same for n = 10⁶. Maximum Subarray Min-Product (1856) fixes each element as the minimum, takes the widest subarray it limits (the same two boundaries) and multiplies by its sum from a prefix-sum array. Sum of Total Strength of Wizards (2281) needs the contribution counts and prefix sums of prefix sums.</p>
<p><b>The left, right and height arrays for 85.</b> Another O(rows × cols) solution keeps, per column, the height of 1s and the left and right limits of the widest rectangle of that height, updated row by row with running boundaries. It avoids the stack but is harder to get right; the histogram per row is the one to reach for in an interview.</p>
<p><b>Trapping Rain Water with a stack.</b> Lesson 6.2 solved 42 with two pointers. A decreasing stack also works: when a taller bar arrives, pop the bar it beats; the water above that bar is bounded by the new top on the left and the arriving bar on the right, filled one horizontal layer at a time. It is a good exercise in reading what a popped element limits.</p>`,
  interview: {
    answer: `<p>"Every rectangle has a lowest bar, so I'd fix each bar as the lowest and find the widest rectangle of that height: it stretches to the nearest lower bar on each side, and the answer is the best of those n rectangles. Nearest lower bar on each side is a monotonic-stack question. In one pass I keep bar indices with strictly increasing heights. When a bar no taller than the top arrives at index i, the top can't extend past i, so I pop it. Its right boundary is i, its left boundary is the bar now on top, or minus one if the stack is empty, so the width is i minus left minus one, and I update the best area. I treat index n as a bar of height zero, so every bar gets popped and measured. Each bar is pushed once and popped once, so it's O(n) time and O(n) space. With equal heights, an earlier bar is measured too narrow, but the last bar of the run gets the full width, so the maximum is still right. I'd test rising bars, falling bars, all equal, one bar, and a zero in the middle."</p>`,
    followups: [
      { q: "How do you extend it to the largest rectangle of 1s in a binary matrix?", a: "Process the rows top to bottom, keeping for each column the number of consecutive 1s ending at the current row, reset to 0 at a 0. Each row is then a histogram; run the stack scan on it and keep the best. O(rows × cols) time, O(cols) space." },
      { q: "How would the same boundaries give the sum of the minimums of all subarrays?", a: "arr[i] is the minimum of (i − p) × (q − i) subarrays, with p and q its nearest smaller elements on each side, so add arr[i] times that count. For ties, make one side strict and the other non-strict so each subarray is counted once, and use long arithmetic with the modulo." }
    ]
  },
  recall: {
    line: "Fix the limiting element and find how far it reaches each side with a monotonic stack: histogram width i − left − 1 with a height-0 bar at n; contribution arr[i] × (i − p) × (q − i), one side strict and one not.",
    cards: [
      { front: "Which cue points to the contribution technique?", back: "A sum (or count) over all subarrays of their min, max or range, with n around 10⁴–10⁵, so listing O(n²) subarrays is too slow." },
      { front: "Invariant of the histogram stack?", back: "Bar indices with strictly increasing heights; the bar below each one is its nearest lower bar on the left. A bar is measured when a bar no taller arrives: width i − left − 1." },
      { front: "How do you count each subarray once when the minimum appears several times?", back: "One boundary strict, the other non-strict: nearest strictly smaller on the left, nearest smaller-or-equal on the right. Each subarray then belongs to the rightmost copy of its minimum." },
      { front: "Cost of the histogram scan and of 85?", back: "Histogram: each bar pushed and popped once, O(n) time and O(n) space. Maximal rectangle: one histogram per row, O(rows × cols)." },
      { front: "Two Java traps in these applications?", back: "arr[i] * left * right overflows int before it is widened: cast to long first. (target − pos) / speed on ints drops the fraction: cast to double before dividing." }
    ]
  },
  references: [
    { title: "USACO Guide: Stacks (nearest smaller element and its problems)", url: "https://usaco.guide/gold/stacks" },
    { title: "CP-Algorithms: Finding the largest zero submatrix (the 2-D scan with stacks)", url: "https://cp-algorithms.com/dynamic_programming/zero_matrix.html" },
    { title: "Java SE 21 API: Arrays.sort with a Comparator", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html#sort(T%5B%5D,java.util.Comparator)" }
  ],
  quick: [
    { type: "single", q: "In the histogram scan, the bar at index 5 is popped at i = 8 and the new top is index 2. What is the width of its rectangle?",
      options: [
        { t: "5", ok: true, why: "It covers bars 3 to 7, between the lower bars at 2 and 8: i − left − 1 = 8 − 2 − 1 = 5." },
        { t: "3", ok: false, why: "That is i − popped, which forgets that the rectangle also extends left over the taller bars popped earlier (P0084#w2)." },
        { t: "6", ok: false, why: "That is i − left, which counts the lower bar at index 2 as well (P0084#w3)." }
      ] },
    { type: "short", q: "In [4, 1, 3], the 1 has its nearest smaller element at −1 on the left (none) and 3 on the right (none, n = 3). Of how many subarrays is it the minimum?",
      answers: ["4"], why: "(1 − (−1)) × (3 − 1) = 2 × 2 = 4: the subarrays [4, 1], [4, 1, 3], [1] and [1, 3]." },
    { type: "single", q: "Why does the convoy (car fleet) scan go from the train nearest the terminus backwards?",
      options: [
        { t: "A train can only be held up by the trains ahead of it, so the front convoys must be known first", ok: true, why: "Walking from the front, each train meets the convoy directly ahead, and only its arrival time matters." },
        { t: "Sorting forces that order", ok: false, why: "The sort could be either way; the scan order is chosen because blocking only works from front to back." },
        { t: "It avoids floating-point times", ok: false, why: "The order does not change the arithmetic; casting before dividing does." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Largest rectangle\", \"widest stretch where x is the lowest\", or bars and heights with a best area",
      "\"Sum over all subarrays of the minimum / maximum / range\", usually modulo 10⁹ + 7",
      "Things that cannot overtake and merge (cars, trains, fleets), after sorting by position",
      "\"How many consecutive days up to today…\": a span answered online"
    ],
    not: [
      "Not for water trapped above bars, which depends on the tallest bar on each side: running maxima or two pointers (6.2)",
      "Not when the subarrays have a fixed length k: a monotonic deque over the window (11.5)",
      "Not when you need the minimum of arbitrary ranges given as queries: a sparse table or segment tree (M24)"
    ]
  },
  idea: "Fix each element as the one that limits the answer, find how far it reaches on each side with a monotonic stack, and combine those reaches: a width for an area, a product of counts for a sum.",
  invariant: "// histogram: stack bars have strictly increasing heights; the bar below each one is its nearest lower bar on the left",
  correctness: `<p><b>Histogram.</b> Every rectangle that fits has a lowest bar b, and it is at most as wide as the maximal rectangle of height <code>heights[b]</code> around b, which reaches from b's nearest lower bar on the left to its nearest lower bar on the right. So the best of these n maximal rectangles is the answer. Loop invariant: the stack holds the bars before i that have not met a lower-or-equal bar yet, heights strictly increasing upwards, so the bar below each one is its nearest lower bar on the left. When <code>h &lt;= heights[top]</code> at i, every bar strictly between the new top and i is at least as tall as the popped bar: those on its left were popped when it arrived (or earlier, by bars it then popped), and those on its right arrived while it was on the stack without popping it. So its rectangle runs from the new top + 1 to i − 1, and the new top, being strictly lower, really is the nearest lower bar on the left. The height-0 bar at n pops every bar, so every bar is measured. Equal heights only shorten the measured width of the earlier bars of a run; the last one measures the run's full width (Go deeper).</p>
<p><b>Contribution.</b> With p the nearest strictly smaller element on the left and q the nearest smaller-or-equal on the right, <code>arr[i]</code> is the minimum of a subarray [l, r] containing i, and the rightmost position holding that minimum, exactly when p &lt; l ≤ i ≤ r &lt; q. Every subarray has exactly one rightmost position of its minimum, so each subarray is counted by exactly one i, and the counts are <code>(i − p) × (q − i)</code>. The sum of <code>arr[i]</code> times its count is therefore the sum of all subarray minimums.</p>
<p><b>Convoys.</b> Sort by position, front first. Claim: the front train of each convoy is the one with the latest solo time among the trains ahead of and including it. A train behind with a solo time not later than the convoy ahead reaches it no later than the terminus and cannot pass it, so it joins; a train with a later time never reaches the convoy ahead, which only slows down to its own front train's time, so it leads a new convoy. Counting the times that exceed the running maximum counts the convoys.</p>`,
  cost: `<p><b>Histogram:</b> n + 1 iterations; each bar pushed once and popped once on an <code>ArrayDeque</code>, O(1) amortised each: O(n) time and O(n) stack space (rising bars keep everything). Use <code>long</code> for the area if heights times width can pass 2³¹ − 1 (10⁴ × 10⁵ is 10⁹, close to the limit). <b>Maximal rectangle (85):</b> updating the heights is O(cols) per row and the scan O(cols), so O(rows × cols) time and O(cols) space.</p>
<p><b>Contribution (907):</b> two monotonic-stack passes, O(n) each, plus one O(n) sum: O(n) time and O(n) space for the boundary arrays. Each term needs <code>long</code>: a value of 3 · 10⁴ times counts of up to 1.5 · 10⁴ each gives about 6.75 · 10¹². <b>Span (901):</b> each call pushes one pair and pops pairs that are never pushed again: O(1) amortised per call, O(n) space for n calls; each pair is an <code>int[2]</code> object (an array header plus two ints). <b>Convoys (853):</b> sorting an <code>Integer[]</code> of indices with a comparator is O(n log n), the scan O(n).</p>`,
  template: {
    file: "practice/templates/m11-l4.java",
    varies: `<p>What varies: <b>what an element limits</b> (a rectangle's height, a subarray's minimum or maximum, a convoy's speed); <b>which boundary</b> you need (nearest smaller for heights and minimums, nearest greater for maximums) and on which side the tie is broken; and <b>how the reaches combine</b>: a width <code>right − left − 1</code> for an area, a product <code>(i − p) × (q − i)</code> for a count, a sum of swallowed spans. The arithmetic type also varies: <code>long</code> and a modulo for sums over all subarrays.</p>`
  },
  trace: {
    widget: "stack", engine: "histogram",
    input: { heights: [3, 5, 4, 1, 4, 4, 2] },
    intro: `<p>Before each step, predict whether the top bar is popped or i is pushed, and when a bar is popped, predict its width and area before the visualiser shows them. Watch the two bars of height 4: the first is measured too narrow, and the second covers both.</p>`,
    second: { input: { heights: [2, 4, 4, 1, 3] }, columns: ["i", "height", "left", "width", "best"],
      intro: `<p>Now trace <code>[2, 4, 4, 1, 3]</code> without the visualiser. Write one row each time a bar is popped and measured: the index i doing the popping (5 is the height-0 bar), the popped bar's height, the new top as left (−1 if the stack is empty), the width i − left − 1, and the best area so far.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in the boundaries for the sum of subarray minimums",
    code: "for (int i = 0; i < n; i++) {\n    while (!st.isEmpty() && arr[st.peek()] [[1]] arr[i]) st.pop();\n    left[i] = st.isEmpty() ? [[2]] : i - st.peek();\n    st.push(i);\n}\nst.clear();\nfor (int i = n - 1; i >= 0; i--) {\n    while (!st.isEmpty() && arr[st.peek()] [[3]] arr[i]) st.pop();\n    right[i] = st.isEmpty() ? n - i : st.peek() - i;\n    st.push(i);\n}\nfor (int i = 0; i < n; i++) total = (total + [[4]] % MOD) % MOD;",
    blanks: [
      { answer: ">=", options: [">=", ">", "<="], why: "The left boundary is the nearest STRICTLY smaller value, so pop everything that is not strictly smaller, equal values included." },
      { answer: "i + 1", options: ["i + 1", "i", "-1"], why: "With no smaller value on the left, every start from 0 to i works: i + 1 choices (the distance to the imaginary index −1)." },
      { answer: ">", options: [">", ">=", "<"], why: "The right boundary is the nearest smaller OR EQUAL value, so pop only strictly greater values. Popping equal ones too makes both sides strict and double-counts (P0907#w1)." },
      { answer: "(long) arr[i] * left[i] * right[i]", options: ["(long) arr[i] * left[i] * right[i]", "arr[i] * left[i] * right[i]", "(long) (arr[i] * left[i] * right[i])"], why: "The cast must come before the first multiplication; casting the finished product widens a value that has already overflowed (P0907#w3)." }
    ]
  },
  ladder: {
    warmup: ["P0901"],
    core: ["P0084", "P0907"],
    stretch: ["P0085"],
    disguised: ["P0853", "P0042"],
    deeper: [
      { title: "CSES 1147 Maximum Building I (the 2-D version)", url: "https://cses.fi/problemset/task/1147" },
      { title: "Codeforces 817D Imbalanced Array (contribution of maximums and minimums)", url: "https://codeforces.com/problemset/problem/817/D" },
      { title: "CSES 3227 Sliding Window Advertisement", url: "https://cses.fi/problemset/task/3227" }
    ]
  },
  bugs: [{ ref: "P0084#w1" }, { ref: "P0084#w2" }, { ref: "P0907#w1" }, { ref: "P0907#w2" }],
  whatIf: [
    { q: "What if the question asks for the sum over all subarrays of max − min?", a: "That is the sum of maximums minus the sum of minimums (2104). Run the contribution technique twice, once with nearest greater boundaries and once with nearest smaller ones: still O(n)." },
    { q: "What if the values can be negative in a contribution sum taken modulo 10⁹ + 7?", a: "The counts do not depend on the signs, so the method stands, but partial sums can go negative: reduce with Math.floorMod (or add MOD before %) so the result lands in [0, MOD)." },
    { q: "What if trains could overtake at loops, so a faster train is held up only between loops?", a: "Convoys then form section by section: the single-track argument holds inside each section, and the scan restarts at every loop. The global stack no longer applies." },
    { q: "What if many queries ask for the minimum of arbitrary ranges, not the sum over all of them?", a: "Contribution answers one aggregate over all subarrays. For individual range-minimum queries, build a sparse table (O(1) per query after O(n log n)) or a segment tree if values change (M24)." }
  ],
  contrast: {
    pattern: "two-pointers",
    text: `<p><b>Largest Rectangle or Trapping Rain Water?</b> Both draw bars. The water above a bar depends on the <i>tallest</i> bar on each side, two running maxima, so prefix maxima or two pointers solve it (6.2). The rectangle under a bar depends on the <i>nearest lower</i> bar on each side, which a running maximum cannot give, so it needs a monotonic stack. Cue: "tallest to the left and right" means running maxima; "nearest smaller (or greater) on each side" means a monotonic stack.</p>`
  }
};
