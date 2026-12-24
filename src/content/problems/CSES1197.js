export default {
  id: "CSES1197",
  source: "CSES 1197",
  site: "cses",
  num: 1197,
  title: "Cycle Finding",
  url: "https://cses.fi/problemset/task/1197",
  difficulty: "Hard",
  tier: 3,
  minutes: 35,
  patterns: ["bellman-ford", "io"],
  module: "m20",

  contract: `<p><b>Input:</b> the first line holds n and m, the numbers of nodes and edges. Each of the next m lines holds a, b and c: a directed edge from node a to node b of length c, which may be negative. <b>Output:</b> if the graph contains a cycle whose total length is negative, print <code>YES</code> and then the nodes of one such cycle in the order of its edges, with the first node repeated at the end (a cycle 1 → 2 → 4 → 1 is printed <code>1 2 4 1</code>). Any negative cycle is accepted. Otherwise print <code>NO</code>. The program is a <code>public class Main</code> reading standard input, as on the CSES judge.</p>`,
  clarify: [
    { q: "Must the cycle be reachable from node 1?", a: "No. A negative cycle anywhere in the graph counts, so a shortest-path search that starts only at node 1 can miss it." },
    { q: "How exactly is the cycle printed?", a: "Its nodes in the direction of the edges, each once, and then the first node again. Any rotation of any negative cycle is accepted: the course checker verifies that every consecutive pair is an edge and that the total length is negative." },
    { q: "Can an edge join a node to itself, or can two edges join the same pair?", a: "Nothing rules either out. A negative edge from x to itself is a cycle of one node, printed x x. For parallel edges the checker uses the shortest one between each pair." },
    { q: "Does a cycle of total length 0 count?", a: "No. Only a strictly negative total counts, so a graph whose cycles are all 0 or more gives NO." },
    { q: "How large can the numbers get?", a: "Lengths reach ±10⁹, and after n rounds a distance can be the length of a walk with thousands of edges, around −10¹², so distances must be long." }
  ],
  constraints: `<p>1 ≤ n ≤ 2500 · 1 ≤ m ≤ 5000 · 1 ≤ a, b ≤ n · −10⁹ ≤ c ≤ 10⁹ · time limit 1 s on CSES</p>`,
  target: `<p>Bellman–Ford is O(n·m) = 2500 × 5000 ≈ 1.25·10⁷ edge checks, comfortably fast. Running it once from every node multiplies that by n, about 3·10¹⁰, and Floyd–Warshall is O(n³) ≈ 1.6·10¹⁰: both far too slow. Dijkstra is not an option, because the lengths can be negative.</p>`,
  handExample: {
    input: "4 5\n1 2 2\n2 3 -4\n3 1 1\n3 4 5\n4 2 -1",
    answer: "YES 1 2 3 1",
    accept: ["YES 1 2 3 1", "YES 2 3 1 2", "YES 3 1 2 3"],
    explain: `<p>The cycle 1 → 2 → 3 → 1 has length 2 − 4 + 1 = −1, so the answer is YES with that cycle (any rotation of it is fine). The other cycle, 2 → 3 → 4 → 2, has length −4 + 5 − 1 = 0, which is not negative and would not be accepted.</p>`
  },
  six: {
    contract: "Report whether the directed graph has a cycle of negative total length anywhere, and print one: nodes in edge order, first node repeated at the end.",
    constraints: "n ≤ 2500, m ≤ 5000, lengths ±10⁹: Bellman–Ford in O(n·m) ≈ 1.25·10⁷ with long distances.",
    example: "1→2 (2), 2→3 (−4), 3→1 (1), 3→4 (5), 4→2 (−1) → YES 1 2 3 1; the cycle 2 3 4 2 has length 0.",
    brute: "Bellman–Ford from every node, or Floyd–Warshall with a check of d[v][v] < 0: O(n²·m) or O(n³), around 10¹⁰.",
    bottleneck: "A run from one start only sees the cycles it can reach. Starting every node at distance 0, as if an extra node had a 0-length edge to every node, covers the whole graph in a single run of n rounds.",
    invariant: "With all distances starting at 0, a change in round n proves a negative cycle, and walking n steps back along parent from the node changed last lands on it. It breaks if the search starts only at node 1 or skips the walk back."
  },
  hints: {
    h1: `<p>Bellman–Ford from a start node detects the negative cycles that the start can reach. Here a cycle can be anywhere. How could a single run start from every node at once?</p>`,
    h2: `<p>Give every node distance 0, as if a new node had an edge of length 0 to each of them, and relax all edges n times. If round n still improves some node, a negative cycle exists. Keep <code>parent[v]</code>, the node v was last improved from: where does following it lead?</p>`,
    idea: `<p>Let x be the node improved last in round n. Step <code>x = parent[x]</code> n times; x now lies on a negative cycle. Collect <code>parent[x]</code>, <code>parent[parent[x]]</code>, … until you are back at x, reverse the list (parent points against the edges), and print YES and the nodes with x at both ends. If a round changes nothing, print NO.</p>`
  },
  steps: [
    { label: "Start every node at distance 0", html: `<p>A <code>long[] dist</code> of zeros is Bellman–Ford from an imaginary extra node with a 0-length edge to every node. Every node, and so every cycle, is reachable from it, and the extra node needs no code at all.</p>` },
    { label: "Relax every edge for up to n rounds", html: `<p>In each round, check every edge a → b: if <code>dist[a] + c &lt; dist[b]</code>, lower <code>dist[b]</code>, set <code>parent[b] = a</code> and remember b as <code>last</code>. If a round changes nothing, distances are final, there is no negative cycle, and the answer is NO.</p>` },
    { label: "Step back onto the cycle", html: `<p>If round n still changed <code>last</code>, a negative cycle exists, but <code>last</code> may only hang off it (for example a node the cycle leads to). Follow <code>parent</code> n times: the walk must repeat a node, and since each node has one parent, it is then going round the cycle.</p>` },
    { label: "Collect and print in edge order", html: `<p>From x, collect <code>parent[x]</code>, <code>parent[parent[x]]</code>, … until x appears again. That lists the cycle against the direction of its edges, so reverse it, then print YES and the nodes, starting and ending with x, from one <code>StringBuilder</code>.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After round k, every <code>dist[v]</code> is the length of some walk ending at v (starting anywhere), and it is at most the length of every walk with at most k edges that ends at v. Initially all values are 0, the empty walk. A round relaxes every edge, so a walk of k + 1 edges ending with u → v is covered by <code>dist[u] + c</code> after the round.</p>
<p><b>No negative cycle: NO.</b> Removing a cycle from a walk does not make it longer, so the shortest walk into any node is a simple path with at most n − 1 edges. After round n − 1 nothing can improve, so the loop stops with no change and prints NO.</p>
<p><b>A negative cycle: round n changes something.</b> Suppose some round changed nothing. Then <code>dist[v] ≤ dist[u] + c</code> for every edge, and adding this up around a negative cycle C gives 0 ≤ length(C) &lt; 0, which is impossible. So every round changes something, including round n, and the answer is YES.</p>
<p><b>The walk back lands on a cycle.</b> If v was changed in round k through the edge u → v, then u's current value was set in round k − 1 or later: an older value would already have lowered v in round k − 1. So, walking back from the node changed in round n, the j-th node was changed in round n − j or later, and the first n nodes of the walk all have a parent. The n + 1 nodes of an n-step walk in an n-node graph include a repeat, and since each node has exactly one parent, from the repeat onwards the walk goes round a cycle of parent pointers; after n steps it is on that cycle.</p>
<p><b>The printed cycle is negative.</b> Let the cycle of parent pointers be v₁ → v₂ → … → vₖ → v₁. A pointer u → v is set together with <code>dist[v] = dist[u] + c</code>; while it stays, <code>dist[v]</code> does not change and <code>dist[u]</code> can only drop, so <code>dist[v] ≥ dist[u] + c</code>. Look at the moment just before the last of the k pointers was set, say the one into v₁ from vₖ. The other k − 1 pointers satisfy that inequality, and the relaxation being made means <code>dist[v₁] &gt; dist[vₖ] + cₖ</code>. Adding the k inequalities, every distance appears once on each side and cancels, leaving 0 &gt; c₁ + … + cₖ: the cycle is negative.</p>`,
  complexity: `<p><b>Time.</b> Reading the input is O(m). At most n rounds of m edge checks: O(n·m) ≈ 1.25·10⁷. Walking back n steps and collecting at most n nodes is O(n). Total O(n·m).</p>
<p><b>Space.</b> Three <code>int</code> arrays of size m for the edges, plus <code>dist</code> (<code>long</code>) and <code>parent</code> of size n + 1: O(n + m). Floyd–Warshall would need an n × n table of <code>long</code>s, about 50 MB.</p>`,
  wrong: [
    {
      id: "w1", label: "Searching only from node 1", defect: "contract",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt(), m = nextInt();\n        int[] from = new int[m], to = new int[m], length = new int[m];\n        for (int i = 0; i < m; i++) { from[i] = nextInt(); to[i] = nextInt(); length[i] = nextInt(); }\n        long inf = Long.MAX_VALUE / 4;\n        long[] dist = new long[n + 1];\n        Arrays.fill(dist, inf);\n        dist[1] = 0;                                    // shortest routes from node 1, as usual\n        int[] parent = new int[n + 1];\n        int last = -1;\n        for (int round = 1; round <= n; round++) {\n            last = -1;\n            for (int i = 0; i < m; i++)\n                if (dist[from[i]] < inf && dist[from[i]] + length[i] < dist[to[i]]) {\n                    dist[to[i]] = dist[from[i]] + length[i];\n                    parent[to[i]] = from[i];\n                    last = to[i];\n                }\n            if (last == -1) break;\n        }\n        if (last == -1) { System.out.println(\"NO\"); return; }\n        int x = last;\n        for (int i = 0; i < n; i++) x = parent[x];\n        List<Integer> cycle = new ArrayList<>();\n        cycle.add(x);\n        for (int v = parent[x]; v != x; v = parent[v]) cycle.add(v);\n        cycle.add(x);\n        Collections.reverse(cycle);\n        StringBuilder sb = new StringBuilder(\"YES\\n\");\n        for (int i = 0; i < cycle.size(); i++) sb.append(cycle.get(i)).append(i + 1 < cycle.size() ? ' ' : '\\n');\n        System.out.print(sb);\n    }\n}\n",
      why: `<p>The usual shortest-path setup, infinity everywhere and 0 at node 1, only explores what node 1 can reach. In the test, the negative cycle 3 ⇄ 4 has no edge coming in from nodes 1 and 2, so those nodes stay at infinity, are never relaxed, and the program prints NO. The statement asks about the whole graph: start every node at 0.</p>`,
      testIndex: 6
    },
    {
      id: "w2", label: "Printing the parent chain without reversing it", defect: "io",
      find: "        Collections.reverse(cycle);          // parent points backwards along an edge\n",
      replace: "",
      why: `<p><code>parent[v] = u</code> records the edge u → v, so following parent walks the cycle against the edges. For 1 → 2 → 3 → 1 the chain gives 1 3 2 1, and the checker finds no edge 1 → 3. The nodes are right, but the order is the reverse of the edges' order; reverse the list before printing.</p>`,
      testIndex: 1
    },
    {
      id: "w3", label: "Running Bellman–Ford from every node", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt(), m = nextInt();\n        int[] from = new int[m], to = new int[m], length = new int[m];\n        for (int i = 0; i < m; i++) { from[i] = nextInt(); to[i] = nextInt(); length[i] = nextInt(); }\n        long inf = Long.MAX_VALUE / 4;\n        for (int s = 1; s <= n; s++) {                 // every node as the start, one after another\n            long[] dist = new long[n + 1];\n            Arrays.fill(dist, inf);\n            dist[s] = 0;\n            int[] parent = new int[n + 1];\n            int last = -1;\n            for (int round = 1; round <= n; round++) {\n                last = -1;\n                for (int i = 0; i < m; i++)\n                    if (dist[from[i]] < inf && dist[from[i]] + length[i] < dist[to[i]]) {\n                        dist[to[i]] = dist[from[i]] + length[i];\n                        parent[to[i]] = from[i];\n                        last = to[i];\n                    }\n                if (last == -1) break;\n            }\n            if (last == -1) continue;\n            int x = last;\n            for (int i = 0; i < n; i++) x = parent[x];\n            List<Integer> cycle = new ArrayList<>();\n            cycle.add(x);\n            for (int v = parent[x]; v != x; v = parent[v]) cycle.add(v);\n            cycle.add(x);\n            Collections.reverse(cycle);\n            StringBuilder sb = new StringBuilder(\"YES\\n\");\n            for (int i = 0; i < cycle.size(); i++) sb.append(cycle.get(i)).append(i + 1 < cycle.size() ? ' ' : '\\n');\n            System.out.print(sb);\n            return;\n        }\n        System.out.println(\"NO\");\n    }\n}\n",
      why: `<p>A natural fix for the previous bug: if one start misses cycles, try every start. It is correct, but each run can take up to n rounds of m edge checks, so the whole search is O(n²·m), about 3·10¹⁰ on the largest graph without a cycle. One run with every distance starting at 0 does the work of all n runs at once.</p>`,
      testIndex: 13
    },
    {
      id: "w4", label: "Collecting the cycle from the node changed last", defect: "edge-case",
      find: "        for (int i = 0; i < n; i++) x = parent[x];   // n steps back along parent: now x lies on the cycle\n",
      replace: "",
      why: `<p>The node improved last in round n is often not on the cycle itself: in the test, the cycle 2 → 3 → 4 → 2 keeps lowering node 5 through the edge 4 → 5, and that edge is the last one checked in every round. Starting at 5, the parent chain goes 4, 3, 2, 4, 3, 2, … and never returns to 5, so the collecting loop never ends and the run is stopped at the time limit. The n steps back are what put x on the cycle.</p>`,
      testIndex: 10
    }
  ],
  variations: [
    `<p><b>High Score (CSES 1673):</b> the longest route from 1 to n, unbounded if a positive cycle lies on some route between them. Negate the lengths, run Bellman–Ford from node 1, and answer −1 only if a node that still improves in round n can also reach n.</p>`,
    `<p><b>Cheapest Flights Within K Stops (LeetCode 787):</b> Bellman–Ford stopped after k + 1 rounds, copying the distance array at the start of each round so that one round adds at most one flight.</p>`,
    `<p><b>Floyd–Warshall for small graphs:</b> after the triple loop, <code>d[v][v] &lt; 0</code> means v lies on a negative cycle. O(n³) suits n up to about 400, as in Find the City With the Smallest Number of Neighbors at a Threshold Distance (LeetCode 1334).</p>`,
    `<p><b>Shortest Routes I (CSES 1671):</b> with only positive lengths, no cycle can be negative, and Dijkstra replaces Bellman–Ford at O(m log m).</p>`
  ],
  explain: `<p>"Lengths can be negative, so Dijkstra is out and I use Bellman–Ford, which is n times m, about twelve million checks here. The cycle can be anywhere, not just reachable from node one, so I start every node at distance zero; that's like an extra start node with a zero edge to everyone. I relax all edges for up to n rounds and record, for every improvement, the parent and the node improved last. If a round changes nothing, there's no negative cycle and I print NO. If round n still changes something, there must be a negative cycle, because without one every shortest walk has at most n minus one edges. The node changed last might only hang off the cycle, so I first follow parent n times, which must land me on the cycle, then collect parents until I'm back, and reverse the list because parent points against the edges. Distances go far below the int range, so they're long. I'd test a self-loop, a zero-length cycle, a cycle that node one can't reach, and a node that hangs off the cycle."</p>`,
  followups: [
    { q: "Why does starting every distance at 0 find cycles anywhere?", a: "It is Bellman–Ford from an imaginary extra node with a 0-length edge to every node. Everything is reachable from that node, so every negative cycle is too, and one run of n rounds detects it. The extra node only changes the initial distances, so there is nothing to build." },
    { q: "Why walk n steps back before collecting the cycle?", a: "The node changed last may only hang off the cycle: its parent chain leads into the cycle but never returns to it, so collecting from it would never stop. After n steps a walk in an n-node graph has repeated a node, and because each node has one parent, it is then going round the cycle." }
  ],
  insight: {
    trigger: "Negative edge lengths and the question whether costs can fall without limit: a negative cycle anywhere, arbitrage, an unbounded score.",
    technique: "Bellman–Ford with every distance starting at 0; a change in round n means a negative cycle; walk parent n steps back, collect until the walk returns, reverse, print.",
    invariant: "After round k, dist[v] is at most the length of every walk with at most k edges into v; without a negative cycle nothing changes after round n − 1.",
    trap: "Searching only from node 1, printing the parent chain against the edges, collecting from a node that hangs off the cycle, and int distances."
  },
  related: ["CSES1671", "P0743", "P1334", "P2290"]
};
