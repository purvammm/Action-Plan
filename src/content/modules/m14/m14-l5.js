// Lesson 14.5 · Construction and serialisation. Outputs were recorded with Java 21.0.13 from the
// files in practice/examples/m14-l5/.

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
  const nodes = all.map(n => `<circle class="${o.cls ? o.cls(n.val) : "c-box"}" cx="${X(n)}" cy="${Y(n)}" r="${r}"/><text class="t" x="${X(n)}" y="${Y(n) + 5}" text-anchor="middle">${n.val}</text>`).join("");
  return edges + nodes;
}
// A row of boxes; cls(value, index) picks each box's class.
const boxes = (x, y, vals, cls, w = 36, gap = 4) => vals.map((v, i) => `<rect class="${cls(v, i)}" x="${x + i * (w + gap)}" y="${y}" width="${w}" height="28" rx="5"/><text class="t" x="${x + i * (w + gap) + w / 2}" y="${y + 19}" text-anchor="middle">${v}</text>`).join("");

const NET = [5, 2, 8, 1, 4, null, 9, null, null, 3];
const TOKENS = ["5", "2", "1", "#", "#", "4", "3", "#", "#", "#", "8", "#", "9", "#", "#"];
const SLOTS = (() => { let s = 1; return TOKENS.map(t => (s = s - 1 + (t === "#" ? 0 : 2))); })();

export default {
  id: "m14-l5",
  minutes: 60,
  label: "Core",
  prereqs: ["m14-l2", "m04-l4", "m09-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A traversal can be turned back into the tree it came from if it carries enough information. Preorder tells you which value is the root of each part, and inorder then tells you which values lie on the root's left and which on its right. To save a tree as text and read it back later, write it in preorder with a marker for every missing child: the markers tell the reader exactly where each subtree ends, so nothing else needs to be stored.</p>`,
  analogy: {
    text: `<p>Dictating a branch-line map over the phone. You say a station, then everything on its left branch, then everything on its right branch, and you say "nothing" wherever a branch is missing. The listener can draw the whole map without asking a single question, because each station they write down opens two branches, and each "nothing" closes one; when every branch is closed, the map is complete.</p>`,
    limit: `<p>A listener who mishears can ask again; a program reading the text cannot, so the format must make every token unambiguous: a separator between values, and a marker for "nothing" that can never be confused with a real value such as −1.</p>`
  },
  how: `<p><b>One traversal is not enough.</b> The preorder <code>[1, 2]</code> fits two trees: 2 as the left child of 1, or 2 as its right child. Inorder alone is just as ambiguous, and so are preorder and postorder together: both of those trees have preorder 1 2 and postorder 2 1 (the worked example prints them). Preorder with inorder, or postorder with inorder, determine the tree when all values are distinct, because inorder fixes which values lie left and right of each root.</p>
<p><b>Rebuilding from preorder and inorder (LeetCode 105).</b> Preorder lists a root, then its whole left subtree, then its whole right subtree. So the first preorder value is the root, and its position <code>mid</code> in the inorder array splits the inorder into the left subtree, <code>inorder[lo..mid − 1]</code>, and the right subtree, <code>inorder[mid + 1..hi]</code> (first diagram). The contract: "<code>build(lo, hi)</code> returns the subtree whose inorder is <code>inorder[lo..hi]</code>; on entry, <code>preorder[next]</code> is that subtree's root, and the call consumes exactly that subtree's values." An empty range, <code>lo &gt; hi</code>, returns <code>null</code> and consumes nothing.</p>
<p><b>The index map.</b> Finding <code>mid</code> by scanning the inorder range costs O(range), which adds up to O(n²) on a chain. A <code>HashMap&lt;Integer, Integer&gt;</code> from value to inorder index, filled once in O(n), finds it in O(1), so the whole build is O(n). The map is also why the values must be distinct: two equal values would need two positions under one key.</p>
<p><b>The shared cursor.</b> Every call must take its root from the same place in preorder, so <code>next</code> is a field (or a one-element array) that all calls move. Passing it as an <code>int</code> parameter gives each call its own copy, and progress made in the left subtree is lost when the right subtree starts (P0105#w3). The order of the two recursive calls matters for the same reason: preorder lists the left subtree first, so it must be built first (P0105#w1). If you prefer no cursor, pass preorder bounds as well: the left subtree's size is <code>mid − lo</code>, measured from <code>lo</code>, not from 0 (P0105#w2).</p>
<p><b>Postorder and inorder (106).</b> Postorder ends with the root, and just before the root comes the whole right subtree. So the cursor starts at the last index and moves backwards, and each call builds its right subtree before its left one. Everything else is the same.</p>
<p><b>Serialising (297).</b> Write the tree in preorder and write a marker such as <code>#</code> for every empty subtree, with a comma between tokens: the tree of the worked example becomes <code>5,2,1,#,#,4,3,#,#,#,8,#,9,#,#</code>. A tree of n nodes produces n values and n + 1 markers. Build the text with one <code>StringBuilder</code>; joining strings with <code>+</code> inside the recursion copies the text again and again, O(n²) in total.</p>
<p><b>Deserialising.</b> "<code>read(tokens)</code> consumes the tokens of exactly one subtree and returns its root." If the next token is the marker, the subtree is empty: return <code>null</code>. Otherwise make a node from the value, then <code>node.left = read(tokens)</code> and <code>node.right = read(tokens)</code>. One shared <code>Iterator&lt;String&gt;</code> plays the part of the cursor. The reader never needs to know where a subtree ends in advance, because the markers close it: keep a count of open slots, starting at 1; every token fills one slot and every value opens two; the count reaches 0 exactly at the last token (second diagram).</p>
<p><b>Format traps.</b> The separator keeps <code>1,2</code> from reading as 12. The marker must not be a legal value: −1 as "nothing" breaks the moment a station's value is −1 (P0297#w2). The empty tree must produce a token too, <code>#</code>, because an empty string splits into one empty token that <code>Integer.parseInt</code> rejects (P0297#w3). Writing an empty token for every <code>null</code> fails in a quieter way: <code>split(",")</code> drops trailing empty strings, so the last markers vanish (the first Try it task). And writing only the values, then rebuilding by search-tree inserts, works only for a search tree (P0297#w1); for a search tree the values in preorder really are enough, because its ordering says where the left subtree ends (LeetCode 449).</p>
<p><b>Flattening (114).</b> Turn a tree, in place, into a list along the right pointers in preorder, with every left pointer <code>null</code>. "<code>flatten(node)</code> flattens node's subtree and returns the list's last node." Flatten both children; if there is a left list, hang the right list after its tail, move the left list to the right and clear <code>node.left</code>; return the last node of whatever list ends the subtree. Forgetting <code>node.left = null</code> leaves every node reachable twice (the third Try it task).</p>`,
  diagrams: [
    {
      id: "split", title: "Preorder picks the root; inorder splits the rest",
      alt: "Two rows of boxes. Preorder: 5, 2, 1, 4, 3, 8, 9; 5 is the root, the next four values 2, 1, 4, 3 form the left subtree and 8, 9 the right subtree. Inorder: 1, 2, 3, 4, 5, 8, 9; 5 sits at index 4, so the four values before it, 1 to 4, form the left subtree and 8, 9 the right subtree. The left size is mid − lo = 4, which tells how many preorder values belong to the left. Beside them, the rebuilt tree: 5 with children 2 and 8; 2 with children 1 and 4; 4 with a left child 3; 8 with a right child 9.",
      svg: `<svg viewBox="0 0 640 260" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="12" y="30">preorder: root, left, right</text>
${boxes(12, 40, [5, 2, 1, 4, 3, 8, 9], (v, i) => i === 0 ? "c-hl" : i <= 4 ? "c-alt" : "c-box")}
<text class="t-s" x="52" y="88">left subtree: 4 values</text><text class="t-s" x="212" y="88">right</text>
<text class="t t-b" x="12" y="128">inorder: left, root, right</text>
${boxes(12, 138, [1, 2, 3, 4, 5, 8, 9], (v, i) => i === 4 ? "c-hl" : i < 4 ? "c-alt" : "c-box")}
<text class="t-s" x="12" y="186">lo = 0</text><text class="t-s" x="172" y="186">mid = 4</text><text class="t-s" x="240" y="186">hi = 6</text>
<text class="t-s" x="12" y="216">mid = indexOf.get(5) = 4, so the left subtree has mid − lo = 4 values:</text>
<text class="t-s" x="12" y="234">the next 4 preorder values. Build it first, then the right one.</text>
${drawTree(NET, { x: 376, y: 40, dx: 38, dy: 52, r: 15, cls: v => v === 5 ? "c-hl" : [2, 1, 4, 3].includes(v) ? "c-alt" : "c-box" })}
</svg>`
    },
    {
      id: "markers", title: "Preorder with markers: the open slots say where the tree ends",
      alt: "The snapshot 5,2,1,#,#,4,3,#,#,#,8,#,9,#,# as fifteen boxes, values in plain boxes and the markers # shaded. Under each token, the number of open slots after reading it: starting from 1, each token fills a slot and each value opens two, giving 2, 3, 4, 3, 2, 3, 4, 3, 2, 1, 2, 1, 2, 1, 0. The count reaches 0 at the last token and never before, so the reader knows the tree is complete without any length stored.",
      svg: `<svg viewBox="0 0 640 170" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="12" y="26">tokens</text>
${boxes(12, 36, TOKENS, t => t === "#" ? "c-mute" : "c-box", 36, 5)}
<text class="t t-b" x="12" y="96">open slots after each token (start: 1)</text>
${boxes(12, 106, SLOTS, (s, i) => i === SLOTS.length - 1 ? "c-hl" : "c-box", 36, 5)}
<text class="t-s" x="12" y="160">A value fills one slot and opens two; # fills one. The count first reaches 0 at the last token.</text>
</svg>`
    }
  ],
  example: {
    title: "Rebuilding a network from two traversals, and a snapshot for the display boards",
    tabs: [
      { label: "RebuildNetwork.java", file: "practice/examples/m14-l5/RebuildNetwork.java",
        output: "from preorder and inorder:  [5, 2, 8, 1, 4, null, 9, null, null, 3]\nfrom postorder and inorder: [5, 2, 8, 1, 4, null, 9, null, null, 3]\nsame network: true\n[1, 2] and [1, null, 2]: preorder [1, 2] and [1, 2], postorder [2, 1] and [2, 1]\n" },
      { label: "Snapshot.java", file: "practice/examples/m14-l5/Snapshot.java",
        output: "snapshot: 5,2,1,#,#,4,3,#,#,#,8,#,9,#,#\ntokens: 15 for 7 stations (2n + 1)\nround trip: true\nnegative ids: -1,#,-1000,#,# -> -1,#,-1000,#,#\nempty network: \"#\" -> null\nflattened: 5 -> 2 -> 1 -> 4 -> 3 -> 8 -> 9, every left is null: true\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 File.java</code>. <code>RebuildNetwork</code> keeps the cursor and the index map in fields; the postorder version starts the cursor at the end and builds right before left, and both rebuild the same network. The last line shows why preorder and postorder together are not enough. In <code>Snapshot</code> the empty network is written as <code>#</code>, not as an empty string, and negative ids survive because the marker is not a number. Flattening links the stations in preorder, the same order as the snapshot's values.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>A serialiser writes an empty token for every missing child, so a lone station 1 becomes <code>"1,,"</code>. What does <code>Arrays.toString("1,,".split(","))</code> print?</p>`,
      answer: "[1]", accept: ["[1]", "1"],
      explain: `<p><code>split</code> removes trailing empty strings, so both empty tokens vanish and the reader runs out of tokens when it asks for the left child. <code>split(",", -1)</code> keeps them (<code>[1, , ]</code>), but a visible marker such as <code>#</code> avoids the trap altogether. <code>SplitTrap.java</code> prints these cases, including <code>"".split(",")</code>, which has length 1: one empty token.</p>` },
    { type: "choose", q: `<p>Every value in the tree is distinct. Which pair of traversals can still belong to two different trees?</p>`,
      options: [
        { t: "Preorder and postorder", ok: true, why: "A node with one child can hang it on either side without changing either order: [1, 2] and [1, null, 2] both give preorder 1 2 and postorder 2 1." },
        { t: "Preorder and inorder", ok: false, why: "Preorder gives each root and inorder splits the rest around it, so the tree is fixed (LeetCode 105)." },
        { t: "Postorder and inorder", ok: false, why: "The same argument with the root taken from the end of postorder (LeetCode 106)." },
        { t: "Level order and inorder", ok: false, why: "The first level-order value is the root, inorder splits the rest, and the level order restricted to each side gives the next roots, so the tree is fixed." }
      ] },
    { type: "fixbug", q: `<p>This flatten links the stations in the right order along the right pointers, but on <code>[1, 2, 3]</code> the result still prints as <code>[1, 2, 2, null, 3, null, 3]</code>: node 2 is reachable twice. Write the missing line inside the <code>if</code>.</p>`,
      code: "TreeNode leftTail = flatten(node.left);\nTreeNode rightTail = flatten(node.right);\nif (leftTail != null) {\n    leftTail.right = node.right;\n    node.right = node.left;\n}\nif (rightTail != null) return rightTail;\nif (leftTail != null) return leftTail;\nreturn node;",
      answer: "node.left = null;",
      accept: ["node.left = null;", "node.left = null"],
      explain: `<p>After the splice, the left list hangs on the right, but <code>node.left</code> still points at its first node, so that list is reachable twice and the structure is not a list. Clearing it gives <code>[1, null, 2, null, 3]</code>. <code>FlattenBug.java</code> prints both.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m14-l5/SplitTrap.java", run: true, output: "\"1,,\".split(\",\")     -> [1]\n\"1,,\".split(\",\", -1) -> [1, , ]\n\"\".split(\",\")        -> [] of length 1\n\"1,#,#\".split(\",\")   -> [1, #, #]\n" },
    { file: "practice/examples/m14-l5/FlattenBug.java", run: true, output: "buggy: [1, 2, 2, null, 3, null, 3]\nfixed: [1, null, 2, null, 3]\n" }
  ],
  mistakes: [
    { mistake: `<p>Passing the preorder cursor as an <code>int</code> parameter.</p>`, fix: `<p>Each call gets a copy, so the right subtree starts from where its parent stood, not from where the left subtree finished (P0105#w3). Keep the cursor in a field, or pass preorder bounds computed from the left subtree's size.</p>` },
    { mistake: `<p>Building the right subtree before the left one from preorder, or the left before the right from postorder.</p>`, fix: `<p>The cursor reads values in the order the traversal lists them: preorder is root, left, right, so left first (P0105#w1); postorder read backwards is root, right, left, so right first.</p>` },
    { mistake: `<p>Measuring the left subtree's size as <code>mid</code> instead of <code>mid − lo</code>.</p>`, fix: `<p><code>mid</code> is an index into the whole inorder array, and the subtree's range starts at <code>lo</code> (P0105#w2). Write the size with its range: <code>leftSize = mid − lo</code>.</p>` },
    { mistake: `<p>Searching the inorder array for each root.</p>`, fix: `<p>That is O(range) per call and O(n²) on a chain. Fill a <code>HashMap</code> from value to index once, O(n), and look each root up in O(1).</p>` },
    { mistake: `<p>A serialisation format whose tokens can be confused: no separator, a marker that is also a value, or nothing at all for the empty tree.</p>`, fix: `<p>Separate tokens with a comma, use a marker that cannot be a number (<code>#</code>), and write <code>#</code> for the empty tree. Test a negative value, the empty tree and a single node (P0297#w2 and P0297#w3).</p>` }
  ],
  production: `<p>Every tree that leaves memory is written in some order with some way to mark where a subtree ends. JSON and XML write a document in preorder and close each subtree with a bracket or an end tag, so a parser rebuilds the tree with a stack. Protocol Buffers prefix every nested message with its length in bytes instead, so a reader can skip a whole subtree without parsing it. The marker method of this lesson has neither, because each node has exactly two child slots: the arity says how many subtrees follow. The same collision problem as a −1 marker appears whenever a delimiter can occur inside a value, which is why CSV needs quoting rules and why HTML escapes <code>&lt;</code>. Rebuilding from two traversals is mostly an interview and exam question; stored formats use one traversal with explicit markers, brackets or lengths, because they work for repeated values too. In Rail Saathi, a snapshot of the network is cached as text for the station display boards and rebuilt after a restart, and a flattened preorder list is the order an inspection train visits the stations.</p>`,
  deeper: `<p><b>Rebuilding a search tree from preorder alone (1008), in O(n).</b> Pass an upper bound down instead of an inorder range: "<code>build(bound)</code> consumes the preorder values smaller than bound that form the next subtree." Take the next value as the root if it is below the bound; build its left subtree with the bound set to the root's value, and its right subtree with the parent's bound. Each value is consumed once.</p>
<p><b>Without recursion.</b> Preorder and inorder can be combined with an explicit stack: push preorder values as a left spine; whenever the top of the stack equals the next inorder value, pop until it does not, and attach the next preorder value as the right child of the last node popped. O(n), with the stack on the heap, which matters for chains of 2 · 10⁵ nodes such as those in AtCoder ABC 255 F.</p>
<p><b>Checking a serialisation without building the tree (LeetCode 331).</b> The slot count of the second diagram is a complete test: the text is a valid preorder-with-markers of one tree exactly when the count never reaches 0 before the last token and is 0 after it. That is O(n) time and O(1) memory, and the template's <code>isValidSerialisation</code> does it.</p>
<p><b>How small can a shape be?</b> There are C<sub>n</sub> ≈ 4<sup>n</sup> / (n<sup>3/2</sup>√π) shapes of n nodes, so any encoding needs about 2n bits for the shape alone. The marker string, read as one bit per token (value or marker), uses 2n + 1 bits, which is essentially optimal; succinct data structures store trees in this form and still navigate them.</p>
<p><b>Preorder and postorder of a full tree.</b> When every node has 0 or 2 children, preorder and postorder do determine the tree: after the root, the next preorder value is the left child, and its position in postorder marks where the left subtree ends. LeetCode 889 accepts any tree that fits both orders, so the same method works there even when the answer is not unique.</p>`,
  interview: {
    answer: `<p>"I'll serialise in preorder with a marker for empty subtrees. serialise walks the tree: for null it appends a hash sign, otherwise the value, then the left subtree, then the right subtree, with commas between tokens, all into one StringBuilder so it stays linear. Deserialise splits on commas and keeps one iterator over the tokens shared by every call. read() takes the next token; if it's the hash sign it returns null, otherwise it creates the node and sets left to read() and then right to read(). The reason this is unambiguous is that every value opens two child slots and every token fills one, so the markers close each subtree exactly; I never need to store sizes. The contract I rely on is that read() consumes exactly the tokens of one subtree, which follows by induction on the subtree. A tree of n nodes gives 2n + 1 tokens, so both directions are O(n) time and space, plus O(h) recursion depth. I'd test the empty tree, which must become a hash sign and not an empty string, a single node, negative values, and a chain."</p>`,
    followups: [
      { q: "Could you rebuild the tree from its preorder and inorder arrays instead?", a: "Yes, if the values are distinct. The first preorder value is the root; a HashMap from value to inorder index gives its position mid, which splits inorder into the left and right subtrees. A shared cursor walks preorder, and I build the left subtree before the right one. O(n) with the map." },
      { q: "What changes if the tree is a binary search tree?", a: "The markers become unnecessary: write the values in preorder, and rebuild by passing an upper bound down, taking the next value as long as it fits. The search-tree order tells the reader where each left subtree ends. Still O(n)." }
    ]
  },
  recall: {
    line: "Preorder gives the root; inorder (index map) splits left from right; one shared cursor, left first. Serialise: preorder with # for null, read() consumes exactly one subtree.",
    cards: [
      { front: "Which cue points to this lesson's pattern?", back: "\"Construct the tree from these two traversals\", \"serialise / encode and decode a tree\", \"flatten into a list in preorder\", or a tree that must be stored or sent and rebuilt." },
      { front: "Contract of build(lo, hi) for preorder + inorder?", back: "It returns the subtree whose inorder is inorder[lo..hi]; on entry preorder[next] is that subtree's root; it consumes exactly that subtree's values. lo > hi returns null." },
      { front: "Cost of rebuilding from preorder and inorder, with and without the index map?", back: "With a HashMap from value to inorder index: O(n) time and space. Scanning inorder for each root: O(n²) on a chain. Stack O(h) either way." },
      { front: "Java pitfalls in a serialiser?", back: "Build with one StringBuilder, not +; split(\",\") drops trailing empty tokens and \"\".split(\",\") has length 1; the null marker must not be a legal value; parse with Integer.parseInt per token." }
    ]
  },
  references: [
    { title: "Java SE 21 API: String.split(String regex, int limit)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/String.html#split(java.lang.String,int)" },
    { title: "Java SE 21 API: StringBuilder", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/StringBuilder.html" },
    { title: "Open Data Structures (Java), 6.1: BinaryTree, a basic binary tree", url: "https://opendatastructures.org/ods-java/6_1_BinaryTree_Basic_Binary.html" }
  ],
  quick: [
    { type: "single", q: "Rebuilding from preorder [7, 3, 1, 9] and inorder [1, 3, 7, 9]: what are the root's left and right subtrees?",
      options: [
        { t: "Left holds 1 and 3, right holds 9", ok: true, why: "7 is the root; in inorder 1 and 3 lie before 7 and 9 after it. The left part's preorder is 3, 1, so 3 is its root with left child 1." },
        { t: "Left holds 3, right holds 1 and 9", ok: false, why: "Inorder places 1 before 7, so 1 is in the left subtree." },
        { t: "Left holds 1, 3 and 9", ok: false, why: "9 comes after 7 in inorder, so it is on the right." },
        { t: "It cannot be decided without postorder", ok: false, why: "With distinct values, preorder and inorder already fix the tree." }
      ] },
    { type: "short", q: "How many tokens does the preorder-with-markers serialisation of a tree with 10 nodes contain?",
      answers: ["21", "twenty-one", "twenty one"], why: "10 values plus one marker for each of the n + 1 = 11 empty child slots: 2n + 1 = 21 tokens." },
    { type: "single", q: "Why must the preorder cursor be a field (or a one-element array) rather than an int parameter?",
      options: [
        { t: "The left subtree's call moves it, and the right subtree's call must start where the left one stopped", ok: true, why: "A parameter is a copy, so the parent would hand the right child its own stale value of next." },
        { t: "Because Java does not allow int parameters in recursive methods", ok: false, why: "It allows them; the problem is that changes to a copy do not come back to the caller." },
        { t: "To make the method faster", ok: false, why: "It is about correctness: with a copied cursor the wrong values become roots." },
        { t: "Because the index map needs it", ok: false, why: "The map is read-only after it is filled; the cursor is a separate piece of shared state." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Construct the tree from its preorder and inorder (or postorder and inorder) traversals\"",
      "\"Serialise and deserialise\", \"encode and decode\", store or send a tree and rebuild it",
      "\"Flatten the tree into a linked list\" in a traversal order, in place",
      "Identical subtrees must be found or compared: write each subtree as a key"
    ],
    not: [
      "Not when the tree is a binary search tree: preorder values with bounds are enough, no inorder and no markers (M15)",
      "Not when values repeat and two traversals must rebuild the tree: the tree is no longer unique; ask for a marker format instead",
      "Not when only equality of two trees in memory is needed: compare them directly with same(a, b) (14.1)"
    ]
  },
  idea: "Preorder names the root of every subtree, inorder or a marker for every empty child says where each subtree ends, and one shared cursor hands each call exactly its own part.",
  invariant: "// build(lo, hi): on entry preorder[next] is the root of the subtree whose inorder is inorder[lo..hi]; the call consumes exactly hi - lo + 1 values",
  correctness: `<p><b>Rebuilding, by induction on the size of the range.</b> Claim: when <code>build(lo, hi)</code> is called, the next <code>hi − lo + 1</code> preorder values, starting at <code>next</code>, are the preorder of the subtree whose inorder is <code>inorder[lo..hi]</code>, and the call returns that subtree and advances <code>next</code> past exactly those values. <i>Base:</i> an empty range is the empty subtree; the call returns <code>null</code> and consumes nothing. <i>Step:</i> a preorder starts with its root, so <code>preorder[next]</code> is the root, and since the values are distinct its inorder position <code>mid</code> is unique. In inorder the left subtree is exactly <code>inorder[lo..mid − 1]</code>, and in preorder it comes right after the root, so the left call meets the precondition and, by the hypothesis, consumes exactly its <code>mid − lo</code> values. The cursor then stands at the start of the right subtree's preorder, so the right call meets its precondition too. The returned node has the right root and, by the hypothesis, the right subtrees. <i>Termination:</i> both ranges are smaller than <code>[lo, hi]</code>.</p>
<p><b>Deserialising, by induction on the number of tokens in a subtree's encoding.</b> The encoding of the empty subtree is one marker; the encoding of a node is its value followed by the encodings of its left and right subtrees. If the next token is the marker, <code>read</code> consumes it and returns <code>null</code>. Otherwise it consumes the value, and by the hypothesis the first <code>read</code> consumes exactly the left subtree's encoding and the second exactly the right subtree's. So <code>read</code> consumes exactly one subtree's encoding and rebuilds it.</p>
<p><b>Why the markers make the encoding unambiguous.</b> Count the open child slots: 1 before the first token, then each token fills one slot and each value opens two. The count stays positive inside an encoding and reaches 0 exactly at its last token, so no encoding is a proper prefix of another, and the reader always knows where a subtree ends.</p>`,
  cost: `<p><b>Rebuilding.</b> Filling the <code>HashMap</code> is n <code>put</code> calls, O(n) expected; each of the n non-empty calls does one <code>get</code>, O(1) expected, plus O(1) work; the n + 1 empty ranges return at once. So O(n) time, and O(n) memory for the map, whose boxed <code>Integer</code> keys and values cost about 50 bytes per entry. Without the map, finding each root by a scan costs O(range), which sums to O(n²) for a chain and O(n log n) for a balanced tree. The recursion is O(h) deep, which is n for a chain: on AtCoder ABC 255 F, with 2 · 10⁵ nodes, that is where the stack question of lesson 14.1 returns.</p>
<p><b>Serialising.</b> 2n + 1 tokens, each appended in amortised O(1) per character by <code>StringBuilder</code>, so O(L) for an output of L characters, at most about 12 characters per <code>int</code>. <code>split</code> is O(L) and builds an array of 2n + 1 strings; <code>Integer.parseInt</code> is O(digits) per token. Both directions are O(n) time and O(n) memory plus O(h) stack. <b>Flattening.</b> One call per node, O(1) splicing each, O(n) time, O(h) stack, no extra heap.</p>`,
  template: {
    file: "practice/templates/m14-l5.java",
    varies: `<p>What varies between problems: <b>which traversal supplies the roots</b> (preorder reads forward and builds left first; postorder reads backward and builds right first), <b>how a subtree's end is found</b> (an inorder range with an index map, a null marker, or a bound for search trees), and the <b>token format</b> (separator, marker, the empty tree). Flattening returns a tail so that the parent can splice.</p>`
  },
  trace: {
    widget: "tree", engine: "build-pre-in",
    input: { preorder: [5, 2, 1, 4, 3, 8, 9], inorder: [1, 2, 3, 4, 5, 8, 9] },
    intro: `<p>Each call <code>build(lo, hi)</code> takes the next preorder value as its root and looks up its inorder index <code>mid</code>. Before every call starts, predict its root and its <code>mid</code>; before it returns, predict <code>preIndex</code>, which tells you how many values the calls so far have consumed. Notice that the right subtree of 5 starts only after the whole left subtree has used its four values.</p>`,
    second: { input: { preorder: [6, 4, 2, 7, 9], inorder: [2, 4, 6, 7, 9] }, columns: ["preIndex", "rootVal", "mid", "lo", "hi"],
      intro: `<p>Now rebuild a second tree by hand, without the visualiser. For each call, write its range, the root it takes, that root's inorder index and the cursor afterwards; write a row when a call takes its root and when it returns. Then draw the tree and check your table.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill in the rebuild from preorder and inorder",
    code: "// next and indexOf are fields; indexOf maps each value to its inorder index\nTreeNode build(int lo, int hi) {\n    if ([[1]]) return null;\n    TreeNode root = new TreeNode(preorder[[[2]]]);\n    int mid = [[3]];\n    root.left = build(lo, [[4]]);\n    root.right = build([[5]], hi);\n    return root;\n}",
    blanks: [
      { answer: "lo > hi", options: ["lo > hi", "lo >= hi", "lo == hi"], why: "Only an empty range has no root. With >= or ==, a range of one value would return null and lose a leaf." },
      { answer: "next++", options: ["next++", "++next", "lo"], why: "Use the current cursor value, then advance it for the next call. ++next skips the first root; lo is an inorder index, not a preorder one." },
      { answer: "indexOf.get(root.val)", options: ["indexOf.get(root.val)", "root.val", "lo + (hi - lo) / 2"], why: "mid is where the root sits in inorder. A value is not an index, and the middle of the range is only right for perfectly balanced trees." },
      { answer: "mid - 1", options: ["mid - 1", "mid", "hi"], why: "The left subtree is everything before the root in inorder. mid would put the root into its own left subtree." },
      { answer: "mid + 1", options: ["mid + 1", "mid", "lo"], why: "The right subtree is everything after the root in inorder." }
    ]
  },
  ladder: {
    warmup: ["P0108"],
    core: ["P0105", "P0297", "P0114"],
    stretch: ["P0106"],
    disguised: ["P0652"],
    deeper: [
      { title: "AtCoder ABC 255 F Pre-order and In-order (2 · 10⁵ nodes, may be impossible)", url: "https://atcoder.jp/contests/abc255/tasks/abc255_f" }
    ]
  },
  bugs: [{ ref: "P0105#w1" }, { ref: "P0105#w2" }, { ref: "P0105#w3" }, { ref: "P0297#w2" }],
  whatIf: [
    { q: "What if the values can repeat?", a: "Two traversals no longer determine the tree: [1, 1] with 1 as the left or the right child has the same preorder and inorder. The index map also breaks. Use a format with null markers, which works for any values." },
    { q: "What if the tree is a binary search tree?", a: "Preorder values alone are enough: pass an upper bound down and take the next value while it is below the bound, O(n) (LeetCode 1008, and 449 for serialising). The search-tree order replaces inorder and the markers." },
    { q: "What if the snapshot must be as small as possible?", a: "Store the shape as one bit per token (value or empty) and the values separately in preorder: about 2n + 1 bits plus the values, close to the information-theoretic minimum of about 2n bits for a shape." },
    { q: "What if the tree can be a chain of 2 · 10⁵ nodes on a judge with the default stack?", a: "Both the rebuild and the reader recurse to depth n. Rebuild with an explicit stack (push preorder values, pop while the top matches the next inorder value), and read markers with a stack of nodes waiting for a child." }
  ],
  contrast: {
    pattern: "bst",
    text: `<p><b>Any binary tree, or a search tree?</b> For a general tree, one traversal never fixes the shape, so you need two traversals with distinct values or a marker for every empty subtree. A binary search tree carries its own map: every value tells you which side of each ancestor it belongs on, so preorder values alone rebuild it, with a bound passed down instead of an inorder range. The cue is the word "search" in the statement or a guarantee that values are ordered; without it, reach for the index map or the markers.</p>`
  }
};
