export default {
  id: "P0105",
  source: "LeetCode 105",
  site: "leetcode",
  num: 105,
  title: "Construct Binary Tree from Preorder and Inorder Traversal",
  url: "https://leetcode.com/problems/construct-binary-tree-from-preorder-and-inorder-traversal/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["tree-dfs", "divide-conquer", "hashing"],
  module: "m14",

  contract: `<p>You get two integer arrays of the same length: <code>preorder</code> (each node before its left subtree, then its right subtree) and <code>inorder</code> (left subtree, node, right subtree) of one binary tree whose values are all <b>distinct</b>. Rebuild that tree and return its root. With distinct values exactly one tree fits both arrays, so the answer is unique; the tests compare it as a level-order array.</p>`,
  clarify: [
    { q: "Are the values distinct?", a: "Yes, and the method relies on it: each value names one node, so its position in the in-order array is unambiguous. With repeats, preorder [1, 1] and in-order [1, 1] fit both a left child and a right child." },
    { q: "Are the two arrays guaranteed to come from one tree?", a: "Yes. They have the same values, and there is no need to detect an inconsistent pair." },
    { q: "Can a node have only one child?", a: "Yes, any shape is possible, including a chain of 3000 nodes, so a recursive solution may be 3000 calls deep." },
    { q: "May I change the input arrays?", a: "There is no need to: index ranges into the original arrays replace copies." }
  ],
  constraints: `<p>1 ≤ <code>preorder.length</code> ≤ 3000 · <code>inorder.length == preorder.length</code> · −3000 ≤ values ≤ 3000 · all values distinct · both arrays are traversals of the same tree</p>`,
  target: `<p>n ≤ 3000 is small: even the O(n²) textbook version, which scans for each root and copies sub-arrays, does only a few million steps on a chain. The answer an interviewer wants is O(n) time: a hash map gives each root's in-order position in O(1), and index ranges with a shared preorder cursor replace the copies. Recursion depth equals the height, up to 3000.</p>`,
  handExample: {
    input: "preorder = [5, 2, 1, 4, 8, 9], inorder = [1, 2, 4, 5, 8, 9]",
    answer: "[5, 2, 8, 1, 4, null, 9]",
    accept: ["[5, 2, 8, 1, 4, null, 9]", "[5,2,8,1,4,null,9]"],
    explain: `<p>preorder[0] = 5 is the root. In the in-order array, 5 has [1, 2, 4] on its left and [8, 9] on its right, so the next three preorder values, 2, 1, 4, are the left subtree, and 8, 9 the right one. In the left part, 2 is the root with 1 on its left and 4 on its right. In the right part, 8 is the root and 9 lies to its right. Level by level: 5; 2, 8; then 1, 4, a missing left child of 8, and 9.</p>`
  },
  six: {
    contract: "Rebuild the unique tree whose preorder and in-order traversals are the two arrays (distinct values) and return its root.",
    constraints: "Up to 3000 nodes: O(n) with an index map is the target; the recursion is as deep as the tree, up to 3000.",
    example: "preorder [5, 2, 1, 4, 8, 9], inorder [1, 2, 4, 5, 8, 9] → [5, 2, 8, 1, 4, null, 9].",
    brute: "Take preorder[0] as the root, find it in the in-order array by a linear scan, copy the four sub-arrays and recurse: O(n²) time and copying in the worst case, a chain.",
    bottleneck: "The scan for each root and the copies. A HashMap from value to in-order position finds the split in O(1), and index ranges with one shared preorder cursor make the copies unnecessary.",
    invariant: "build(lo, hi) starts with preorder[next] = the root of the subtree whose in-order is inorder[lo..hi], and returns with next just past that subtree's preorder block. It breaks if the right subtree is built before the left."
  },
  hints: {
    h1: `<p>Which of the two arrays tells you the root of the whole tree straight away? Once you know the root, what does the other array tell you about every remaining value?</p>`,
    h2: `<p>preorder[0] is the root. Its position in the in-order array splits the other values into the left subtree and the right subtree, and the size of the left part tells you how the rest of the preorder array divides. What would you have to look up at every node, and how can you make that lookup O(1)?</p>`,
    idea: `<p>Map each value to its in-order index. Recurse on an in-order range <code>[lo, hi]</code> with a cursor <code>next</code> into preorder shared by all calls: the root is <code>preorder[next++]</code>, its in-order index <code>mid</code> splits the range, then build <code>[lo, mid − 1]</code> as the left subtree <i>before</i> <code>[mid + 1, hi]</code> as the right one, because preorder lists the whole left subtree first. An empty range returns <code>null</code>.</p>`
  },
  steps: [
    { label: "Read the root from preorder", html: `<p>Preorder is the root, then the left subtree's preorder, then the right subtree's. So the first unused preorder value is always the root of the subtree being built.</p>` },
    { label: "Split with in-order", html: `<p>In-order is the left subtree, the root, the right subtree. The root's position <code>mid</code> in the range <code>[lo, hi]</code> splits it: <code>[lo, mid − 1]</code> is the left subtree (<code>mid − lo</code> values) and <code>[mid + 1, hi]</code> the right one.</p>` },
    { label: "Index the in-order positions once", html: `<p>Fill a <code>HashMap&lt;Integer, Integer&gt;</code> from value to in-order index before recursing, so every split is one <code>get</code> instead of a scan.</p>` },
    { label: "Recurse on ranges with one cursor", html: `<p>Keep <code>next</code> in a field so every call sees what the others consumed. A call takes <code>preorder[next++]</code>, then builds the left range and only then the right range: the left call consumes exactly the left subtree's <code>mid − lo</code> preorder values, which leaves <code>next</code> on the right subtree's root.</p>` },
    { label: "Stop at an empty range", html: `<p>When <code>lo &gt; hi</code> the range holds no values, so the subtree is empty: return <code>null</code> without touching the cursor.</p>` }
  ],
  correctness: `<p><b>Return-value design.</b> Each call returns the root of the subtree it built, and the parent links it in (<code>root.left = build(...)</code>). The call also has an effect the parent relies on: it advances the shared cursor past exactly its own subtree. Both facts go into the claim.</p>
<p><b>Claim.</b> Suppose <code>build(lo, hi)</code> is called when <code>inorder[lo..hi]</code> is the in-order traversal of a subtree S of the answer and the preorder values from <code>next</code> onwards begin with S's preorder traversal. Then it returns S and leaves <code>next</code> advanced by exactly <code>hi − lo + 1</code>, the size of S.</p>
<p><b>Proof by induction on the size of the range.</b> <i>Base case:</i> an empty range means S is empty; the call returns <code>null</code> and leaves <code>next</code> alone. <i>Inductive step:</i> S's preorder starts with its root r, so <code>preorder[next]</code> is r. The values are distinct, so <code>mid</code>, r's in-order index, is unique and lies in <code>[lo, hi]</code>. Since in-order of S is in-order(left), r, in-order(right), the range <code>[lo, mid − 1]</code> is the left subtree's in-order and <code>[mid + 1, hi]</code> the right one's. Since preorder of S is r, preorder(left), preorder(right), after <code>next++</code> the cursor stands at the left subtree's preorder, so the left call meets the precondition. Its range is smaller, so by the induction hypothesis it returns the left subtree and advances <code>next</code> by <code>mid − lo</code>, which puts it at the start of the right subtree's preorder: the right call meets the precondition too, and returns the right subtree. In total <code>next</code> moves 1 + (mid − lo) + (hi − mid) = hi − lo + 1.</p>
<p><b>Conclusion.</b> The first call, <code>build(0, n − 1)</code> with <code>next = 0</code>, meets the precondition for the whole tree, so it returns the whole tree. The same argument shows why the answer is unique: at every step the root and the split were forced.</p>`,
  complexity: `<p><b>Time:</b> filling the map is n <code>put</code>s, O(1) on average each. Every node is created by exactly one non-empty call, which does one <code>get</code> (O(1) on average) and O(1) other work; there are also n + 1 calls on empty ranges. Total O(n) expected. The textbook version is O(n²) in the worst case: a linear scan per root, plus array copies whose total length is O(n²) on a chain.</p>
<p><b>Space:</b> O(n) for the map (boxed <code>Integer</code> keys and values, a few dozen bytes per entry) and O(n) for the tree itself. The call stack holds one frame per level of the subtree being built, O(h): about 12 frames for a balanced tree of 3000 nodes and 3000 for a chain. In a measurement with JDK 21, a default 1 MB thread stack held about 7 900 frames of a recursive method with a similar signature on a cold run, so even the chain fits there; the harness's 64 MB thread stack holds far more.</p>`,
  traceNote: `<p>One row per node, in preorder: each call takes the next preorder value as its root. The third column is the in-order range the call owns; the root's position splits it into the two parts in the last columns. A non-empty left part becomes the range of the very next row, and the right part follows once the left subtree is finished: after 9, the next row is 20 with the range [15, 20, 7]. Empty parts produce no row; they are the <code>null</code> children.</p>`,
  wrong: [
    {
      id: "w1", label: "Building the right subtree first", defect: "update-order",
      find: "        root.left = build(lo, mid - 1);                // the left subtree's preorder comes next,\n        root.right = build(mid + 1, hi);               // then the right subtree's",
      replace: "        root.right = build(mid + 1, hi);               // takes preorder values that belong on the left\n        root.left = build(lo, mid - 1);",
      why: `<p>With a shared cursor, the order of the two calls decides which preorder values each one consumes. Preorder lists the left subtree before the right one, so the right call now starts at the left subtree's root. On preorder <code>[2, 1, 3]</code> and in-order <code>[1, 2, 3]</code>, the right side of 2 takes 1 as its root, splits the range wrongly, and the calls run past the end of preorder with an <code>ArrayIndexOutOfBoundsException</code>. (Building right before left is correct only when you read postorder from the end.)</p>`,
      test: { a: [[2, 1, 3], [1, 2, 3]], e: [2, 1, 3] }, stress: true
    },
    {
      id: "w2", label: "Left-subtree size measured from index 0", defect: "off-by-one",
      code: "import java.util.*;\n\nclass Solution {\n    private final Map<Integer, Integer> inorderIndex = new HashMap<>();\n\n    public TreeNode buildTree(int[] preorder, int[] inorder) {\n        for (int i = 0; i < inorder.length; i++) inorderIndex.put(inorder[i], i);\n        return build(preorder, 0, preorder.length - 1, 0, inorder.length - 1);\n    }\n\n    private TreeNode build(int[] pre, int preLo, int preHi, int inLo, int inHi) {\n        if (preLo > preHi || inLo > inHi) return null;\n        TreeNode root = new TreeNode(pre[preLo]);\n        int mid = inorderIndex.get(root.val);\n        int leftSize = mid;                            // should be mid - inLo\n        root.left = build(pre, preLo + 1, preLo + leftSize, inLo, mid - 1);\n        root.right = build(pre, preLo + leftSize + 1, preHi, mid + 1, inHi);\n        return root;\n    }\n}\n",
      why: `<p>This version passes four indices instead of using a cursor. <code>mid</code> is a position in the whole in-order array, but the left part of the current range has <code>mid − inLo</code> values. Using <code>mid</code> is right only while <code>inLo = 0</code>, that is, along the leftmost path, so the bug hides in small left-leaning tests. On the right chain preorder <code>[1, 2, 3]</code>, in-order <code>[1, 2, 3]</code>, node 2 thinks its left part holds one value, hands 3 to the left side, where the in-order range is empty, and 3 silently disappears: <code>[1, null, 2]</code>.</p>`,
      test: { a: [[1, 2, 3], [1, 2, 3]], e: [1, null, 2, null, 3] }
    },
    {
      id: "w3", label: "Passing the preorder index by value", defect: "recursion",
      code: "import java.util.*;\n\nclass Solution {\n    private int[] preorder;\n    private final Map<Integer, Integer> inorderIndex = new HashMap<>();\n\n    public TreeNode buildTree(int[] preorder, int[] inorder) {\n        this.preorder = preorder;\n        for (int i = 0; i < inorder.length; i++) inorderIndex.put(inorder[i], i);\n        return build(0, inorder.length - 1, 0);\n    }\n\n    // next is a copy: whatever the left call consumes, the right call never sees\n    private TreeNode build(int lo, int hi, int next) {\n        if (lo > hi) return null;\n        TreeNode root = new TreeNode(preorder[next]);\n        int mid = inorderIndex.get(root.val);\n        root.left = build(lo, mid - 1, next + 1);\n        root.right = build(mid + 1, hi, next + 1);\n        return root;\n    }\n}\n",
      why: `<p>Java passes an <code>int</code> by value, so the left call's progress through preorder is lost and the right call also starts at <code>next + 1</code>, the left subtree's root. On preorder <code>[2, 1, 3]</code> and in-order <code>[1, 2, 3]</code>, the right side of 2 again takes 1, and the calls run off the end of preorder with an <code>ArrayIndexOutOfBoundsException</code>. Either share the cursor (a field), return it, or compute the right start as <code>next + 1 + (mid − lo)</code>.</p>`,
      test: { a: [[2, 1, 3], [1, 2, 3]], e: [2, 1, 3] }
    }
  ],
  variations: [
    `<p><b>Construct Binary Tree from Inorder and Postorder Traversal (LeetCode 106):</b> the root is the <i>last</i> postorder value. Read postorder from the end, and build the right subtree before the left, because reversed postorder is root, right, left.</p>`,
    `<p><b>Construct Binary Search Tree from Preorder Traversal (LeetCode 1008):</b> a search tree's in-order is just the sorted values, so preorder alone is enough. Build with value bounds and a cursor: a call takes the next value only if it fits its bounds, which is O(n) with no map.</p>`,
    `<p><b>Convert Sorted Array to Binary Search Tree (LeetCode 108):</b> the reverse direction with a free choice of root: take the middle of the range as the root, <code>lo + (hi − lo) / 2</code>, so the result is balanced.</p>`,
    `<p><b>Serialize and Deserialize Binary Tree (LeetCode 297):</b> preorder with a marker for every missing child is enough on its own; the markers say where each subtree ends, which is the job the in-order split does here.</p>`
  ],
  explain: `<p>"Preorder gives me the root first, and in-order tells me what's on each side of it, because everything left of the root in the in-order array is in its left subtree. So I recurse on an in-order range. Since the values are distinct, I first build a hash map from each value to its in-order index, so finding the split is O(1). I keep one cursor into preorder as a field. A call on the range lo to hi takes preorder at the cursor as its root, moves the cursor, looks up its index mid, then builds the left range lo to mid minus one, and only after that the right range. The order matters: preorder lists the whole left subtree before the right one, so when the left call returns, the cursor sits exactly on the right subtree's root. An empty range returns null. By induction on the range size, each call returns its subtree and moves the cursor past exactly that many values. It's O(n) time, O(n) for the map, and the recursion is as deep as the tree, three thousand at most here. I'd test a single node, a left chain, a right chain, and a right subtree that has a left child."</p>`,
  followups: [
    { q: "What changes if values can repeat?", a: "The tree is no longer determined by the two arrays: preorder [1, 1] with in-order [1, 1] fits both a left child and a right child. You need more information, such as markers for missing children (as in serialisation) or node identities instead of values." },
    { q: "Can you do it without the hash map?", a: "Yes, with a stop value. Keep a preorder cursor and an in-order cursor; build(stop) returns null when inorder[i] equals stop; otherwise it takes the next preorder value as the root, builds its left subtree with stop = root.val, skips the root in in-order (i++), and builds the right subtree with the caller's stop. O(n) time, O(h) stack and no map." }
  ],
  insight: {
    trigger: "Rebuild a tree from two traversals, or any structure where the first element is the root and the rest splits into two parts.",
    technique: "Preorder supplies the root; a value-to-index map into in-order supplies the split; recurse on index ranges with one shared preorder cursor.",
    invariant: "build(lo, hi) starts with preorder[next] = the root of the subtree whose in-order is inorder[lo..hi] and returns with next just past that subtree.",
    trap: "Building the right side first, a left size of mid instead of mid − lo, and a cursor passed by value."
  },
  related: ["P0297", "P0094", "P0108", "P0114"]
};
