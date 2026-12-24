export default {
  id: "P0055",
  source: "LeetCode 55",
  site: "leetcode",
  num: 55,
  title: "Jump Game",
  url: "https://leetcode.com/problems/jump-game/",
  difficulty: "Medium",
  tier: 2,
  minutes: 20,
  patterns: ["greedy"],
  module: "m21",
  seenInGuide: true,

  contract: `<p>You start at index 0 of an integer array <code>nums</code>. From index i you may jump forward by any number of steps from 1 to <code>nums[i]</code> (a value of 0 means you cannot move from there). Return <code>true</code> if some sequence of jumps reaches the last index, and <code>false</code> otherwise. Overshooting is not a problem: if a jump could go past the end, a shorter jump lands exactly on the last index.</p>`,
  clarify: [
    { q: "Must I land exactly on the last index?", a: "You need to reach it, but any length from 1 to nums[i] is allowed, so if a jump would pass the end, a shorter one lands on it. In practice, reaching the last index or beyond is the same." },
    { q: "Is a one-element array a yes?", a: "Yes. You start on the last index, so no jump is needed, even if the value is 0." },
    { q: "Can I jump backwards?", a: "No, only forwards. (Allowing backward jumps would not change the answer: they only land on indices you can already reach.)" },
    { q: "Do I need the jumps themselves, or the fewest jumps?", a: "Only yes or no here. The fewest jumps is Jump Game II (LeetCode 45)." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 10⁴ · 0 ≤ <code>nums[i]</code> ≤ 10⁵</p>`,
  target: `<p>Trying every sequence of jumps is exponential. Marking every index reachable from each reachable index costs O(n · max jump), up to 10⁴ × 10⁴ = 10⁸ steps once jumps are capped at the end of the array: slow, though often fast enough. One pass with O(1) state is possible and is what interviewers expect. <code>i + nums[i]</code> is at most about 1.1·10⁵, so an int is safe.</p>`,
  handExample: {
    input: "nums = [2, 0, 2, 0, 0, 1]",
    answer: "false",
    accept: ["false", "no"],
    explain: `<p>From index 0 the farthest you can get is index 2. Index 2 reaches index 4 at most, and both index 3 and index 4 hold 0. No reachable index ever gets past index 4, so the last index, 5, is out of reach.</p>`
  },
  six: {
    contract: "Start at index 0; from i jump 1 to nums[i] steps forward; can you reach the last index?",
    constraints: "n ≤ 10⁴, jumps ≤ 10⁵ (sums fit in an int): one O(n) pass.",
    example: "[2, 0, 2, 0, 0, 1] → false: the reach stops at index 4.",
    brute: "Try every jump recursively, or mark every index reachable from each reachable index: O(n · max jump).",
    bottleneck: "Which index you jump to does not need deciding: the reachable indices always form a prefix, so one number, the farthest reachable index, describes them all.",
    invariant: "Every index up to farthest is reachable, and only indices i ≤ farthest may extend it. It breaks if indices beyond farthest are allowed to extend the reach, or if the loop always takes the longest jump."
  },
  hints: {
    h1: `<p>Instead of choosing a route, describe the set of indices you can reach. If you can reach index 7, what can you say about indices 1 to 6?</p>`,
    h2: `<p>The reachable indices always form a prefix 0..R. Walk through the indices in order, keeping R = the farthest index reachable so far; an index can only extend R if it lies inside the prefix, that is, if i ≤ R.</p>`,
    idea: `<p>One pass: <code>farthest = 0</code>; for <code>i</code> from 0 while <code>i &lt;= farthest</code>, set <code>farthest = max(farthest, i + nums[i])</code> and return <code>true</code> as soon as <code>farthest &gt;= n − 1</code>. If the loop ends because i passed farthest, return <code>false</code>.</p>`
  },
  steps: [
    { label: "Describe the reachable set by one number", html: `<p>If index j is reachable, so is every index before it: the jump that reached j started at some i &lt; j and could have stopped anywhere in between. So the reachable indices are 0..R, and the question is whether R ≥ n − 1.</p>` },
    { label: "Walk only over reachable indices", html: `<p>Loop with <code>for (int i = 0; i &lt;= farthest; i++)</code>. The condition is the whole proof obligation: an index is used only after it has been shown to be reachable.</p>` },
    { label: "Extend the reach", html: `<p>From a reachable i you can get to every index up to <code>i + nums[i]</code>, so <code>farthest = Math.max(farthest, i + nums[i])</code>. A zero simply does not extend it.</p>` },
    { label: "Decide", html: `<p>Return <code>true</code> as soon as <code>farthest &gt;= nums.length - 1</code>, which also covers n = 1. If i ever passes <code>farthest</code>, the loop ends and the answer is <code>false</code>: the reach has stopped short of the end.</p>` }
  ],
  correctness: `<p><b>Greedy stays ahead.</b> Write F for the value of <code>farthest</code>. At the top of each iteration with index i: (a) every index in 0..F is reachable, and (b) no jump that starts at an index before i lands beyond F. So whatever sequence of jumps a solver chooses, as long as all of its landings so far are before i, none of them is beyond the greedy's F: the greedy's reach is always at least as far as any strategy's.</p>
<p><b>Initialisation.</b> Before index 0, F = 0: index 0 is where you start, and no index comes before it.</p>
<p><b>Maintenance.</b> The loop only runs while i ≤ F, so i is reachable by (a). From i every index up to i + <code>nums[i]</code> can be reached, so after <code>F = max(F, i + nums[i])</code> part (a) still holds, and part (b) now covers the jumps from i as well.</p>
<p><b>Termination.</b> If F ≥ n − 1, the last index is reachable by (a), so <code>true</code> is right. Otherwise the loop stops with i = F + 1 &lt; n. By (b), no jump from 0..F lands beyond F; every jump sequence starts at 0 and, by induction on its jumps, only ever lands in 0..F. The last index lies beyond F, so <code>false</code> is right.</p>`,
  complexity: `<p><b>Time.</b> Each index is visited at most once, with one <code>Math.max</code> and two comparisons: O(n), at most 10⁴ iterations.</p>
<p><b>Space.</b> O(1): the index and <code>farthest</code>. Nothing is allocated, and the input is not changed.</p>`,
  traceNote: `<p>Watch <code>farthest</code>: the zeros at indices 2 and 3 do not move it, but index 4 lies inside the reach, and its jump of 2 takes the reach to the last index.</p>`,
  wrong: [
    {
      id: "w1", label: "Always taking the longest jump", defect: "greedy",
      code: "class Solution {\n    public boolean canJump(int[] nums) {\n        int i = 0;\n        while (i < nums.length - 1) {\n            if (nums[i] == 0) return false;               // stuck on a zero\n            i += nums[i];                                 // jump as far as possible\n        }\n        return true;\n    }\n}\n",
      why: `<p>Jumping as far as possible feels like the best way to make progress, but the longest jump can land on a zero that a shorter jump avoids. For [2, 2, 0, 0], jumping 2 from index 0 lands on a zero, while jumping 1 reaches index 1, whose 2 reaches the end. The greedy that works does not commit to one landing at all: it keeps the farthest reach over every index it could land on.</p>`,
      test: { a: [[2, 2, 0, 0]], e: true }, stress: true
    },
    {
      id: "w2", label: "Extending the reach from indices that cannot be reached", defect: "invariant",
      find: "for (int i = 0; i <= farthest; i++) {",
      replace: "for (int i = 0; i < nums.length; i++) {",
      why: `<p>With the loop running to the end of the array, a large jump at an index nobody can reach still extends <code>farthest</code>. For [0, 2, 3], you are stuck at index 0, but this version lets index 1 push the reach to 3 and answers <code>true</code>. The invariant says only indices up to <code>farthest</code> are reachable, so only they may extend it.</p>`,
      test: { a: [[0, 2, 3]], e: false }
    },
    {
      id: "w3", label: "Comparing the reach with the length", defect: "off-by-one",
      find: "if (farthest >= nums.length - 1) return true;",
      replace: "if (farthest >= nums.length) return true;",
      why: `<p>The goal is the last <i>index</i>, n − 1, not n. For the one-element array [0] you are already there, but <code>farthest</code> stays 0, which is not at least 1, and the loop ends with <code>false</code>. Every input where the reach ends exactly on the last index fails the same way.</p>`,
      test: { a: [[0]], e: true }
    },
    {
      id: "w4", label: "Trying every jump with plain recursion", defect: "too-slow",
      code: "class Solution {\n    public boolean canJump(int[] nums) {\n        return canReach(nums, 0);\n    }\n\n    private boolean canReach(int[] nums, int i) {\n        if (i >= nums.length - 1) return true;\n        for (int step = nums[i]; step >= 1; step--)       // longest jump first\n            if (canReach(nums, i + step)) return true;\n        return false;\n    }\n}\n",
      why: `<p>The recursion is correct, and on inputs where the end is reachable it often finds a route quickly. When the end cannot be reached, it must try every sequence of jumps before saying no, and it explores the same index again and again. With jumps of 2 everywhere and three zeros before the end, the number of sequences grows like the Fibonacci numbers, far beyond any time limit. Memoising the index would make it O(n · max jump); the single pass needs no search at all.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Jump Game II (LeetCode 45):</b> the end is always reachable, and you want the fewest jumps. The same frontier, counted in layers: each jump extends the reach of the previous layer.</p>`,
    `<p><b>Jump Game III (LeetCode 1306):</b> from i you must jump exactly <code>arr[i]</code> left or right, and the goal is any index holding 0. The reachable set is no longer a prefix, so the farthest-reach trick fails; use BFS or DFS with a visited array.</p>`,
    `<p><b>Partition Labels (LeetCode 763):</b> the same "extend the frontier" loop, where each letter pushes the end of the current part to its last occurrence, and a part ends when i reaches the frontier.</p>`,
    `<p><b>Video Stitching (LeetCode 1024):</b> covering [0, T] with the fewest clips is the same reach greedy over intervals: among clips that start inside the covered part, take the one that reaches farthest.</p>`
  ],
  explain: `<p>"I first asked what the reachable indices look like. If I can reach some index, I can reach every index before it, because the jump that got there could have stopped earlier. So the reachable set is a prefix, and I only need its end: the farthest reachable index. I walk through the array while i is at most farthest, so I only use indices I've already shown to be reachable, and each one extends farthest to the maximum of itself and i plus nums[i]. As soon as farthest reaches the last index I return true, and if i ever passes farthest, nothing beyond it can be reached, so I return false. It's a greedy-stays-ahead argument: no sequence of jumps can get beyond my farthest. O(n) time and O(1) space. I'd test a single zero, a zero right at the start, a long jump that lands on a zero, and a reach that stops one short of the end."</p>`,
  followups: [
    { q: "What if jumps could also go backwards?", a: "Nothing changes. A backward jump from a reachable index lands inside the prefix 0..farthest, which is already reachable, so it never extends the reach." },
    { q: "How would you return an actual sequence of jumps?", a: "Use the layered version from Jump Game II and record, for each layer, which index gave the farthest reach; or keep, for every index, the earliest index that reaches it, and walk back from the end." }
  ],
  insight: {
    trigger: "Can you get from the start to the end when each position lets you advance up to some distance?",
    technique: "One pass keeping the farthest reachable index; visit only indices inside it.",
    invariant: "Every index up to farthest is reachable, and no jump from an index already passed lands beyond it.",
    trap: "Extending the reach from unreachable indices, always taking the longest jump, and comparing with n instead of n − 1."
  },
  related: ["P0045", "P0763", "P0056"]
};
