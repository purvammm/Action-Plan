export default {
  id: "P0787",
  source: "LeetCode 787",
  site: "leetcode",
  num: 787,
  title: "Cheapest Flights Within K Stops",
  url: "https://leetcode.com/problems/cheapest-flights-within-k-stops/",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["state-bfs", "bellman-ford"],
  module: "m18",

  contract: `<p>There are <code>n</code> cities and one-way flights, each written <code>[from, to, price]</code>. Return the cheapest total price of a route from <code>src</code> to <code>dst</code> with <b>at most k stops</b>, that is at most k + 1 flights, or −1 if no such route exists.</p>`,
  clarify: [
    { q: "Does k count flights or stops?", a: "Stops: the cities between src and dst. At most k stops means at most k + 1 flights, so k = 0 allows only a direct flight." },
    { q: "Are the flights one-way?", a: "Yes, a flight goes from `from` to `to` only, and there is at most one flight for each ordered pair of cities." },
    { q: "Can prices be zero or negative?", a: "No, every price is from 1 to 10⁴, so repeating a city never makes a route cheaper. But a cheaper route can need more flights, and that is the whole difficulty." },
    { q: "Can the total overflow an int?", a: "No. A route has at most 100 flights of at most 10⁴ each, so totals stay at most 10⁶." },
    { q: "What if there are several cheapest routes?", a: "Only the price is returned, so any of them gives the same answer." }
  ],
  constraints: `<p>1 ≤ <code>n</code> ≤ 100 · 0 ≤ <code>flights.length</code> ≤ n·(n − 1)/2 · <code>flights[i] = [from, to, price]</code> with from ≠ to · 1 ≤ price ≤ 10⁴ · no repeated (from, to) pair · 0 ≤ <code>src</code>, <code>dst</code>, <code>k</code> &lt; n · src ≠ dst</p>`,
  target: `<p>V = 100 cities and E ≤ 4950 flights. Trying every route is exponential: with a flight from every city to every higher-numbered one there are 2⁹⁸ routes from city 0 to city 99. k + 1 rounds that each look at every flight cost O(k·E), at most about 5·10⁵ steps. A Dijkstra or BFS over states (city, flights used) also fits, with at most V·(k + 1) states. Dijkstra over cities alone does not, because the cheapest way into a city may already have used too many flights.</p>`,
  handExample: {
    input: "n = 4, flights = [[0, 1, 50], [1, 3, 50], [0, 2, 20], [2, 1, 20]], src = 0, dst = 3, k = 1",
    answer: "100",
    accept: ["100"],
    explain: `<p>The cheapest route overall is 0 → 2 → 1 → 3 for 90, but it stops at two cities, 2 and 1, and k = 1 allows one stop. Among routes of at most two flights, the best is 0 → 1 → 3 for 100.</p>`
  },
  six: {
    contract: "Cheapest price from src to dst using at most k stops, so at most k + 1 one-way flights; −1 if no such route.",
    constraints: "n ≤ 100, E ≤ 4950, k < n: k + 1 rounds over all flights, O(k·E) ≈ 5·10⁵, or Dijkstra over (city, flights) states; totals ≤ 10⁶ fit in an int.",
    example: "[[0, 1, 100], [1, 2, 100], [2, 3, 100], [0, 2, 500]], 0 → 3, k = 1 → 600: the 300 route needs three flights.",
    brute: "A DFS over every route of at most k + 1 flights: exponential, 2⁹⁸ routes on a full forward graph of 100 cities.",
    bottleneck: "Many routes reach the same city with the same number of flights, and only the cheapest of them can matter later. So keep one best price per city for each flight count, and build the counts up one flight at a time.",
    invariant: "After round r, cost[v] is the cheapest price to v with at most r + 1 flights, and each round reads only the previous round's prices. It breaks if a round updates in place (one round then chains several flights) or if a search marks a city done without its flight count."
  },
  hints: {
    h1: `<p>Without the limit on stops this would be an ordinary cheapest-route question. What goes wrong with the usual approach when the cheapest way into some city uses too many flights?</p>`,
    h2: `<p>A city on its own is not the full state; the state is (city, flights used so far). Equivalently, work in rounds: the cheapest price to every city with at most 1 flight, then at most 2, and so on up to k + 1. How do you get round r + 1 from round r, and what must you be careful not to read while you build it?</p>`,
    idea: `<p>Bellman–Ford stopped after k + 1 rounds. Start with <code>cost[src] = 0</code> and ∞ elsewhere. In each round copy <code>cost</code> into <code>next</code>; for every flight <code>[u, v, p]</code> with <code>cost[u]</code> finite, set <code>next[v] = min(next[v], cost[u] + p)</code>; then <code>cost = next</code>. Return <code>cost[dst]</code>, or −1 if it is still ∞.</p>`
  },
  steps: [
    { label: "Count flights, not stops", html: `<p>k stops means at most k + 1 flights, so the loop runs rounds 0 to k: round r allows routes of up to r + 1 flights.</p>` },
    { label: "Start from src", html: `<p><code>cost[src] = 0</code> and every other city <code>Integer.MAX_VALUE</code> for "not reachable yet". Check for that value before adding a price, so the sentinel is never added to and cannot overflow.</p>` },
    { label: "Relax every flight once per round, from a copy", html: `<p><code>next = cost.clone()</code>, then for each flight read the price to <code>from</code> in <code>cost</code> (last round) and write an improvement for <code>to</code> into <code>next</code> (this round). Reading only last round's array is what limits a round to one more flight.</p>` },
    { label: "Answer after k + 1 rounds", html: `<p><code>cost[dst]</code> is now the cheapest price with at most k + 1 flights; return −1 if it is still the sentinel.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After round r (r = 0, …, k), <code>cost[v]</code> is the cheapest price of a route from <code>src</code> to v with at most r + 1 flights, or ∞ if there is none. Before round 0 it is the same statement for 0 flights: 0 for <code>src</code> and ∞ elsewhere.</p>
<p><b>Maintenance.</b> Round r reads <code>cost</code>, which holds the best prices with at most r flights. <i>Every value written is achievable:</i> <code>next[v]</code> is either the old <code>cost[v]</code>, a route of at most r flights, or <code>cost[u] + p</code> for a flight u → v, which is a route of at most r + 1 flights. <i>It is the cheapest:</i> take a cheapest route to v with at most r + 1 flights. If it has at most r flights, <code>cost[v]</code> is already no larger. Otherwise its last flight is some u → v with price p, and the part before it reaches u with at most r flights, so <code>cost[u]</code> is at most that part's price; the round looks at u → v and makes <code>next[v]</code> at most the route's price. Because the round reads only <code>cost</code> and never <code>next</code>, a value written in this round is never extended again in the same round, so no route with more than r + 1 flights is counted.</p>
<p><b>Termination.</b> After round k, <code>cost[dst]</code> is the cheapest price with at most k + 1 flights, which is exactly "at most k stops".</p>`,
  complexity: `<p><b>Time:</b> k + 1 ≤ 100 rounds; each copies an <code>int[n]</code> in O(n) and scans the E flights with O(1) work each, so O(k·(n + E)), at most about 100 × (100 + 4950) ≈ 5·10⁵ steps. No adjacency lists are needed, because every round reads all the flights anyway.</p>
<p><b>Space:</b> two <code>int</code> arrays of length n.</p>
<p><b>Overflow:</b> totals are at most 100 × 10⁴ = 10⁶, and the code never adds a price to the <code>Integer.MAX_VALUE</code> sentinel because it checks <code>cost[from] != INF</code> first.</p>`,
  traceNote: `<p>One row per round, with the best price per city (− for not reachable yet). In round 1 city 2 improves from 500 to 200 through city 1, but city 3 is priced from city 2's price of the <i>previous</i> round, 500, giving 600. The 300 route would need a third flight, which no round with k = 1 allows.</p>`,
  wrong: [
    {
      id: "w1", label: "Relaxing in place within a round", defect: "update-order",
      find: "            int[] next = cost.clone();                // read last round, write this round",
      replace: "            int[] next = cost;                        // the same array: read and written together",
      why: `<p>Without the copy, a price improved earlier in a round can be extended later in the same round, so one round may add several flights, depending on the order of the flight list. In <code>[[0, 1, 1], [1, 2, 1], [0, 2, 5]]</code> with k = 0, the single round sets city 1 to 1 and then, reading that new value, city 2 to 2: a two-flight route where only a direct flight is allowed. The answer should be 5.</p>`,
      test: { a: [3, [[0, 1, 1], [1, 2, 1], [0, 2, 5]], 0, 2, 0], e: 5 }
    },
    {
      id: "w2", label: "Dijkstra with a visited flag per city", defect: "visited",
      code: "import java.util.*;\n\nclass Solution {\n    public int findCheapestPrice(int n, int[][] flights, int src, int dst, int k) {\n        List<List<int[]>> out = new ArrayList<>();\n        for (int i = 0; i < n; i++) out.add(new ArrayList<>());\n        for (int[] f : flights) out.get(f[0]).add(new int[]{f[1], f[2]});\n        boolean[] done = new boolean[n];                         // one flag per city\n        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(s -> s[0]));\n        pq.add(new int[]{0, src, 0});                             // {price, city, flights used}\n        while (!pq.isEmpty()) {\n            int[] s = pq.poll();\n            int price = s[0], city = s[1], used = s[2];\n            if (city == dst) return price;\n            if (done[city]) continue;                             // ignores how many flights were used\n            done[city] = true;\n            if (used == k + 1) continue;\n            for (int[] e : out.get(city)) pq.add(new int[]{price + e[1], e[0], used + 1});\n        }\n        return -1;\n    }\n}\n",
      why: `<p>Dijkstra finalises a city the first time it is polled, at its cheapest price, but here that cheapest route may have used up all the allowed flights. In <code>[[0, 1, 1], [0, 2, 5], [1, 2, 1], [2, 3, 1]]</code> with k = 1, city 2 is first reached for 2 with two flights, so it is marked done and cannot fly on; the dearer arrival for 5 with one flight, the only one that can still reach city 3, is then skipped. The answer is 6, not −1. The visited information must include the flights used: a state is (city, flights).</p>`,
      test: { a: [4, [[0, 1, 1], [0, 2, 5], [1, 2, 1], [2, 3, 1]], 0, 3, 1], e: 6 }, stress: true
    },
    {
      id: "w3", label: "k rounds instead of k + 1", defect: "off-by-one",
      find: "for (int round = 0; round <= k; round++) {",
      replace: "for (int round = 0; round < k; round++) {",
      why: `<p>k counts stops, and a route with k stops has k + 1 flights. With only k rounds, k = 0 allows no flight at all, so even the single direct flight 0 → 1 for 7 gives −1. Translate stops into flights before writing the loop bound.</p>`,
      test: { a: [2, [[0, 1, 7]], 0, 1, 0], e: 7 }
    },
    {
      id: "w4", label: "Trying every route with a DFS", defect: "too-slow",
      code: "class Solution {\n    private int best;\n\n    public int findCheapestPrice(int n, int[][] flights, int src, int dst, int k) {\n        java.util.List<java.util.List<int[]>> out = new java.util.ArrayList<>();\n        for (int i = 0; i < n; i++) out.add(new java.util.ArrayList<>());\n        for (int[] f : flights) out.get(f[0]).add(new int[]{f[1], f[2]});\n        best = Integer.MAX_VALUE;\n        walk(out, src, dst, k + 1, 0);\n        return best == Integer.MAX_VALUE ? -1 : best;\n    }\n\n    private void walk(java.util.List<java.util.List<int[]>> out, int city, int dst, int flightsLeft, int price) {\n        if (city == dst) { best = Math.min(best, price); return; }\n        if (flightsLeft == 0) return;\n        for (int[] e : out.get(city)) walk(out, e[0], dst, flightsLeft - 1, price + e[1]);\n    }\n}\n",
      why: `<p>The search is correct but explores every route separately, although many routes reach the same city with the same number of flights. With a flight from every city to every higher one, the routes from city 0 to city 99 correspond to the subsets of the 98 cities in between: 2⁹⁸ of them. Keeping only the best price per (city, flights) state, which is what the rounds do, collapses them to at most 100 × 100 states.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Dijkstra over states:</b> a priority queue of (price, city, flights used), keeping the best price seen for each (city, flights) pair, or pruning a state when the city was already reached with fewer flights for less. It is the same idea as the rounds, ordered by price instead of by flight count.</p>`,
    `<p><b>No limit on stops, positive prices:</b> plain Dijkstra over cities, O(E log V), as in Network Delay Time (LeetCode 743, M20).</p>`,
    `<p><b>Negative prices, no limit:</b> Bellman–Ford with V − 1 rounds, plus one more round to detect a negative cycle; in-place updates are fine there, because nothing limits the number of edges (M20).</p>`,
    `<p><b>Shortest Path in a Grid with Obstacles Elimination (LeetCode 1293):</b> another "the state includes a budget" problem: (row, column, eliminations left), searched with BFS.</p>`
  ],
  explain: `<p>"k stops means at most k plus one flights, and the trap is that the cheapest way into a city might use too many flights, so plain Dijkstra over cities can lock in the wrong arrival. The state has to include the number of flights. The simplest way to do that is Bellman–Ford stopped after k plus one rounds. cost of src is zero and everything else is infinity. In each round I copy the array, and for every flight from u to v I try cost of u plus the price as a new price for v, writing into the copy. Reading only last round's array means each round adds at most one flight, so after round r every price is the cheapest with at most r plus one flights; that's my invariant, and it follows because a best route with r plus one flights is a best route with r flights plus one last flight. After k plus one rounds I return cost of dst or minus one. It's O(k times E), at most about half a million steps here, with O(n) space. I'd test k equal to zero, a cheap route that needs one stop too many, an unreachable city, and a flight that points the wrong way."</p>`,
  followups: [
    { q: "Why does Dijkstra over cities fail here?", a: "Dijkstra finalises a city at its cheapest price the first time it is polled. With a limit on flights, that cheapest arrival may have no flights left, while a dearer arrival with fewer flights could still reach dst. The state must be (city, flights used), and then Dijkstra over states works." },
    { q: "How would you return the route itself?", a: "Keep a parent for each round: when round r improves city v through flight u → v, record parentByRound[r][v] = u. Then walk back from dst, one round at a time, and reverse the list." }
  ],
  insight: {
    trigger: "Cheapest or shortest path with a limit on the number of edges: stops, transfers, moves.",
    technique: "Bellman–Ford for exactly k + 1 rounds, each reading a copy of the previous round; or Dijkstra/BFS over (node, edges used) states.",
    invariant: "After round r, cost[v] is the best price with at most r + 1 edges, and a round reads only the previous round.",
    trap: "Relaxing in place (more edges per round than allowed), a visited flag on cities only, k rounds instead of k + 1, and searching every route."
  },
  related: ["P1293", "P0864", "P1514", "P0127"]
};
