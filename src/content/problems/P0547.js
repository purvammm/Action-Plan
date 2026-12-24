export default {
  id: "P0547",
  source: "LeetCode 547",
  site: "leetcode",
  num: 547,
  title: "Number of Provinces",
  url: "https://leetcode.com/problems/number-of-provinces/",
  difficulty: "Medium",
  tier: 2,
  minutes: 15,
  patterns: ["union-find", "graph-traversal"],
  module: "m19",
  seenInGuide: true,

  contract: `<p>There are n cities, and <code>isConnected[i][j]</code> is 1 when cities i and j are directly connected and 0 otherwise. Connection carries over: cities joined through other cities belong together. A <b>province</b> is a group of cities joined directly or indirectly, with no connection to any city outside the group. Return the number of provinces.</p>`,
  clarify: [
    { q: "Does a connection through another city count?", a: "Yes. If a is connected to b and b to c, then a, b and c form one province even when a and c are not directly connected." },
    { q: "Is the matrix symmetric, and what is on the diagonal?", a: "isConnected[i][j] equals isConnected[j][i], and isConnected[i][i] is 1. So reading the pairs with i < j is enough." },
    { q: "Can a city be on its own?", a: "Yes. A city whose only 1 is on the diagonal is a province by itself." },
    { q: "How large is n?", a: "At most 200 on LeetCode, so the matrix has 4·10⁴ entries. The course adds one performance test with n = 2000 to show what union by size and path compression are for." }
  ],
  constraints: `<p>1 ≤ n ≤ 200 · <code>isConnected[i][j]</code> is 0 or 1 · <code>isConnected[i][i] == 1</code> · <code>isConnected[i][j] == isConnected[j][i]</code> · the course's third performance test uses n = 2000</p>`,
  target: `<p>The input itself has n² entries, so O(n²) is both the floor and the target: 4·10⁴ at n = 200. Union-find reads n(n − 1)/2 pairs and does almost constant work per union. Without union by size and path compression, a find can walk a chain of n cities: on an all-ones matrix that is about n³/3 steps, under 3·10⁶ at n = 200 but about 2.7·10⁹ at n = 2000.</p>`,
  handExample: {
    input: "isConnected = [[1, 0, 1, 0], [0, 1, 0, 0], [1, 0, 1, 1], [0, 0, 1, 1]]",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>City 0 is connected to city 2, and city 2 to city 3, so 0, 2 and 3 form one province, although 0 and 3 are not directly connected. City 1 has no connection, so it is a second province.</p>`
  },
  six: {
    contract: "Count the groups of cities joined directly or through other cities: the connected components of the matrix's graph.",
    constraints: "n ≤ 200, so 4·10⁴ matrix entries: O(n²) is the target; union-find with both optimisations stays close to that for much larger n.",
    example: "4 cities with 0–3, 1–2 and 2–3 connected → 1 province.",
    brute: "A DFS or BFS from every unvisited city, reading its whole matrix row: O(n²), which is already fine at n = 200.",
    bottleneck: "At this size nothing has to be removed; union-find earns its place when connections arrive one at a time or n is large. A naive union-find, though, can grow chains n cities long.",
    invariant: "The parent links form one tree per province found so far, and provinces equals the number of roots; union by size keeps the trees shallow and path compression flattens them. It breaks if the count drops for a pair already in one province, or if parent[i] is taken to be the root."
  },
  hints: {
    h1: `<p>Start with every city as its own province. Each 1 in the matrix might merge two provinces into one. How can you tell quickly whether two cities are already in the same province?</p>`,
    h2: `<p>Give every province a representative: each city points to a parent, and following parents ends at the root, the representative. Two cities are in one province exactly when they have the same root. What should happen to the count when a 1 joins two different roots, and when both cities already share a root?</p>`,
    idea: `<p>Union-find: <code>parent[i] = i</code>, <code>size[i] = 1</code>, <code>provinces = n</code>. For each i &lt; j with a 1, find both roots; if they differ, hang the smaller tree under the larger, add its size and decrease <code>provinces</code>. Let <code>find</code> compress the path as it returns: <code>parent[x] = find(parent[x])</code>.</p>`
  },
  steps: [
    { label: "Every city its own province", html: `<p><code>parent[i] = i</code> marks city i as a root, <code>size[i] = 1</code> counts its tree, and <code>provinces = n</code> counts the roots.</p>` },
    { label: "Read the upper half of the matrix", html: `<p>The matrix is symmetric and its diagonal is all ones, so the pairs with i &lt; j hold every connection exactly once.</p>` },
    { label: "Find the roots, compressing the path", html: `<p><code>find(x)</code> follows parents to the root and, on the way back, points every city it passed straight at the root. Later finds from those cities take one step.</p>` },
    { label: "Union by size, and count real merges", html: `<p>If the two roots differ, put the root of the smaller tree under the root of the larger, add the sizes and decrease <code>provinces</code>. If they are equal, the pair connects cities already in one province, and nothing changes.</p>` },
    { label: "Return the count", html: `<p>After every pair, <code>provinces</code> is the number of roots, which is the number of provinces.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After any set of pairs has been processed: (1) the parent links form a forest, and two cities have the same root exactly when the processed pairs connect them, directly or through other cities; (2) <code>provinces</code> equals the number of roots.</p>
<p><b>Initialisation.</b> No pairs processed: every city is its own root, and <code>provinces = n</code>.</p>
<p><b>Maintenance.</b> Take a pair (i, j) with a 1. If <code>find(i) == find(j)</code>, the cities are already connected, nothing changes, and both parts still hold. Otherwise the pair joins two groups that were not connected before. Hanging root rb under root ra gives every city in rb's tree the root ra, so exactly the cities of the two groups now share a root, which keeps (1); one root disappears and <code>provinces</code> drops by one, which keeps (2). Path compression only changes which ancestor a city points to, never its root, so it does not disturb (1).</p>
<p><b>Termination.</b> Every 1 in the matrix is a pair with i &lt; j or its mirror image, so after the loop the processed pairs are all the connections. By (1) the trees are exactly the provinces, and by (2) <code>provinces</code> counts them.</p>`,
  complexity: `<p><b>Time:</b> the loops read n(n − 1)/2 entries, and each 1 costs two finds. With union by size, a tree of height h holds at least 2ʰ cities, so no find walks more than log₂ n ≈ 8 steps at n = 200, even before compression. With path compression as well, any sequence of operations costs O(α(n)) amortised per operation, where α, the inverse Ackermann function, is at most 4 for any n that fits in memory. So the total is O(n²·α(n)), which is O(n²) in practice.</p>
<p><b>Without the optimisations:</b> linking whichever root comes first under the other, in scan order on an all-ones matrix, builds the chain 0 → 1 → … → n − 1, and every later find walks it: about n³/3 steps, 2.7·10⁹ for the course's test with n = 2000.</p>
<p><b>Space:</b> two <code>int</code> arrays of length n. The recursion in <code>find</code> is as deep as a tree is high, at most log₂ n with union by size.</p>`,
  traceNote: `<p>One row per 1 above the diagonal. After the third pair, city 0 hangs under city 1, but <code>parent[3]</code> still says 0: only the root, city 1, stands for the province, and city 3 reaches it through city 0. The next <code>find(3)</code> would compress that path. This is why counting the distinct values in <code>parent</code> (wrong version w1) gives 2 here instead of 1.</p>`,
  wrong: [
    {
      id: "w1", label: "Counting distinct parents instead of roots", defect: "invariant",
      code: "import java.util.*;\n\nclass Solution {\n    public int findCircleNum(int[][] isConnected) {\n        int n = isConnected.length;\n        int[] parent = new int[n], size = new int[n];\n        for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }\n        for (int i = 0; i < n; i++)\n            for (int j = i + 1; j < n; j++)\n                if (isConnected[i][j] == 1) union(parent, size, i, j);\n        Set<Integer> representatives = new HashSet<>();\n        for (int i = 0; i < n; i++) representatives.add(parent[i]);   // a parent, not necessarily the root\n        return representatives.size();\n    }\n\n    private int find(int[] parent, int x) {\n        if (parent[x] != x) parent[x] = find(parent, parent[x]);\n        return parent[x];\n    }\n\n    private void union(int[] parent, int[] size, int a, int b) {\n        int ra = find(parent, a), rb = find(parent, b);\n        if (ra == rb) return;\n        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }\n        parent[rb] = ra;\n        size[ra] += size[rb];\n    }\n}\n",
      why: `<p>The unions are right, but <code>parent[i]</code> is only the next city up, not necessarily the root: path compression happens during finds, and a city that no find has passed since its root was linked under another root still points at the old root. With 0–3, 1–2 and 2–3 connected, the last union hangs root 0 under root 1, while city 3 still points at 0, so the distinct parents are {0, 1}: 2 provinces instead of 1. Count the cities with <code>find(i) == i</code>, or count the merges as they happen.</p>`,
      test: { a: [[[1, 0, 0, 1], [0, 1, 1, 0], [0, 1, 1, 1], [1, 0, 1, 1]]], e: 1 }
    },
    {
      id: "w2", label: "Union-find without union by size or path compression", defect: "too-slow",
      code: "class Solution {\n    public int findCircleNum(int[][] isConnected) {\n        int n = isConnected.length;\n        int[] parent = new int[n];\n        for (int i = 0; i < n; i++) parent[i] = i;\n        int provinces = n;\n        for (int i = 0; i < n; i++)\n            for (int j = i + 1; j < n; j++)\n                if (isConnected[i][j] == 1) {\n                    int ra = find(parent, i), rb = find(parent, j);\n                    if (ra != rb) { parent[ra] = rb; provinces--; }   // no sizes: the first root goes under\n                }\n        return provinces;\n    }\n\n    private int find(int[] parent, int x) {\n        while (parent[x] != x) x = parent[x];                          // no compression: the whole chain, every time\n        return x;\n    }\n}\n",
      why: `<p>The answers are right, and at LeetCode's n ≤ 200 this version is fast enough, which is why it is so common. But it lets the trees grow into chains: in scan order on an all-ones matrix, city 0 goes under 1, then 1 under 2, and so on, until 0 → 1 → … → n − 1 is one chain, and every later find walks it. That is about n³/3 steps, 2.7·10⁹ at n = 2000. Either optimisation alone already caps a find at O(log n) steps; together they make it nearly O(1).</p>`,
      perf: 3
    },
    {
      id: "w3", label: "Decreasing the count for every connected pair", defect: "invariant",
      find: "if (merged) provinces--;                     // only a join of two roots is a merge",
      replace: "provinces--;                                 // every connected pair counted as a merge",
      why: `<p>A 1 between two cities that are already in one province merges nothing. In a triangle of three cities the third connection joins two cities that the first two connections already put together, so subtracting 1 for every pair gives 3 − 3 = 0 provinces instead of 1. Only a union of two different roots lowers the count.</p>`,
      test: { a: [[[1, 1, 1], [1, 1, 1], [1, 1, 1]]], e: 1 }, stress: true
    }
  ],
  variations: [
    `<p><b>Number of Islands (LeetCode 200) and Counting Rooms (CSES 1192):</b> the same count on a grid; a search per unvisited cell is the usual answer, and union-find over the cells works too.</p>`,
    `<p><b>Number of Operations to Make Network Connected (LeetCode 1319):</b> count the components with union-find; if there are at least n − 1 cables, the answer is the number of components minus one.</p>`,
    `<p><b>Satisfiability of Equality Equations (LeetCode 990):</b> union the letters joined by "==", then check that no "!=" joins two letters with the same root.</p>`,
    `<p><b>Connections arriving one at a time:</b> keep the count up to date with each union, as the reference does, and report it after every connection. A search would have to start again each time; union-find does not.</p>`
  ],
  explain: `<p>"Each city starts as its own province, and every 1 in the matrix may merge two provinces. I use union-find: an int array of parents, where following parents leads to a root that represents the province, plus a size array. I read only the upper half of the matrix because it's symmetric. For a 1 at i, j, I find both roots; if they're different, I hang the smaller tree under the larger and decrease the count; if they're the same, the cities were already together and nothing changes. find uses path compression: on the way back it points every city straight at the root. Union by size keeps every tree at most log n high, and with compression the cost per operation is nearly constant, the inverse Ackermann function. The invariant is that two cities share a root exactly when the pairs so far connect them, and the count equals the number of roots. That's O(n squared) for reading the matrix, and O(n) extra space. I'd test a single city, no connections, a triangle, and cities joined only through a third city."</p>`,
  followups: [
    { q: "Would a DFS be simpler here?", a: "Yes: start a search from every unvisited city, reading its matrix row, and count the searches; it is O(n²) as well. Union-find pays off when connections arrive one at a time, when you must answer 'are a and b connected?' many times in between, or when edges are processed in sorted order, as in Kruskal's algorithm (M20)." },
    { q: "What is the difference between union by size and union by rank?", a: "Size counts the cities in a tree; rank is an upper bound on its height. Both hang the 'smaller' tree under the larger and both keep the height at O(log n). Size is often handier, because it also tells you how big each province is." }
  ],
  insight: {
    trigger: "Count or test connectivity of groups when links can be processed one by one: provinces, networks, equal-to relations.",
    technique: "Union-find with a parent array, union by size and path compression; count a merge only when two different roots join.",
    invariant: "Two elements share a root exactly when the links so far connect them; the count equals the number of roots.",
    trap: "Counting distinct parent values instead of roots, counting every link as a merge, and linking without size or compression, which builds chains."
  },
  related: ["P1319", "P0990", "P0200", "P0684"]
};
