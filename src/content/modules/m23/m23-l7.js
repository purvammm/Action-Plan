// Lesson 23.7 · Choosing and optimising DP. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m23-l7/. The trace uses the dp/deque-optimised engine, which is the shape of
// the first problem (RS24 Cheapest Hops); the worked examples use other problems (a maximum chain
// with free ends, and charter bookings with binary search) so that the first problem stays a task.

const DQ = [{ i: 4, v: 9 }, { i: 5, v: 4 }, { i: 7, v: 6 }];   // indices and best values kept in the deque
const dequeSvg = () => {
  let s = "";
  const vals = [7, 3, 5, 9, 2, 4, 8, 6];                        // best[0..7], window for i = 8 with k = 4 is [4, 7]
  vals.forEach((v, j) => {
    const inWin = j >= 4 && j <= 7, kept = [4, 5, 7].includes(j);
    s += `<rect class="${kept ? "c-hl" : inWin ? "c-box" : "c-mute"}" x="${30 + j * 62}" y="60" width="54" height="40" rx="6"/><text class="t" x="${57 + j * 62}" y="85" text-anchor="middle">${v}</text><text class="t-s" x="${57 + j * 62}" y="118" text-anchor="middle">j=${j}</text>`;
  });
  s += `<rect class="c-alt" x="526" y="60" width="54" height="40" rx="6"/><text class="t t-b" x="553" y="85" text-anchor="middle">?</text><text class="t-s" x="553" y="118" text-anchor="middle">i=8</text>`;
  s += `<path class="ln" d="M 278 136 L 518 136"/><text class="t-s" x="300" y="156">window [i − k, i − 1] = [4, 7]</text>`;
  return s;
};

export default {
  id: "m23-l7",
  minutes: 60,
  label: "High priority",
  prereqs: ["m11-l5", "m22-l6"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Before optimising a DP, check that DP is the right tool at all: a greedy rule is enough when you can prove it, and a graph search is needed when the states can loop back on each other. Once the DP is right, find its slowest line. If every state takes the best value over a sliding window of earlier states, a monotonic deque hands you that best value in O(1) on average. If every state needs the last compatible earlier state in a sorted order, binary search finds it in O(log n).</p>`,
  analogy: {
    text: `<p>The departures board at a busy station shows only the trains still worth catching. When a later train is announced that reaches Pune sooner than one already on the board, the earlier, slower train can never be the best choice again, so it is taken off. Trains that have already left drop off the top. Whatever is at the top of the board is always the best train you can still catch.</p>`,
    limit: `<p>A real board lists every train. The deque deletes options for good, which is safe only because the window moves one way, so a later and better option stays in the window at least as long as the one it replaces.</p>`
  },
  how: `<p><b>Choosing: DP, greedy or graph search?</b> Ask four questions, in this order. (1) Can you name a state whose answer depends only on "smaller" states, so that some order computes every state after the states it needs? Then a DP fits. (2) Can you prove that one local choice is always safe, with an exchange argument or "greedy stays ahead" (lesson 21.1)? Then a greedy is simpler; and if you cannot, a small counterexample usually exists: "hop to the cheapest station in reach" fails on the halt fees 0, 1, 2, 9, 0 with k = 2 (RS24#w2). (3) Can moves go back and forth, so that states depend on each other in a cycle? Then there is no DP order, and the question is a shortest path: BFS, 0-1 BFS, Dijkstra or Bellman–Ford, chosen by the weights (lesson 20.4). (4) Are there negative weights but no cycles, for example hops that only go forward? Then the states form a DAG, the DP in index order is a shortest-path algorithm, and Dijkstra is wrong: on the fees 0, −5, −10, 0 it settles station 3 too early and reports −10 instead of −15 (RS24#w3).</p>
<p><b>Optimising: find the slowest line.</b> Write the plain DP first and get it right, with a brute force to compare against. Then count: states × the cost of one transition. With n states and a transition that scans k earlier states, the cost is O(n · k), 10¹⁰ for n = k = 10⁵. The optimisations below remove the scan without changing the recurrence, so the plain version stays your test oracle.</p>
<p><b>Monotonic-deque optimisation.</b> It applies to transitions of the form <code>dp[i] = cost(i) + min (or max) of dp[j] for j in [i − k, i − 1]</code>: the window of candidates slides one step to the right as i grows. Keep an <code>ArrayDeque</code> of indices whose dp values are increasing from front to back (for a minimum). Before computing dp[i], drop indices from the front while they are smaller than i − k; the front is then the best candidate. After computing dp[i], drop indices from the back while their dp is no better than dp[i], because i is just as good, newer, and stays in the window longer; then add i. Each index is added once and removed at most once, so the whole pass is O(n), whatever k is. <code>KioskChain.java</code> does the maximum version: on 10⁵ stations with k = 1 000 it reads the window 99 499 500 times in the plain DP and makes 199 997 deque operations in the optimised one, with the same answer. The visualiser traces the minimum version.</p>
<p><b>When the deque does not apply.</b> The candidate's value must not depend on i, apart from a term you can add after taking the best. <code>dp[j] + fees[i]</code> and <code>dp[j] − j + i</code> are fine; <code>dp[j] + (h[i] − h[j])²</code> is not, because which j is best changes with i in a way a deque cannot track. That needs the convex hull trick, in Go deeper. The window's ends must also move only to the right; for arbitrary ranges of j, use a segment tree (M24).</p>
<p><b>Binary-search optimisation.</b> When the items are sorted by a key and each state needs "the last earlier item compatible with this one", the compatible items form a prefix of the sorted order, and binary search finds its end in O(log n) instead of a scan. Weighted interval scheduling (lesson 22.6, LeetCode 1235) sorts bookings by end day and searches for the bookings that end by the current start; the tails array of LIS (lesson 22.5) is the same idea on a different DP. <code>CharterBookings.java</code> takes 198 987 480 scan steps or 257 576 binary-search steps on 20 000 bookings. Get the comparison exactly right: if a booking may start on the day another ends, the test is <code>end ≤ start</code>, and writing <code>&lt;</code> loses a whole chain (P1235#w1).</p>
<p><b>Saving memory.</b> If layer t of a DP reads only layer t − 1, keep two arrays and swap them, as lesson 23.1 did for the LCS table; if a 1-D DP reads only the last k values, a circular buffer of k is enough. Memory, unlike time, rarely needs more than that.</p>`,
  diagrams: [
    {
      id: "choose", title: "DP, greedy or graph search: four questions",
      alt: "A decision list. First: is there a state whose answer depends only on smaller states, in an order with no cycles? If yes, a DP fits. Second: can you prove that one local choice is always safe, by an exchange argument or greedy stays ahead? If yes, use the greedy; if not, look for a small counterexample, such as hopping to the cheapest station in reach, which fails on the fees 0, 1, 2, 9, 0. Third: do states depend on each other in a cycle? Then it is a shortest path: BFS for equal costs, 0-1 BFS for costs 0 and 1, Dijkstra for non-negative costs, Bellman–Ford for negative costs. Fourth: negative costs but only forward moves? Then the states form a DAG and the DP in index order is correct while Dijkstra is not.",
      svg: `<svg viewBox="0 0 640 250" xmlns="http://www.w3.org/2000/svg">
<rect class="c-box" x="20" y="16" width="380" height="46" rx="8"/><text class="t" x="34" y="36">1. A state that depends only on smaller states?</text><text class="t-s" x="34" y="54">an order with no cycles</text>
<rect class="c-hl" x="440" y="16" width="180" height="46" rx="8"/><text class="t t-b" x="530" y="44" text-anchor="middle">DP</text>
<rect class="c-box" x="20" y="74" width="380" height="46" rx="8"/><text class="t" x="34" y="94">2. A proof that one local choice is safe?</text><text class="t-s" x="34" y="112">no proof: find the counterexample (0, 1, 2, 9, 0)</text>
<rect class="c-hl" x="440" y="74" width="180" height="46" rx="8"/><text class="t t-b" x="530" y="102" text-anchor="middle">greedy</text>
<rect class="c-box" x="20" y="132" width="380" height="46" rx="8"/><text class="t" x="34" y="152">3. States that depend on each other in a cycle?</text><text class="t-s" x="34" y="170">BFS, 0-1 BFS, Dijkstra, Bellman–Ford by weight</text>
<rect class="c-hl" x="440" y="132" width="180" height="46" rx="8"/><text class="t t-b" x="530" y="160" text-anchor="middle">shortest path</text>
<rect class="c-box" x="20" y="190" width="380" height="46" rx="8"/><text class="t" x="34" y="210">4. Negative costs, but only forward moves?</text><text class="t-s" x="34" y="228">a DAG: Dijkstra fails (−10 for −15)</text>
<rect class="c-alt" x="440" y="190" width="180" height="46" rx="8"/><text class="t t-b" x="530" y="218" text-anchor="middle">DP in index order</text>
<path class="ar" d="M 402 39 L 436 39"/><path class="ar" d="M 402 97 L 436 97"/><path class="ar" d="M 402 155 L 436 155"/><path class="ar" d="M 402 213 L 436 213"/>
</svg>`
    },
    {
      id: "window", title: "The deque keeps only candidates that can still be best",
      alt: "Values best[0..7] = 7, 3, 5, 9, 2, 4, 8, 6 and the next index i = 8 with k = 4, for a minimum. The window of candidates is j = 4 to 7; indices 0 to 3 are out of reach (they already left from the back when index 4, with the smaller value 2, arrived). Inside the window the deque keeps indices 4, 5 and 7 with values 2, 4 and 6, increasing from front to back; index 6 (value 8) was removed from the back when index 7 (value 6) arrived, because 7 is newer and no worse. The front, index 4 with value 2, is the best candidate for i = 8.",
      svg: `<svg viewBox="0 0 640 214" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="30" y="36">best[j] for a minimum, k = 4, computing i = 8</text>
${dequeSvg()}
<text class="t-s" x="30" y="184">highlighted: the deque [4, 5, 7], values 2, 4, 6 increasing; 6 left when 7 arrived</text>
<text class="t-s" x="30" y="204">shaded: 0 to 3, out of reach; the front, index 4, is the best candidate for i = 8</text>
</svg>`
    }
  ],
  example: {
    title: "A chain with a gap limit using a deque, and charter bookings with binary search",
    tabs: [
      { label: "KioskChain.java", file: "practice/examples/m23-l7/KioskChain.java",
        output: "small line, k = 2: slow 13, fast 13\nn = 100000, k = 1000: slow 25233085, fast 25233085, same: true\nwindow reads 99499500 against deque operations 199997\n" },
      { label: "CharterBookings.java", file: "practice/examples/m23-l7/CharterBookings.java",
        output: "one week: 150\n20000 bookings: scan 9699023, binary search 9699023, same: true\nsteps: scan 198987480, binary search 257576\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 File.java</code>. <code>KioskChain</code> allows a chain to start anywhere (the <code>max(0, …)</code>) and end anywhere (the answer is the best <code>best[i]</code>), so it is a cousin of the first problem, not the same problem; its deque keeps decreasing values because it maximises. The work counters, not timings, show the gap: about 10⁸ window reads against 2 · 10⁵ deque operations. <code>CharterBookings</code> accepts the bookings of days 1–3, 3–6 and 6–9 in the small week (50 + 70 + 30 = 150), because a booking may start on the day the previous one ends.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Kiosk profits along the line are 3, −5, 4, −2, 6, and two consecutive open kiosks may be at most k = 2 stations apart. At least one kiosk opens. What is the best total profit?</p>`,
      answer: "13", accept: ["13"],
      explain: `<p>Open stations 0, 2 and 4: 3 + 4 + 6 = 13, with gaps of exactly 2. In the table, best = [3, −2, 7, 5, 13]: station 2 continues the chain from station 0 (7), and station 4 continues from station 2 (13). <code>KioskChain.java</code> prints <code>slow 13, fast 13</code>.</p>` },
    { type: "choose", q: `<p>Rail Saathi fares along one line: some legs give cashback (negative fares), and every ticket goes forward along the line, at most k stations per leg. You want the cheapest trip from the first station to the last. Which tool is right?</p>`,
      options: [
        { t: "DP in station order: best[i] = fare[i] + min of best over the k stations before it", ok: true, why: "Legs only go forward, so the stations form a DAG and index order is a valid order; negative fares do no harm to a DP." },
        { t: "Dijkstra from the first station", ok: false, why: "Dijkstra's proof needs non-negative weights; with cashback it can settle a station too early (RS24#w3 reports −10 where −15 is possible)." },
        { t: "Greedy: always take the cheapest station in reach", ok: false, why: "A cheap next station can lead to an expensive stretch; RS24#w2 pays 3 where 2 is possible." },
        { t: "BFS on the stations", ok: false, why: "BFS counts legs, not fares; it answers a different question." }
      ] },
    { type: "fixbug", q: `<p>This kiosk chain returns 5 for the profits 5, −9, −9, 4 with k = 3, but opening stations 0 and 3 (a gap of exactly 3) earns 9. Fix the front test.</p>`,
      code: "for (int i = 0; i < n; i++) {\n    while (!window.isEmpty() && window.peekFirst() <= i - k) window.pollFirst();\n    best[i] = p[i] + Math.max(0, window.isEmpty() ? 0 : best[window.peekFirst()]);\n    while (!window.isEmpty() && best[window.peekLast()] <= best[i]) window.pollLast();\n    window.addLast(i);\n    answer = Math.max(answer, best[i]);\n}",
      answer: "while (!window.isEmpty() && window.peekFirst() < i - k) window.pollFirst();",
      accept: ["while (!window.isEmpty() && window.peekFirst() < i - k) window.pollFirst();", "window.peekFirst() < i - k", "< i - k", "while (!window.isEmpty() && window.peekFirst() < i - k)"],
      explain: `<p>The window is j in [i − k, i − 1], so j = i − k is still in reach and must stay; only indices <i>below</i> i − k leave. With <code>&lt;=</code>, station 0 leaves just before station 3 needs it. <code>WindowEdge.java</code> prints <code>k = 3 with &lt;=: 5, with &lt;: 9</code>. RS24#w4 is the same slip in the first problem.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m23-l7/WindowEdge.java", run: true, output: "k = 3 with <=: 5, with <: 9\n" }
  ],
  mistakes: [
    { mistake: `<p>Hopping greedily to the cheapest station in reach.</p>`, fix: `<p>A cheap station can lead into an expensive stretch: on 0, 1, 2, 9, 0 with k = 2 the greedy pays 3 and the DP 2 (RS24#w2). Without a proof, write the DP.</p>` },
    { mistake: `<p>Running Dijkstra when some costs are negative.</p>`, fix: `<p>Dijkstra settles a station before a later, negative leg could improve it (RS24#w3: −10 instead of −15). If moves only go forward, the DP in index order is the correct shortest-path algorithm; with cycles, use Bellman–Ford.</p>` },
    { mistake: `<p>Dropping the candidate that is exactly k stations back.</p>`, fix: `<p>The window is [i − k, i − 1], so the front leaves only when it is below i − k: <code>peekFirst() &lt; i - k</code> (RS24#w4 and <code>WindowEdge.java</code>).</p>` },
    { mistake: `<p>Storing values in the deque instead of indices.</p>`, fix: `<p>With values alone you cannot tell when a candidate has left the window. Store indices and read the values from the dp array.</p>` },
    { mistake: `<p>Writing <code>end &lt; start</code> in the binary search when touching intervals are allowed.</p>`, fix: `<p>A booking that ends on day 2 does not clash with one that starts on day 2, so the compatible ones satisfy <code>end ≤ start</code>; with <code>&lt;</code>, P1235#w1 earns 6 where 11 is possible.</p>` }
  ],
  production: `<p>Sliding-window maximums and minimums run inside monitoring and trading systems: "the highest latency in the last five minutes" or "the lowest price in the last 30 ticks" is a monotonic deque over a stream, O(1) per event, which is why such dashboards can update on every request. DP optimisations show up in text and speech systems: TeX chooses line breaks for a whole paragraph with the Knuth–Plass dynamic programme, and keeps it fast by discarding break points that can no longer be useful, the same "dominated candidates leave" idea as the deque; speech recognisers and genome aligners run Viterbi and alignment DPs with a beam or a band, keeping only the few states that can still win. Database and compiler optimisers use DP when the state space is small and switch to heuristics when it is not, which is the "choosing" half of this lesson in industrial form. For Rail Saathi, the cheapest-hops planner with the deque handles 10⁵ stations and hops of up to 5 · 10⁴ in about 11 ms in the recorded run of the first problem, while the plain scan needs about 5 · 10⁹ window reads there and fails the 500 ms limit.</p>`,
  deeper: `<p><b>Convex hull trick.</b> When the transition is <code>dp[i] = min over j of (m_j · x_i + c_j)</code>, each earlier state j is a line with slope m_j and intercept c_j, and dp[i] is the lowest line at x_i. AtCoder DP Contest Z (Frog 3) has <code>dp[i] = min over j &lt; i of dp[j] + (h_i − h_j)² + C</code>; expanding the square gives the line <code>−2h_j · x + (dp[j] + h_j²)</code> evaluated at x = h_i, plus <code>h_i² + C</code>. If slopes arrive in sorted order and queries too, a deque of lines gives O(n); otherwise a Li Chao tree gives O(n log n).</p>
<p><b>Divide-and-conquer optimisation.</b> For layered DPs <code>dp[t][i] = min over j &lt; i of dp[t − 1][j] + C(j, i)</code> where the best j never decreases as i grows (true when C satisfies the quadrangle inequality), compute the middle i of a range by scanning its allowed j's, then recurse on the two halves with the j-range cut at the best j. Each layer costs O(n log n) instead of O(n²).</p>
<p><b>Knuth's optimisation.</b> For interval DPs whose best split point is monotone (merging neighbours with a sum cost, lesson 23.3), only splits between <code>opt[i][j − 1]</code> and <code>opt[i + 1][j]</code> are tried, which makes the whole table O(n²) instead of O(n³).</p>
<p><b>Rolling and bounded memory.</b> When dp[i] reads only the last k values, a circular buffer of size k + 1 indexed by <code>i % (k + 1)</code> replaces the array; when it reads only the previous layer, two arrays swap. Both keep the time the same and cut the memory to the window.</p>
<p><b>When to stop.</b> Each of these tricks needs a condition (a sliding window, sorted slopes, a monotone best split). Prove the condition, or test the optimised version against the plain DP on random inputs, as <code>KioskChain</code> and <code>CharterBookings</code> do, before trusting it.</p>`,
  interview: {
    answer: `<p>"Let me first get the DP right. best[i] is the best total of a chain that ends with a kiosk at station i. The previous kiosk is at most k stations back, or there is none, so best[i] is the profit at i plus the larger of zero and the maximum of best over the k stations before i. The answer is the largest best[i]. That's correct by induction over i, because every chain ending at i is a chain ending at some j in the window, extended by i. Done directly it's O(n times k), ten to the ten for n and k of ten to the five, so I'd speed up the window maximum. The window slides right by one each step, so I keep a deque of indices with decreasing best values: before using it I pop indices from the front that are more than k back; the front is the window's maximum; after computing best[i] I pop from the back every index whose value is no larger, since i is newer and at least as good, and push i. Each index goes in and out once, so it's O(n) time and O(k) extra memory. I'd test k = 1, k bigger than n, all negative profits, and compare with the plain O(n k) version on random arrays."</p>`,
    followups: [
      { q: "Why not use a priority queue for the window maximum?", a: "A heap with lazy deletion works in O(n log n): push every index and pop the top while it's out of the window. The deque is O(n) and simpler once you see that older, smaller values can never become the maximum again." },
      { q: "What if the cost of a hop also depended on its length, say (i − j)²?", a: "Then the best j changes with i in a non-separable way and the deque no longer applies. Expanding the square gives lines in j evaluated at i, so the convex hull trick or a Li Chao tree brings it to O(n) or O(n log n)." }
    ]
  },
  recall: {
    line: "Choose first (a DP order? a greedy proof? cycles mean shortest paths), then optimise the slowest line: a monotonic deque for sliding-window min or max, binary search for the last compatible item.",
    cards: [
      { front: "Which cue points to the monotonic-deque optimisation?", back: "A DP whose transition takes the min or max of dp over the last k states (hop at most k, gap at most k), with n and k large enough that O(n · k) is too slow." },
      { front: "Deque invariant for dp[i] = cost(i) + min dp[i − k..i − 1]?", back: "After trimming the front (indices < i − k), the deque holds indices in [i − k, i − 1] in increasing order with increasing dp values; the front is the minimum. Pop the back while dp[back] ≥ dp[i], then push i." },
      { front: "Cost of the deque optimisation, and why?", back: "O(n) time, O(k) extra memory: each index is pushed once and popped at most once, so all the while loops together run at most 2n times." },
      { front: "DP or Dijkstra when costs can be negative?", back: "If moves only go forward (a DAG), the DP in that order is correct and Dijkstra is not; with cycles and negative costs, Bellman–Ford." },
      { front: "Java pitfalls in deque and binary-search DPs?", back: "Store indices in ArrayDeque<Integer>, not values; the front leaves only when index < i − k; for touching intervals the compatible test is end ≤ start; use long for sums." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Minimum stack and minimum queue (the monotonic deque)", url: "https://cp-algorithms.com/data_structures/stack_queue_modification.html" },
    { title: "CP-Algorithms: Convex hull trick and Li Chao tree", url: "https://cp-algorithms.com/geometry/convex_hull_trick.html" },
    { title: "CP-Algorithms: Divide and conquer DP", url: "https://cp-algorithms.com/dynamic_programming/divide-and-conquer-dp.html" }
  ],
  quick: [
    { type: "single", q: "dp[i] = fees[i] + min(dp[i − k], …, dp[i − 1]) with n = k = 10⁵. What does the plain DP cost, and what does the deque version cost?",
      options: [
        { t: "O(n · k) = 10¹⁰ plain; O(n) with the deque", ok: true, why: "The plain DP scans k candidates per station; the deque pushes and pops each index at most once." },
        { t: "O(n log n) plain; O(n) with the deque", ok: false, why: "The plain DP has no logarithm: it scans the whole window for every i." },
        { t: "O(n · k) either way, the deque only saves memory", ok: false, why: "The deque removes the scan; the total work of all its loops is at most 2n." },
        { t: "O(n²) plain; O(n log n) with the deque", ok: false, why: "The deque is linear, not n log n; a heap would be n log n." }
      ] },
    { type: "short", q: "In the deque optimisation with the window [i − k, i − 1], which indices are removed from the front before computing dp[i]? (a condition on the index j)",
      answers: ["j < i - k", "j < i − k", "j <= i - k - 1", "index < i - k", "less than i - k", "below i - k"], why: "Index i − k is still in reach; only indices smaller than it are out of the window (RS24#w4 drops i − k too)." },
    { type: "single", q: "Which transition can NOT use the monotonic deque directly?",
      options: [
        { t: "dp[i] = min over j < i of dp[j] + (h[i] − h[j])²", ok: true, why: "The cost couples i and j, so the best j is not simply the smallest dp[j]; that needs the convex hull trick." },
        { t: "dp[i] = a[i] + min of dp[j] for j in [i − k, i − 1]", ok: false, why: "That is exactly the deque's shape: a sliding window and a term that depends on i alone." },
        { t: "dp[i] = max of (dp[j] − j) for j in [i − k, i − 1], plus i", ok: false, why: "dp[j] − j depends only on j, and + i is added after the max, so the deque works on dp[j] − j." },
        { t: "dp[i] = b[i] + max of dp[j] for j in [i − 3, i − 1]", ok: false, why: "A window of three is still a sliding window; the deque works, though a direct scan of three is just as good." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "A DP whose transition takes the min or max over the last k states: \"hop at most k\", \"gap of at most k\", \"within k days\"",
      "n and k up to 10⁵ or more, so the plain DP is O(n · k) and too slow",
      "Items sorted by time, and each needs the last earlier item compatible with it (non-overlapping intervals, chains)",
      "You must decide between a greedy rule, a DP and a shortest-path algorithm for the same statement"
    ],
    not: [
      "Not when the candidates form arbitrary ranges rather than a window that slides one way: a segment tree or sparse table (M24)",
      "Not when the transition cost couples i and j, such as (h[i] − h[j])²: the convex hull trick (Go deeper)",
      "Not when moves can go backwards and states depend on each other in a cycle: shortest paths (M20), not a DP order",
      "Not when an exchange argument proves a greedy rule: the greedy is simpler and faster"
    ]
  },
  idea: "Decide first whether the problem needs a DP, a greedy or a shortest path; then speed up a correct DP by keeping only the candidates that can still win (a monotonic deque) or by searching a sorted order (binary search) instead of scanning.",
  invariant: "// after trimming the front, deque holds indices of [i - k, i - 1] in increasing order with increasing dp values; its front is the window's minimum",
  correctness: `<p><b>The DP itself.</b> Every trip that halts at i (or every chain ending at i) has a previous halt j in [i − k, i − 1], or none, and its total is the cost at i plus the best total of a trip ending at j. Taking the best j gives dp[i] (optimal substructure, induction on i). The optimisation does not change this recurrence; it only finds the best j faster.</p>
<p><b>The deque keeps every candidate that can still win (loop invariant).</b> <i>Initialisation:</i> before i = 1 the deque is [0], the only candidate. <i>Maintenance:</i> an index j removed from the back had dp[j] ≥ dp[i] and j &lt; i; for every later i′, if j is still in the window then so is i, and i is at least as good, so j can never be the unique minimum again. Indices removed from the front are below i − k and stay out of reach for every larger i. The indices that remain are in increasing order, and because every new index removes all worse values behind it, their dp values increase from front to back. <i>Termination of each step:</i> after trimming, the front is in the window and no index in the window has a smaller value, so it is the minimum.</p>
<p><b>Binary search.</b> With bookings sorted by end, "ends by this start" is true for a prefix of the sorted list and false afterwards, so the predicate is monotone and binary search finds the boundary exactly (lesson 8.4).</p>
<p><b>Choosing.</b> A DP is correct only along an order with no cycles; a greedy only with a proof; graph search algorithms carry their own conditions (Dijkstra needs non-negative weights). Checking these conditions is the argument for the choice.</p>`,
  cost: `<p><b>Deque.</b> Each index is added once with <code>addLast</code> and removed at most once by <code>pollFirst</code> or <code>pollLast</code>, all O(1) on an <code>ArrayDeque</code>, so the while loops do at most 2n removals in total: O(n) time, O(k) extra memory for the deque plus the dp array. Boxing: <code>ArrayDeque&lt;Integer&gt;</code> stores boxed indices; for 10⁶ stations an <code>int[]</code> used as a circular buffer avoids it. The plain DP is O(n · k): <code>KioskChain</code> counts 99 499 500 window reads for n = 10⁵, k = 10³.</p>
<p><b>Binary search.</b> Sorting O(n log n), then n binary searches of O(log n) each: O(n log n) in total, against O(n²) for the scan (<code>CharterBookings</code>: 257 576 against 198 987 480 steps for 20 000 bookings). <code>Arrays.sort</code> on an <code>int[][]</code> with a comparator is a stable merge sort (TimSort), O(n log n).</p>
<p><b>The tricks in Go deeper.</b> Convex hull trick O(n) or O(n log n); divide and conquer O(m · n log n) for m layers; Knuth O(n²) for interval DPs.</p>`,
  template: {
    file: "practice/templates/m23-l7.java",
    varies: `<p>What varies between problems: <b>min or max</b> (the deque keeps increasing or decreasing values), whether a chain may <b>start fresh</b> (the <code>max(0, …)</code>) or must start at index 0, where the <b>answer</b> is (the last index or the best anywhere), the <b>window</b> (k back, or a range that grows), and for binary search the <b>compatibility test</b> (≤ for touching intervals, &lt; for strictly separate ones).</p>`
  },
  trace: {
    widget: "dp", engine: "deque-optimised",
    input: { fees: [6, 1, 8, 3, 2, 9, 4], k: 3 },
    intro: `<p>Seven stations with halt fees 6, 1, 8, 3, 2, 9, 4, and a hop covers at most k = 3 stations. <code>dp[i]</code> is the cheapest total of a trip from station 0 that halts at i. Before each step, predict dp[i] from the front of the deque, and predict which stations leave the front (out of reach) or the back (no cheaper than the newcomer). Watch station 4: its dp equals station 3's, and the older one leaves.</p>`,
    second: { input: { fees: [3, 5, 1, 4, 2], k: 2 }, columns: ["i", "deque", "dp"],
      intro: `<p>Now trace the fees 3, 5, 1, 4, 2 with k = 2 by hand: one row each time the deque or dp changes, with the deque written front first, for example <code>[0, 1]</code>, and the whole dp array. Then check the answer: the cheapest trip halts at stations 0, 2 and 4.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the deque-optimised DP in order and indent it",
    lines: [
      { code: "long[] best = new long[n];", indent: 0 },
      { code: "best[0] = fees[0];", indent: 0 },
      { code: "ArrayDeque<Integer> window = new ArrayDeque<>();", indent: 0 },
      { code: "window.addLast(0);", indent: 0 },
      { code: "for (int i = 1; i < n; i++) {", indent: 0 },
      { code: "while (window.peekFirst() < i - k) window.pollFirst();", indent: 1 },
      { code: "best[i] = best[window.peekFirst()] + fees[i];", indent: 1 },
      { code: "while (!window.isEmpty() && best[window.peekLast()] >= best[i]) window.pollLast();", indent: 1 },
      { code: "window.addLast(i);", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return best[n - 1];", indent: 0 }
    ],
    distractors: [
      { code: "while (window.peekFirst() <= i - k) window.pollFirst();", indent: 1, defect: "off-by-one", why: "Station i − k is still in reach; dropping it loses the hop of exactly k (RS24#w4)." },
      { code: "while (!window.isEmpty() && best[window.peekLast()] <= best[i]) window.pollLast();", indent: 1, defect: "invariant", why: "For a minimum the deque must keep increasing values; removing the smaller ones throws away the best candidates." },
      { code: "window.addLast(fees[i]);", indent: 1, defect: "collection-trap", why: "The deque must hold indices: with values you cannot tell when a station has left the window." }
    ]
  },
  ladder: {
    warmup: ["P0239"],
    core: ["RS24", "P1235"],
    stretch: ["ATDPZ"],
    disguised: ["P0862"],
    deeper: [
      { title: "AtCoder Educational DP Contest Z: Frog 3 (the convex hull trick)", url: "https://atcoder.jp/contests/dp/tasks/dp_z" },
      { title: "CSES 2087 Houses and Schools (divide-and-conquer optimisation)", url: "https://cses.fi/problemset/task/2087" },
      { title: "CSES 2088 Knuth Division (Knuth's optimisation)", url: "https://cses.fi/problemset/task/2088" }
    ]
  },
  bugs: [{ ref: "RS24#w2" }, { ref: "RS24#w3" }, { ref: "RS24#w4" }, { ref: "P1235#w1" }],
  whatIf: [
    { q: "What if the window were not \"the last k stations\" but \"every station whose position is within D kilometres\", with uneven spacing?", a: "Both ends of the window still move only forwards as i grows, so the deque still works: drop the front while its position is more than D behind position[i]. Only the front test changes." },
    { q: "What if each hop also cost (i − j)²?", a: "The best j now depends on i in a coupled way, so a sliding minimum no longer finds it. Expand the square into lines in j and use the convex hull trick or a Li Chao tree: O(n) or O(n log n)." },
    { q: "What if hops could also go backwards?", a: "Then stations depend on each other in cycles and there is no DP order. With non-negative fees, Dijkstra; with negative fees, Bellman–Ford and a negative-cycle check." },
    { q: "What if k were 1?", a: "The window has one candidate, the deque never holds more than one index, and the trip must halt everywhere: the answer is the sum of all fees, computed in O(n) either way." }
  ],
  contrast: {
    pattern: "dijkstra",
    text: `<p><b>DP in index order or Dijkstra?</b> Both compute cheapest totals over hops. Dijkstra is for graphs whose moves can go anywhere, including back, and it needs every cost to be non-negative. A DP in index order needs moves that only go forward, so that every state comes after the states it uses, and then it handles negative costs without trouble and runs in O(n) with the deque instead of O((V + E) log V). The cue is the direction of the moves: "from station i you may go to i + 1 .. i + k" is a DAG, so DP; "trains run both ways" is a graph with cycles, so a shortest-path algorithm chosen by the weights.</p>`
  }
};
