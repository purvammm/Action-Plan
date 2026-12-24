export default {
  id: "RS16",
  source: "Rail Saathi original",
  site: "original",
  title: "Coupon Combinations",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["backtracking"],
  module: "m17",

  statement: `<p>The Rail Saathi app gives passengers discount coupons, each worth a whole number of rupees. A passenger wants to pay a suburban fare exactly with coupons, and the app shows every way to do it. Each coupon can be used at most once. Coupons of the same value are interchangeable, so two ways that differ only in <i>which</i> ₹5 coupon is used are the same combination, and the app shows it once.</p>
<p><b>Input.</b> An array <code>coupons</code> of coupon values, which may repeat, and the fare <code>fare</code>.</p>
<p><b>Output.</b> Every distinct combination of coupons whose values add up to exactly <code>fare</code>. Two combinations are the same when they contain the same values the same number of times. Write each combination as a list of values in non-decreasing order; the combinations themselves may come in any order. If there is none, return an empty list.</p>
<p><b>Constraints.</b> 1 ≤ <code>coupons.length</code> ≤ 100 · 1 ≤ <code>coupons[i]</code> ≤ 50 · 1 ≤ <code>fare</code> ≤ 30.</p>
<p><b>Method.</b> <code>public List&lt;List&lt;Integer&gt;&gt; couponCombinations(int[] coupons, int fare)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "coupons = [5, 2, 3, 5, 1], fare = 8", output: "[[1, 2, 5], [3, 5]]", explain: `<p>Both 3 + 5 and 1 + 2 + 5 make 8. Each can use either ₹5 coupon, but both choices give the same values, so each combination appears once. Nothing else works: 1 + 2 + 3 is only 6, and 5 + 5 is already 10.</p>` },
    { input: "coupons = [2, 2, 2], fare = 4", output: "[[2, 2]]", explain: `<p>Any two of the three coupons make 4. That is three choices of coupons but only one combination of values.</p>` },
    { input: "coupons = [4, 6], fare = 5", output: "[]", explain: `<p>No set of coupons adds up to exactly 5, and a coupon cannot be used in part.</p>` }
  ],

  contract: `<p>You get coupon values, which may repeat, and a fare. Return every distinct multiset of coupons, each coupon used at most once, whose values sum to exactly the fare. Each combination is a list in non-decreasing order; the outer list may be in any order; return an empty list when nothing works.</p>`,
  clarify: [
    { q: "Can one coupon be used twice?", a: "No, each coupon at most once. Two different coupons with the same value can both be used, so [1, 1] with fare 2 gives [[1, 1]]." },
    { q: "When are two combinations the same?", a: "When they contain the same values the same number of times. In [5, 2, 3, 5, 1] with fare 8 there are two ways to pick 3 + 5, one for each ₹5 coupon, but a single combination, [3, 5]." },
    { q: "In which order should I return them?", a: "Each combination in non-decreasing order; the combinations in any order. The tests compare the outer list as a set." },
    { q: "How large can the output get?", a: "Small. Every combination splits the fare into parts, and 30 can be split in only 5604 ways. The number of ways to choose the coupons can be astronomical, though: 100 coupons of ₹1 with fare 30 give C(100, 30) ≈ 2.9·10²⁵ choices for one combination." }
  ],
  constraints: `<p>1 ≤ <code>coupons.length</code> ≤ 100 · 1 ≤ <code>coupons[i]</code> ≤ 50 · 1 ≤ <code>fare</code> ≤ 30</p>`,
  target: `<p>The output is small: at most 5604 combinations of at most 30 values each. The input is not: 100 coupons have 2¹⁰⁰ subsets, so any method that walks through subsets of coupons, even one that drops repeats with a set, is hopeless when values repeat. The target is a search whose work depends on the number of <i>distinct</i> partial combinations with a sum of at most the fare (at most 28 629 for fare 30), with a scan of at most n coupons at each step.</p>`,
  handExample: {
    input: "coupons = [3, 1, 3, 2], fare = 6",
    answer: "[[1, 2, 3], [3, 3]]",
    accept: ["[[1, 2, 3], [3, 3]]", "[[3, 3], [1, 2, 3]]", "[1, 2, 3], [3, 3]", "[3, 3], [1, 2, 3]"],
    explain: `<p>Sorted, the coupons are 1, 2, 3, 3. The two ₹3 coupons together make 6, and 1 + 2 + 3 makes 6 with either ₹3 coupon, which counts once. Everything else misses: 1 + 3 + 3 = 7 and 2 + 3 = 5.</p>`
  },
  six: {
    contract: "Return every distinct multiset of coupons (each coupon at most once) that sums exactly to the fare, each sorted, the outer order free, [] if none.",
    constraints: "n ≤ 100, values ≤ 50, fare ≤ 30: at most 5604 combinations to output, but up to 2¹⁰⁰ subsets, so the search must never build a combination twice.",
    example: "[5, 2, 3, 5, 1], fare 8 → [[1, 2, 5], [3, 5]].",
    brute: "Every subset of coupons, sorted, into a HashSet<List<Integer>>: O(2ⁿ·n). With 100 coupons of ₹1 and fare 30 it builds C(100, 30) ≈ 2.9·10²⁵ subsets for one combination.",
    bottleneck: "Equal coupons create the same combination over and over. After sorting, try each value only once at each position of the combination.",
    invariant: "chosen is non-decreasing, remaining = fare − sum(chosen), and at each position only the first of a run of equal coupons is tried, so every combination is built exactly once. It breaks with i > 0 instead of i > start in the skip rule, or with i instead of i + 1 in the recursive call."
  },
  hints: {
    h1: `<p>If all the coupon values were different, how would you list every subset with the right sum, building each one coupon by coupon? Then ask what goes wrong when two coupons have the same value.</p>`,
    h2: `<p>Sort the coupons and build each combination from left to right, always taking the next coupon from those after the last one taken. If two equal coupons are both offered as the next coupon of the same partial combination, they lead to exactly the same results. Which one should you try, and how do you recognise the other?</p>`,
    idea: `<p>Sort, then recurse with <code>(start, remaining, chosen)</code>. When <code>remaining == 0</code>, record a copy of <code>chosen</code>. Otherwise, for <code>i</code> from <code>start</code>: stop when <code>values[i] &gt; remaining</code>; skip when <code>i &gt; start &amp;&amp; values[i] == values[i − 1]</code>; otherwise add <code>values[i]</code>, recurse with <code>i + 1</code> and <code>remaining − values[i]</code>, and remove the last element.</p>`
  },
  steps: [
    { label: "Sort a copy of the coupons", html: `<p>Sorting puts equal coupons side by side, so repeats can be recognised by looking one place back; it makes every combination come out in non-decreasing order; and it lets the loop stop at the first coupon that is too big. Sort a <code>clone()</code>, so the caller's array keeps its order.</p>` },
    { label: "Choose the next coupon", html: `<p><code>choose(values, start, remaining, chosen, result)</code> picks the next coupon from <code>values[start..]</code>. For each candidate <code>i</code>: add <code>values[i]</code>, recurse with <code>i + 1</code> so the same coupon cannot be taken again, then remove it with <code>chosen.remove(chosen.size() - 1)</code>. On a <code>List&lt;Integer&gt;</code>, <code>remove(int)</code> removes by index, which is what we want here.</p>` },
    { label: "Skip equal values at the same position", html: `<p>If <code>i &gt; start</code> and <code>values[i] == values[i − 1]</code>, continue: the equal coupon just before it, offered at this same position, already led to every combination this one could. The condition is <code>i &gt; start</code>, not <code>i &gt; 0</code>: the first coupon offered at a position is always tried, even when it equals the coupon taken at the previous position. That is how [1, 1] gets built.</p>` },
    { label: "Prune, and record a copy", html: `<p>Because the array is sorted, <code>break</code> as soon as <code>values[i] &gt; remaining</code>: every later coupon is at least as big. When <code>remaining == 0</code>, add <code>new ArrayList&lt;&gt;(chosen)</code>. Adding <code>chosen</code> itself would store the same list again and again, and it ends empty after the last un-choose.</p>` }
  ],
  correctness: `<p><b>Only valid combinations.</b> On every call, <code>chosen</code> holds coupons at strictly increasing indices below <code>start</code>, and <code>sum(chosen) + remaining = fare</code>: each step adds <code>values[i]</code> with <code>i ≥ start</code>, subtracts it from <code>remaining</code>, and continues from <code>i + 1</code>. A list is recorded only when <code>remaining = 0</code>, so its values sum to the fare, no coupon appears twice, and the values are non-decreasing because the indices increase in a sorted array.</p>
<p><b>Every combination, exactly once.</b> Write a distinct combination C in non-decreasing order c₁ ≤ … ≤ c<sub>k</sub>. Its <i>canonical path</i> takes c₁ at the first index holding that value, and each later c<sub>j</sub> at the first index after the previous one holding c<sub>j</sub>. The search follows this path: at position j the loop starts at <code>start</code>, one past the previous pick; every index before the canonical one holds a smaller value, so the loop does not stop early (the value is at most c<sub>j</sub> ≤ <code>remaining</code>); and the canonical index is not skipped, because it is either <code>start</code> itself or the value just before it is smaller. So C is recorded. Conversely, the skip rule allows only picks at the first index from <code>start</code> holding their value, so every recorded path is the canonical path of the combination it records. Each combination has one canonical path, so none is recorded twice.</p>`,
  complexity: `<p><b>Time:</b> every call of <code>choose</code> corresponds to a different partial combination with a sum of at most the fare, because the skip rule never builds one twice. There are at most as many of those as there are ways to split each number from 0 to 30 into parts: 28 629 in total. Each call scans at most n = 100 coupons, and the scan stops at the first coupon that is too big. Recording copies at most 30 values. So the work is at most about 28 629 × 100 ≈ 2.9·10⁶ loop steps plus the size of the output, after an O(n log n) sort. In general: O(n log n + n·P + output), where P is the number of distinct partial combinations.</p>
<p><b>Java costs:</b> <code>ArrayList.add</code> at the end is amortised O(1), and <code>remove(size − 1)</code> is O(1) because nothing has to shift. The skip check and the <code>break</code> are O(1) array reads.</p>
<p><b>Space:</b> the recursion is at most 30 calls deep (every coupon is worth at least ₹1), plus <code>chosen</code> and the sorted copy; the output holds up to 5604 lists.</p>`,
  traceNote: `<p>Each row is one step of a loop: the combination so far, what is left to pay, and the coupon offered next. Watch the rows marked "skip: same value". At the first position the second ₹1 coupon is skipped, because the first one already led to every combination starting with 1. At the second position the second ₹1 coupon is the first one offered, so it is taken, and that builds [1, 1, 2].</p>`,
  wrong: [
    {
      id: "w1", label: "No skip rule: repeated combinations", defect: "edge-case",
      find: "            if (i > start && values[i] == values[i - 1]) continue;   // this value was already tried in this position\n",
      replace: "",
      why: `<p>Without the skip, each of two equal coupons is tried at the same position, and both lead to the same combinations. With [1, 1, 2] and fare 3, the search builds 1 + 2 once with the first ₹1 coupon and again with the second, so [1, 2] appears twice. Removing repeats afterwards with a set gives the right output but keeps the cost of building them (see the last wrong version).</p>`,
      test: { a: [[1, 1, 2], 3], e: [[1, 2]] }, stress: true
    },
    {
      id: "w2", label: "Skipping with i > 0 instead of i > start", defect: "off-by-one",
      find: "if (i > start && values[i] == values[i - 1]) continue;",
      replace: "if (i > 0 && values[i] == values[i - 1]) continue;",
      why: `<p>The skip must apply only among the coupons offered at the <i>same</i> position. With <code>i &gt; 0</code>, the second ₹1 coupon is also skipped when it is the first one offered at the next position, right after the first ₹1 coupon was taken. So no combination can contain two equal coupons: [1, 1] with fare 2 returns [] instead of [[1, 1]].</p>`,
      test: { a: [[1, 1], 2], e: [[1, 1]] }
    },
    {
      id: "w3", label: "Recursing from i instead of i + 1", defect: "contract",
      find: "choose(values, i + 1, remaining - values[i], chosen, result);",
      replace: "choose(values, i, remaining - values[i], chosen, result);",
      why: `<p>Passing <code>i</code> lets the next position start at the coupon just taken, so the same coupon is used again. That is the rule of Combination Sum, where every value may be reused, not of this problem: the single ₹2 coupon with fare 4 produces [[2, 2]] instead of [].</p>`,
      test: { a: [[2], 4], e: [] }
    },
    {
      id: "w4", label: "Every subset, with a set to drop repeats", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public List<List<Integer>> couponCombinations(int[] coupons, int fare) {\n        int[] values = coupons.clone();\n        Arrays.sort(values);\n        Set<List<Integer>> found = new HashSet<>();               // removes repeated combinations\n        choose(values, 0, fare, new ArrayList<>(), found);\n        return new ArrayList<>(found);\n    }\n\n    private void choose(int[] values, int start, int remaining, List<Integer> chosen, Set<List<Integer>> found) {\n        if (remaining == 0) { found.add(new ArrayList<>(chosen)); return; }\n        for (int i = start; i < values.length; i++) {\n            if (values[i] > remaining) break;\n            chosen.add(values[i]);\n            choose(values, i + 1, remaining - values[i], chosen, found);\n            chosen.remove(chosen.size() - 1);\n        }\n    }\n}\n",
      why: `<p>The output is right, because the set throws away repeats. But the search still builds every repeat before the set sees it: with 100 coupons of ₹1 and fare 30 it walks through every choice of up to 30 of the 100 coupons, about 2.9·10²⁵ paths for a single combination. The skip rule stops the repeats from being built at all.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Combination Sum (LeetCode 39):</b> the values are distinct and each may be used any number of times. Recurse with <code>i</code> instead of <code>i + 1</code> and drop the skip rule.</p>`,
    `<p><b>Subsets II (LeetCode 90):</b> every distinct subset of a list with repeats. The same sort and skip rule, but record <code>chosen</code> at every call instead of only when a sum is reached.</p>`,
    `<p><b>Combination Sum II (LeetCode 40):</b> this problem in LeetCode's own words, with candidates and a target instead of coupons and a fare.</p>`,
    `<p><b>Only the number of combinations:</b> no listing is needed. Count each distinct value v and its copies c, and fill <code>ways[s]</code>, the number of multisets with sum s, value by value: a new <code>ways[s]</code> is the sum of the old <code>ways[s − t·v]</code> for t = 0 to c. That is a bounded knapsack, O(distinct values × fare × c).</p>`
  ],
  explain: `<p>"I need every distinct combination of coupons that adds up to the fare, each coupon used at most once, and coupons can repeat. The output is small, at most a few thousand combinations, but there can be a hundred coupons, so I must not walk through subsets of coupons; with a hundred one-rupee coupons that's about ten to the twenty-five subsets for a single answer. I sort the coupons and build each combination from left to right: a call knows where the next coupon may start, how much is left to pay, and what I've chosen. If nothing is left, I record a copy of the list. Otherwise I try each coupon from start onwards; I stop as soon as one is too big, because the rest are bigger; and I skip a coupon that equals the one before it when both are offered at the same position, because the first one already produced every combination the second could. That skip uses i greater than start, not i greater than zero, so two equal coupons can still be used together. Then I recurse from i plus one, so no coupon is reused, and remove the last element afterwards. Each distinct partial combination is built once, so the work is bounded by those, about thirty thousand for a fare of thirty, times a scan of the coupons. I'd test repeated coupons, all coupons equal, no answer at all, and a single coupon used twice by mistake."</p>`,
  followups: [
    { q: "What if you only needed how many combinations exist?", a: "Then skip the listing: group equal coupons, and count multisets with a bounded-knapsack DP over the fare, where ways[s] gains ways[s − t·v] for t = 0 to the number of copies of v. It costs O(distinct values × fare × copies) and never builds a combination." },
    { q: "Why sort and skip instead of using a HashSet to remove the repeats?", a: "A set removes repeats only after they have been built, so the search still pays for every copy; with many equal coupons that is exponential even when the answer is a single combination. Sorting plus the skip rule means each distinct partial combination is built once, so the work follows the size of the answer." }
  ],
  insight: {
    trigger: "List every distinct combination or subset when the input values can repeat.",
    technique: "Sort, then backtrack choosing the next element from start onwards, skipping a value equal to the one just tried at the same position.",
    invariant: "At each position each value is tried once (skip when i > start and a[i] == a[i − 1]), and the next call starts at i + 1.",
    trap: "i > 0 instead of i > start, reusing an element with i instead of i + 1, storing chosen without copying it, and removing repeats with a set after building them."
  },
  related: ["P0040", "P0216", "P0047", "P0491"]
};
