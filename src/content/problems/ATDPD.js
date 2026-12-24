export default {
  id: "ATDPD",
  source: "AtCoder DP Contest D",
  site: "atcoder",
  letter: "D",
  title: "Knapsack 1",
  url: "https://atcoder.jp/contests/dp/tasks/dp_d",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["knapsack", "io"],
  module: "m22",

  contract: `<p><b>Input:</b> the first line holds N, the number of items, and W, the capacity of a knapsack; each of the next N lines holds an item's weight w and value v. <b>Task:</b> choose some of the items, each at most once, whose total weight is at most W. <b>Output:</b> the largest possible total value of the chosen items, on one line. The program is a <code>public class Main</code> that reads standard input and writes standard output, as on the AtCoder judge.</p>`,
  clarify: [
    { q: "Can an item be taken more than once?", a: "No. Each item is taken or left: this is the 0/1 knapsack. (With unlimited copies it would be the unbounded knapsack of Coin Change.)" },
    { q: "Must the chosen weight be exactly W?", a: "No, at most W. The knapsack may stay partly empty, and the empty choice, of value 0, is always allowed." },
    { q: "Can the answer overflow an int?", a: "Yes. Up to 100 items of value 10⁹ make 10¹¹, far above 2³¹ − 1. The table must be long; weights and capacities fit in an int." },
    { q: "Does every item fit on its own?", a: "Yes, every weight is at most W, and every value is at least 1." }
  ],
  constraints: `<p>1 ≤ N ≤ 100 · 1 ≤ W ≤ 10⁵ · 1 ≤ wᵢ ≤ W · 1 ≤ vᵢ ≤ 10⁹ · time limit 2 s · memory 1024 MiB</p>`,
  target: `<p>There are 2¹⁰⁰ subsets, so trying them is hopeless. The capacity is small: a table over (items, capacity) has 100 × (10⁵ + 1) ≈ 10⁷ cells, each filled in O(1), which takes milliseconds, and one row of 10⁵ + 1 longs is 800 KB. A table indexed by total value instead would need up to 10¹¹ entries: the values are large, so the capacity is the dimension to index by.</p>`,
  handExample: {
    input: "3 8\n6 9\n4 5\n4 5",
    answer: "10",
    accept: ["10", "ten"],
    explain: `<p>The two items of weight 4 fill the knapsack exactly: 5 + 5 = 10. The item with the best value per unit of weight, 9 for 6, leaves only 2 units of room, which no other item fits, so taking it first gives only 9.</p>`
  },
  six: {
    contract: "Choose items, each at most once, with total weight at most W; maximise the total value.",
    constraints: "N ≤ 100, W ≤ 10⁵, values ≤ 10⁹: a DP over capacities, 10⁷ steps, and a long table (totals reach 10¹¹).",
    example: "W = 8, items (6, 9), (4, 5), (4, 5) → 10 (the two light items).",
    brute: "Try every subset, or recurse with take or skip for each item: 2ᴺ.",
    bottleneck: "Many subsets leave the same room in the knapsack, and only the room matters for the items still to come; there are only W + 1 different amounts of room.",
    invariant: "After item i, best[c] is the most value of a subset of items 0..i with weight at most c; c runs downwards so each item is used once. It breaks with an int table, an upward loop, or an \"exactly c\" table read at W."
  },
  hints: {
    h1: `<p>Look at the last item. Either it is in the best choice or it is not. What does each case leave you to solve, and with how much room?</p>`,
    h2: `<p>Let best[i][c] be the most value you can get from the first i items with total weight at most c. Without item i it is best[i − 1][c]; with it, best[i − 1][c − w] + v. What type must the table be?</p>`,
    idea: `<p>One <code>long[] best</code> of length W + 1, all 0. For each item (w, v), for c from W <i>down</i> to w: <code>best[c] = max(best[c], best[c − w] + v)</code>. Print <code>best[W]</code>.</p>`
  },
  steps: [
    { label: "Read the input", html: `<p>There are only 2N + 2 numbers, so any reader is fast enough; the <code>BufferedReader</code> with a <code>StringTokenizer</code> keeps the habit that matters on larger inputs. Each item can be processed as soon as it is read.</p>` },
    { label: "The state, in words", html: `<p>best[i][c] is the largest total value of a subset of the first i items whose total weight is <i>at most</i> c, for every capacity c from 0 to W.</p>` },
    { label: "The transition", html: `<p>Item i (weight w, value v) is either left out, giving best[i − 1][c], or put in, which needs room w and leaves c − w for the earlier items: best[i − 1][c − w] + v, when w ≤ c. So <code>best[i][c] = max(best[i − 1][c], best[i − 1][c − w] + v)</code>.</p>` },
    { label: "The base cases", html: `<p>With no items the only subset is the empty one, of weight 0 and value 0, and it fits every capacity: best[0][c] = 0 for every c. That is why the table starts at 0 everywhere. A table meaning "weight <i>exactly</i> c" would instead start at −∞ except at c = 0.</p>` },
    { label: "The evaluation order and where the answer is", html: `<p>Row i reads only row i − 1, so process the items one at a time, in any order. Because the state means "at most c", best[N][c] never decreases as c grows, and best[N][W] is the answer: no maximum over all capacities is needed.</p>` },
    { label: "Reduce the space, and why c runs downwards", html: `<p>Keep one <code>long[]</code> of W + 1 entries and update it in place for each item. With c running from W down to w, <code>best[c − w]</code> has not been updated for this item yet and still means "without item i", exactly like row i − 1. Running upwards would read a cell that may already contain item i and take it again: that is the unbounded knapsack. The table holds totals up to 10¹¹, so it is <code>long</code>.</p>` }
  ],
  correctness: `<p><b>The recurrence.</b> A subset of the first i items with weight at most c either leaves out item i, and is then a subset of the first i − 1 items with weight at most c, or contains it, and then removing it leaves a subset of the first i − 1 items with weight at most c − w. Conversely, each such smaller subset, with or without item i, is a valid choice. So best[i][c] is the larger of best[i − 1][c] and, when w ≤ c, best[i − 1][c − w] + v. With best[0][c] = 0, induction on i proves the whole table.</p>
<p><b>The one-row version keeps the same values.</b> Invariant: before item i is processed, <code>best[c]</code> = best[i − 1][c] for every c. The inner loop visits c in decreasing order, so when it reaches c, every index below c still holds row i − 1; in particular <code>best[c − w]</code> = best[i − 1][c − w], and the update writes best[i][c]. Indices below w are not touched, which is right, because item i does not fit there. After the loop the array holds row i.</p>
<p><b>No overflow.</b> Every entry is the value of a real subset, at most 100 · 10⁹ = 10¹¹, far below the <code>long</code> limit of about 9.2·10¹⁸.</p>`,
  complexity: `<p><b>Time.</b> For each of the N items the inner loop runs at most W times, with one subtraction, one addition and one <code>Math.max</code>: O(N·W), at most 100 × 10⁵ = 10⁷ steps. This is pseudo-polynomial: fast because W is small, not because the problem is easy in general.</p>
<p><b>Space.</b> One <code>long[W + 1]</code>, about 800 KB: O(W). The full 2-D table, (N + 1) × (W + 1) longs, would be about 80 MB, still allowed here, and needed only to list the chosen items.</p>`,
  wrong: [
    {
      id: "w1", label: "An int table", defect: "overflow",
      find: "        long[] best = new long[capacity + 1];             // best[c]: the most value with total weight at most c",
      replace: "        int[] best = new int[capacity + 1];               // each value fits in an int, so the table is int",
      why: `<p>Every single value fits in an <code>int</code>, so the table looks safe in <code>int</code>, but it holds <i>sums</i> of values. Three items of 10⁹ make 3·10⁹, above 2³¹ − 1, and Java wraps <code>best[c − w] + v</code> around to −1294967296 without any error. <code>Math.max</code> then keeps the old 2·10⁹, so the program prints 2000000000 instead of 3000000000. Multiply the largest count by the largest value before choosing the type: 100 · 10⁹ = 10¹¹ needs a <code>long</code>.</p>`,
      testIndex: 5
    },
    {
      id: "w2", label: "Running the capacity upwards", defect: "update-order",
      find: "            for (int c = capacity; c >= weight; c--)      // downwards, so best[c - weight] does not use item i yet",
      replace: "            for (int c = weight; c <= capacity; c++)      // upwards: best[c - weight] may already use item i",
      why: `<p>With c running upwards, <code>best[c − w]</code> may have been updated by this same item a moment earlier, so the item is taken again. For one item of weight 1 and value 5 with W = 2, the loop sets <code>best[1] = 5</code> and then <code>best[2] = best[1] + 5 = 10</code>, as if there were two copies; the answer is 5. Upwards is the unbounded knapsack, right for Coin Change and wrong here.</p>`,
      testIndex: 2
    },
    {
      id: "w3", label: "A table for \"weight exactly c\", read at W", defect: "invariant",
      find: "        long[] best = new long[capacity + 1];             // best[c]: the most value with total weight at most c\n",
      replace: "        long[] best = new long[capacity + 1];             // best[c]: the most value with total weight exactly c\n        Arrays.fill(best, Long.MIN_VALUE / 2);            // no subset has this weight yet\n        best[0] = 0;                                      // except the empty one\n",
      why: `<p>The "exactly c" table, familiar from Coin Change and Partition Equal Subset Sum, is a valid state too, but then the answer is not in best[W]: it is the maximum over all c ≤ W, because the best subset may leave room. With W = 5 and one item of weight 3 and value 10, no subset weighs exactly 5, so best[5] only ever receives "impossible plus 10", from the unreachable best[2], and the program prints −4611686018427387894 instead of 10. Question five of the DP method, where the answer is, depends on what the state means: with "at most c", best[W] is right and the table starts at 0.</p>`,
      testIndex: 3
    },
    {
      id: "w4", label: "Take or skip by plain recursion", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n    static int[] w, v;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    static long bestFrom(int i, int room) {                   // the most value from items i.. with this much room\n        if (i == w.length) return 0;\n        long skip = bestFrom(i + 1, room);\n        long take = w[i] <= room ? v[i] + bestFrom(i + 1, room - w[i]) : 0;\n        return Math.max(skip, take);\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt(), capacity = nextInt();\n        w = new int[n];\n        v = new int[n];\n        for (int i = 0; i < n; i++) { w[i] = nextInt(); v[i] = nextInt(); }\n        System.out.println(bestFrom(0, capacity));\n    }\n}\n",
      why: `<p>Take or skip is the right recurrence, and with long values it is correct. But it follows every subset that fits, and when all 100 items fit together that is 2¹⁰⁰ calls. The answer of a call depends only on (i, room): at most 100 × (10⁵ + 1) different states, exactly the table the DP fills, so a memo on that pair, or the loop, makes it O(N·W).</p>`,
      testIndex: 12
    }
  ],
  variations: [
    `<p><b>Knapsack 2 (AtCoder DP Contest E):</b> W up to 10⁹ but values at most 10³. A table over capacities is impossible, so swap the roles: for every total value, the least weight that reaches it.</p>`,
    `<p><b>Partition Equal Subset Sum (LeetCode 416):</b> the same downward loop with booleans, "can some subset weigh exactly s", for s up to half the total.</p>`,
    `<p><b>Book Shop (CSES 1158):</b> the same problem with 1000 books and a budget of 10⁵: 10⁸ steps, so the inner loop must be this plain array loop, without boxing or 2-D tables.</p>`,
    `<p><b>Fractional knapsack:</b> if items could be cut, taking them by value per unit of weight would be optimal (an exchange argument). For whole items that greedy fails, as the hand example shows.</p>`
  ],
  explain: `<p>"Each item is taken at most once and the weight must stay within W, so it's the 0/1 knapsack. Taking the best value per weight first fails: six for nine leaves no room for the two fours worth five each. W is at most a hundred thousand, so I index by capacity. The state is best of c, the most value of a subset of the items so far whose weight is at most c. For each item, best of c becomes the larger of best of c, leaving the item out, and best of c minus w plus v, taking it. With no items everything is zero, because the empty subset fits anywhere, and the answer is best of W, since 'at most' already covers every smaller weight. I keep one row and run c downwards, so best of c minus w still means 'without this item'; upwards would take it twice. Values go up to ten to the nine and there are a hundred items, so the table is long. That's O(N times W), ten million steps, and O(W) memory. I'd test one item that fits twice in W, a knapsack that stays partly empty, and three items worth ten to the nine."</p>`,
  followups: [
    { q: "How would you list the chosen items?", a: "Keep the full (N + 1) × (W + 1) table. Walk back from best[N][W]: if best[i][c] equals best[i − 1][c], item i was not needed; otherwise take item i and continue from c − wᵢ. Here the table is about 80 MB of longs, which fits; for tighter memory, store one bit per (item, capacity) saying whether the item was taken." },
    { q: "Why does the capacity loop run downwards, when the 2-D table can be filled in any order?", a: "In one array, a cell below c still holds the previous item's row only until it is updated. Going downwards reads every cell before it is changed, so each item is used at most once; going upwards lets the item feed itself, which is the unbounded knapsack." }
  ],
  insight: {
    trigger: "Choose items, each at most once, under a small capacity, to maximise a total value.",
    technique: "0/1 knapsack over capacities: best[c] = max(best[c], best[c − w] + v), c running downwards, in one long array starting at 0.",
    invariant: "After item i, best[c] is the most value of a subset of items 0..i with weight at most c.",
    trap: "An int table (totals reach 10¹¹), an upward loop that reuses items, and an \"exactly c\" table read at W."
  },
  related: ["ATDPE", "P0416", "P0494", "CSES1158", "P0322"]
};
