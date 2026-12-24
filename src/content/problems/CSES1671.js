export default {
  id: "CSES1671",
  source: "CSES 1671",
  site: "cses",
  num: 1671,
  title: "Shortest Routes I",
  url: "https://cses.fi/problemset/task/1671",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["dijkstra", "io"],
  module: "m20",

  contract: `<p><b>Input:</b> the first line holds n and m, the numbers of cities and flights. Each of the next m lines holds a, b and c: a one-way flight from city a to city b of length c. City 1 is the start, and every city can be reached from it. <b>Output:</b> n integers separated by spaces: the length of the shortest route from city 1 to city 1, 2, …, n, in that order. The program is a <code>public class Main</code> that reads standard input and writes standard output, as on the CSES judge.</p>`,
  clarify: [
    { q: "Can two flights join the same pair of cities, or a flight start and end in the same city?", a: "The statement does not rule either out, and the course tests include both. Dijkstra needs no special case: a parallel flight is one more edge, and a flight back to the same city can never improve its distance." },
    { q: "How large can a distance get?", a: "A route can use up to n − 1 = 99 999 flights of length 10⁹, about 10¹⁴, far beyond an int. Distances must be long, and so must every sum d + c." },
    { q: "What if a city cannot be reached?", a: "The statement guarantees that every city can be reached from city 1, so every printed value is a real distance." },
    { q: "Does the exact layout of the output matter?", a: "The checker compares whitespace-separated tokens, so spaces or newlines both pass. Build all n numbers in one StringBuilder and print it once; 10⁵ separate println calls are slow." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · 1 ≤ m ≤ 2·10⁵ · 1 ≤ a, b ≤ n · 1 ≤ c ≤ 10⁹ · time limit 1 s on CSES</p>`,
  target: `<p>Dijkstra with a binary heap is O((n + m) log m), roughly 3·10⁵ × 18 ≈ 5·10⁶ heap steps, well inside one second. Bellman–Ford at O(n·m) = 2·10¹⁰ is far too slow. The input has 6·10⁵ numbers: in one measured run on the largest test, <code>Scanner</code> needed about 0.33 s just to read them, against about 0.07 s for <code>BufferedReader</code> with <code>StringTokenizer</code>.</p>`,
  handExample: {
    input: "4 4\n1 2 3\n1 3 10\n2 3 4\n3 4 1",
    answer: "0 3 7 8",
    accept: ["0 3 7 8", "0, 3, 7, 8"],
    explain: `<p>City 2 is reached directly in 3. The direct flight to city 3 costs 10, but going through city 2 costs 3 + 4 = 7. City 4 is then 7 + 1 = 8. City 1 itself is at distance 0.</p>`
  },
  six: {
    contract: "Read n cities and m one-way flights; print the shortest distance from city 1 to every city (all are reachable), in city order.",
    constraints: "n ≤ 10⁵, m ≤ 2·10⁵, lengths ≤ 10⁹: Dijkstra in O(m log m), long distances, fast input and one output write.",
    example: "Flights 1→2 (3), 1→3 (10), 2→3 (4), 3→4 (1) → 0 3 7 8.",
    brute: "Bellman–Ford: relax all m flights n − 1 times, O(n·m) ≈ 2·10¹⁰.",
    bottleneck: "Bellman–Ford keeps relaxing flights out of cities whose distance is not final. With positive lengths, the closest unsettled city is final, so each city needs to relax its flights only once.",
    invariant: "A city polled with d == dist[city] is final; a stale entry is skipped before its flights are scanned. It breaks with int distances, or without the stale check, when a city with many flights is improved many times."
  },
  hints: {
    h1: `<p>One start, positive lengths, 2·10⁵ flights. Which shortest-path algorithm fits, and what does it cost here?</p>`,
    h2: `<p>Dijkstra with a <code>PriorityQueue</code> and lazy deletion. Before you code it, multiply: how long can a route be at most, and which Java type holds that?</p>`,
    idea: `<p>Adjacency lists of <code>{to, length}</code>, a <code>long[] dist</code> filled with <code>Long.MAX_VALUE</code>, and a <code>PriorityQueue&lt;long[]&gt;</code> of <code>{distance, city}</code> ordered with <code>Comparator.comparingLong</code>. Poll; skip the entry if <code>d &gt; dist[u]</code>; otherwise relax each flight in <code>long</code> arithmetic and push every improvement. Read with <code>BufferedReader</code> and <code>StringTokenizer</code>, and print the n distances from one <code>StringBuilder</code>.</p>`
  },
  steps: [
    { label: "Read the input quickly", html: `<p>Wrap <code>System.in</code> in a <code>BufferedReader</code> and pull numbers with a <code>StringTokenizer</code> that moves to the next line when the current one is used up. That reads the 6·10⁵ numbers in a fraction of the time <code>Scanner</code> needs.</p>` },
    { label: "Build one-way adjacency lists", html: `<p>Make n + 1 lists (cities start at 1) and add <code>{b, c}</code> to the list of a for every flight. A length fits in an <code>int</code>; only sums need a <code>long</code>.</p>` },
    { label: "Run Dijkstra with long distances", html: `<p><code>dist</code> is a <code>long[]</code>, and the queue holds <code>long[]{distance, city}</code>. Because <code>d</code> is a <code>long</code>, <code>d + e[1]</code> is computed in <code>long</code> arithmetic. Never order the queue with a subtraction cast to <code>int</code>; use <code>Comparator.comparingLong</code>.</p>` },
    { label: "Skip stale entries before scanning flights", html: `<p>An improved city is pushed again, and its old entry stays in the queue. Check <code>d &gt; dist[u]</code> straight after polling and move on. Without the check, a city that is improved k times scans its whole flight list k times: on the hub test that is 5·10⁴ × 10⁵ = 5·10⁹ flight checks.</p>` },
    { label: "Print once", html: `<p>Append the n distances to one <code>StringBuilder</code> and print it with a single <code>System.out.print</code>.</p>` }
  ],
  correctness: `<p><b>Dijkstra's invariant.</b> When an entry <code>{d, u}</code> is polled with <code>d == dist[u]</code>, d is the true shortest distance to u. Suppose not, and take a truly shortest route P to u. Let x → y be the first flight on P from a settled city to an unsettled one. When x was settled that flight was relaxed, so <code>dist[y]</code> is at most the length of P up to y, which is less than d because every remaining length is positive. So an entry for y smaller than d was in the queue and would have been polled first: a contradiction.</p>
<p><b>Stale entries.</b> An entry with <code>d &gt; dist[u]</code> was pushed before a better distance was found, and the better entry was already polled, so skipping it loses nothing. Every city therefore relaxes its flights exactly once.</p>
<p><b>No overflow.</b> Every distance is the length of a simple route, at most (n − 1) · 10⁹ &lt; 10¹⁴, far below the <code>long</code> limit of about 9.2·10¹⁸. <code>Long.MAX_VALUE</code> is only compared, never added to, because only polled cities with finite distances relax flights.</p>
<p><b>Termination.</b> Each push follows a strict decrease of some <code>dist</code> entry, and each city's flights are relaxed once, so there are at most m + 1 pushes. All cities are reachable, so all get their true distances.</p>`,
  complexity: `<p><b>Time.</b> Reading and building the lists is O(n + m). Each city is settled once and relaxes each of its flights once, so there are at most m successful relaxations, hence at most m + 1 pushes and polls at O(log m) each in the binary heap. Stale entries cost one poll and one comparison each. Output is O(n). Total O((n + m) log m).</p>
<p><b>Space.</b> O(n + m): the lists hold m small <code>int[2]</code> objects (about 24 bytes each, roughly 5 MB), and the queue holds up to m + 1 <code>long[2]</code> entries (about 32 bytes each).</p>`,
  wrong: [
    {
      id: "w1", label: "int distances", defect: "overflow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt(), m = nextInt();\n        List<List<int[]>> out = new ArrayList<>(n + 1);\n        for (int i = 0; i <= n; i++) out.add(new ArrayList<>());\n        for (int i = 0; i < m; i++) {\n            int a = nextInt(), b = nextInt(), c = nextInt();\n            out.get(a).add(new int[]{b, c});\n        }\n        int[] dist = new int[n + 1];                                        // every flight fits in an int...\n        Arrays.fill(dist, Integer.MAX_VALUE);\n        dist[1] = 0;\n        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));\n        pq.add(new int[]{0, 1});\n        while (!pq.isEmpty()) {\n            int[] top = pq.poll();\n            int d = top[0], u = top[1];\n            if (d > dist[u]) continue;\n            for (int[] e : out.get(u)) {\n                int nd = d + e[1];                                          // ...but a sum of three does not\n                if (nd < dist[e[0]]) { dist[e[0]] = nd; pq.add(new int[]{nd, e[0]}); }\n            }\n        }\n        StringBuilder sb = new StringBuilder();\n        for (int i = 1; i <= n; i++) sb.append(dist[i]).append(i < n ? ' ' : '\\n');\n        System.out.print(sb);\n    }\n}\n",
      why: `<p>Each length fits in an <code>int</code>, so the whole program looks safe in <code>int</code>. Three flights of 10⁹ make 3·10⁹, above 2³¹ − 1, and Java wraps the sum to −1294967296 without any error, so the last city is printed with a negative distance. Multiply the longest route by the largest length before choosing the type: here up to 10¹⁴.</p>`,
      testIndex: 4
    },
    {
      id: "w2", label: "Expanding stale queue entries", defect: "too-slow",
      find: "            if (d > dist[u]) continue;                                      // stale: u was settled earlier\n",
      replace: "",
      why: `<p>The answers stay correct, because relaxing from an outdated distance never improves anything. The cost is the problem. On the hub test, the hub's distance improves 50 000 times, once per feeder city, so 50 000 entries for it wait in the queue, and without the check each one walks the hub's 10⁵ flights again: 5·10⁹ checks, far over the limit. The check makes a stale entry cost one comparison.</p>`,
      testIndex: 12
    },
    {
      id: "w3", label: "Treating a city as final when it is first reached", defect: "visited",
      find: "if (nd < dist[e[0]])",
      replace: "if (dist[e[0]] == Long.MAX_VALUE)",
      why: `<p>The BFS habit: the first distance a city receives is kept for good. In the first test, city 2 first gets 7 from the direct flight, and the later route 1 → 3 → 2 of length 5 is ignored. A distance is final only when the city leaves the queue as the smallest entry.</p>`,
      testIndex: 1
    }
  ],
  variations: [
    `<p><b>Shortest Routes II (CSES 1672):</b> up to 500 cities and 10⁵ queries for any pair: precompute all pairs with Floyd–Warshall in O(n³) = 1.25·10⁸ and answer each query in O(1).</p>`,
    `<p><b>Flight Discount (CSES 1195):</b> one flight may be taken at half price. Run Dijkstra over states (city, discount used or not): twice the nodes, the same algorithm.</p>`,
    `<p><b>Network Delay Time (LeetCode 743):</b> the same algorithm on at most 100 nodes, returning the largest distance, or −1 when a node is unreachable.</p>`,
    `<p><b>Negative lengths:</b> Dijkstra's greedy step fails. Bellman–Ford handles them in O(n·m), and Cycle Finding (CSES 1197) prints a negative cycle when shortest routes do not exist.</p>`
  ],
  explain: `<p>"One start, one-way flights with positive lengths, and up to two hundred thousand flights, so Dijkstra with a binary heap, which is m log m. Two details decide the verdict. First, distances: a route can chain almost a hundred thousand flights of a billion each, about ten to the fourteen, so dist is a long array and the queue holds long pairs, ordered with comparingLong. Second, speed: I read the six hundred thousand numbers with BufferedReader and StringTokenizer and print everything from one StringBuilder. In the loop I poll the smallest entry and skip it if it's stale, that is, bigger than the stored distance, before touching its flights; otherwise a city that's improved many times would rescan its whole flight list each time. The invariant is that a city polled with its current distance is final, because positive lengths can't make a longer route shorter. I'd test a distance above two to the thirty-one, parallel flights, and a hub that's improved many times."</p>`,
  followups: [
    { q: "Every flight length fits in an int. Why use long?", a: "A route can chain up to 99 999 flights of 10⁹, about 10¹⁴, and the sum overflows long before any single input does. With dist as a long[], d + e[1] is computed in long arithmetic automatically." },
    { q: "Would Scanner be fast enough?", a: "Risky. In a measured run on the largest test, Scanner took about 0.33 s just to read the 6·10⁵ numbers, against about 0.07 s for BufferedReader with StringTokenizer. With a 1-second limit and Dijkstra still to run, the faster reader is the safe habit." }
  ],
  insight: {
    trigger: "Single-source shortest paths with positive weights at judge scale (10⁵ nodes, 2·10⁵ edges).",
    technique: "Dijkstra with a PriorityQueue<long[]> and lazy deletion, long distances, BufferedReader with StringTokenizer, one StringBuilder for the output.",
    invariant: "A city polled with d == dist[city] is final; stale entries are skipped before their flights are scanned.",
    trap: "int distances (routes reach 10¹⁴), expanding stale entries (a hub rescans its flights), and treating a city as final when first reached."
  },
  related: ["P0743", "CSES1197", "P1976", "P1514"]
};
