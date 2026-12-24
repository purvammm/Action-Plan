// Lesson 14.4 · Top-down and bottom-up. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m14-l4/.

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
  const edges = all.flatMap(n => [n.left, n.right].filter(Boolean).map(c => `<path class="${o.edge ? o.edge(n.val, c.val) : "ln"}" d="M ${X(n)} ${Y(n)} L ${X(c)} ${Y(c)}"/>`)).join("");
  const nodes = all.map(n => {
    const note = o.note ? o.note(n.val) : "";
    return `<circle class="${o.cls ? o.cls(n.val) : "c-box"}" cx="${X(n)}" cy="${Y(n)}" r="${r}"/><text class="t" x="${X(n)}" y="${Y(n) + 5}" text-anchor="middle">${n.val}</text>` +
      (note ? `<text class="t-s t-b" x="${X(n) + r + 2}" y="${Y(n) - r + 8}">${note}</text>` : "");
  }).join("");
  return edges + nodes;
}

const FARES = [40, 25, 30, 15, 10, null, 20, null, null, 5, 45];
const REMAINING = { 40: 80, 25: 40, 30: 40, 15: 15, 10: 15, 20: 10, 5: 5, 45: 5 };
const DIAM = [9, 4, 11, 2, 7, null, null, 1, null, null, 8, null, 3, 5];
const BENT = [3, 1, 2, 4, 7, 8, 5];
const ARMS = { 9: 5, 4: 4, 11: 1, 2: 3, 7: 3, 1: 2, 8: 2, 3: 1, 5: 1 };

export default {
  id: "m14-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m14-l1", "m14-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A recursive call can learn things from two directions. What it knows about the path above it, such as the sum so far, arrives as a parameter from its parent: that is top-down. What it learns about the subtree below it, such as its height, comes back as the return value from its children: that is bottom-up. When the answer is the best path between any two nodes, each call returns the one fact its parent can use and also updates a single best-so-far variable with the path that bends at itself.</p>`,
  analogy: {
    text: `<p>An inspection of Rail Saathi's branch lines. The inspector who leaves the hub carries a running fare total and hands an updated total to whoever inspects each branch further out: that is information going down. Each station master sends back one number, the longest line beyond their station, so that the master one step closer to the hub can work out their own: that is information going up. Head office keeps one noticeboard with the longest route anyone has found so far, and a master who finds a longer route between two of their branches updates the board.</p>`,
    limit: `<p>The inspector's running total is a separate copy for each branch, which is what a parameter gives you for free; a shared list such as the path walked so far is one object, so code must undo its own changes on the way back, which no inspector has to do.</p>`
  },
  how: `<p><b>Three places for information.</b> Before writing a tree method, write three sentences. What does a call <i>receive</i> about the path above it? What does it <i>return</i> about its subtree? Is there an answer that is neither, which must go into a field? Information about ancestors can only come down as a parameter, because a node cannot see above itself. Information about descendants can only come up as a return value. The question to ask is: what does this node need to know to decide, and where does that knowledge live?</p>
<p><b>Top-down: path sum (LeetCode 112).</b> "<code>hasRun(node, remaining)</code> returns true when some path from node down to a leaf adds up to exactly <code>remaining</code>." The root receives the target; each call passes <code>remaining − node.val</code> to its children; a leaf answers <code>remaining == node.val</code>. The empty subtree returns <code>false</code>, because a missing child is not the end of a path. A base case <code>if (node == null) return remaining == 0;</code> looks neat but accepts a path that stops at a node with one child, which is not a leaf (the first Try it task, and the ₹70 line of the worked example).</p>
<p><b>Top-down with a shared list: path sum II (113).</b> To list the paths, keep one <code>List&lt;Integer&gt; path</code> for the whole walk. A call adds its node on entry and removes it with <code>removeLast()</code> before it returns, so every call leaves the list exactly as it found it: choose, explore, un-choose, as in backtracking (M17). When a leaf matches, store a copy, <code>new ArrayList&lt;&gt;(path)</code>; storing <code>path</code> itself stores a reference to the one list, which is empty by the end (the third Try it task). Parameters that are numbers need no undoing, because each call gets its own copy.</p>
<p><b>Top-down, the general shape.</b> "<code>count(node, above)</code> returns the answer for node's subtree, where <code>above</code> summarises the path from the root to node's parent." The design question is what <code>above</code> must contain: the smallest summary of the ancestors that settles the question for any node. For a target sum it is the remaining amount; for depth it is the depth so far. Practice session 1 asks you to find this summary yourself for a question about which nodes stand out against their ancestors, so decide it before you code: one number usually suffices.</p>
<p><b>Bottom-up: balanced (110).</b> A tree is balanced when, at every node, the heights of the two subtrees differ by at most 1. Calling a separate <code>height</code> function at every node recomputes each subtree once for every ancestor it has. Instead, let one call return both facts: "<code>check(node)</code> returns the height of node's subtree when it is balanced, and −1 as soon as any part of it is not." A parent that receives −1 from either child returns −1 at once, without looking at its other side. One pass, O(n). The sentinel −1 works because a real height is never negative; a record with two fields says the same thing more explicitly.</p>
<p><b>The global-answer pattern.</b> Some answers are not a fact about a subtree that a parent can extend. The longest path between two nodes has one highest node, where it bends, and goes down from there along at most two <i>arms</i>. A parent can extend a path that goes straight down from its child, an arm, but not a path that bends at the child, because that path would then use the child together with three neighbours. So each call does two things: it returns its longest arm, which is what its parent can use, and it updates a field <code>best</code> with the path that bends at itself, left arm plus right arm, which is complete. Returning the bent path instead of an arm is the classic bug (P0543#w1); assuming the best path passes through the root is another (P0543#w2), because the bend can be at any node (second diagram).</p>
<p><b>The worked example's version.</b> In <code>ZoneReports</code> every station has a fare zone, and the question is the longest stretch of linked stations that all share one zone. <code>arm(node)</code> returns the longest same-zone path going straight down from node, in edges; a child's arm counts only when the child is in the node's zone. Two details carry over to every global-answer problem. First, the recursion runs into every child even when its zone differs, because a long stretch can lie entirely inside a subtree of another zone. Second, the field is reset at the start of the public method.</p>
<p><b>Fields in Java.</b> Java passes every argument by value, so a parameter <code>int best</code> updated inside a call changes only that call's copy, and the caller never sees it. Use a field, a one-element array, or return a record with both numbers (the template's <code>Report</code>). The course harness creates a new <code>Solution</code> object for each test, so an instance field starts fresh, but a <code>static</code> field keeps its value from one test to the next; reset it at the start of the public method in either case.</p>
<p><b>What it costs.</b> Each pattern makes one call per node and per null child, O(1) work each, so O(n) time; the stack is O(h). Copying matching paths in path sum II costs O(h) per copy, so O(n · h) in the worst case. The alternative that recomputes arms or heights from scratch at every node costs the sum of all subtree sizes: O(n²) on a chain, which on 2 000 stations is 2 003 001 calls against 4 001 for the single pass (second tab).</p>`,
  diagrams: [
    {
      id: "down", title: "Top-down: each call receives the fare still to collect",
      alt: "The fare network of the worked example with the target 80. Each station is labelled with the remaining amount it receives: 40 receives 80; 25 and 30 receive 40; 15 and 10 receive 15; 20 receives 10; 5 and 45 receive 5. The two runs that match, 40 to 25 to 15 and 40 to 25 to 10 to 5, are highlighted: at their leaves the remaining amount equals the fare. 30 has a missing left child, which is not the end of a run.",
      svg: `<svg viewBox="0 0 640 290" xmlns="http://www.w3.org/2000/svg">
${drawTree(FARES, { x: 40, y: 40, dx: 56, dy: 62, cls: v => [40, 25, 15, 10, 5].includes(v) ? "c-hl" : "c-box", note: v => "gets " + REMAINING[v] })}
<text class="t t-b" x="500" y="40">target 80</text>
<text class="t-s" x="500" y="64">a child receives</text>
<text class="t-s" x="500" y="82">remaining − node.val</text>
<text class="t-s" x="500" y="112">a leaf answers</text>
<text class="t-s" x="500" y="130">remaining == node.val</text>
<text class="t-s" x="8" y="268">15 gets 15 and 5 gets 5: two runs. 30 has no left child, but that missing</text>
<text class="t-s" x="8" y="284">child is not the end of a run, so nothing stops at 30 with 40 still to collect.</text>
</svg>`
    },
    {
      id: "arm-and-bend", title: "Bottom-up with a global: return an arm, record the bend",
      alt: "A tree whose root 9 has children 4 and 11. Below 4, a left arm 2, 1, 3 and a right arm 7, 8, 5. Each node is labelled with its height in nodes, which is what depth(node) returns: 9 returns 5, 4 returns 4, 2 and 7 return 3, 1 and 8 return 2, 3, 5 and 11 return 1. The longest path, 3, 1, 2, 4, 7, 8, 5, bends at 4 and has 6 edges; it is highlighted. Node 4 records 3 + 3 = 6 in best but returns only 4 to its parent: one arm and itself. The best path through the root has 4 + 1 = 5 edges.",
      svg: `<svg viewBox="0 0 640 330" xmlns="http://www.w3.org/2000/svg">
${drawTree(DIAM, { x: 40, y: 40, dx: 40, dy: 54, r: 16, cls: v => v === 4 ? "c-alt" : BENT.includes(v) ? "c-hl" : "c-box", note: v => "= " + ARMS[v] })}
<text class="t t-b" x="420" y="44">depth(4) returns 4</text>
<text class="t-s" x="420" y="64">one arm (3 nodes) and itself:</text>
<text class="t-s" x="420" y="80">all a parent can extend</text>
<text class="t t-b" x="420" y="114">best = 3 + 3 = 6 at 4</text>
<text class="t-s" x="420" y="134">the bent path is complete,</text>
<text class="t-s" x="420" y="150">so it goes into the field</text>
<text class="t t-b" x="420" y="184">at the root: 4 + 1 = 5</text>
<text class="t-s" x="420" y="204">the answer is best = 6, not</text>
<text class="t-s" x="420" y="220">the root's own value</text>
<text class="t-s" x="8" y="300">The number beside each node is what depth(node) returns to its parent: its height in nodes.</text>
<text class="t-s" x="8" y="318">The longest path bends at 4, below the root, so only the field can hold it.</text>
</svg>`
    }
  ],
  example: {
    title: "Fare checks going down, zone reports coming up",
    tabs: [
      { label: "FareChecks.java", file: "practice/examples/m14-l4/FareChecks.java",
        output: "runs with fares adding up to 80: true [[40, 25, 15], [40, 25, 10, 5]]\nruns with fares adding up to 90: true [[40, 30, 20]]\nruns with fares adding up to 70: false []\n" },
      { label: "ZoneReports.java", file: "practice/examples/m14-l4/ZoneReports.java",
        output: "balanced [6, 3, 8, 2, null, 7, 9]: true\nbalanced [6, 3, 8, 2, null, null, 9, 1]: false\nlongest same-zone stretch: 4 edges\nchain of 2000: one pass 1999 edges in 4001 calls, from scratch 1999 edges in 2003001 calls\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 File.java</code>. In <code>FareChecks</code> the fares 40 and 30 add up to 70, but 30 has a child, so it is not a terminus and no run adds up to 70. In <code>ZoneReports</code> the second network is unbalanced at 3, whose left side is two stations deep and whose right side is empty; <code>check</code> returns −1 there and never looks at 8 and 9. The longest same-zone stretch, four edges in zone 2, bends at a station whose parent is in zone 1, which is why <code>arm</code> recurses into every child. On the chain of 2 000 stations, recomputing each arm from scratch makes 2 003 001 calls; returning the arm makes 4 001: 2 000 nodes and 2 001 null children.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>This path-sum check treats a missing child as the end of a path: <code>if (node == null) return remaining == 0;</code> and otherwise recurses into both children with <code>remaining − node.val</code>. The tree is 1 with a single left child 2, so its only root-to-leaf path sums to 3. What does it return for the target 1?</p>`,
      answer: "true", accept: ["true"],
      explain: `<p>At 1 the remaining amount becomes 0, and the call on 1's missing right child receives 0 and returns <code>true</code>. But 1 is not a leaf, so the only real path is 1 → 2 with sum 3, and the answer is <code>false</code>. A path ends at a leaf, so test for the leaf and return <code>false</code> for <code>null</code>. <code>NullEndsRun.java</code> prints <code>buggy, target 1: true</code> and <code>fixed, target 1: false</code>.</p>` },
    { type: "choose", q: `<p>For which question must each call receive a parameter from its parent?</p>`,
      options: [
        { t: "Does every path from the root to a leaf stay below a fare cap?", ok: true, why: "A node cannot see the fares above it; the sum so far must come down as a parameter." },
        { t: "What is the height of the tree?", ok: false, why: "A height is built from the children's heights: bottom-up, a return value." },
        { t: "Is the tree balanced?", ok: false, why: "Balance depends on the heights below each node: bottom-up, with −1 as the bad news." },
        { t: "How many leaves does the tree have?", ok: false, why: "A count over the subtree: the children's counts come back up and are added." }
      ] },
    { type: "fixbug", q: `<p>This collector of matching runs returns <code>[[], []]</code> for the tree 1 with two children 2 and the target 3, instead of <code>[[1, 2], [1, 2]]</code>. Fix the line that stores a match.</p>`,
      code: "path.add(node.val);\nif (node.left == null && node.right == null && remaining == node.val) {\n    out.add(path);\n} else {\n    runs(node.left, remaining - node.val, path, out);\n    runs(node.right, remaining - node.val, path, out);\n}\npath.removeLast();",
      answer: "out.add(new ArrayList<>(path));",
      accept: ["out.add(new ArrayList<>(path));", "out.add(new ArrayList<>(path))", "out.add(new ArrayList<Integer>(path));", "out.add(List.copyOf(path));"],
      explain: `<p><code>out.add(path)</code> stores a reference to the one shared list, so both entries are the same object, and the un-choose steps empty it before the method returns. A copy freezes the path as it is at the leaf. <code>PathCopy.java</code> prints both lines.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m14-l4/NullEndsRun.java", run: true, output: "buggy, target 1: true\nfixed, target 1: false\n" },
    { file: "practice/examples/m14-l4/PathCopy.java", run: true, output: "buggy: [[], []]\nfixed: [[1, 2], [1, 2]]\n" }
  ],
  mistakes: [
    { mistake: `<p>Returning the path that bends at a node, <code>1 + left + right</code>, instead of one arm.</p>`, fix: `<p>The parent then extends a path that already uses the child with both of its own branches (P0543#w1). Return what the parent can extend, <code>1 + Math.max(left, right)</code>, and record the bent path in the field.</p>` },
    { mistake: `<p>Assuming the best path passes through the root.</p>`, fix: `<p>The highest node of the best path can be anywhere (P0543#w2 measures only paths through the root). Update <code>best</code> at every node, and return <code>best</code>, not the root's own value.</p>` },
    { mistake: `<p>Ending a root-to-leaf path at a missing child: <code>if (node == null) return remaining == 0;</code>.</p>`, fix: `<p>A node with one child is not a leaf, so a path cannot stop there. Return <code>false</code> for <code>null</code> and test the target at a leaf, where both children are <code>null</code>.</p>` },
    { mistake: `<p>Storing the shared path list instead of a copy, or forgetting to remove the node on the way back.</p>`, fix: `<p>Store <code>new ArrayList&lt;&gt;(path)</code>. Every <code>add</code> on entry needs its <code>removeLast()</code> before the call returns, on every route out of the method, or nodes of one branch leak into the next.</p>` },
    { mistake: `<p>Keeping the global answer in a parameter, or in a <code>static</code> field that is never reset.</p>`, fix: `<p>Java passes <code>int</code> by value, so updates to a parameter vanish when the call returns. A <code>static</code> field keeps its value from one test to the next. Use a field reset at the start of the public method, or return a record with both numbers.</p>` }
  ],
  production: `<p>User interface layout runs both directions on a tree of widgets. Flutter's documentation sums up its layout rule as "Constraints go down. Sizes go up. Parent sets position.": each parent passes size limits down to its children, each child returns the size it chose within them, and the parent then places the children. Browser layout follows the same shape, with the available width going down and content heights coming up. Inherited settings are top-down too: in CSS, inherited properties such as the font flow from an element to its descendants, and file-system permissions such as access-control lists are often inherited from the enclosing directory. Bottom-up summaries are the totals of every hierarchy: a directory's size, a cost centre's spending, a zone's revenue. In Rail Saathi a fare cap is checked top-down along a journey, and the longest single-zone stretch, a bottom-up report with a global answer, decides where a zone pass gives the most value.</p>`,
  deeper: `<p><b>Both directions in one problem.</b> The largest difference between a node and one of its ancestors (LeetCode 1026) passes the smallest and largest values seen above a node down, and each node compares itself with both. Distributing coins so that every node holds one (979) goes the other way: each call returns the excess of coins in its subtree, and the number of moves is the sum of |excess| over all edges, kept in a field.</p>
<p><b>Rerooting.</b> To answer a bottom-up question for every possible root, first compute the answers for one root bottom-up, then make a second, top-down pass that moves the root from a node to each child and adjusts the answer in O(1) per move. The sum of distances from every node (LeetCode 834, CSES 1133) is the standard example; M23 returns to it.</p>
<p><b>The field is optional.</b> Any global-answer recursion can return a pair instead: the arm and the best path anywhere in the subtree, combined as <code>best = max(left.best, right.best, left.arm + right.arm)</code>. That version has no shared state, so it is safe when two threads run the method at once and easier to test; the field version is shorter. The template has both.</p>
<p><b>Why bottom-up beats top-down for balance.</b> Checking balance from the top calls <code>height</code> at each node, and each such call costs the size of that node's subtree. Each node is counted once in the subtree of every ancestor and in its own, so the sum of all subtree sizes is the sum of (depth + 1) over all nodes: n(n + 1)/2 for a chain, whenever nothing stops the checks early. The bottom-up version computes each height once and passes it up, so it is O(n) whatever the shape.</p>
<p><b>Deep trees.</b> A bottom-up recursion can be turned into a loop with the postorder stack of lesson 14.2 and a <code>HashMap&lt;TreeNode, Integer&gt;</code> (or an <code>IdentityHashMap</code>) holding the value of each finished child; a top-down one with a preorder stack of (node, state) pairs. Both keep their memory on the heap, for chains of 10⁵ nodes on a judge with the default stack.</p>`,
  interview: {
    answer: `<p>"Checking every node with a separate height call would recompute each subtree once per ancestor, so I'd do it bottom-up in one pass. My helper check(node) returns the height of node's subtree if it's balanced, and minus one as soon as anything below it isn't. For null it returns zero. Otherwise I get the left result; if it's minus one I return minus one immediately. Same for the right. Then if the two heights differ by more than one I return minus one, and otherwise one plus the larger height. The answer is check(root) != -1. Correctness is induction on the subtree: a node is balanced exactly when both subtrees are balanced and their heights differ by at most one, and the children's calls give me both facts. Every node is visited once, so it's O(n) time and O(h) stack. The same habit covers the longest-path questions: the call returns what the parent can extend, one arm, and a field records the path that bends at this node, because the best path doesn't have to go through the root."</p>`,
    followups: [
      { q: "Why not write isBalanced(node) with a height() call at each node?", a: "Because height(node) costs the size of node's subtree, and calling it at every node adds up to the sum of all subtree sizes, which is O(n²) for a chain when nothing stops early. Returning the height together with the verdict computes each height once." },
      { q: "How would you avoid the global variable in the longest-path version?", a: "Return a small record with two numbers, the longest arm and the best path anywhere in the subtree. The parent combines best as the max of the two children's best and left arm plus right arm. No shared state, the same O(n)." }
    ]
  },
  recall: {
    line: "Ancestors' facts come down as parameters, a subtree's facts go up as return values, and a path that bends at a node goes into a field: return one arm, record left + right.",
    cards: [
      { front: "Cue: which direction does the information flow?", back: "About the path above (sum so far, largest so far, depth): a parameter, top-down. About the subtree below (height, size, balanced): a return value, bottom-up. The best path anywhere, not necessarily through the root: a field updated at every node." },
      { front: "Invariant of the global-answer recursion for the longest path?", back: "arm(node) returns the longest path going straight down from node; best holds the longest path that bends at any node already finished. The answer is best, not the root's return value." },
      { front: "Cost of the bottom-up balance check against calling height at every node?", back: "One pass: O(n) time, O(h) stack. Height at every node: the sum of subtree sizes, O(n²) on a chain when no check stops it early." },
      { front: "Java pitfalls with state in a tree recursion?", back: "int parameters are copies, so updates do not come back; a static field survives between tests, so reset it; a shared path list must be copied when stored and restored with removeLast() on the way out." }
    ]
  },
  references: [
    { title: "Flutter documentation: Understanding constraints", url: "https://docs.flutter.dev/ui/layout/constraints" },
    { title: "CSES 1131 Tree Diameter", url: "https://cses.fi/problemset/task/1131" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 14: Tree algorithms", url: "https://cses.fi/book/book.pdf" }
  ],
  quick: [
    { type: "single", q: "In the global-answer recursion for the longest path, what does a call on a node return to its parent?",
      options: [
        { t: "The longest path going straight down from the node, one arm", ok: true, why: "That is the only kind of path the parent can extend by one edge to itself." },
        { t: "The longest path that bends at the node, left + right", ok: false, why: "That path is complete; extending it would use the node with three neighbours. It goes into the field instead." },
        { t: "The best path found anywhere in its subtree", ok: false, why: "The parent cannot extend a path that may sit deep inside the subtree; that value belongs in the field (or in a second return value)." },
        { t: "Nothing; it only updates the field", ok: false, why: "Without the arm the parent cannot compute the path that bends at itself." }
      ] },
    { type: "short", q: "A path-sum check is called on the root with target 22, and the root's value is 5. Which remaining amount does each child receive?",
      answers: ["17"], why: "Each child receives remaining − node.val = 22 − 5. The parameter carries the part of the target that the path below must still supply." },
    { type: "single", q: "check(node) returns the height of a balanced subtree, or −1. The left child returns 3 and the right child returns 1. What does check(node) return?",
      options: [
        { t: "−1", ok: true, why: "The heights differ by 2, more than 1, so this node is where the tree stops being balanced." },
        { t: "4", ok: false, why: "That would be 1 + max(3, 1), correct only if the heights differed by at most 1." },
        { t: "5", ok: false, why: "1 + 3 + 1 counts nodes on a bent path; check returns a height." },
        { t: "2", ok: false, why: "The difference of the heights is not the return value; it only decides whether −1 is returned." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "A condition on the path from the root: \"root-to-leaf sum\", \"no ancestor is larger\", \"within a cap along the way\": pass it down",
      "A property of every subtree: height, size, sum, \"balanced\", \"the subtree with the largest average\": return it up",
      "\"The longest or heaviest path between any two nodes\", \"need not pass through the root\": return an arm, keep the best bend in a field"
    ],
    not: [
      "Not when paths may start and end anywhere going down and must be counted by sum: prefix sums on the tree (14.6)",
      "Not when the path may climb through a parent to reach other branches by distance: add parent links and search (14.6)",
      "Not when the answer per level is wanted: a queue (14.3)"
    ]
  },
  idea: "Pass down what the ancestors know, return up what the subtree knows, and keep in a field every answer that a parent cannot extend.",
  invariant: "// arm(node) == the longest path going straight down from node; best == the longest path that bends at a node already finished",
  correctness: `<p><b>Top-down, by induction on the depth of the call.</b> Claim: when <code>hasRun(node, remaining)</code> is called, <code>remaining</code> equals the target minus the sum of the values from the root down to node's parent. <i>Base:</i> the root is called with the target and has no ancestors. <i>Step:</i> a call passes <code>remaining − node.val</code> to its children, which subtracts exactly the one value added to the path. With this, a leaf's test <code>remaining == node.val</code> is true exactly when the whole root-to-leaf path adds up to the target, and the <code>||</code> over both children, with <code>false</code> for an empty subtree, finds such a leaf if one exists.</p>
<p><b>Bottom-up, by induction on the size of the subtree.</b> Claim: <code>check(node)</code> returns the height of node's subtree if that subtree is balanced, and −1 otherwise. The empty subtree is balanced with height 0. A non-empty subtree is balanced exactly when both child subtrees are balanced and their heights differ by at most 1; by the hypothesis the two calls report both facts, and the method returns −1 in exactly the other cases, otherwise 1 plus the larger height.</p>
<p><b>The global answer.</b> Every path in a tree has exactly one highest node, the bend, and consists of that node plus a downward path into at most two of its subtrees. By induction <code>arm</code> returns the longest downward path from each child, so when a node finishes, <code>l + r</code> is the longest path whose bend is this node, and <code>best</code> is at least that value. Every value <code>best</code> ever takes is the length of a real path, so after the last call it equals the maximum over all bends, which is the longest path in the tree. The answer cannot be read from the root's return value, because that value covers only paths that go straight down from the root.</p>`,
  cost: `<p><b>Time.</b> Each method calls itself once per node and once per null child, 2n + 1 calls of O(1) work, so O(n). Path sum II also copies each matching path, O(h) per copy, so O(n · h) in the worst case, when many leaves match. <code>ArrayList.add</code> and <code>removeLast</code> are amortised O(1). <b>Stack.</b> O(h) frames: O(log n) for a balanced tree, O(n) for a chain, with the default stack (1 MB on Linux/x64) and the 64 MB harness stack from lesson 14.1. <b>Memory.</b> The shared path list holds at most h + 1 values; storing every match costs O(number of matches · h).</p>
<p><b>Against recomputation.</b> Calling <code>height</code> (or an arm search) at every node costs the size of each subtree, summed over all nodes: n(n − 1)/2 + O(n) for a chain. <code>ZoneReports</code> counts 2 003 001 calls on 2 000 stations from scratch against 4 001 for the single pass, a factor of about 500, which at n = 10⁵ becomes the difference between 2 · 10⁵ and 5 · 10⁹ calls.</p>`,
  template: {
    file: "practice/templates/m14-l4.java",
    varies: `<p>What varies between problems: the <b>summary passed down</b> (a remaining sum, the depth, the largest or smallest value above), the <b>value returned up</b> (a height, a sum, a height or −1, a record), and for global answers the two lines that say <b>what the parent may extend</b> (one arm) and <b>what is complete here</b> (left + right, or node.val + left + right for weighted paths). A shared path list adds the un-choose step.</p>`
  },
  trace: {
    widget: "tree", engine: "returns",
    input: { tree: [9, 4, 11, 2, 7, null, null, 1, null, null, 8, null, 3, 5], fn: "diameter" },
    intro: `<p>This is the global-answer pattern: <code>depth(node)</code> returns the height in nodes, which is the longest arm plus the node itself, and on the way it sets <code>best</code> to the longest path, in edges, that bends at the node. Before each return, predict both numbers: what goes up to the parent and whether <code>best</code> changes. Watch the root: its own value is not the answer.</p>`,
    second: { input: { tree: [6, 3, 8, 2, null, null, 9, 1], fn: "balanced" }, columns: ["node", "left", "right", "returns"],
      intro: `<p>Now trace the balance check by hand: 6 with children 3 and 8; 3 has a left child 2, which has a left child 1; 8 has a right child 9. Write a row for every step. Decide where −1 first appears, and whether 8 and 9 are ever visited. Then check your table.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the longest same-zone stretch in order and indent it",
    lines: [
      { code: "static int best;", indent: 0 },
      { code: "static int longestStretch(TreeNode root) {", indent: 0 },
      { code: "best = 0;", indent: 1 },
      { code: "arm(root);", indent: 1 },
      { code: "return best;", indent: 1 },
      { code: "}", indent: 0 },
      { code: "static int arm(TreeNode node) {", indent: 0 },
      { code: "if (node == null) return 0;", indent: 1 },
      { code: "int left = arm(node.left);", indent: 1 },
      { code: "int right = arm(node.right);", indent: 1 },
      { code: "int l = node.left != null && node.left.val == node.val ? left + 1 : 0;", indent: 1 },
      { code: "int r = node.right != null && node.right.val == node.val ? right + 1 : 0;", indent: 1 },
      { code: "best = Math.max(best, l + r);", indent: 1 },
      { code: "return Math.max(l, r);", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "return l + r;", indent: 1, defect: "recursion", why: "It hands the parent a path that already bends here; the parent would extend a path through a node with three neighbours." },
      { code: "if (node.left == null || node.left.val != node.val) return 0;", indent: 1, defect: "invariant", why: "It stops exploring below a change of zone, so a long stretch entirely inside another zone's subtree is never seen." },
      { code: "best = Math.max(best, l + r + 1);", indent: 1, defect: "off-by-one", why: "l + r already counts edges; adding 1 counts stations, so a single station would report a stretch of 1." }
    ]
  },
  ladder: {
    warmup: ["P0112"],
    core: ["P0543", "P0110", "P0113"],
    stretch: ["P0979"],
    disguised: ["P1026"],
    deeper: [
      { title: "CSES 1131 Tree Diameter", url: "https://cses.fi/problemset/task/1131" },
      { title: "CSES 1133 Tree Distances II (bottom-up, then top-down)", url: "https://cses.fi/problemset/task/1133" }
    ]
  },
  bugs: [{ ref: "P0543#w1" }, { ref: "P0543#w2" }, { ref: "P0543#w3" }],
  whatIf: [
    { q: "What if a path may start and end at any node, going downwards, and you must count those with sum k?", a: "Top-down with a single remaining amount only covers paths that start at the root. Keep the prefix sums of the root-to-node path in a map and count earlier prefixes equal to sum − k, removing each prefix on the way back: O(n) instead of O(n · h) (lesson 14.6, practice session 2)." },
    { q: "What if the values can be negative in a root-to-leaf sum check?", a: "The recursion is still correct, because it explores every path. Only a shortcut such as \"stop when remaining drops below 0\" becomes wrong, since a later negative value can bring the sum back." },
    { q: "What if you need the longest path itself, not just its length?", a: "Remember the node where best was last improved, and let arm also tell you which child its arm goes through (or recompute it from the children's arms). Then walk down both arms from that bend: O(n) extra work at most." },
    { q: "What if the tree is a chain of 10⁵ nodes on a judge with the default stack?", a: "Every pattern here recurses to depth n. Rewrite with an explicit stack: a postorder loop with a map from node to its returned value for bottom-up, a preorder loop with (node, state) pairs for top-down." }
  ],
  contrast: {
    pattern: "prefix-sums",
    text: `<p><b>Root-to-leaf sums or any downward path?</b> When every path starts at the root, one number passed down, the remaining amount, settles each leaf, and the walk is O(n). When a path may start at any node and end at any node below it, the remaining amount would have to be tracked for every possible start, O(n · h). The statement's words decide: "from the root to a leaf" is top-down; "any path going downwards", "need not start at the root" is prefix sums on the root-to-node path with a map, the tree version of subarray sums (lesson 5.4), covered in lesson 14.6.</p>`
  }
};
