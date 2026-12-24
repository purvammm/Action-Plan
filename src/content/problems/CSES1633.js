export default {
  id: "CSES1633",
  source: "CSES 1633",
  site: "cses",
  num: 1633,
  title: "Dice Combinations",
  url: "https://cses.fi/problemset/task/1633",
  difficulty: "Easy",
  tier: 1,
  minutes: 20,
  patterns: ["dp-1d"],
  module: "m28",

  contract: `<p><b>Input:</b> one integer n. <b>Task:</b> count the ways to reach a total of exactly n by throwing an ordinary die one or more times, where each throw shows 1 to 6 and the order of the throws matters (1 then 2 is a different way from 2 then 1). <b>Output:</b> that count modulo 10⁹ + 7. The program is a <code>public class Main</code> that reads standard input and writes standard output.</p>`,
  clarify: [
    { q: "Does the order of the throws matter?", a: "Yes. The ways are sequences, not sets: for n = 3 the four ways are 1+1+1, 1+2, 2+1 and 3." },
    { q: "Why modulo 10⁹ + 7?", a: "The count grows by a factor of almost 2 for each extra unit of n, so for n = 10⁶ it has hundreds of thousands of digits. Printing it modulo 10⁹ + 7 keeps the answer small; take the remainder at every step, so every stored value stays below 10⁹ + 7." },
    { q: "Is an int enough for the sum of six stored values?", a: "No. Six values below 10⁹ + 7 can add up to about 6·10⁹, above 2³¹ − 1 ≈ 2.1·10⁹. Add them in a long (or reduce after each addition) before taking the remainder." },
    { q: "What does zero throws mean?", a: "It is not an answer for n ≥ 1, but counting the empty sequence once for the total 0 is the base case that lets a single throw of s count as one way." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁶ · time limit 1 s on CSES</p>`,
  target: `<p>Listing the sequences one by one is hopeless: their number grows like 1.98ⁿ, and plain recursion makes that many calls. There are only n + 1 different totals, though, and each depends on the six totals just below it, so filling a table from 0 to n costs about 6n = 6·10⁶ additions. An <code>int[n + 1]</code> table takes 4 MB.</p>`,
  handExample: {
    input: "4",
    answer: "8",
    accept: ["8", "eight"],
    explain: `<p>The sequences with total 4 are 1+1+1+1, 1+1+2, 1+2+1, 2+1+1, 2+2, 1+3, 3+1 and 4: eight in all. From the recurrence: ways[4] = ways[3] + ways[2] + ways[1] + ways[0] = 4 + 2 + 1 + 1 = 8.</p>`
  },
  six: {
    contract: "Count the ordered sequences of throws (each 1 to 6) with total n; print the count modulo 10⁹ + 7.",
    constraints: "n ≤ 10⁶: O(n) with six terms per total; keep stored values reduced and add six of them in a long.",
    example: "n = 3 → 4: 1+1+1, 1+2, 2+1, 3.",
    brute: "Recursion on the last throw with no memory: count(s) = count(s − 1) + … + count(s − 6), about 1.98ⁿ calls.",
    bottleneck: "The recursion computes the same totals over and over. There are only n + 1 totals, so compute each once, from small to large.",
    invariant: "When total s is computed, ways[t] holds the count for every t < s, modulo 10⁹ + 7. It breaks if the six terms are added in an int, or if the remainder is taken only at the end."
  },
  hints: {
    h1: `<p>Look at the last throw of a sequence with total s. Which values can it take, and what is left before it?</p>`,
    h2: `<p>If the last throw is f, the throws before it form a sequence with total s − f, and every such sequence works. So <code>ways[s] = ways[s − 1] + … + ways[s − 6]</code>, using only the terms with s − f ≥ 0, starting from <code>ways[0] = 1</code>.</p>`,
    idea: `<p>Fill an <code>int[] ways</code> from 1 to n. For each s, add up to six earlier entries in a <code>long</code>, store the sum modulo 10⁹ + 7, and print <code>ways[n]</code> at the end.</p>`
  },
  steps: [
    { label: "Define the state", html: `<p><code>ways[s]</code> is the number of ordered sequences of throws with total s, modulo 10⁹ + 7. The answer is <code>ways[n]</code>.</p>` },
    { label: "Split by the last throw", html: `<p>Every sequence with total s ends with some face f between 1 and <code>min(6, s)</code>, and what comes before it is a sequence with total s − f. Different last throws give different sequences, so <code>ways[s]</code> is the sum of <code>ways[s − f]</code> over those faces.</p>` },
    { label: "Set the base case", html: `<p><code>ways[0] = 1</code>: the empty sequence. It makes a single throw of s count once, for s ≤ 6.</p>` },
    { label: "Fill from small to large, reducing as you go", html: `<p>Loop s from 1 to n. Add the up to six terms in a <code>long</code>, then store <code>(int) (total % MOD)</code>. The guard <code>face &lt;= s</code> keeps the index from going below 0 for the first five totals.</p>` }
  ],
  correctness: `<p><b>Claim.</b> For every s ≥ 0, <code>ways[s]</code> equals the number of ordered sequences of throws with total s, taken modulo 10⁹ + 7. Proof by induction on s.</p>
<p><b>Base.</b> Total 0 is reached only by the empty sequence, so the count is 1.</p>
<p><b>Step.</b> Take s ≥ 1 and assume the claim for every smaller total. Removing the last throw f from a sequence with total s leaves a sequence with total s − f, and appending f to any sequence with total s − f gives one with total s. This is a one-to-one correspondence between the sequences with total s and the pairs (f, a sequence with total s − f), with 1 ≤ f ≤ min(6, s). Sequences with different last throws are different, so count(s) = Σ count(s − f), with no sequence counted twice or missed.</p>
<p><b>Remainders.</b> (x + y) mod M = ((x mod M) + (y mod M)) mod M, so adding stored remainders and reducing the sum gives count(s) mod M. Each stored value is below M ≈ 10⁹, so six of them stay below 6.1·10⁹, far inside a <code>long</code>, and the loop computes the remainders exactly.</p>`,
  complexity: `<p><b>Time.</b> n totals with at most six additions each: O(n), about 6·10⁶ simple steps for n = 10⁶, plus one remainder per total.</p>
<p><b>Space.</b> O(n) for the <code>int</code> table, 4 MB at n = 10⁶. Because each total needs only the six before it, a ring of six values (index <code>s % 6</code>) would bring this down to O(1).</p>`,
  wrong: [
    {
      id: "w1", label: "Adding six remainders in an int", defect: "overflow",
      find: "            long total = 0;                    // six values below 10^9 + 7 overflow an int",
      replace: "            int total = 0;",
      why: `<p>Each stored value is below 10⁹ + 7, so each fits in an int, and the code looks safe. Their sum does not fit: at n = 33 the six terms add up to more than 2³¹ − 1, Java wraps the sum to a negative number without any error, and the program prints −880346272 instead of 414621003. Every later total inherits the damage. Multiply the largest term by the number of terms before choosing the type.</p>`,
      testIndex: 7
    },
    {
      id: "w2", label: "Taking the remainder only at the end", defect: "modulo",
      code: "import java.io.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        int n = Integer.parseInt(in.readLine().trim());\n        long[] ways = new long[n + 1];\n        ways[0] = 1;\n        for (int s = 1; s <= n; s++)\n            for (int face = 1; face <= 6 && face <= s; face++) ways[s] += ways[s - face];   // exact counts\n        System.out.println(ways[n] % 1_000_000_007);             // too late: the counts overflowed\n    }\n}\n",
      why: `<p>The exact counts grow by almost a factor of 2 per unit of n, so they pass the <code>long</code> limit of about 9.2·10¹⁸ in the mid-60s: from n = 65 on, the stored numbers have already wrapped around, and the final remainder of a wrong number is wrong. Reducing at every step is what keeps all values small; the identity (x + y) mod M = ((x mod M) + (y mod M)) mod M guarantees it gives the same answer.</p>`,
      testIndex: 9
    },
    {
      id: "w3", label: "Recursion without memory", defect: "too-slow",
      code: "import java.io.*;\n\npublic class Main {\n    static final int MOD = 1_000_000_007;\n\n    static long count(int s) {                                     // recomputes the same totals again and again\n        if (s == 0) return 1;\n        long total = 0;\n        for (int face = 1; face <= 6 && face <= s; face++) total += count(s - face);\n        return total % MOD;\n    }\n\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        int n = Integer.parseInt(in.readLine().trim());\n        System.out.println(count(n));\n    }\n}\n",
      why: `<p>The recurrence is right, but every call branches into up to six calls, and count(s) is recomputed every time any larger total needs it. The number of calls grows like the answer itself, roughly 1.98ⁿ, so already n = 50 needs about 10¹⁵ calls and runs into the time limit. Storing each total once in a table (or memoising the recursion) makes it O(n).</p>`,
      testIndex: 8
    },
    {
      id: "w4", label: "Forgetting that a small total cannot use every face", defect: "off-by-one",
      find: "face <= 6 && face <= s",
      replace: "face <= 6",
      why: `<p>For totals below 6, not every face can be the last throw: for s = 1 only a 1 works. Without the guard <code>face &lt;= s</code>, the loop reads <code>ways[s − face]</code> with a negative index and throws <code>ArrayIndexOutOfBoundsException</code> on the very first total, so even n = 3 fails.</p>`,
      testIndex: 1
    }
  ],
  variations: [
    `<p><b>Coin Combinations I (CSES 1635).</b> The faces become arbitrary coin values: the same "last coin" split counts ordered ways, in O(n·x) for n coins and target x.</p>`,
    `<p><b>Coin Combinations II (CSES 1636).</b> Now 1+2 and 2+1 are the same way. Put the loop over coins outside and the loop over totals inside, so each combination is built in one fixed order and counted once.</p>`,
    `<p><b>Climbing Stairs (LeetCode 70) and Combination Sum IV (LeetCode 377).</b> The same recurrence with steps of 1 and 2 (the Fibonacci numbers), and with any set of step sizes.</p>`,
    `<p><b>A sliding sum.</b> For s ≥ 7, <code>ways[s] = 2·ways[s − 1] − ways[s − 7]</code>, because the window of six terms moves by one. With remainders the subtraction can go negative, so compute it with <code>Math.floorMod</code> or add MOD before taking %.</p>`
  ],
  explain: `<p>"I need the number of ordered sequences of throws from one to six that add up to n, modulo ten to the nine plus seven. I split by the last throw: if it's f, the rest is any sequence adding up to n minus f. So ways of s is the sum of ways of s minus one through s minus six, skipping negative totals, with ways of zero equal to one for the empty sequence. Plain recursion would recompute the same totals exponentially often, so I fill an array from one up to n. Two details: each stored value is below ten to the nine plus seven, but six of them add up to about six billion, which overflows an int, so I add them in a long and take the remainder at every step, not just at the end. That's O(n) time, six additions per total, and an int array of n plus one entries. I'd test n equal to one, n equal to six and seven, where all six terms first appear, and the largest n."</p>`,
  followups: [
    { q: "Can you use O(1) memory?", a: "Yes. Each total needs only the six before it, so keep six values in a small array used as a ring (index s % 6), or keep a running window sum and use ways[s] = 2·ways[s − 1] − ways[s − 7] with Math.floorMod for the subtraction." },
    { q: "What if n were 10¹⁸?", a: "Even O(n) would be far too slow. The recurrence is linear in the previous six values, so write it as a 6 × 6 matrix and raise the matrix to the n-th power by repeated squaring: about 60 squarings of 216 multiplications each, all modulo 10⁹ + 7." }
  ],
  insight: {
    trigger: "Count the ordered ways to build a total from steps of a few fixed sizes, modulo a prime.",
    technique: "A 1-D table over the total: ways[s] is the sum of ways[s − step] over the allowed steps, with ways[0] = 1, filled from small to large.",
    invariant: "When total s is computed, every smaller total is already correct modulo 10⁹ + 7.",
    trap: "Adding six remainders in an int, taking the remainder only at the end, and indexing below zero for the first totals."
  },
  related: ["P0070", "CSES1635", "CSES1636", "P0377"]
};
