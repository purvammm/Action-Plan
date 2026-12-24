// Lesson 6.5 · Counting windows.
const B = [7, 3, 7, 5, 5, 3];
const bar = (start, end, y, cls, label) => `<rect class="${cls}" x="${60 + start * 80}" y="${y}" width="${(end - start) * 80 + 64}" height="18" rx="5"/><text class="t-s" x="${66 + start * 80}" y="${y + 14}">${label}</text>`;

export default {
  id: "m06-l5",
  minutes: 60,
  label: "Core",
  prereqs: ["m06-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Sometimes the question is not "which is the best stretch" but "how many stretches qualify". With an "at most" rule, once the window ending here is valid, every shorter window that ends at the same place is valid too, so you count them all at once: one per possible start. For "exactly K", count the stretches with at most K and subtract those with at most K − 1.</p>`,
  analogy: {
    text: `<p>A census office in Pune wants the number of families with exactly two children. Counting "exactly two" means checking each family against one precise number, but its records already give running totals: families with at most two children, and families with at most one. Subtracting the second from the first leaves exactly the families with two.</p>`,
    limit: `<p>The census counts each family once, whereas here every stretch of the array is a separate item to count, and the subtraction pays off only because the "at most" totals are cheap to get with a window while "exactly" totals are not.</p>`
  },
  how: `<p><b>Counting, not finding.</b> "How many subarrays have at most k distinct values?" "How many have a product below k?" "How many have exactly K odd numbers?" An array has n(n + 1)/2 subarrays, so listing them is O(n²). A window counts them in O(n), one right end at a time.</p>
<p><b>The counting step.</b> For an "at most" rule, shrinking a valid window keeps it valid. After the shrink loop at step right, <code>[left, right]</code> is valid, and by the invariant of lesson 6.4 no window <code>[i, right]</code> with i &lt; left is. Every <code>[i, right]</code> with <code>left ≤ i ≤ right</code> lies inside the valid window, so it is valid too (first diagram). The subarrays that end at right and obey the rule are therefore exactly those that start at left, left + 1, …, right: add <code>right − left + 1</code>, one per start, not 1 per step.</p>
<p><b>Why "exactly" does not fit one window.</b> For "exactly k distinct values", the good starts for a fixed right are not a range that ends at right: a start close to right gives too few distinct values, and a start far to the left gives too many. They form a range in the middle, and one left pointer cannot track both of its ends. In Binary Subarrays With Sum (930), a window that tries to keep its sum equal to the goal misses subarrays around zeros: on <code>[0, 0]</code> with goal 0 it finds 2 of the 3.</p>
<p><b>Exactly = at most − at most one less.</b> A subarray has exactly K of something when it has at most K but not at most K − 1. The subarrays with at most K − 1 are a subset of those with at most K, so <code>exactly(K) = atMost(K) − atMost(K − 1)</code> (second diagram): two O(n) passes. When K can be 0, <code>atMost(−1)</code> must return 0, because no subarray has fewer than zero of anything; a guard before the loop handles it.</p>
<p><b>What the state can be.</b> A frequency map and its size for distinct values (Subarrays with K Different Integers, 992); a running sum when the values are 0s and 1s (930: at most goal ones); a running product for positive values (713); a count of odd numbers (1248, which becomes 930 once each number is replaced by its parity). The one requirement is that removing elements can never break the rule.</p>`,
  diagrams: [
    {
      id: "count-starts", title: "Every start from left to right gives one valid subarray",
      alt: "The bookings 7, 3, 7, 5, 5, 3 at indices 0 to 5, counted with at most 2 distinct values. At right = 4 the window has shrunk to left = 2. The three subarrays that end at index 4 and start at 2, 3 or 4 (7 5 5, then 5 5, then 5) each have at most 2 distinct values, so right adds right − left + 1 = 3. The subarray from 1 to 4 (3 7 5 5) has 3 distinct values and is not counted.",
      svg: `<svg viewBox="0 0 600 240" xmlns="http://www.w3.org/2000/svg">
<g>${B.map((v, i) => `<rect class="${i >= 2 && i <= 4 ? "c-hl" : "c-box"}" x="${60 + i * 80}" y="30" width="64" height="40" rx="6"/><text class="t" x="${92 + i * 80}" y="56" text-anchor="middle">${v}</text><text class="t-s" x="${92 + i * 80}" y="22" text-anchor="middle">${i}</text>`).join("")}</g>
<text class="t-s" x="8" y="56">nums</text>
${bar(2, 4, 86, "c-hl", "[2, 4]: 7 5 5")}
${bar(3, 4, 110, "c-hl", "[3, 4]: 5 5")}
${bar(4, 4, 134, "c-hl", "[4, 4]")}
${bar(1, 4, 158, "c-mute", "[1, 4]: 3 distinct, not counted")}
<text class="t t-b" x="60" y="204">right = 4, left = 2: add right − left + 1 = 3</text>
<text class="t-s" x="60" y="226">Starts before left are invalid; starts from left to right are all valid.</text>
</svg>`
    },
    {
      id: "exactly-from-at-most", title: "Exactly K is the difference of two at-most counts",
      alt: "Two nested regions for the bookings 7, 3, 7, 5, 5, 3. The outer region holds the 14 subarrays with at most 2 distinct values. Inside it, the inner region holds the 7 subarrays with at most 1 distinct value. The ring between them holds the subarrays with exactly 2 distinct values: 14 − 7 = 7.",
      svg: `<svg viewBox="0 0 560 210" xmlns="http://www.w3.org/2000/svg">
<rect class="c-box" x="20" y="20" width="520" height="170" rx="14"/>
<text class="t" x="36" y="46">at most 2 distinct: atMost(2) = 14 subarrays</text>
<rect class="c-alt" x="60" y="70" width="230" height="96" rx="12"/>
<text class="t" x="80" y="112">at most 1 distinct:</text>
<text class="t" x="80" y="134">atMost(1) = 7</text>
<text class="t t-b" x="320" y="112">exactly 2 distinct</text>
<text class="t t-b" x="320" y="134">= 14 − 7 = 7</text>
</svg>`
    }
  ],
  example: {
    title: "Stretches of bookings to exactly k destinations",
    tabs: [
      { label: "DestinationMix.java", file: "practice/examples/m06-l5/DestinationMix.java",
        output: "bookings [7, 3, 7, 5, 5, 3]\natMost(2):\n  right=0 left=0 adds 1, count 1\n  right=1 left=0 adds 2, count 3\n  right=2 left=0 adds 3, count 6\n  right=3 left=2 adds 2, count 8\n  right=4 left=2 adds 3, count 11\n  right=5 left=3 adds 3, count 14\natMost(1):\n  right=0 left=0 adds 1, count 1\n  right=1 left=1 adds 1, count 2\n  right=2 left=2 adds 1, count 3\n  right=3 left=3 adds 1, count 4\n  right=4 left=3 adds 2, count 6\n  right=5 left=5 adds 1, count 7\nexactly 2 = 14 - 7 = 7 (brute force 7)\nexactly 3 = 7 (brute force 7)\n" }
    ],
    note: `<p>Run it with <code>java --source 21 DestinationMix.java</code>. Each printed line is one counting step: after shrinking, right adds every start from left to right. At right = 3 in <code>atMost(2)</code>, the 5 makes three destinations, so left jumps past 7 and 3 to index 2, and only [2, 3] and [3, 3] are added. The frequency map removes a key as soon as its count reaches 0, so <code>freq.size()</code> is always the number of distinct values in the window. The brute force tries all 21 subarrays with a set and agrees for k = 2 and k = 3.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p><code>atMost</code> with k = 1 runs on <code>[1, 1, 2]</code>. What does it return?</p>`,
      answer: "4", accept: ["4"],
      explain: `<p>right = 0 adds 1 ([1]); right = 1 adds 2 ([1, 1] and [1]); at right = 2 the 2 makes two distinct values, so left moves past both 1s to index 2, and right adds 1 ([2]). Total 4. <code>AtMostPredict.java</code> prints <code>4</code>.</p>` },
    { type: "choose", q: `<p>Why can't one sliding window count the subarrays with exactly K distinct values directly?</p>`,
      options: [
        { t: "For a fixed right, the good starts form a range in the middle, so one left pointer cannot describe them", ok: true, why: "Starts too close to right have fewer than K distinct values and starts too far left have more; atMost turns the good starts into a range that ends at right." },
        { t: "Because a HashMap cannot count distinct values while the window shrinks", ok: false, why: "It can: remove a key when its count reaches 0 and size() is the number of distinct values." },
        { t: "Because exactly-K windows can overlap, so each would be counted twice", ok: false, why: "Overlap is not the problem; counting per right end counts every subarray exactly once." }
      ] },
    { type: "fixbug", q: `<p>This counting step should count the subarrays with at most k distinct values. On <code>[5, 5, 5]</code> with k = 1 it returns 3 instead of 6. Fix the line that counts.</p>`,
      code: "for (int right = 0; right < nums.length; right++) {\n    freq.merge(nums[right], 1, Integer::sum);\n    while (freq.size() > k) {\n        int out = nums[left++];\n        if (freq.merge(out, -1, Integer::sum) == 0) freq.remove(out);\n    }\n    count += right - left;\n}",
      answer: "count += right - left + 1;",
      accept: ["count += right - left + 1;", "count += right - left + 1", "count += (right - left + 1);"],
      explain: `<p>The starts from left to right are <code>right − left + 1</code> values; <code>right − left</code> forgets the subarray that starts at right itself, one per step. <code>CountBug.java</code> prints <code>buggy: 3, fixed: 6</code>. The same slip in Binary Subarrays With Sum is P0930#w3.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m06-l5/AtMostPredict.java", run: true, output: "4\n" },
    { file: "practice/examples/m06-l5/CountBug.java", run: true, output: "buggy: 3, fixed: 6\n" }
  ],
  mistakes: [
    { mistake: `<p>Trying to keep a window whose sum (or distinct count) is exactly K.</p>`, fix: `<p>The good starts for each right are a middle range, so such a window misses subarrays: on <code>[0, 0]</code> with goal 0 it finds 2 instead of 3. Count <code>atMost(K) − atMost(K − 1)</code>.</p>` },
    { mistake: `<p>Adding 1 per step, or <code>right − left</code>, instead of <code>right − left + 1</code>.</p>`, fix: `<p>Each step of right contributes one subarray per start in [left, right]. Check on a single element: it must add 1.</p>` },
    { mistake: `<p>No guard for <code>atMost(−1)</code> when K can be 0.</p>`, fix: `<p>With a sum and the limit −1, the shrink loop never stops being true and left runs past the end: <code>[1]</code> with goal 0 throws <code>ArrayIndexOutOfBoundsException</code>. Return 0 for a negative limit before the loop.</p>` },
    { mistake: `<p>Leaving keys with count 0 in the frequency map, or lowering a distinct counter on every removal.</p>`, fix: `<p>Then <code>freq.size()</code> or the counter overstates the distinct values and the window shrinks too far. Remove a key exactly when its count reaches 0.</p>` },
    { mistake: `<p>Keeping the count in an <code>int</code>.</p>`, fix: `<p>There are n(n + 1)/2 subarrays: about 5 · 10⁹ for n = 10⁵, past 2³¹ − 1. Use a <code>long</code> unless the constraints keep it small: LeetCode 992 can return an <code>int</code> because n ≤ 2 · 10⁴ keeps the count near 2 · 10⁸.</p>` }
  ],
  production: `<p>Counting windows answer "how many stretches qualify" questions over logs and time series: how many time ranges contained at most k distinct error codes, how many runs of trades stayed under a risk limit. The at-most/exactly identity is inclusion–exclusion on cumulative counts, the same trick you use in SQL when a "between" count is one cumulative <code>COUNT</code> minus another. Exact distinct counting needs memory in proportion to the distinct values in the window, which becomes the bottleneck at scale, so production systems often estimate instead: Redis's HyperLogLog uses at most 12 KB per key and has a standard error of 0.81%, and analytics databases offer approximate distinct counts built on the same family of sketches. In Rail Saathi, "how many stretches of consecutive bookings went to exactly two destinations" is a demand report used to plan combo fares, and the exact window count is affordable because the data is one counter's day.</p>`,
  deeper: `<p><b>Exactly K in one pass.</b> Run two left pointers with the same right: <code>leftFar</code> for "at most K" and <code>leftNear</code> for "at most K − 1". At each step the starts with exactly K form <code>[leftFar, leftNear)</code>, so add <code>leftNear − leftFar</code>. Same O(n), one pass, two frequency maps.</p>
<p><b>At least K.</b> "At least K distinct" is the complement: <code>n(n + 1)/2 − atMost(K − 1)</code>. Or use the shortest-valid shape of lesson 6.4: after shrinking while valid at step right, every start before left works, so add <code>left</code>.</p>
<p><b>The prefix-sum alternative for sums.</b> For 930 and 1248, a prefix-count map (lesson 5.4) counts exact-sum subarrays in one pass and also works with negative values, at the price of O(n) space. The window uses O(1) space but depends on every value being non-negative.</p>
<p><b>Making a rule monotone by fixing a parameter.</b> Longest Substring with At Least K Repeating Characters (395) has no monotone rule, but if you also fix the number of distinct letters t in the window (t = 1 to 26), each of the 26 windows has one. Fixing a parameter to restore monotonicity is the same move as splitting "exactly" into two "at most" counts.</p>`,
  interview: {
    answer: `<p>"Counting subarrays with exactly K distinct values directly is awkward, because for a fixed right end the good starts sit in a range in the middle. But 'at most K' is easy with a sliding window, so I'll count exactly K as atMost(K) minus atMost(K − 1). Inside atMost I move right forward and add the value to a frequency map; while the map has more than K keys, I shrink from the left and remove any key whose count drops to zero. After that, every start from left to right gives a valid subarray ending at right, so I add right − left + 1. The invariant is that [left, right] is the longest valid window ending at right, so its starts are exactly the valid ones. Each pass is O(n) time with at most K + 1 keys in the map, and two passes are still O(n). I'd keep the count in a long, return zero from atMost for a negative limit, and test K = 1, K larger than the number of distinct values, and an array of one repeated value."</p>`,
    followups: [
      { q: "Can you do it in a single pass?", a: "Yes. Keep two left pointers moved by the same right, one for at most K and one for at most K − 1. The starts with exactly K are the ones between them, so each right adds the difference of the two pointers." },
      { q: "What if the question were subarrays with sum exactly K and the values could be negative?", a: "atMost with a sum relies on shrinking lowering the sum, which negatives break. I'd use prefix sums with a hash map from prefix sum to count: add the count of sum − K before inserting the current sum. One pass, O(n) expected time and space." }
    ]
  },
  recall: {
    line: "At-most rule: after shrinking, right adds right − left + 1; exactly(K) = atMost(K) − atMost(K − 1), with atMost(−1) = 0.",
    cards: [
      { front: "Which cue points to atMost(K) − atMost(K − 1)?", back: "Count the subarrays with exactly K of something (distinct values, ones, odd numbers), where removing elements can only lower the count." },
      { front: "After shrinking at step right, how many valid subarrays end at right?", back: "right − left + 1: one for every start from left to right." },
      { front: "Why are the valid starts for right exactly [left, right]?", back: "The rule is monotone: windows inside a valid window are valid, and the shrink loop leaves left at the smallest valid start (lesson 6.4's invariant)." },
      { front: "Java trap in atMost with a HashMap of counts?", back: "Remove a key when its count reaches 0, or size() overstates the distinct values; and keep the total in a long." }
    ]
  },
  references: [
    { title: "USACO Guide: Sliding Window", url: "https://usaco.guide/gold/sliding-window" },
    { title: "Java SE 21 API: Map.merge", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Map.html#merge(K,V,java.util.function.BiFunction)" }
  ],
  quick: [
    { type: "single", q: "Which identity counts the subarrays with exactly K distinct values?",
      options: [
        { t: "atMost(K) − atMost(K − 1)", ok: true, why: "Those with at most K, minus those with at most K − 1, leaves those with exactly K." },
        { t: "atMost(K + 1) − atMost(K)", ok: false, why: "That counts the subarrays with exactly K + 1 distinct values." },
        { t: "atMost(K) − atMost(K + 1)", ok: false, why: "atMost(K + 1) is the larger count, so this is negative or zero." }
      ] },
    { type: "short", q: "When K = 0, exactly(0) calls atMost(−1). What must atMost(−1) return?",
      answers: ["0", "zero"], why: "No subarray has fewer than zero of anything. Without a guard the shrink loop runs off the end of the array." },
    { type: "single", q: "How many subarrays of [2, 2] have at most 1 distinct value?",
      options: [
        { t: "3", ok: true, why: "[2], [2, 2] and the second [2]: right = 0 adds 1 and right = 1 adds 2." },
        { t: "2", ok: false, why: "That counts one per step of right instead of one per start." },
        { t: "1", ok: false, why: "That counts distinct value sets, but subarrays at different positions count separately." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Count the subarrays or substrings with a property, rather than find the best one",
      "\"Exactly K\" distinct values, odd numbers or ones, where removing elements can only lower the count",
      "\"At most\" or \"less than\" a limit with non-negative or positive values (a sum, a product, a distinct count)",
      "n up to 10⁵ or more, so the O(n²) subarrays cannot be listed one by one"
    ],
    not: [
      "Not when values can be negative and the property is an exact sum: use prefix sums with a hash map (5.4)",
      "Not when the subarrays themselves must be returned: the output alone can be O(n²)",
      "Not for subsequences, whose elements need not be adjacent: counting those is usually DP"
    ]
  },
  idea: "For an at-most rule, each right end contributes every start from left to right at once; exactly K is the difference of two such counts.",
  invariant: "// after shrinking: [i, right] obeys the rule exactly when left <= i <= right, so right adds right - left + 1",
  correctness: `<p><b>The counting step.</b> Let the rule be monotone: if a window obeys it, so does every window inside it. By the invariant of lesson 6.4, after the shrink loop at step right, <code>[left, right]</code> obeys the rule and no <code>[i, right]</code> with i &lt; left does. Every <code>[i, right]</code> with left ≤ i ≤ right lies inside <code>[left, right]</code>, so it obeys the rule. Hence the subarrays that end at right and obey the rule are exactly the right − left + 1 with starts left to right. Every subarray has exactly one right end, so summing over all right counts each valid subarray exactly once.</p>
<p><b>Exactly from at most.</b> Let A(K) be the set of subarrays with at most K distinct values. A(K − 1) ⊆ A(K), and a subarray lies in A(K) but not in A(K − 1) exactly when it has K distinct values, so the count is |A(K)| − |A(K − 1)|. The same argument works for "sum at most K" with non-negative values, and for any count that removing elements can only lower. For K = 0, A(−1) is empty, so atMost(−1) = 0.</p>`,
  cost: `<p><b>One atMost pass.</b> It is the variable window of lesson 6.4: right moves n times and left at most n times, so O(n) moves. With a <code>HashMap&lt;Integer, Integer&gt;</code>, each <code>merge</code> and <code>remove</code> is O(1) expected, plus boxing for values outside the <code>Integer</code> cache (−128 to 127). The map never holds more than K + 1 keys, because it is shrunk as soon as it reaches K + 1: O(K) extra space.</p>
<p><b>Exactly K.</b> Two passes: O(n) time. With a small known value range (0 and 1, letters), replace the map by a running sum or an <code>int</code> array: O(1) extra space.</p>
<p><b>The answer's size.</b> Up to n(n + 1)/2 subarrays, about 5 · 10⁹ for n = 10⁵, so the counter must be a <code>long</code>. Listing them instead of counting them would cost O(n²) time no matter how clever the window.</p>`,
  template: {
    file: "practice/templates/m06-l5.java",
    varies: `<p>What varies between problems: the <b>state</b> (a frequency map and its size, a running sum of 0s and 1s, a product, a count of odd numbers), the <b>shrink condition</b> (<code>freq.size() &gt; k</code>, <code>sum &gt; k</code>, <code>product &gt;= k</code>), and how the <b>exact count</b> is assembled (<code>atMost(K) − atMost(K − 1)</code>, or the total minus <code>atMost(K − 1)</code> for "at least K"). The counting step <code>right − left + 1</code> never varies.</p>`
  },
  trace: {
    widget: "array", engine: "at-most-k",
    input: { nums: [1, 2, 1, 3, 2], k: 2 },
    intro: `<p>This is <code>atMost(2)</code>, the building block for "exactly 2". Predict each step: how many distinct values the window holds after the new value enters, how far left must move, and how much the count grows. At right = 3 the 3 makes three distinct values: predict where left stops.</p>`,
    second: { input: { nums: [2, 2, 1, 2], k: 1 }, columns: ["left", "right", "distinct", "count"],
      intro: `<p>Now fill the table for <code>atMost(1)</code> on a second input without the visualiser: one row after each value enters, after each shrink step and after each count. Then check it.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in atMost and exactly",
    code: "long atMost(int[] nums, int k) {\n    if (k < 0) return 0;\n    Map<Integer, Integer> freq = new HashMap<>();\n    int left = 0;\n    long count = 0;\n    for (int right = 0; right < nums.length; right++) {\n        freq.merge(nums[right], 1, Integer::sum);\n        while (freq.size() > k) {\n            int out = nums[left++];\n            if (freq.merge(out, -1, Integer::sum) == 0) [[1]];\n        }\n        count += [[2]];\n    }\n    return count;\n}\n\nlong exactly(int[] nums, int k) {\n    return atMost(nums, k) - [[3]];\n}",
    blanks: [
      { answer: "freq.remove(out)", options: ["freq.remove(out)", "freq.put(out, 0)", "left++"], why: "A key with count 0 must leave the map, or freq.size() keeps counting a value that is no longer in the window." },
      { answer: "right - left + 1", options: ["right - left + 1", "right - left", "1"], why: "Every start from left to right gives one valid subarray ending at right. right − left drops one per step (P0930#w3); 1 counts steps, not subarrays." },
      { answer: "atMost(nums, k - 1)", options: ["atMost(nums, k - 1)", "atMost(nums, k + 1)", "atMost(nums, k) - 1"], why: "Subtract the subarrays with at most k − 1 distinct values; the rest have exactly k." }
    ]
  },
  ladder: {
    warmup: ["P0713"],
    core: ["P0930", "P0992"],
    stretch: ["P0395"],
    disguised: ["P1248"],
    deeper: [
      { title: "CSES 3420 Distinct Values Subarrays", url: "https://cses.fi/problemset/task/3420" },
      { title: "CSES 2428 Distinct Values Subarrays II", url: "https://cses.fi/problemset/task/2428" },
      { title: "AtCoder ARC 098 D Xor Sum 2", url: "https://atcoder.jp/contests/arc098/tasks/arc098_b" }
    ]
  },
  bugs: [{ ref: "P0930#w1" }, { ref: "P0930#w2" }, { ref: "P0930#w3" }],
  whatIf: [
    { q: "What if the question asks for at least K distinct values?", a: "Count the complement: n(n + 1)/2 − atMost(K − 1). Or use the shortest-valid shape: after shrinking while the window has at least K distinct values, every start before left works, so add left." },
    { q: "What if the values can be negative and the property is a sum of exactly K?", a: "The at-most window needs shrinking to lower the sum, which negatives break. Use prefix sums with a hash map from prefix sum to count (5.4), which ignores signs." },
    { q: "What if K is larger than the number of distinct values in the array?", a: "Then atMost(K) counts all n(n + 1)/2 subarrays and atMost(K − 1) does too, so exactly(K) is 0. The code already returns that; an early check is optional." },
    { q: "What if the values arrive as a stream and you must report the count after each one?", a: "atMost is already online: after step right, the running count is the answer for the prefix seen so far. For exactly K, run the two windows side by side on the same stream." }
  ],
  contrast: {
    pattern: "prefix-sums",
    text: `<p><b>Counting window or prefix-count map?</b> Both count subarrays with an exact sum. Binary Subarrays With Sum (930) works either way: <code>atMost(goal) − atMost(goal − 1)</code> in O(1) space because the values are 0 and 1, or a prefix-count map in O(n) space. With negative values only the map works (Subarray Sum Equals K, 560). For distinct values only the window works, because "how many distinct values" is not a sum over elements, so no prefix difference gives it. Cue: an exact sum with any signs, use the map; a count that removing elements can only lower, use two windows.</p>`
  }
};
