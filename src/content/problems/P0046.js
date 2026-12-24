export default {
  id: "P0046",
  source: "LeetCode 46",
  site: "leetcode",
  num: 46,
  title: "Permutations",
  url: "https://leetcode.com/problems/permutations/",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["backtracking", "recursion"],
  module: "m17",

  contract: `<p>You get an array of distinct integers. Return every permutation of it: every way to arrange all of its values in a row. Each permutation must appear exactly once. The permutations may come in any order, but the order of the values inside a permutation is what makes it a permutation: [1, 2] and [2, 1] are two different answers.</p>`,
  clarify: [
    { q: "Are the values distinct?", a: "Yes. With repeated values the same arrangement could be built twice; that is Permutations II." },
    { q: "Does the order of the answer matter?", a: "The permutations may be listed in any order. Inside each permutation the order is the whole point, so [1, 2] and [2, 1] both belong in the answer." },
    { q: "How many permutations are there?", a: "n! for n distinct values: 6 for three values and 720 for six." },
    { q: "How large is the input?", a: "1 to 6 values, each between −10 and 10." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 6 · −10 ≤ <code>nums[i]</code> ≤ 10 · all values are distinct</p>`,
  target: `<p>There are n! permutations of n values each, so the output alone holds n·n! values: 4 320 for n = 6. No method can beat that, and at this size it is tiny. The backtracking tree has n! leaves and fewer than e·n! nodes in total, 1 957 for n = 6, so the search costs about as much as writing the answer.</p>`,
  handExample: {
    input: "nums = [4, 8, 1]. List every permutation, grouped by the first value in the order 4, 8, 1, and inside each group by the second value in the same order.",
    answer: "[4, 8, 1], [4, 1, 8], [8, 4, 1], [8, 1, 4], [1, 4, 8], [1, 8, 4]",
    accept: ["[4, 8, 1], [4, 1, 8], [8, 4, 1], [8, 1, 4], [1, 4, 8], [1, 8, 4]", "[[4, 8, 1], [4, 1, 8], [8, 4, 1], [8, 1, 4], [1, 4, 8], [1, 8, 4]]"],
    explain: `<p>Three values can go first, then two remain for the second place, then one for the last: 3 × 2 × 1 = 6 permutations. This is also the order in which the backtracking template finds them, because it tries the unused values in index order at every position.</p>`
  },
  six: {
    contract: "All n! orderings of n distinct values, each once, in any order; the order within a permutation matters.",
    constraints: "n ≤ 6: at most 720 permutations; Θ(n·n!) to write the output is unavoidable.",
    example: "[4, 8, 1] → [4, 8, 1], [4, 1, 8], [8, 4, 1], [8, 1, 4], [1, 4, 8], [1, 8, 4].",
    brute: "Generate all n^n sequences of indexes and keep those that use every index once: 6⁶ = 46 656 sequences for 720 answers.",
    bottleneck: "Most of those sequences repeat an index. Track which indexes are in use and only ever choose an unused one, so every leaf of the search is a permutation.",
    invariant: "used[i] is true exactly for the indexes in path, and each call fills the next position with one unused value. It breaks if used[i] is not cleared on the way back, or if the loop starts after the last choice, as in the subsets template."
  },
  hints: {
    h1: `<p>Build a permutation one position at a time. When you fill the next position, what do you need to know so that you never pick a value twice?</p>`,
    h2: `<p>Keep a <code>boolean[] used</code> next to the path. At every position, any unused value may come next, not only the values after the last one chosen. When the recursive call returns, what has to be undone?</p>`,
    idea: `<p><code>backtrack()</code>: if the path holds n values, record a copy and return. Otherwise, for every i with <code>!used[i]</code>: set <code>used[i] = true</code>, add <code>nums[i]</code>, recurse, then remove the last value and set <code>used[i] = false</code>.</p>`
  },
  steps: [
    { label: "Fill the positions left to right", html: `<p>Depth k of the recursion decides position k. The path is the prefix decided so far; the question for each call is which values may come next.</p>` },
    { label: "Track the values in use", html: `<p>A <code>boolean[] used</code> answers "is this value already in the path?" in O(1). <code>path.contains</code> would also work for distinct values, but it scans the path, O(n) per check.</p>` },
    { label: "Choose, explore, un-choose both", html: `<p>For every unused index: mark it used and append its value (choose), recurse (explore), then remove the value and clear the mark (un-choose). The two changes go together, so both must be undone, in reverse order.</p>` },
    { label: "Record at the leaves", html: `<p>When the path holds all n values it is a permutation: add <code>new ArrayList&lt;&gt;(path)</code> and return. Unlike subsets, the inner nodes are only partial arrangements and are not recorded.</p>` }
  ],
  correctness: `<p><b>Claim.</b> A call whose path holds k values, with <code>used</code> marking exactly their indexes, records every permutation that begins with the path, each exactly once, and returns with <code>path</code> and <code>used</code> as it found them. Proof by induction on n − k.</p>
<p><b>Base case, k = n.</b> The path is a complete permutation, the only one that begins with itself; it is recorded once and nothing is changed.</p>
<p><b>Inductive step.</b> The permutations that begin with the path fall into groups by their next value, which must be one of the unused values. The loop visits each unused index exactly once. For each, it extends the path and the marks consistently, and by the induction hypothesis the recursive call records exactly the permutations of that group, once each, and restores the state; the un-choose then removes the value and the mark. So every group is covered once, the groups do not overlap, and the state is restored.</p>
<p><b>Conclusion.</b> The first call has an empty path and nothing used, so it records every permutation of nums exactly once.</p>`,
  complexity: `<p><b>Time:</b> count the nodes. Depth k has n!/(n − k)! calls, so there are Σ n!/(n − k)! &lt; e·n! calls in total, 1 957 for n = 6, and each loops over n indexes. The n! leaves copy n values each. So the time is O(n·n!), about 4 320 copied values and 1 957 × 6 loop steps for n = 6.</p>
<p><b>Space:</b> the recursion is n + 1 calls deep, and <code>path</code> and <code>used</code> hold n entries each: O(n) beyond the output, which holds n·n! values.</p>`,
  traceNote: `<p>One row per call. There is one call at depth 0, three at depth 1, six at depth 2 and six leaves at depth 3, one per permutation: 16 calls for three values. The used column marks the values in the path. On the way back up the marks are cleared, which is why 1 is free again when the root moves on to choose 2 first.</p>`,
  wrong: [
    {
      id: "w1", label: "Clearing the path but not the used mark", defect: "state-leak",
      find: "            path.remove(path.size() - 1);              // un-choose: undo both changes\n            used[i] = false;",
      replace: "            path.remove(path.size() - 1);              // un-choose: only the path",
      why: `<p>The choice changed two things, and only one is undone. A value that was used once stays marked for the rest of the search, so later branches cannot pick it. For <code>[1, 2]</code>, the search finds [1, 2], and when the root tries 2 first, 1 is still marked: only one permutation comes back. The marks must stay equal to the set of values in the path.</p>`,
      test: { a: [[1, 2]], e: [[1, 2], [2, 1]] }, stress: true
    },
    {
      id: "w2", label: "Using the subsets template with a start index", defect: "wrong-technique",
      code: "import java.util.*;\n\nclass Solution {\n    public List<List<Integer>> permute(int[] nums) {\n        List<List<Integer>> result = new ArrayList<>();\n        backtrack(nums, 0, new ArrayList<>(), result);\n        return result;\n    }\n\n    private void backtrack(int[] nums, int start, List<Integer> path, List<List<Integer>> result) {\n        if (path.size() == nums.length) {\n            result.add(new ArrayList<>(path));\n            return;\n        }\n        for (int i = start; i < nums.length; i++) {      // only values after the last choice\n            path.add(nums[i]);\n            backtrack(nums, i + 1, path, result);\n            path.remove(path.size() - 1);\n        }\n    }\n}\n",
      why: `<p>A start index makes the chosen indexes increase along every path. That is exactly right for subsets, where [1, 2] and [2, 1] are the same answer, and exactly wrong here, where they are different. Only the arrangement in index order survives: for <code>[1, 2]</code> this returns <code>[[1, 2]]</code>. A permutation may take any unused value next, so the loop must start at 0 and skip the used ones.</p>`,
      test: { a: [[1, 2]], e: [[1, 2], [2, 1]] }
    },
    {
      id: "w3", label: "Swapping values in place without swapping back", defect: "state-leak",
      code: "import java.util.*;\n\nclass Solution {\n    public List<List<Integer>> permute(int[] nums) {\n        List<List<Integer>> result = new ArrayList<>();\n        permute(nums, 0, result);\n        return result;\n    }\n\n    // Fixes position k by swapping each value from k onwards into it.\n    private void permute(int[] a, int k, List<List<Integer>> result) {\n        if (k == a.length) {\n            List<Integer> p = new ArrayList<>();\n            for (int x : a) p.add(x);\n            result.add(p);\n            return;\n        }\n        for (int i = k; i < a.length; i++) {\n            swap(a, k, i);                         // choose a[i] for position k\n            permute(a, k + 1, result);             // explore\n        }                                          // the swap is never undone\n    }\n\n    private void swap(int[] a, int i, int j) { int t = a[i]; a[i] = a[j]; a[j] = t; }\n}\n",
      why: `<p>The swap version keeps the chosen prefix in <code>a[0..k)</code> and the unused values after it, and its un-choose is the second swap. Without it, each iteration starts from whatever order the previous branch left behind, so some arrangements are built twice and others never. For two values the damage cancels out by luck; for <code>[1, 2, 3]</code> this returns [1, 2, 3] and [1, 3, 2] twice each and never builds [2, 1, 3] or [2, 3, 1].</p>`,
      test: { a: [[1, 2, 3]], e: [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]] }
    }
  ],
  variations: [
    `<p><b>Permutations II (LeetCode 47):</b> with repeated values, sort first and skip index i when <code>nums[i] == nums[i − 1]</code> and <code>used[i − 1]</code> is false. Equal values are then always placed in index order, so each distinct arrangement is built once.</p>`,
    `<p><b>Swapping in place:</b> fix position k by swapping each value from k onwards into it, recurse on k + 1, and swap back. No path list and no <code>used</code> array: the prefix is the path and the suffix is the set of unused values.</p>`,
    `<p><b>One permutation at a time:</b> Next Permutation (LeetCode 31) steps through the permutations in lexicographic order without recursion: find the last ascent, swap in the next larger value from the right, and reverse the tail.</p>`,
    `<p><b>Permutations with pruning:</b> N-Queens places one queen per row in a different column, which is a permutation of the columns, and its diagonal checks cut the tree long before the leaves.</p>`
  ],
  explain: `<p>"There are n factorial permutations of n values each, so the output already costs n times n factorial, and with n at most six that's small. I build a permutation one position at a time with backtracking. I keep the path, the values placed so far, and a boolean array that marks which indexes are in the path. In each call, if the path has n values I record a copy. Otherwise I loop over all indexes, not from a start index, because any unused value can come next, and for each unused one I mark it, append it, recurse, then remove it and clear the mark: both changes are undone. By induction, a call records exactly the permutations that begin with its path, once each, and leaves the state as it found it. The tree has n factorial leaves and fewer than e times n factorial nodes, so the time is O(n times n factorial) and the extra space is O(n). I'd test one value, two values, and check that six values give 720 distinct orders."</p>`,
  followups: [
    { q: "How would you handle repeated values?", a: "Sort first, and skip index i when nums[i] equals nums[i − 1] and used[i − 1] is false. That forces equal values to be placed in their index order, so each distinct arrangement is built exactly once. This is Permutations II." },
    { q: "Can you do it without the used array?", a: "Yes, by swapping: for position k, swap nums[k] with each nums[i], i ≥ k, recurse on k + 1, and swap back. The prefix nums[0..k) is the path and the suffix holds the unused values; forgetting the swap back is the classic bug." }
  ],
  insight: {
    trigger: "Every ordering of a set of items: arrangements, schedules, the order of visits.",
    technique: "Backtracking over positions with a boolean[] used: any unused value may take the next position, and a path of length n is recorded.",
    invariant: "used marks exactly the values in path; each call extends the path by one unused value and undoes both changes afterwards.",
    trap: "Forgetting to clear used[i]; reusing the subsets template with a start index, which finds only the increasing order; swapping without swapping back."
  },
  related: ["P0047", "P0078", "P0077", "P0051"]
};
