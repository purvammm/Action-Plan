export default {
  id: "CSES1647",
  source: "CSES 1647",
  site: "cses",
  num: 1647,
  title: "Static Range Minimum Queries",
  url: "https://cses.fi/problemset/task/1647",
  difficulty: "Medium",
  tier: 3,
  minutes: 20,
  patterns: ["range-query", "io"],
  module: "m24",

  contract: `<p><b>Input:</b> the first line holds n and q. The second line holds the n array values x<sub>1</sub>, …, x<sub>n</sub>. Each of the next q lines holds a query a b. <b>Output:</b> for every query, in order, the smallest value among positions a to b, both ends included, one answer per line. Positions count from 1, and the array never changes. The program is a <code>public class Main</code> that reads standard input and writes standard output, as on the CSES judge.</p>`,
  clarify: [
    { q: "Are a and b 1-based, and are both ends included?", a: "Yes to both. Subtract 1 from each once, when you read them, and work 0-based everywhere else." },
    { q: "Can the values change between queries?", a: "No, the array is static. That is what makes a table built once before the first query valid. If values could change, a segment tree would be the tool (Dynamic Range Minimum Queries, CSES 1649)." },
    { q: "Can a equal b?", a: "Yes. A range of one position has that value as its minimum, and the code must not treat it as a special case." },
    { q: "Do the values need a long?", a: "No. Every value is at most 10⁹, below 2³¹ − 1, and a minimum is always one of the values, so it never grows. Only sums would need a long." }
  ],
  constraints: `<p>1 ≤ n, q ≤ 2·10⁵ · 1 ≤ x<sub>i</sub> ≤ 10⁹ · 1 ≤ a ≤ b ≤ n · time limit 1 s on CSES</p>`,
  target: `<p>Scanning each range costs O(b − a + 1), so 2·10⁵ queries over long ranges cost up to 4·10¹⁰ steps: far too slow. The array is static, so we can precompute. A sparse table takes O(n log n) to build (18 levels of at most 2·10⁵ entries, about 3.6·10⁶ steps) and answers each query in O(1). A segment tree, at O(log n) per query, would also pass, but for a static minimum the sparse table is shorter. Reading 6·10⁵ numbers also matters: use <code>BufferedReader</code> with <code>StringTokenizer</code>, and print every answer from one <code>StringBuilder</code>.</p>`,
  handExample: {
    input: "5 2\n2 6 1 8 3\n2 4\n4 5",
    answer: "1 3",
    accept: ["1 3", "1, 3", "1\n3"],
    explain: `<p>Positions 2 to 4 hold 6, 1 and 8, so the first answer is 1. Positions 4 to 5 hold 8 and 3, so the second answer is 3. Positions count from 1.</p>`
  },
  six: {
    contract: "A static array of n values; answer q queries 'smallest value in positions a..b' (1-based, inclusive), one line each.",
    constraints: "n, q ≤ 2·10⁵ and values ≤ 10⁹ (int is enough): O(n log n) to build, then O(1) or O(log n) per query, with fast input and one output write.",
    example: "[2, 6, 1, 8, 3], queries 2–4 and 4–5 → 1 and 3.",
    brute: "Scan every range: O(n) per query, up to 4·10¹⁰ steps in total.",
    bottleneck: "Each query rescans values that earlier queries already examined. The array never changes, and counting a value twice does not change a minimum, so precompute the minimum of every block whose length is a power of two.",
    invariant: "min[k][i] is the minimum of x[i..i + 2^k − 1]; when 2^k is the largest power of two not above the length, the blocks starting at a and ending at b cover [a, b] exactly. It breaks if the second block starts at b − 2^k instead of b − 2^k + 1."
  },
  hints: {
    h1: `<p>There are as many queries as values, and the array never changes. What could you compute once, before the first query, so that each query becomes a lookup instead of a scan?</p>`,
    h2: `<p>Store the minimum of every block whose length is a power of two: <code>min[k][i]</code> covers <code>x[i..i + 2<sup>k</sup> − 1]</code>. How do you get <code>min[k][i]</code> from level k − 1? And how many of these blocks do you need to cover any range [a, b], if they are allowed to overlap?</p>`,
    idea: `<p>Build <code>min[k][i] = Math.min(min[k − 1][i], min[k − 1][i + 2<sup>k − 1</sup>])</code> for k = 1, 2, … while 2<sup>k</sup> ≤ n. For a query, let k be the largest power of two not above the length, <code>31 - Integer.numberOfLeadingZeros(b - a + 1)</code>, and answer <code>Math.min(min[k][a], min[k][b - (1 &lt;&lt; k) + 1])</code>. The two blocks overlap, which is harmless for a minimum.</p>`
  },
  steps: [
    { label: "Read the input quickly", html: `<p>Wrap <code>System.in</code> in a <code>BufferedReader</code> and take numbers from a <code>StringTokenizer</code> that moves to the next line when the current one runs out. The input has up to 6·10⁵ numbers.</p>` },
    { label: "Build the levels by doubling", html: `<p>Level 0 is the array itself. A block of length 2<sup>k</sup> starting at i is two blocks of length 2<sup>k − 1</sup>, starting at i and at i + 2<sup>k − 1</sup>, so <code>min[k][i]</code> is the smaller of two entries of level k − 1. Level k has exactly n − 2<sup>k</sup> + 1 starts, so the loop runs while <code>i + (1 &lt;&lt; k) &lt;= n</code>. There are <code>32 - Integer.numberOfLeadingZeros(n)</code> levels: 18 for n = 2·10⁵.</p>` },
    { label: "Choose the block length for a query", html: `<p>Convert a and b to 0-based. For the length L = b − a + 1, take k with 2<sup>k</sup> ≤ L &lt; 2<sup>k + 1</sup>: <code>31 - Integer.numberOfLeadingZeros(L)</code> computes it exactly, with no floating-point logarithm.</p>` },
    { label: "Answer with two overlapping blocks", html: `<p>One block starts at a, the other ends at b, so it starts at <code>b - (1 &lt;&lt; k) + 1</code>. Together they cover [a, b], possibly with an overlap in the middle. Overlap is safe because a minimum does not change when a value is counted twice. For sums it would not be safe.</p>` },
    { label: "Print once", html: `<p>Append each answer and a newline to one <code>StringBuilder</code> and print it with a single <code>System.out.print</code>: up to 2·10⁵ lines in one write.</p>` }
  ],
  correctness: `<p><b>The table.</b> By induction on k, <code>min[k][i]</code> is the minimum of <code>x[i..i + 2<sup>k</sup> − 1]</code>. For k = 0 it is <code>x[i]</code>. For k ≥ 1 the block is the union of the two half blocks <code>[i, i + 2<sup>k − 1</sup> − 1]</code> and <code>[i + 2<sup>k − 1</sup>, i + 2<sup>k</sup> − 1]</code>, both inside the array whenever the whole block is, and both correct by the induction hypothesis. The minimum of a union is the smaller of the two minimums.</p>
<p><b>A query.</b> Let L = b − a + 1 and choose k with 2<sup>k</sup> ≤ L &lt; 2<sup>k + 1</sup>. Block A = [a, a + 2<sup>k</sup> − 1] and block B = [b − 2<sup>k</sup> + 1, b] both lie inside [a, b], because 2<sup>k</sup> ≤ L. They leave no gap: from 2<sup>k + 1</sup> ≥ L + 1 we get a + 2<sup>k</sup> ≥ b − 2<sup>k</sup> + 1, so B starts no later than one position after A ends. Every position of [a, b] is in A or B, and no position outside is. The minimum over A ∪ B is therefore the minimum over [a, b]; positions in both blocks are counted twice, which cannot change a minimum.</p>
<p><b>Range of values.</b> Every answer is one of the input values, at most 10⁹, so <code>int</code> arithmetic is exact throughout.</p>`,
  complexity: `<p><b>Time.</b> Reading is O(n + q) tokens. The build fills at most 18 levels of at most n entries, about 3.6·10⁶ <code>Math.min</code> calls for n = 2·10⁵, which is O(n log n). Each query does one <code>Integer.numberOfLeadingZeros</code> (a single machine instruction on common hardware), two array reads and one minimum: O(1), so O(q) for all queries. <code>StringBuilder.append</code> is amortised O(1) per character. Total O(n log n + q).</p>
<p><b>Space.</b> The rows hold Σ (n − 2<sup>k</sup> + 1) ≤ 18n ints, about 14 MB for n = 2·10⁵, plus the output text (at most 11 characters per answer, about 2 MB as Java chars).</p>`,
  wrong: [
    {
      id: "w1", label: "Scanning every range", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt(), q = nextInt();\n        int[] x = new int[n];\n        for (int i = 0; i < n; i++) x[i] = nextInt();\n        StringBuilder out = new StringBuilder();\n        for (int j = 0; j < q; j++) {\n            int a = nextInt() - 1, b = nextInt() - 1;\n            int best = x[a];\n            for (int i = a + 1; i <= b; i++) best = Math.min(best, x[i]);   // O(b - a) per query\n            out.append(best).append('\\n');\n        }\n        System.out.print(out);\n    }\n}\n",
      why: `<p>Every answer is correct, and every small test passes. On the second performance test each of the 2·10⁵ ranges covers about 1.8·10⁵ positions, so the program makes about 3.6·10¹⁰ comparisons and runs far past the limit. Nothing that one query learns about the array is reused by the next; the sparse table does that work once, in about 3.6·10⁶ steps.</p>`,
      testIndex: 13
    },
    {
      id: "w2", label: "The second block starts one position too early", defect: "off-by-one",
      find: "min[k][b - (1 << k) + 1]", replace: "min[k][b - (1 << k)]",
      why: `<p>A block of length 2<sup>k</sup> that ends at b starts at b − 2<sup>k</sup> + 1. Starting at b − 2<sup>k</sup> covers [b − 2<sup>k</sup>, b − 1]: it misses b and includes a position before the range when the length is a power of two. In the first test the query 5 5 has k = 0 and reads position 4 (value 1) instead of position 5 (value 9), and a query that starts at position 1 with a power-of-two length would read index −1 and crash.</p>`,
      testIndex: 1
    },
    {
      id: "w3", label: "A build loop that stops one start too early", defect: "off-by-one",
      find: "i + (1 << k) <= n", replace: "i + (1 << k) < n",
      why: `<p>A block of length 2<sup>k</sup> starting at i ends at i + 2<sup>k</sup> − 1, which is inside the array exactly when <code>i + 2<sup>k</sup> ≤ n</code>. With <code>&lt;</code>, the last start of every level is never filled and keeps Java's default 0, so a query that uses the block ending at the last position answers 0. With n = 2, level 1 gets no entry at all, and the query 1 2 prints 0 instead of 4.</p>`,
      testIndex: 6
    }
  ],
  variations: [
    `<p><b>Static Range Sum Queries (CSES 1646):</b> overlapping blocks would count some values twice, so the two-block trick fails for sums. Prefix sums answer each static sum query in O(1) after an O(n) build.</p>`,
    `<p><b>Dynamic Range Minimum Queries (CSES 1649):</b> point updates are mixed with the queries. One update can change up to 18 entries per level, so the table would need rebuilding; a segment tree answers both operations in O(log n).</p>`,
    `<p><b>Range GCD, bitwise AND or OR:</b> any operation where combining a value with itself changes nothing (gcd(x, x) = x, x &amp; x = x) works with the same two overlapping blocks.</p>`,
    `<p><b>Sliding Window Maximum (LeetCode 239):</b> every window has the same length k, so a monotonic deque answers all of them in O(n) total; a sparse table also works, in O(n log n).</p>`
  ],
  explain: `<p>"The array never changes and there can be two hundred thousand queries, so scanning every range could cost forty billion steps. Since nothing changes, I precompute. A minimum has a useful property: counting a value twice doesn't change it, so two overlapping blocks can cover a range. I build a sparse table: level zero is the array, and level k stores the minimum of every block of length two to the k, made from two blocks of the level below. For a query from a to b, I take the largest power of two that fits in the length, using numberOfLeadingZeros, and answer the smaller of the block that starts at a and the block that ends at b. The build is n log n, about three and a half million steps, and each query is constant time. I read with BufferedReader and StringTokenizer and print everything from one StringBuilder. I'd test a single-position range, a length that's a power of two, a minimum at the right end of a range, and n equal to one."</p>`,
  followups: [
    { q: "Why can't the same table answer range sums in O(1)?", a: "The two blocks overlap, and a sum would count the overlap twice. For a static sum use prefix sums. A sparse table can still answer a sum by splitting the range into disjoint power-of-two blocks, but that costs O(log n) per query and prefix sums are simpler." },
    { q: "What would you use if values could change between queries?", a: "A segment tree, with O(log n) per update and per query. Rebuilding the sparse table after an update costs O(n log n), and patching it in place still touches up to 2^k entries on level k." }
  ],
  insight: {
    trigger: "Many min, max or gcd queries over ranges of an array that never changes.",
    technique: "A sparse table: min[k][i] over blocks of length 2^k, built level by level, answered with two overlapping blocks.",
    invariant: "min[k][i] is the minimum of x[i..i + 2^k − 1]; with 2^k ≤ length < 2^(k+1), the blocks starting at a and ending at b cover [a, b].",
    trap: "The second block's start (b − 2^k + 1), a build loop that skips the last start, and rescanning every range."
  },
  related: ["CSES1646", "CSES1648", "P0239", "CSES1143"]
};
