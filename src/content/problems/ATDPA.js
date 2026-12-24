export default {
  id: "ATDPA",
  source: "AtCoder DP Contest A",
  site: "atcoder",
  letter: "A",
  title: "Frog 1",
  url: "https://atcoder.jp/contests/dp/tasks/dp_a",
  difficulty: "Easy",
  tier: 1,
  minutes: 20,
  patterns: ["dp-1d", "io"],
  module: "m22",

  contract: `<p><b>Input:</b> the first line holds N, the number of stones in a row; the second holds their heights h₁ … h_N. <b>Task:</b> a frog sits on stone 1 and wants to reach stone N. From stone i it can jump to stone i + 1 or to stone i + 2, and a jump costs the absolute difference of the two stones' heights. <b>Output:</b> the smallest possible total cost of reaching stone N, on one line. The program is a <code>public class Main</code> that reads standard input and writes standard output, as on the AtCoder judge.</p>`,
  clarify: [
    { q: "Can the frog jump backwards, or more than two stones at once?", a: "No. Only forward, by one or two stones. (Frog 2, in the extra bank, allows up to K stones.)" },
    { q: "Does standing on stone 1 cost anything?", a: "No. Only jumps cost, so with N = 2 the answer is |h₂ − h₁|, and if every height is equal the answer is 0." },
    { q: "Can the total overflow an int?", a: "No. There are at most N − 1 = 99 999 jumps, each costing at most 10⁴ − 1 = 9 999, so the total is below 10⁹, inside an int by about a factor of two." },
    { q: "How much input is there?", a: "Up to 10⁵ heights on one line. Read them with a BufferedReader and a StringTokenizer, which takes tokens from any number of lines." }
  ],
  constraints: `<p>2 ≤ N ≤ 10⁵ · 1 ≤ hᵢ ≤ 10⁴ · time limit 2 s · memory 1024 MiB</p>`,
  target: `<p>The frog's routes are the ways to write N − 1 as a sum of 1s and 2s, about 1.6ᴺ of them, so trying them all is hopeless beyond N ≈ 40. The cheapest way to reach a stone depends only on the cheapest ways to reach the two stones before it, so one pass is enough: O(N), 10⁵ steps. The real cost is reading 10⁵ numbers.</p>`,
  handExample: {
    input: "6\n4 8 3 9 5 6",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>Jump 1 → 3 → 5 → 6: |3 − 4| + |5 − 3| + |6 − 5| = 1 + 2 + 1 = 4. It is the only route that avoids both high stones: landing on stone 2 (height 8) costs 4 by itself, and getting onto and off stone 4 (height 9) costs at least 1 + 3.</p>`
  },
  six: {
    contract: "Stones with heights; jumps of one or two stones forward cost |difference of heights|; the least total cost from stone 1 to stone N.",
    constraints: "N ≤ 10⁵, h ≤ 10⁴: an O(N) DP; the total stays below 10⁹ (int); read with BufferedReader.",
    example: "4 8 3 9 5 6 → 4 (stones 1, 3, 5, 6).",
    brute: "Recurse: the cost from stone i is the cheaper of a jump of one plus the cost from i + 1, and a jump of two plus the cost from i + 2. About 1.6ᴺ calls.",
    bottleneck: "The recursion solves the cost from the same stone again for every route that reaches it; there are only N different stones.",
    invariant: "cost[i] = min(cost[i − 1] + |h[i] − h[i − 1]|, cost[i − 2] + |h[i] − h[i − 2]|), filled left to right. It breaks with a greedy jump to the cheaper next stone, and with targets that start at 0 instead of infinity."
  },
  hints: {
    h1: `<p>Look at the frog's last jump onto stone i. Where can it have come from, and what must be true about the route up to that stone?</p>`,
    h2: `<p>Let cost[i] be the least total cost to reach stone i. The last jump came from stone i − 1 or from stone i − 2, and the route up to there must itself be a cheapest one. Which stones have only one way in?</p>`,
    idea: `<p><code>cost[0] = 0</code>, <code>cost[1] = |h[1] − h[0]|</code>, and for i ≥ 2, <code>cost[i] = min(cost[i − 1] + |h[i] − h[i − 1]|, cost[i − 2] + |h[i] − h[i − 2]|)</code>. Fill it from left to right after reading the heights with a <code>StringTokenizer</code>, and print <code>cost[N − 1]</code>.</p>`
  },
  steps: [
    { label: "Read the input quickly", html: `<p>Wrap <code>System.in</code> in a <code>BufferedReader</code> and take numbers from a <code>StringTokenizer</code> that moves to the next line when the current one runs out. Store the heights in an <code>int[]</code> with stones numbered from 0.</p>` },
    { label: "The state, in words", html: `<p>cost[i] is the least total cost for the frog to get from stone 0 to stone i. The answer is cost[N − 1].</p>` },
    { label: "The transition", html: `<p>The last jump onto stone i came from stone i − 1 or from stone i − 2, and before that the frog followed some route to that stone, which should be the cheapest one. So <code>cost[i] = min(cost[i − 1] + |h[i] − h[i − 1]|, cost[i − 2] + |h[i] − h[i − 2]|)</code>.</p>` },
    { label: "The base cases", html: `<p>cost[0] = 0: the frog starts there. Stone 1 has only one way in, from stone 0, so cost[1] = |h[1] − h[0]|. N ≥ 2 guarantees that stone 1 exists.</p>` },
    { label: "The evaluation order and where the answer is", html: `<p>cost[i] reads only the two entries before it, so fill i = 2, 3, …, N − 1 from left to right. The answer is cost[N − 1], printed once.</p>` },
    { label: "Reduce the space", html: `<p>Only the last two entries are ever read, so two variables would do, as in House Robber. Here the array costs 400 KB, far below the limit, and keeping it makes the route easy to rebuild: walk back from N − 1, stepping to whichever of i − 1 and i − 2 gave the minimum.</p>` }
  ],
  correctness: `<p><b>Optimal substructure.</b> Take a cheapest route to stone i ≥ 2 and remove its last jump. What is left is a route to stone j, where j = i − 1 or j = i − 2, and it must be a cheapest route to j: a cheaper one, followed by the same last jump, would make the route to i cheaper. So the cost of reaching i is cost[j] + |h[i] − h[j]| for one of the two choices of j, and the smaller of the two candidates is achievable. Hence the recurrence.</p>
<p><b>Induction on i.</b> cost[0] = 0 and cost[1] = |h[1] − h[0]| are right, because stone 0 is the start and stone 1 can be reached only by one jump from stone 0. If cost[0..i) are right when stone i is reached, the loop computes cost[i] from two correct values by the recurrence, so it is right too. After the loop, cost[N − 1] is the least total cost.</p>
<p><b>No overflow.</b> A cheapest route uses at most N − 1 jumps of at most 9 999, below 10⁹, and every intermediate value is the cost of a real route, so an <code>int</code> never wraps around.</p>`,
  complexity: `<p><b>Time.</b> Reading N + 1 numbers with a <code>StringTokenizer</code> is O(N). The loop does two <code>Math.abs</code>, two additions and one <code>Math.min</code> per stone: O(N), about 10⁵ steps. Printing one number is O(1).</p>
<p><b>Space.</b> Two <code>int</code> arrays of N entries, about 800 KB: O(N). The plain recursion instead makes about 1.6ᴺ calls and keeps up to N frames on the stack.</p>`,
  wrong: [
    {
      id: "w1", label: "Always taking the cheaper next jump", defect: "greedy",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt();\n        int[] h = new int[n];\n        for (int i = 0; i < n; i++) h[i] = nextInt();\n        int i = 0, total = 0;\n        while (i < n - 1) {                                   // take whichever next jump is cheaper\n            int one = Math.abs(h[i + 1] - h[i]);\n            if (i + 2 < n && Math.abs(h[i + 2] - h[i]) <= one) {\n                total += Math.abs(h[i + 2] - h[i]);\n                i += 2;\n            } else {\n                total += one;\n                i += 1;\n            }\n        }\n        System.out.println(total);\n    }\n}\n",
      why: `<p>A cheap jump can land the frog on a stone that is expensive to leave. For heights 2, 1, 4 the jump onto the 1 costs 1, less than the jump straight to the 4 (cost 2), so the greedy takes it and then pays 3 to reach the 4: 4 in total instead of 2. The DP compares complete routes into each stone instead of single jumps.</p>`,
      testIndex: 3
    },
    {
      id: "w2", label: "Pushing forward into a table of zeros", defect: "invariant",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt();\n        int[] h = new int[n];\n        for (int i = 0; i < n; i++) h[i] = nextInt();\n        int[] cost = new int[n];                              // every entry starts at 0\n        for (int i = 0; i < n - 1; i++) {                     // push from stone i to the next two stones\n            cost[i + 1] = Math.min(cost[i + 1], cost[i] + Math.abs(h[i + 1] - h[i]));\n            if (i + 2 < n) cost[i + 2] = Math.min(cost[i + 2], cost[i] + Math.abs(h[i + 2] - h[i]));\n        }\n        System.out.println(cost[n - 1]);\n    }\n}\n",
      why: `<p>Pushing ("from stone i, improve the two stones ahead") is a fine way to fill the table, but each target must start as "not reached yet", which is +∞, before any minimum is taken. <code>new int[n]</code> fills it with 0, and min(0, anything non-negative) is 0, so every stone looks free and the program prints 0 for every input. Start the targets at a value larger than any real cost (for example <code>Integer.MAX_VALUE / 2</code>), or pull from the two stones behind, as the reference does, where only real values are read.</p>`,
      testIndex: 1
    },
    {
      id: "w3", label: "Plain recursion without memoisation", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n    static int[] h;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    static int cheapestFrom(int i) {                          // the least cost from stone i to the last stone\n        if (i == h.length - 1) return 0;\n        int best = Math.abs(h[i + 1] - h[i]) + cheapestFrom(i + 1);\n        if (i + 2 < h.length) best = Math.min(best, Math.abs(h[i + 2] - h[i]) + cheapestFrom(i + 2));\n        return best;\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt();\n        h = new int[n];\n        for (int i = 0; i < n; i++) h[i] = nextInt();\n        System.out.println(cheapestFrom(0));\n    }\n}\n",
      why: `<p>The recursion is correct and passes every small test. But <code>cheapestFrom(i)</code> runs once for every route that reaches stone i, and the number of routes grows like the Fibonacci numbers, about 1.6ⁱ, so 10⁵ stones never finish. Caching each answer in an array the first time it is computed, or filling the table from left to right, makes it O(N). (A memoised recursion would also be 10⁵ calls deep; the course's judge package runs Java with a 64 MB stack, but a judge's default stack may be much smaller, which is one more reason to fill the table in a loop.)</p>`,
      testIndex: 11
    }
  ],
  variations: [
    `<p><b>Frog 2 (AtCoder DP Contest B):</b> the frog may jump up to K stones ahead, K ≤ 100, so the transition takes the minimum over the last K stones: O(N·K), 10⁷ steps.</p>`,
    `<p><b>Min Cost Climbing Stairs (LeetCode 746):</b> the same one-or-two-steps structure, with the cost on the stair you leave instead of on the height difference.</p>`,
    `<p><b>Climbing Stairs (LeetCode 70):</b> count the routes instead of minimising: <code>ways[i] = ways[i − 1] + ways[i − 2]</code>, the same two neighbours combined with + instead of min.</p>`,
    `<p><b>Frog 3 (AtCoder DP Contest Z):</b> any jump forward is allowed and costs (hⱼ − hᵢ)² + C. The O(N²) transition is too slow for 2·10⁵ stones; the convex hull trick, from M23's DP optimisations, brings it down to O(N).</p>`
  ],
  explain: `<p>"The frog jumps one or two stones forward, paying the height difference, and I want the cheapest way to the last stone. A greedy jump to the cheaper next stone fails, for example on two, one, four, so I use DP. The state is cost of i, the cheapest total to reach stone i. The last jump came from i minus one or i minus two, and the route before it has to be a cheapest one, so cost of i is the smaller of cost of i minus one plus the height difference and cost of i minus two plus that difference. The base cases are cost of zero equals zero and cost of one equals the first jump. I fill left to right and print cost of N minus one. That's O(N) time and memory. The total stays under ten to the nine, so an int is enough. I read the hundred thousand heights with BufferedReader and StringTokenizer. I'd test two stones, equal heights, and two, one, four for the greedy trap."</p>`,
  followups: [
    { q: "How would you print the stones the frog lands on?", a: "Keep the cost array. Start at N − 1 and step back to i − 1 if cost[i − 1] + |h[i] − h[i − 1]| equals cost[i], otherwise to i − 2; collect the stones and reverse them. That is O(N) extra time." },
    { q: "What changes if the frog may jump up to K stones?", a: "The transition takes the minimum over the last K stones, O(N·K) in total, which is Frog 2. For very large K with this cost, split the minimum by whether h[j] ≤ h[i] and keep the best cost[j] − h[j] and cost[j] + h[j] in two range-minimum structures over the window." }
  ],
  insight: {
    trigger: "Move along a line in steps of one or two (or up to K), paying a cost per step, and minimise the total.",
    technique: "1-D DP over positions: cost[i] = min over the allowed previous positions of cost[j] + the step's price, filled left to right.",
    invariant: "When position i is computed, every earlier cost is final.",
    trap: "A greedy cheaper-next-jump, push-style tables that start at 0 instead of infinity, and plain recursion."
  },
  related: ["ATDPB", "P0746", "P0070", "ATDPC"]
};
