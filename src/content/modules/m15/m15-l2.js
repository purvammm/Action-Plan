// Lesson 15.2 · Using order. Outputs below come from Java 21 runs of the files in
// practice/examples/m15-l2/; TreeMap's successor() with parent links was read in the JDK 21 source.

// The nine-train tree of lessons 15.1 and 15.2, drawn with small boxes.
const BW = 70, BH = 30;
const NODES = { 5100: [300, 30], 3200: [150, 100], 7400: [450, 100], 2100: [70, 170], 4300: [230, 170], 6200: [380, 170], 8500: [520, 170], 4000: [180, 240], 4600: [280, 240] };
const LINKS = [[5100, 3200], [5100, 7400], [3200, 2100], [3200, 4300], [7400, 6200], [7400, 8500], [4300, 4000], [4300, 4600]];
const drawTree = (cls, arrows = []) =>
  LINKS.map(([a, b]) => { const [x1, y1] = NODES[a], [x2, y2] = NODES[b]; const hl = arrows.some(([p, q]) => p === a && q === b); return `<path class="${hl ? "ar" : "ln"}" d="M ${x1} ${y1 + BH / 2} L ${x2} ${y2 - BH / 2}"/>`; }).join("") +
  Object.entries(NODES).map(([k, [x, y]]) => `<rect class="${cls[k] || "c-box"}" x="${x - BW / 2}" y="${y - BH / 2}" width="${BW}" height="${BH}" rx="8"/><text class="t" x="${x}" y="${y + 5}" text-anchor="middle">${k}</text>`).join("");

export default {
  id: "m15-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m15-l1", "m14-l2", "m11-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A search tree is a sorted list that you never have to build. You can walk it in order and stop after the k-th key, find the next larger key with one walk from the root, find where the paths to two keys split, and, when you are handed sorted data, build the best-balanced tree directly by putting the middle key at the root. Each of these follows one path or walks only as far as it needs, instead of visiting the whole tree.</p>`,
  analogy: {
    text: `<p>A library shelves its books by call number. To read them all in order you walk the shelves from the left, and you only need to remember where you are. To find the first book after call number 4450, you do not start at the first shelf: you go straight to where 4450 would stand and take the next book.</p>`,
    limit: `<p>On a shelf the next book is always beside the current one. In a tree the next key can be several levels away, either down at the leftmost node of the right subtree or up at an ancestor, which is why the iterator keeps a stack of up to h nodes to remember the way back.</p>`
  },
  how: `<p><b>In-order is sorted order, and a stack makes it pausable.</b> Recursion visits a search tree's keys in increasing order but cannot easily stop after a few keys and resume later. The explicit-stack walk of lesson 14.2 can: push the path going left from the current node; the top is the smallest key not visited yet; pop it, then continue with the popped node's right child. To find the <b>k-th smallest</b>, stop at the k-th pop. The keys after it are never touched, so the cost is O(h + k), not O(n).</p>
<p><b>The iterator (LeetCode 173)</b> is that loop cut into calls. The stack always holds the left spine of the part of the tree not returned yet, smallest on top (the first diagram). <code>next()</code> pops the top, pushes the left spine of the popped node's right child, and returns the popped key; <code>hasNext()</code> is <code>!stack.isEmpty()</code>. One call can push several nodes, but over a whole walk every node is pushed once and popped once, so n calls cost O(n) together: O(1) amortised per call. The stack holds at most one root-to-leaf path, O(h) memory: in the worked example it never holds more than 3 nodes for 9 keys, where a copied list would hold all 9.</p>
<p><b>Successor and predecessor.</b> The successor of a node, the next key in order, is in one of two places. If the node has a right subtree, it is that subtree's leftmost node. Otherwise it is the nearest ancestor whose <i>left</i> subtree contains the node: the last place where the path from the root turned left. Without parent links, walk down from the root as in a search, and every time you go left, remember the node: it is larger than x and smaller than every candidate before it (the second diagram). The last node remembered is the smallest key larger than x, and the walk works even when x itself is not in the tree. With <code>x &lt;= node.val</code> instead of <code>x &lt; node.val</code> it returns the smallest key at least x, the ceiling of lesson 8.6. The predecessor is the mirror image. Java's <code>TreeMap</code> stores parent links, and its <code>successor</code> method in the JDK 21 source is exactly the two cases: the leftmost node of the right subtree, or else climbing while the current node is its parent's right child.</p>
<p><b>The lowest common ancestor in a search tree (LeetCode 235).</b> Walk from the root. If both keys are smaller than the node, both lie on the left: go left. If both are larger, go right. Otherwise the node separates them, or is one of them, and it is the answer. That is one path, O(h), with no recursion. The general binary tree of lesson 14.6 (LeetCode 236) has no order to steer by and must search both subtrees.</p>
<p><b>A balanced tree from sorted data (LeetCode 108).</b> Make the middle key the root and build each half the same way. The two halves of every range differ in size by at most one, so the height is ⌊log₂ n⌋: 15 keys give height 3 in the worked example. To <b>rebalance</b> an existing tree (LeetCode 1382), read it in order into an array, which is sorted, and build from that: O(n) time and O(n) extra space. The worked example turns the path left by seven sorted inserts, height 6, into a tree of height 2.</p>
<p><b>What the order alone cannot give.</b> "How many keys are smaller than x?" and "which key is k-th?" in O(h) need more than order: every node must also store the size of its subtree. Java's <code>TreeMap</code> does not, which lesson 15.3 returns to.</p>`,
  diagrams: [
    {
      id: "iterator-stack", title: "The iterator's stack is the left spine of what is still to come",
      alt: "The nine-train tree after the second call to next(). 2100 and 3200 have been returned and are greyed out. The stack, drawn on the right with its top first, holds 4000, 4300 and 5100, which are highlighted in the tree. Every key still to come is either on the stack or in the right subtree of a node on the stack: 4600 under 4300, and 6200, 7400 and 8500 under 5100.",
      svg: `<svg viewBox="0 0 640 310" xmlns="http://www.w3.org/2000/svg">
${drawTree({ 2100: "c-mute", 3200: "c-mute", 4000: "c-hl", 4300: "c-hl", 5100: "c-hl" })}
<text class="t-s" x="600" y="58" text-anchor="middle">stack (top)</text>
<rect class="c-hl" x="568" y="66" width="64" height="28" rx="6"/><text class="t" x="600" y="85" text-anchor="middle">4000</text>
<rect class="c-hl" x="568" y="98" width="64" height="28" rx="6"/><text class="t" x="600" y="117" text-anchor="middle">4300</text>
<rect class="c-hl" x="568" y="130" width="64" height="28" rx="6"/><text class="t" x="600" y="149" text-anchor="middle">5100</text>
<text class="t-s" x="20" y="284">After next() returned 2100 and 3200 (grey). Still to come: the stacked nodes</text>
<text class="t-s" x="20" y="302">and their right subtrees (4600; 6200, 7400, 8500). The top, 4000, is the next key.</text>
</svg>`
    },
    {
      id: "successor-walk", title: "The successor of 4600: the last left turn on the way down",
      alt: "The nine-train tree with the search path for 4600 highlighted: 5100, then 3200, 4300 and 4600. At 5100 the path turns left, so 5100 becomes the candidate. At 3200, 4300 and 4600 it turns right, because 4600 is not smaller than those keys, so the candidate stays 5100. 4600 has no right subtree, the walk ends, and the successor is 5100.",
      svg: `<svg viewBox="0 0 640 310" xmlns="http://www.w3.org/2000/svg">
${drawTree({ 5100: "c-alt", 3200: "c-hl", 4300: "c-hl", 4600: "c-hl" }, [[5100, 3200], [3200, 4300], [4300, 4600]])}
<text class="t-s" x="345" y="34">left turn here: candidate 5100</text>
<text class="t-s" x="20" y="284">4600 &lt; 5100: go left and remember 5100. 4600 is not below 3200, 4300 or 4600: go right.</text>
<text class="t t-b" x="20" y="304">The walk falls off below 4600, so successor(4600) = 5100, the last candidate.</text>
</svg>`
    }
  ],
  example: {
    title: "Walking the enquiry index in order, and the queries that order makes cheap",
    tabs: [
      { label: "OrderedWalks.java", file: "practice/examples/m15-l2/OrderedWalks.java",
        output: "tree: 5100(3200(2100, 4300(4000, 4600)), 7400(6200, 8500)), height 3\nconstructor: stack [2100, 3200, 5100]\nnext() #1 = 2100, stack [3200, 5100]\nnext() #2 = 3200, stack [4000, 4300, 5100]\nnext() #3 = 4000, stack [4300, 5100]\nnext() #4 = 4300, stack [4600, 5100]\nnext() #5 = 4600, stack [5100]\nnext() #6 = 5100, stack [6200, 7400]\nnext() #7 = 6200, stack [7400]\nnext() #8 = 7400, stack [8500]\nnext() #9 = 8500, stack []\nlargest stack: 3 nodes for 9 keys\nsuccessor(4300) = 4600, successor(4600) = 5100, successor(8500) = null, successor(4450) = 4600\npredecessor(6200) = 5100, predecessor(2100) = null\nlca(4000, 4600) = 4300, lca(2100, 4600) = 3200, lca(4000, 8500) = 5100, lca(4300, 4600) = 4300\n15 sorted keys -> 4500(2500(1500(1000, 2000), 3500(3000, 4000)), 6500(5500(5000, 6000), 7500(7000, 8000))), height 3\nsorted inserts: height 6; rebuilt from its in-order: 4300(3200(2100, 4000), 5100(4600, 6200)), height 2\n" }
    ],
    note: `<p>Run it with <code>java --source 21 OrderedWalks.java</code>. The stack is printed top first. Follow the call that returns 3200: it pushes 4300 and then 4000, the left spine of 3200's right subtree, so the next key, 4000, is on top. The successor lines show both cases: 4300 has a right subtree, so its successor is the leftmost key there; 4600 has none, so its successor is the ancestor 5100; 4450 is not in the tree at all and still gets an answer. <code>lca(4300, 4600)</code> is 4300 itself, because one key can be the ancestor of the other. The last two lines build balanced trees from sorted keys; heights count edges, so a single node has height 0.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p><code>IteratorStack.java</code> builds the balanced tree of the 15 train numbers 1000, 1500, …, 8000 from the worked example (root 4500) and calls <code>next()</code> four times. Which keys are on the stack, top first, after the fourth call returns 2500?</p>`,
      answer: "[3000, 3500, 4500]", accept: ["[3000, 3500, 4500]", "3000, 3500, 4500", "3000 3500 4500"],
      explain: `<p>The constructor pushes the left spine 4500, 2500, 1500, 1000. The first three calls return 1000, 1500 (pushing its right child 2000) and 2000. The fourth pops 2500 and pushes the left spine of its right subtree, 3500 and then 3000, so the stack reads 3000, 3500, 4500 from the top. <code>IteratorStack.java</code> prints <code>next() #4 = 2500, stack [3000, 3500, 4500]</code>. A common slip is to push only 3500, the right child, which would return 3500 before 3000.</p>` },
    { type: "choose", q: `<p>A full iteration calls <code>next()</code> n times, and a single call can push up to h nodes. What does the whole iteration cost?</p>`,
      options: [
        { t: "O(n): every node is pushed once and popped once over the whole walk", ok: true, why: "Count pushes in total, not per call: each node is pushed exactly once, when the spine containing it is walked, and popped once, so n calls do about 2n stack operations." },
        { t: "O(n · h): n calls of O(h) each", ok: false, why: "That multiplies the worst case of one call by the number of calls, but the expensive calls are rare: the pushes are shared out over the whole walk." },
        { t: "O(n log n): each ArrayDeque push and pop costs O(log n)", ok: false, why: "ArrayDeque.push and pop are O(1) amortised: it is a circular array that doubles when full." },
        { t: "O(h): the stack never holds more than h nodes", ok: false, why: "O(h) is the memory. Returning n keys needs at least n pops." }
      ] },
    { type: "fixbug", q: `<p>This lowest-common-ancestor walk returns 8500 for 4000 and 8500 in the nine-train tree, where the answer is the root 5100. Fix the line under test.</p>`,
      code: "while (true) {\n    if (p < n.key && q < n.key) n = n.left;\n    else if (p > n.key || q > n.key) n = n.right;     // the line under test\n    else return n.key;\n}",
      answer: "else if (p > n.key && q > n.key) n = n.right;",
      accept: ["else if (p > n.key && q > n.key) n = n.right;", "else if (p > n.key && q > n.key) n = n.right", "else if (q > n.key && p > n.key) n = n.right;"],
      explain: `<p>The walk may only move when <i>both</i> keys are on the same side. With <code>||</code>, at the root 8500 alone is larger, so the walk goes right although 4000 is on the left, and it never comes back. With <code>&amp;&amp;</code> neither move applies at 5100, so 5100 is returned. <code>LcaBug.java</code> prints <code>buggy lca(4000, 8500) = 8500</code> and <code>fixed lca(4000, 8500) = 5100</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m15-l2/IteratorStack.java", run: true, output: "next() #1 = 1000, stack [1500, 2500, 4500]\nnext() #2 = 1500, stack [2000, 2500, 4500]\nnext() #3 = 2000, stack [2500, 4500]\nnext() #4 = 2500, stack [3000, 3500, 4500]\n" },
    { file: "practice/examples/m15-l2/LcaBug.java", run: true, output: "buggy lca(4000, 8500) = 8500\nfixed lca(4000, 8500) = 5100\n" }
  ],
  mistakes: [
    { mistake: `<p>Counting a node when it is pushed instead of when it is popped.</p>`, fix: `<p>A pushed node still has its whole left subtree, all smaller keys, in front of it; counting at the push counts in preorder. Count at the pop. P0230#w2 returns the root 2 of <code>[2, 1, 3]</code> as the smallest key.</p>` },
    { mistake: `<p>Testing <code>k == 0</code> before counting the popped node.</p>`, fix: `<p>Count first, then compare, or compare <code>k == 1</code> before decrementing. Testing first returns the (k + 1)-th key: P0230#w1 answers 2 instead of 1 for k = 1.</p>` },
    { mistake: `<p>After a pop, pushing only <code>node.right</code>.</p>`, fix: `<p>The next key is the <i>leftmost</i> node of the right subtree, so push the whole left spine starting at <code>node.right</code>. Pushing the right child alone puts it above smaller keys that are never pushed (P0173#w1 skips 3 in <code>[2, null, 4, 3]</code>).</p>` },
    { mistake: `<p>Counting visits with an <code>int</code> parameter in a recursive in-order walk.</p>`, fix: `<p>Java passes the <code>int</code> by value, so counts made inside the left subtree never reach the caller (P0230#w3). Use a field, an <code>int[]</code> of length one, or the iterative walk.</p>` },
    { mistake: `<p>Building the iterator by copying every key into a list and calling <code>list.remove(0)</code> in <code>next()</code>.</p>`, fix: `<p>The copy needs O(n) memory, which the O(h) requirement rules out, and <code>ArrayList.remove(0)</code> shifts every remaining element, O(n) per call. If you copy at all, keep an index into the list; better, keep the stack.</p>` }
  ],
  production: `<p><b>Cursors and pagination.</b> A database answers <code>ORDER BY</code> and range queries by scanning an index in key order and stopping when it has enough rows, the iterator of this lesson. B+-tree indexes, the kind InnoDB and PostgreSQL use, link their leaf pages, so the scan moves from one page to the next without climbing back up. The same order makes keyset pagination cheap: "the next 20 bookings after PNR 4300" is <code>WHERE pnr &gt; 4300 ORDER BY pnr LIMIT 20</code>, a successor search followed by 20 steps of the walk, O(log n + 20), while <code>OFFSET 100000</code> has to step over all the skipped rows.</p>
<p><b>In Java.</b> <code>TreeMap.higherKey</code>, <code>ceilingKey</code>, <code>lowerKey</code> and <code>floorKey</code> are the successor and predecessor walks of this lesson. In the JDK 21 source, <code>getHigherEntry</code> walks down from the root and, instead of remembering the last left turn in a variable, climbs back up with parent links when it falls off; it reaches the same node. The map's iterators step with the parent-link <code>successor</code> method. <b>Bulk loading.</b> When a database builds an index from existing rows, it sorts them and fills the pages bottom-up instead of inserting keys one by one (PostgreSQL's B-tree build works this way), the same idea as building a balanced tree from a sorted array. Java does it too: <code>new TreeMap&lt;&gt;(sortedMap)</code> calls <code>buildFromSorted</code>, which the JDK 21 source describes as a "Linear time tree building algorithm from sorted data" whose root "is the middlemost element" (lesson 15.3 has the details). In Rail Saathi, "list the trains after 4300, twenty at a time" and "the next departure after 10:15" are walks and successor queries over an ordered index.</p>`,
  deeper: `<p><b>Order statistics.</b> Store in every node the size of its subtree. Then <i>select(k)</i> is one walk: with s = size(left), go left if k ≤ s, return the node if k = s + 1, and otherwise go right looking for the (k − s − 1)-th key. <i>rank(x)</i>, the number of keys below x, adds s + 1 every time the walk goes right. Insert and delete update the sizes on their path, so all of it stays O(h). The JDK has no such class; lesson 15.3 explains the alternatives.</p>
<p><b>Morris traversal: in order with O(1) extra memory.</b> Before descending into a node's left subtree, point the right link of the node's in-order predecessor (the rightmost node on its left) back at the node; when the walk arrives through that thread, remove it and visit the node. Every edge is walked at most twice, so it is O(n) time, but the tree is modified while the walk runs, so nothing else may read it meanwhile.</p>
<p><b>Two iterators as two pointers.</b> One ascending iterator and one descending one (push the right spine, then the right spine of each popped node's left child) behave like the two pointers of lesson 6.1 on a sorted array: "do two keys add up to k?" (LeetCode 653) takes O(n) time and O(h) memory, without copying the tree into an array.</p>
<p><b>Successor with parent links.</b> The JDK's <code>TreeMap.successor</code> climbs with parent links when there is no right subtree. A full iteration with it walks each edge at most twice, so it is also O(n) in total, and it needs no stack. That is one reason <code>TreeMap.Entry</code> pays for a third link.</p>`,
  interview: {
    answer: `<p>"The order of a search tree is a sorted list I never have to build. In-order visits the keys smallest first, and with an explicit stack I can pause that walk: the stack holds the left spine of the part I haven't returned yet, so the top is always the next key. next() pops it and pushes the left spine of its right child. Every node is pushed once and popped once, so a full iteration is O(n), next() is O(1) amortised, and memory is O(h) instead of O(n) for a copy. The k-th smallest is the k-th pop, O(h + k). For the next key after x, I walk from the root as in a search and remember the last node where I turned left: that's the smallest key bigger than x seen so far, it's O(h), and it works even when x isn't in the tree. The lowest common ancestor in a search tree is the first node where the two keys go different ways. And from sorted data, the middle element as the root, recursively, gives height floor of log n. I'd test an empty tree, one node, a left chain and a right chain, and k equal to 1 and to n."</p>`,
    followups: [
      { q: "What if k-th smallest queries come often while the tree changes?", a: "Store each subtree's size in its node. The k-th key is then one walk: go left if k is at most the left size, stop if it's one more, otherwise go right with k reduced by the left size plus one. That's O(h) per query, and insert and delete update the sizes along their path. Java's TreeMap has no sizes, so in Java I'd use a Fenwick tree over compressed values instead." },
      { q: "Can you iterate in order with O(1) extra memory?", a: "Yes, with Morris traversal: before going left, make the in-order predecessor's right link point back to the current node, and remove that link on the second visit. It's O(n) time, but it changes the tree while it runs, so nothing else may read the tree meanwhile. With parent links, the TreeMap way, O(1) memory is possible without changing anything." }
    ]
  },
  recall: {
    line: "In-order = sorted. Pause it with a stack of the left spine: next() pops and pushes the left spine of the popped node's right child (O(1) amortised, O(h) memory). Successor = the last left turn from the root; LCA = the first split; sorted data → the middle key as the root.",
    cards: [
      { front: "Which statement cues point to using a BST's order instead of visiting every node?", back: "The k-th smallest or largest; next() and hasNext() in sorted order; the next larger or previous smaller key; the LCA of two keys; building or rebalancing a tree from sorted data." },
      { front: "What is the invariant of the BST iterator?", back: "The stack holds the left spine of the part not yet returned, smallest on top. next() pops the top and pushes the left spine of its right child." },
      { front: "What does iterating a whole BST with the stack iterator cost?", back: "O(n) in total, because each node is pushed once and popped once: next() is O(1) amortised and O(h) in the worst case for one call. Memory is O(h)." },
      { front: "How do you find the successor of x from the root, without parent links?", back: "Walk as in a search. When x < node.val, record node as the candidate and go left; otherwise go right. The last candidate is the smallest key greater than x. O(h)." },
      { front: "Java pitfall when counting visits in a recursive in-order walk?", back: "An int parameter is passed by value, so counts made in the left subtree are lost. Use a field, an int[1], or the iterative stack walk." }
    ]
  },
  references: [
    { title: "Sedgewick and Wayne, Algorithms (4th edition), 3.2 Binary Search Trees: ordered operations", url: "https://algs4.cs.princeton.edu/32bst/" },
    { title: "Java SE 21 API: NavigableMap (higherKey, ceilingKey, lowerKey, floorKey)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/NavigableMap.html" },
    { title: "Use The Index, Luke: paging through results without OFFSET", url: "https://use-the-index-luke.com/no-offset" }
  ],
  quick: [
    { type: "short", q: "In the nine-train tree (root 5100), what is the lowest common ancestor of 2100 and 4000?",
      answers: ["3200"], why: "At 5100 both keys are smaller, so the walk goes left. At 3200, 2100 is smaller and 4000 larger: the paths split, so 3200 is the answer." },
    { type: "single", q: "What does one call to next() of the stack iterator cost?",
      options: [
        { t: "O(h) in the worst case and O(1) amortised", ok: true, why: "One call may push a whole left spine, but over a full walk every node is pushed and popped once." },
        { t: "O(1) in the worst case", ok: false, why: "A call that pops a node whose right subtree has a long left spine pushes that whole spine." },
        { t: "O(log n) amortised, for every tree", ok: false, why: "The amortised cost is O(1) whatever the shape; the height only bounds one call and the memory." },
        { t: "O(n) amortised, because the stack can hold n nodes", ok: false, why: "A chain can put n nodes on the stack, but each is pushed only once in the whole walk." }
      ] },
    { type: "single", q: "You build a tree from 31 sorted keys by putting the middle key at the root, recursively. What is its height, counted in edges?",
      options: [
        { t: "4", ok: true, why: "31 = 2⁵ − 1, so every range splits evenly and the tree is perfect with five levels: height 4 = ⌊log₂ 31⌋." },
        { t: "5", ok: false, why: "Five is the number of levels; the height counts edges on the longest path." },
        { t: "30", ok: false, why: "That is the height of the path you get by inserting sorted keys one at a time." },
        { t: "3", ok: false, why: "A tree of height 3 holds at most 15 keys." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"The k-th smallest\" or \"the k-th largest\" in a binary search tree",
      "An iterator with next() and hasNext() over a BST in sorted order, with O(h) memory",
      "The next larger or previous smaller key, or the floor or ceiling of a value, in a given BST",
      "The lowest common ancestor of two keys in a BST",
      "A sorted array or list to a height-balanced BST, or rebalancing a lopsided one"
    ],
    not: [
      "Not for the LCA in a plain binary tree (LeetCode 236): with no order to steer by, search both subtrees (lesson 14.6)",
      "Not for the k-th smallest of an unsorted array or a stream: a heap of size k or quickselect (M12)",
      "Not for many rank or k-th queries on changing data: store subtree sizes, or use a Fenwick tree over compressed values (15.3, M24)"
    ]
  },
  idea: "In-order is sorted order: walk it lazily with a stack of the left spine, and let the order steer every query (successor, LCA, k-th) down a single path.",
  invariant: "// stack = the left spine of the part not yet returned, smallest on top, so stack.peek() is the next key in order",
  correctness: `<p><b>The iterator</b> (loop invariant over the calls). Claim: before each call, the keys not returned yet are exactly the keys of the stacked nodes and of their right subtrees, and the top is the smallest of them. <i>Initialisation:</i> the constructor pushes the left spine of the root. Every node of the tree is either on that spine or in the right subtree of a spine node, so all keys are covered, and the top, the leftmost node, is the minimum. <i>Maintenance:</i> next() pops the top t, the smallest remaining key, and returns it. The keys still to come are the other stacked nodes with their right subtrees, plus t's right subtree. Pushing the left spine of t.right replaces that subtree by its spine and the spines' right subtrees, the same keys. The new top is the leftmost node of t.right, the smallest key there; every other stacked node is an ancestor of t whose left subtree contains t, so it is larger than everything in t's subtree. <i>Termination:</i> each call returns one key, so after n calls the stack is empty and hasNext() is false. The keys came out in increasing order, each exactly once.</p>
<p><b>Successor from the root.</b> Invariant: <code>best</code> is the smallest key greater than x among the nodes visited, and any key in the open interval (x, best) lies in the subtree of <code>node</code>. When x &lt; node.val, node.val is such a key and lies in best's left subtree, so it is smaller than best: it becomes best, and keys between x and it can only be in node.left. When x ≥ node.val, the node and its left subtree hold only keys ≤ x, so the walk loses nothing by going right. When <code>node</code> is null the interval holds no key, so best is the answer (or null if no key exceeds x).</p>
<p><b>The LCA.</b> If both keys are smaller than node.val, both lie in the left subtree, so the left child is a deeper common ancestor and the walk is right to move. The same holds on the right. Otherwise one key is at most node.val and the other at least node.val: they lie in different subtrees, or one of them is the node, so no child of the node contains both, and the node is the deepest common ancestor.</p>
<p><b>The balanced build.</b> Each call takes the middle of its range, so the two halves differ in size by at most one. By induction on the range size m, the result has height ⌊log₂ m⌋, and its in-order sequence is the left half, the middle, the right half, which is the sorted input, so it is a search tree.</p>`,
  cost: `<p><b>In-order with a stack.</b> Each node is pushed once and popped once: O(n) time for the whole walk and O(h) memory. Stopping after k pops costs k pops and at most k + h + 1 pushes, O(h + k).</p>
<p><b>The iterator.</b> <code>next()</code> is O(1) amortised and O(h) for one call in the worst case; <code>hasNext()</code> is O(1). <code>ArrayDeque.push</code> and <code>pop</code> are O(1) amortised, because the deque is a circular array that doubles when it fills. Memory is O(h): about log₂ n references for a balanced tree, n for a chain. A copied list costs O(n) memory instead, and calling <code>ArrayList.remove(0)</code> in each <code>next()</code> makes every call O(n).</p>
<p><b>Successor, predecessor and LCA.</b> One path from the root with O(1) work per node: O(h) time and O(1) space. <code>TreeMap.higherKey</code> and its relatives are O(log n) because the tree is balanced.</p>
<p><b>Building.</b> From a sorted array, one node per key: O(n) time, recursion depth O(log n). Rebalancing (1382): the in-order walk O(n), an array of n keys, then the build: O(n) time and O(n) extra space.</p>`,
  template: {
    file: "practice/templates/m15-l2.java",
    varies: `<p>What varies between problems: the <b>direction</b> (reverse in-order, pushing right spines, for the k-th largest or a descending iterator); the <b>stopping rule</b> (after k pops, or at the first key at least x); <b>strict or not</b> in the successor and predecessor walks (<code>x &lt; node.val</code> gives the higher key, <code>x &lt;= node.val</code> the ceiling); and <b>what you do at each visit</b> (count, compare with the previous key, collect into a list).</p>`
  },
  trace: {
    widget: "tree", engine: "bst-iterator",
    input: { tree: [50, 30, 70, 20, 40, 60, 80, 10, null, 35] },
    intro: `<p>The constructor pushes a left spine of four nodes. Predict each key pushed and popped, and the size of the stack after every <code>next()</code>. Watch the call that pops 30: its right child 40 has a left child of its own, so that call pushes two nodes before it returns. The largest the stack ever gets is the length of the longest left spine, not the number of keys.</p>`,
    second: { input: { tree: [40, 20, 60, null, 30, 50, null, 25, 35] }, columns: ["returns", "stack"],
      intro: `<p>Now a second tree, without the visualiser: 20 has no left child, and its right child 30 has two children. Fill one row per call to <code>next()</code>: the key it returns, and the stack right after the call, top first, written as keys such as <code>[25, 30, 40]</code>.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in the BST iterator",
    code: "class BSTIterator {\n    private final Deque<TreeNode> stack = new ArrayDeque<>();\n\n    BSTIterator(TreeNode root) { pushLeft([[1]]); }\n\n    boolean hasNext() { return [[2]]; }\n\n    int next() {\n        TreeNode node = stack.pop();\n        pushLeft([[3]]);\n        return node.val;\n    }\n\n    private void pushLeft(TreeNode node) {\n        for (; node != null; node = [[4]]) stack.push(node);\n    }\n}",
    blanks: [
      { answer: "root", options: ["root", "root.left", "root.right"], why: "The constructor must push the whole left spine starting at the root, so that the minimum ends on top. root.left would never return the root itself; root.right would start the walk in the wrong subtree." },
      { answer: "!stack.isEmpty()", options: ["!stack.isEmpty()", "stack.size() > 1", "stack.isEmpty()"], why: "A key remains exactly while the stack is not empty. size() > 1 stops one key early, and isEmpty() is the opposite of the contract." },
      { answer: "node.right", options: ["node.right", "node.left", "node"], why: "The keys after the popped node start at the leftmost node of its right subtree. Its left spine was already pushed and returned, and pushing node again would return it, and the keys before it, forever." },
      { answer: "node.left", options: ["node.left", "node.right", "null"], why: "pushLeft walks down left links. Following right links pushes a zigzag with larger keys above smaller ones, and null pushes only one node." }
    ]
  },
  ladder: {
    warmup: ["P0530"],
    core: ["P0230", "P0173", "P0235"],
    stretch: ["P0099", "P0538"],
    disguised: ["P0981"],
    deeper: [
      { title: "AtCoder ABC 241 D Sequence Query (walk k steps from a floor or ceiling)", url: "https://atcoder.jp/contests/abc241/tasks/abc241_d" }
    ]
  },
  bugs: [{ ref: "P0230#w1" }, { ref: "P0230#w2" }, { ref: "P0173#w1" }, { ref: "P0173#w2" }],
  whatIf: [
    { q: "What if k-th smallest queries arrive many times while the tree changes?", a: "Walking k steps each time costs O(h + k). Store subtree sizes in the nodes (an order-statistic tree) for O(h) per query and update; Java's TreeMap has none, so in Java a Fenwick tree over compressed values (M24) is the usual answer." },
    { q: "What if you need the k-th largest, or a descending iterator?", a: "Mirror everything: push the right spine, and after each pop push the right spine of the popped node's left child. Or, when n is known, ask for the (n − k + 1)-th smallest." },
    { q: "What if every node has a parent link?", a: "The successor no longer needs the root: take the leftmost node of the right subtree, or else climb while you are your parent's right child. TreeMap does exactly this, and a full iteration then needs O(1) extra memory." },
    { q: "What if memory must be O(1) and there are no parent links?", a: "Only Morris traversal, which threads the tree temporarily and restores it. If the tree must not be changed, even briefly, O(h) memory for the stack or the recursion is the price." }
  ],
  contrast: {
    pattern: "tree-dfs",
    text: `<p><b>A full tree traversal, or a walk steered by order?</b> In a plain binary tree nothing tells you where a key is, so the LCA (LeetCode 236), the k-th value or a successor need a traversal of the whole tree, O(n), usually recursive. In a search tree every comparison tells you which side to take, so the same questions become single-path walks, O(h), naturally written as loops. The cue is a sortedness promise in the statement ("binary search tree", "ordered"): when you see it, ask which side each comparison rules out before writing a full DFS.</p>`
  }
};
