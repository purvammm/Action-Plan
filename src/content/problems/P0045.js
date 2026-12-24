export default {
  id: "P0045",
  source: "LeetCode 45",
  site: "leetcode",
  num: 45,
  title: "Jump Game II",
  url: "https://leetcode.com/problems/jump-game-ii/",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["greedy"],
  module: "m21",

  contract: `<p>You start at index 0 of <code>nums</code>, and from index i you may jump forward by 1 to <code>nums[i]</code> steps. The input guarantees that the last index can be reached. Return the fewest jumps needed to reach the last index.</p>`,
  clarify: [
    { q: "Is the last index always reachable?", a: "Yes, the input guarantees it, so there is no −1 case. (A follow-up below covers what to do without the guarantee.)" },
    { q: "What is the answer for a one-element array?", a: "0. You start on the last index." },
    { q: "Do I need the jumps themselves?", a: "No, only their number." },
    { q: "Can a jump go past the end?", a: "Any length up to nums[i] is allowed, so a jump that would pass the end can be shortened to land on it. Reaching the last index or beyond counts the same." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 10⁴ · 0 ≤ <code>nums[i]</code> ≤ 1000 · the last index is reachable</p>`,
  target: `<p>A DP or BFS that tries every jump length from every index costs O(n · max jump) = 10⁴ × 10³ = 10⁷ steps: fast enough, and a fine first answer. The interview answer is one O(n) pass with O(1) state. Trying every sequence of jumps without memoisation is exponential and hopeless.</p>`,
  handExample: {
    input: "nums = [1, 4, 1, 1, 1, 2, 3]",
    answer: "3",
    accept: ["3", "three"],
    explain: `<p>The first jump can only go to index 1. From there the farthest landing is index 5, and from index 5 a jump of 1 or 2 reaches the last index, 6: three jumps. Two jumps are not enough, because after two jumps you are at index 5 at most.</p>`
  },
  six: {
    contract: "From index 0, jump 1 to nums[i] steps forward; the end is reachable; return the fewest jumps to reach index n − 1.",
    constraints: "n ≤ 10⁴, jumps ≤ 1000: O(n · max jump) passes; O(n) is the target.",
    example: "[1, 4, 1, 1, 1, 2, 3] → 3 (0 → 1 → 5 → 6).",
    brute: "BFS over indices, or dp[i] = 1 + min over the indices that reach i: O(n · max jump).",
    bottleneck: "BFS levels here are contiguous blocks of indices, so a level can be described by its last index and the next level found by scanning it once: no queue, no visited array.",
    invariant: "Indices 0..layerEnd are exactly those reachable in at most jumps jumps, and farthest is the best reach from the indices scanned so far. It breaks if the scan includes the last index (one jump too many) or if a single landing is chosen by its value alone."
  },
  hints: {
    h1: `<p>Group the indices by the fewest jumps needed to reach them. Which indices can you reach with at most one jump? With at most two? What shape do these groups have?</p>`,
    h2: `<p>Each group is a contiguous block, like the levels of a BFS. The block for k + 1 jumps ends at the largest <code>i + nums[i]</code> over the indices of the block for k jumps. Keep the end of the current block and the farthest reach seen while scanning it.</p>`,
    idea: `<p>One pass for i from 0 to n − 2: <code>farthest = max(farthest, i + nums[i])</code>; when <code>i == layerEnd</code>, the current block has been fully scanned, so <code>jumps++</code> and <code>layerEnd = farthest</code>. Return <code>jumps</code>.</p>`
  },
  steps: [
    { label: "See the jumps as BFS layers", html: `<p>Think of every index as a node, with an edge from i to each index it can jump to. The fewest jumps is the BFS level of the last index. Here each level is a block of consecutive indices: if you can reach index j in k jumps, you can reach every index between the previous block and j in k jumps too.</p>` },
    { label: "Scan a layer and track the best reach", html: `<p>While walking through the current block, keep <code>farthest = Math.max(farthest, i + nums[i])</code>. When the block is finished, <code>farthest</code> is the end of the next block.</p>` },
    { label: "Close the layer", html: `<p>When <code>i == layerEnd</code>, every index reachable in <code>jumps</code> jumps has been scanned. One more jump reaches everything up to <code>farthest</code>, so <code>jumps++</code> and <code>layerEnd = farthest</code>.</p>` },
    { label: "Stop before the last index", html: `<p>Loop while <code>i &lt; nums.length - 1</code>. You never jump <i>from</i> the last index, and scanning it would close one more layer when a layer happens to end exactly there. For n = 1 the loop does not run and the answer is 0.</p>` }
  ],
  correctness: `<p><b>Layers are prefixes.</b> Let R(k) be the farthest index reachable with at most k jumps, with R(0) = 0. Every index from 0 to R(k) is reachable with at most k jumps, because the jump that reaches R(k) could stop at any earlier index on the way. A (k + 1)-th jump starts inside 0..R(k), so R(k + 1) = max over i ≤ R(k) of i + <code>nums[i]</code>.</p>
<p><b>Greedy stays ahead.</b> Whatever jumps a solver chooses, after k jumps their position is at most R(k): this holds for k = 0, and from a position p ≤ R(k) the next landing is at most p + <code>nums[p]</code> ≤ R(k + 1). So nobody can reach the last index in fewer than k* jumps, where k* is the smallest k with R(k) ≥ n − 1, and k* jumps are enough because every index up to R(k*) is reachable with k* jumps. The answer is k*.</p>
<p><b>The loop computes the layers.</b> Invariant at the top of iteration i: <code>layerEnd</code> = R(<code>jumps</code>), and <code>farthest</code> is the largest j + <code>nums[j]</code> over the indices j &lt; i. When i reaches <code>layerEnd</code>, all of 0..R(<code>jumps</code>) have been scanned, so <code>farthest</code> = R(<code>jumps</code> + 1); incrementing <code>jumps</code> and setting <code>layerEnd = farthest</code> restores the invariant.</p>
<p><b>Termination.</b> While R(k) &lt; n − 1, the next layer reaches strictly further, otherwise the end would be unreachable. So R(0) &lt; R(1) &lt; … &lt; R(k* − 1) are all at most n − 2, the loop meets each of them and increments <code>jumps</code> k* times. After that <code>layerEnd</code> ≥ n − 1, which the loop never reaches, so it returns exactly k*.</p>`,
  complexity: `<p><b>Time.</b> One pass of n − 1 iterations, each with one <code>Math.max</code> and one comparison: O(n). The BFS it replaces would cost O(n · max jump), because it looks at every jump length from every index.</p>
<p><b>Space.</b> O(1): three ints. The BFS would need a queue and a distance array.</p>`,
  traceNote: `<p>Watch <code>jumps</code> change only in the rows where <code>i</code> equals the old <code>layerEnd</code>. Between those rows, <code>farthest</code> collects the best reach of the current layer, and it becomes the new <code>layerEnd</code>.</p>`,
  wrong: [
    {
      id: "w1", label: "Always taking the longest jump", defect: "greedy",
      code: "class Solution {\n    public int jump(int[] nums) {\n        int jumps = 0, i = 0;\n        while (i < nums.length - 1) {\n            if (nums[i] == 0) return -1;                  // stuck on a zero\n            i += nums[i];                                 // jump as far as possible\n            jumps++;\n        }\n        return jumps;\n    }\n}\n",
      why: `<p>Going as far as possible looks like the way to use few jumps, but the landing matters more than the distance. For [2, 3, 1, 1, 4], jumping 2 lands on a 1 and needs two more jumps, while jumping 1 lands on the 3, which reaches the end at once: 3 jumps instead of 2. The longest jump can even land on a zero that a shorter jump avoids. The layered scan never commits to one landing: it keeps the best reach of every index in the layer.</p>`,
      test: { a: [[2, 3, 1, 1, 4]], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Landing on the biggest value in range", defect: "greedy",
      code: "class Solution {\n    public int jump(int[] nums) {\n        int jumps = 0, i = 0, n = nums.length;\n        while (i < n - 1) {\n            jumps++;\n            if (i + nums[i] >= n - 1) break;              // the end is within one jump\n            int next = i + 1;\n            for (int j = i + 1; j <= i + nums[i]; j++)\n                if (nums[j] > nums[next]) next = j;       // the landing with the strongest jump\n            i = next;\n        }\n        return jumps;\n    }\n}\n",
      why: `<p>This greedy chooses a landing, which is the right shape, but by the wrong key. A big value early in the range can reach less far than a smaller value later: for [3, 3, 1, 2, 0, 0], it lands on index 1 (value 3, reaching index 4) instead of index 3 (value 2, reaching index 5), and needs 3 jumps instead of 2. The key that stays ahead is the reach <code>j + nums[j]</code>, not <code>nums[j]</code>.</p>`,
      test: { a: [[3, 3, 1, 2, 0, 0]], e: 2 }, stress: true
    },
    {
      id: "w3", label: "Scanning the last index too", defect: "off-by-one",
      find: "for (int i = 0; i < nums.length - 1; i++) {",
      replace: "for (int i = 0; i < nums.length; i++) {",
      why: `<p>When a layer ends exactly at the last index, scanning that index closes one more layer and counts a jump that is never made. For [0] the loop closes a layer at index 0 and returns 1 instead of 0; for [1, 1, 1, 1] it returns 4 instead of 3. A jump is only needed from indices before the last one.</p>`,
      test: { a: [[0]], e: 0 }
    }
  ],
  variations: [
    `<p><b>Jump Game (LeetCode 55):</b> only whether the end is reachable. The same farthest reach without the layers.</p>`,
    `<p><b>No guarantee that the end is reachable:</b> if a layer closes with <code>farthest == layerEnd</code> before the end, the reach cannot grow any more; return −1 there.</p>`,
    `<p><b>Video Stitching (LeetCode 1024) and Minimum Number of Taps to Open to Water a Garden (LeetCode 1326):</b> the same layered reach over intervals. Each new clip or tap is the one, among those that start inside the covered part, that reaches farthest.</p>`,
    `<p><b>Jumps with costs:</b> when each landing costs something and you minimise the total cost, as in Frog 1 (AtCoder DP Contest A), the layers no longer decide the answer, and a DP over indices replaces the greedy.</p>`
  ],
  explain: `<p>"The end is guaranteed reachable, so I need the fewest jumps. Modelling indices as nodes, this is a BFS, and the levels have a nice shape: the indices reachable in at most k jumps are a prefix, so each new level is a block of consecutive indices. That means I don't need a queue. I walk through the array keeping farthest, the best i plus nums[i] seen so far, and layerEnd, the end of the current level. When i reaches layerEnd, the whole level has been scanned, so I count a jump and the next level ends at farthest. I stop before the last index, because I never jump from it, and scanning it would count an extra jump when a level ends exactly there. The proof is greedy stays ahead: after k jumps nobody can be beyond the end of the k-th level. It's O(n) time and O(1) space. I'd test one element, jumps of one, a long first jump that's worse than a short one, and a big value that reaches less far than a smaller one."</p>`,
  followups: [
    { q: "What if the end might not be reachable?", a: "When i reaches layerEnd and farthest has not grown past it, no index can extend the reach: return −1. Otherwise continue as before." },
    { q: "How would you print the jumps themselves?", a: "Record, for each layer, the index that produced its farthest reach. Those indices, followed by the last index, are one shortest sequence of landings." }
  ],
  insight: {
    trigger: "The fewest moves to get to the end when each position lets you advance up to some distance.",
    technique: "BFS by layers without a queue: scan the current block of indices, track the best reach, and close the layer when the scan reaches its end.",
    invariant: "0..layerEnd is exactly what jumps jumps can reach; farthest is the best reach from the indices scanned so far.",
    trap: "Always taking the longest jump, choosing the landing by its value instead of its reach, and scanning the last index."
  },
  related: ["P0055", "P0127", "P0763"]
};
