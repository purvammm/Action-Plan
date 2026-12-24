export default {
  id: "RS24",
  source: "Rail Saathi original",
  site: "original",
  title: "Cheapest Hops",
  difficulty: "Medium",
  tier: 4,
  minutes: 30,
  patterns: ["dp-optimisation", "monotonic-deque"],
  module: "m23",

  statement: `<p>Rail Saathi runs a parcel shuttle along a branch line whose stations are numbered 0 to n − 1. Every station where the shuttle halts charges a halt fee in rupees; some stations pay the shuttle instead, because it collects their parcels, and their fee is negative (a rebate). The shuttle starts at station 0, must finish at station n − 1, only moves forward, and covers at most k stations in one hop: from station i it can go straight to any of stations i + 1, …, i + k. It pays the fee of every station where it halts, including the first and the last.</p>
<p><b>Input.</b> An array <code>fees</code>, where <code>fees[i]</code> is the fee of station i, and the longest hop <code>k</code>.</p>
<p><b>Output.</b> The smallest possible total of the fees paid on a trip from station 0 to station n − 1. With a single station the trip is just station 0, and the total is its fee.</p>
<p><b>Constraints.</b> 1 ≤ n = <code>fees.length</code> ≤ 10⁵ · 1 ≤ <code>k</code> ≤ 10⁵ (k may be larger than n) · −10⁶ ≤ <code>fees[i]</code> ≤ 10⁶</p>
<p><b>Method.</b> <code>public long cheapestHops(int[] fees, int k)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "fees = [2, 6, -1, 8, 4, 3], k = 2", output: "8", explain: `<p>Halt at stations 0, 2, 4 and 5: 2 − 1 + 4 + 3 = 8. Every hop is at most 2 stations. The rebate at station 2 is worth taking, and from there station 4 (fee 4) is cheaper than station 3 (fee 8), with the end one hop away.</p>` },
    { input: "fees = [0, -5, -10, 0], k = 2", output: "-15", explain: `<p>Station 3 can be reached from station 0 in two hops through station 2 alone, but halting at station 1 as well costs nothing extra in hops and earns another rebate: 0 − 5 − 10 + 0 = −15. An extra halt with a negative fee always helps, because splitting a hop never breaks the k-station rule.</p>` },
    { input: "fees = [7], k = 1", output: "7", explain: `<p>With one station, the start is the end: the shuttle halts there once and pays 7.</p>` }
  ],

  contract: `<p>Choose a set of halts that contains station 0 and station n − 1, in which consecutive halts are at most k stations apart, and minimise the sum of their fees. Fees may be negative, so the total may be negative too. Return the minimum as a <code>long</code>.</p>`,
  clarify: [
    { q: "Must the shuttle halt at both ends?", a: "Yes. It pays the fee of station 0 and of station n − 1 in every trip; with n = 1 they are the same station and its fee is paid once." },
    { q: "What does a negative fee mean, and should every rebate be taken?", a: "A negative fee is a rebate paid to the shuttle. Halting at an extra station only splits a hop into two shorter ones, so it never breaks the rule, which means every rebate is worth taking. The hard part is choosing the stations with positive fees that bridge the gaps." },
    { q: "Can k be larger than the line?", a: "Yes, up to 10⁵ whatever n is. Then the shuttle can hop from station 0 straight to the end." },
    { q: "Can the total overflow an int?", a: "Yes. Up to 10⁵ halts of up to 10⁶ rupees each gives 10¹¹, far beyond 2³¹ − 1, so the totals and the answer are long." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · 1 ≤ k ≤ 10⁵ · −10⁶ ≤ fees[i] ≤ 10⁶ · the answer needs a <code>long</code></p>`,
  target: `<p>For every station, the cheapest way to reach it comes from one of the k stations before it. Scanning all of them costs O(n·k), which is 5·10⁹ steps when n = k = 10⁵: far too slow. The target is O(n): each station must find the cheapest of the previous k in amortised O(1), which is a sliding-window minimum.</p>`,
  handExample: {
    input: "fees = [5, 9, 2, 7, -4, 6, 1], k = 3",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>Take the rebate at station 4: it is 4 stations from the start, so one more halt is needed in between, and station 2 (fee 2) is the cheapest within range. From station 4 the end is 2 stations away, so no further halt is needed. The total is 5 + 2 − 4 + 1 = 4.</p>`
  },
  six: {
    contract: "Halts include stations 0 and n − 1, consecutive halts at most k apart; minimise the sum of the halt fees (which may be negative).",
    constraints: "n, k ≤ 10⁵ and |fee| ≤ 10⁶ (total up to 10¹¹, a long): O(n) or O(n log n).",
    example: "[2, 6, −1, 8, 4, 3], k = 2 → 8 (halts at 0, 2, 4 and 5).",
    brute: "best[i] = fees[i] + min of best[j] over the k stations before i: O(n·k).",
    bottleneck: "Each step takes the minimum of a window of k values that slides by one station; rescanning the window repeats almost all the work of the previous step.",
    invariant: "The deque holds indices from the last k stations with increasing best values, so its front is the cheapest. It breaks if the front is removed one station too early or too late."
  },
  hints: {
    h1: `<p>Before optimising anything, write the plain DP: what is the cheapest total of a trip that halts at station i, in terms of earlier stations?</p>`,
    h2: `<p>best[i] = fees[i] + the minimum of best[j] for j from i − k to i − 1. That minimum is over a window of k values that moves one station to the right each step. Which earlier stations can never be the minimum again once a later, cheaper one has appeared?</p>`,
    idea: `<p>Keep an <code>ArrayDeque</code> of station indices whose best values increase from front to back. For each i: drop the front while it is more than k stations back, set <code>best[i] = best[front] + fees[i]</code>, drop from the back every index whose best is at least best[i], then add i. The answer is best[n − 1].</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>best[i] is the cheapest total of the fees on a trip that starts at station 0, halts at station i, and has every hop at most k stations long. The answer is best[n − 1].</p>` },
    { label: "The transition, the base case and the order", html: `<p>The halt before i is one of the stations i − k, …, i − 1 (those that exist), so <code>best[i] = fees[i] + min(best[j])</code> over that range. The base case is <code>best[0] = fees[0]</code>. Every best[i] reads only earlier stations, so fill i = 1, 2, …, n − 1 from left to right. This is correct already, but the minimum costs k steps for each station.</p>` },
    { label: "See the sliding window", html: `<p>The range for station i + 1 is the range for station i shifted one place to the right: one index leaves at the front and one arrives at the back. A minimum over a window that slides is a monotonic-deque problem, exactly as in Sliding Window Maximum, but with the DP's own values.</p>` },
    { label: "Keep a deque of useful stations", html: `<p>An earlier station j is useless once a later station i has best[i] ≤ best[j]: i stays in range longer and is never worse. So keep the indices in the deque with <b>increasing</b> best values from front to back. For each i: drop the front while <code>window.peekFirst() &lt; i - k</code>; read the front, the cheapest station in range, to set best[i]; drop from the back while <code>best[back] &gt;= best[i]</code>; then add i at the back.</p>` },
    { label: "Why not a shortest-path algorithm", html: `<p>The stations and hops form a graph, so Dijkstra looks natural, but it assumes that costs never go down along a path, and rebates break that: a station taken out of the heap as final can still be reached more cheaply through a later rebate. The graph only has forward edges, so the plain left-to-right order is already a correct order for the DP, with no heap needed.</p>` }
  ],
  correctness: `<p><b>The recurrence.</b> In a valid trip that halts at i (with i &gt; 0), the previous halt j satisfies i − k ≤ j ≤ i − 1, and the part of the trip up to j is itself a valid trip to j. Its cost is at least best[j], so best[i] ≥ fees[i] + min best[j]. Extending a cheapest trip to the minimising j by one hop reaches that value. With best[0] = fees[0], induction over i shows that every best[i] is right.</p>
<p><b>The deque invariant.</b> Before station i is computed, the deque holds, from front to back, indices in increasing order with strictly increasing best values, and every index j in [i − k, i − 1] that is missing from it has been removed because some later index in the range has a best value at most best[j].</p>
<p><b>Maintenance.</b> Removing indices below i − k from the front leaves only stations in range. The minimum over the range is attained by a station that is still in the deque, because a removed one is dominated by a later one that is still in range, and the front is the smallest of those, since values increase towards the back. After best[i] is set, every back index with best ≥ best[i] is dominated by i for all future windows, which contain i whenever they contain the older index, so removing it keeps the invariant, and adding i keeps the values increasing.</p>
<p><b>Termination.</b> After station n − 1 the array holds every best value, and best[n − 1] is the answer.</p>`,
  complexity: `<p><b>Time.</b> Every index enters the deque once and leaves it at most once, from the front or from the back, so all the <code>while</code> loops together run at most 2n times: O(n) in total, amortised O(1) per station. <code>ArrayDeque</code>'s <code>addLast</code>, <code>pollFirst</code>, <code>pollLast</code> and <code>peek</code> are O(1); the boxing of <code>Integer</code> indices costs a small constant. The plain DP is O(n·k), up to 5·10⁹ steps.</p>
<p><b>Space.</b> The <code>long[] best</code> of n values and a deque of at most min(n, k + 1) indices: O(n).</p>`,
  traceNote: `<p>Each row shows the deque just before station i is computed, as "station: best", with the cheapest first. Watch station 2: its rebate makes its best value smaller than everything before it, so the stations behind it are dropped from the back, and station 2 becomes the front for the next two stations. With k = 2 it leaves the window at station 5, which hops from station 4.</p>`,
  wrong: [
    {
      id: "w1", label: "Scanning all k earlier stations", defect: "too-slow",
      code: "class Solution {\n    public long cheapestHops(int[] fees, int k) {\n        int n = fees.length;\n        long[] best = new long[n];\n        best[0] = fees[0];\n        for (int i = 1; i < n; i++) {\n            long cheapest = Long.MAX_VALUE;\n            for (int j = Math.max(0, i - k); j < i; j++) cheapest = Math.min(cheapest, best[j]);   // all k predecessors\n            best[i] = cheapest + fees[i];\n        }\n        return best[n - 1];\n    }\n}\n",
      why: `<p>This is the plain DP, and it is correct: it is the version to write first and the one to test the deque against. But each station rescans up to k earlier values: on the second performance test, n = k = 10⁵, that is about n²/2 = 5·10⁹ steps, several times the limit even though the JIT compiles the inner loop into fast machine code. Consecutive windows share k − 1 of their k values, and the deque reuses that work instead of rescanning it.</p>`,
      perf: 2
    },
    {
      id: "w2", label: "Hopping to the cheapest station in reach", defect: "greedy",
      code: "class Solution {\n    public long cheapestHops(int[] fees, int k) {\n        int n = fees.length, at = 0;\n        long total = fees[0];\n        while (at < n - 1) {\n            if (at + k >= n - 1) { total += fees[n - 1]; break; }   // the end is in reach: go there\n            int next = at + 1;\n            for (int j = at + 2; j <= at + k; j++) if (fees[j] < fees[next]) next = j;   // the cheapest halt in reach\n            total += fees[next];\n            at = next;\n        }\n        return total;\n    }\n}\n",
      why: `<p>The cheapest station in reach may be a short hop away, and stopping there can cost an extra halt that a longer hop would have avoided. For [0, 1, 2, 9, 0] with k = 2, the greedy halts at station 1 (fee 1) because it is cheaper than station 2 (fee 2), then must halt at station 2 anyway to avoid the 9: 3 in total. Going straight to station 2 gives 2. Each choice changes which stations can be reached next, so the decision needs the DP.</p>`,
      test: { a: [[0, 1, 2, 9, 0], 2], e: 2 }, stress: true
    },
    {
      id: "w3", label: "Dijkstra on the halt fees", defect: "wrong-technique",
      code: "import java.util.*;\n\nclass Solution {\n    public long cheapestHops(int[] fees, int k) {\n        int n = fees.length;\n        long[] dist = new long[n];\n        Arrays.fill(dist, Long.MAX_VALUE);\n        dist[0] = fees[0];\n        PriorityQueue<long[]> heap = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));\n        heap.add(new long[]{dist[0], 0});\n        boolean[] done = new boolean[n];\n        while (!heap.isEmpty()) {\n            int i = (int) heap.poll()[1];\n            if (done[i]) continue;\n            done[i] = true;                                     // final when taken out: needs fees >= 0\n            if (i == n - 1) return dist[i];\n            for (int j = i + 1; j <= Math.min(n - 1, i + k); j++)\n                if (!done[j] && dist[i] + fees[j] < dist[j]) {\n                    dist[j] = dist[i] + fees[j];\n                    heap.add(new long[]{dist[j], j});\n                }\n        }\n        return dist[n - 1];\n    }\n}\n",
      why: `<p>Dijkstra may treat a vertex as final when it leaves the heap only because no later edge can make a path cheaper, and rebates are exactly such edges. For [0, −5, −10, 0] with k = 2, station 2 (−10, reached directly) leaves the heap before station 1 (−5), so the end is fixed at −10 through station 2 alone, and the cheaper trip 0 → 1 → 2 → 3 with −15 is never considered. Because hops only go forward, the left-to-right DP needs no heap at all.</p>`,
      test: { a: [[0, -5, -10, 0], 2], e: -15 }
    },
    {
      id: "w4", label: "Dropping the station exactly k back", defect: "off-by-one",
      find: "while (window.peekFirst() < i - k) window.pollFirst();",
      replace: "while (window.peekFirst() <= i - k) window.pollFirst();",
      why: `<p>A hop of exactly k stations is allowed, so station i − k is still in range for station i. With <code>&lt;=</code> it is removed one step early, and the shuttle can only make hops of k − 1. For [0, 5, 0] with k = 2, the direct hop from station 0 to station 2 is lost and the answer becomes 5 instead of 0. Say which indices belong to the window, here [i − k, i − 1], before writing the comparison.</p>`,
      test: { a: [[0, 5, 0], 2], e: 0 }
    }
  ],
  variations: [
    `<p><b>Jump Game VI (LeetCode 1696):</b> the same recurrence with a maximum of scores instead of a minimum of fees, so the deque keeps decreasing values. It is the LeetCode form of this problem.</p>`,
    `<p><b>Constrained Subsequence Sum (LeetCode 1425):</b> choose a subsequence with gaps of at most k, starting and ending anywhere, to maximise its sum: dp[i] = nums[i] + max(0, max of the last k dp values), with the same deque.</p>`,
    `<p><b>Shortest Subarray with Sum at Least K (LeetCode 862):</b> a monotonic deque over prefix sums, with indices removed from the front when they have served their purpose rather than when they fall out of a fixed window.</p>`,
    `<p><b>A cost per hop:</b> if a hop of length h also cost h², the window minimum no longer works, because the best previous station depends on i through the hop cost. That is the territory of the convex-hull trick, as in Frog 3 (AtCoder DP Contest Z).</p>`
  ],
  explain: `<p>"I started with the plain DP: best of i is the cheapest trip that halts at station i, and it's the fee of i plus the minimum best over the k stations before it, with best of zero equal to the first fee. That's O(n times k), five billion steps at the limit, so I need the window minimum faster. The window slides by one each time, so I keep a deque of station indices with increasing best values. For each station, I drop the front while it's more than k back, the front is then the cheapest in reach, I compute best of i, then drop from the back every station that's no cheaper than i, since i stays in range longer, and push i. Each index enters and leaves once, so it's O(n). I didn't use Dijkstra, because rebates are negative costs, and the forward-only hops already give a correct order. Totals reach ten to the eleven, so I use long. I'd test one station, k equal to one, k larger than n, and a hop of exactly k."</p>`,
  followups: [
    { q: "How would you list the stations where the shuttle halts?", a: "Store, for each i, the station the deque's front gave (the predecessor). Walk back from n − 1 along the predecessors to 0 and reverse the list." },
    { q: "What if the shuttle could also hop backwards?", a: "Then the hops form a graph with cycles and negative costs, the left-to-right order is gone, and a negative cycle (two rebate stations that can reach each other) would make the cost unbounded. You would need Bellman–Ford with cycle detection, or a rule that each station is visited at most once." }
  ],
  insight: {
    trigger: "A 1-D DP whose transition takes the minimum or maximum over the previous k states.",
    technique: "A monotonic deque of indices over the DP values: drop out-of-range indices at the front, dominated ones at the back.",
    invariant: "The deque holds indices from the last k stations with increasing best values, so its front is the cheapest in reach.",
    trap: "The O(n·k) scan, a greedy hop to the cheapest station, Dijkstra with negative fees, and the window boundary off by one."
  },
  related: ["P0239", "P0862", "P1438", "ATDPZ", "P0045"]
};
