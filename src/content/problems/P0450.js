export default {
  id: "P0450",
  source: "LeetCode 450",
  site: "leetcode",
  num: 450,
  title: "Delete Node in a BST",
  url: "https://leetcode.com/problems/delete-node-in-a-bst/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["bst", "recursion"],
  module: "m15",

  contract: `<p>You get the root of a binary search tree, possibly empty, whose values are distinct, and an integer <code>key</code>. If a node holds <code>key</code>, remove that key so that the result is still a valid search tree holding every other value; if no node holds it, leave the tree unchanged. Return the root of the result, which may be a different node, or <code>null</code>. Several shapes are correct, so the tests accept any search tree with exactly the remaining keys.</p>`,
  clarify: [
    { q: "What if the key is not in the tree?", a: "Return the tree unchanged. The search reaches null and nothing is modified." },
    { q: "A node with two children is deleted. Which key takes its place?", a: "Your choice, as long as the result is a search tree: usually the in-order successor (the smallest key in its right subtree) or the predecessor (the largest key in its left subtree). Any valid answer is accepted." },
    { q: "Can the root itself be deleted?", a: "Yes. That is why the method returns a root: deleting the root of [2, null, 3] makes 3 the new root." },
    { q: "May I copy a value into a node instead of moving nodes?", a: "Yes, the judge only compares keys and shape. If other code held references to the nodes, you would move the successor node itself instead." }
  ],
  constraints: `<p>0 ≤ number of nodes ≤ 10⁴ · −10⁵ ≤ <code>Node.val</code> ≤ 10⁵ · all values distinct · <code>root</code> is a valid search tree · −10⁵ ≤ <code>key</code> ≤ 10⁵</p>`,
  target: `<p>The follow-up asks for O(h) time, where h is the height: one walk down to the key and one walk down to its successor. Rebuilding the whole tree is O(n), which also passes at n = 10⁴ but ignores the structure. h is O(log n) only for a balanced tree; for a chain of 10⁴ nodes, O(h) is O(n), and a recursive solution goes 10⁴ calls deep.</p>`,
  handExample: {
    input: "root = [8, 3, 12, 1, 5, 10, 14, null, null, 4], key = 8, replacing the deleted key by its in-order successor",
    answer: "[10, 3, 12, 1, 5, null, 14, null, null, 4]",
    accept: ["[10, 3, 12, 1, 5, null, 14, null, null, 4]", "[10,3,12,1,5,null,14,null,null,4]", "[5, 3, 12, 1, 4, 10, 14]"],
    explain: `<p>8 has two children, so cutting it out would split the tree. Its in-order successor is the smallest key on its right: go to 12, then left as far as possible, to 10. Copy 10 into the root and delete 10 from the right subtree, where it is a leaf. The root is now 10 and 12 has only its right child 14. (With the predecessor instead, 5 moves up and its left child 4 takes its old place: <code>[5, 3, 12, 1, 4, 10, 14]</code>, which is also correct.)</p>`
  },
  six: {
    contract: "Remove the node holding key, if any, so the result is still a search tree with all the other keys, and return the possibly new root; any valid shape is accepted.",
    constraints: "Up to 10⁴ distinct keys in ±10⁵: O(h) time is the target, where h can reach n for a chain; the recursion is O(h) deep.",
    example: "[8, 3, 12, 1, 5, 10, 14, null, null, 4], key 8 → with the successor 10: [10, 3, 12, 1, 5, null, 14, null, null, 4].",
    brute: "Collect the keys in order, drop the key, and build a new balanced tree from the sorted rest: O(n) time and memory, and every node is replaced.",
    bottleneck: "Only the path to the key and the path to its successor change. Search down by comparing keys and repair the tree locally, at the node being removed.",
    invariant: "deleteNode(v, key) returns the root of v's subtree with key removed, still a search tree with the same other keys, and the caller links it back in. It breaks if a caller ignores the returned root."
  },
  hints: {
    h1: `<p>Finding the key is ordinary search. The real question is the hole it leaves behind. In which cases is the hole easy to fill, and what makes the remaining case hard?</p>`,
    h2: `<p>A node with no child or one child can be replaced by that child's subtree. A node with two children needs a replacement key larger than everything on its left and smaller than everything on its right. Which existing key has exactly that property, and how hard is that key itself to remove?</p>`,
    idea: `<p>Recurse and re-link: if <code>key &lt; root.val</code>, set <code>root.left = deleteNode(root.left, key)</code>; if larger, do the same on the right. When found: with no left child return <code>root.right</code>, with no right child return <code>root.left</code>; otherwise find the in-order successor (one step right, then left as far as possible), copy its value into the node, and set <code>root.right = deleteNode(root.right, successor.val)</code>. Return <code>root</code>.</p>`
  },
  steps: [
    { label: "Decide what the call returns", html: `<p><code>deleteNode(node, key)</code> returns the root of node's subtree after the deletion. The parent stores it: <code>root.left = deleteNode(root.left, key)</code>. This one rule handles every case where the subtree's root changes, including the tree's own root.</p>` },
    { label: "Search by comparing keys", html: `<p>A smaller key can only be in the left subtree and a larger one only in the right subtree, so each step discards the other side. Reaching <code>null</code> means the key is absent: return <code>null</code>, and nothing has changed.</p>` },
    { label: "Zero or one child: splice it out", html: `<p>If the node has no left child, its right subtree (possibly empty) takes its place; if it has no right child, its left subtree does. Every key in that subtree was already on the correct side of every ancestor.</p>` },
    { label: "Two children: borrow the successor", html: `<p>The successor is the smallest key in the right subtree: from <code>root.right</code>, follow <code>left</code> links to the end. It is larger than everything on the left and smaller than everything else on the right, so it can stand in the node's place. Copy its value into the node.</p>` },
    { label: "Delete the successor, which is an easy case", html: `<p>Now the successor's key appears twice, so delete it from the right subtree with the same method. The successor has no left child, so that second deletion is the one-child case and ends there.</p>` }
  ],
  correctness: `<p><b>Return-value design: return the new subtree root and let the caller re-link it.</b> This is the standard design for changing a search tree (insertion uses it too). Each call only has to produce a correct subtree; it never needs to know who its parent is.</p>
<p><b>Claim.</b> If T is a search tree, <code>deleteNode(T, key)</code> returns a search tree whose keys are exactly the keys of T without <code>key</code>.</p>
<p><b>Proof by induction on the number of nodes in T.</b> <i>Base case:</i> T is empty; the call returns <code>null</code>, an empty search tree, and <code>key</code> was not there. <i>Inductive step:</i> let T have root value v, left subtree L and right subtree R. If <code>key &lt; v</code>, the key can only be in L, since every key in R is larger than v. By the induction hypothesis the call on L returns a search tree with L's keys minus <code>key</code>; those keys are still all below v, so after re-linking T is a search tree with the right keys. The case <code>key &gt; v</code> is symmetric. If <code>key = v</code> and L is empty, T's keys are v plus R's keys, so returning R is correct; likewise if R is empty. If both are non-empty, let s be the successor, the minimum of R. Following left links from R's root reaches it, because each left step goes to a smaller key and the last node has no left child. Every key in L is below v, hence below s, and every key in R other than s is above s. So a root holding s, with left subtree L and right subtree "R without s", is a search tree; the recursive call on R, which is smaller than T, returns exactly "R without s" by the induction hypothesis. The keys are s, L's keys and R's keys except s: those of T without v.</p>
<p><b>Termination.</b> Every recursive call is on a proper subtree, and the second deletion in the two-children case reaches s, which has no left child, so it ends in the one-child case.</p>`,
  complexity: `<p><b>Time:</b> the search follows one root-to-node path. In the two-children case the successor walk continues down the right subtree's left spine, and the second deletion follows the same path again. Each node on these paths does O(1) work, so the total is O(h), at most about 2h steps: about 14 levels for a balanced tree of 10⁴ keys, but 10⁴ for a chain. The rebuild-everything method is O(n).</p>
<p><b>Space:</b> O(h) call stack for the recursion; nothing else is allocated. Deleting the deepest key of a 10⁴-node chain means 10⁴ frames. In a measurement with JDK 21, a default 1 MB thread stack held about 7 900 frames of a method with this signature on a cold run, so that case can overflow there; the harness runs your code on a 64 MB stack. An iterative version that keeps a pointer to the parent needs O(1) extra space.</p>`,
  traceNote: `<p>One row per call. At 5 the key 3 is smaller, so the deletion continues on the left. At 3 the key is found with two children: the successor is 4, the smallest key in 3's right subtree. 4 is copied up, and the second deletion, for 4, starts at the copy's right child, which is that 4 itself: a leaf, so it is removed. The result is <code>[5, 4, 6, 2, null, null, 7]</code>.</p>`,
  wrong: [
    {
      id: "w1", label: "Ignoring the returned subtree root", defect: "recursion",
      find: "        if (key < root.val) root.left = deleteNode(root.left, key);         // it can only be on the left\n        else if (key > root.val) root.right = deleteNode(root.right, key);  // or only on the right",
      replace: "        if (key < root.val) deleteNode(root.left, key);                     // the returned root is dropped\n        else if (key > root.val) deleteNode(root.right, key);",
      why: `<p>A deletion that removes a whole node works by <i>returning</i> the subtree's new root. If the parent does not store the result, the parent still points at the old node. On <code>[2, 1]</code> with key 1, the call on the leaf returns <code>null</code>, but 2 keeps its left child, so the tree is unchanged. A method that returns the new root only works if every caller re-links it.</p>`,
      test: { a: [[2, 1], 1], e: [2] }, stress: true
    },
    {
      id: "w2", label: "Two children: moving the right child up", defect: "edge-case",
      find: "            TreeNode successor = root.right;                                 // two children: the smallest\n            while (successor.left != null) successor = successor.left;      // key on the right\n            root.val = successor.val;                                        // copy it up,\n            root.right = deleteNode(root.right, successor.val);             // then remove it below",
      replace: "            return root.right;                                               // the left subtree is dropped",
      why: `<p>Replacing a node by one child is only correct when the other side is empty. With two children, returning <code>root.right</code> throws the entire left subtree away. On <code>[2, 1, 3]</code> with key 2, the result is <code>[3]</code> and the key 1 is lost. The two-children case needs a key from inside the tree, the successor or the predecessor, to take the node's place.</p>`,
      test: { a: [[2, 1, 3], 2], e: [3, 1] }
    },
    {
      id: "w3", label: "Taking the right child as the successor", defect: "invariant",
      find: "            while (successor.left != null) successor = successor.left;      // key on the right\n",
      replace: "",
      why: `<p>The successor is the <i>smallest</i> key in the right subtree, which is the right child only when that child has no left child. On <code>[2, 1, 4, null, null, 3]</code> with key 2, this version copies 4 into the root while 3 is still in the right subtree, so 3 ends up to the right of 4: the in-order sequence becomes 1, 4, 3 and the search-tree order is broken. Walk left from the right child until there is no left child.</p>`,
      test: { a: [[2, 1, 4, null, null, 3], 2], e: [3, 1, 4] }
    }
  ],
  variations: [
    `<p><b>Insert into a Binary Search Tree (LeetCode 701):</b> the same return-and-re-link design, with a single case: an empty subtree becomes the new node, so <code>root.left = insert(root.left, val)</code> does the rest.</p>`,
    `<p><b>Search in a Binary Search Tree (LeetCode 700):</b> the first half of this problem on its own: compare and go left or right, O(h).</p>`,
    `<p><b>The predecessor instead of the successor:</b> the largest key on the left (one step left, then right to the end) works symmetrically. Repeated deletions that always use the successor tend to make random trees lean to one side; alternating between the two reduces that.</p>`,
    `<p><b>Keeping nodes in place:</b> when other code holds references to the nodes, move the successor <i>node</i> into the deleted node's position, giving it the deleted node's children, instead of copying its value. Java's <code>TreeMap</code> deletes this way in a red-black tree, then recolours and rotates to keep the height O(log n).</p>`
  ],
  explain: `<p>"My helper returns the root of the subtree after the deletion, and every caller stores what it gets back, as in root.left equals deleteNode of root.left. That handles any change of root, including the tree's own root. First I search: a smaller key can only be on the left, a larger one only on the right; if I reach null, the key isn't there. When I find the node, the easy cases are no left child or no right child: the other subtree moves up. With two children I need a key that is larger than everything on the left and smaller than everything on the right, and that's the in-order successor, the leftmost node of the right subtree. I copy its value into the node and then delete that value from the right subtree; the successor has no left child, so that second deletion is an easy case. By induction on the subtree size, each call returns a search tree with exactly the remaining keys. It's O(h) time and O(h) stack, which is logarithmic for a balanced tree but linear for a chain. I'd test a missing key, a leaf, a node with one child, the root, and a successor that isn't the right child."</p>`,
  followups: [
    { q: "Can you delete iteratively with O(1) extra space?", a: "Yes. Walk down while remembering the parent. For zero or one child, set the parent's matching link (or the root) to the remaining child. For two children, walk to the successor while remembering its parent, copy its value up, and unlink it: successorParent.left = successor.right, or node.right = successor.right when the successor is the node's right child." },
    { q: "When is copying the successor's value not acceptable?", a: "When nodes carry more than a key, or other code holds references to them, such as an iterator or a map from an id to its node: copying silently moves a key into a different object. Then detach the successor node and put it in the deleted node's position with that node's children." }
  ],
  insight: {
    trigger: "Change a search tree (insert, delete, trim to a range) so that it is still a search tree afterwards.",
    technique: "Recursion that returns each subtree's new root for the caller to re-link; for two children, copy the in-order successor up and delete it from the right subtree.",
    invariant: "deleteNode(v, key) returns a search tree holding v's keys without key.",
    trap: "Ignoring the returned root, moving one child up when there are two, and taking the right child as the successor."
  },
  related: ["P0701", "P0700", "P0098", "P0230"]
};
