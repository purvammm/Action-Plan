// Lesson 11.6 · Queues and processing order: the BFS queue, simulations with a queue, and choosing
// a stack, a queue, a deque or a priority queue from the order the problem needs.
const panel = (x, title, order, cls) => `<rect class="${cls}" x="${x}" y="40" width="140" height="110" rx="10"/><text class="t t-b" x="${x + 70}" y="68" text-anchor="middle">${title}</text><text class="t-s" x="${x + 70}" y="96" text-anchor="middle">${order[0]}</text><text class="t-s" x="${x + 70}" y="116" text-anchor="middle">${order[1]}</text><text class="t-s" x="${x + 70}" y="136" text-anchor="middle">${order[2]}</text>`;
const Q = [["Solapur", 2], ["Kalyan", 2], ["Thane", 3]];
const qc = (c, i) => `<rect class="${c[1] === 2 ? "c-hl" : "c-alt"}" x="${150 + i * 120}" y="60" width="110" height="44" rx="6"/><text class="t" x="${205 + i * 120}" y="80" text-anchor="middle">${c[0]}</text><text class="t-s" x="${205 + i * 120}" y="97" text-anchor="middle">dist ${c[1]}</text>`;

export default {
  id: "m11-l6",
  minutes: 60,
  label: "Core",
  prereqs: ["m11-l1", "m11-l5"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Many algorithms are the same loop: take a waiting item out, deal with it, and put the new items it creates back in. What the loop computes depends on which waiting item comes out next. Take the oldest and you explore level by level, which finds the fewest steps; take the newest and you go deep first; take the cheapest and you find the cheapest routes. So before coding, decide which order the problem needs, then pick the container that hands items back in that order.</p>`,
  analogy: {
    text: `<p>A Rail Saathi enquiry desk can serve the waiting passengers in different ways. Serving them in arrival order is a queue, and it is fair. Serving the person who just walked up is a stack, which suits "wait, one more question about what you just told me". Serving whoever has the train that leaves soonest is a priority queue. The desk, the clerk and the passengers are the same in all three; only the rule for who is next changes, and with it the outcome.</p>`,
    limit: `<p>A real desk mixes rules and makes exceptions; an algorithm needs one fixed rule, and its correctness argument depends on that rule holding for every single item.</p>`
  },
  how: `<p><b>One loop, many orders.</b> Write the loop once: put the starting items in a container; while it is not empty, take one out, handle it, and add the new items it produces. Then choose the container from the order the problem needs:</p>
<table>
<thead><tr><th>The problem needs</th><th>Container</th><th>Java</th><th>Cost per operation</th></tr></thead>
<tbody>
<tr><td>the newest unfinished item first: nesting, undo, depth-first search, backtracking</td><td>stack</td><td><code>ArrayDeque</code> push, pop</td><td>O(1)</td></tr>
<tr><td>the oldest first: arrival order, levels, fewest steps, round-robin</td><td>queue</td><td><code>ArrayDeque</code> offer, poll</td><td>O(1)</td></tr>
<tr><td>both ends: a sliding window's extremes, 0-1 weights, work stealing</td><td>deque</td><td><code>ArrayDeque</code> offerFirst, offerLast, pollFirst, pollLast</td><td>O(1)</td></tr>
<tr><td>the best by a key: cheapest, earliest deadline, largest</td><td>priority queue</td><td><code>PriorityQueue</code> offer, poll</td><td>O(log n)</td></tr>
</tbody>
</table>
<p>The worked example runs one loop over a small network around Pune three times. With a queue it visits stations in order of hops and finds the fewest changes; with a stack the same code goes deep first and reports 4 hops to Mumbai, which is 2 hops away; with a priority queue keyed by fare it finds the cheapest fares, and the cheapest way to Kalyan (₹250, four hops) is not the route with the fewest hops (two). The cue words decide it: "minimum number of steps" or "level by level" means a queue; "cheapest", "earliest" or "shortest time" with different costs means a priority queue.</p>
<p><b>The BFS queue (a bridge to M18).</b> Breadth-first search from a source uses a queue. Put the source in with distance 0. Take out u; for every neighbour v that has no distance yet, set <code>dist[v] = dist[u] + 1</code> and offer v. The invariant: the queue holds vertices in nondecreasing order of distance, at most two neighbouring layers (some of layer d at the front, layer d + 1 behind them), and a vertex's distance is set when it is first discovered and never changes. Because layer d leaves the queue before any vertex of layer d + 1, the first discovery of a vertex is along a shortest path. Mark a vertex when you <i>offer</i> it, not when you poll it: marking late lets a vertex be discovered again from a vertex of a later layer, offered twice and given a longer distance (the fix-the-bug task below).</p>
<p><b>Shapes of BFS.</b> <i>Levels:</i> to handle one level at a time (Binary Tree Level Order Traversal, 102), read <code>queue.size()</code> at the start of a level and poll exactly that many; <code>ArrayDeque</code> forbids <code>null</code>, so a <code>null</code> marker between levels is not an option. <i>Many sources:</i> to spread from several starting points at once (Rotting Oranges, 994), put every source in the queue with distance 0 before the loop; the layers are then distances to the nearest source. <i>Weights 0 and 1:</i> put a vertex reached by a 0-weight edge at the front of a deque and one reached by a 1-weight edge at the back; that is 0-1 BFS (M20).</p>
<p><b>Simulations.</b> A queue is the natural model of any process that serves things in arrival order: people at a counter, tasks in rotation, cards moved from the top of a deck to the bottom. Simulate exactly what the statement says, one move at a time, and check the order of the moves against the statement: "reveal, then move" is a different process from "move, then reveal". Some problems ask which starting arrangement makes a fixed process produce a wanted result; running the process on labels, such as positions 0 to n − 1, instead of on real values shows where each result comes from. When the clock can run to 10⁹ but little happens, do not step through every minute: jump from event to event, with the events sorted or in a priority queue by time.</p>
<p><b>A queue as a time window.</b> "How many requests in the last 60 seconds?" keeps the request times in a queue: offer the new time at the back, poll from the front while the oldest is too old, and the size is the answer. Each time enters and leaves once, so it is O(1) amortised per request: the sliding log behind many rate limiters, and the second worked example.</p>`,
  diagrams: [
    {
      id: "four-orders", title: "Four containers, four orders",
      alt: "Four panels. Stack: the newest item comes out first; used for nesting, undo and depth-first search. Queue: the oldest comes out first; used for arrival order, levels and breadth-first search. Deque: either end; used for sliding windows and 0-1 BFS. Priority queue: the best by a key comes out first; used for cheapest-first search and deadlines.",
      svg: `<svg viewBox="0 0 620 180" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="10" y="24">which waiting item comes out next?</text>
${panel(10, "stack", ["the newest", "nesting, undo", "depth first"], "c-box")}
${panel(162, "queue", ["the oldest", "arrival order, levels", "breadth first"], "c-hl")}
${panel(314, "deque", ["either end", "window extremes", "0-1 BFS"], "c-box")}
${panel(466, "priority queue", ["the best by a key", "cheapest first", "deadlines"], "c-alt")}
<text class="t-s" x="10" y="172">ArrayDeque for the first three (O(1)); PriorityQueue for the last (O(log n))</text>
</svg>`
    },
    {
      id: "bfs-layers", title: "The BFS queue holds at most two neighbouring layers",
      alt: "During BFS from Pune, after Mumbai (distance 2) has been polled, the queue holds, front to back, Solapur (distance 2), Kalyan (distance 2) and Thane (distance 3). The front part is layer 2 and the back part is layer 3, so vertices leave in nondecreasing order of distance.",
      svg: `<svg viewBox="0 0 560 170" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="20" y="30">queue after Mumbai (dist 2) has been polled and Thane discovered</text>
<text class="t t-b" x="20" y="88">front</text>
<g>${Q.map(qc).join("")}</g>
<text class="t-s" x="150" y="130">layer 2 (still waiting)</text>
<text class="t-s" x="390" y="130">layer 3</text>
<text class="t" x="20" y="160">vertices leave in nondecreasing distance: first discovery is shortest</text>
</svg>`
    }
  ],
  example: {
    title: "One loop, three containers, and a queue as a time window",
    tabs: [
      { label: "ProcessingOrder.java", file: "practice/examples/m11-l6/ProcessingOrder.java",
        output: "stations [Pune, Lonavala, Daund, Mumbai, Solapur, Thane, Kalyan]\nqueue: Pune Lonavala Daund Mumbai Solapur Kalyan Thane\n       hops [0, 1, 1, 2, 2, 3, 2]\nstack: Pune Daund Kalyan Thane Mumbai Solapur Lonavala\n       hops [0, 1, 1, 4, 2, 3, 2]\nheap:  Pune Daund Lonavala Mumbai Solapur Thane Kalyan\n       fares [0, 90, 60, 200, 210, 230, 250]\n" },
      { label: "RecentBookings.java", file: "practice/examples/m11-l6/RecentBookings.java",
        output: "arrivals  [1, 20, 45, 61, 62, 100, 121, 122, 180, 181]\nlast 60 s 1 2 3 4 4 4 4 4 3 4\nlimit 3 per 60 s: ok ok ok slow-down slow-down slow-down slow-down slow-down ok slow-down\n" }
    ],
    note: `<p>Run them with <code>java --source 21 ProcessingOrder.java</code> and <code>java --source 21 RecentBookings.java</code>. In the first, the only difference between the first two runs is <code>poll</code> against <code>pop</code> (and <code>offer</code> against <code>push</code>); the stack still fixes each hop count at first discovery, but it discovers Mumbai through Daund, Kalyan and Thane, so it reports 4. The priority queue run skips stale entries, a station already reached more cheaply, which module 20 explains. In the second, the request at 61 still counts the one at 1, because the window [1, 61] includes it; at 62 it has left.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>A graph has 6 vertices and the undirected edges, added in this order, <code>0–4, 0–2, 4–1, 2–3, 1–5, 3–5</code>. Each vertex tries its neighbours in the order its edges were added. In what order does BFS from 0 poll the vertices?</p>`,
      answer: "0 4 2 1 3 5", accept: ["0 4 2 1 3 5", "0, 4, 2, 1, 3, 5", "[0, 4, 2, 1, 3, 5]"],
      explain: `<p>0 discovers 4 and then 2 (layer 1). 4 discovers 1, and 2 discovers 3 (layer 2). 1 discovers 5; when 3 is polled, 5 already has a distance. So the polls go 0, 4, 2, 1, 3, 5, and the distances are <code>[0, 2, 1, 2, 1, 3]</code>. <code>BfsOrderPredict.java</code> prints <code>order [0, 4, 2, 1, 3, 5], dist [0, 2, 1, 2, 1, 3]</code>.</p>` },
    { type: "choose", q: `<p>Booking jobs arrive while a worker processes them, and the worker must always take the job whose deadline is earliest among those waiting. Which container fits?</p>`,
      options: [
        { t: "A PriorityQueue ordered by deadline (Comparator.comparingLong on the deadline)", ok: true, why: "The next job is the best by a key, not the oldest or newest; offer and poll are O(log n)." },
        { t: "An ArrayDeque used as a queue", ok: false, why: "A queue hands back the job that arrived first, which need not have the earliest deadline." },
        { t: "An ArrayDeque used as a stack", ok: false, why: "A stack hands back the newest job, which is unrelated to its deadline." },
        { t: "An ArrayDeque kept sorted by inserting each job in its place", ok: false, why: "That works but costs O(n) per insertion, because the deque must shift or be searched; a heap does it in O(log n)." }
      ] },
    { type: "fixbug", q: `<p>This BFS marks a vertex when it is polled. On the triangle <code>0–1, 0–2, 1–2</code> from source 0 it returns <code>dist = [0, 1, 2]</code>, but vertex 2 is one edge from 0. Rewrite the neighbour loop so that a vertex is marked when it is first discovered (use <code>dist[v] == -1</code> as "not seen", and drop the <code>seen</code> check after the poll).</p>`,
      code: "while (!queue.isEmpty()) {\n    int u = queue.poll();\n    if (seen[u]) continue;\n    seen[u] = true;\n    for (int v : adj.get(u)) if (!seen[v]) { dist[v] = dist[u] + 1; queue.offer(v); }\n}",
      answer: "for (int v : adj.get(u)) if (dist[v] == -1) { dist[v] = dist[u] + 1; queue.offer(v); }",
      accept: ["for (int v : adj.get(u)) if (dist[v] == -1) { dist[v] = dist[u] + 1; queue.offer(v); }", "if (dist[v] == -1) { dist[v] = dist[u] + 1; queue.offer(v); }", "dist[v] == -1"],
      explain: `<p>With late marking, 2 is discovered from 0 (distance 1) and offered, but it is not yet seen when 1 is polled, so 1 discovers it again and overwrites its distance with 2. Testing <code>dist[v] == -1</code> at discovery makes the first discovery final, and every vertex enters the queue once. <code>LateVisited.java</code> prints <code>buggy: [0, 1, 2], fixed: [0, 1, 1]</code>. On large graphs the late version also offers a vertex once per incoming edge, so the queue can grow to O(E).</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m11-l6/BfsOrderPredict.java", run: true, output: "order [0, 4, 2, 1, 3, 5], dist [0, 2, 1, 2, 1, 3]\n" },
    { file: "practice/examples/m11-l6/LateVisited.java", run: true, output: "buggy: [0, 1, 2], fixed: [0, 1, 1]\n" }
  ],
  mistakes: [
    { mistake: `<p>Using a stack, or <code>push</code> with <code>poll</code>, where the problem needs arrival order.</p>`,
      fix: `<p>The loop still runs and still terminates, so nothing crashes; it just computes something else. Say the order aloud before choosing: "fewest steps, level by level" means <code>offer</code> and <code>poll</code>.</p>` },
    { mistake: `<p>Marking vertices visited when they are polled instead of when they are offered.</p>`,
      fix: `<p>A vertex can then be discovered again from the next layer, offered twice and given a longer distance. Mark (or set <code>dist</code>) at the moment of discovery.</p>` },
    { mistake: `<p>Using a plain BFS queue when edges have different costs.</p>`,
      fix: `<p>A queue gives the order of discovery, which is the order of distance only when every edge costs the same. With weights 0 and 1 use a deque (0-1 BFS); with other positive weights use a <code>PriorityQueue</code> (Dijkstra, M20).</p>` },
    { mistake: `<p>Simulating a process with the moves in the wrong order, or making a move the statement only allows "if cards remain".</p>`,
      fix: `<p>Write the process as numbered moves from the statement and simulate exactly those. Swapping "reveal" and "move" simulates a different process (P0950#w2), and moving from an empty queue makes <code>ArrayDeque.offer(null)</code> throw a <code>NullPointerException</code> (P0950#w3).</p>` },
    { mistake: `<p>Using <code>ArrayList.remove(0)</code> or <code>LinkedList.get(i)</code> to work through a queue.</p>`,
      fix: `<p>Both are O(n) per call, so a BFS over 10⁵ vertices becomes quadratic. <code>ArrayDeque.poll()</code> is O(1).</p>` }
  ],
  production: `<p>Queues are how systems decouple work from the speed at which it arrives. Java's <code>ThreadPoolExecutor</code> takes a <code>BlockingQueue&lt;Runnable&gt;</code> as its work queue, and message brokers such as RabbitMQ keep each queue's messages in arrival order. Web crawlers keep a frontier of pages to visit; a first-in, first-out frontier explores the web level by level from the seed pages. Cheney's copying garbage collector is a breadth-first search in which the copied objects themselves form the queue. Priority queues order work by a key instead: <code>ScheduledThreadPoolExecutor</code> keeps delayed tasks in a heap ordered by their due time, and link-state routing protocols such as OSPF compute routes with Dijkstra's algorithm. Rate limiters that keep a sliding log of request times are the time-window queue of this lesson. In Rail Saathi, "fewest changes between two stations" is a BFS, "cheapest fare" a Dijkstra search, and the booking requests waiting for a counter are a queue.</p>`,
  deeper: `<p><b>Why BFS distances are shortest.</b> Claim: vertices leave the queue in nondecreasing order of distance, and when v is first discovered from u, <code>dist[u] + 1</code> is the length of a shortest path to v. By induction on the layers: every vertex at distance d + 1 has a neighbour at distance d, which leaves the queue before any vertex of layer d + 1 and discovers it then, if nobody of layer d has already done so. No vertex at distance d + 1 can be discovered earlier, because only vertices at distance d, polled before it, have it as a neighbour at the right distance. So the first discovery fixes the right distance.</p>
<p><b>Duplicates when marking late.</b> With marking at poll time, a vertex can sit in the queue once per edge into it, so the queue holds up to E entries instead of V, and a counting problem ("how many vertices are at distance 3") counts some twice. The fix costs nothing: one array write at discovery.</p>
<p><b>Josephus.</b> In the Josephus problem, people stand in a circle and every k-th is removed. A queue simulates it directly: move k − 1 people from the front to the back, remove the next one, repeat: O(n · k). The survivor's position also follows the recurrence J(1) = 0, J(n) = (J(n − 1) + k) mod n, which is O(n) with no queue at all, a reminder that a simulation is the reliable first version, not always the last. CSES 2162 is the case k = 2.</p>
<p><b>Simulating on labels.</b> If a process only moves things around without looking at their values, run it once on labels 0 to n − 1. The labels then tell you, for every output position, which input position ends up there, so you can place real values wherever you need them. This turns "which input produces this output?" into a forward simulation.</p>`,
  interview: {
    answer: `<p>"Before choosing a data structure I ask which waiting item the problem needs next. If it needs the newest, like undo or depth-first exploration, it's a stack. If it needs the oldest, like arrival order or the fewest steps, it's a queue. If it needs both ends, like a sliding window's maximum, a deque. And if it needs the best by some key, the cheapest or the earliest deadline, a priority queue at O(log n). For fewest steps in an unweighted graph or grid I'd use BFS with an ArrayDeque: offer the source with distance 0, then repeatedly poll a vertex and, for every neighbour without a distance, set its distance to one more and offer it. The invariant is that the queue holds at most two neighbouring layers in nondecreasing distance, so the first time I discover a vertex, I've found a shortest path, which is why I mark it when I offer it, not when I poll it. Each vertex is offered once and each edge checked once or twice, so it's O(V + E) time and O(V) space. If the edges had different weights, I'd switch to Dijkstra, and for weights zero and one, to a deque."</p>`,
    followups: [
      { q: "How do you return the nodes level by level instead of just distances?", a: "At the start of each level read queue.size() and poll exactly that many nodes, collecting them into one list and offering their children; the next size is the next level. ArrayDeque forbids null, so a null separator between levels does not work." },
      { q: "What changes when there are several starting points, like all rotten oranges at once?", a: "Put every source in the queue with distance 0 before the loop. The BFS then spreads from all of them together, and each distance is to the nearest source; the answer is the largest distance, or −1 if something is never reached." }
    ]
  },
  recall: {
    line: "Pick the container from the order the problem needs: newest (stack), oldest (queue), both ends (deque), best by a key (PriorityQueue). BFS: queue, mark on discovery, layers leave in distance order, O(V + E).",
    cards: [
      { front: "Which cue points to a BFS queue rather than a stack or a heap?", back: "\"Minimum number of steps / moves / changes\" with every step costing the same, or \"level by level\" / \"every minute it spreads\"." },
      { front: "Invariant of the BFS queue?", back: "Vertices in nondecreasing distance, at most two neighbouring layers; a vertex's distance is set when first discovered and never changes." },
      { front: "Cost of BFS with adjacency lists and an ArrayDeque?", back: "O(V + E) time: each vertex is offered and polled once, each edge examined once (directed) or twice (undirected). O(V) space for dist and the queue." },
      { front: "Java traps in BFS and queue simulations?", back: "Mark at discovery, not at poll. Do not mix push (front) with poll; use offer and poll. ArrayDeque refuses null, so no null level markers and no offer(poll()) on an empty queue." }
    ]
  },
  references: [
    { title: "Java SE 21 API: Queue (offer, poll, peek)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Queue.html" },
    { title: "CP-Algorithms: Breadth-first search", url: "https://cp-algorithms.com/graph/breadth-first-search.html" },
    { title: "Java SE 21 API: PriorityQueue", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/PriorityQueue.html" }
  ],
  quick: [
    { type: "match", q: "Match each requirement with the container that hands items back in that order.",
      pairs: [
        ["Undo the most recent edit first", "stack"],
        ["Serve passengers in the order they arrived", "queue"],
        ["Maximum of every window of k days", "deque"],
        ["Always process the cheapest route found so far", "priority queue"]
      ],
      why: "Newest first is a stack, oldest first a queue, both ends a deque, best by a key a priority queue." },
    { type: "single", q: "Why does BFS mark a vertex when it is offered rather than when it is polled?",
      options: [
        { t: "So that its first discovery, which is along a shortest path, is final and it enters the queue only once", ok: true, why: "Marking late lets a vertex be rediscovered from the next layer with a longer distance and offered several times." },
        { t: "Because ArrayDeque cannot hold the same value twice", ok: false, why: "An ArrayDeque can hold duplicates; it only refuses null." },
        { t: "It makes no difference to the distances, only to speed", ok: false, why: "It changes the distances too: on the triangle 0–1, 0–2, 1–2 the late version gives vertex 2 distance 2." }
      ] },
    { type: "short", q: "What is the time complexity of BFS on a graph with V vertices and E edges stored as adjacency lists?",
      answers: ["O(V + E)", "O(V+E)", "V + E", "O(E + V)", "O(n + m)"], why: "Each vertex is offered and polled once, and each adjacency list is scanned once when its vertex is polled." }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Minimum number of steps / moves / changes\" where every step costs the same",
      "\"Level by level\", \"every minute it spreads to its neighbours\", nearest of several sources",
      "A process described move by move that serves things in arrival order: simulate it with a queue",
      "\"How many events in the last t seconds\": a queue of times"
    ],
    not: [
      "Not when steps have different costs: a priority queue (Dijkstra, M20), or a deque for weights 0 and 1",
      "Not when you need to explore one path fully before the next, or check nesting: a stack or recursion (11.2, M17)",
      "Not when only the maximum or minimum of a sliding window matters: a monotonic deque (11.5)"
    ]
  },
  idea: "Every worklist algorithm is the same take-handle-add loop; the order in which the container hands items back decides what it computes, so choose the container from the order the problem needs.",
  invariant: "// BFS: the queue holds vertices in nondecreasing distance, at most two layers; dist[v] is final once set",
  correctness: `<p><b>BFS</b> (loop invariant). <i>Claim:</i> at every moment the queue holds vertices in nondecreasing order of <code>dist</code>, with the first and last differing by at most 1, and every vertex with a <code>dist</code> value has the length of a shortest path from the source. <i>Initialisation:</i> the queue holds only the source, with distance 0. <i>Maintenance:</i> polling u (distance d) and offering its undiscovered neighbours with distance d + 1 keeps the order, because everything behind u has distance d or d + 1. A newly discovered v has a path of length d + 1 through u; it cannot have a shorter one, because a vertex at distance at most d − 1 adjacent to v would have been polled earlier and discovered v first. <i>Termination:</i> the queue empties after every reachable vertex has been discovered, and the unreachable ones keep −1.</p>
<p><b>Choosing the container.</b> The loop's result is fixed by the order of removal. A queue removes in discovery order, so it processes vertices by distance (above). A stack removes the most recent discovery, so it follows one path as deep as possible, which is depth-first order, and distances fixed at discovery need not be shortest, as the worked example's Mumbai shows. A priority queue removes the smallest key; with non-negative edge costs and stale entries skipped, the first time a vertex leaves the heap its cost is final (Dijkstra's argument, M20).</p>
<p><b>Time-window queue.</b> Times arrive in increasing order, so the times outside the window are always a prefix of the queue; polling from the front while the oldest is too old removes exactly them, and the size is the count inside the window.</p>`,
  cost: `<p><b>BFS:</b> each vertex is offered once (it is marked at discovery) and polled once, O(V) queue operations at O(1) each with <code>ArrayDeque</code>; scanning the adjacency lists touches every edge once in a directed graph and twice in an undirected one: O(V + E) time. Space: O(V) for <code>dist</code> and the queue, plus O(V + E) for the adjacency lists (<code>List&lt;List&lt;Integer&gt;&gt;</code> boxes every neighbour; an <code>int[][]</code> built from degree counts avoids that for large graphs). On a grid of R × C cells, V = RC and E is at most 4RC, so O(RC).</p>
<p><b>Other containers:</b> a stack gives the same O(V + E) for depth-first search. A <code>PriorityQueue</code> costs O(log n) per <code>offer</code> and <code>poll</code>, so Dijkstra with lazy deletion is O((V + E) log V). <b>Simulations:</b> O(number of moves) with O(1) per <code>ArrayDeque</code> move; a time-window queue is O(1) amortised per event and O(events in the window) space.</p>`,
  template: {
    file: "practice/templates/m11-l6.java",
    varies: `<p>What varies: the <b>container</b> (queue, stack, deque or priority queue, chosen from the order needed); what a <b>state</b> is (a vertex, a grid cell, a (cell, keys) pair in M18); how <b>neighbours</b> are generated (adjacency lists, four grid directions, word changes); where the search <b>starts</b> (one source or many); and what you <b>record</b> (distance, parent for the path, level lists). Marking at discovery does not vary.</p>`
  },
  trace: {
    widget: "graph", engine: "bfs",
    input: { n: 7, edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [2, 5], [5, 6], [4, 6]], directed: false, source: 0 },
    intro: `<p>A small network of seven stations. Before each step, predict which vertex <code>poll</code> returns, and for each neighbour whether it is discovered (and with which distance) or skipped because it already has one. Watch the queue: it never holds more than two neighbouring layers.</p>`,
    second: { input: { n: 6, edges: [[0, 3], [0, 1], [1, 2], [3, 4], [4, 2], [2, 5]], directed: false, source: 0 }, columns: ["u", "queue", "dist"],
      intro: `<p>Now run BFS from 0 on this graph without the visualiser. Each vertex tries its neighbours in the order its edges appear in the list. Write one row each time a vertex is polled and each time a neighbour is discovered: the vertex u being processed, the queue front first, and the <code>dist</code> array (−1 for undiscovered).</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in breadth-first search",
    code: "int[] dist = new int[n];\nArrays.fill(dist, [[1]]);\nArrayDeque<Integer> queue = new ArrayDeque<>();\ndist[source] = 0;\nqueue.offer(source);\nwhile (!queue.isEmpty()) {\n    int u = queue.[[2]]();\n    for (int v : adj.get(u)) {\n        if ([[3]]) {\n            dist[v] = dist[u] + 1;\n            queue.[[4]](v);\n        }\n    }\n}",
    blanks: [
      { answer: "-1", options: ["-1", "0", "1"], why: "−1 means \"not discovered\". With 0, undiscovered vertices look like the source, and nothing but the source would ever be discovered." },
      { answer: "poll", options: ["poll", "pollLast", "peek"], why: "poll removes the oldest vertex (the front). pollLast takes the newest, which is depth-first order; peek never removes anything, so the loop never ends." },
      { answer: "dist[v] == -1", options: ["dist[v] == -1", "dist[v] > dist[u]", "v != u"], why: "Only undiscovered vertices are offered, so each vertex is offered once and its first distance is final. The other tests let vertices in again." },
      { answer: "offer", options: ["offer", "push", "offerFirst"], why: "New vertices join at the back, behind the current layer. push and offerFirst add at the front, which turns the queue into a stack." }
    ]
  },
  ladder: {
    warmup: ["P1971"],
    core: ["P0950", "P0102"],
    stretch: ["P1834"],
    disguised: ["P0994"],
    deeper: [
      { title: "CSES 1193 Labyrinth (BFS on a grid with the path)", url: "https://cses.fi/problemset/task/1193" },
      { title: "CSES 1667 Message Route (BFS with parents)", url: "https://cses.fi/problemset/task/1667" },
      { title: "CSES 2162 Josephus Problem I (a queue simulation)", url: "https://cses.fi/problemset/task/2162" }
    ]
  },
  bugs: [{ ref: "P0950#w2" }, { ref: "P0950#w3" }, { ref: "P0950#w4" }],
  whatIf: [
    { q: "What if every edge has weight 0 or 1?", a: "A plain queue no longer processes vertices in distance order. Use 0-1 BFS: a deque where a vertex reached by a 0-weight edge goes to the front and one reached by a 1-weight edge to the back, still O(V + E) (M20)." },
    { q: "What if edges have different positive weights?", a: "Use Dijkstra: a PriorityQueue keyed by the distance found so far, skipping stale entries, O((V + E) log V). BFS would report the fewest edges, not the cheapest route." },
    { q: "What if the simulation covers 10¹² minutes but only 10⁵ events happen?", a: "Do not step minute by minute. Keep the events sorted, or in a PriorityQueue by time, and jump from one event to the next; the cost then depends on the number of events." },
    { q: "What if the graph is too large to store, such as all states of a puzzle?", a: "Generate neighbours on the fly and keep only the visited set (a HashSet of encoded states) and the queue; BFS over states is M18's topic." }
  ],
  contrast: {
    pattern: "dijkstra",
    text: `<p><b>BFS or Dijkstra?</b> Both take the "closest" waiting vertex next. BFS can use a plain queue because, when every edge costs the same, the order of discovery is the order of distance. When costs differ, a vertex discovered early can still be reached more cheaply later, so the queue order is wrong and a priority queue keyed by cost is needed. Cue: "minimum number of moves" means BFS; "minimum total cost / time / fare" with different edge costs means Dijkstra; weights of only 0 and 1 mean a deque.</p>`
  }
};
