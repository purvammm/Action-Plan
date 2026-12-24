// Lesson 17.1 · The template: choose, explore, un-choose; the decision tree; counting leaves.
const node = (x, y, w, label, cls = "c-box") =>
  `<rect class="${cls}" x="${x - w / 2}" y="${y - 15}" width="${w}" height="30" rx="7"/><text class="t" x="${x}" y="${y + 5}" text-anchor="middle">${label}</text>`;
const edge = (x1, y1, x2, y2, cls = "ln") => `<line class="${cls}" x1="${x1}" y1="${y1 + 15}" x2="${x2}" y2="${y2 - 15}"/>`;

// Permutations of [1, 2, 3]: the path root -> [2] -> [2, 3] -> [2, 3, 1] is highlighted.
const P1 = [[110, "[1]"], [320, "[2]"], [530, "[3]"]];
const P2 = [[60, "[1, 2]", 0], [160, "[1, 3]", 0], [270, "[2, 1]", 1], [370, "[2, 3]", 1], [480, "[3, 1]", 2], [580, "[3, 2]", 2]];
const P3 = ["[1, 2, 3]", "[1, 3, 2]", "[2, 1, 3]", "[2, 3, 1]", "[3, 1, 2]", "[3, 2, 1]"];
const onPath = { "[2]": 1, "[2, 3]": 1, "[2, 3, 1]": 1 };
const permSvg = `<svg viewBox="0 0 640 310" xmlns="http://www.w3.org/2000/svg">
${P1.map(([x]) => edge(320, 30, x, 100, x === 320 ? "ar" : "ln")).join("")}
${P2.map(([x, , p]) => edge(P1[p][0], 100, x, 170, x === 370 ? "ar" : "ln")).join("")}
${P2.map(([x], i) => edge(x, 170, x, 240, i === 3 ? "ar" : "ln")).join("")}
${node(320, 30, 70, "[ ]", "c-hl")}
${P1.map(([x, l]) => node(x, 100, 70, l, onPath[l] ? "c-hl" : "c-box")).join("")}
${P2.map(([x, l]) => node(x, 170, 88, l, onPath[l] ? "c-hl" : "c-box")).join("")}
${P2.map(([x], i) => node(x, 240, 96, P3[i], onPath[P3[i]] ? "c-hl" : "c-alt")).join("")}
<text class="t-s" x="320" y="285" text-anchor="middle">Depth k has 3!/(3 − k)! calls: 1 + 3 + 6 + 6 = 16 calls, and the 6 leaves (shaded) are the 3! orders.</text>
<text class="t-s" x="320" y="304" text-anchor="middle">The highlighted route is the call stack while [2, 3, 1] is recorded.</text>
</svg>`;

// Combinations: 2 of A, B, C, D with the start index. [D] is pruned: no station is left after it.
const C1 = [[145, "[A]"], [375, "[B]"], [520, "[C]"], [598, "[D]"]];
const C2 = [[55, "[A, B]", 0], [145, "[A, C]", 0], [235, "[A, D]", 0], [330, "[B, C]", 1], [420, "[B, D]", 1], [520, "[C, D]", 2]];
const combSvg = `<svg viewBox="0 0 640 260" xmlns="http://www.w3.org/2000/svg">
${C1.map(([x], i) => edge(320, 30, x, 100, i === 3 ? "ln-dash" : "ln")).join("")}
${C2.map(([x, , p]) => edge(C1[p][0], 100, x, 170)).join("")}
${node(320, 30, 70, "[ ]")}
${C1.map(([x, l], i) => node(x, 100, 66, l, i === 3 ? "c-mute" : "c-box")).join("")}
${C2.map(([x, l]) => node(x, 170, 80, l, "c-alt")).join("")}
<text class="t-s" x="598" y="134" text-anchor="middle">pruned</text>
<text class="t-s" x="320" y="215" text-anchor="middle">Each call chooses only stations after its last choice, so every pair has exactly one route: 6 leaves = C(4, 2).</text>
<text class="t-s" x="320" y="234" text-anchor="middle">[D] can never reach two stations: the "too few left" check skips it, 10 calls instead of 11.</text>
</svg>`;

export default {
  id: "m17-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m04-l2", "m04-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Backtracking builds an answer one choice at a time. You make a choice, let the same method finish the rest of the answer, then take the choice back, so that the next option starts from exactly the same place. Drawn on paper, the choices form a tree whose leaves are the complete answers, so counting the leaves tells you what the search costs.</p>`,
  analogy: {
    text: `<p>A driver exploring every route through a shunting yard. At the first set of points he takes the first branch and follows it to the end of the line, reverses to the last set of points and takes the next branch, and so on. Every route is driven exactly once, in a fixed order, and he needs no list of the routes already tried: each set of points tells him which branch comes next.</p>`,
    limit: `<p>A train must reverse along every metre it came by, while a program undoes a choice in one step by removing the last item; and all the yard's routes exist before the driver sets out, whereas a search builds its tree as it goes and can skip a whole branch without entering it (pruning, lesson 17.3).</p>`
  },
  how: `<p><b>The decision tree.</b> Backtracking answers questions of the form "list every arrangement that …". Model the search as a tree. Each node is a partial answer, called the <i>path</i>; each edge is one choice that extends it; a leaf is a complete answer, or a dead end where no choice is allowed. One recursive call is one node: it receives the path built so far and tries each allowed choice. At any moment the call stack is the route from the root to the current node.</p>
<p><b>Choose, explore, un-choose.</b> Every search in this module has the same loop:</p>
<pre><code>void backtrack(path) {
    if (path is complete) { record a copy of path; return; }
    for (each choice allowed at this node) {
        apply the choice to path;      // choose
        backtrack(path);               // explore everything below it
        undo the choice;               // un-choose
    }
}</code></pre>
<p>The path is one shared list, so the undo line is what makes the loop work: when the recursive call returns, the path must be exactly as it was before the choice, because the next iteration extends that same path. The invariant has two halves. On entry, the path holds the choices on the route from the root. On return, the call has left the path, and every other mark it changed, as it found them. Recording needs a copy, <code>new ArrayList&lt;&gt;(path)</code>, because the list keeps changing after the record.</p>
<p><b>Combinations: start after the last choice.</b> To choose k of n items, where the same items in another order count as the same set, let each call choose only items that come after its last choice: the loop runs from <code>start</code>, and the recursive call receives <code>i + 1</code>. Every set then has exactly one route, the one that picks its items in index order. Record when the path holds k items; the tree has C(n, k) leaves. A one-line prune stops the loop when fewer items are left than are still needed (second diagram).</p>
<p><b>Permutations: any unused item next.</b> When order matters, any item not yet in the path may come next. A <code>boolean[] used</code> marks the items in the path: choosing sets <code>used[i]</code> and appends the item; un-choosing removes the last item and clears <code>used[i]</code>. Two changes, so two undos. Record when the path holds all n items: n! leaves (first diagram).</p>
<p><b>Subsets: one decision per item.</b> A subset is n yes-or-no decisions, one per item. The take-or-skip tree has one level per item, two children at every node (take the item, skip it) and 2ⁿ leaves, one per subset. The start-index tree of combinations contains the same subsets in a different shape; working out which of its nodes to record is the first problem of this lesson.</p>
<p><b>Counting leaves gives the cost.</b> The running time is the number of nodes times the work per node, plus the cost of recording each leaf. For permutations, depth k holds n!/(n − k)! nodes, about e·n! in all, and each of the n! leaves copies n values: O(n·n!). The worked example counts them: 16 calls for three stations and 109 601 for eight, and from six stations on the ratio of calls to leaves stays at e ≈ 2.718. The take-or-skip subset tree has 2ⁿ⁺¹ − 1 nodes and 2ⁿ leaves, and its copies add up to n·2ⁿ⁻¹ values: O(n·2ⁿ).</p>
<p><b>Reading the constraints.</b> Turn this round when you read a statement: 2²⁰ ≈ 10⁶ subsets and 10! ≈ 3.6·10⁶ orderings fit in a second, while 2³⁰ ≈ 10⁹ subsets or 13! ≈ 6.2·10⁹ orderings do not. So n up to about 20 for subsets, and up to about 10 for orderings, is the usual cue for a complete search. When the answers must all be listed, their total size (n·2ⁿ⁻¹ values, n·n! values) is a lower bound for any algorithm, so the search is not wasteful.</p>`,
  diagrams: [
    {
      id: "permutation-tree", title: "The decision tree of the permutations of [1, 2, 3]",
      alt: "A tree with the empty path at the root. The root has three children, [1], [2] and [3]. Each of them has two children that add one unused value: [1, 2] and [1, 3] under [1], [2, 1] and [2, 3] under [2], [3, 1] and [3, 2] under [3]. Each of those has one child, a leaf with all three values: [1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2] and [3, 2, 1]. The route from the root through [2] and [2, 3] to [2, 3, 1] is highlighted as the call stack at the moment [2, 3, 1] is recorded. Depth k has 3!/(3 − k)! calls, so the tree has 1 + 3 + 6 + 6 = 16 calls and 6 leaves.",
      svg: permSvg
    },
    {
      id: "combination-tree", title: "Two of four stations: each call starts after its last choice",
      alt: "A tree with the empty path at the root and four children, [A], [B], [C] and [D]. [A] has the children [A, B], [A, C] and [A, D]; [B] has [B, C] and [B, D]; [C] has [C, D]; [D] has none and is drawn dashed as pruned, because no station comes after D. The six leaves are the six pairs, C(4, 2) = 6, each reached by one route. Without the check the search makes 11 calls; with the too-few-left check it skips [D] and makes 10.",
      svg: combSvg
    }
  ],
  example: {
    title: "Inspection plans: which stations, and in which order",
    tabs: [
      { label: "InspectionPlans.java", file: "practice/examples/m17-l1/InspectionPlans.java",
        output: "Two of four stations for a surprise check:\n  [Agra, Bhopal] [Agra, Chennai] [Agra, Delhi] [Bhopal, Chennai] [Bhopal, Delhi] [Chennai, Delhi]\n  6 plans, 11 calls; with the \"too few left\" check, 10 calls\nFive of ten stations: 252 plans, 638 calls; with the check, 462 calls\nOrders for visiting three stations:\n  [Agra, Bhopal, Chennai] [Agra, Chennai, Bhopal] [Bhopal, Agra, Chennai] [Bhopal, Chennai, Agra] [Chennai, Agra, Bhopal] [Chennai, Bhopal, Agra]\n  6 orders, 16 calls\nCounting leaves: orders of n stations\n  n = 1:      1 leaves,       2 calls, calls / leaves = 2.000\n  n = 2:      2 leaves,       5 calls, calls / leaves = 2.500\n  n = 3:      6 leaves,      16 calls, calls / leaves = 2.667\n  n = 4:     24 leaves,      65 calls, calls / leaves = 2.708\n  n = 5:    120 leaves,     326 calls, calls / leaves = 2.717\n  n = 6:    720 leaves,    1957 calls, calls / leaves = 2.718\n  n = 7:   5040 leaves,   13700 calls, calls / leaves = 2.718\n  n = 8:  40320 leaves,  109601 calls, calls / leaves = 2.718\n" }
    ],
    note: `<p>Run it with <code>java --source 21 InspectionPlans.java</code>. <code>choose</code> is the combinations tree (record at k stations, recurse with <code>i + 1</code>) and <code>order</code> is the permutations tree (record when every station is placed, mark with <code>used</code>). The "too few left" check saves little for two of four stations but 176 of 638 calls for five of ten. The last block counts calls against leaves: the ratio settles at e ≈ 2.718, which is why a permutation search costs a small constant times n! nodes, plus n values copied per leaf.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The permutations search runs on four stations. How many calls does it make in total, the first call included?</p>`,
      answer: "65", accept: ["65", "65 calls"],
      explain: `<p>Depth 0 has 1 call, depth 1 has 4, depth 2 has 4 · 3 = 12, depth 3 has 4 · 3 · 2 = 24, and depth 4 has the 24 leaves: 1 + 4 + 12 + 24 + 24 = 65, the n = 4 line of <code>InspectionPlans.java</code>. Only 24 calls are answers; the other 41 are the partial orders on the way to them.</p>` },
    { type: "choose", q: `<p>In the combinations search the recursive call receives <code>i + 1</code>. What goes wrong if it receives <code>start + 1</code> instead?</p>`,
      options: [
        { t: "A later call may choose an item at or before the one just chosen, so the same set comes out in several orders, and some paths repeat an item", ok: true, why: "With start + 1, a call that chose index 2 lets its child start at 1, so [C, B] appears beside [B, C], and [C, C] as well. Index order along a path was what made each set appear once (the P0078#w3 bug)." },
        { t: "Nothing changes, because start + 1 and i + 1 are the same value", ok: false, why: "They are equal only in the first iteration of the loop, where i == start. From the second iteration on, start + 1 is smaller than i + 1." },
        { t: "Some sets are never produced", ok: false, why: "Every increasing sequence of indexes is still a route, because start + 1 ≤ i + 1. The bug adds wrong paths; it does not remove right ones." }
      ] },
    { type: "fixbug", q: `<p>This search should list every pair of stations from <code>[A, B, C]</code>, but it prints <code>[[A, B]]</code>. Write the missing line.</p>`,
      code: "static void choose(String[] s, int k, int start, List<String> path, List<List<String>> out) {\n    if (path.size() == k) {\n        out.add(new ArrayList<>(path));\n        return;\n    }\n    for (int i = start; i < s.length; i++) {\n        path.add(s[i]);\n        choose(s, k, i + 1, path, out);\n    }\n}",
      answer: "path.remove(path.size() - 1);",
      accept: ["path.remove(path.size() - 1);", "path.remove(path.size()-1);", "path.remove(path.size() - 1)", "path.removeLast();"],
      explain: `<p>The un-choose line belongs right after the recursive call. Without it the path never shrinks: after [A, B] is recorded, the loop appends C to make [A, B, C], which is longer than two and never recorded, and every later path is longer still. <code>NoUnchoose.java</code> prints <code>without un-choose: [[A, B]]</code> and <code>with un-choose:    [[A, B], [A, C], [B, C]]</code>. (<code>path.removeLast()</code> does the same in Java 21.)</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m17-l1/NoUnchoose.java", run: true, output: "without un-choose: [[A, B]]\nwith un-choose:    [[A, B], [A, C], [B, C]]\n" }
  ],
  mistakes: [
    { mistake: `<p>Recording the path itself: <code>out.add(path)</code>.</p>`, fix: `<p>There is only one path list, and the search keeps changing it. The output then holds many references to that one list, which is empty when the search ends. Record a snapshot: <code>new ArrayList&lt;&gt;(path)</code> or <code>List.copyOf(path)</code>.</p>` },
    { mistake: `<p>Undoing only one of two changes, such as removing the value from the path but leaving <code>used[i]</code> set.</p>`, fix: `<p>Every change made by the choose step needs its own undo, in reverse order, after the recursive call. A mark left behind blocks that item for the rest of the search (the P0046#w1 bug).</p>` },
    { mistake: `<p>Un-choosing with <code>path.remove(nums[i])</code> on a <code>List&lt;Integer&gt;</code>.</p>`, fix: `<p>With an <code>int</code> argument Java picks <code>remove(int index)</code>, not <code>remove(Object)</code>, so it removes by position: an <code>IndexOutOfBoundsException</code>, or the wrong element. Remove the last element: <code>path.remove(path.size() - 1)</code>.</p>` },
    { mistake: `<p>Using the wrong tree: the permutations loop (from 0) for a combinations question, or the start-index loop for an orderings question.</p>`, fix: `<p>Ask whether order matters. From 0 with <code>used</code>, each set of k items comes out k! times; from <code>start</code>, only the increasing order of each set appears (the P0046#w2 bug).</p>` },
    { mistake: `<p>Estimating the cost from the number of answers alone.</p>`, fix: `<p>The inner nodes and the copies count too. A permutation search makes about e·n! calls, not n!, and copies n values per answer, so it is O(n·n!); say both parts when you give the complexity.</p>` }
  ],
  production: `<p>Search with undo runs inside many everyday tools. Regular-expression engines that match by backtracking try one way to split the input, back out on a mismatch and try the next, so a pattern with nested repetition can behave like a search without pruning: in a measurement for this lesson, Python 3.11's <code>re</code> module took about twice as long for every extra a when matching <code>(a+)+b</code> against a run of a's followed by c, a denial-of-service risk known as ReDoS. Java's <code>java.util.regex</code> backtracks too, although on JDK 21 the same pattern and input returned at once, so services test the patterns they accept and cap input lengths instead of trusting an engine's reputation. pip, Python's package installer, resolves versions by trying a candidate, following its dependencies and backtracking when two requirements clash, and its documentation explains why that can take long. Constraint and SAT solvers, used for hardware verification, timetables and crew rosters (Google OR-Tools is an open-source example), search a tree of decisions with heavy pruning. In this course the same template writes your test oracles: a <code>Brute.java</code> often enumerates every subset or ordering of a small input. For Rail Saathi, listing every way to split a group booking over coaches, or every order of stops for an inspection run, is this template with a rule attached.</p>`,
  deeper: `<p><b>Exact counts.</b> The permutation tree has Σ n!/(n − k)! nodes for k = 0 … n, which equals ⌊e·n!⌋ for n ≥ 1: 16 for n = 3 and 109 601 for n = 8, as the worked example counts. The take-or-skip subset tree has exactly 2ⁿ⁺¹ − 1 nodes. The pruned combinations tree has at most 1 + k·C(n, k) nodes, because every node lies on the route to some leaf and each route has k nodes below the root.</p>
<p><b>Swapping instead of a used array.</b> A common alternative builds permutations in place: swap <code>nums[start]</code> with each <code>nums[i]</code> for i ≥ start, recurse on start + 1, and swap back. It needs no path list and no <code>used</code> array, but forgetting the swap back silently produces wrong orderings (the P0046#w3 bug), and the orderings no longer come out in lexicographic order.</p>
<p><b>Without recursion.</b> Subsets: count a mask from 0 to 2ⁿ − 1 and take item i when bit i is set. Permutations: the next-permutation step (LeetCode 31) turns one ordering into the next in lexicographic order in O(n), so a loop can visit all n! orderings with no stack. The k-th permutation (LeetCode 60) is built digit by digit from factorials, without listing the earlier ones.</p>
<p><b>Recursion depth.</b> The depth is the length of the path, at most n + 1 frames, so subsets and permutations never threaten Java's stack. Searches whose depth is a path through a grid (lesson 17.3) go deeper, but still only to hundreds of frames at interview sizes.</p>`,
  interview: {
    answer: `<p>"The question asks for every arrangement and n is at most ten, so the output itself is exponential, and I'll use backtracking. I picture a decision tree: each call holds a partial answer in a path list, tries every allowed next choice, recurses, and then undoes the choice so that the next option starts from the same path. For combinations I only choose items after the last one, passing i plus one, so each set has exactly one route; for permutations I keep a used array, and any unused item can go next. I record a copy of the path at the leaves, because the path keeps changing. The invariant is that every call returns with the path and the marks exactly as it found them. For the cost I count the tree: permutations have n factorial leaves and about e times that many calls, and each leaf copies n values, so it's O(n times n factorial); subsets are O(n times two to the n). The stack is only n deep. I'd test the smallest input and check the number of answers against the formula."</p>`,
    followups: [
      { q: "How do you know each answer appears exactly once?", a: "Each answer corresponds to exactly one sequence of choices: for a set, the increasing order of its indexes, which the start index enforces; for an ordering, its positions in order, which the used array allows exactly once. Different sequences are different routes in the tree, and every allowed sequence is tried, so each answer is recorded once and nothing else is." },
      { q: "Could you avoid copying the path at every leaf?", a: "Only if each answer can be consumed at once, for example counted, printed, or passed to a callback. If the method must return a list of answers, each answer needs its own list, so the O(n) copy per answer is part of the output cost anyway." }
    ]
  },
  recall: {
    line: "Choose, explore, un-choose, and every call leaves the path as it found it. Combinations: loop from start, recurse with i + 1, C(n, k) leaves. Permutations: used[], n! leaves, about e·n! calls. Cost = nodes × work per node + leaves × copy.",
    cards: [
      { front: "Which statement cues point to backtracking?", back: "\"Return all\", \"list every\" or \"every possible\" subsets, combinations, orders or placements, with small n (about 20 for subsets, about 10 for orderings)." },
      { front: "What is the invariant of a backtracking call?", back: "On entry the path holds the choices on the route from the root; on return the path and every mark are exactly as they were on entry." },
      { front: "How many calls does the permutations search make for n items, and what does it cost?", back: "Σ n!/(n − k)! = ⌊e·n!⌋ calls, n! of them leaves; O(n·n!) time with the copies, O(n) extra space." },
      { front: "Combinations of k from n: what does the recursive call receive, and why?", back: "i + 1: only later items, so every set has exactly one route, its index order." },
      { front: "Java trap: path.remove(x) with an int x on a List<Integer>?", back: "It calls remove(int index), not remove(Object). Un-choose with path.remove(path.size() - 1)." }
    ]
  },
  references: [
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 5 (complete search)", url: "https://cses.fi/book/book.pdf" },
    { title: "USACO Guide: Complete Search with Recursion", url: "https://usaco.guide/bronze/complete-rec" },
    { title: "Java SE 21 API: List.remove(int) and List.remove(Object)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/List.html#remove(int)" }
  ],
  quick: [
    { type: "single", q: "The permutations search runs on three items. How many leaves does its decision tree have?",
      options: [
        { t: "6", ok: true, why: "A leaf is a complete ordering, and three items have 3! = 6 orderings." },
        { t: "8", ok: false, why: "That is 2³, the number of subsets, which is a different tree." },
        { t: "16", ok: false, why: "That is the number of calls, inner nodes included: 1 + 3 + 6 + 6." },
        { t: "3", ok: false, why: "That is the number of children of the root, the choices for the first position." }
      ] },
    { type: "short", q: "In the combinations template, what does the recursive call receive as its new start? (Write the expression.)",
      answers: ["i + 1", "i+1"], why: "Later calls may only choose items after the one just chosen, so each set is built in index order, by exactly one route." },
    { type: "single", q: "Why does the record line add new ArrayList<>(path) rather than path?",
      options: [
        { t: "path is one list that the search keeps changing; without a copy every entry is the same list, empty at the end", ok: true, why: "The copy freezes the answer at the moment it is recorded." },
        { t: "ArrayList cannot be added to another list without copying", ok: false, why: "A List<List<Integer>> accepts any List<Integer>, including path itself; that is exactly the bug." },
        { t: "To make the answer immutable, which the contract requires", ok: false, why: "new ArrayList<>(path) is still mutable. The point is a separate snapshot, not immutability." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Return all\", \"list every\" or \"every possible\" subset, combination, ordering, placement or string",
      "n is small: about 20 or less for subsets, about 10 or less for orderings, so the answer itself is exponential",
      "An answer is a sequence of choices, and the choices allowed depend on the choices already made"
    ],
    not: [
      "Not when only the number of answers, the best answer or a yes/no is asked and the same sub-question repeats: memoise or use DP (17.4, M22)",
      "Not when n is 10⁵: no exponential search finishes; look for sorting, a greedy rule or DP",
      "Not for reachability or connected regions of a graph: DFS marks each cell once and never unmarks it (M18)"
    ]
  },
  idea: "Build each answer one choice at a time on a shared path, let the recursion finish it, then undo the choice so that the next option starts from the same state.",
  invariant: "// on entry: path holds the choices on the route from the root; on return: path and every mark are as they were on entry",
  correctness: `<p><b>A call leaves the state as it found it</b> (induction on the height of the call's subtree). A call that records and returns changes nothing. Otherwise each loop iteration makes one change, calls a smaller subtree, which by the induction hypothesis returns with the state unchanged, and then undoes its change. So after every iteration, and therefore when the call returns, the state is what it was on entry.</p>
<p><b>The invariant on entry.</b> It follows that when a call starts, the path holds exactly the choices made on the route from the root: each ancestor added one item and has not removed it yet. For combinations those items are in increasing index order and all before <code>start</code>; for permutations <code>used</code> marks exactly the items in the path.</p>
<p><b>Every answer exactly once.</b> A set of k items has one increasing order of indexes. That sequence of choices is allowed at every step, because each next index is at least <code>start</code>, so the search follows it, and by one route only, because two different routes differ at some choice. An ordering of all n items is a sequence of distinct indexes; <code>used</code> allows every such sequence, and different sequences are different routes. The prune is safe too: it stops the loop only when fewer than k − |path| items remain from i onwards, and then no set can be completed with this choice or any later one. Only complete paths are recorded, so nothing else enters the output.</p>
<p><b>Termination.</b> Each recursive call has a longer path (and for combinations a larger <code>start</code>), and no path grows beyond n items, so the tree is finite.</p>`,
  cost: `<p><b>Count the nodes, then the work per node.</b> Permutations of n: depth k holds n!/(n − k)! calls, ⌊e·n!⌋ in all (16 for n = 3, 1 957 for n = 6, 109 601 for n = 8, as the worked example counts). Each call loops over n indexes, and each of the n! leaves copies n values, so the time is O(n·n!). Combinations with the prune: every node lies on the route to some leaf, so there are at most 1 + k·C(n, k) calls; every loop iteration either makes one of those calls or stops the loop, and each leaf copies k values, so the time is O(k·C(n, k)): 462 calls for five of ten stations, 638 without the prune. Subsets by take or skip: 2ⁿ⁺¹ − 1 calls and copies that add up to n·2ⁿ⁻¹ values, so O(n·2ⁿ).</p>
<p><b>Java costs.</b> <code>ArrayList.add</code> is amortised O(1), and <code>remove(path.size() - 1)</code> is O(1) because nothing shifts; removing at the front would be O(k). <code>new ArrayList&lt;&gt;(path)</code> copies k references, O(k). Reading or writing <code>boolean[] used</code> is O(1). Adding an <code>int</code> to a <code>List&lt;Integer&gt;</code> boxes it, but values from −128 to 127 come from the <code>Integer</code> cache, and copying a list copies references only, so small values cost no new objects.</p>
<p><b>Space.</b> The recursion is at most n + 1 frames deep and the path holds at most n items: O(n) beyond the output. The output is the large part: n·n! values for permutations and n·2ⁿ⁻¹ for subsets.</p>`,
  template: {
    file: "practice/templates/m17-l1.java",
    varies: `<p>What varies between problems: <b>the choices at a node</b> (the items after <code>start</code> for sets, any unused item for orders, the letters of the next digit, a bracket), <b>when a node is an answer</b> (k items chosen, all n placed, or every node when every partial answer counts), <b>what the recursive call receives</b> (<code>i + 1</code> to use each item once, <code>i</code> to allow reuse), and <b>the state to undo</b> (the path alone, or the path plus marks such as <code>used</code>).</p>`
  },
  trace: {
    widget: "recursion", engine: "permutations",
    input: { nums: [1, 2, 3] },
    intro: `<p>Predict each step of the permutations search on [1, 2, 3]: which value is chosen next, when a full path is recorded, and what <code>used</code> and the path hold after each un-choose. Keep an eye on the stack: it is the route from the root to the current node. Count the calls as you go; there are 16.</p>`,
    second: { input: { nums: [4, 9] }, columns: ["i", "used", "path", "result"],
      intro: `<p>Now fill the table for [4, 9] by hand, without the visualiser: one row after every choose and every un-choose. Write <code>used</code> as Java prints a boolean array, for example <code>[true, false]</code>, and the result as a list of lists. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the combinations search in order and indent it",
    lines: [
      { code: "static void choose(int n, int k, int start, List<Integer> path, List<List<Integer>> out) {", indent: 0 },
      { code: "if (path.size() == k) {", indent: 1 },
      { code: "out.add(new ArrayList<>(path));", indent: 2 },
      { code: "return;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "for (int x = start; x <= n; x++) {", indent: 1 },
      { code: "path.add(x);", indent: 2 },
      { code: "choose(n, k, x + 1, path, out);", indent: 2 },
      { code: "path.remove(path.size() - 1);", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "out.add(path);", indent: 2, defect: "state-leak", why: "This stores the one shared list; when the search ends it is empty, so every recorded combination is empty (the P0078#w1 bug)." },
      { code: "choose(n, k, start + 1, path, out);", indent: 2, defect: "off-by-one", why: "The next choice must come after x, the value just chosen, not after start; this lets [3, 2] and [2, 2] appear (the P0078#w3 bug)." },
      { code: "path.remove(x);", indent: 2, defect: "collection-trap", why: "With an int argument this is remove(int index): it removes by position, and throws once x reaches the path's length." }
    ]
  },
  ladder: {
    warmup: ["P0784", "P0077"],
    core: ["P0078", "P0046"],
    stretch: ["P0216"],
    disguised: ["P1239"],
    deeper: [
      { title: "CSES 1623 Apple Division", url: "https://cses.fi/problemset/task/1623" },
      { title: "CSES 2205 Gray Code", url: "https://cses.fi/problemset/task/2205" }
    ]
  },
  bugs: [{ ref: "P0078#w1" }, { ref: "P0078#w4" }, { ref: "P0046#w1" }, { ref: "P0046#w2" }],
  whatIf: [
    { q: "What if the values may repeat?", a: "Equal values in different positions build the same answer twice. Sort, and skip a value equal to the previous one among the children of a node; that is lesson 17.2." },
    { q: "What if n is 40 and you need the number of subsets with a given sum, not the list?", a: "2⁴⁰ ≈ 10¹² subsets cannot be visited. Count with DP over sums when the sums are small (17.4, M22), or split the items into two halves of 20 and combine their 2²⁰ subset sums (meet in the middle, 17.4)." },
    { q: "What if you need only one valid arrangement, not all of them?", a: "Return a boolean and stop as soon as a leaf succeeds, passing true up through every caller. The worst case is the same, but a good choice order often finds an answer early (17.3)." },
    { q: "What if you need the k-th ordering in lexicographic order for n = 20?", a: "20! ≈ 2.4·10¹⁸ orderings cannot be listed. Choose each position directly: (n − 1)! orderings start with each value, so dividing k by factorials picks the values one by one in O(n²)." }
  ],
  contrast: {
    pattern: "bits",
    text: `<p><b>Backtracking or a bit-mask loop?</b> Both can produce every subset of n ≤ 20 items. A loop over masks from 0 to 2ⁿ − 1 is shorter when every subset must be examined anyway and the test is cheap, and masks also index the states of bitmask DP later (M23). Backtracking wins as soon as the choices have structure: order matters (permutations), a rule cuts branches early (a target sum, a validity check), or the answer length varies. The cue is pruning: if you can reject a partial answer before it is complete, the tree lets you skip everything below it, and the mask loop cannot.</p>`
  }
};
