export default {
  id: "P0437",
  source: "LeetCode 437",
  site: "leetcode",
  num: 437,
  title: "Path Sum III",
  url: "https://leetcode.com/problems/path-sum-iii/",
  difficulty: "Medium",
  tier: 1,
  minutes: 35,
  patterns: ["prefix-sums", "tree-dfs", "hashing"],
  module: "m14",

  contract: `<p>You get the root of a binary tree, possibly empty, and an integer <code>targetSum</code>. Count the paths whose values add up to <code>targetSum</code>. A path here is one or more nodes going strictly <b>downwards</b>, from a node to one of its descendants; it may start anywhere and stop anywhere, not only at the root or at a leaf. Two paths count separately when they use different nodes.</p>`,
  clarify: [
    { q: "Must a path start at the root or end at a leaf?", a: "No. Any downward run of one or more nodes counts, including a single node." },
    { q: "Can a path go up and then down, through a parent?", a: "No. Every step goes from a parent to its child." },
    { q: "Does the empty path count when targetSum is 0?", a: "No. A path has at least one node, so an empty tree gives 0 for every target." },
    { q: "How large can the sums get?", a: "Values are between −10⁹ and 10⁹ and a path can have 1000 nodes, so a sum can reach 10¹². Use long. The count itself is at most 500 500 (all paths of a 1000-node chain), so it fits in an int." }
  ],
  constraints: `<p>0 ≤ number of nodes ≤ 1000 · −10⁹ ≤ <code>Node.val</code> ≤ 10⁹ · −1000 ≤ <code>targetSum</code> ≤ 1000</p>`,
  target: `<p>With n ≤ 1000, starting a walk at every node is O(n·h), about 5·10⁵ steps on a chain, which passes. The answer interviewers look for is O(n): reuse the prefix-sum count from Subarray Sum Equals K along the current root-to-node path. The constraint that matters most is the value range: a sum of 1000 values of 10⁹ is 10¹², and an <code>int</code> stops at about 2.1·10⁹.</p>`,
  handExample: {
    input: "root = [3, 1, 2, 2, null, -1, 1], targetSum = 3",
    answer: "3",
    accept: ["3", "three"],
    explain: `<p>3 has children 1 and 2; that 1 has a left child 2, and the right 2 has children −1 and 1. The paths with sum 3 are the root 3 on its own, 1 → 2 on the left, and 2 → 1 on the right. Paths through the root to any child are too large (4, 5, 6), and 2 → −1 is only 1.</p>`
  },
  six: {
    contract: "Count downward paths of one or more nodes, starting and ending anywhere, whose values add up to targetSum.",
    constraints: "Up to 1000 nodes with values in ±10⁹: sums need long (up to 10¹²); O(n·h) passes, O(n) is the interview answer.",
    example: "[3, 1, 2, 2, null, −1, 1], target 3 → 3: [3], [1, 2] and [2, 1].",
    brute: "Start a walk at every node and go down with a running long sum, counting matches: O(n·h) time, about 5·10⁵ steps for a chain of 1000.",
    bottleneck: "Each walk adds up the same values again. Along one root-to-node path, a downward path ending at the node is a difference of two prefix sums, exactly as in Subarray Sum Equals K.",
    invariant: "When count(node) runs, the map holds exactly the prefix sums of the path from the root to node's parent, plus the empty prefix 0. It breaks if a prefix is not removed when its subtree is finished."
  },
  hints: {
    h1: `<p>Fix the lowest node of a path. The path is then a contiguous piece of the root-to-node path, an array you are walking along. Which earlier problem counts contiguous pieces of an array with a given sum, even with negative numbers?</p>`,
    h2: `<p>Walk down keeping the prefix sum from the root. A path ending at the current node has sum <code>target</code> exactly when some prefix above it equals <code>sum − target</code>. Keep a map from prefix sum to how often it occurs, but only for the path you are on. What must happen to the map when you finish a subtree and move to another branch?</p>`,
    idea: `<p>Depth-first search with a <code>HashMap&lt;Long, Integer&gt;</code> seeded with <code>{0: 1}</code>. At a node: <code>sum = sumAbove + node.val</code> as a <code>long</code>; add <code>map.getOrDefault(sum − target, 0)</code> to the count; then add <code>sum</code> to the map, recurse into both children, and remove <code>sum</code> again on the way out. Query before inserting, as in LeetCode 560.</p>`
  },
  steps: [
    { label: "Look at paths by their lowest node", html: `<p>Every downward path ends at some node v and is a suffix of the root-to-v path. So count, for each node, the suffixes of its root path that have sum <code>target</code>, and add up the counts.</p>` },
    { label: "Turn suffixes into prefix sums", html: `<p>Let P be the prefix sum from the root down to v. The suffix that starts at a node u has sum P minus the prefix sum just above u, so it equals the target exactly when that earlier prefix is <code>P − target</code>. Count those prefixes with a map, seeded with <code>0 → 1</code> for the empty prefix above the root.</p>` },
    { label: "Query, then insert", html: `<p>Look up <code>sum − target</code> before adding the node's own prefix. Otherwise, with target 0, the node's prefix would match itself and count an empty path.</p>` },
    { label: "Undo when leaving a subtree", html: `<p>After both children return, decrement the count for <code>sum</code> (and remove the key at 0). The map must again describe only the path above the node, because the next branch the search visits does not pass through this node.</p>` },
    { label: "Use long sums", html: `<p>The running sum and the map keys are <code>long</code>: 1000 values of 10⁹ reach 10¹², and an <code>int</code> would wrap around and report false matches.</p>` }
  ],
  correctness: `<p><b>Return-value design: state down, count up, shared map restored.</b> The running sum goes down as a parameter, the count comes back up as the return value, and the map is shared state that each call must leave exactly as it found it. That last part is what lets one map serve every branch.</p>
<p><b>Claim.</b> Suppose <code>count(v, s, map)</code> is called where s is the sum of the path from the root to v's parent and the map holds exactly that path's prefix sums (the empty prefix 0, then the sum to each node on it), with multiplicity. Then it returns the number of downward paths with sum <code>target</code> that end in v's subtree, and on return the map is unchanged.</p>
<p><b>Proof by induction on the size of v's subtree.</b> <i>Base case:</i> v is <code>null</code>; the call returns 0 and does not touch the map. <i>Inductive step:</i> <code>sum = s + v.val</code> is the prefix sum from the root to v. A downward path ending at v starts at some node u of the root-to-v path, and its sum is <code>sum</code> minus the prefix sum just above u. Those "just above" prefixes, for u running from the root down to v, are exactly the entries of the map. So the paths ending at v with sum <code>target</code> correspond one to one to map entries equal to <code>sum − target</code>, which is what the lookup counts; doing it before inserting <code>sum</code> excludes the empty path. Inserting <code>sum</code> makes the map hold the prefixes of the root-to-v path, which is the precondition for both children (with s = <code>sum</code>). Their subtrees are smaller, so by the induction hypothesis each returns its count and restores the map, and the final decrement restores the map the caller passed in. Every path ending in v's subtree ends at v or in exactly one child's subtree, so the total is right.</p>
<p><b>Conclusion.</b> The first call has s = 0 and the map <code>{0: 1}</code>, the prefixes of the empty path above the root, so it returns the answer for the whole tree.</p>`,
  complexity: `<p><b>Time:</b> one call per node and per null link. Each non-null call does one <code>getOrDefault</code>, two <code>merge</code>s and sometimes a <code>remove</code> on a <code>HashMap</code>, O(1) on average: O(n) expected in total. The brute force restarts at every node, O(n·h).</p>
<p><b>Space:</b> because prefixes are removed on the way out, the map never holds more than h + 1 entries, the prefixes of the current path: O(h), with boxed <code>Long</code> keys and <code>Integer</code> values, a few dozen bytes per entry. The call stack is O(h) as well: up to 1000 frames for a chain. In a measurement with JDK 21, a default 1 MB thread stack held about 5 800 frames of a method with this signature on a cold run, so even the chain is safe there; the harness's 64 MB stack holds far more.</p>
<p><b>Overflow:</b> the largest possible sum is 1000 · 10⁹ = 10¹², far below <code>Long.MAX_VALUE</code> ≈ 9.2·10¹⁸, and <code>sum − target</code> is computed in <code>long</code> as well.</p>`,
  traceNote: `<p>One row per node, in preorder; "looks for" is <code>sum − target</code>, and "paths ending here" is how many prefixes on the path above have that value. The three matches are at the 3 directly below 5 (5 → 3), at 1 (5 → 2 → 1) and at 11 (−3 → 11). The map is printed with its keys sorted as text, so 7 appears after 18. Watch the map column: when 2 is reached, the prefixes 18, 21 and 16 from the subtree of the first 3 have been removed, and when −3 is reached the map holds only 0, 10 and 7, the prefixes of its own path.</p>`,
  wrong: [
    {
      id: "w1", label: "int prefix sums", defect: "overflow",
      code: "import java.util.*;\n\nclass Solution {\n    public int pathSum(TreeNode root, int targetSum) {\n        Map<Integer, Integer> prefixCount = new HashMap<>();\n        prefixCount.put(0, 1);\n        return count(root, 0, targetSum, prefixCount);\n    }\n\n    private int count(TreeNode node, int sumAbove, int target, Map<Integer, Integer> prefixCount) {\n        if (node == null) return 0;\n        int sum = sumAbove + node.val;                     // int: wraps around past 2^31 - 1\n        int paths = prefixCount.getOrDefault(sum - target, 0);\n        prefixCount.merge(sum, 1, Integer::sum);\n        paths += count(node.left, sum, target, prefixCount);\n        paths += count(node.right, sum, target, prefixCount);\n        if (prefixCount.merge(sum, -1, Integer::sum) == 0) prefixCount.remove(sum);\n        return paths;\n    }\n}\n",
      why: `<p>An <code>int</code> sum wraps around modulo 2³², so two prefixes that differ by exactly 2³² look equal. In the chain 10⁹, 10⁹, 10⁹, 10⁹, 294 967 296 the whole path sums to 4 294 967 296 = 2³², which wraps to 0, so with target 0 this version counts the whole chain as a match. Every value is positive, so the answer is 0. Use <code>long</code> for the sum, the map keys and <code>sum − target</code>.</p>`,
      test: { a: [[1000000000, 1000000000, null, 1000000000, null, 1000000000, null, 294967296], 0], e: 0 }
    },
    {
      id: "w2", label: "Never removing a prefix", defect: "state-leak",
      find: "        if (prefixCount.merge(sum, -1, Integer::sum) == 0) prefixCount.remove(sum);   // leaving: undo\n",
      replace: "",
      why: `<p>Without the undo, prefixes from a finished branch stay in the map and match nodes in another branch, as if a path could jump from a left subtree into a right one. On <code>[1, 2, 3]</code> with target 1 the only path is the root alone; but when the search reaches 3 (prefix 4) it finds the left child's prefix 3, 4 − 1 = 3, and counts a path that does not exist: 2 instead of 1. The map must hold only the current path.</p>`,
      test: { a: [[1, 2, 3], 1], e: 1 }, stress: true
    },
    {
      id: "w3", label: "Inserting the prefix before the lookup", defect: "update-order",
      find: "        int paths = prefixCount.getOrDefault(sum - target, 0);     // paths that end at node\n        prefixCount.merge(sum, 1, Integer::sum);                   // node's prefix, visible below it",
      replace: "        prefixCount.merge(sum, 1, Integer::sum);                   // inserted too early\n        int paths = prefixCount.getOrDefault(sum - target, 0);",
      why: `<p>The same bug as in Subarray Sum Equals K. With target 0, the lookup for <code>sum − 0</code> finds the prefix just inserted, which stands for the empty path below the node, so every node counts one extra path. On <code>[1]</code> with target 0 the answer is 0, but this version returns 1.</p>`,
      test: { a: [[1], 0], e: 0 }
    },
    {
      id: "w4", label: "Counting only paths that start at the root", defect: "contract",
      code: "class Solution {\n    public int pathSum(TreeNode root, int targetSum) {\n        return fromRoot(root, 0L, targetSum);           // every path starts at the root\n    }\n\n    private int fromRoot(TreeNode node, long sum, int target) {\n        if (node == null) return 0;\n        sum += node.val;\n        return (sum == target ? 1 : 0) + fromRoot(node.left, sum, target) + fromRoot(node.right, sum, target);\n    }\n}\n",
      why: `<p>This counts the paths that begin at the root, which is the shape of Path Sum II, not this problem. Paths may start at any node. On <code>[1, 2]</code> with target 2 the path is the single node 2, which this version never considers: it returns 0 instead of 1. Either restart this walk at every node (the O(n·h) brute force) or count suffixes with prefix sums.</p>`,
      test: { a: [[1, 2], 2], e: 1 }
    }
  ],
  variations: [
    `<p><b>Subarray Sum Equals K (LeetCode 560):</b> the same counting on an array. The tree adds one step, the undo, because the "array" (the current root path) shrinks when the search goes back up and switches branches.</p>`,
    `<p><b>Path Sum (LeetCode 112) and Path Sum II (LeetCode 113):</b> paths from the root to a leaf only. Passing the remaining sum down is enough, with no map; 113 also keeps the current path in a list and copies it at matching leaves.</p>`,
    `<p><b>Binary Tree Maximum Path Sum (LeetCode 124):</b> paths may bend at a node and the question asks for the largest sum, not a count, so a post-order "best arm" with a global answer replaces the prefix map.</p>`,
    `<p><b>Paths in any direction:</b> if a path could go up and then down, it would no longer be a suffix of one root path, and the prefix trick does not apply. That version needs heavier tools, such as centroid decomposition.</p>`
  ],
  explain: `<p>"A downward path ends at some node, and then it's a contiguous piece of the path from the root to that node. So for each node I need the number of suffixes of its root path with the target sum, which is Subarray Sum Equals K on the root path. I walk down keeping the prefix sum from the root as a long, because a thousand values of a billion don't fit in an int. I keep a HashMap from prefix sum to count, seeded with zero for the empty prefix. At each node I first add the count of sum minus target, those are the paths ending here, and only then insert the node's own prefix, so target zero doesn't count an empty path. Then I recurse into both children, and on the way out I remove the node's prefix again, because the map must describe only the current path; otherwise a prefix from one branch would pair with a node in another. By induction each call returns its subtree's count and leaves the map as it found it. It's O(n) expected time, and O(h) for both the map and the stack. I'd test target zero, a path that doesn't start at the root, two branches, and huge values that overflow an int."</p>`,
  followups: [
    { q: "Why not keep one map of every prefix sum seen anywhere in the tree?", a: "Because a prefix from another branch is not an ancestor of the current node, and a path cannot jump between branches. The difference of two prefixes is a real path only when one node is an ancestor of the other, so the map must hold exactly the current root path: add on entry, remove on exit." },
    { q: "How would you list the paths instead of counting them?", a: "Keep the current root path in an ArrayList and map each prefix sum to the list of depths where it occurs; at a node, every depth d in the list for sum − target gives the path from depth d + 1 down to here. The output can have Θ(n²) paths (a chain of zeros has 500 500), so no method beats the output size." }
  ],
  insight: {
    trigger: "Count downward paths with an exact sum in a tree, with negative values allowed (so no window can work).",
    technique: "Prefix sums along the current root path in a HashMap<Long, Integer>, with backtracking: add on entry, remove on exit.",
    invariant: "The map holds exactly the prefix sums of the path above the current node; query before inserting.",
    trap: "int sums (10¹² does not fit), forgetting the undo, inserting before the lookup, and counting only paths from the root."
  },
  related: ["P0560", "P0112", "P0113", "P0124"]
};
