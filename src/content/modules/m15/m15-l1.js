// Lesson 15.1 · The BST invariant. Outputs below come from Java 21 runs of the files in
// practice/examples/m15-l1/; the TreeMap deletion details were checked against the JDK 21 source
// (java/util/TreeMap.java: deleteEntry and PrivateEntryIterator.remove).

// A small tree drawer for the diagrams: nodes are [label, x, y, class, sub], edges join node indices.
const W = 92, H = 34;
const box = ([label, x, y, cls, sub, w = W]) => `<rect class="${cls || "c-box"}" x="${x - w / 2}" y="${y - H / 2}" width="${w}" height="${H + (sub ? 16 : 0)}" rx="8"/><text class="t t-b" x="${x}" y="${y + 5}" text-anchor="middle">${label}</text>${sub ? `<text class="t-s" x="${x}" y="${y + 24}" text-anchor="middle">${sub}</text>` : ""}`;
const edge = (a, b, nodes, hl) => { const [, x1, y1, , s1] = nodes[a], [, x2, y2] = nodes[b]; return `<path class="${hl ? "ar" : "ln"}" d="M ${x1} ${y1 + H / 2 + (s1 ? 16 : 0)} L ${x2} ${y2 - H / 2}"/>`; };
const tree = (nodes, edges, hlEdges = []) => edges.map(([a, b]) => edge(a, b, nodes, hlEdges.some(([p, q]) => p === a && q === b))).join("") + nodes.map(box).join("");

const WINDOWS = [
  ["5100", 320, 26, "c-hl", "(−inf, +inf)"],
  ["3200", 160, 106, "c-hl", "(−inf, 5100)"], ["7400", 480, 106, "c-box", "(5100, +inf)"],
  ["2100", 80, 186, "c-box", "(−inf, 3200)"], ["4300", 240, 186, "c-hl", "(3200, 5100)"], ["6200", 400, 186, "c-box", "(5100, 7400)"], ["8500", 560, 186, "c-box", "(7400, +inf)"],
  ["4000", 190, 266, "c-box", "(3200, 4300)"], ["4600", 290, 266, "c-hl", "(4300, 5100)"]
];
const WINDOW_EDGES = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [4, 7], [4, 8]];

const TREE_A = [
  ["5100", 320, 26, "c-box", "(−inf, +inf)"],
  ["3200", 170, 106, "c-box", "(−inf, 5100)"], ["7400", 470, 106, "c-box", "(5100, +inf)"],
  ["2100", 90, 186, "c-box", "(−inf, 3200)"], ["5500", 250, 186, "c-alt", "(3200, 5100)"], ["6200", 390, 186, "c-box", "(5100, 7400)"], ["8500", 550, 186, "c-box", "(7400, +inf)"]
];
const TREE_A_EDGES = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]];

const BEFORE = [["3200", 130, 40, "c-alt", "", 64], ["2100", 60, 120, "c-box", "", 64], ["4300", 200, 120, "c-hl", "", 64], ["4000", 160, 200, "c-hl", "", 64], ["4600", 240, 200, "c-box", "", 64]];
const AFTER = [["4000", 470, 40, "c-hl", "", 64], ["2100", 400, 120, "c-box", "", 64], ["4300", 540, 120, "c-box", "", 64], ["4600", 580, 200, "c-box", "", 64]];

export default {
  id: "m15-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m14-l1", "m14-l2", "m08-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A binary search tree keeps its keys in order across the whole tree: everything in a node's left subtree is smaller than the node, and everything in its right subtree is larger. Searching then works like binary search: compare, go one way, and never look at the other side again. Inserting puts the new key exactly where the search fell off the tree. Deleting has one tricky case, a node with two children, and it is solved by borrowing the next larger key.</p>`,
  analogy: {
    text: `<p>A Rail Saathi marshalling yard sorts wagons by number through a chain of junctions. Each junction has a sign such as "below 5100: left track; above: right track". A wagon that reaches a siding has obeyed every sign on its way, so its number lies between the last junction where it turned right and the last one where it turned left, not merely on the correct side of the final junction.</p>`,
    limit: `<p>A real yard is built once and keeps its shape. A search tree's shape depends on the order in which keys arrive: wagons arriving in increasing order would turn right at every junction and form one long track, which is why lesson 15.3 needs balancing.</p>`
  },
  how: `<p><b>The invariant.</b> For every node v, every key in v's left subtree is smaller than <code>v.val</code>, and every key in its right subtree is larger. This course follows LeetCode: keys are distinct unless a problem says otherwise (<code>TreeSet.add</code> of a present key returns <code>false</code>, and <code>TreeMap.put</code> replaces the value). The rule is about <i>whole subtrees</i>, not about a node and its two children.</p>
<p><b>Every node has a window.</b> Walk from the root to a node. Each left turn at an ancestor a says "smaller than a", each right turn says "larger than a". Together they pin the node inside an open interval (lo, hi): lo is the key where the path last turned right, hi the key where it last turned left (−inf or +inf, no bound, if it never did). In the worked example's tree, 4600 is reached by left at 5100, right at 3200 and right at 4300, so its window is (4300, 5100) (the first diagram). The tree is a search tree exactly when every node lies inside its window. Comparing a node with its children checks only the bound that the parent contributes and forgets the others: in tree A of the second diagram every parent–child pair is in order, yet 5500 sits in 5100's left subtree.</p>
<p><b>In-order gives sorted order.</b> In-order traversal visits the left subtree, then the node, then the right subtree, so a search tree's keys come out in increasing order (proof below). The converse also holds: a binary tree whose in-order sequence strictly increases is a search tree. That is why <code>ParentCheck.java</code> prints the in-order of each tree: tree A's sequence 2100, 3200, 5500, 5100 drops at 5100.</p>
<p><b>Search (LeetCode 700).</b> Start at the root. Equal: found. Smaller: go left. Larger: go right. A null link: the key is absent. Each comparison moves one level down and discards the other subtree, so a search makes at most h + 1 comparisons, where h is the height (the number of edges on the longest root-to-leaf path).</p>
<p><b>Insert (LeetCode 701).</b> Search for the key; where the search falls off the tree, attach a new leaf. Nothing else moves. In the recursive form each call returns the root of its subtree after the change, and the caller stores it: <code>node.left = insert(node.left, key)</code>. The same line handles the empty tree, because the root itself is then the null link. In the worked example, the search for 4500 runs 5100, 3200, 4300, 4600 and falls off to the left of 4600, which is exactly where 4500 is attached.</p>
<p><b>Delete (LeetCode 450).</b> Find the node, then one of three cases:</p>
<ul>
<li><b>A leaf:</b> remove it (its parent's link becomes null).</li>
<li><b>One child:</b> the child's whole subtree takes the node's place. Every key in it was already inside the node's window, so every ancestor is still satisfied.</li>
<li><b>Two children:</b> take the <b>in-order successor</b>, the smallest key in the right subtree: one step right, then left until there is no left child. It is larger than everything on the left and smaller than everything else on the right, so it fits the node's position exactly. Copy it into the node, then delete the successor's key from the right subtree. The successor has no left child (that child would be smaller), so this second deletion is a leaf or one-child case and ends at once (the third diagram).</li>
</ul>
<p>The predecessor, the largest key on the left, works the same way in mirror image. Java's own sorted map does this: in JDK 21, <code>TreeMap.deleteEntry</code> handles a node with two children by copying its successor's key and value into it and then unlinking the successor's node (the source comment reads "If strictly internal, copy successor's element to p and then make p point to successor"), before its red-black repairs of lesson 15.3.</p>
<p><b>What it all costs.</b> Search, insert and delete each follow one path down, so they are O(h). For n keys h is at least ⌊log₂ n⌋ and at most n − 1: inserting the nine trains in increasing order would make a single path of height 8. Keeping h small is the subject of lesson 15.3.</p>`,
  diagrams: [
    {
      id: "bst-windows", title: "Every node lies in the window its ancestors allow",
      alt: "The nine-train search tree with each node's window. Root 5100, window minus infinity to plus infinity. Its left child 3200 has window minus infinity to 5100; its right child 7400 has 5100 to plus infinity. Under 3200: 2100 with window minus infinity to 3200, and 4300 with 3200 to 5100. Under 7400: 6200 with 5100 to 7400, and 8500 with 7400 to plus infinity. Under 4300: 4000 with 3200 to 4300, and 4600 with 4300 to 5100. The path 5100, 3200, 4300, 4600 is highlighted: left at 5100 sets the upper bound 5100, right at 3200 sets the lower bound 3200, right at 4300 raises it to 4300.",
      svg: `<svg viewBox="0 0 640 350" xmlns="http://www.w3.org/2000/svg">
${tree(WINDOWS, WINDOW_EDGES, [[0, 1], [1, 4], [4, 8]])}
<text class="t-s" x="20" y="322">The path to 4600: left at 5100 (below 5100), right at 3200 (above 3200), right at 4300 (above 4300).</text>
<text class="t t-b" x="20" y="342">Window of 4600 = (4300, 5100): the last right turn and the last left turn.</text>
</svg>`
    },
    {
      id: "bst-parent-check", title: "Checking each node against its children is not enough",
      alt: "Tree A: root 5100 with children 3200 and 7400; 3200 has children 2100 and 5500; 7400 has children 6200 and 8500. Every parent and child are in order: 5500 is larger than its parent 3200, as a right child should be. But 5500 lies in 5100's left subtree, so its window is 3200 to 5100, and 5500 is outside it. The in-order sequence 2100, 3200, 5500, 5100, 6200, 7400, 8500 drops from 5500 to 5100.",
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
${tree(TREE_A, TREE_A_EDGES)}
<text class="t-s" x="20" y="250">5500 &gt; 3200, so a children-only check accepts it as 3200's right child,</text>
<text class="t-s" x="20" y="268">but its window is (3200, 5100) and 5500 is not below 5100: not a search tree.</text>
<text class="t t-b" x="20" y="292">In-order: 2100, 3200, 5500, 5100, … drops at 5100.</text>
</svg>`
    },
    {
      id: "bst-delete-two", title: "Deleting a node with two children: copy the successor, then delete it",
      alt: "Left: the subtree of 3200 before the deletion: 3200 with children 2100 and 4300; 4300 has children 4000 and 4600. The successor path is highlighted: one step right to 4300, then left to 4000, which has no left child. Right: after the deletion the node that held 3200 holds 4000, with children 2100 and 4300; 4300 keeps only its right child 4600, because the leaf 4000 was removed from the right subtree.",
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
${tree(BEFORE, [[0, 1], [0, 2], [2, 3], [2, 4]], [[0, 2], [2, 3]])}
${tree(AFTER, [[0, 1], [0, 2], [2, 3]])}
<text class="t-s" x="300" y="30" text-anchor="middle">delete 3200</text>
<path class="ar" d="M 176 40 L 424 40"/>
<text class="t-s" x="20" y="250">1. Successor of 3200: right to 4300, then left to 4000 (no left child).</text>
<text class="t-s" x="20" y="268">2. Copy 4000 into the node.  3. Delete 4000 from the right subtree: a leaf.</text>
<text class="t t-b" x="20" y="292">Everything on the left is &lt; 4000 &lt; everything else on the right.</text>
</svg>`
    }
  ],
  example: {
    title: "Search, insert and delete on the Rail Saathi enquiry index",
    tabs: [
      { label: "BstBasics.java", file: "practice/examples/m15-l1/BstBasics.java",
        output: "Nine trains inserted:\n  tree:     5100(3200(2100, 4300(4000, 4600)), 7400(6200, 8500))\n  in-order: [2100, 3200, 4000, 4300, 4600, 5100, 6200, 7400, 8500]\nsearch 4600: path [5100, 3200, 4300, 4600]\nsearch 4500: path [5100, 3200, 4300, 4600, null]\ninsert 4500 (it goes where the search fell off):\n  tree:     5100(3200(2100, 4300(4000, 4600(4500, -))), 7400(6200, 8500))\n  in-order: [2100, 3200, 4000, 4300, 4500, 4600, 5100, 6200, 7400, 8500]\ndelete 3200:\n  3200 has two children; its in-order successor is 4000\nafter deleting 3200 (two children):\n  tree:     5100(4000(2100, 4300(-, 4600(4500, -))), 7400(6200, 8500))\n  in-order: [2100, 4000, 4300, 4500, 4600, 5100, 6200, 7400, 8500]\ndelete 4600 (one child, 4500, moves up):\n  tree:     5100(4000(2100, 4300(-, 4500)), 7400(6200, 8500))\n  in-order: [2100, 4000, 4300, 4500, 5100, 6200, 7400, 8500]\ndelete 2100 (a leaf):\n  tree:     5100(4000(-, 4300(-, 4500)), 7400(6200, 8500))\n  in-order: [4000, 4300, 4500, 5100, 6200, 7400, 8500]\ndelete 5100, the root:\n  5100 has two children; its in-order successor is 6200\nafter deleting the root:\n  tree:     6200(4000(-, 4300(-, 4500)), 7400(-, 8500))\n  in-order: [4000, 4300, 4500, 6200, 7400, 8500]\ndelete 9999 (absent, nothing changes):\n  tree:     6200(4000(-, 4300(-, 4500)), 7400(-, 8500))\n  in-order: [4000, 4300, 4500, 6200, 7400, 8500]\n" }
    ],
    note: `<p>Run it with <code>java --source 21 BstBasics.java</code>. The tree is printed as <code>key(left, right)</code>, with <code>-</code> for an empty side. Follow one case at a time: the unsuccessful search for 4500 ends with <code>null</code> right where the insert attaches it; deleting 3200 copies its successor 4000, which was two levels down, and removes the leaf 4000; deleting 4600 splices its only child up; deleting the root copies 6200, the leftmost key of the right subtree. After every operation the in-order line is still increasing, which is the invariant made visible.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>In the worked example, 4500 is inserted as the left child of 4600. What is the window of 4500: the open interval of keys its ancestors allow? Write it as <code>(lo, hi)</code>.</p>`,
      answer: "(4300, 4600)", accept: ["(4300, 4600)", "4300, 4600", "4300 4600", "4300 to 4600", "between 4300 and 4600", "4300 < x < 4600", "4300-4600"],
      explain: `<p>The path to 4500 turns left at 5100 (below 5100), right at 3200 (above 3200), right at 4300 (above 4300) and left at 4600 (below 4600). The tightest bound on each side wins: the last right turn gives lo = 4300 and the last left turn gives hi = 4600; 5100 and 3200 are bounds too, but looser ones. A common slip is to give only the parent's bound, "below 4600", and forget the 4300 that a grandparent imposes: a key such as 4200 would satisfy the parent and still break the tree.</p>` },
    { type: "choose", q: `<p>A teammate checks a search tree by comparing every node with its two children. Which of these trees (in LeetCode's level order) does that check wrongly accept?</p>`,
      options: [
        { t: "A: [5100, 3200, 7400, 2100, 5500, 6200, 8500]", ok: true, why: "Every parent–child pair is in order, so the check says true, but 5500 lies in 5100's left subtree. ParentCheck.java prints the in-order 2100, 3200, 5500, 5100, …, which drops." },
        { t: "B: [5100, 3200, 7400, 2100, 4300, 6200, 8500]", ok: false, why: "This one is a search tree, and the check correctly accepts it: its in-order sequence increases." },
        { t: "C: [5100, 3200, 7400, 2100, 4300, 8000, 8500]", ok: false, why: "8000 is a left child bigger than its parent 7400, so even the children-only check rejects it, correctly." },
        { t: "None of them: if every parent–child pair is in order, the whole tree is", ok: false, why: "The invariant is about whole subtrees. A node also has to respect its grandparents and every other ancestor, which tree A violates." }
      ] },
    { type: "fixbug", q: `<p>This deletion copies the successor into a node with two children, but after deleting 3200 from the nine-train tree the in-order list reads <code>[2100, 4000, 4000, 4300, …]</code>. Fix the line under test.</p>`,
      code: "else {\n    Node s = n.right;\n    while (s.left != null) s = s.left;\n    n.key = s.key;\n    n.right = delete(n.right, key);          // the line under test\n}",
      answer: "n.right = delete(n.right, s.key);",
      accept: ["n.right = delete(n.right, s.key);", "n.right = delete(n.right, s.key)", "n.right = delete(n.right, n.key);", "n.right = delete(n.right, n.key)"],
      explain: `<p>After the copy, the key that must disappear from the right subtree is the successor's. The old key 3200 is not in the right subtree at all (everything there is larger), so the second search falls off the tree and nothing is removed: 4000 is left twice. <code>WrongKey.java</code> prints <code>buggy: [2100, 4000, 4000, 4300, 4600, 5100, 6200, 7400, 8500]</code> and <code>fixed: [2100, 4000, 4300, 4600, 5100, 6200, 7400, 8500]</code>. <code>n.key</code> also works, because it now holds the successor's key.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m15-l1/ParentCheck.java", run: true, output: "A: children check says true, in-order [2100, 3200, 5500, 5100, 6200, 7400, 8500]\nB: children check says true, in-order [2100, 3200, 4300, 5100, 6200, 7400, 8500]\nC: children check says false, in-order [2100, 3200, 4300, 5100, 8000, 7400, 8500]\n" },
    { file: "practice/examples/m15-l1/WrongKey.java", run: true, output: "buggy: [2100, 4000, 4000, 4300, 4600, 5100, 6200, 7400, 8500]\nfixed: [2100, 4000, 4300, 4600, 5100, 6200, 7400, 8500]\n" },
    { file: "practice/examples/m15-l1/EntryAfterRemove.java", run: true, output: "before remove: 3200=train 3200\nafter remove:  4300=train 4300   (the same Entry object)\nnext():        4300=train 4300\nmap:           [2100, 4300, 5100, 6200, 7400, 8500]\nfirstEntry() after removing it: 2100=train 2100\n" }
  ],
  mistakes: [
    { mistake: `<p>Treating the invariant as a rule about a node and its two children.</p>`, fix: `<p>It is a rule about whole subtrees: every node must lie inside the window that all its ancestors set. A children-only validator (P0098#w1) accepts <code>[5, 4, 6, null, null, 3, 7]</code>, where 3 is a fine left child of 6 but sits in 5's right subtree.</p>` },
    { mistake: `<p>Calling <code>deleteNode(root.left, key)</code> without storing what it returns.</p>`, fix: `<p>The recursive operations return the root of the changed subtree, which may be a different node or <code>null</code>. Always write <code>root.left = deleteNode(root.left, key)</code>. P0450#w1 forgets it, so deleting the leaf 1 from <code>[2, 1]</code> changes nothing.</p>` },
    { mistake: `<p>Taking the right child as the successor.</p>`, fix: `<p>The successor is the <i>leftmost</i> node of the right subtree: one step right, then left until there is no left child. The right child is the successor only when it has no left child. P0450#w3 copies 4 into the root of <code>[2, 1, 4, null, null, 3]</code> while 3 is still to its right.</p>` },
    { mistake: `<p>After copying the successor, deleting the old key from the right subtree.</p>`, fix: `<p>The old key is not in the right subtree, so nothing is removed and the successor's key is left twice (the try-it task). Delete <code>s.val</code>, the successor's key.</p>` },
    { mistake: `<p>Letting equal keys go left in insert and right in search, or using <code>&lt;=</code> in one place and <code>&lt;</code> in another.</p>`, fix: `<p>Decide the duplicates rule once: ignore repeats (set semantics), keep a count in the node, or always send equal keys right and treat the right side as "greater or equal". Then use the same comparisons in search, insert and delete.</p>` }
  ],
  production: `<p>Plain, unbalanced search trees are rare in production code, because real keys often arrive in order (booking IDs, timestamps) and would turn the tree into a list. The invariant itself is everywhere. Java's <code>TreeMap</code> and <code>TreeSet</code>, the GNU C++ library's <code>std::map</code> and the Linux kernel's rbtree library (used, for example, by the kernel's high-resolution timers and by epoll) are balanced binary search trees: they search, insert and delete exactly as in this lesson and add the rebalancing of lesson 15.3 on top. JDK 21's <code>TreeMap.deleteEntry</code> uses this lesson's successor copy.</p>
<p>Database indexes such as PostgreSQL's B-tree indexes and InnoDB's indexes in MySQL keep the same ordering invariant in nodes that hold hundreds of keys, so a lookup reads only a few disk pages; in the textbook B-tree, deleting a key from an inner node also borrows its predecessor or successor from a leaf. In Rail Saathi, an index of train numbers that must answer "is it there?", "list them in order" and "which train number comes next?" is a search tree. When only "is it there?" matters, a <code>HashSet</code> answers in O(1) expected time and is the better choice.</p>`,
  deeper: `<p><b>Without recursion.</b> The visualiser's delete keeps a <code>parent</code> pointer instead of recursing: find the node and its parent; if it has two children, find the successor and the successor's parent, copy the key, and make the successor the node to unlink; then point the parent's link (or the root) at the node's only child. It needs O(1) extra space, which matters when the height is not controlled: a recursive delete at the bottom of a 10⁴-node chain needs 10⁴ stack frames.</p>
<p><b>Successor or predecessor?</b> Replacing a deleted node by its successor is Hibbard's method from 1962. Sedgewick and Wayne point out that the choice is arbitrary and not symmetric: in their experiment with long runs of random deletions and insertions, a tree that always uses the successor becomes skewed to the left. Choosing the successor or the predecessor at random, or using a balanced tree (lesson 15.3), avoids the drift.</p>
<p><b>Copying keys changes what references see.</b> <code>TreeMap</code>'s entry-set iterator hands out its internal nodes. Because a node with two children is deleted by copying its successor into it, the <code>Map.Entry</code> you just removed through <code>it.remove()</code> afterwards shows the successor's key: <code>EntryAfterRemove.java</code> prints <code>before remove: 3200=train 3200</code> and then <code>after remove:  4300=train 4300</code>. The JDK 21 iterator even relies on it ("deleted entries are replaced by their successors"), so its next call returns that same object. Methods such as <code>firstEntry()</code> return snapshot copies instead, which do not change. If your own code keeps references to tree nodes, move the successor <i>node</i> into the deleted node's place (relinking its children) rather than copying the key.</p>
<p><b>Two ways to state the invariant.</b> "Every node inside its ancestors' window" and "the in-order sequence strictly increases" are equivalent, and either gives an O(n) check of a whole tree. The window form also explains range problems: trimming a tree to the keys in [lo, hi] (LeetCode 669) drops a whole subtree as soon as its window lies outside the range.</p>
<p><b>Duplicates and composite keys.</b> A multiset keeps a count per key (in Java, <code>TreeMap&lt;Integer, Integer&gt;</code> from key to count). When two records may share a key, such as two trains leaving at the same minute, make the key unique by pairing it with an identifier and comparing field by field: <code>Comparator.comparingInt(Train::minute).thenComparingInt(Train::number)</code>.</p>`,
  interview: {
    answer: `<p>"A binary search tree has one invariant: for every node, everything in its left subtree is smaller and everything in its right subtree is larger. It's about whole subtrees, so every node must sit inside the window its ancestors allow: going left caps the window at that ancestor's key, going right raises the floor. Search compares and goes one way, so it walks a single root-to-leaf path. Insert searches and hangs a new leaf where the search falls off. Delete has three cases: a leaf just goes; a node with one child is replaced by that child's subtree; a node with two children takes its in-order successor, the leftmost node of its right subtree, and then I delete the successor from the right subtree, an easy case because it has no left child. Each recursive call returns the new root of its subtree for the parent to store, so deleting the root needs no special case. All three are O(h): about log n when the tree is balanced, but n when keys arrive sorted, which is why Java's TreeMap is a red-black tree. I'd test a leaf, a one-child node, the root, a successor deeper than the right child, and a missing key."</p>`,
    followups: [
      { q: "Why does copying the successor keep the tree valid?", a: "The successor is the smallest key in the right subtree. It's larger than the deleted key, so larger than everything on the left, and smaller than every other key on the right, so it fits the node's position. It was already inside the node's subtree, so every ancestor's window still holds. Removing it is easy because the smallest key of a subtree has no left child." },
      { q: "What changes if duplicates are allowed?", a: "Pick one rule and use it everywhere. Either keep a count in each node, which makes it a multiset, or send equal keys to the right so that the right side means 'greater or equal'. With the second rule a search for all copies has to keep going right after the first match, and a delete removes one copy at a time." }
    ]
  },
  recall: {
    line: "For every node, left subtree < node < right subtree: every node lies inside the window its ancestors set. Search, insert and delete walk one path, O(h). Two children: copy the in-order successor (right once, then left to the end) and delete it from the right subtree.",
    cards: [
      { front: "Which statement cues point to a binary search tree (or TreeMap) rather than a HashMap?", back: "Keys must stay in order while they change: list them sorted, find the next or previous key, a floor or ceiling, a range; or the input is a BST to validate, repair, search or trim." },
      { front: "State the BST invariant, and define a node's window.", back: "For every node: every key in its left subtree is smaller and every key in its right subtree larger. The window is the open interval (key at the last right turn, key at the last left turn) on the path from the root; every node must lie inside it." },
      { front: "What do search, insert and delete cost in a BST of height h, and how big can h be?", back: "O(h) each. h is between ⌊log₂ n⌋ (balanced) and n − 1 (a path, for example after sorted inserts)." },
      { front: "How do you delete a node with two children?", back: "Find the in-order successor: one step right, then left until there is no left child. Copy its key into the node, then delete the successor's key from the right subtree, where it has no left child." },
      { front: "Java pitfall in recursive insert and delete?", back: "Not storing the returned subtree root. Write node.left = delete(node.left, key); otherwise the parent keeps pointing at the old node." }
    ]
  },
  references: [
    { title: "Sedgewick and Wayne, Algorithms (4th edition), 3.2 Binary Search Trees", url: "https://algs4.cs.princeton.edu/32bst/" },
    { title: "Java SE 21 API: TreeMap", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/TreeMap.html" },
    { title: "Open Data Structures (Java edition), 6.2 BinarySearchTree", url: "https://opendatastructures.org/ods-java/6_2_BinarySearchTree_Unbala.html" }
  ],
  quick: [
    { type: "single", q: "In the worked example's first tree (5100 at the root), where does an insert of 4450 attach the new node?",
      options: [
        { t: "As the left child of 4600", ok: true, why: "The search goes left at 5100, right at 3200, right at 4300 and left at 4600, where the link is null." },
        { t: "As the right child of 4300", ok: false, why: "4300 already has a right child, 4600, so the search continues down to it." },
        { t: "As the right child of 4000", ok: false, why: "4450 > 4300, so the search goes right at 4300 and never enters 4000's subtree." },
        { t: "At the root, because 4450 lies between the smallest and largest keys", ok: false, why: "Inserting never moves existing nodes: the new key always becomes a leaf where the search falls off." }
      ] },
    { type: "short", q: "In the worked example's first tree, you delete 7400 (children 6200 and 8500). Which key takes its place?",
      answers: ["8500"], why: "The successor is the leftmost node of 7400's right subtree. That subtree is the single node 8500, which has no left child, so 8500 is copied up and its leaf is removed." },
    { type: "single", q: "Train numbers 2100, 3200, 4000, 4300 and 4600 are inserted in that order into an empty BST. How many keys does a search for 4600 compare with?",
      options: [
        { t: "5", ok: true, why: "Every key is larger than the one before, so each goes right: the tree is a path, and the search visits all five nodes." },
        { t: "3", ok: false, why: "That is what a balanced tree of five keys would need. Sorted inserts do not balance anything." },
        { t: "1", ok: false, why: "4600 was inserted last, so it is the deepest node, not the root." },
        { t: "2", ok: false, why: "Only a tree of height 1 would allow that, and this one has height 4." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Keys arrive and leave, and you still need them in order: sorted listing, the next or previous key, floor or ceiling, everything in a range",
      "The input is a binary search tree: use the order to discard a subtree at every step (search, insert, delete, trim, the LCA of lesson 15.2)",
      "\"Validate\", \"recover\" or \"rebuild\" a search tree",
      "O(log n) per operation on a changing ordered set is required: in Java a TreeMap or TreeSet, which are balanced search trees"
    ],
    not: [
      "Not when only membership or counts by key matter: a HashSet or HashMap is O(1) expected and simpler",
      "Not when the data is loaded once and then only queried: sort an array and use binary search (8.2), which is smaller and faster",
      "Not for \"the k-th smallest\" or \"how many keys are below x\" on changing data: plain BSTs and TreeMap keep no subtree sizes; use an order-statistic tree or a Fenwick tree (15.3, M24)"
    ]
  },
  idea: "Keep every key inside the window of its ancestors' keys, so that each comparison discards a whole subtree and every operation walks a single root-to-leaf path.",
  invariant: "// for every node v: keys in v.left < v.val < keys in v.right; if key is in the tree, it is in node's subtree",
  correctness: `<p><b>Search</b> (loop invariant). Claim: if the key is in the tree, it is in the subtree of <code>node</code>. <i>Initialisation:</i> <code>node</code> is the root. <i>Maintenance:</i> if key &lt; node.val, the key is not the node and not in the right subtree, whose keys are all larger than node.val, so if present it is in the left subtree, where the loop goes; the other branch is symmetric. <i>Termination:</i> each step moves one level down, so after at most h + 1 steps the node either holds the key or is null, an empty subtree, which proves the key absent.</p>
<p><b>Insert.</b> The search for the key ends at a null link. At every ancestor a on its path the search went left exactly when key &lt; a.val, so a leaf placed at that link lies on the correct side of every ancestor, and no other node's subtree changes. The invariant holds everywhere.</p>
<p><b>Delete.</b> <i>Zero or one child:</i> the node's only subtree C replaces it. Every key of C was in the node's subtree, so it satisfies every condition the ancestors impose on that position, and C is a search tree itself. <i>Two children:</i> let s be the minimum of the right subtree. For every key x on the left, x &lt; node.val &lt; s; for every other key y on the right, s &lt; y, because s is the minimum and keys are distinct. So s satisfies the invariant at the node's position, and the ancestors' conditions hold because s came from the node's subtree. Deleting s from the right subtree is a zero- or one-child case, because a left child of s would be smaller than s; that case was just shown correct.</p>
<p><b>In-order is sorted</b> (induction on the number of nodes). The empty tree gives the empty sequence. For a root v with subtrees L and R, in-order is in-order(L), then v, then in-order(R). By the induction hypothesis both parts are increasing, and every key of L is below v and every key of R above it, so the whole sequence increases. Conversely, if a tree's in-order sequence strictly increases, then at every node the keys of L come before v and the keys of R after it, so L &lt; v &lt; R holds at every node, which is the invariant.</p>`,
  cost: `<p><b>Time.</b> Each operation follows one path from the root with O(1) work per node. Search: at most h + 1 comparisons. Insert: the same plus one allocation. Delete: the search, at most one walk down the left spine of the right subtree, and a second deletion along that same spine, so at most about 2h steps. All three are O(h). In-order traversal visits every node once: O(n).</p>
<p><b>Height.</b> A tree of height h holds at most 2^(h+1) − 1 nodes, so h ≥ ⌊log₂ n⌋; a path gives h = n − 1. Sorted inserts build that path: the i-th insert compares with i − 1 keys, so n inserts cost about n²/2 comparisons, 5·10⁹ for n = 10⁵. Random insertion orders stay close to logarithmic on average; lesson 15.3 measures both.</p>
<p><b>Space.</b> One node per key: an object header, an <code>int</code> and two references, 24 bytes on JDK 21 with compressed references (like the <code>ListNode</code> of lesson 10.1). The recursive forms use one stack frame per level, O(h): 10⁴ frames on a 10⁴-node chain. The iterative insert of the template and the visualiser's delete with a parent pointer use O(1) extra space.</p>
<p><b>Java collections.</b> <code>TreeMap.put</code>, <code>get</code>, <code>containsKey</code> and <code>remove</code> are O(log n) guaranteed (a red-black tree, lesson 15.3); each entry is an object with a key, a value, three links and a colour, 40 bytes, plus the boxed key. <code>HashMap</code> is O(1) expected for the same calls but keeps no order.</p>`,
  template: {
    file: "practice/templates/m15-l1.java",
    varies: `<p>What varies between problems: the <b>duplicates rule</b> (ignore repeats, keep a count, or always send equal keys right); what a node <b>stores</b> besides its key (a value, a count, the size of its subtree for lesson 15.2); <b>recursive or iterative</b> form (iterative when the height is not controlled); and <b>successor or predecessor</b> for the two-children case. The return-and-relink line, <code>node.left = op(node.left, key)</code>, never changes.</p>`
  },
  trace: {
    widget: "tree", engine: "bst-delete",
    input: { tree: [50, 30, 80, 20, 40, null, null, null, null, 35, 45, null, 38], key: 30 },
    intro: `<p>Delete 30 from this search tree. 30 has two children, and its successor is not its right child. Predict the direction of the search, what <code>deleteNode</code> does once it finds 30, each move of <code>successor</code>, the value copied up, and which link skips the successor's old node. Watch the successor's right child, 38: where does it end up?</p>`,
    second: { input: { tree: [40, 20, 70, null, null, 60, 90, null, null, 80, 95, 75], key: 70 }, columns: ["node", "parent", "successor"],
      intro: `<p>Now delete 70 from a second tree, without the visualiser. Fill one row each time <code>successor</code> is set and one after the copy: <code>node</code> is the value held by the node being deleted and <code>parent</code> its parent's value. Then draw the tree after the successor's old node is unlinked, and check that its in-order sequence still increases.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the recursive delete in order and indent it",
    lines: [
      { code: "static TreeNode delete(TreeNode node, int key) {", indent: 0 },
      { code: "if (node == null) return null;", indent: 1 },
      { code: "if (key < node.val) node.left = delete(node.left, key);", indent: 1 },
      { code: "else if (key > node.val) node.right = delete(node.right, key);", indent: 1 },
      { code: "else if (node.left == null) return node.right;", indent: 1 },
      { code: "else if (node.right == null) return node.left;", indent: 1 },
      { code: "else {", indent: 1 },
      { code: "TreeNode s = node.right;", indent: 2 },
      { code: "while (s.left != null) s = s.left;", indent: 2 },
      { code: "node.val = s.val;", indent: 2 },
      { code: "node.right = delete(node.right, s.val);", indent: 2 },
      { code: "}", indent: 1 },
      { code: "return node;", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "delete(node.right, s.val);", indent: 2, defect: "recursion", why: "The returned subtree root is thrown away. When the successor is the right child itself, the call returns that child's right subtree, nobody stores it, and the successor's key stays in the tree twice. Deeper successors happen to work, which is why tests that only use deep successors miss this bug." },
      { code: "node.right = delete(node.right, key);", indent: 2, defect: "invariant", why: "The old key is not in the right subtree, so nothing is removed and the copied successor's key now appears twice (WrongKey.java)." },
      { code: "else if (node.left == null) return node.left;", indent: 1, defect: "edge-case", why: "When the left child is missing the right subtree must take the node's place. Returning node.left, which is null, throws the whole right subtree away." }
    ]
  },
  ladder: {
    warmup: ["P0700"],
    core: ["P0701", "P0450"],
    stretch: ["P0669"],
    disguised: ["P0729"],
    deeper: [
      { title: "Codeforces 675D Tree Construction (the parent of each inserted key)", url: "https://codeforces.com/problemset/problem/675/D" }
    ]
  },
  bugs: [{ ref: "P0098#w1" }, { ref: "P0450#w1" }, { ref: "P0450#w2" }, { ref: "P0450#w3" }],
  whatIf: [
    { q: "What if keys can repeat, for example two trains leaving at the same minute?", a: "A pure search tree has no place for an equal key. Keep a count in each node (a multiset, TreeMap<Integer, Integer> in Java), or make the keys unique by pairing them with an id, (minute, trainNumber), compared field by field." },
    { q: "What if the keys arrive in increasing order, like booking IDs?", a: "Every insert goes right and the tree becomes a path: O(n) per operation and O(n²) to build. Use a balanced tree (TreeMap, lesson 15.3), or, if all the keys are known in advance, build a balanced tree directly from the sorted list (lesson 15.2)." },
    { q: "What if you only ever ask \"is this train number in the index?\"", a: "Order then buys nothing. A HashSet answers in O(1) expected time with less code; keep a tree only when you also need sorted output, the next key or a range." },
    { q: "What if other code holds references to the tree's nodes?", a: "Copying the successor's key into another node changes what those references see, as TreeMap's own iterator shows (EntryAfterRemove.java). Move the successor node into the deleted node's place instead, relinking its children, so every key stays in its own node." }
  ],
  contrast: {
    pattern: "binary-search",
    text: `<p><b>Binary search on a sorted array, or a search tree?</b> Both discard half of the remaining candidates with each comparison when the tree is balanced. A sorted <code>int[]</code> is smaller (4 bytes a key against 24 or more for a node), faster in practice because its memory is contiguous, and simpler, but inserting or deleting one key costs O(n) for the shift. A search tree pays for its pointers, and for balancing, to make insert and delete O(log n). The cue is change: keys that arrive and leave between queries point to a tree (in Java, <code>TreeMap</code>); data loaded once points to <code>Arrays.sort</code> plus binary search.</p>`
  }
};
