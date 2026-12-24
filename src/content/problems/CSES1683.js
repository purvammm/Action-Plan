export default {
  id: "CSES1683",
  source: "CSES 1683",
  site: "cses",
  num: 1683,
  title: "Planets and Kingdoms",
  url: "https://cses.fi/problemset/task/1683",
  difficulty: "Hard",
  tier: 4,
  minutes: 30,
  patterns: ["scc", "graph-traversal", "io"],
  module: "m25",

  contract: `<p><b>Input:</b> the first line holds n and m, the numbers of planets and teleporters. Each of the next m lines holds a b: a one-way teleporter from planet a to planet b. Two planets belong to the same <b>kingdom</b> when each can be reached from the other along teleporters. <b>Output:</b> first the number of kingdoms k, then, for planets 1 to n in order, a kingdom label from 1 to k, such that two planets get the same label exactly when they are in the same kingdom. Any such labelling is accepted. The program is a <code>public class Main</code> that reads standard input and writes standard output, as on the CSES judge.</p>`,
  clarify: [
    { q: "Which labelling should I print?", a: "Any one: the kingdoms may be numbered in any order, as long as the labels run from 1 to k and two planets share a label exactly when each reaches the other. The course checker compares the grouping. Its performance tests have a single kingdom, so there the output is forced." },
    { q: "Can a teleporter lead to its own planet, or appear twice?", a: "The constraints allow both. Neither changes any kingdom, and the algorithm needs no special case for them." },
    { q: "Is a planet with no way back a kingdom of its own?", a: "Yes. Every planet reaches itself, so a planet that shares a cycle with nobody forms a kingdom of size 1." },
    { q: "How deep can a depth-first search go?", a: "Up to n = 10⁵ levels, for a long chain of teleporters. A recursive search needs a large stack for that; an explicit stack of planets avoids the question." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · 1 ≤ m ≤ 2·10⁵ · 1 ≤ a, b ≤ n · time limit 1 s on CSES</p>`,
  target: `<p>A kingdom is a <b>strongly connected component</b>: a largest set of planets in which each reaches every other. Testing reachability from every planet costs O(n·(n + m)), about 3·10¹⁰ steps, and O(n²) memory for the answers. Kosaraju's algorithm (two depth-first searches) or Tarjan's (one) finds every component in O(n + m), about 6·10⁵ steps. The input has 4·10⁵ numbers and the output 10⁵, so read with <code>BufferedReader</code> and print once.</p>`,
  handExample: {
    input: "n = 4; teleporters 1 → 2, 2 → 1, 2 → 3, 3 → 4. How many kingdoms are there, and which planets share one?",
    answer: "3: {1, 2}, {3}, {4}",
    accept: ["3: {1, 2}, {3}, {4}", "3", "3 kingdoms", "3; {1,2}, {3}, {4}", "3: 1 2, 3, 4"],
    explain: `<p>Planets 1 and 2 reach each other, so they share a kingdom. From planet 2 you can go on to 3 and then 4, but no teleporter leads back from 3 or 4, so each of them is a kingdom of its own. Any labelling of these three groups is a correct output, for example <code>3</code> and then <code>1 1 2 3</code>.</p>`
  },
  six: {
    contract: "Label every planet with its kingdom (strongly connected component); print k and the n labels; any labelling of the same groups is accepted.",
    constraints: "n ≤ 10⁵, m ≤ 2·10⁵: O(n + m), an explicit stack instead of deep recursion, fast input, one output write.",
    example: "1→2, 2→1, 2→3, 3→4 → 3 kingdoms: {1, 2}, {3}, {4}.",
    brute: "A BFS from every planet, then a and b share a kingdom when each reaches the other: O(n·(n + m)) time and O(n²) memory.",
    bottleneck: "Every BFS re-explores the same teleporters. Shrunk to points, the kingdoms form a graph with no cycle, and the finish times of one DFS order them so that searches on the reversed teleporters peel off one kingdom at a time.",
    invariant: "In pass 2, the unlabelled planet that finished last lies in a kingdom that no unlabelled kingdom can reach; reversed teleporters from it reach exactly its own kingdom. It breaks if pass 2 goes in increasing finish order or uses the original teleporters."
  },
  hints: {
    h1: `<p>Shrink every kingdom to a single point. What shape do the teleporters between kingdoms form, and why can that shape have no cycle?</p>`,
    h2: `<p>Run a depth-first search and record the moment each planet finishes. The planet that finishes last lies in a kingdom that no other kingdom can reach. Reverse every teleporter: what does a search from that planet reach now?</p>`,
    idea: `<p>Kosaraju's algorithm. Pass 1: an iterative DFS on the teleporters, appending each planet to <code>order[]</code> when its last teleporter has been tried. Pass 2: for i from n − 1 down to 0, if <code>order[i]</code> has no label yet, give it the next label and search the <i>reversed</i> teleporters from it, labelling every unlabelled planet reached. Print k, then the labels.</p>`
  },
  steps: [
    { label: "Read and build both graphs", html: `<p>Read all m teleporters into two <code>int</code> arrays, count the out-degrees, and fill one <code>int[]</code> per planet. Do the same with the pairs swapped for the reversed teleporters. No boxing: two million small <code>Integer</code> objects would cost time and memory.</p>` },
    { label: "Pass 1: finish order with an explicit stack", html: `<p>Keep <code>next[u]</code>, the index of the next teleporter of u to try. Look at the planet on top of the stack: if it has an untried teleporter to an unseen planet, push that planet; when all its teleporters are tried, pop it and append it to <code>order[]</code>. That is the same finish order a recursive DFS produces, without a 10⁵-deep call stack.</p>` },
    { label: "Pass 2: peel off kingdoms in decreasing finish time", html: `<p>Walk <code>order[]</code> from the end. Each planet that is still unlabelled starts a new kingdom: label it, then search the reversed teleporters, labelling every unlabelled planet you reach. A planet is labelled when it is pushed, so it is pushed only once.</p>` },
    { label: "Print k and the labels", html: `<p>Append k and then the n labels to one <code>StringBuilder</code> and print it once.</p>` }
  ],
  correctness: `<p><b>The kingdom graph has no cycle.</b> Shrink each kingdom to one point and keep a teleporter between points when one exists between their planets. A cycle among the points would let every planet on it reach every other, merging those kingdoms into one, so the result is a directed acyclic graph.</p>
<p><b>Finish times.</b> Let f(C) be the latest finish time of a planet in kingdom C. If some teleporter leads from kingdom C to kingdom D ≠ C, then f(C) &gt; f(D). If the search enters C first, at planet x, it reaches all of C and D before x finishes, so x finishes after all of D. If it enters D first, it finishes all of D without reaching C, because no route leads from D back to C, and C's planets finish later.</p>
<p><b>Pass 2 invariant.</b> Each search labels exactly one whole kingdom. Let s be the unlabelled planet with the latest finish time, in kingdom C. Any kingdom with a teleporter into C has a larger f, so by the order of pass 2 it is already labelled. A reversed teleporter out of C corresponds to an original teleporter into C, so the search from s leaves C only towards labelled planets, which it skips. Reversing every teleporter keeps C strongly connected, so the search reaches all of C. By induction over the searches, every kingdom receives one label of its own, numbered 1 to k.</p>`,
  complexity: `<p><b>Time.</b> Building the lists is two counting passes, O(n + m). In pass 1 each planet is pushed and popped once and each teleporter is tried once through <code>next[u]</code>, so O(n + m). In pass 2 each planet is labelled and pushed once and each reversed teleporter is scanned once, so O(n + m). Reading and printing are linear in the input and output sizes. Total O(n + m), about 6·10⁵ basic steps.</p>
<p><b>Space.</b> O(n + m) <code>int</code>s: the two teleporter arrays, both sets of lists, and <code>order</code>, <code>stack</code>, <code>next</code>, <code>seen</code> and <code>kingdom</code>, about 3 MB in all. The explicit stack holds at most n planets, so no call stack grows with the input.</p>`,
  wrong: [
    {
      id: "w1", label: "Pass 2 in increasing finish order", defect: "invariant",
      find: "for (int i = n - 1; i >= 0; i--)", replace: "for (int i = 0; i < n; i++)",
      why: `<p>The planet that finished <i>first</i> usually lies in a kingdom at the end of the teleporters, and reversed teleporters lead out of it into the kingdoms upstream, which are not labelled yet. With the single teleporter 1 → 2, pass 1 finishes planet 2 first; the reversed teleporter 2 → 1 then pulls planet 1 into its kingdom, and the output says one kingdom instead of two.</p>`,
      testIndex: 2
    },
    {
      id: "w2", label: "Pass 2 on the original teleporters", defect: "wrong-technique",
      find: "for (int v : rev[u])", replace: "for (int v : out[u])",
      why: `<p>The planet that finished last lies in a kingdom that nothing else reaches, but it may reach many other kingdoms itself. Searching the original teleporters from it labels everything downstream as one kingdom. With 1 → 2, the search from planet 1 reaches planet 2 and merges two kingdoms. Reversing the teleporters is what keeps the search inside its own kingdom.</p>`,
      testIndex: 2
    },
    {
      id: "w3", label: "Tarjan's algorithm with ArrayDeque.contains", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n    private static List<List<Integer>> out;\n    private static int[] disc, low, kingdom;\n    private static int timer, k;\n    private static final ArrayDeque<Integer> stack = new ArrayDeque<>();\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt(), m = nextInt();\n        out = new ArrayList<>();\n        for (int i = 0; i <= n; i++) out.add(new ArrayList<>());\n        for (int i = 0; i < m; i++) { int a = nextInt(), b = nextInt(); out.get(a).add(b); }\n        disc = new int[n + 1];\n        low = new int[n + 1];\n        kingdom = new int[n + 1];\n        for (int s = 1; s <= n; s++) if (disc[s] == 0) dfs(s);\n        StringBuilder sb = new StringBuilder();\n        sb.append(k).append('\\n');\n        for (int p = 1; p <= n; p++) sb.append(kingdom[p]).append(p < n ? ' ' : '\\n');\n        System.out.print(sb);\n    }\n\n    private static void dfs(int u) {                      // Tarjan's algorithm\n        disc[u] = low[u] = ++timer;\n        stack.push(u);\n        for (int v : out.get(u)) {\n            if (disc[v] == 0) { dfs(v); low[u] = Math.min(low[u], low[v]); }\n            else if (stack.contains(v)) low[u] = Math.min(low[u], disc[v]);   // a linear scan\n        }\n        if (low[u] == disc[u]) {                           // u is the first planet of its kingdom\n            k++;\n            int v;\n            do { v = stack.pop(); kingdom[v] = k; } while (v != u);\n        }\n    }\n}\n",
      why: `<p>Tarjan's algorithm is a correct one-pass alternative, and this version gets every grouping right. The trap is the "is v still on the stack?" test: <code>ArrayDeque.contains</code> walks the deque element by element. With one big kingdom every planet stays on the stack until the end, so on the long line of 10⁵ planets each of the 10⁵ teleporters back down the line scans tens of thousands of entries, billions of <code>Integer.equals</code> calls in all. A <code>boolean[] onStack</code>, set on push and cleared on pop, makes the test O(1).</p>`,
      testIndex: 13
    }
  ],
  variations: [
    `<p><b>Tarjan's algorithm:</b> one DFS with discovery times, low-links and a stack of planets; when <code>low[u] == disc[u]</code>, pop the stack down to u to form a kingdom. Keep a <code>boolean[] onStack</code>, and make the search iterative or give it a large stack.</p>`,
    `<p><b>Flight Routes Check (CSES 1682):</b> only asks whether everything is one kingdom. A search from planet 1 on the teleporters and one on the reversed teleporters answer it; a planet missed by either gives the pair to print.</p>`,
    `<p><b>Coin Collector (CSES 1686):</b> shrink each kingdom to one point carrying the sum of its coins, then run a longest-path DP over the resulting graph in topological order. Kosaraju's pass 2 already produces the kingdoms in topological order.</p>`,
    `<p><b>Giant Pizza (CSES 1684):</b> 2-SAT. Each wish "a or b" becomes the teleporters not-a → b and not-b → a; a choice that satisfies every wish exists exactly when no topping shares a kingdom with its own negation.</p>`
  ],
  explain: `<p>"A kingdom is a strongly connected component, so I use Kosaraju's algorithm. If I shrink each kingdom to a point, the teleporters between kingdoms form a graph with no cycles. First pass: a depth-first search that records the order in which planets finish. I use an explicit stack with a next-edge pointer per planet, because a chain can be a hundred thousand deep. The planet that finishes last lies in a kingdom nothing else can reach. Second pass: I walk the finish order backwards and, from each unlabelled planet, search the reversed teleporters, labelling everything I reach. Reversed edges out of that kingdom only lead to kingdoms that are already labelled, so each search covers exactly one kingdom. Both passes touch each planet and teleporter once, so it's O(n plus m), and I print k and the labels from one StringBuilder. I'd test a single teleporter between two planets, a self-loop, and one long cycle."</p>`,
  followups: [
    { q: "Why does pass 2 use the reversed teleporters?", a: "The planet that finishes last lies in a kingdom that no other kingdom reaches, but on the original teleporters it can reach many kingdoms downstream. Reversing every teleporter turns that kingdom into one that cannot be left except towards kingdoms already labelled, so the search stays inside it." },
    { q: "Can you find the kingdoms in a single pass?", a: "Yes, with Tarjan's algorithm: discovery times and low-links as for bridges, plus a stack of planets. When a planet's low equals its own discovery time, it is the first planet of its kingdom, and popping the stack down to it gives the whole kingdom. Track stack membership with a boolean array." }
  ],
  insight: {
    trigger: "Group the nodes of a directed graph by mutual reachability, or reason about cycles in a directed graph, at 10⁵ scale.",
    technique: "Kosaraju: finish order from one iterative DFS, then searches on the reversed graph in decreasing finish time; each search is one strongly connected component.",
    invariant: "The unlabelled node that finished last lies in a component no unlabelled component reaches, so the reversed search stays inside it.",
    trap: "Increasing finish order or the original edges in pass 2, recursion 10⁵ deep on a small stack, and ArrayDeque.contains as Tarjan's on-stack test."
  },
  related: ["CSES1682", "P0207", "P0547", "P1192"]
};
