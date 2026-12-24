export default {
  id: "CSES1651",
  source: "CSES 1651",
  site: "cses",
  num: 1651,
  title: "Range Update Queries",
  url: "https://cses.fi/problemset/task/1651",
  difficulty: "Medium",
  tier: 3,
  minutes: 20,
  patterns: ["range-query", "prefix-sums", "io"],
  module: "m24",

  contract: `<p><b>Input:</b> the first line holds n and q. The second line holds the n array values. Each of the next q lines is a query, either <code>1 a b u</code> (add u to every value at positions a to b, both included) or <code>2 k</code> (report the current value at position k). <b>Output:</b> the answer to every query of the second kind, in order, one per line. Positions count from 1, and every update stays in effect for all later queries. The program is a <code>public class Main</code> that reads standard input and writes standard output, as on the CSES judge.</p>`,
  clarify: [
    { q: "Do the updates add up?", a: "Yes. Each update changes the array for every later query, so a position can collect many additions." },
    { q: "How large can a value become?", a: "A start value of up to 10⁹ plus up to 2·10⁵ additions of up to 10⁹ each: about 2·10¹⁴, far beyond an int. Values and sums need a long." },
    { q: "Can an update end at position n?", a: "Yes. Then nothing comes after the range, so there is nothing to cancel; the code must not write outside its array." },
    { q: "Do all query lines have the same length?", a: "No. An update line has four numbers and a question has two. Read token by token, deciding from the first number how many follow." }
  ],
  constraints: `<p>1 ≤ n, q ≤ 2·10⁵ · 1 ≤ x<sub>i</sub>, u ≤ 10⁹ · 1 ≤ k ≤ n · 1 ≤ a ≤ b ≤ n · time limit 1 s on CSES</p>`,
  target: `<p>Adding u to every position of a range is O(n) per update, up to 2·10⁵ × 2·10⁵ = 4·10¹⁰ steps. In the difference array of the additions, a range update changes only two entries, and the value at k needs a prefix sum. A Fenwick tree makes both O(log n): about 2·10⁵ operations × 2 × 18 ≈ 7·10⁶ steps. Input and output are large too (up to 8·10⁵ numbers in, 2·10⁵ lines out), so read with <code>BufferedReader</code> and <code>StringTokenizer</code> and print once.</p>`,
  handExample: {
    input: "4 3\n5 5 5 5\n1 2 3 4\n2 3\n2 4",
    answer: "9 5",
    accept: ["9 5", "9, 5", "9\n5"],
    explain: `<p>The update adds 4 to positions 2 and 3, so the array becomes 5, 9, 9, 5. Position 3 now holds 9, and position 4 is unchanged at 5.</p>`
  },
  six: {
    contract: "Range additions and point questions on an array; print each asked value as it stands after all earlier updates.",
    constraints: "n, q ≤ 2·10⁵ and values reach about 2·10¹⁴, so long; O(log n) per operation with fast input and one output write.",
    example: "[5, 5, 5, 5], add 4 to positions 2..3, then ask 3 and 4 → 9 and 5.",
    brute: "Add u to every position in [a, b]: O(n) per update, up to 4·10¹⁰ steps.",
    bottleneck: "An update writes every position of its range. In the difference array d of the additions it writes two entries, d[a] += u and d[b + 1] −= u, and the total added to k is d[1] + … + d[k].",
    invariant: "prefix(k) over the Fenwick tree of d is the total added to position k so far, so the answer is x[k] + prefix(k). It breaks if the cancelling entry goes to b instead of b + 1, or if the tree holds int."
  },
  hints: {
    h1: `<p>A question is about one position, but an update covers a whole range. Could an update be recorded with a constant number of changes, if each question does a little more work?</p>`,
    h2: `<p>Picture the additions as a difference array d: adding u to positions a..b means <code>d[a] += u</code> and <code>d[b + 1] -= u</code>, and the total added to position k is <code>d[1] + … + d[k]</code>. Which structure gives point changes and prefix sums, both in O(log n)?</p>`,
    idea: `<p>Keep d in a Fenwick tree of <code>long</code>s with n + 1 slots. An update is <code>add(a, u)</code> and <code>add(b + 1, -u)</code>; when b = n the second call finds index n + 1 outside the tree and does nothing. A question prints <code>x[k] + prefix(k)</code>. Read with <code>BufferedReader</code> and <code>StringTokenizer</code> and print everything from one <code>StringBuilder</code>.</p>`
  },
  steps: [
    { label: "Read token by token", html: `<p>An update line has four numbers and a question has two, so read the first number of each query and then exactly as many more as that kind needs. A <code>StringTokenizer</code> that moves to the next line when it runs out handles both.</p>` },
    { label: "Record each update in the difference array", html: `<p><code>d[a] += u</code> says "from a onwards, every value is u higher", and <code>d[b + 1] -= u</code> says "from b + 1 onwards, it is not". So the prefix sum <code>d[1] + … + d[k]</code> is the total added to position k.</p>` },
    { label: "Keep d in a Fenwick tree of longs", html: `<p><code>add(i, delta)</code> walks <code>i += i &amp; -i</code> and <code>prefix(i)</code> walks <code>i -= i &amp; -i</code>, each at most 18 steps for n = 2·10⁵. The tree has n + 1 slots, so <code>add(n + 1, -u)</code> stops before its first write, which is right: no position follows n.</p>` },
    { label: "Answer with the start value plus a prefix sum", html: `<p>The original values never change, so keep them in a <code>long[]</code> and print <code>x[k] + prefix(k)</code>, about 2·10¹⁴ at most.</p>` },
    { label: "Print once", html: `<p>Append every answer and a newline to one <code>StringBuilder</code> and print it with a single call.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After any sequence of updates, d[1] + … + d[k] equals the total amount added to position k so far, for every k from 1 to n.</p>
<p><b>Initialisation.</b> Before any update, every d entry and every total is 0.</p>
<p><b>Maintenance.</b> An update (a, b, u) adds u to d[a] and, if b &lt; n, subtracts u from d[b + 1]. For k &lt; a, the prefix up to k contains neither entry and position k is outside the range: both stay the same. For a ≤ k ≤ b, the prefix contains d[a] but not d[b + 1], so it grows by u, exactly as position k does. For k &gt; b, it contains both and changes by u − u = 0, and position k is outside the range.</p>
<p><b>Answers.</b> The Fenwick tree's <code>prefix(k)</code> returns d[1] + … + d[k], so the printed <code>x[k] + prefix(k)</code> is the current value at k. Every total has absolute value at most 2·10⁵ · 10⁹ = 2·10¹⁴, and every tree slot stores a sum of consecutive d entries, which is a difference of two such totals; all of this is far inside the range of a <code>long</code>, so nothing overflows.</p>`,
  complexity: `<p><b>Time.</b> Reading is O(n + q) tokens. Each update makes two <code>add</code> calls and each question one <code>prefix</code> call, each at most ⌊log₂ n⌋ + 1 = 18 steps for n = 2·10⁵, so all queries cost O(q log n), about 7·10⁶ steps. <code>StringBuilder.append</code> is amortised O(1) per character.</p>
<p><b>Space.</b> Two <code>long[n + 1]</code> arrays, about 3.2 MB, plus the output text.</p>`,
  wrong: [
    {
      id: "w1", label: "int values and an int tree", defect: "overflow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt(), q = nextInt();\n        int[] x = new int[n + 1];                        // every input value fits in an int...\n        for (int i = 1; i <= n; i++) x[i] = nextInt();\n        int[] tree = new int[n + 1];\n        StringBuilder out = new StringBuilder();\n        for (int j = 0; j < q; j++) {\n            if (nextInt() == 1) {\n                int a = nextInt(), b = nextInt(), u = nextInt();\n                add(tree, a, u);\n                add(tree, b + 1, -u);\n            } else {\n                int k = nextInt();\n                out.append(x[k] + prefix(tree, k)).append('\\n');   // ...but their sums do not\n            }\n        }\n        System.out.print(out);\n    }\n\n    private static void add(int[] tree, int i, int delta) {\n        for (; i < tree.length; i += i & -i) tree[i] += delta;\n    }\n\n    private static int prefix(int[] tree, int i) {\n        int sum = 0;\n        for (; i > 0; i -= i & -i) sum += tree[i];\n        return sum;\n    }\n}\n",
      why: `<p>Every number in the input fits in an <code>int</code>, so the whole program looks safe in <code>int</code>. But three additions of 10⁹ to one position make the tree slot 3·10⁹, which Java wraps to −1294967296 without any error, and the printed value comes out negative instead of 4000000000. Multiply before choosing the type: up to 2·10⁵ additions of 10⁹ each.</p>`,
      testIndex: 4
    },
    {
      id: "w2", label: "Cancelling at b instead of b + 1", defect: "off-by-one",
      find: "add(tree, b + 1, -u);", replace: "add(tree, b, -u);",
      why: `<p>The entry that cancels the update must sit just after the range. At b it cancels the addition for position b itself, so the last position of every range never gets it. In the first test, positions 2 to 4 should gain 3, but position 4 stays at 8 instead of 11.</p>`,
      testIndex: 1
    },
    {
      id: "w3", label: "Applying each update position by position", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt(), q = nextInt();\n        long[] x = new long[n + 1];\n        for (int i = 1; i <= n; i++) x[i] = nextInt();\n        StringBuilder out = new StringBuilder();\n        for (int j = 0; j < q; j++) {\n            if (nextInt() == 1) {\n                int a = nextInt(), b = nextInt(), u = nextInt();\n                for (int i = a; i <= b; i++) x[i] += u;          // O(b - a) per update\n            } else out.append(x[nextInt()]).append('\\n');\n        }\n        System.out.print(out);\n    }\n}\n",
      why: `<p>Correct, with <code>long</code> values and O(1) questions, but every update walks its whole range. On the second performance test about 10⁵ updates each cover about 1.8·10⁵ positions: some 1.8·10¹⁰ additions, far past the limit. The difference array turns each of them into two O(log n) changes.</p>`,
      testIndex: 12
    }
  ],
  variations: [
    `<p><b>All updates before all questions:</b> no tree is needed. Fill a plain difference array, take one prefix-sum pass, and answer each question by lookup in O(n + q). Corporate Flight Bookings (LeetCode 1109) and Car Pooling (LeetCode 1094) work this way.</p>`,
    `<p><b>Dynamic Range Sum Queries (CSES 1648):</b> the opposite pairing, point updates with range sums. The Fenwick tree then stores the values themselves, and a range sum is <code>prefix(b) − prefix(a − 1)</code>.</p>`,
    `<p><b>Range Updates and Sums (CSES 1735):</b> range additions, range assignments and range sums together need a segment tree with lazy propagation. For additions and sums only, two Fenwick trees suffice.</p>`,
    `<p><b>Range maximum after range additions:</b> a prefix sum cannot give a maximum, so the difference-array trick stops working; a segment tree with a pending addition per node handles it in O(log n).</p>`
  ],
  explain: `<p>"Updates add to a whole range, but questions ask about a single position, so I want updates to be cheap. I think of the additions as a difference array: adding u from a to b is plus u at a and minus u at b plus one, and the total added to position k is the prefix sum up to k. I keep that difference array in a Fenwick tree of longs, so an update is two point changes and a question is one prefix sum, both log n. The answer is the original value plus that prefix sum. When b is n, the cancelling index is n plus one, which lies outside the tree, so the loop simply doesn't run. Values can reach about two times ten to the fourteen, so everything is long. The invariant is that the prefix sum up to k equals everything added to k so far. That's about seven million steps for two hundred thousand queries, with fast input and one output write. I'd test a range ending at n, nested updates, and a position that collects several additions of ten to the nine."</p>`,
  followups: [
    { q: "What if every update came before every question?", a: "Then a tree is unnecessary: write the updates into a plain difference array of length n + 2, take one prefix-sum pass, and answer each question by lookup. That is O(n + q)." },
    { q: "How would you answer range sums as well as point values?", a: "Keep two Fenwick trees, one over d[i] and one over i·d[i]; then the sum of positions 1..k is (k + 1)·prefix₁(k) − prefix₂(k), plus the original prefix sums. Or use a segment tree with lazy propagation, which also handles other operations." }
  ],
  insight: {
    trigger: "Many range additions mixed with questions about single positions.",
    technique: "A difference array kept in a Fenwick tree of longs: add(a, u) and add(b + 1, −u); the value at k is x[k] + prefix(k).",
    invariant: "The prefix sum of the difference array up to k is the total added to position k so far.",
    trap: "Cancelling at b instead of b + 1, int arithmetic (values reach 2·10¹⁴), and applying each update position by position."
  },
  related: ["P1109", "P1094", "CSES1648", "P0307"]
};
