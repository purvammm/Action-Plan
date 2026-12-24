export default {
  id: "CSES1666",
  source: "CSES 1666",
  site: "cses",
  num: 1666,
  title: "Building Roads",
  url: "https://cses.fi/problemset/task/1666",
  difficulty: "Easy",
  tier: 2,
  minutes: 20,
  patterns: ["union-find", "graph-traversal"],
  module: "m28",

  contract: `<p><b>Input:</b> the first line holds n and m, the numbers of cities and roads; each of the next m lines holds two cities a and b joined by a two-way road. <b>Task:</b> add as few new roads as possible so that every city can be reached from every other. <b>Output:</b> first the number k of new roads, then k lines, each naming the two cities of one new road. Any valid set of k roads is accepted. The program is a <code>public class Main</code> that reads standard input and writes standard output.</p>`,
  clarify: [
    { q: "Are the roads two-way?", a: "Yes. A road between a and b can be used in both directions." },
    { q: "May I print any set of new roads?", a: "Any set is accepted as long as it has the smallest possible size and, together with the old roads, connects every city. The course checker verifies exactly that." },
    { q: "Can a road appear twice, or join a city to itself?", a: "No: every road joins two different cities and no pair is listed twice. The method would not mind either case anyway." },
    { q: "What if everything is already connected?", a: "Print 0 and nothing else." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · 1 ≤ m ≤ 2·10⁵ · 1 ≤ a, b ≤ n · time limit 1 s on CSES</p>`,
  target: `<p>Testing every pair of cities for a connection would be n² = 10¹⁰ pairs, each needing a search. Only the groups of connected cities matter, and they can be found once in near-linear time: a graph search is O(n + m), and union-find with union by size and path halving costs effectively O(1) per operation, about 6·10⁵ cheap steps. The answer can have n − 1 lines, so it must be built in one <code>StringBuilder</code>.</p>`,
  handExample: {
    input: "6 3\n1 2\n2 3\n5 6",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>The cities form three groups: {1, 2, 3}, {4} and {5, 6}. Two new roads are enough and necessary, for example 1–4 and 1–5. One road could join only two of the three groups.</p>`
  },
  six: {
    contract: "An undirected network of n cities and m roads; print the fewest new roads that connect every city, and one valid list of them.",
    constraints: "n ≤ 10⁵, m ≤ 2·10⁵: near-linear time, and up to n − 1 output lines built in one StringBuilder.",
    example: "Roads 1–2, 2–3, 5–6 among 6 cities → groups {1, 2, 3}, {4}, {5, 6} → 2 roads, for example 1 4 and 1 5.",
    brute: "For every pair of cities, search whether they are connected and add a road if not: about n² searches.",
    bottleneck: "Only groups matter, not pairs. Find the groups once, then join one city of each group to city 1.",
    invariant: "After city v is handled, cities 1..v are all connected to city 1, with one new road per group reached so far. It breaks if union links the cities instead of their roots, or if city 1's root is read once before the unions change it."
  },
  hints: {
    h1: `<p>Suppose the cities fall into g separate groups. How many new roads are needed at the very least, and why can one road never do more than a little?</p>`,
    h2: `<p>A new road touches at most two groups, so g groups need at least g − 1 roads, and g − 1 are enough: join one city of every other group to one city of the first group. You need a structure that says quickly whether two cities are already in the same group.</p>`,
    idea: `<p>Union-find over the cities. Union the two ends of every existing road. Then, for v from 2 to n, call <code>union(1, v)</code>: whenever it reports that the two were in different groups, print the road <code>1 v</code>. Count those roads and print the count first.</p>`
  },
  steps: [
    { label: "Put the existing roads into a union-find", html: `<p>Arrays <code>parent</code> and <code>size</code> of length n + 1, with every city its own group of size 1. For each road, <code>union(a, b)</code>.</p>` },
    { label: "Write find and union with care", html: `<p><code>find</code> follows parent links to the root, halving the path as it goes (<code>parent[v] = parent[parent[v]]</code>). <code>union</code> finds both roots, returns false if they are equal, and otherwise hangs the smaller tree under the larger root and adds the sizes. Always link <i>roots</i>, never the cities themselves.</p>` },
    { label: "Join every group to city 1", html: `<p>For v from 2 to n, call <code>union(1, v)</code>. It returns true exactly when v's group had not yet been joined to city 1's; that is one new road, <code>1 v</code>. Do not keep city 1's root in a variable: unions change it.</p>` },
    { label: "Print the count, then the roads", html: `<p>Append each new road to a <code>StringBuilder</code> while counting, then print <code>k</code> followed by the built text in one write.</p>` }
  ],
  correctness: `<p><b>Lower bound.</b> If the old roads leave g groups, any new road has two ends and so lowers the number of groups by at most one. Reaching a single group therefore needs at least g − 1 new roads.</p>
<p><b>The union-find.</b> After the m unions, two cities have the same root exactly when the old roads connect them, because each union merges exactly the groups of a road's two ends.</p>
<p><b>Loop invariant.</b> After city v is handled, every city from 1 to v is connected to city 1 by the old roads plus the printed roads, the union-find groups are exactly the groups of that enlarged network, and k equals the number of old groups that contain at least one of the cities 1..v, minus one. For v = 1 this holds with k = 0. At city v, if <code>union(1, v)</code> returns false, v is already connected to city 1 and nothing changes. If it returns true, v's old group contains none of the cities 1..v − 1, since by the invariant each of those is already in city 1's group; so a new group is reached, and the printed road 1 v joins it, adding exactly one to k.</p>
<p><b>Conclusion.</b> After v = n, every city is connected to city 1 and k = g − 1, which matches the lower bound, so the answer is valid and as small as possible.</p>`,
  complexity: `<p><b>Time.</b> Reading is O(n + m). There are m + n − 1 unions, each with two finds. With union by size every tree has height at most log₂ n ≈ 17, and path halving flattens the paths further, so each operation is effectively constant: total O((n + m) α(n)), where α is the inverse Ackermann function, below 5 for any real input.</p>
<p><b>Space.</b> Two <code>int</code> arrays of n + 1 entries (0.8 MB) and the output text, at most n − 1 short lines. The existing roads are not stored at all.</p>`,
  wrong: [
    {
      id: "w1", label: "Linking the cities instead of their roots", defect: "invariant",
      find: "        int ra = find(a), rb = find(b);\n        if (ra == rb) return false;\n        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }\n        parent[rb] = ra;                          // hang the smaller tree under the larger root\n        size[ra] += size[rb];\n        return true;",
      replace: "        if (find(a) == find(b)) return false;\n        parent[a] = b;                            // links the cities, not their roots\n        return true;",
      why: `<p>Overwriting <code>parent[a]</code> cuts city a out of its old tree, and everything that hung below a goes with it, away from the rest of its group. With roads 1–2 and 1–3, the second union re-points city 1 from 2 to 3, so city 2 becomes a group of its own although all three cities are connected. This version then prints two new roads instead of 0. Union-find is only correct when it links one root under another.</p>`,
      testIndex: 5
    },
    {
      id: "w2", label: "Reading city 1's root only once", defect: "state-leak",
      find: "        for (int v = 2; v <= n; v++) {\n            if (union(1, v)) {                    // v's group was cut off: one new road joins it\n                roads.append(1).append(' ').append(v).append('\\n');\n                k++;\n            }\n        }",
      replace: "        int root1 = find(1);                      // read once, before the unions below\n        for (int v = 2; v <= n; v++) {\n            if (find(v) != root1) {\n                union(1, v);\n                roads.append(1).append(' ').append(v).append('\\n');\n                k++;\n            }\n        }",
      why: `<p>Union by size can hang city 1's tree under the other root, so the root of city 1's group changes after the first new road. With n = 3 and the single road 2–3, joining city 2's group of size 2 makes its root the root of everything, and city 3 then compares unequal to the stale <code>root1</code>: a second, useless road 1 3 is printed. Ask the union-find each time instead of caching an answer it may change.</p>`,
      testIndex: 4
    },
    {
      id: "w3", label: "Union-find without path compression or union by size", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static int[] parent;\n\n    private static int find(int v) {\n        while (parent[v] != v) v = parent[v];                  // walks the whole path every time\n        return v;\n    }\n\n    private static boolean union(int a, int b) {\n        int ra = find(a), rb = find(b);\n        if (ra == rb) return false;\n        parent[rb] = ra;                                       // no thought about which tree is taller\n        return true;\n    }\n\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        int n = Integer.parseInt(st.nextToken()), m = Integer.parseInt(st.nextToken());\n        parent = new int[n + 1];\n        for (int v = 1; v <= n; v++) parent[v] = v;\n        for (int i = 0; i < m; i++) {\n            st = new StringTokenizer(in.readLine());\n            union(Integer.parseInt(st.nextToken()), Integer.parseInt(st.nextToken()));\n        }\n        StringBuilder roads = new StringBuilder();\n        int k = 0;\n        for (int v = 2; v <= n; v++) if (union(1, v)) { roads.append(1).append(' ').append(v).append('\\n'); k++; }\n        System.out.print(k + \"\\n\" + roads);\n    }\n}\n",
      why: `<p>The answers are right, but the trees can become paths. In the second performance test the roads (2, 1), (3, 2), (4, 3), … each hang the old root under a new city, building one path 1 → 2 → … → 10⁵, and every later <code>find(1)</code> walks all of it: about 10⁵ walks of 10⁵ steps. Union by size alone keeps every tree at most 17 levels high, and path halving flattens it further.</p>`,
      testIndex: 13
    }
  ],
  variations: [
    `<p><b>A graph search instead of union-find.</b> Build adjacency lists, label the groups with an iterative BFS or DFS in O(n + m), and join the first city of each group to the first city of the next. Use an explicit stack or queue: a recursive DFS on a chain of 10⁵ cities needs recursion 10⁵ deep, which can overflow Java's default stack.</p>`,
    `<p><b>Number of Provinces (LeetCode 547).</b> Count the groups only, from an adjacency matrix.</p>`,
    `<p><b>Number of Operations to Make Network Connected (LeetCode 1319).</b> The same g − 1 count, but each new link must reuse a cable taken from somewhere redundant, so the answer is −1 when there are fewer than n − 1 cables.</p>`,
    `<p><b>Road Reparation (CSES 1675).</b> When every road has a cost and the cheapest connected network is wanted, the answer is a minimum spanning tree, and Kruskal's algorithm uses exactly this union-find. A Rail Saathi planner choosing the cheapest new track links between depots faces the same problem.</p>`
  ],
  explain: `<p>"The question is really about groups of connected cities. If the old roads leave g groups, every new road joins at most two groups, so I need at least g minus one roads, and g minus one is enough if I connect one city of every other group to city 1. I use a union-find with union by size and path halving. First I union the two ends of every road. Then for each city v from 2 to n I call union of 1 and v; it returns true exactly when v's group wasn't joined to city 1's yet, and that's one new road, 1 v. I don't cache city 1's root, because union by size can change it. The invariant is that after city v, cities 1 to v are all connected to city 1 with one new road per group reached. That's effectively linear time, two int arrays, and I build the output in one StringBuilder because it can have a hundred thousand lines. I'd test an already connected network, isolated cities, and a long chain."</p>`,
  followups: [
    { q: "Why is the number of groups minus one the minimum?", a: "A new road has two ends, so it can merge at most two groups and lower the number of groups by at most one. Going from g groups to a single one therefore needs at least g − 1 roads, and joining one city of each other group to city 1 uses exactly that many." },
    { q: "What if every possible new road had a cost?", a: "Then you want a minimum spanning tree. Treat the existing roads as free, sort the candidate roads by cost and run Kruskal's algorithm with the same union-find, taking a road only when it joins two different groups." }
  ],
  insight: {
    trigger: "Connect every part of a network with as few new links as possible.",
    technique: "Union-find (or one graph search) to find the groups, then one new link from each group to a fixed city.",
    invariant: "After city v, cities 1 to v are connected to city 1 with one new road for each group reached.",
    trap: "Linking cities instead of roots, caching a root that later changes, and a union-find with neither path compression nor union by size."
  },
  related: ["P0547", "P1319", "P0684", "CSES1668"]
};
