export default {
  id: "CSES1648",
  source: "CSES 1648",
  site: "cses",
  num: 1648,
  title: "Dynamic Range Sum Queries",
  url: "https://cses.fi/problemset/task/1648",
  difficulty: "Medium",
  tier: 3,
  minutes: 25,
  patterns: ["range-query", "io"],
  module: "m24",

  contract: `<p><b>Input:</b> the first line holds n and q. The second line holds the n array values. Each of the next q lines holds three numbers: either <code>1 k u</code> (set the value at position k to u) or <code>2 a b</code> (report the sum of the values at positions a to b, both included). <b>Output:</b> the answer to every sum query, in order, one per line. Positions count from 1, and each update holds for all later queries. The program is a <code>public class Main</code> that reads standard input and writes standard output, as on the CSES judge.</p>`,
  clarify: [
    { q: "Does an update set the value or add to it?", a: "It sets it. After 1 k u the value at k is u, so a tree that can only add needs the change u − old, and the old value must be remembered." },
    { q: "How large can a sum be?", a: "Up to 2·10⁵ values of up to 10⁹: 2·10¹⁴. Sums, the tree and the stored values need a long; even three values of 10⁹ already overflow an int." },
    { q: "Can a = b, and can an update leave the value unchanged?", a: "Yes to both. A one-position sum is that value, and setting a position to its current value must change nothing." },
    { q: "How are updates and sums mixed?", a: "Freely, up to 2·10⁵ queries in all. Any design that makes one kind of query O(n) can meet a test where that kind dominates." }
  ],
  constraints: `<p>1 ≤ n, q ≤ 2·10⁵ · 1 ≤ x<sub>i</sub>, u ≤ 10⁹ · 1 ≤ k ≤ n · 1 ≤ a ≤ b ≤ n · time limit 1 s on CSES</p>`,
  target: `<p>Prefix sums answer a sum in O(1), but every update must rebuild them: 10⁵ updates × 2·10⁵ entries = 2·10¹⁰ steps. A plain array updates in O(1) but sums by scanning, which is just as slow on wide ranges. A Fenwick tree (or a segment tree) makes both O(log n): 2·10⁵ queries × about 2 × 18 steps ≈ 7·10⁶. The input has up to 8·10⁵ numbers and the output up to 2·10⁵ lines, so fast reading and one write matter as well.</p>`,
  handExample: {
    input: "3 3\n2 7 4\n2 1 3\n1 2 1\n2 1 2",
    answer: "13 3",
    accept: ["13 3", "13, 3", "13\n3"],
    explain: `<p>The first sum is 2 + 7 + 4 = 13. The update sets position 2 to 1 (it does not add 1), so the array becomes 2, 1, 4, and the sum of positions 1 and 2 is 3.</p>`
  },
  six: {
    contract: "Point assignments and range sums on an array, mixed; print each sum as the array stands at that moment.",
    constraints: "n, q ≤ 2·10⁵, values ≤ 10⁹: sums reach 2·10¹⁴ (long); O(log n) per query, fast input, one output write.",
    example: "[2, 7, 4]: sum 1..3 → 13; set position 2 to 1; sum 1..2 → 3.",
    brute: "Prefix sums rebuilt after every update (O(n) per update), or a plain array scanned for every sum (O(n) per sum): up to 2·10¹⁰ steps.",
    bottleneck: "One kind of query always touches O(n) entries. A Fenwick tree stores sums of power-of-two blocks, so an update changes O(log n) blocks and a prefix sum reads O(log n) blocks.",
    invariant: "value[] is the current array and prefix(k) of the tree equals value[1] + … + value[k]. It breaks if an update adds u instead of u − value[k], or if value[k] is not overwritten."
  },
  hints: {
    h1: `<p>Write down what an update costs and what a sum costs for a plain array, and for prefix sums. Each makes one of them O(n). What structure balances the two?</p>`,
    h2: `<p>A Fenwick tree supports "add delta at position k" and "sum of positions 1..k", both in O(log n), and a range sum is a difference of two prefix sums. But this problem <i>sets</i> a value. What must you keep so that a set can be turned into an add?</p>`,
    idea: `<p>Keep <code>long[] value</code> (the current array) and a Fenwick tree of <code>long</code>s over it. Update: <code>add(k, u - value[k])</code>, then <code>value[k] = u</code>. Sum: <code>prefix(b) - prefix(a - 1)</code>. Read with <code>BufferedReader</code> and <code>StringTokenizer</code> and print everything from one <code>StringBuilder</code>.</p>`
  },
  steps: [
    { label: "Read the input quickly", html: `<p>Every query line has three numbers, but their meaning depends on the first. A <code>StringTokenizer</code> over a <code>BufferedReader</code> reads the up to 8·10⁵ numbers in a fraction of a second.</p>` },
    { label: "Build the Fenwick tree", html: `<p>Store each value in <code>value[i]</code> and call <code>add(i, value[i])</code>: n calls of at most 18 steps each. (A linear-time build also exists: add each slot into its parent <code>i + (i &amp; -i)</code> once.)</p>` },
    { label: "Turn a set into an add", html: `<p>The tree only knows how to add. For <code>1 k u</code>, add the change <code>u - value[k]</code> and then overwrite <code>value[k] = u</code>, so that the next update of k computes its change from the right value.</p>` },
    { label: "Answer a sum as two prefix sums", html: `<p>For <code>2 a b</code>, print <code>prefix(b) - prefix(a - 1)</code>. With a = 1, <code>prefix(0)</code> is 0 because its loop never runs.</p>` },
    { label: "Print once", html: `<p>Append every sum and a newline to one <code>StringBuilder</code> and print it with a single call.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Between queries, <code>value[]</code> is the current array and the tree satisfies <code>prefix(k) = value[1] + … + value[k]</code> for every k.</p>
<p><b>Initialisation.</b> After the n calls <code>add(i, value[i])</code> on an all-zero tree, each prefix equals the sum of the input values up to k.</p>
<p><b>Maintenance.</b> An update 1 k u adds <code>u − value[k]</code> at position k, so every prefix that contains position k (those with index at least k) grows by exactly the amount the value changes, and every other prefix stays the same. Overwriting <code>value[k]</code> keeps the array copy current. A sum query changes nothing.</p>
<p><b>Answers.</b> For a sum query, <code>prefix(b) − prefix(a − 1)</code> = (value[1] + … + value[b]) − (value[1] + … + value[a − 1]) = value[a] + … + value[b]. Every prefix lies between 0 and 2·10⁵ · 10⁹ = 2·10¹⁴, and each tree slot holds a sum of consecutive values, so <code>long</code> arithmetic is exact throughout; a change <code>u − value[k]</code> is at most 10⁹ in absolute value.</p>`,
  complexity: `<p><b>Time.</b> Reading is O(n + q) tokens. The build makes n calls to <code>add</code>, O(n log n), about 3.6·10⁶ steps. Each update is one <code>add</code> and each sum two <code>prefix</code> calls, each at most ⌊log₂ n⌋ + 1 = 18 steps: O(q log n) for all queries. Output is one <code>StringBuilder</code>, amortised O(1) per character. Total O((n + q) log n).</p>
<p><b>Space.</b> Two <code>long[n + 1]</code> arrays (about 3.2 MB) and the output text. No objects per element, no boxing.</p>`,
  wrong: [
    {
      id: "w1", label: "A prefix-sum array rebuilt after every update", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt(), q = nextInt();\n        long[] value = new long[n + 1];\n        for (int i = 1; i <= n; i++) value[i] = nextInt();\n        long[] prefix = new long[n + 1];\n        for (int i = 1; i <= n; i++) prefix[i] = prefix[i - 1] + value[i];\n        StringBuilder out = new StringBuilder();\n        for (int j = 0; j < q; j++) {\n            if (nextInt() == 1) {\n                int k = nextInt(), u = nextInt();\n                value[k] = u;\n                for (int i = 1; i <= n; i++) prefix[i] = prefix[i - 1] + value[i];   // O(n) per update\n            } else {\n                int a = nextInt(), b = nextInt();\n                out.append(prefix[b] - prefix[a - 1]).append('\\n');\n            }\n        }\n        System.out.print(out);\n    }\n}\n",
      why: `<p>Sums are O(1) and every answer is right, which is why it passes all the small tests. But each update rebuilds all n prefixes, and the first performance test has about 10⁵ updates: some 2·10¹⁰ additions, each waiting for the one before it, so the run goes far past the limit. The prefix-sum idea is right for a static array; with updates the tree's O(log n) blocks are what keep both operations cheap.</p>`,
      testIndex: 10
    },
    {
      id: "w2", label: "Adding u instead of setting it", defect: "contract",
      find: "add(tree, k, u - value[k]);", replace: "add(tree, k, u);",
      why: `<p>A Fenwick tree adds, but the query sets. Passing u itself adds the new value on top of the old one: in the second test, setting 5 to 3 leaves a total of 8 at that position, and the sum prints 8 instead of 3. The tree needs the change, <code>u − value[k]</code>.</p>`,
      testIndex: 2
    },
    {
      id: "w3", label: "Forgetting to store the new value", defect: "state-leak",
      find: "                value[k] = u;                            // remember it for the next update of k\n",
      replace: "",
      why: `<p>The first update of a position is right, but <code>value[k]</code> still holds the original value, so the next update of the same position computes its change from a value that is no longer there. Setting 1 to 5 and then to 2 adds 4 and then 2 − 1 = 1, leaving 6 instead of 2. The array copy is part of the state and must change with the tree.</p>`,
      testIndex: 4
    },
    {
      id: "w4", label: "int sums", defect: "overflow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt(), q = nextInt();\n        int[] value = new int[n + 1];                    // each value fits in an int...\n        int[] tree = new int[n + 1];\n        for (int i = 1; i <= n; i++) {\n            value[i] = nextInt();\n            add(tree, i, value[i]);\n        }\n        StringBuilder out = new StringBuilder();\n        for (int j = 0; j < q; j++) {\n            if (nextInt() == 1) {\n                int k = nextInt(), u = nextInt();\n                add(tree, k, u - value[k]);\n                value[k] = u;\n            } else {\n                int a = nextInt(), b = nextInt();\n                out.append(prefix(tree, b) - prefix(tree, a - 1)).append('\\n');   // ...a sum may not\n            }\n        }\n        System.out.print(out);\n    }\n\n    private static void add(int[] tree, int i, int delta) {\n        for (; i < tree.length; i += i & -i) tree[i] += delta;\n    }\n\n    private static int prefix(int[] tree, int i) {\n        int sum = 0;\n        for (; i > 0; i -= i & -i) sum += tree[i];\n        return sum;\n    }\n}\n",
      why: `<p>Every value and every change fits in an <code>int</code>, but sums do not: three values of 10⁹ make 3·10⁹, which wraps to −1294967296 without any error. In <code>int</code> arithmetic the sums are only right modulo 2³², so any sum above 2³¹ − 1 prints a wrong number.</p>`,
      testIndex: 3
    }
  ],
  variations: [
    `<p><b>A segment tree:</b> the same queries with <code>tree[n + i]</code> as the leaves and each internal node the sum of its children, as in Range Sum Query - Mutable (LeetCode 307). It assigns directly, so no stored copy is needed, and it also handles minimums, which a Fenwick tree cannot undo.</p>`,
    `<p><b>Dynamic Range Minimum Queries (CSES 1649):</b> the same input format with minimums instead of sums. A minimum cannot be split into "prefix(b) − prefix(a − 1)", so use a segment tree.</p>`,
    `<p><b>Range Update Queries (CSES 1651):</b> the opposite pairing, range additions with point questions: the same Fenwick tree, but it stores the difference array of the additions.</p>`,
    `<p><b>Count of Range Sum (LeetCode 327) and Falling Squares (LeetCode 699):</b> stretch problems where the tree is built over compressed coordinates (prefix sums or square edges) instead of array positions.</p>`
  ],
  explain: `<p>"Updates set a value and queries ask for range sums, mixed in any order. Prefix sums make sums constant time but cost linear time per update, and a plain array is the reverse, so either can be two times ten to the ten steps here. I use a Fenwick tree of longs, which adds at a position and returns a prefix sum, both in log n. Because the query sets a value and the tree only adds, I keep a copy of the current array: an update adds u minus the old value and then stores u. A range sum is prefix of b minus prefix of a minus one. Sums can reach two times ten to the fourteen, so everything is long. The invariant is that prefix of k always equals the sum of the current first k values. That's about seven million steps, with fast input and one output write. I'd test two updates of the same position, a sum above two to the thirty-one, and ranges at both ends of the array."</p>`,
  followups: [
    { q: "Why keep a copy of the array next to the Fenwick tree?", a: "The tree stores block sums, not values, and its only update adds a delta. To set position k to u you need the change u − old, and the old value is not directly readable from the tree (it would cost prefix(k) − prefix(k − 1)). The copy makes it O(1)." },
    { q: "When would you choose a segment tree instead?", a: "When the combining operation cannot be undone, such as minimum, maximum or gcd, or when you need range updates with lazy propagation. For plain sums with point updates, the Fenwick tree is shorter and has smaller constants." }
  ],
  insight: {
    trigger: "Range sums mixed with point updates at 10⁵–10⁶ scale.",
    technique: "A Fenwick tree of longs plus a copy of the array: add the change u − value[k], answer prefix(b) − prefix(a − 1).",
    invariant: "value[] is the current array and prefix(k) equals value[1] + … + value[k].",
    trap: "Adding u instead of the change, not storing the new value, int sums, and rebuilding prefix sums after every update."
  },
  related: ["P0307", "CSES1651", "CSES1646", "P0327"]
};
