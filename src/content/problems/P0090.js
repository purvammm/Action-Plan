export default {
  id: "P0090",
  source: "LeetCode 90",
  site: "leetcode",
  num: 90,
  title: "Subsets II",
  url: "https://leetcode.com/problems/subsets-ii/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["backtracking", "sorting"],
  module: "m17",

  contract: `<p>You get an array of integers in which values may repeat. Return all distinct subsets. Two subsets are the same when they contain the same values the same number of times, whichever copies they were taken from: in [1, 2, 2], taking either 2 together with the 1 gives the one subset [1, 2]. Each distinct subset must appear exactly once; the order of the subsets and of the values inside them does not matter.</p>`,
  clarify: [
    { q: "When are two subsets the same?", a: "When they hold the same values with the same counts. Which copy of a repeated value was used, and in which order the values are listed, makes no difference." },
    { q: "Is the empty subset included?", a: "Yes, exactly once, as in Subsets." },
    { q: "Is the input sorted?", a: "No. Copies of a value can be anywhere in the array, as in [2, 1, 2]." },
    { q: "How large is the input?", a: "At most 10 values, each between −10 and 10, so at most 2¹⁰ = 1024 choices of indexes." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 10 · −10 ≤ <code>nums[i]</code> ≤ 10 · values may repeat</p>`,
  target: `<p>There are at most 2¹⁰ = 1024 choices of indexes, so even generating all of them and throwing duplicates away is fast. The skip rule matters because it builds each distinct subset exactly once, with no set of subsets already seen: if the distinct values occur c₁, c₂, … times, the answer has (c₁ + 1)(c₂ + 1)⋯ subsets, and the search makes exactly that many calls. The same rule carries over to permutations and combination sums, where the duplicates would be far more numerous.</p>`,
  handExample: {
    input: "nums = [3, 1, 3]. List the distinct subsets by size, each with its values in increasing order, and subsets of the same size in increasing order.",
    answer: "[], [1], [3], [1, 3], [3, 3], [1, 3, 3]",
    accept: ["[], [1], [3], [1, 3], [3, 3], [1, 3, 3]", "[[], [1], [3], [1, 3], [3, 3], [1, 3, 3]]"],
    explain: `<p>The value 1 can be taken 0 or 1 times and the value 3 can be taken 0, 1 or 2 times, so there are 2 × 3 = 6 distinct subsets, although there are 2³ = 8 choices of indexes. The two choices "first 3" and "second 3" both give [3], and both "1 with the first 3" and "1 with the second 3" give [1, 3].</p>`
  },
  six: {
    contract: "All distinct subsets of an array with repeated values (a subset is a collection of values with counts), each once, in any order.",
    constraints: "n ≤ 10, at most 1024 index choices; the number of distinct subsets is the product of (count + 1) over the distinct values.",
    example: "[3, 1, 3] → [], [1], [3], [1, 3], [3, 3], [1, 3, 3].",
    brute: "Generate all 2ⁿ index subsets, sort each one and keep the new ones in a HashSet<List<Integer>>: O(n·2ⁿ) plus the set.",
    bottleneck: "Equal values chosen at the same depth grow identical subtrees. After sorting, the copies sit side by side, and choosing only the first of them at each depth builds each subtree once.",
    invariant: "Among the children of one call, each distinct value is chosen once, at its first index from start. It breaks with i > 0 instead of i > start, which also blocks deeper calls from taking the next copy, or without sorting, which leaves copies apart."
  },
  hints: {
    h1: `<p>With <code>[2, 2]</code>, starting a subset with the first 2 or with the second 2 leads to exactly the same subsets. How could you make sure that only one of those two choices is ever made?</p>`,
    h2: `<p>Sort, so that equal values are neighbours. In one call, the loop chooses the next value of the subset, and choosing an equal value a second time in the same loop repeats a whole subtree. Which condition detects "an equal value earlier in this same loop" but still lets a deeper call take the second copy?</p>`,
    idea: `<p>Sort a copy and use the subsets template. In the loop, skip i when <code>i &gt; start &amp;&amp; nums[i] == nums[i − 1]</code>. The part <code>i &gt; start</code> limits the rule to siblings: the first iteration of every call may take a copy equal to the value just before it, which is how [2, 2] gets built.</p>`
  },
  steps: [
    { label: "Sort so that copies are neighbours", html: `<p>Sort a copy of the input. Equal values now form runs, and a subset can be written as a non-decreasing sequence that takes some prefix of each run.</p>` },
    { label: "Reuse the subsets template", html: `<p>Record a copy of the path at every call, then for i from <code>start</code>: choose <code>nums[i]</code>, recurse with i + 1, un-choose. Without duplicates in the input this is exactly Subsets.</p>` },
    { label: "Skip a repeated value among siblings", html: `<p>Inside one loop, the iterations are the possible next values of the subset. If <code>nums[i]</code> equals <code>nums[i − 1]</code> and i is not the first iteration (<code>i &gt; start</code>), the previous iteration already chose this value as the next one and built that entire subtree, so skip it.</p>` },
    { label: "Let deeper calls take the next copy", html: `<p>A deeper call begins right after the copy just chosen, so its first iteration may hold the same value again; <code>i &gt; start</code> is false there and the copy is taken. That is how [2, 2] and [1, 2, 2] are built. With <code>i &gt; 0</code> they never are.</p>` }
  ],
  correctness: `<p><b>Canonical choices.</b> In the sorted array, a distinct subset that takes a value v exactly m times can be built from many index choices, but from only one that takes the <i>first</i> m copies of v's run for every v. Call that its canonical choice. Distinct subsets and canonical choices correspond one to one.</p>
<p><b>Every recorded path is canonical.</b> The search chooses index i at a call with <code>start</code> only if i = start or <code>nums[i] ≠ nums[i − 1]</code>. In the second case i is the first index of its run. In the first case, if <code>nums[i] = nums[i − 1]</code>, then i − 1 = start − 1 is the index chosen just before, so the copies of this value taken so far are consecutive from the start of the run. By induction along the path, every path takes a prefix of each run.</p>
<p><b>Every canonical choice is recorded once.</b> Take a canonical choice i₁ &lt; … &lt; i<sub>k</sub>. Each i<sub>j+1</sub> is either the first index of its run, which the rule never skips, or the next copy of the value just chosen, which is the deeper call's first iteration (i = start), which the rule allows. So the chain of choices i₁, i₂, … exists, and as in Subsets it is the only chain that produces these indexes. Each call records its path once.</p>
<p><b>Why both details matter.</b> With <code>i &gt; 0</code>, a deeper call cannot take the next copy, so no subset with a repeated value is built. Without sorting, copies are not neighbours, the rule compares the wrong pairs, and the same subset is built from different copies.</p>`,
  complexity: `<p><b>Time:</b> sorting the copy is O(n log n). The search makes exactly one call per distinct subset, Π(c<sub>v</sub> + 1) ≤ 2ⁿ calls; each copies its path (at most n values) and loops over at most n indexes. So the time is O(n·2ⁿ) when all values differ, and much less with repeats: [4, 4, 4] needs only 4 calls. No set of seen subsets is built, and nothing is ever sorted twice.</p>
<p><b>Space:</b> the recursion is at most n + 1 calls deep and the path holds at most n values, plus the sorted copy: O(n) beyond the output.</p>`,
  traceNote: `<p>The input [2, 1, 2] is sorted to [1, 2, 2] first. Rows marked "record" are calls; the others are loop iterations. At the root, after choosing 2 at index 1, the iteration for index 2 is skipped: it would start the same subtree again. One level down, the call with path [2] starts at index 2, and its first iteration takes the second 2, building [2, 2]. The search records six subsets and never builds a duplicate.</p>`,
  wrong: [
    {
      id: "w1", label: "The skip rule with i > 0 instead of i > start", defect: "off-by-one",
      find: "            if (i > start && nums[i] == nums[i - 1]) continue;   // same value at the same depth: same subtree",
      replace: "            if (i > 0 && nums[i] == nums[i - 1]) continue;       // skips at every depth",
      why: `<p>The rule must compare siblings only, choices made in the same loop. With <code>i &gt; 0</code> it also fires in the first iteration of a deeper call, which is exactly where the next copy of a value has to be taken. For <code>[2, 2]</code> the call with path [2] skips the second 2, so [2, 2] is never built and the answer is <code>[[], [2]]</code>.</p>`,
      test: { a: [[2, 2]], e: [[], [2], [2, 2]] }, stress: true
    },
    {
      id: "w2", label: "Skipping duplicates without sorting first", defect: "invariant",
      find: "        Arrays.sort(sorted);                               // equal values side by side\n",
      replace: "",
      why: `<p>The skip rule compares each value with its left neighbour, which detects every repeat only when equal values are adjacent. In <code>[2, 1, 2]</code> the two 2s are apart, so the root chooses 2 twice as a first value, and the subsets [2] and [1, 2] each come out twice. Sorting is the precondition that makes the neighbour test work.</p>`,
      test: { a: [[2, 1, 2]], e: [[], [1], [1, 2], [1, 2, 2], [2], [2, 2]] }
    },
    {
      id: "w3", label: "Jumping to the last copy before choosing", defect: "update-order",
      find: "            if (i > start && nums[i] == nums[i - 1]) continue;   // same value at the same depth: same subtree",
      replace: "            while (i + 1 < nums.length && nums[i] == nums[i + 1]) i++;   // skip ahead to the last copy",
      why: `<p>Skipping the remaining copies is right, but only <i>after</i> the value has been chosen once with all its copies available. Skipping before the choice takes the last copy, so the deeper call starts after every copy of the value and can never take a second one. For <code>[2, 2]</code> this builds [] and [2] but not [2, 2]. Moving the same <code>while</code> loop after the un-choose would be correct.</p>`,
      test: { a: [[2, 2]], e: [[], [2], [2, 2]] }
    }
  ],
  variations: [
    `<p><b>Permutations II (LeetCode 47):</b> sort, and in the loop skip <code>nums[i]</code> when it equals <code>nums[i − 1]</code> and <code>used[i − 1]</code> is false, so that equal values are always placed in index order.</p>`,
    `<p><b>Combination Sum II (LeetCode 40):</b> each candidate at most once, repeated candidates, a target sum. The same <code>i &gt; start</code> rule removes duplicate combinations, and because the array is sorted, the loop can <code>break</code> as soon as a candidate is larger than what is left of the target.</p>`,
    `<p><b>Counting only:</b> the number of distinct subsets is the product of (count + 1) over the distinct values, which a frequency map gives in O(n) without any search.</p>`,
    `<p><b>When sorting is not allowed:</b> Non-decreasing Subsequences (LeetCode 491) must keep the input order. Equal values are then not adjacent, so each call keeps a <code>HashSet</code> of the values it has already tried: the same "siblings only" rule, with a set instead of a neighbour.</p>`
  ],
  explain: `<p>"This is Subsets with repeated values, and the danger is building the same subset from different copies. I sort a copy first, so equal values sit next to each other, and then use the subsets template: record a copy of the path, then for each i from start, choose, recurse with i plus one, un-choose. The new part is one line in the loop: skip i if i is greater than start and nums of i equals nums of i minus one. The loop's iterations are the possible next values of the subset, so choosing an equal value twice in the same loop would build the same subtree twice. The condition is i greater than start, not i greater than zero, because a deeper call starts right after the copy just chosen, and its first iteration must be allowed to take the next copy, otherwise [2, 2] is never built. Every distinct subset then has exactly one way to be built: take the first copies of each value. One call per distinct subset, O(n times 2 to the n) at worst, and no set of seen subsets. I'd test all-equal values, copies that aren't adjacent in the input, and no repeats at all."</p>`,
  followups: [
    { q: "Why not generate every subset and put them in a HashSet?", a: "It works at n = 10, but every duplicate is still built and sorted before the set rejects it, and the set costs memory. The skip rule never builds a duplicate, and it carries over unchanged to permutations and combination sums, where duplicates can outnumber the answers by far." },
    { q: "What if the input must not be sorted?", a: "Then copies are not adjacent, so keep a HashSet of the values already chosen in the current loop: before choosing nums[i], check whether an equal value was already tried at this depth. The rule is the same, siblings only; the set replaces the neighbour test." }
  ],
  insight: {
    trigger: "Generate subsets, combinations or permutations of an input with repeated values, with no duplicate answers.",
    technique: "Sort, then in the loop over choices skip nums[i] when i > start and nums[i] == nums[i − 1].",
    invariant: "Among the children of one call, each distinct value is chosen once, at its first index; a deeper call may still take the next copy.",
    trap: "i > 0 instead of i > start; skipping without sorting; jumping to the last copy before choosing."
  },
  related: ["P0078", "P0040", "P0047", "P0491"]
};
