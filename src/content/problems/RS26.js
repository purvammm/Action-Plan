export default {
  id: "RS26",
  source: "Rail Saathi original",
  site: "original",
  title: "Express Stops",
  difficulty: "Hard",
  tier: 1,
  minutes: 30,
  patterns: ["dp-1d", "dp-optimisation"],
  module: "m23",

  statement: `<p>Rail Saathi is planning a new express on a line whose stations are numbered 0 to n − 1. Each station has a demand: the number of passengers who would use the express there each day if it stopped. The express must stop at station 0 and at station n − 1, may make at most m stops in all (both ends included), and must never run past too many stations without a stop: two consecutive stops may be at most d stations apart. The planners want the stops that serve the most demand.</p>
<p><b>Input.</b> An array <code>demand</code>, where <code>demand[i]</code> is the demand at station i, the largest number of stops <code>m</code>, and the largest distance <code>d</code> between consecutive stops, counted in stations.</p>
<p><b>Output.</b> The largest total demand of the stations where the express stops, over all plans that follow the rules, or −1 if no plan does. With a single station, the first and the last stop are the same stop.</p>
<p><b>Constraints.</b> 1 ≤ n = <code>demand.length</code> ≤ 300 · 1 ≤ <code>m</code> ≤ n · 1 ≤ <code>d</code> ≤ 300 · 0 ≤ <code>demand[i]</code> ≤ 10⁶</p>
<p><b>Method.</b> <code>public int maxDemand(int[] demand, int m, int d)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "demand = [2, 9, 4, 1, 8, 3, 5], m = 4, d = 3", output: "24", explain: `<p>Stop at stations 0, 1, 4 and 6: the gaps are 1, 3 and 2 stations, and the demand is 2 + 9 + 8 + 5 = 24. With four stops, no other plan does better; for example 0, 2, 4, 6 serves 19.</p>` },
    { input: "demand = [4, 1, 1, 1, 4], m = 2, d = 3", output: "-1", explain: `<p>Two stops can only be the two ends, 4 stations apart, which is more than d = 3, so no plan follows the rules.</p>` },
    { input: "demand = [7], m = 1, d = 1", output: "7", explain: `<p>With one station the express stops once, and that stop is both the first and the last.</p>` }
  ],

  contract: `<p>Choose a set of stops that contains station 0 and station n − 1, has at most m stations, and in which consecutive stops are at most d stations apart. Return the largest possible sum of the demand at the chosen stations, or −1 if no such set exists. Demands are never negative.</p>`,
  clarify: [
    { q: "Do the two ends count towards the m stops?", a: "Yes. A plan with m = 2 can only stop at station 0 and station n − 1." },
    { q: "Does \"at most d stations apart\" include a gap of exactly d?", a: "Yes. Stops at stations i and i + d are allowed; i and i + d + 1 are not." },
    { q: "What if n = 1?", a: "Then station 0 is also station n − 1, and the express stops there once. The answer is demand[0], since m is at least 1." },
    { q: "How is \"impossible\" told apart from \"no demand\"?", a: "Impossible returns −1. A plan that exists but serves nobody, with all demands 0, returns 0." },
    { q: "Can the total overflow an int?", a: "No. At most 300 stops of at most 10⁶ passengers is 3·10⁸, below 2³¹ − 1." }
  ],
  constraints: `<p>1 ≤ n ≤ 300 · 1 ≤ m ≤ n · 1 ≤ d ≤ 300 · 0 ≤ demand[i] ≤ 10⁶</p>`,
  target: `<p>There are up to 2²⁹⁸ sets of intermediate stops, so listing them is hopeless. n, m and d are all at most 300, so a method that spends O(n · m · d) ≈ 2.7·10⁷ simple steps runs in well under a second; there is no need to go lower.</p>`,
  handExample: {
    input: "demand = [0, 5, 0, 5, 0], m = 4, d = 2",
    answer: "10",
    accept: ["10", "ten"],
    explain: `<p>Stop at stations 0, 1, 3 and 4: the gaps are 1, 2 and 1, and the busy stations 1 and 3 give 5 + 5 = 10. Starting from the stops that cover the line with the fewest stops, 0, 2 and 4, leaves room for only one busy station, 5. The stop that bridges the middle should itself be a busy one.</p>`
  },
  six: {
    contract: "Stops include both ends, at most m of them, consecutive stops at most d apart; maximise the total demand at the stops, or −1 if impossible.",
    constraints: "n, m, d ≤ 300 and demand ≤ 10⁶ (total ≤ 3·10⁸, an int): O(n · m · d) ≈ 2.7·10⁷ steps.",
    example: "[0, 5, 0, 5, 0], m = 4, d = 2 → 10 (stops 0, 1, 3, 4).",
    brute: "Try every set of intermediate stops and check the count and the gaps: 2ⁿ⁻² sets.",
    bottleneck: "Plans that have used the same number of stops and stopped last at the same station have the same possible futures; only (stops used, last station) matters.",
    invariant: "best[j][i] is the most demand of a plan from station 0 with exactly j stops, the j-th at station i; best[j][i] = demand[i] + max best[j − 1][p] over p in [i − d, i − 1]. It breaks if the number of stops is left out of the state."
  },
  hints: {
    h1: `<p>Build a plan from left to right, one stop at a time. To know where the next stop may go and whether the plan can still be finished, what do you have to remember about the stops chosen so far?</p>`,
    h2: `<p>Two facts are enough: the station of the latest stop, and how many stops have been used. Let best[j][i] be the most demand of a valid partial plan that starts at station 0 and makes its j-th stop at station i. Where can its previous stop be?</p>`,
    idea: `<p>best[1][0] = demand[0]. For j = 2 to m: <code>best[j][i] = demand[i] + max(best[j − 1][p])</code> over p from i − d to i − 1, skipping states that no plan reaches. The answer is the largest best[j][n − 1] over all j ≤ m, or −1. Each round reads only the previous one, so two arrays are enough.</p>`
  },
  steps: [
    { label: "Find what the state must remember", html: `<p>Demands are never negative, so without the stop limit the best plan would stop everywhere. The limit m is what makes the problem hard, so the state must carry the number of stops used. The gap rule only looks at the previous stop, so the state also needs the station of the latest stop, and nothing else: how the plan got there does not change its future.</p>` },
    { label: "The state, in words", html: `<p>best[j][i] is the most demand served by a partial plan that starts at station 0, uses exactly j stops, and makes its j-th stop at station i. A state that no plan reaches is marked <code>NONE = -1</code>; since every real total is at least 0, the sentinel cannot be confused with one.</p>` },
    { label: "The transition", html: `<p>The (j − 1)-th stop of such a plan is at some station p with i − d ≤ p ≤ i − 1, so <code>best[j][i] = demand[i] + max over p of best[j − 1][p]</code>, taken over reachable states only; if none is reachable, best[j][i] stays <code>NONE</code>.</p>` },
    { label: "The base cases", html: `<p>One stop means station 0: best[1][0] = demand[0], and best[1][i] = <code>NONE</code> for every other i. When n = 1 that single stop is also the last stop, so return demand[0] at once; checking this first avoids counting station 0 twice.</p>` },
    { label: "The evaluation order and the answer", html: `<p>Round j reads only round j − 1, so compute the rounds j = 2, 3, …, m in order, with two arrays that swap after each round. Any round may finish the line, so the answer is the largest best[j][n − 1] over all j ≤ m, and −1 if none of them is reachable. The trace shows each round of the first example.</p>` },
    { label: "Optimise only if you must", html: `<p>The three nested loops cost m · n · d ≤ 2.7·10⁷ steps, fast enough for n ≤ 300. If n grew to 10⁵, the inner maximum over the window [i − d, i − 1] slides by one station as i grows, so a monotonic deque per round would remove the factor d, the same trick as in Cheapest Hops.</p>` }
  ],
  correctness: `<p><b>Optimal substructure.</b> Take a valid partial plan with exactly j ≥ 2 stops whose last stop is station i, and let p be its previous stop. Its first j − 1 stops form a valid partial plan with j − 1 stops ending at p, and i − d ≤ p ≤ i − 1. Its total is that plan's total plus demand[i]. Replacing the first part by the best partial plan for (j − 1, p) keeps every rule satisfied, because the rules for the stop at i depend only on p and on the count, so the best plan for (j, i) extends a best plan for some (j − 1, p). That is the recurrence.</p>
<p><b>Induction on j.</b> Round 1 is right: only station 0 can be the first stop. If round j − 1 is right, the recurrence computes the best over all valid previous stops, so round j is right; an unreachable state stays <code>NONE</code> exactly when no p in the window is reachable.</p>
<p><b>The answer.</b> A complete plan is a partial plan whose last stop is station n − 1, with some number of stops j between 2 and m (or the single stop when n = 1). Taking the maximum of best[j][n − 1] over those j covers every complete plan, and −1 remains exactly when there is none.</p>
<p><b>Why the fewest-stops greedy is not enough.</b> Jumping d stations at a time finds the fewest stops that cover the line, but it fixes where the bridging stops go. In [0, 5, 0, 5, 0] with m = 4 and d = 2, the jumps choose station 2 to bridge the line, and the one spare stop can then add only 5; bridging with the busy stations 1 and 3 serves 10.</p>`,
  complexity: `<p><b>Time.</b> m − 1 rounds; in each, every station i looks at up to d earlier stations: O(m · n · d), at most 300 · 300 · 300 = 2.7·10⁷ comparisons, plus an O(n) <code>Arrays.fill</code> per round.</p>
<p><b>Space.</b> Two <code>int</code> arrays of n entries: O(n). A full (m + 1) × n table would be 9·10⁴ ints, still small, and it is what you would keep to list the chosen stops.</p>`,
  traceNote: `<p>Each row is one round: for every station, the most demand of a plan with exactly j stops whose latest stop is that station, with "–" where no plan exists. With d = 3, two stops reach only stations 1 to 3, so the last station first becomes reachable in round 3, and round 4 improves it by stopping at the busy stations 1 and 4.</p>`,
  wrong: [
    {
      id: "w1", label: "Cover the line with the fewest stops, then add the busiest", defect: "greedy",
      code: "import java.util.*;\n\nclass Solution {\n    public int maxDemand(int[] demand, int m, int d) {\n        int n = demand.length;\n        if (n == 1) return demand[0];\n        TreeSet<Integer> stops = new TreeSet<>(List.of(0, n - 1));\n        for (int at = 0; at + d < n - 1; ) {                  // jump as far as allowed each time\n            at += d;\n            stops.add(at);\n        }\n        if (stops.size() > m) return -1;\n        Integer[] order = new Integer[n];\n        for (int i = 0; i < n; i++) order[i] = i;\n        Arrays.sort(order, (a, b) -> Integer.compare(demand[b], demand[a]));   // the busiest stations first\n        for (int s : order) if (stops.size() < m) stops.add(s);               // spend the spare stops on them\n        int total = 0;\n        for (int s : stops) total += demand[s];\n        return total;\n    }\n}\n",
      why: `<p>Jumping d stations at a time is the right greedy for the <i>fewest</i> stops, and adding stops never breaks the gap rule, so the plan it builds is always valid. But it fixes where the bridging stops go before looking at demand. For [0, 5, 0, 5, 0] with m = 4 and d = 2, it bridges at station 2 (demand 0), and its one spare stop adds a 5; bridging at stations 1 and 3 instead covers the line and serves 10. Which stations bridge the gaps is part of the choice, which is why the state needs the latest stop.</p>`,
      test: { a: [[0, 5, 0, 5, 0], 4, 2], e: 10 }, stress: true
    },
    {
      id: "w2", label: "A state without the number of stops", defect: "constraint",
      code: "import java.util.*;\n\nclass Solution {\n    public int maxDemand(int[] demand, int m, int d) {\n        int n = demand.length;\n        int[] best = new int[n];                                // best[i]: the most demand of a plan ending at i\n        Arrays.fill(best, -1);\n        best[0] = demand[0];\n        for (int i = 1; i < n; i++)\n            for (int p = Math.max(0, i - d); p < i; p++)\n                if (best[p] >= 0) best[i] = Math.max(best[i], best[p] + demand[i]);   // the stops are not counted\n        return best[n - 1];\n    }\n}\n",
      why: `<p>This is the natural first DP, and it handles the gap rule correctly, but it never looks at m. With non-negative demands it simply stops wherever it can. For [1, 5, 1] with m = 2 and d = 2 it stops at station 1 as well and returns 7, but two stops only allow the two ends: 2. When a constraint counts something, that count usually has to become part of the state.</p>`,
      test: { a: [[1, 5, 1], 2, 2], e: 2 }
    },
    {
      id: "w3", label: "Gaps of fewer than d stations", defect: "off-by-one",
      find: "for (int p = Math.max(0, i - d); p < i; p++)",
      replace: "for (int p = Math.max(0, i - d + 1); p < i; p++)",
      why: `<p>"At most d stations apart" allows a gap of exactly d, so the previous stop may be station i − d. Starting the window at i − d + 1 forbids it. For [4, 1, 1, 4] with m = 2 and d = 3, the only plan stops at the two ends, exactly 3 stations apart, and this version finds no plan at all and returns −1 instead of 8. Translate the words into an inclusive range first: p in [i − d, i − 1].</p>`,
      test: { a: [[4, 1, 1, 4], 2, 3], e: 8 }
    },
    {
      id: "w4", label: "Searching every plan recursively", defect: "too-slow",
      code: "class Solution {\n    public int maxDemand(int[] demand, int m, int d) {\n        int n = demand.length;\n        if (n == 1) return demand[0];\n        return best(demand, d, 0, m - 1);\n    }\n\n    private int best(int[] demand, int d, int at, int stopsLeft) {   // the most from station at onwards, or -1\n        int n = demand.length;\n        if (at == n - 1) return demand[at];\n        if (stopsLeft == 0) return -1;\n        int most = -1;\n        for (int next = at + 1; next <= Math.min(n - 1, at + d); next++) {\n            int rest = best(demand, d, next, stopsLeft - 1);\n            if (rest >= 0) most = Math.max(most, demand[at] + rest);\n        }\n        return most;\n    }\n}\n",
      why: `<p>The recursion asks the right question, "the best from station <code>at</code> with this many stops left", and it is correct. But it asks it again for every path that reaches the same (at, stopsLeft), and with d = 300 there are astronomically many paths. There are only n · m different questions: caching their answers gives exactly the table above.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Cheapest Hops:</b> the same gap rule without a stop limit, minimising fees that can be negative, on a line of 10⁵ stations: one dimension less, and a monotonic deque for the window.</p>`,
    `<p><b>Exactly m stops:</b> read best[m][n − 1] alone instead of the maximum over all j. With non-negative demands and m ≤ n the two answers agree, because an extra stop never hurts; with negative values they can differ, and the sentinel for "unreachable" must then be separate from every possible total.</p>`,
    `<p><b>Listing the stops:</b> keep the full (m + 1) × n table and, for each state, the previous stop that gave its maximum; walk back from the best (j, n − 1).</p>`,
    `<p><b>Split Array Largest Sum (LeetCode 410):</b> another DP whose state counts the pieces used so far, dp[parts][i]; there the parts are contiguous groups and the objective is a maximum of sums, and binary search on the answer beats the DP.</p>`
  ],
  explain: `<p>"I build a plan from the left, stop by stop. To decide where the next stop can go, I need the latest stop's station, because of the gap rule, and how many stops I've used, because of the limit m. So the state is best of j, i: the most demand of a plan from station zero with exactly j stops, the j-th at station i. Its previous stop is between i minus d and i minus one, so best of j, i is the demand at i plus the best of round j minus one over that window, skipping states no plan reaches; I mark those with minus one, which is safe because demands are never negative. The base case is one stop at station zero, and n equal to one is answered directly. I compute round by round with two arrays, and the answer is the best value at the last station over all rounds up to m, or minus one. That's m times n times d, at most twenty-seven million steps. The fewest-stops greedy fails here, because which stations bridge the gaps matters. I'd test one station, an impossible gap, all-zero demand, and m equal to two."</p>`,
  followups: [
    { q: "How would you print the chosen stops?", a: "Keep every round, not just two, and record for each (j, i) the previous stop p that gave the maximum. Start from the j with the largest best[j][n − 1] and follow the recorded stops back to station 0." },
    { q: "What if n were 10⁵ and d large?", a: "The window maximum over [i − d, i − 1] slides by one station per i, so each round can use a monotonic deque and cost O(n) instead of O(n · d). With m also large, m · n would still be too much, and you would look for more structure in the problem first." }
  ],
  insight: {
    trigger: "Choose positions along a line with a limit on how many you choose and a rule linking consecutive choices.",
    technique: "A DP over (number of choices so far, position of the latest choice), computed round by round with two arrays.",
    invariant: "After round j, served[i] is the best total of a plan with exactly j stops whose latest stop is station i.",
    trap: "The fewest-stops greedy, a state without the stop count, a gap window that excludes exactly d, and the uncached recursion."
  },
  related: ["RS24", "RS22", "P0410", "P0198"]
};
