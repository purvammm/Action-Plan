export default {
  id: "RS15",
  source: "Rail Saathi original",
  site: "original",
  title: "Zones Above Their Subtree",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["tree-dfs", "recursion"],
  module: "m17",

  statement: `<p>Rail Saathi splits its network into zones for accounting. Every zone except the head zone reports to exactly one parent zone, and at most two zones report directly to any zone, so the zones form a binary tree with the head zone at the root. Yesterday's revenue of every zone is known in rupees; it is negative when the zone ran at a loss.</p>
<p>A zone <b>stands above its subtree</b> when its revenue is strictly greater than the revenue of every zone below it: the zones reporting to it, the zones reporting to those, and so on down. A zone with nothing below it stands above its subtree automatically. How many zones stand above their subtree?</p>
<p><b>Input.</b> The root of the tree, <code>root</code>, a <code>TreeNode</code> whose <code>val</code> is the zone's revenue. The tests write a tree in level order with <code>null</code> for a missing child, as LeetCode does: <code>[5, 9, 3, 2, 7]</code> is the head zone 5 with zones 9 and 3 under it, and zones 2 and 7 under zone 9.</p>
<p><b>Output.</b> The number of zones whose revenue is strictly greater than every revenue below them. An empty network (<code>root = null</code>) has no zones, so the answer is 0.</p>
<p><b>Constraints.</b> 0 ≤ number of zones ≤ 10⁵ · −10⁹ ≤ revenue ≤ 10⁹ · the tree can have any shape, including a single chain 10⁵ zones deep.</p>
<p><b>Method.</b> <code>public int countZonesAboveSubtree(TreeNode root)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "root = [5, 9, 3, 2, 7]", output: "4", explain: `<p>Zones 2, 7 and 3 have nothing below them, so they count. Zone 9 has zones 2 and 7 below it and beats both, so it counts. The head zone earns 5 but has zone 9 below it, so it does not.</p>` },
    { input: "root = [-3, -5, -1]", output: "2", explain: `<p>The two loss-making zones at the bottom count, because nothing is below them. The head zone's −3 is less than the −1 below it. Negative revenues compare like any other numbers.</p>` },
    { input: "root = [4, 4]", output: "1", explain: `<p>The lower zone counts. The head zone's 4 is not <i>strictly</i> greater than the 4 below it, so it does not.</p>` }
  ],

  contract: `<p>You get the root of a binary tree whose values are revenues (they may be negative). Count the nodes whose value is strictly greater than the value of every node in their subtree below them, at any depth, not only their children. A leaf always counts, because nothing is below it. An empty tree gives 0.</p>`,
  clarify: [
    { q: "Does \"below\" mean only the zones directly under a zone?", a: "No: every zone in its subtree, at any depth. A zone can beat both of its children and still lose to a grandchild, as in [5, 3, null, 8], where only zone 8 counts." },
    { q: "Do ties count?", a: "No. The revenue must be strictly greater, so a zone that earns the same as some zone below it does not count." },
    { q: "Do zones with nothing below them count?", a: "Yes, every leaf counts, so the answer is at least the number of leaves (and 0 only for an empty tree)." },
    { q: "How large and how small can the revenues be?", a: "From −10⁹ to 10⁹. They fit in an int, and negative values are normal. Integer.MIN_VALUE, about −2.1·10⁹, is below every possible revenue, so it can stand for \"nothing below\"; 0 cannot, because a zone with a loss does not beat 0." },
    { q: "How deep can the tree be?", a: "Up to 10⁵ levels, for a chain, so a recursive solution may be 10⁵ calls deep." }
  ],
  constraints: `<p>0 ≤ number of zones ≤ 10⁵ · −10⁹ ≤ <code>TreeNode.val</code> ≤ 10⁹ · any shape</p>`,
  target: `<p>n = 10⁵, so O(n) or O(n log n). Comparing each zone with every zone below it costs the sum of all subtree sizes, which is O(n·h) for height h: on a chain that is about n²/2 = 5·10⁹ comparisons, far too slow. The target is one pass that visits each zone once and computes each subtree's best revenue once.</p>`,
  handExample: {
    input: "root = [6, 2, 8, 1, null, 7]",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>Zone 6 has zones 2 and 8 under it; zone 1 is under 2, and zone 7 is under 8. Zones 1 and 7 have nothing below them. Zone 2 beats the 1 below it, and zone 8 beats the 7 below it. The head zone earns 6 but has 8 below it, so it does not count: 4 zones in all.</p>`
  },
  six: {
    contract: "Count the zones whose revenue is strictly greater than every revenue anywhere below them; leaves count; an empty tree gives 0.",
    constraints: "Up to 10⁵ zones in any shape, revenues within ±10⁹: O(n) time, and a recursive pass can be 10⁵ calls deep.",
    example: "[5, 9, 3, 2, 7] → 4 (zones 2, 7, 3 and 9; the head zone loses to 9).",
    brute: "For every zone, walk its whole subtree and compare: O(n·h) time, about n²/2 = 5·10⁹ steps on a chain.",
    bottleneck: "Every ancestor walks the same subtrees again. A zone needs only one number from each child: the best revenue anywhere in that child's subtree.",
    invariant: "maxOf(v) returns the largest revenue in v's subtree, v included, and when it returns, every qualifying zone in that subtree has been counted. It breaks if an empty subtree returns 0 (a leaf with a loss stops counting) or if a call returns its own revenue instead of its subtree's best."
  },
  hints: {
    h1: `<p>Whether a zone counts depends on a single number about the zones below it. Which number? Could a zone learn it from the zones directly under it, without looking at everything further down?</p>`,
    h2: `<p>Let a call on a zone <i>return</i> the largest revenue in that zone's subtree, the zone itself included. Then a parent knows the best revenue below it from its two children's answers alone. What must the call return for an empty subtree, given that revenues can be negative?</p>`,
    idea: `<p>One post-order pass. <code>maxOf(null)</code> returns <code>Integer.MIN_VALUE</code>. For a zone: <code>below = Math.max(maxOf(left), maxOf(right))</code>; if <code>val &gt; below</code>, add one to a counter; return <code>Math.max(val, below)</code>. The answer is the counter after <code>maxOf(root)</code>.</p>`
  },
  steps: [
    { label: "Decide what a call returns", html: `<p>A zone must beat everything below it, so from each child it needs the best revenue in that child's <i>whole</i> subtree, not just the child's own revenue. So <code>maxOf(node)</code> returns the largest revenue in <code>node</code>'s subtree, <code>node</code> included. This is the return-value design: the value a parent needs from a child, not the answer to the whole problem.</p>` },
    { label: "Choose the value for an empty subtree", html: `<p>An empty subtree must lose to every revenue, so it returns a value below all of them. Revenues are at least −10⁹, so <code>Integer.MIN_VALUE</code> works and a leaf counts automatically. Returning 0 would make every leaf with a loss fail to count.</p>` },
    { label: "Combine the children, then decide", html: `<p>Call both children first: <code>below = Math.max(maxOf(node.left), maxOf(node.right))</code> is the best revenue anywhere under <code>node</code>. If <code>node.val &gt; below</code>, strictly, the zone stands above its subtree and the counter goes up.</p>` },
    { label: "Hand the subtree's best to the parent", html: `<p>Return <code>Math.max(node.val, below)</code>: the parent compares against the best of this whole subtree, which may be this zone or something deeper.</p>` },
    { label: "Reset, run, read the count", html: `<p>Set <code>count = 0</code> at the start of the public method (the field outlives one call), run <code>maxOf(root)</code> and return <code>count</code>. An empty tree returns at once with 0.</p>` }
  ],
  correctness: `<p><b>Claim.</b> For every subtree T with root v, <code>maxOf(v)</code> returns the largest revenue in T (<code>Integer.MIN_VALUE</code> when T is empty), and during the call <code>count</code> grows by exactly the number of zones in T that stand above their subtree.</p>
<p><b>Proof by induction on the number of zones in T.</b> <i>Base case:</i> T is empty. The call returns <code>Integer.MIN_VALUE</code> and leaves <code>count</code> unchanged, and an empty T has no zones to count. <i>Inductive step:</i> T has root v. Both subtrees are smaller, so by the induction hypothesis the two calls return their largest revenues L and R and count exactly the qualifying zones inside them. The zones below v are exactly the zones of the two subtrees, so <code>below = max(L, R)</code> is the largest revenue below v, or <code>Integer.MIN_VALUE</code> when v is a leaf. Now v stands above its subtree if and only if its revenue beats every revenue below it, which holds if and only if <code>v.val &gt; below</code>; for a leaf this is always true, because every revenue is at least −10⁹ &gt; <code>Integer.MIN_VALUE</code>. So <code>count</code> grows by one for v exactly when v qualifies. Finally, the largest revenue in T is the larger of v's own revenue and the best below it, which is what the call returns.</p>
<p><b>No zone is counted twice or missed.</b> Whether a zone qualifies depends only on its own subtree, and each zone is decided exactly once, in its own call. So after <code>maxOf(root)</code>, <code>count</code> is the answer.</p>`,
  complexity: `<p><b>Time:</b> <code>maxOf</code> runs once for each of the n zones and once for each of the n + 1 empty child links, and each call does O(1) work besides its two recursive calls: O(n). The brute force walks every subtree once per ancestor, O(n·h), about 5·10⁹ steps on the chain of 10⁵ zones.</p>
<p><b>Space:</b> O(1) besides the call stack, which holds one frame per zone on the current path: O(h), about 17 frames for a balanced tree of 10⁵ zones and 10⁵ frames for a chain. In a measurement with JDK 21, a thread with a 1 MB stack overflowed after about 13 700 calls of this method on the chain, and one with 512 KB after about 4000. The harness runs your method on a thread with a 64 MB stack, which holds the whole chain; elsewhere, use an explicit stack or a bigger thread stack for trees this deep.</p>`,
  traceNote: `<p>Rows appear in post-order: a zone's row comes after the rows of the zones below it, because it needs their best revenue first. "best below" is <i>none</i> for a leaf. Zone 9 counts because 9 &gt; 7. The head zone compares its 5 with 9, the best of its whole subtree, which reached it through zone 9's return value.</p>`,
  wrong: [
    {
      id: "w1", label: "An empty subtree that returns 0", defect: "edge-case",
      find: "        if (node == null) return Integer.MIN_VALUE;        // nothing below: any revenue beats it",
      replace: "        if (node == null) return 0;                        // \"nothing below\" as 0",
      why: `<p>The value for an empty subtree has to lose to every possible revenue. With 0, a leaf with a loss compares −5 &gt; 0, which is false, so it stops counting, and a zone above loss-making zones can also be judged wrongly. The bug passes every test with positive revenues, which is why a single negative leaf is the separating test.</p>`,
      test: { a: [[-5]], e: 1 }, stress: true
    },
    {
      id: "w2", label: "Returning the zone's own revenue", defect: "recursion",
      find: "        return Math.max(node.val, below);                  // the parent needs the whole subtree's best",
      replace: "        return node.val;                                   // only this zone's revenue",
      why: `<p>The return value is what the parent learns about a child's subtree. If a call returns only its own revenue, a parent compares itself with its children and never with anything deeper. In [5, 3, null, 8] the head zone beats its child 3, so it is counted, although zone 8 two levels down earns more: the answer becomes 2 instead of 1.</p>`,
      test: { a: [[5, 3, null, 8]], e: 1 }
    },
    {
      id: "w3", label: "Counting ties", defect: "contract",
      find: "        if (node.val > below) count++;                     // strictly greater; a leaf always counts",
      replace: "        if (node.val >= below) count++;                    // ties counted too",
      why: `<p>The contract says strictly greater. With <code>&gt;=</code>, a zone that only matches the best revenue below it is counted: in [4, 4] both zones count and the answer is 2 instead of 1.</p>`,
      test: { a: [[4, 4]], e: 1 }
    },
    {
      id: "w4", label: "Recomputing each subtree's best from scratch", defect: "too-slow",
      code: "class Solution {\n    public int countZonesAboveSubtree(TreeNode root) {\n        if (root == null) return 0;\n        int below = Math.max(best(root.left), best(root.right));     // a fresh walk of both subtrees\n        return (root.val > below ? 1 : 0) + countZonesAboveSubtree(root.left) + countZonesAboveSubtree(root.right);\n    }\n\n    private int best(TreeNode node) {\n        if (node == null) return Integer.MIN_VALUE;\n        return Math.max(node.val, Math.max(best(node.left), best(node.right)));\n    }\n}\n",
      why: `<p>This version is correct, but every zone walks its whole subtree again to find the best revenue below it, so a zone at depth d is visited by all d of its ancestors' walks. On the chain of 10⁵ zones that is about n²/2 = 5·10⁹ visits. Returning the maximum from the same pass that counts makes each zone's work O(1).</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Count Good Nodes in Binary Tree (LeetCode 1448):</b> the mirror image. A node is good when no node on the path <i>above</i> it is larger, so the best value travels down as a parameter instead of up as a return value.</p>`,
    `<p><b>Count Nodes Equal to Average of Subtree (LeetCode 2265):</b> a parent needs two numbers from each child, the sum and the size of its subtree, so each call returns a small record such as <code>record Info(long sum, int size)</code>.</p>`,
    `<p><b>Zones with any number of sub-zones, given as a parent array:</b> build children lists and compute the maxima bottom-up by processing zones in reverse breadth-first order. Every zone is finished after all of its sub-zones, and no recursion is needed, so a chain of 10⁶ zones is safe.</p>`,
    `<p><b>Maximum Difference Between Node and Ancestor (LeetCode 1026):</b> return both the minimum and the maximum of each subtree, or pass the path's minimum and maximum down; either way one pass suffices.</p>`
  ],
  explain: `<p>"A zone counts when its revenue is strictly greater than everything below it, at any depth, and leaves count automatically. Checking every zone against its whole subtree would be n times h, which on a chain of a hundred thousand is about five billion steps, so I want one pass. The key question is what each call should return. A parent doesn't need its child's revenue, it needs the best revenue anywhere in the child's subtree. So my helper returns the maximum of its subtree, including the node itself, and for an empty subtree it returns Integer.MIN_VALUE, which is below every revenue because revenues are at least minus ten to the nine. Zero would be wrong, because a leaf with a loss wouldn't beat it. At each zone I take the larger of the two children's answers; if the zone's revenue is strictly greater, I add one to a counter; then I return the larger of its revenue and that best-below value. By induction each call returns the true maximum, so every zone is judged correctly once. It's O(n) time and O(h) stack, up to a hundred thousand frames for a chain. I'd test an empty tree, a single loss, a tie, and a tree where the best revenue is two levels down."</p>`,
  followups: [
    { q: "Can you do it without the count field?", a: "Yes. Return both numbers from each call, for example record Result(int best, int count): a parent adds its children's counts, adds one if it beats max(left.best, right.best), and returns the new best and count. A one-element int[] passed down also works. A field is fine if it is reset at the start of the public method." },
    { q: "What if the tree can be 10⁶ deep and you cannot enlarge the stack?", a: "Do the post-order iteratively: push nodes on an ArrayDeque, and handle a node only after both children are finished, storing each node's subtree maximum in a HashMap or an array indexed by node. Or collect the nodes in breadth-first order and process that list backwards, so children always come before their parents." }
  ],
  insight: {
    trigger: "A node qualifies by comparing itself with everything in its subtree, at any depth.",
    technique: "Post-order: each call returns one summary of its subtree (here the maximum), and each node decides from its children's summaries.",
    invariant: "maxOf(v) is the largest value in v's subtree, and an empty subtree returns a value below every real value.",
    trap: "0 for an empty subtree when values can be negative, returning the node's own value instead of the subtree's maximum, and >= where the contract says strictly greater."
  },
  related: ["P1448", "P0543", "P1026", "P0098"]
};
