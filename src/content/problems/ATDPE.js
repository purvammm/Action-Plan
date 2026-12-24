export default {
  id: "ATDPE",
  source: "AtCoder DP Contest E",
  site: "atcoder",
  letter: "E",
  title: "Knapsack 2",
  url: "https://atcoder.jp/contests/dp/tasks/dp_e",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["knapsack", "io"],
  module: "m22",

  contract: `<p><b>Input:</b> the first line holds N, the number of items, and W, the capacity of a knapsack; each of the next N lines holds an item's weight w and value v. <b>Task:</b> choose some of the items, each at most once, whose total weight is at most W. <b>Output:</b> the largest possible total value of the chosen items, on one line. The task is the same as Knapsack 1; only the limits differ: the capacity is huge and the values are small. The program is a <code>public class Main</code> that reads standard input and writes standard output, as on the AtCoder judge.</p>`,
  clarify: [
    { q: "Can I reuse the Knapsack 1 solution?", a: "Not as it is. Its table has one entry per unit of capacity, and W can be 10⁹: 8 GB of longs and 10¹¹ steps. The limits are the whole point of this task." },
    { q: "Which quantity is small, then?", a: "The values: at most 100 items of value at most 1000, so every total value lies between 0 and 10⁵. A table indexed by total value has at most 10⁵ + 1 entries." },
    { q: "Can a total weight overflow an int?", a: "Yes. Each weight fits in an int, but a subset of 100 items of 10⁹ weighs 10¹¹. The weight table must be long; the answer itself is at most 10⁵." },
    { q: "Is each item still taken at most once?", a: "Yes, it is a 0/1 knapsack, so the value loop runs downwards, exactly as the capacity loop did in Knapsack 1." }
  ],
  constraints: `<p>1 ≤ N ≤ 100 · 1 ≤ W ≤ 10⁹ · 1 ≤ wᵢ ≤ W · 1 ≤ vᵢ ≤ 10³ · time limit 2 s · memory 1024 MiB</p>`,
  target: `<p>A table over capacities needs N·W = 10¹¹ steps and 8 GB for one row at W = 10⁹: impossible in 2 s and 1024 MiB. The total value is at most 100 · 10³ = 10⁵, so a table over values needs N · 10⁵ = 10⁷ steps and one row of 10⁵ + 1 longs, 800 KB. Swap the roles: for every total value, the least weight that achieves it.</p>`,
  handExample: {
    input: "3 10\n6 7\n5 5\n5 5",
    answer: "10",
    accept: ["10", "ten"],
    explain: `<p>The least weights per total value are: 0 for 0, 5 for 5, 6 for 7, 10 for 10, 11 for 12 and 16 for 17; every other value cannot be made. The largest value whose least weight is at most 10 is 10, the two items of weight 5. The most valuable item, 7 for weight 6, leaves room for nothing else.</p>`
  },
  six: {
    contract: "0/1 knapsack: items each at most once, total weight at most W, maximise the total value.",
    constraints: "W ≤ 10⁹ rules out a table over capacities; total value ≤ 10⁵ allows one over values (10⁷ steps); weight sums reach 10¹¹, so long.",
    example: "W = 10, items (6, 7), (5, 5), (5, 5) → 10.",
    brute: "2ᴺ subsets, or Knapsack 1's table over capacities: O(N·W) = 10¹¹ steps and 8 GB.",
    bottleneck: "Indexing by capacity uses the huge dimension. There are only 10⁵ + 1 possible total values, and for each of them only the lightest subset matters.",
    invariant: "After item i, minWeight[s] is the least weight of a subset of items 0..i worth exactly s; the answer is the largest s with minWeight[s] ≤ W, checked for every s. It breaks with int sums and with a scan that stops at the first value that does not fit."
  },
  hints: {
    h1: `<p>Knapsack 1 indexed its table by capacity, which is now up to 10⁹. Which other number in the input is small, and could serve as the index instead?</p>`,
    h2: `<p>For every total value s from 0 to the sum of all values, keep the least total weight of a subset worth exactly s. How does one more item change that table, and how do you read the answer from it?</p>`,
    idea: `<p><code>minWeight[0] = 0</code> and every other entry "none" (<code>Long.MAX_VALUE / 2</code>). For each item, for s from the total value <i>down</i> to v: <code>minWeight[s] = min(minWeight[s], minWeight[s − v] + w)</code>. Print the largest s with <code>minWeight[s] ≤ W</code>, checking every s.</p>`
  },
  steps: [
    { label: "Choose the dimension to index by", html: `<p>Read the limits before the items. W can be 10⁹, so a row per unit of capacity is out. The values add up to at most 10⁵, so index by total value and turn the question around: instead of "the most value for each weight", store "the least weight for each value". The program reads all items first, because the table size is the sum of their values.</p>` },
    { label: "The state, in words", html: `<p>minWeight[i][s] is the least total weight of a subset of the first i items whose values add up to <i>exactly</i> s, or "none" if no subset does. It holds sums of weights, up to 100 · 10⁹ = 10¹¹, so it is a <code>long</code> table even though every single weight fits in an <code>int</code>.</p>` },
    { label: "The transition", html: `<p>Item i (weight w, value v) is either left out, giving minWeight[i − 1][s], or put in, which leaves value s − v for the earlier items: minWeight[i − 1][s − v] + w, when v ≤ s. Keep the smaller: <code>minWeight[i][s] = min(minWeight[i − 1][s], minWeight[i − 1][s − v] + w)</code>.</p>` },
    { label: "The base cases and the sentinel", html: `<p>With no items only the empty subset exists: minWeight[0][0] = 0, and every other value is "none". Here the state is about an exact value, so the table starts at "none", not at 0 as in Knapsack 1. Store "none" as <code>Long.MAX_VALUE / 2</code>: adding a weight of up to 10⁹ to it still fits in a <code>long</code>, while <code>Long.MAX_VALUE + w</code> would wrap around to a negative number that looks like a tiny weight.</p>` },
    { label: "The evaluation order and where the answer is", html: `<p>Row i reads only row i − 1, so process the items one at a time. The answer is the largest s with minWeight[N][s] ≤ W. minWeight is not increasing in s: a value can be impossible while a larger one is cheap (one item of weight 1 and value 3 makes 3 but not 1 or 2), so check every s, or scan from the top down and stop at the first s that fits.</p>` },
    { label: "Reduce the space, and why s runs downwards", html: `<p>Keep one <code>long[]</code> of ΣV + 1 entries and update it in place for each item, with s running from ΣV down to v. Then <code>minWeight[s − v]</code> has not been updated for this item yet and still means "without item i", exactly like row i − 1; running upwards would let the item be used twice. One row is 800 KB, against about 80 MB for the full table.</p>` }
  ],
  correctness: `<p><b>The recurrence.</b> A subset of the first i items worth exactly s either leaves out item i, and is then a subset of the first i − 1 items worth s, or contains it, and removing it leaves a subset of the first i − 1 items worth s − v whose weight is w less. Conversely each such smaller subset, with or without item i, is a subset of the first i items worth s. So the least weight is the smaller of minWeight[i − 1][s] and minWeight[i − 1][s − v] + w, and induction on i from minWeight[0] proves the table.</p>
<p><b>The one-row version.</b> As in Knapsack 1: s runs downwards, so when s is reached every smaller index still holds row i − 1, and <code>minWeight[s − v]</code> excludes item i. The sentinel is never confused with a real weight, because real weights are at most 10¹¹ and the sentinel stays near 4.6·10¹⁸ even after additions.</p>
<p><b>The answer.</b> Let S be a most valuable subset that fits, worth s*. Its weight is at least minWeight[s*], so minWeight[s*] ≤ W and the scan reaches at least s*. Every s it accepts is the value of a real subset of weight minWeight[s] ≤ W, so no accepted s exceeds s*. Hence the largest accepted s is the answer.</p>`,
  complexity: `<p><b>Time.</b> Reading 2N + 2 numbers is O(N). For each of the N items the inner loop runs at most ΣV ≤ 10⁵ times: O(N·ΣV), at most 10⁷ steps of one subtraction, one addition and one <code>Math.min</code>. The final scan is O(ΣV). The capacity never appears in the running time.</p>
<p><b>Space.</b> One <code>long[ΣV + 1]</code>, about 800 KB, plus the items: O(ΣV + N). Knapsack 1's table at W = 10⁹ would need 8·10⁹ bytes.</p>`,
  wrong: [
    {
      id: "w1", label: "The Knapsack 1 table, indexed by capacity", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt(), capacity = nextInt();\n        long[] best = new long[capacity + 1];                 // one entry per unit of capacity, as in Knapsack 1\n        for (int i = 0; i < n; i++) {\n            int weight = nextInt(), value = nextInt();\n            for (int c = capacity; c >= weight; c--)\n                best[c] = Math.max(best[c], best[c - weight] + value);\n        }\n        System.out.println(best[capacity]);\n    }\n}\n",
      why: `<p>This is the correct Knapsack 1 program, and it passes every small test. Its cost is N·W time and W + 1 longs of memory. At the official limit W = 10⁹ the table alone is 8 GB: AtCoder allows 1024 MiB, and a JVM whose heap is smaller than 8 GB throws <code>OutOfMemoryError</code> within milliseconds. The course's tests stop at W = 10⁸ so that the run stays safe on your machine; there the table is 800 MB and 100 light items need about 10¹⁰ inner steps, far beyond 2 seconds. The fix is not a faster loop but a different state: index by value, which is at most 10⁵.</p>`,
      testIndex: 11
    },
    {
      id: "w2", label: "An int table of weights", defect: "overflow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt(), capacity = nextInt();\n        int[] weight = new int[n], value = new int[n];\n        int totalValue = 0;\n        for (int i = 0; i < n; i++) {\n            weight[i] = nextInt();\n            value[i] = nextInt();\n            totalValue += value[i];\n        }\n        int[] minWeight = new int[totalValue + 1];            // every weight fits in an int...\n        Arrays.fill(minWeight, Integer.MAX_VALUE);\n        minWeight[0] = 0;\n        for (int i = 0; i < n; i++)\n            for (int s = totalValue; s >= value[i]; s--)\n                if (minWeight[s - value[i]] != Integer.MAX_VALUE)  // the sentinel is never added to\n                    minWeight[s] = Math.min(minWeight[s], minWeight[s - value[i]] + weight[i]);   // ...but sums are not\n        int best = 0;\n        for (int s = 0; s <= totalValue; s++)\n            if (minWeight[s] <= capacity) best = s;\n        System.out.println(best);\n    }\n}\n",
      why: `<p>The sentinel is handled carefully, so the bug hides in the real sums. With 22 items of weight 10⁸ and value 1 and W = 10⁸, the subset of all 22 weighs 2.2·10⁹, above 2³¹ − 1, and the <code>int</code> addition wraps it to −2094967296. A negative weight is "at most W", so the program reports value 22 although only one item fits. Every weight is at most 10⁹, but 100 of them reach 10¹¹: store the sums in a <code>long[]</code>.</p>`,
      testIndex: 5
    },
    {
      id: "w3", label: "Stopping at the first value that does not fit", defect: "invariant",
      find: "        for (int s = 0; s <= totalValue; s++)\n            if (minWeight[s] <= capacity) best = s;       // minWeight is not monotone in s, so check every s",
      replace: "        for (int s = 0; s <= totalValue; s++) {\n            if (minWeight[s] > capacity) break;           // assumes larger values always weigh more\n            best = s;\n        }",
      why: `<p>It feels natural that a larger value needs more weight, but minWeight is about <i>exact</i> values, and many of them are impossible. With one item of weight 1 and value 3, values 1 and 2 cannot be made, so minWeight[1] is "none", and the loop stops there with 0, although the item fits and is worth 3. Check every s, or scan from the largest value down and stop at the first one that fits.</p>`,
      testIndex: 3
    }
  ],
  variations: [
    `<p><b>Knapsack 1 (AtCoder DP Contest D):</b> the same task with W ≤ 10⁵ and values up to 10⁹, where the table over capacities is the right one. Which dimension to index by is decided by the constraints, not by the story.</p>`,
    `<p><b>Both dimensions large, few items:</b> with N ≤ 40, split the items into two halves, list the 2²⁰ subsets of each, sort one half by weight with a running maximum of value, and binary-search the best partner for every subset of the other half: meet in the middle, O(2^(N/2) · N).</p>`,
    `<p><b>Keep only useful pairs:</b> a list of (weight, value) pairs where no pair is both heavier and less valuable than another also solves the problem; it is fast when the number of such pairs stays small, and it never builds a table at all.</p>`,
    `<p><b>Ones and Zeroes (LeetCode 474):</b> a 0/1 knapsack with two small capacities, zeros and ones, so the table has two dimensions, both looped downwards.</p>`
  ],
  explain: `<p>"It's the same 0/1 knapsack as Knapsack 1, but W goes up to a billion, so a table over capacities would need eight gigabytes and ten to the eleven steps. What's small is the value: a hundred items of at most a thousand, so total values go up to a hundred thousand. So I swap the roles. The state is minWeight of s, the least weight of a subset worth exactly s. For each item, minWeight of s becomes the smaller of itself and minWeight of s minus v plus w, with s running downwards so the item is used once. The base case is minWeight of zero equals zero, and everything else is 'none', which I store as Long.MAX_VALUE over two so adding a weight can't wrap around. The table holds sums of weights, up to ten to the eleven, so it's long. The answer is the largest s whose least weight is at most W, and I check every s, because some values can't be made at all. That's O(N times total value), about ten million steps, and eight hundred kilobytes. I'd test values that can't be made, items whose weights add past two to the thirty-one, and a knapsack that isn't full."</p>`,
  followups: [
    { q: "How do you decide between the two knapsack tables?", a: "From the constraints: index by whichever of the capacity and the total value is small. Knapsack 1 has W ≤ 10⁵ and values up to 10⁹, so capacity; Knapsack 2 has W up to 10⁹ and total value ≤ 10⁵, so value. The running time is N times the size of the chosen dimension." },
    { q: "How would you list the chosen items?", a: "Keep the full (N + 1) × (ΣV + 1) table, about 80 MB of longs here. Find the answer s, then walk back over the items: if minWeight[i][s] equals minWeight[i − 1][s], item i was not needed; otherwise take it and continue from s − vᵢ." }
  ],
  insight: {
    trigger: "A 0/1 knapsack whose capacity is huge (10⁹) while the values are small (their total ≤ 10⁵).",
    technique: "Swap the roles: minWeight[s] = least weight of a subset worth exactly s, a long table over values with s running downwards; answer = largest s with minWeight[s] ≤ W.",
    invariant: "After item i, minWeight[s] is the least weight of a subset of items 0..i worth exactly s, or \"none\".",
    trap: "Reusing the capacity table (8 GB at W = 10⁹), int sums of weights, a sentinel that wraps when added to, and stopping the final scan at the first value that does not fit."
  },
  related: ["ATDPD", "P0416", "P0322", "P0474"]
};
