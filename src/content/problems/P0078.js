export default {
  id: "P0078",
  source: "LeetCode 78",
  site: "leetcode",
  num: 78,
  title: "Subsets",
  url: "https://leetcode.com/problems/subsets/",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["backtracking", "recursion"],
  module: "m17",

  contract: `<p>You get an array of distinct integers. Return all its subsets (the power set): every way to pick some of the elements, from none of them to all of them. Each subset must appear exactly once. The order of the subsets does not matter, and neither does the order of the values inside a subset, so [1, 2] and [2, 1] are the same subset.</p>`,
  clarify: [
    { q: "Is the empty subset part of the answer?", a: "Yes. With the empty subset and the full array included, n distinct values always give 2ⁿ subsets." },
    { q: "Can the array contain repeated values?", a: "No, all values are distinct. Repeated values are the topic of Subsets II, where the same subset could otherwise be produced twice." },
    { q: "Does any order matter?", a: "No. The subsets can come in any order, and so can the values inside each one; only duplicates are wrong." },
    { q: "How large is the input?", a: "At most 10 values, each between −10 and 10, so at most 1024 subsets." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 10 · −10 ≤ <code>nums[i]</code> ≤ 10 · all values are distinct</p>`,
  target: `<p>The answer itself has 2ⁿ subsets with n/2 values each on average, so writing it down already takes Θ(n·2ⁿ) steps: about 5 000 values for n = 10. Exponential time cannot be avoided, and at this size it is tiny. What matters is producing every subset exactly once, which is what the backtracking template guarantees.</p>`,
  handExample: {
    input: "nums = [2, 5, 9]. List every subset, smallest first: the empty subset, then the single values, then the pairs, then all three.",
    answer: "[], [2], [5], [9], [2, 5], [2, 9], [5, 9], [2, 5, 9]",
    accept: ["[], [2], [5], [9], [2, 5], [2, 9], [5, 9], [2, 5, 9]", "[[], [2], [5], [9], [2, 5], [2, 9], [5, 9], [2, 5, 9]]"],
    explain: `<p>Each value is either in a subset or not, so there are 2 × 2 × 2 = 8 subsets: one empty, three with one value, three pairs and the whole array. Counting them first tells you when the list is complete.</p>`
  },
  six: {
    contract: "All 2ⁿ subsets of n distinct values, each exactly once, in any order, the empty subset included.",
    constraints: "n ≤ 10, so at most 1024 subsets; Θ(n·2ⁿ) time is unavoidable because that is the size of the output.",
    example: "[2, 5, 9] → [], [2], [5], [9], [2, 5], [2, 9], [5, 9], [2, 5, 9].",
    brute: "Count a bit mask from 0 to 2ⁿ − 1 and take nums[i] when bit i is set: O(n·2ⁿ), already optimal. Backtracking matters because it extends to rules that masks cannot express well: duplicates, target sums, pruning.",
    bottleneck: "No work can be saved; the risk is producing a subset twice, such as [1, 2] and [2, 1]. Choosing indexes in increasing order, each call starting after the last choice, gives every subset exactly one path.",
    invariant: "path holds the chosen values in index order, all from before start, and every call records its path exactly once. It breaks if the result receives the path object itself instead of a copy, or if a choice is not undone after the recursive call."
  },
  hints: {
    h1: `<p>A subset is a series of decisions, one per element. How could a recursion make those decisions one after another, so that each subset is reached by exactly one series of decisions?</p>`,
    h2: `<p>Let each call know the values chosen so far (<code>path</code>) and the first index it may still choose (<code>start</code>). The path is already a subset, so record it, then try every i ≥ start as the next value. Why does continuing from i + 1 rule out duplicates such as [2, 1]?</p>`,
    idea: `<p><code>backtrack(start)</code>: add a copy of <code>path</code> to the result; then for i from start to n − 1: <code>path.add(nums[i])</code>, <code>backtrack(i + 1)</code>, <code>path.remove(path.size() - 1)</code>. Start with <code>backtrack(0)</code> and an empty path.</p>`
  },
  steps: [
    { label: "Draw the decision tree", html: `<p>The root is the empty subset. A child of a node adds one value whose index is larger than the index of the last value chosen. Every node is one subset, and every subset is one node, because there is only one increasing order for its indexes.</p>` },
    { label: "Record a copy at every node", html: `<p>When a call starts, its path is a complete subset, so add <code>new ArrayList&lt;&gt;(path)</code> to the result. The copy matters: the same <code>path</code> list keeps changing for the rest of the search.</p>` },
    { label: "Choose, explore, un-choose", html: `<p>For each i from <code>start</code>: add <code>nums[i]</code> to the path (choose), recurse to build every subset that continues after it (explore), then remove the last value (un-choose), so that the next i starts from the same path.</p>` },
    { label: "Continue after the last choice", html: `<p>The recursive call receives <code>i + 1</code>, not <code>start + 1</code>: later choices must come after the value just chosen. That keeps the indexes on every path increasing, which is what makes each subset appear once.</p>` }
  ],
  correctness: `<p><b>A call leaves the path as it found it.</b> By induction on the depth of the call's subtree: each loop iteration adds one value, the recursive call leaves the path unchanged (induction hypothesis), and the removal deletes the value just added.</p>
<p><b>Invariant.</b> Hence, when a call starts, <code>path</code> holds <code>nums[i₁], …, nums[i<sub>k</sub>]</code> for the indexes chosen on the way down, with i₁ &lt; … &lt; i<sub>k</sub>, and <code>start = i<sub>k</sub> + 1</code> (0 at the root).</p>
<p><b>Every subset exactly once.</b> A subset of distinct values corresponds to exactly one increasing sequence of indexes. That sequence is produced by exactly one chain of calls: the root chooses i₁ (allowed, since i₁ ≥ 0), that call chooses i₂ ≥ i₁ + 1, and so on; a different chain of choices produces a different sequence. Each call records its path once, so each subset is recorded exactly once, and nothing else is recorded.</p>
<p><b>Termination.</b> Every recursive call has a larger <code>start</code>, and a call with <code>start = n</code> makes no further calls.</p>`,
  complexity: `<p><b>Time:</b> count the nodes of the decision tree. There is one call per subset, 2ⁿ calls. Each call copies its path, k values for a subset of size k, and the copies add up to Σ k·C(n, k) = n·2ⁿ⁻¹ values; the loops add one step per edge of the tree, 2ⁿ − 1 in total. So the time is O(n·2ⁿ): 1024 calls and 5 120 copied values for n = 10. <code>ArrayList.add</code> and removing the last element are O(1).</p>
<p><b>Space:</b> the recursion is at most n + 1 calls deep and <code>path</code> holds at most n values, so O(n) beyond the output. The output itself holds n·2ⁿ⁻¹ values; small values like these come from Java's <code>Integer</code> cache (−128 to 127), so no new boxes are created for them.</p>`,
  traceNote: `<p>One row per call, in the order the calls start; the depth is the size of the path. The search goes depth first: [1], [1, 2] and [1, 2, 3] are recorded before [1, 3], because the call for [1, 2] finishes everything that starts with [1, 2] first. Every call starts after the index of its last choice, so 2 is never chosen after 3, and the eighth row completes all 2³ subsets.</p>`,
  wrong: [
    {
      id: "w1", label: "Recording the path itself instead of a copy", defect: "state-leak",
      find: "        result.add(new ArrayList<>(path));                // record a copy: path keeps changing",
      replace: "        result.add(path);                                 // the same list object every time",
      why: `<p>There is only one <code>path</code> list, and the search keeps changing it. Adding the list itself stores 2ⁿ references to that one object, and when the search ends the path is empty, so every "subset" is empty: for <code>[1]</code> the answer comes back as <code>[[], []]</code>. A snapshot, <code>new ArrayList&lt;&gt;(path)</code>, freezes the subset at the moment it is recorded.</p>`,
      test: { a: [[1]], e: [[], [1]] }, stress: true
    },
    {
      id: "w2", label: "Forgetting to un-choose", defect: "state-leak",
      find: "            path.remove(path.size() - 1);                 // un-choose\n",
      replace: "",
      why: `<p>Without the removal, a value chosen in one iteration is still in the path when the next iteration chooses another one, so the path stops matching the call's position in the tree. For <code>[1, 2]</code>, after exploring [1] and [1, 2] the path is still [1, 2] when the root chooses 2, and this version records <code>[1, 2, 2]</code> instead of <code>[2]</code>.</p>`,
      test: { a: [[1, 2]], e: [[], [1], [1, 2], [2]] }
    },
    {
      id: "w3", label: "Recursing with start + 1 instead of i + 1", defect: "off-by-one",
      find: "            backtrack(nums, i + 1, path, result);         // explore the subsets that continue after i",
      replace: "            backtrack(nums, start + 1, path, result);     // continues after start, not after i",
      why: `<p>The next choice must come after the value just chosen, not after the loop's starting point. With <code>start + 1</code>, the root's call for <code>nums[1]</code> lets its child choose index 1 again, so for <code>[1, 2]</code> this version records [2, 2] as a fifth "subset". Indexes are no longer increasing along a path, which was the reason each subset appeared once.</p>`,
      test: { a: [[1, 2]], e: [[], [1], [1, 2], [2]] }
    },
    {
      id: "w4", label: "path.remove(nums[i]) removes by index", defect: "collection-trap",
      find: "            path.remove(path.size() - 1);                 // un-choose",
      replace: "            path.remove(nums[i]);                         // meant: remove this value",
      why: `<p><code>List&lt;Integer&gt;</code> has two <code>remove</code> methods, and an <code>int</code> argument picks <code>remove(int index)</code>, not <code>remove(Object)</code>. For <code>[5]</code>, the path is [5] and <code>remove(5)</code> asks for index 5, which throws an <code>IndexOutOfBoundsException</code>. With small values it can also remove the wrong element silently. Remove the last element by its position, or write <code>remove(Integer.valueOf(x))</code> when you really mean a value.</p>`,
      test: { a: [[5]], e: [[], [5]] }
    }
  ],
  variations: [
    `<p><b>Combinations (LeetCode 77):</b> the same template, recording only when the path has k values. Prune when too few values are left: stop the loop once n − i is smaller than the number of values still needed.</p>`,
    `<p><b>Subsets II (LeetCode 90):</b> with repeated values, sort first and skip <code>nums[i]</code> when <code>i &gt; start</code> and it equals <code>nums[i − 1]</code>, so that equal values are never tried twice at the same depth.</p>`,
    `<p><b>Take or skip:</b> another tree for the same answer. <code>f(i)</code> branches into "take <code>nums[i]</code>" and "skip it" and records the path at the leaves, where i = n. It has 2ⁿ leaves and 2ⁿ⁺¹ − 1 nodes, and it is the shape that later turns into knapsack-style dynamic programming.</p>`,
    `<p><b>One decision per letter:</b> Letter Case Permutation (LeetCode 784) makes a two-way decision for each letter of a string, upper or lower case, with the same choose, explore, un-choose rhythm.</p>`
  ],
  explain: `<p>"The answer has two to the n subsets, so I can't do better than about n times two to the n, and with n at most ten that's tiny. The point is to produce each subset exactly once. I use backtracking with a start index: a call knows the values chosen so far in a path list and the first index it may still choose. The path is already a subset, so I record a copy of it, a copy because the same list keeps changing. Then for each i from start, I add nums of i, recurse with i plus one, and remove it again: choose, explore, un-choose. Because the next call starts after i, the indexes on every path are increasing, and each subset has exactly one increasing order, so it appears once. There's one call per subset, two to the n calls, and the copies cost n times two to the n minus one values in total; the recursion is only n deep. I'd test one value, two values, and check the answer has exactly two to the n distinct subsets."</p>`,
  followups: [
    { q: "Why must you copy the path when you record it?", a: "There is only one path list, and the search keeps changing it. Adding the list itself stores the same object 2ⁿ times, and at the end it is empty, so the answer becomes a list of empty lists. new ArrayList<>(path) takes a snapshot of the current subset." },
    { q: "Can you generate the subsets without recursion?", a: "Yes. Start with a list holding the empty subset; for each value, append a copy of every subset so far with the value added. Or count a mask from 0 to 2ⁿ − 1 and read its bits. Both take O(n·2ⁿ), like the recursion." }
  ],
  insight: {
    trigger: "List every subset, or every selection that obeys some rule, with n up to about 20.",
    technique: "Backtracking with a start index: record or test the path, then for each i ≥ start choose nums[i], recurse with i + 1, and un-choose.",
    invariant: "path holds the chosen values in index order; every call is one subset and records it once, as a copy.",
    trap: "Adding path instead of a copy; forgetting to un-choose; recursing with start + 1 instead of i + 1; path.remove(nums[i]) removing by index."
  },
  related: ["P0090", "P0046", "P0077", "P0784"]
};
