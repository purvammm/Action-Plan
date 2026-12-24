export default {
  id: "P0743",
  source: "LeetCode 743",
  site: "leetcode",
  num: 743,
  title: "Network Delay Time",
  url: "https://leetcode.com/problems/network-delay-time/",
  difficulty: "Medium",
  tier: 2,
  minutes: 15,
  patterns: ["dijkstra", "heap"],
  module: "m20",

  contract: `<p>A network has n nodes labelled 1 to n and a list of one-way links: <code>times[i] = [u, v, w]</code> means a signal sent from u reaches v after w time units. A signal leaves node k at time 0 and spreads along every link at once. Return the time at which the last node receives it, which is the largest shortest-path time from k over all nodes, or −1 if some node can never receive it.</p>`,
  clarify: [
    { q: "Are the links one-way?", a: "Yes. [u, v, w] carries the signal from u to v only; the opposite direction needs its own entry." },
    { q: "Can a delay be zero?", a: "Yes, 0 ≤ w ≤ 100. Dijkstra is still correct, because it needs non-negative weights, not strictly positive ones." },
    { q: "What if one node can never be reached?", a: "Return −1, even if all the other nodes hear the signal quickly." },
    { q: "Are the nodes numbered from 0?", a: "No, from 1 to n. Size the arrays n + 1, or subtract one from every label, and do it the same way everywhere." }
  ],
  constraints: `<p>1 ≤ k ≤ n ≤ 100 · 1 ≤ <code>times.length</code> ≤ 6000 · <code>times[i] = [u, v, w]</code> with 1 ≤ u, v ≤ n, u ≠ v and 0 ≤ w ≤ 100 · no (u, v) pair appears twice</p>`,
  target: `<p>V ≤ 100 nodes and E ≤ 6000 links: here even Bellman–Ford at O(V·E) = 6·10⁵ or Floyd–Warshall at O(V³) = 10⁶ would pass. Dijkstra with a binary heap, O(E log E), is the standard answer and the one that still works on the 10⁵-node graphs of Shortest Routes I. The longest possible time is 99 × 100, so an <code>int</code> is safe.</p>`,
  handExample: {
    input: "times = [[1, 2, 4], [1, 3, 1], [3, 2, 2], [2, 4, 1]], n = 4, k = 1",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>The direct link to node 2 takes 4, but the route through node 3 takes 1 + 2 = 3. Node 4 then hears the signal at 3 + 1 = 4. The arrival times are 0, 3, 1 and 4, so the last node is reached at time 4.</p>`
  },
  six: {
    contract: "The largest shortest-path time from k to any node over one-way weighted links, or −1 if some node is unreachable.",
    constraints: "V ≤ 100, E ≤ 6000, delays 0–100: Dijkstra in O(E log E); int is enough.",
    example: "[[1, 2, 4], [1, 3, 1], [3, 2, 2], [2, 4, 1]], n = 4, k = 1 → 4.",
    brute: "Bellman–Ford: relax every link n − 1 times, O(V·E); or try every route, which is exponential.",
    bottleneck: "Bellman–Ford keeps relaxing links whose start time is not final yet. With non-negative delays, the unsettled node with the smallest tentative time is already final, so each node relaxes its links only once.",
    invariant: "A node polled with d == dist[node] has its true shortest time; entries with d > dist[node] are stale and skipped. It breaks if a node is treated as final when it is first pushed."
  },
  hints: {
    h1: `<p>The answer is the moment the slowest node hears the signal. If you knew every node's earliest arrival time, how would you finish?</p>`,
    h2: `<p>Earliest arrival times are shortest paths from k, and the delays are never negative. Among the nodes whose time is not final yet, which one can you be sure is final already, and why?</p>`,
    idea: `<p>Dijkstra with a <code>PriorityQueue</code> of <code>{time, node}</code>. Poll the smallest entry; skip it if its time is larger than <code>dist[node]</code>; otherwise relax each outgoing link and push every improvement. At the end, a node still at infinity means −1; otherwise return the largest <code>dist</code>.</p>`
  },
  steps: [
    { label: "Build one-way adjacency lists", html: `<p>Make n + 1 lists so that nodes 1 to n can be used as indices, and add <code>{v, w}</code> to the list of u for every link. Only u's list gets the link: the signal does not travel backwards.</p>` },
    { label: "Start the queue at k", html: `<p>Fill <code>dist</code> with <code>Integer.MAX_VALUE</code> as infinity, set <code>dist[k] = 0</code> and push <code>{0, k}</code>. Order the queue with <code>Comparator.comparingInt(e -&gt; e[0])</code>, never with a subtraction.</p>` },
    { label: "Poll the closest node and skip stale entries", html: `<p><code>java.util.PriorityQueue</code> has no decrease-key operation (<code>remove(Object)</code> is a linear scan), so an improved time is pushed as a new entry and the old one stays behind. When an entry is polled with <code>d &gt; dist[u]</code>, u has already been settled with a smaller time: skip it. This is lazy deletion.</p>` },
    { label: "Relax the outgoing links", html: `<p>For each link u → v with delay w, compute <code>nd = d + w</code>. If it beats <code>dist[v]</code>, store it and push <code>{nd, v}</code>. Only improvements are pushed, so there are at most E + 1 entries in total.</p>` },
    { label: "Answer from the distances", html: `<p>If any node from 1 to n still has <code>Integer.MAX_VALUE</code>, it never hears the signal: return −1. Otherwise the answer is the largest <code>dist</code>.</p>` }
  ],
  correctness: `<p><b>Claim.</b> When an entry <code>{d, u}</code> is polled with <code>d == dist[u]</code>, d is the true shortest time to u. Call such nodes settled.</p>
<p><b>Proof.</b> Node k is settled first, with 0. Suppose some later node u were settled with d larger than its true time, and take a truly shortest route P from k to u. P starts at a settled node and ends at an unsettled one, so let x → y be the first link on P from a settled node x to an unsettled node y. When x was settled, that link was relaxed, so <code>dist[y]</code> is at most the length of P up to y, and that is at most the length of all of P, because the remaining delays are non-negative. So <code>dist[y]</code> &lt; d, and an entry for y with that time is still in the queue. The queue would have polled it before <code>{d, u}</code>, a contradiction.</p>
<p><b>Stale entries.</b> An entry with <code>d &gt; dist[u]</code> was pushed before a better time was found; the better entry is polled first, so the stale one is safely skipped and u relaxes its links only once.</p>
<p><b>Termination and answer.</b> Every push follows a strict decrease of some <code>dist[v]</code>, and a node's links are relaxed only when it is settled, so there are at most E + 1 pushes and the loop ends. Every node reachable from k is then settled with its true time, the others keep infinity, and the last arrival is the largest time.</p>
<p><b>Why negative delays break it.</b> The proof used "the rest of P cannot make it shorter". With a negative link that fails: with 1 → 2 (delay 2), 1 → 3 (delay 5) and 3 → 2 (delay −4), node 2 is settled at 2, but the route through 3 reaches it at 1. Bellman–Ford is the tool for negative weights.</p>`,
  complexity: `<p><b>Time.</b> Building the lists is O(V + E). Each node is settled once and relaxes each of its links once, so there are at most E successful relaxations and at most E + 1 pushes and polls, each O(log E) in the binary heap behind <code>PriorityQueue</code>. Total O(V + E log E), and since E ≤ V², log E ≤ 2 log V: O(E log V). Here that is about 6000 × 13 heap steps.</p>
<p><b>Space.</b> O(V + E) for the lists, plus up to E + 1 queue entries. Each entry is a small <code>int[2]</code> object, about 24 bytes, so the queue stays under 150 KB.</p>`,
  traceNote: `<p>Each row is the moment an entry leaves the queue, before the polled node relaxes its links; the last column is what is left in the queue. Node 2 is first pushed with time 5 (row 2), then improved to 2 through node 3. When the entry with time 2 is polled and settles node 2 (row 3), the old entry 2@5 is still waiting; it comes out later, is marked stale and skipped, and so is node 4's old entry 4@7.</p>`,
  wrong: [
    {
      id: "w1", label: "Treating a node as final when it is first pushed", defect: "visited",
      find: "if (nd < dist[v]) { dist[v] = nd; pq.add(new int[]{nd, v}); }",
      replace: "if (dist[v] == Integer.MAX_VALUE) { dist[v] = nd; pq.add(new int[]{nd, v}); }   // final from the first push",
      why: `<p>This is the BFS habit of marking a node when it is enqueued. In BFS the first time you reach a node is the shortest, because every edge costs the same; with weights it is not. Node 2 is reached first by the direct link with delay 5 and never improved, although the route through node 3 reaches it at 2. A node's time is final only when it is <i>polled</i> as the smallest entry.</p>`,
      test: { a: [[[1, 2, 5], [1, 3, 1], [3, 2, 1]], 3, 1], e: 2 },
      stress: true
    },
    {
      id: "w2", label: "Not checking for unreachable nodes", defect: "edge-case",
      find: "            if (dist[v] == Integer.MAX_VALUE) return -1;                // this node never hears the signal\n",
      replace: "",
      why: `<p>A node that no link reaches keeps the infinity value <code>Integer.MAX_VALUE</code>, and the maximum then returns 2147483647 instead of −1. Starting at node 2 with the single link 1 → 2, node 1 is never reached.</p>`,
      test: { a: [[[1, 2, 1]], 2, 2], e: -1 }
    },
    {
      id: "w3", label: "Arrays of size n for nodes numbered from 1", defect: "off-by-one",
      find: "        for (int i = 0; i <= n; i++) out.add(new ArrayList<>());      // nodes are numbered 1..n\n        for (int[] t : times) out.get(t[0]).add(new int[]{t[1], t[2]});\n        int[] dist = new int[n + 1];",
      replace: "        for (int i = 0; i < n; i++) out.add(new ArrayList<>());       // one list per node\n        for (int[] t : times) out.get(t[0]).add(new int[]{t[1], t[2]});\n        int[] dist = new int[n];                                       // one time per node",
      why: `<p>With labels 1 to n, an array of size n has no slot for node n, so the first relaxation of a link into node n throws <code>ArrayIndexOutOfBoundsException</code>. Size the arrays n + 1 and ignore index 0, or subtract one from every label as you read it.</p>`,
      test: { a: [[[1, 2, 1]], 2, 1], e: 1 }
    }
  ],
  variations: [
    `<p><b>Path with Maximum Probability (LeetCode 1514):</b> multiply success probabilities and keep the largest. Every factor is at most 1, so a route's value never improves when it is extended, which is exactly the property Dijkstra needs; use a max-heap.</p>`,
    `<p><b>Number of Ways to Arrive at Destination (LeetCode 1976):</b> run Dijkstra and also count the shortest routes into each node; times reach about 10¹², so distances must be <code>long</code>.</p>`,
    `<p><b>Shortest Routes I (CSES 1671):</b> the same algorithm on up to 10⁵ cities and 2·10⁵ flights, with <code>long</code> distances and fast judge-style input and output.</p>`,
    `<p><b>Negative delays:</b> Dijkstra's greedy step is no longer valid; Bellman–Ford relaxes every edge n − 1 times in O(V·E) and can also detect negative cycles (Cycle Finding, CSES 1197).</p>`
  ],
  explain: `<p>"The answer is when the slowest node hears the signal, so I need the shortest time from k to every node, and the delays are non-negative, so I use Dijkstra. I build one-way adjacency lists, sized n plus one because nodes start at one. A priority queue holds time-node pairs, ordered by time with comparingInt. I poll the smallest; if its time is bigger than what I've already stored for that node, it's a stale entry and I skip it, because Java's priority queue has no decrease-key, so I push duplicates instead. Otherwise the node is settled, and I relax its outgoing links, pushing every improvement. The invariant is that the smallest entry I poll is final, since any other route would have to go through a node that's at least as far away, and delays can't make it shorter. At the end, if any node is still at infinity I return minus one, otherwise the largest time. That's O(E log E) time and O(V plus E) space. I'd test an unreachable node, a cheaper two-hop route, and zero delays."</p>`,
  followups: [
    { q: "Why can't Dijkstra handle a negative delay?", a: "Its proof relies on a route never getting shorter when it is extended, so the closest unsettled node is final. With a negative link, a route through a node that is still far away can come back cheaper: with 1 → 2 (2), 1 → 3 (5) and 3 → 2 (−4), node 2 is settled at 2 but its true time is 1. Bellman–Ford handles negative weights in O(V·E)." },
    { q: "Why push duplicate entries instead of updating the one already in the queue?", a: "java.util.PriorityQueue has no decrease-key; remove(Object) is a linear scan. Pushing a new entry costs O(log E), and the old one is skipped when polled, so the total stays O(E log E) with at most E + 1 entries." }
  ],
  insight: {
    trigger: "Shortest, earliest or cheapest routes from one source, with non-negative weights.",
    technique: "Dijkstra: a PriorityQueue of {distance, node} ordered with comparingInt, lazy deletion of stale entries, relaxation when a node is polled.",
    invariant: "A node polled with d == dist[node] is final; every other entry is only a candidate.",
    trap: "Treating a node as final when it is first pushed, returning infinity instead of −1, and 1-based labels in 0-based arrays."
  },
  related: ["CSES1671", "P1631", "P1514", "P1976"]
};
