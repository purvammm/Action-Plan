// Lesson 14.3 · Level order. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m14-l3/.

// Diagram helpers: a tree in LeetCode's level order, drawn in in-order columns, one row per depth.
function shape(level) {
  if (!level.length || level[0] == null) return [];
  const mk = (val, depth) => ({ val, depth, left: null, right: null });
  const root = mk(level[0], 0), all = [root], queue = [root];
  for (let i = 1; i < level.length; i += 2) {
    const p = queue.shift();
    if (level[i] != null) { p.left = mk(level[i], p.depth + 1); all.push(p.left); queue.push(p.left); }
    if (i + 1 < level.length && level[i + 1] != null) { p.right = mk(level[i + 1], p.depth + 1); all.push(p.right); queue.push(p.right); }
  }
  let col = 0;
  (function walk(n) { if (!n) return; walk(n.left); n.col = col++; walk(n.right); })(root);
  return all;
}
function drawTree(level, o) {
  const all = shape(level), r = o.r || 17;
  const X = n => o.x + n.col * o.dx, Y = n => o.y + n.depth * o.dy;
  const edges = all.flatMap(n => [n.left, n.right].filter(Boolean).map(c => `<path class="ln" d="M ${X(n)} ${Y(n)} L ${X(c)} ${Y(c)}"/>`)).join("");
  const nodes = all.map(n => {
    const note = o.note ? o.note(n.val) : "";
    return `<circle class="${o.cls ? o.cls(n.val, n.depth) : "c-box"}" cx="${X(n)}" cy="${Y(n)}" r="${r}"/><text class="t" x="${X(n)}" y="${Y(n) + 5}" text-anchor="middle">${n.val}</text>` +
      (note ? `<text class="t-s t-b" x="${X(n) + r + 2}" y="${Y(n) - r + 8}">${note}</text>` : "");
  }).join("");
  return edges + nodes;
}
const queueRow = (x, y, vals) => vals.map((v, i) => `<rect class="c-box" x="${x + i * 40}" y="${y}" width="36" height="26" rx="5"/><text class="t" x="${x + i * 40 + 18}" y="${y + 18}" text-anchor="middle">${v}</text>`).join("");

const NET = [12, 7, 9, 3, 5, null, 4, null, null, 1];
const SPARSE = [12, 7, 9, 3, null, null, 4, 1, null, null, 6];
const IDX = { 12: 0, 7: 1, 9: 2, 3: 3, 4: 6, 1: 7, 6: 14 };

export default {
  id: "m14-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m14-l2", "m11-l6"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Level order visits the root, then every node one step below it, then every node two steps below, each level from left to right. A queue does this on its own: nodes leave in the order they arrived, and children always arrive after the rest of their parent's level. To know where one level ends and the next begins, read the queue's size at the start of each round and take exactly that many nodes.</p>`,
  analogy: {
    text: `<p>A cancellation notice spread by phone. The hub calls the two stations one stop away and writes their names at the bottom of a shared list. Whoever is next on the list is called, and the stations they are responsible for are added to the bottom. Because the list is worked from the top, every station one stop away is called before any station two stops away.</p>`,
    limit: `<p>Real calls run in parallel, while the queue handles one node at a time; and nothing on the list marks where one round ends, which is why the code freezes the queue's size at the start of each round.</p>`
  },
  how: `<p><b>The queue invariant.</b> Offer the root. Then repeat while the queue is not empty: poll a node, visit it, and offer its children that are not <code>null</code>, left first. Claim: at every moment the queue holds nodes from at most two neighbouring levels, all of the shallower level in front, each level in left-to-right order. Polling a node of level d and offering its children at the back keeps the claim, because the children belong to level d + 1 and arrive after every node of level d + 1 offered by nodes further left. So the nodes leave level by level, which is breadth-first search on a tree.</p>
<p><b>Level sizes.</b> To group the values by level, read <code>int size = queue.size()</code> at the start of each round and poll exactly <code>size</code> nodes. At that moment the queue holds one whole level and nothing else, so those polls are the level; the children offered during the round are the next level and wait behind. The size must be read once, before the polls: a loop condition <code>k &lt; queue.size()</code> is re-evaluated after children have joined, and the level swallows part of the next one (P0102#w1).</p>
<p><b>What does one round return?</b> The thread of this module still applies, one level up: a round turns "the queue holds level d" into "level d is recorded and the queue holds level d + 1". Every variation below changes only what a round records, never the order of the queue.</p>
<p><b>Zigzag (LeetCode 103).</b> Record every second level from right to left. Keep the queue exactly as before and write the values of odd levels at the front of the level's list, with <code>addFirst</code> on an <code>ArrayDeque</code>, or reverse that list at the end of the round. Offering the children in reverse order on odd levels looks equivalent but scrambles every level below.</p>
<p><b>Right side view (199).</b> The node seen from the right on each level is the last one polled in its round, <code>k == size − 1</code>. A depth-first version also works: a preorder that walks right before left and records the first node met at each new depth. Walking left first records the left view instead (the first Try it task).</p>
<p><b>Other one-line variations.</b> The average of each level (637) or its largest value (515) is a sum or a maximum per round; the bottom-left value (513) is the first node of the last round. The minimum depth (111) is the round in which the first leaf is polled, so breadth-first search can stop there without exploring the rest of the tree, which a plain depth-first search cannot.</p>
<p><b>Width with indices (662).</b> The width of a level counts the gaps between its two end nodes, as if the level were full. Number the nodes as a heap does: the root is 0 and the children of index i are 2i + 1 and 2i + 2. A level's width is then its last index minus its first index plus 1, and the last round's front and back of the queue give both ends. Indices double at every level, so on a tree 3 000 levels deep they leave the range of any integer type: a right-going chain reaches a negative <code>int</code> index at depth 31 (the second tab). Java's arithmetic wraps around, which happens to keep <code>last − first + 1</code> right while the true width fits, but every other use of such an index is wrong. Re-base instead: at the start of each level, subtract the level's first index from every index before computing the children, so indices never exceed about twice the level's width.</p>
<p><b>Next pointers (116).</b> Each node of a perfect tree gets a <code>next</code> reference to the node on its right in the same level, and the last node of a level gets <code>null</code>. With a queue, set <code>node.next = queue.peek()</code> for every node except the last of its round. With O(1) extra memory, use the level above, which is already linked: walk it through its <code>next</code> pointers, and for each node set <code>node.left.next = node.right</code> and <code>node.right.next = node.next == null ? null : node.next.left</code>, then move down to the leftmost node's left child. The check for <code>null</code> matters at the last node of every level (the third Try it task).</p>
<p><b>Levels without a queue.</b> A preorder that passes the depth down produces the same groups: on reaching depth d for the first time, add an empty list; append each node to the list of its depth. Preorder meets each level from left to right because it always walks left before right. It uses O(h) stack instead of the queue's O(width) memory.</p>
<p><b>What it costs.</b> Every node is offered once and polled once, and <code>ArrayDeque.offer</code> and <code>poll</code> are amortised O(1), so O(n) time. The queue holds at most two neighbouring levels at once, so its peak is O(width); a perfect tree's last level holds about n/2 nodes, while a chain holds one node per round. <code>ArrayDeque</code> rejects <code>null</code>, so test the root before offering it: the empty tree must return <code>[]</code> (P0102#w3). A <code>LinkedList</code> accepts <code>null</code> but allocates a node object for every element.</p>`,
  diagrams: [
    {
      id: "rounds", title: "Each round of the queue is one level",
      alt: "The branch-line network: 12 at level 0; 7 and 9 at level 1; 3, 5 and 4 at level 2; 1 at level 3. Even levels are highlighted. Beside the tree, the queue at the start of each round, front first: round 1 holds 12, size 1; round 2 holds 7 and 9, size 2; round 3 holds 3, 5 and 4, size 3; round 4 holds 1, size 1. During a round, the children of the polled nodes join the back of the queue and wait for the next round.",
      svg: `<svg viewBox="0 0 640 280" xmlns="http://www.w3.org/2000/svg">
${drawTree(NET, { x: 30, y: 40, dx: 44, dy: 60, cls: (v, d) => d % 2 === 0 ? "c-hl" : "c-alt" })}
<text class="t t-b" x="350" y="22">queue at the start of a round</text>
<text class="t-s" x="350" y="46">round 1, size 1</text>${queueRow(470, 30, [12])}
<text class="t-s" x="350" y="106">round 2, size 2</text>${queueRow(470, 90, [7, 9])}
<text class="t-s" x="350" y="166">round 3, size 3</text>${queueRow(470, 150, [3, 5, 4])}
<text class="t-s" x="350" y="226">round 4, size 1</text>${queueRow(470, 210, [1])}
<text class="t-s" x="8" y="270">Read size first, poll exactly size nodes; the children they offer form the next round.</text>
</svg>`
    },
    {
      id: "width-indices", title: "Width with heap indices counts the gaps",
      alt: "A sparse tree: 12 at the top with children 7 and 9; 7 has a left child 3; 9 has a right child 4; 3 has a left child 1; 4 has a right child 6. Each node carries its heap index, with the root at 0 and the children of i at 2i + 1 and 2i + 2: 12 is 0, 7 is 1, 9 is 2, 3 is 3, 4 is 6, 1 is 7, 6 is 14. The widths per level are 1, 2, 6 − 3 + 1 = 4 and 14 − 7 + 1 = 8, so the widest level is the last one. Re-basing each level to start at 0 keeps the indices small.",
      svg: `<svg viewBox="0 0 640 290" xmlns="http://www.w3.org/2000/svg">
${drawTree(SPARSE, { x: 30, y: 40, dx: 50, dy: 60, cls: v => [1, 6].includes(v) ? "c-hl" : "c-box", note: v => "i=" + IDX[v] })}
<text class="t t-b" x="400" y="46">level 0: width 1</text>
<text class="t t-b" x="400" y="106">level 1: 2 − 1 + 1 = 2</text>
<text class="t t-b" x="400" y="166">level 2: 6 − 3 + 1 = 4</text>
<text class="t t-b" x="400" y="226">level 3: 14 − 7 + 1 = 8</text>
<text class="t-s" x="8" y="266">Children of index i: 2i + 1 and 2i + 2. Width = last − first + 1, gaps included.</text>
<text class="t-s" x="8" y="284">Subtract each level's first index before doubling, or deep trees overflow any integer type.</text>
</svg>`
    }
  ],
  example: {
    title: "Disruption announcements level by level, then width and next pointers",
    tabs: [
      { label: "Announcements.java", file: "practice/examples/m14-l3/Announcements.java",
        output: "levels:     [[12], [7, 9], [3, 5, 4], [1]]\nzigzag:     [[12], [9, 7], [3, 5, 4], [1]]\nright view: [12, 9, 4, 1]\ndepth-first levels agree: true\nempty network: [] []\n" },
      { label: "WidthAndLinks.java", file: "practice/examples/m14-l3/WidthAndLinks.java",
        output: "widths of [12, 7, 9, 3, null, null, 4, 1, null, null, 6]: widest level 8\nright-going chain, raw int index at depth 30: 2147483646\nright-going chain, raw int index at depth 31: -2\nlinked level: 40 -> null\nlinked level: 20 -> 60 -> null\nlinked level: 10 -> 30 -> 50 -> 70 -> null\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 File.java</code>. In <code>Announcements</code> all four methods share one loop and differ in a single line: what a round records. The zigzag reverses level 1 only in the output, by writing at the front of the level's deque. The empty network gives <code>[]</code> because the root is tested before it is offered. In <code>WidthAndLinks</code> the last level of the sparse tree has width 8 although it holds two stations, because the six positions between them count. Without re-basing, the index of a right-going chain is 2<sup>d+1</sup> − 2 at depth d: one below <code>Integer.MAX_VALUE</code> at depth 30, and past it at depth 31, where it wraps to −2. The perfect tree is linked with no queue at all, by walking each finished level through its <code>next</code> pointers.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>This depth-first "right side view" records the first node it meets at each depth, but it walks the <i>left</i> child first. The tree is 1 with children 2 and 3, and 2 has a left child 4. What does it return?</p>`,
      answer: "[1, 2, 4]", accept: ["[1, 2, 4]", "1, 2, 4", "1 2 4", "[1,2,4]"],
      explain: `<p>Walking left first, the first node met at depth 1 is 2, not 3, so it records the left view, <code>[1, 2, 4]</code>. The right side view is <code>[1, 3, 4]</code>: 4 is still seen from the right, because nothing stands to its right on level 2. Walk right before left, or take the last node of each round in the queue version. <code>LeftFirstView.java</code> prints both.</p>` },
    { type: "choose", q: `<p>A tree of 10⁵ nodes has a leaf at depth 2 and its other leaves near depth 50. You need the minimum depth. Which approach does the least work?</p>`,
      options: [
        { t: "Level order, returning in the round where the first leaf is polled", ok: true, why: "Rounds go in depth order, so the first leaf found is the shallowest, and the search stops after the first three levels." },
        { t: "Depth-first recursion: 1 + min(minDepth(left), minDepth(right))", ok: false, why: "It must explore every branch to compare them, so it visits all 10⁵ nodes; it is also wrong for a node with one child unless that case is handled." },
        { t: "An inorder walk that records the depth of every leaf", ok: false, why: "It visits every node; the order of the visits does not help to stop early." },
        { t: "Level order, but finish all levels and take the smallest leaf depth", ok: false, why: "Correct, but it throws away the reason for using a queue: the first leaf polled is already the answer." }
      ] },
    { type: "fixbug", q: `<p>This O(1)-memory linking of next pointers throws a <code>NullPointerException</code> on the perfect tree <code>[1, 2, 3, 4, 5, 6, 7]</code>. Fix the second assignment.</p>`,
      code: "for (Node node = leftmost; node != null; node = node.next) {\n    node.left.next = node.right;\n    node.right.next = node.next.left;\n}",
      answer: "node.right.next = node.next == null ? null : node.next.left;",
      accept: ["node.right.next = node.next == null ? null : node.next.left;", "node.right.next = node.next == null ? null : node.next.left", "node.right.next = (node.next == null) ? null : node.next.left;", "node.right.next = node.next != null ? node.next.left : null;"],
      explain: `<p>The last node of every level has <code>next == null</code>, so <code>node.next.left</code> dereferences <code>null</code>; its right child is the last node of the level below and must point to <code>null</code>. <code>NextBug.java</code> prints <code>buggy: NullPointerException</code>, then the linked level <code>4 -&gt; 5 -&gt; 6 -&gt; 7 -&gt; null</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m14-l3/LeftFirstView.java", run: true, output: "left first:  [1, 2, 4]\nright first: [1, 3, 4]\n" },
    { file: "practice/examples/m14-l3/NextBug.java", run: true, output: "buggy: NullPointerException\nfixed: 4 -> 5 -> 6 -> 7 -> null\n" }
  ],
  mistakes: [
    { mistake: `<p>Using <code>queue.size()</code> as the loop bound while children are being offered.</p>`, fix: `<p>The bound moves as children join, so a level takes in nodes of the next one: P0102#w1 returns <code>[[1, 2], [3]]</code> for <code>[1, 2, 3]</code>. Read <code>int size = queue.size()</code> once, before the polls.</p>` },
    { mistake: `<p>Calling <code>push</code> on the queue, or mixing <code>push</code> with <code>poll</code>.</p>`, fix: `<p><code>push</code> inserts at the head and <code>poll</code> takes from the head, which is a stack, so the last child in comes out first (P0102#w2). For a queue, pair <code>offer</code> (or <code>add</code>) with <code>poll</code>.</p>` },
    { mistake: `<p>Offering the root without testing it, so the empty tree crashes.</p>`, fix: `<p><code>ArrayDeque</code> throws <code>NullPointerException</code> on <code>offer(null)</code> (P0102#w3). Return <code>[]</code> for the empty tree, or test before offering: the empty tree has no levels, not one empty level.</p>` },
    { mistake: `<p>Building the zigzag by offering the children right first on odd levels.</p>`, fix: `<p>That changes the queue order for every level below, which then comes out scrambled. Keep the queue order fixed and reverse only what is written: <code>addFirst</code> on the level's deque, or <code>Collections.reverse</code> at the end of the round.</p>` },
    { mistake: `<p>For width, counting the nodes of a level, or letting the heap indices double without limit.</p>`, fix: `<p>The width counts the gaps between the two ends, so it needs positions, not a count. Positions double every level and overflow a <code>long</code> beyond depth 62; subtract each level's first index before computing the children's indices.</p>` }
  ],
  production: `<p>Level-by-level processing appears wherever "how many steps away" matters. PostgreSQL evaluates a <code>WITH RECURSIVE</code> query iteratively: a working table holds the rows produced in the previous round, and each round computes the next rows from it, so a query over a reporting hierarchy or a parts list produces one level per round, which is the level-size loop of this lesson written in SQL. Social networks show connection degrees (first, second, third) that are rounds of a breadth-first search from you. Network protocols that flood a message carry a hop limit, such as IP's time-to-live, and each hop is one level. Cheney's copying garbage collector copies live objects breadth-first and uses the new memory area itself as the queue, with one pointer for the front and one for the back, so it needs no extra memory for the traversal. Web crawlers often cap how many links deep they follow from a start page, which is a cap on the number of rounds. In Rail Saathi, a disruption notice goes out one ring of stations at a time, and a departures board that shows one row per distance from the hub is a level order.</p>`,
  deeper: `<p><b>Memory: queue against stack.</b> Breadth-first search holds up to a whole level, about n/2 nodes for a perfect tree; depth-first search holds one path, about log₂ n frames for the same tree. For a chain the comparison reverses. Choose by the question first and by the shape of the tree second.</p>
<p><b>Next pointers on any tree (117).</b> Without the perfect shape, the children of a level are not in fixed places. Walk the linked level as before and keep a dummy head and a tail for the level below: append each existing child to the tail. When the level is done, the level below is linked and starts at <code>dummy.next</code>. Still O(n) time and O(1) extra memory.</p>
<p><b>Vertical order (987).</b> Give each node a row (its depth) and a column (left child: column − 1, right child: column + 1), collect (column, row, value) triples in a level-order or depth-first pass, and sort by column, then row, then value. The traversal order no longer decides the output; the sort does, at O(n log n).</p>
<p><b>Iterative deepening.</b> Run a depth-first search limited to depth 0, then 1, then 2, and so on. It visits the levels in order with only O(h) memory, at the cost of revisiting the top levels; on a tree with branching factor at least 2 the repeated work is at most a constant factor. Game-playing programs use it when memory is the limit.</p>
<p><b>Level order of a complete tree is free.</b> A complete tree stored in an array, such as a binary heap, already lists its nodes in level order: index 0, then 1 and 2, then 3 to 6. Printing level d means printing indices 2<sup>d</sup> − 1 to 2<sup>d+1</sup> − 2.</p>`,
  interview: {
    answer: `<p>"I'd do a breadth-first search with an ArrayDeque as a queue. If the root is null I return an empty list; otherwise I offer the root. Then, while the queue isn't empty, I read its size first, because at that moment it holds exactly one level, and I poll that many nodes: each value goes into the current level's list, and each child that isn't null goes to the back of the queue, left before right. After the inner loop I add the level to the result. The invariant is that at the start of every round the queue holds one whole level in left-to-right order, and the children offered during the round are exactly the next level. Each node is offered once and polled once, so it's O(n) time, and the queue holds at most about one level, O(width), which is up to n over 2 for a perfect tree. For variants I only change what a round records: the last node for a right side view, writing at the front on odd levels for zigzag, a sum for averages. I'd test the empty tree, a single node, a chain and a tree where one level has a gap."</p>`,
    followups: [
      { q: "Why not use the loop condition k < queue.size()?", a: "Because the size changes during the round: every polled node may add two children. The condition is re-evaluated after they join, so the round takes in nodes of the next level. Reading the size once fixes the boundary." },
      { q: "Can you produce the levels without a queue?", a: "Yes, with a preorder that passes the depth: when depth equals the number of lists, add a new list, then append the value to the list of its depth. Preorder meets each level from left to right. It uses O(h) stack instead of O(width) queue memory." }
    ]
  },
  recall: {
    line: "Offer the root; each round, read size = queue.size() once and poll exactly size nodes, offering their children at the back. O(n) time, O(width) queue.",
    cards: [
      { front: "Which statement cues point to level order?", back: "\"level by level\", \"each row\", \"seen from the right\", \"zigzag\", \"average per level\", \"width\", \"the shallowest leaf\" or \"nodes k steps away\"." },
      { front: "Invariant of the level-size loop?", back: "At the start of each round the queue holds exactly one whole level, left to right; the children offered during the round are the next level, waiting behind it." },
      { front: "Cost of level order, and where the memory goes?", back: "O(n) time: each node is offered and polled once, amortised O(1) each on ArrayDeque. O(width) memory for the queue, up to about n/2 nodes for a perfect tree." },
      { front: "Java pitfalls in the level loop?", back: "Read queue.size() once before the polls; pair offer with poll (push makes it a stack); ArrayDeque rejects null, so test the root before offering it." },
      { front: "How do you measure the width of a level with gaps?", back: "Heap indices (children of i are 2i + 1 and 2i + 2); width = last − first + 1. Re-base each level to start at 0, or the indices overflow on deep trees." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Breadth-first search", url: "https://cp-algorithms.com/graph/breadth-first-search.html" },
    { title: "Java SE 21 API: ArrayDeque", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayDeque.html" },
    { title: "PostgreSQL documentation: WITH queries (recursive query evaluation)", url: "https://www.postgresql.org/docs/current/queries-with.html" }
  ],
  quick: [
    { type: "single", q: "At the start of a round in the level-size loop, what exactly does the queue hold?",
      options: [
        { t: "All the nodes of one level, left to right, and nothing else", ok: true, why: "The previous round polled the whole previous level and offered exactly its children, which form this level." },
        { t: "The nodes of the current level and some of the next", ok: false, why: "That is true in the middle of a round, which is why the size is read before the polls, not during them." },
        { t: "The nodes on the path from the root to the current node", ok: false, why: "That is what the stack of a depth-first traversal holds." },
        { t: "Every node not yet visited", ok: false, why: "Deeper nodes have not been offered yet; they join only when their parent is polled." }
      ] },
    { type: "short", q: "Level order of the tree [8, 3, 10, null, 6, null, 14]: how many nodes does the queue hold at the start of the third round?",
      answers: ["2", "two"], why: "Round 1 polls 8 and offers 3 and 10. Round 2 polls 3, which offers 6, and 10, which offers 14. So round 3 starts with 6 and 14." },
    { type: "single", q: "Heap indices give the root 0 and the children of i the indices 2i + 1 and 2i + 2. A level holds nodes at indices 9 and 14 only. What is its width?",
      options: [
        { t: "6", ok: true, why: "last − first + 1 = 14 − 9 + 1: the two end nodes and the four positions between them." },
        { t: "2", ok: false, why: "That counts the nodes, but the width counts the gaps between the two ends too." },
        { t: "5", ok: false, why: "14 − 9 counts the steps between the ends, one short of the positions." },
        { t: "15", ok: false, why: "That is the last index plus one, which would only be the width if the level started at index 0." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Level by level\", \"each row\", \"from top to bottom, left to right\"",
      "Something per level: the rightmost or leftmost node, an average, a maximum, a zigzag",
      "The width of a level, or linking each node to the next one on its level",
      "The shallowest node with a property, such as the minimum depth, where the search can stop early"
    ],
    not: [
      "Not when a node's answer needs its children's answers (sizes, heights, balance): recursion from the bottom (14.1, 14.4)",
      "Not when the order is \"before or after its descendants\" or sorted order in a search tree: a stack (14.2)",
      "Not when distances run through parents as well as children: add parent links first, then a breadth-first search on the graph (14.6)"
    ]
  },
  idea: "A queue releases nodes in order of depth, and freezing its size at the start of each round cuts the stream into whole levels.",
  invariant: "// at the start of each round, queue holds exactly one whole level, left to right; size = queue.size() is read before the polls",
  correctness: `<p><b>Loop invariant.</b> Claim: at the start of round d (counting from 0), the queue holds exactly the nodes of depth d, from left to right, and the result holds levels 0 to d − 1. <i>Initialisation:</i> before round 0 the queue holds the root, the only node of depth 0, and the result is empty. <i>Maintenance:</i> round d reads <code>size</code>, the number of nodes at depth d, and polls exactly those, in left-to-right order, appending them to level d. Every node of depth d + 1 is a child of exactly one node of depth d, and is offered when its parent is polled. Parents are polled from left to right and each offers its left child before its right child, so the children arrive in left-to-right order of depth d + 1. After the round, the queue holds exactly level d + 1 and the result has gained level d. <i>Termination:</i> the first depth with no nodes leaves the queue empty and ends the loop, so the result holds every level, each in order.</p>
<p><b>Why the size must be frozen.</b> The argument uses the fact that round d polls exactly the nodes of depth d. Re-reading the size in the loop condition breaks it at the first node that offers a child before the round is over.</p>
<p><b>Next pointers in O(1) memory.</b> Invariant: when the outer loop reaches a level, that level is linked left to right. For each node of the level, its left child's successor is its right child, and its right child's successor is the left child of the node's successor on its level, or <code>null</code> at the end. In a perfect tree every node of the level has both children, so this links the whole level below, which restores the invariant one level down.</p>`,
  cost: `<p><b>Time.</b> Each node is offered once and polled once; <code>ArrayDeque.offer</code> and <code>poll</code> are amortised O(1) (the array doubles when full), and <code>ArrayList.add</code> is amortised O(1). The level lists hold n values in total. So O(n). <b>Memory.</b> The queue holds at most one level plus the children offered so far, which is at most two neighbouring levels: O(width). For a perfect tree the last level holds (n + 1)/2 nodes, so O(n); for a chain it is O(1). The output itself is O(n).</p>
<p><b>Width.</b> Each queue entry is an <code>Item</code> record with a node and a <code>long</code> index, about 24 bytes more per entry than the node alone; still O(width) entries. <b>Next pointers.</b> The O(1)-memory version visits each node a constant number of times, O(n) time, with two reference variables. <b>Depth-first levels.</b> O(n) time and O(h) stack, plus the output.</p>`,
  template: {
    file: "practice/templates/m14-l3.java",
    varies: `<p>What varies between problems: <b>what a round records</b> (the whole level, its last node, its first node, a sum or a maximum), the <b>direction of writing</b> (zigzag writes odd levels from the front) and whether the search can <b>stop early</b> (minimum depth returns at the first leaf). Width carries an index with every node, and next pointers replace the queue with the linked level above.</p>`
  },
  trace: {
    widget: "tree", engine: "traversal",
    input: { tree: [12, 7, 9, 3, 5, null, 4, null, null, 1], order: "level" },
    intro: `<p>This is the level-size loop on the branch-line network. At the start of each round, predict <code>size</code> before the visualiser shows it, and say which nodes will be polled in that round. When a node is polled, predict which children join the back of the queue and in which order.</p>`,
    second: { input: { tree: [15, 6, 23, null, 9, 18, null, 7, 11], order: "level" }, columns: ["node", "queue", "result"],
      intro: `<p>Now trace a second tree by hand: 15 with children 6 and 23; 6 has only a right child 9; 23 has only a left child 18; 9 has children 7 and 11. Write the queue front first and the result after each step. Then check your table.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the level-size loop in order and indent it",
    lines: [
      { code: "List<List<Integer>> out = new ArrayList<>();", indent: 0 },
      { code: "if (root == null) return out;", indent: 0 },
      { code: "Deque<TreeNode> queue = new ArrayDeque<>();", indent: 0 },
      { code: "queue.offer(root);", indent: 0 },
      { code: "while (!queue.isEmpty()) {", indent: 0 },
      { code: "int size = queue.size();", indent: 1 },
      { code: "List<Integer> level = new ArrayList<>();", indent: 1 },
      { code: "for (int k = 0; k < size; k++) {", indent: 1 },
      { code: "TreeNode node = queue.poll();", indent: 2 },
      { code: "level.add(node.val);", indent: 2 },
      { code: "if (node.left != null) queue.offer(node.left);", indent: 2 },
      { code: "if (node.right != null) queue.offer(node.right);", indent: 2 },
      { code: "}", indent: 1 },
      { code: "out.add(level);", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return out;", indent: 0 }
    ],
    distractors: [
      { code: "for (int k = 0; k < queue.size(); k++) {", indent: 1, defect: "invariant", why: "The bound is re-read after children join, so a level swallows part of the next one." },
      { code: "if (node.left != null) queue.push(node.left);", indent: 2, defect: "collection-trap", why: "push inserts at the head, where poll takes from: the queue becomes a stack." },
      { code: "queue.offer(node.left);", indent: 2, defect: "null-pointer", why: "Without the test, a missing child is offered as null, and ArrayDeque throws NullPointerException." }
    ]
  },
  ladder: {
    warmup: ["P0111"],
    core: ["P0102", "P0199", "P0103"],
    stretch: ["P0662", "P0116"],
    disguised: ["P0513"],
    deeper: [
      { title: "CSES 1132 Tree Distances I (breadth-first search from two ends)", url: "https://cses.fi/problemset/task/1132" },
      { title: "Codeforces 1037D Valid BFS?", url: "https://codeforces.com/problemset/problem/1037/D" }
    ]
  },
  bugs: [{ ref: "P0102#w1" }, { ref: "P0102#w2" }, { ref: "P0102#w3" }, { ref: "P0104#w3" }],
  whatIf: [
    { q: "What if the levels must be returned from the bottom up (LeetCode 107)?", a: "Run the same loop and reverse the list of levels at the end, or add each level at index 0 of a LinkedList or at the front of a Deque. Do not change the queue order." },
    { q: "What if every node can have any number of children?", a: "The loop is the same with a for-each over the children inside the round. Each node is still offered and polled once, so O(n), and the queue holds at most about one level." },
    { q: "What if the tree has 10⁶ nodes and is perfect?", a: "The last level holds about 500 000 nodes, all in the queue at once: a few megabytes of references, which is fine, but a depth-first pass would use only about 20 frames. If memory were tight, the depth-parameter preorder gives the same levels." },
    { q: "What if the tree is 3 000 levels deep and you need widths?", a: "Raw heap indices reach about 2³⁰⁰⁰ and overflow any primitive type. Re-base each level to start at 0, so indices stay below twice the level's width, which the problem guarantees fits." }
  ],
  contrast: {
    pattern: "tree-dfs",
    text: `<p><b>Level order or depth-first?</b> Both visit every node once. Breadth-first search with a queue answers questions in which depth is the organising idea: per-level values, the side views, the shallowest leaf, nodes k steps from the root, and it can stop as soon as the answer appears. Depth-first recursion answers questions in which a node combines its children's answers: sizes, heights, balance, path sums. Several questions allow both, such as the right side view or the levels themselves with a depth parameter; then choose by memory, O(width) for the queue against O(height) for the recursion, and by what reads more clearly.</p>`
  }
};
