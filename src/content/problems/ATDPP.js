export default {
  id: "ATDPP",
  source: "AtCoder DP Contest P",
  site: "atcoder",
  letter: "P",
  title: "Independent Set",
  url: "https://atcoder.jp/contests/dp/tasks/dp_p",
  difficulty: "Medium",
  tier: 3,
  minutes: 30,
  patterns: ["dp-tree"],
  module: "m23",

  contract: `<p><b>Input:</b> the first line holds N, the number of vertices, numbered 1 to N; each of the next N − 1 lines holds two vertices x and y joined by an edge, and the edges form a tree. <b>Task:</b> colour every vertex white or black so that no edge joins two black vertices. <b>Output:</b> the number of such colourings, modulo 10⁹ + 7, on one line. The program is a <code>public class Main</code> that reads standard input and writes standard output, as on the AtCoder judge.</p>`,
  clarify: [
    { q: "Is \"x y\" an edge from a parent to a child?", a: "No. Edges are undirected and listed in any order, either way round. The tree has no root until you choose one, so store every edge in both directions." },
    { q: "Does the all-white colouring count?", a: "Yes. Black vertices are optional; the only rule is that no edge has two black ends. With N = 1 both colourings are valid, so the answer is 2." },
    { q: "Why the modulus, and where can overflow hide?", a: "A path of N vertices already has about 1.6ᴺ colourings, far beyond a long. Reduce after every multiplication: a product of two values below 10⁹ + 7 is below 1.1·10¹⁸, inside a long (up to 9.2·10¹⁸), but not inside an int." },
    { q: "How deep can the tree be?", a: "As deep as 10⁵, for a path that starts at the root. A recursive DFS then needs 10⁵ nested calls; in a measurement with JDK 21, the default 1 MB thread stack overflowed after about 6 000 calls of a simple recursive version. An explicit stack avoids the problem on any judge." }
  ],
  constraints: `<p>1 ≤ N ≤ 10⁵ · 1 ≤ x, y ≤ N · the graph is a tree · time limit 2 s · memory 1024 MiB</p>`,
  target: `<p>2ᴺ colourings rule out trying them. The colour of a vertex constrains only its neighbours, so a pass that visits each vertex once and keeps two numbers per vertex is enough: O(N), about 10⁵ steps. The real costs are reading 2·10⁵ numbers (use a <code>BufferedReader</code> with a <code>StringTokenizer</code>, not <code>Scanner</code>) and a traversal that survives a depth of 10⁵.</p>`,
  handExample: {
    input: "5\n1 2\n1 3\n3 4\n3 5",
    answer: "14",
    accept: ["14", "fourteen"],
    explain: `<p>Root the tree at 1. The leaves 2, 4 and 5 can each be white or black on their own. Vertex 3 white lets 4 and 5 choose freely: 2 · 2 = 4 ways; vertex 3 black forces both white: 1 way. Vertex 1 white lets 2 choose (2 ways) and the subtree of 3 choose (4 + 1 = 5 ways): 10. Vertex 1 black forces 2 and 3 white: 1 · 4 = 4. In total 10 + 4 = 14.</p>`
  },
  six: {
    contract: "Count the colourings of a tree with no two black neighbours, modulo 10⁹ + 7; the edges are undirected.",
    constraints: "N ≤ 10⁵ and depth up to 10⁵: O(N) with an explicit stack, long arithmetic reduced after every product, fast input.",
    example: "The path 1–2–3 → 5: all white, one black vertex (three ways), or both ends black.",
    brute: "Try all 2ᴺ colourings and check every edge: O(2ᴺ · N).",
    bottleneck: "A subtree's colourings depend on the rest of the tree only through the colour of its root, so two counts per subtree replace the enumeration.",
    invariant: "white[v] = ∏ (white[c] + black[c]) and black[v] = ∏ white[c] over the children c; children are processed before parents, so each pair is final when it is read. It breaks if the edges are read as directed or a product overflows."
  },
  hints: {
    h1: `<p>Choose a root. What does the subtree below a vertex need to know about the rest of the tree, to count its own colourings? Very little: only one fact about the vertex above it.</p>`,
    h2: `<p>Keep two counts for every vertex v: the valid colourings of v's subtree with v white, and with v black. A white v puts no limit on its children; a black v forces every child to be white. The children's subtrees share no edge, so how do their counts combine?</p>`,
    idea: `<p><code>white[v] = ∏ (white[c] + black[c])</code> and <code>black[v] = ∏ white[c]</code> over the children c, so a leaf has (1, 1). The answer is <code>(white[1] + black[1]) mod 10⁹ + 7</code>. Get an order with every vertex after its parent from a DFS with an explicit stack, then combine the vertices in reverse order.</p>`
  },
  steps: [
    { label: "Root the tree and store it", html: `<p>Read the edges and store each one in both directions, in one <code>int[] adj</code> with offsets <code>start[v]</code> (count the degrees, then take prefix sums), so no boxed <code>Integer</code> lists are needed. Choose vertex 1 as the root.</p>` },
    { label: "The state, in words", html: `<p>For every vertex v: <code>white[v]</code> is the number of valid colourings of v's subtree in which v is white, and <code>black[v]</code> the number in which v is black. Two numbers are enough because the parent of v only cares about v's colour.</p>` },
    { label: "The transition", html: `<p>The children's subtrees are joined only through v, so their choices are independent and their counts multiply. If v is white, each child c may be either colour: <code>white[v] = ∏ (white[c] + black[c])</code>. If v is black, each child must be white: <code>black[v] = ∏ white[c]</code>.</p>` },
    { label: "The base cases", html: `<p>An empty product is 1, so a leaf has <code>white = black = 1</code>: it can be either colour. Filling both arrays with 1 at the start covers every leaf, and every inner vertex then multiplies its children in.</p>` },
    { label: "The evaluation order and the answer", html: `<p>A vertex can be combined only after all its children. An explicit stack gives the order: pop v, append it to <code>order</code>, push every neighbour except its parent. Each vertex lands in <code>order</code> after its parent, so walking <code>order</code> backwards meets every child before its parent; there, each vertex multiplies its pair into its parent's. The answer is <code>(white[1] + black[1]) % MOD</code>. A recursive DFS would need 10⁵ nested calls on a path.</p>` },
    { label: "Keep every number below the modulus", html: `<p>Use <code>long</code> and reduce after every product: <code>white[p] * ((white[v] + black[v]) % MOD) % MOD</code>. Both factors are below 10⁹ + 7, so the product stays below about 1.1·10¹⁸. The final sum <code>white[1] + black[1]</code> can reach 2·10⁹, so it needs one more <code>% MOD</code>.</p>` }
  ],
  correctness: `<p><b>Independence.</b> Removing v from its subtree leaves the children's subtrees, and the only edges between them pass through v. So a colouring of v's subtree is valid exactly when the colouring of each child's subtree is valid and, if v is black, every child is white. Choices in different child subtrees never interact, so the number of colourings is a product over the children: of (white[c] + black[c]) when v is white, and of white[c] when v is black.</p>
<p><b>Order.</b> The stack loop appends a vertex only after popping it, and pushes its children then, so every child appears in <code>order</code> after its parent. Walking backwards, when vertex v is reached every descendant of v has already been processed, so each child of v has already multiplied its final pair into v's pair: white[v] and black[v] are final before v passes them to its parent.</p>
<p><b>Induction.</b> By induction on the order of processing, every pair is right: a leaf has (1, 1), and an inner vertex's pair is the product of its children's correct pairs. Every colouring of the whole tree has vertex 1 either white or black, so the total is white[1] + black[1].</p>
<p><b>Modular arithmetic.</b> (a · b) mod p = ((a mod p) · (b mod p)) mod p and (a + b) mod p = ((a mod p) + (b mod p)) mod p, so reducing after every step gives exactly the true count modulo p.</p>`,
  complexity: `<p><b>Time.</b> Reading 2(N − 1) numbers with a <code>StringTokenizer</code>, O(N). Building the adjacency array: two passes over the edges, O(N). The stack loop pushes and pops each vertex once and looks at each edge from both ends, O(N). The combining loop does two multiplications and two <code>%</code> per vertex, O(N). In total O(N), about a million simple operations for N = 10⁵.</p>
<p><b>Space.</b> A handful of <code>int</code> arrays of size N or 2N and two <code>long</code> arrays: a few megabytes. The explicit stack holds at most N entries, on the heap instead of the thread stack, so a path of 10⁵ vertices is no problem.</p>
<p><b>Why not recursion.</b> A recursive DFS needs one stack frame per level. In a measurement with JDK 21, the default 1 MB thread stack overflowed after about 6 000 nested calls of a simple recursive version on a path. The course's judge package runs <code>Main</code> with <code>-Xss64m</code>, which held the whole path, but judges choose their own settings, and the iterative order costs only a few lines.</p>`,
  wrong: [
    {
      id: "w1", label: "Reading each edge as parent → child", defect: "contract",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    static final long MOD = 1_000_000_007L;\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt();\n        int[] ex = new int[n - 1], ey = new int[n - 1], children = new int[n + 2];\n        for (int e = 0; e < n - 1; e++) {\n            ex[e] = nextInt();\n            ey[e] = nextInt();\n            children[ex[e]]++;                                  // assumes x is always the parent of y\n        }\n        int[] start = new int[n + 2];\n        for (int v = 1; v <= n; v++) start[v + 1] = start[v] + children[v];\n        int[] adj = new int[n - 1], fill = start.clone();\n        for (int e = 0; e < n - 1; e++) adj[fill[ex[e]]++] = ey[e];\n        int[] parent = new int[n + 1], order = new int[n], stack = new int[n];\n        int top = 0, size = 0;\n        stack[top++] = 1;\n        while (top > 0) {\n            int v = stack[--top];\n            order[size++] = v;\n            for (int k = start[v]; k < start[v + 1]; k++) {\n                parent[adj[k]] = v;\n                stack[top++] = adj[k];\n            }\n        }\n        long[] white = new long[n + 1], black = new long[n + 1];\n        Arrays.fill(white, 1);\n        Arrays.fill(black, 1);\n        for (int idx = size - 1; idx > 0; idx--) {\n            int v = order[idx], p = parent[v];\n            white[p] = white[p] * ((white[v] + black[v]) % MOD) % MOD;\n            black[p] = black[p] * white[v] % MOD;\n        }\n        System.out.println((white[1] + black[1]) % MOD);\n    }\n}\n",
      why: `<p>The input lists edges in any orientation. Storing only x → y treats "2 1" as an edge from 2 down to 1, so a search that starts at vertex 1 never reaches vertex 2: for the input "2 / 2 1" this version counts the colourings of vertex 1 alone, 2, instead of 3. Inputs that happen to list every edge parent first, as all four visible tests do, still pass, which hides the bug. Store both directions and let the traversal decide who is the parent.</p>`,
      testIndex: 5
    },
    {
      id: "w2", label: "An int modulus and int counts", defect: "overflow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    static final int MOD = 1_000_000_007;\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt();\n        int[] ex = new int[n - 1], ey = new int[n - 1], degree = new int[n + 2];\n        for (int e = 0; e < n - 1; e++) {\n            ex[e] = nextInt();\n            ey[e] = nextInt();\n            degree[ex[e]]++;\n            degree[ey[e]]++;\n        }\n        int[] start = new int[n + 2];\n        for (int v = 1; v <= n; v++) start[v + 1] = start[v] + degree[v];\n        int[] adj = new int[2 * (n - 1)], fill = start.clone();\n        for (int e = 0; e < n - 1; e++) {\n            adj[fill[ex[e]]++] = ey[e];\n            adj[fill[ey[e]]++] = ex[e];\n        }\n        int[] parent = new int[n + 1], order = new int[n], stack = new int[n];\n        int top = 0, size = 0;\n        stack[top++] = 1;\n        while (top > 0) {\n            int v = stack[--top];\n            order[size++] = v;\n            for (int k = start[v]; k < start[v + 1]; k++) {\n                int u = adj[k];\n                if (u != parent[v]) {\n                    parent[u] = v;\n                    stack[top++] = u;\n                }\n            }\n        }\n        int[] white = new int[n + 1], black = new int[n + 1];   // int counts: products overflow\n        Arrays.fill(white, 1);\n        Arrays.fill(black, 1);\n        for (int idx = n - 1; idx > 0; idx--) {\n            int v = order[idx], p = parent[v];\n            white[p] = white[p] * ((white[v] + black[v]) % MOD) % MOD;\n            black[p] = black[p] * white[v] % MOD;\n        }\n        System.out.println((white[1] + black[1]) % MOD);\n    }\n}\n",
      why: `<p>Reducing modulo 10⁹ + 7 keeps every count below about 10⁹, but the product of two such counts needs up to 60 bits, and an <code>int</code> keeps only 32; Java wraps the product around without any error. The bug hides well. It even passes the star of 40 vertices, test 8, because there every factor is 2, and twice a reduced count still fits in an int. On the path of 100 vertices the counts grow like Fibonacci numbers, two large counts meet in one product, and the answer is wrong. Passing tests is not a proof: multiply in <code>long</code> (making the counts, or <code>MOD</code>, a <code>long</code> is enough).</p>`,
      testIndex: 11
    },
    {
      id: "w3", label: "Forgetting the last modulo", defect: "modulo",
      find: "System.out.println((white[1] + black[1]) % MOD);",
      replace: "System.out.println(white[1] + black[1]);",
      why: `<p>Each count is reduced, so each is below 10⁹ + 7, but their sum can be almost twice that, and the answer must be reduced too. Most small tests still pass, which is why this bug survives the samples. On a path of 43 vertices starting at vertex 1, the two reduced counts add up to 1 134 903 170, more than 10⁹ + 7, so the printed number is not the remainder. Reduce after every addition as well as every multiplication.</p>`,
      testIndex: 9
    }
  ],
  variations: [
    `<p><b>House Robber III (LeetCode 337):</b> the same two states on a binary tree, with a maximum instead of a count: robbed[v] = val + Σ skipped[c], skipped[v] = Σ max(robbed[c], skipped[c]).</p>`,
    `<p><b>Binary Tree Cameras (LeetCode 968):</b> three states per node (has a camera, covered without one, not covered yet), combined over the two children; the answer reads the root's states.</p>`,
    `<p><b>Subtree (AtCoder DP Contest V):</b> for every vertex as the root, count the ways to colour a connected set of vertices containing it. That needs rerooting: a second pass from the root down that hands each child the count for "everything outside your subtree", built from prefix and suffix products of the siblings, because a general modulus allows no division.</p>`,
    `<p><b>Sum of Distances in Tree (LeetCode 834):</b> rerooting with subtree sizes: moving the root from v to a child c changes the total by (N − size[c]) − size[c], so one downward pass gives every answer.</p>`
  ],
  explain: `<p>"I root the tree at vertex one. For each vertex I keep two counts: colourings of its subtree with the vertex white, and with it black. A white vertex lets each child be either colour, and a black one forces every child white. The children's subtrees only meet at the vertex, so their counts multiply: white of v is the product of white plus black over the children, and black of v is the product of their white counts. A leaf has one of each. The tree can be a path of a hundred thousand, so instead of recursion I use an explicit stack to get an order with parents before children, and then I walk it backwards, so every child is final before its parent uses it. The answer is white plus black at the root. Everything is mod ten to the nine plus seven, in long, with a reduction after every product and after the final sum. It's O(N) time and memory. I'd test one vertex, a star, edges written child first, and a long path."</p>`,
  followups: [
    { q: "Why not a recursive DFS?", a: "A path of 10⁵ vertices needs 10⁵ nested calls, and a default thread stack of 1 MB holds only a few thousand frames, so it throws StackOverflowError. Either traverse with an explicit stack, as here, or run the recursion on a thread created with a large stack, new Thread(null, task, \"solver\", 1 << 26)." },
    { q: "What if you needed the answer with every vertex as the root, for a variant where the root matters?", a: "Rerooting: one pass up computes each subtree's pair, then a pass down gives each child the pair for the rest of the tree, the part above it, from its parent's pair without that child, using prefix and suffix products of the siblings. Both passes are O(N)." }
  ],
  insight: {
    trigger: "Count or optimise choices on a tree where the choice at a vertex limits its neighbours.",
    technique: "Tree DP with a small tuple per vertex (white, black), combined over the children by products and computed children first with an explicit stack.",
    invariant: "When a vertex is processed, all its children's pairs are final and already multiplied into its own pair.",
    trap: "Reading edges as directed, int products, a missing final modulo, and recursion 10⁵ calls deep."
  },
  related: ["P0337", "P0968", "ATDPV", "P0834", "P0198"]
};
