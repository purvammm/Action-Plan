export default {
  id: "RS32",
  source: "Rail Saathi original",
  site: "original",
  title: "Coach Parity",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["hashing"],
  module: "m28",

  statement: `<p>Rail Saathi's yard checks coaches in pairs on a twin weighbridge. Tonight n coaches are in the yard, and coach i weighs w<sub>i</sub> kilograms. Two checks are planned: the first needs a pair whose combined weight is an even number, the second a pair whose combined weight is divisible by 3. The supervisor wants to know how many different pairs of coaches qualify for each check.</p>
<p>A pair consists of two different coaches, and the pair of coaches 2 and 5 is the same pair as coaches 5 and 2. Coaches with equal weights are still different coaches.</p>
<p><b>Input.</b> The first line holds n. The second line holds w<sub>1</sub>, …, w<sub>n</sub>.</p>
<p><b>Output.</b> One line with two integers: the number of pairs whose combined weight is even, and the number of pairs whose combined weight is divisible by 3.</p>
<p><b>Constraints.</b> 1 ≤ n ≤ 2·10⁵ · 1 ≤ w<sub>i</sub> ≤ 10⁹ · time limit 2 seconds</p>
<p><b>Program.</b> A <code>public class Main</code> that reads standard input and writes standard output.</p>`,
  examples: [
    { input: "4\n1 2 3 4", output: "2 2", explain: `<p>The six pairs have sums 3, 4, 5, 5, 6 and 7. Two are even (1 + 3 and 2 + 4), and two are divisible by 3 (1 + 2 and 2 + 4).</p>` },
    { input: "3\n3 6 9", output: "1 3", explain: `<p>Only 3 + 9 = 12 is even among the sums 9, 12 and 15, and all three sums are divisible by 3.</p>` },
    { input: "1\n7", output: "0 0", explain: `<p>With a single coach there are no pairs at all.</p>` }
  ],

  contract: `<p><b>Input:</b> n, then n weights. <b>Output:</b> two numbers on one line: how many unordered pairs of different coaches have an even combined weight, and how many have a combined weight divisible by 3.</p>`,
  clarify: [
    { q: "Do two coaches with the same weight form a pair?", a: "Yes. Coaches are told apart by position, not by weight: five coaches of 5 kg form 10 pairs." },
    { q: "Is (i, j) the same pair as (j, i)?", a: "Yes. Count each pair of positions once, i < j." },
    { q: "How large can the answers get?", a: "With n = 2·10⁵ there are n(n − 1)/2 = 19 999 900 000 pairs, about nine times the int limit, so both counts need a long." },
    { q: "Can a single coach pair with itself?", a: "No. A pair is two different coaches, so n = 1 gives 0 0." }
  ],
  constraints: `<p>1 ≤ n ≤ 2·10⁵ · 1 ≤ w<sub>i</sub> ≤ 10⁹ · 2 seconds</p>`,
  target: `<p>Checking every pair is n(n − 1)/2 ≈ 2·10¹⁰ sums for n = 2·10⁵, far beyond 2 seconds. Whether a sum is even, or divisible by 3, depends only on the two remainders, so counting how many weights leave each remainder gives both answers with a few multiplications: O(n) to read and count, O(1) to combine. The products must be computed in <code>long</code>.</p>`,
  handExample: {
    input: "5\n2 3 4 5 6",
    answer: "4 3",
    accept: ["4 3", "4, 3"],
    explain: `<p>Three weights are even and two are odd, so 3 + 1 = 4 pairs have an even sum. By remainder mod 3: 3 and 6 leave 0, 4 leaves 1, and 2 and 5 leave 2. Pairs divisible by 3 are (0, 0) pairs, here 1, plus (1, 2) pairs, here 1 × 2 = 2: 3 in total.</p>`
  },
  six: {
    contract: "Count unordered pairs of different coaches whose weights add up to an even number, and to a multiple of 3.",
    constraints: "n ≤ 2·10⁵ and weights ≤ 10⁹: O(n); the counts reach about 2·10¹⁰, so use long.",
    example: "1 2 3 4 → 2 2.",
    brute: "Check every pair i < j with a long sum: O(n²) ≈ 2·10¹⁰ checks.",
    bottleneck: "Whether a pair qualifies depends only on the remainders of its two weights, so count weights by remainder and combine the counts.",
    invariant: "After reading i weights, the counters hold how many of them leave each remainder mod 2 and mod 3. It breaks if the products are computed in int, or if the mod-3 pairs are counted as equal remainders."
  },
  hints: {
    h1: `<p>Does it matter what the two weights actually are, or only something smaller about each of them?</p>`,
    h2: `<p>Only the remainders matter: a sum is even when both weights have the same parity, and divisible by 3 when the remainders mod 3 add up to 0 or 3. How many pairs can you form from c coaches with the same remainder, and from c₁ coaches with one remainder and c₂ with another?</p>`,
    idea: `<p>Count the weights by remainder: <code>byTwo[w % 2]++</code> and <code>byThree[w % 3]++</code>, in <code>long</code>. Even pairs: C(c₀, 2) + C(c₁, 2) with the counts mod 2. Pairs divisible by 3: C(c₀, 2) + c₁·c₂ with the counts mod 3, where C(c, 2) = c(c − 1)/2.</p>`
  },
  steps: [
    { label: "Read the weights quickly", html: `<p>Read n and the weights with <code>BufferedReader</code> and a <code>StringTokenizer</code>. A weight fits in an <code>int</code>; nothing about it needs to be stored.</p>` },
    { label: "Count by remainder", html: `<p>Keep <code>long[] byTwo = new long[2]</code> and <code>long[] byThree = new long[3]</code>, and for each weight add one to <code>byTwo[w % 2]</code> and <code>byThree[w % 3]</code>. All weights are positive, so <code>%</code> never returns a negative remainder.</p>` },
    { label: "Turn remainders into pair rules", html: `<p>(a + b) mod 2 = 0 exactly when a and b have the same remainder mod 2. (a + b) mod 3 = 0 exactly when the remainders are 0 and 0, or 1 and 2. A pair of remainders 1 and 1 sums to 2, and 2 and 2 to 4: neither works.</p>` },
    { label: "Combine the counts", html: `<p>Choosing two coaches out of c with the same remainder gives c(c − 1)/2 pairs; one from c₁ and one from c₂ gives c₁·c₂. So even = C(byTwo[0]) + C(byTwo[1]) and three = C(byThree[0]) + byThree[1]·byThree[2], all in <code>long</code>.</p>` }
  ],
  correctness: `<p><b>Remainders decide.</b> Write a = 2q + r and b = 2q' + r'. Then a + b = 2(q + q') + (r + r'), so a + b is even exactly when r + r' is even, that is, when r = r'. In the same way, with remainders mod 3, a + b is divisible by 3 exactly when r + r' is 0 or 3, that is, when (r, r') is (0, 0), (1, 2) or (2, 1).</p>
<p><b>Counting the pairs.</b> The qualifying pairs split into disjoint classes by their unordered pair of remainders. A pair with both remainders equal to r is a choice of 2 coaches out of the c<sub>r</sub> with that remainder: c<sub>r</sub>(c<sub>r</sub> − 1)/2 ways. A pair with remainders 1 and 2 is one coach from each group: c₁·c₂ ways, with each unordered pair counted once because the two groups are different. Adding the classes counts every qualifying pair exactly once.</p>
<p><b>Invariant of the loop.</b> After i weights, <code>byTwo[r]</code> and <code>byThree[r]</code> equal the number of the first i weights with remainder r. Each weight adds exactly one to one counter of each array, so after n weights the counts are exact, and the formulas above give the answers. Every product is at most about 2·10¹⁰, far inside a <code>long</code>.</p>`,
  complexity: `<p><b>Time.</b> O(n): one read, two remainders and two increments per weight, then a constant number of multiplications. Reading 2·10⁵ numbers with <code>BufferedReader</code> takes a few tens of milliseconds.</p>
<p><b>Space.</b> O(1): five counters. The weights themselves are never stored.</p>`,
  wrong: [
    {
      id: "w1", label: "Counting and multiplying in int", defect: "overflow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        int n = Integer.parseInt(in.readLine().trim());\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        int[] byTwo = new int[2], byThree = new int[3];\n        for (int i = 0; i < n; i++) {\n            int w = Integer.parseInt(st.nextToken());\n            byTwo[w % 2]++;\n            byThree[w % 3]++;\n        }\n        int even = byTwo[0] * (byTwo[0] - 1) / 2 + byTwo[1] * (byTwo[1] - 1) / 2;   // int products\n        int three = byThree[0] * (byThree[0] - 1) / 2 + byThree[1] * byThree[2];\n        System.out.println(even + \" \" + three);\n    }\n}\n",
      why: `<p>Each count fits in an int, but the products do not: with about 10⁵ even weights, c(c − 1) is about 10¹⁰, nearly five times 2³¹ − 1, and Java wraps it around without any error. Every small test passes, and the first performance test prints wrong numbers. Multiply the largest count by itself before choosing the type: here the answers themselves reach 2·10¹⁰.</p>`,
      testIndex: 13
    },
    {
      id: "w2", label: "Pairing equal remainders for 3 as well", defect: "wrong-technique",
      find: "        long three = pairs(byThree[0]) + byThree[1] * byThree[2];",
      replace: "        long three = pairs(byThree[0]) + pairs(byThree[1]) + pairs(byThree[2]);   // same remainder, as for 2",
      why: `<p>For parity, equal remainders are exactly the right pairs, so it is tempting to reuse the rule. Mod 3 it is wrong: two weights with remainder 1 sum to remainder 2, and two with remainder 2 to remainder 1. The pairs that work are (0, 0) and one weight with remainder 1 plus one with remainder 2. In the first example this version counts 1 + 4 (remainders 1 and 1) and misses 1 + 2, printing 1 instead of 2 for the second number.</p>`,
      testIndex: 1
    },
    {
      id: "w3", label: "Checking every pair", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        int n = Integer.parseInt(in.readLine().trim());\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        long[] w = new long[n];\n        for (int i = 0; i < n; i++) w[i] = Long.parseLong(st.nextToken());\n        long even = 0, three = 0;\n        for (int i = 0; i < n; i++)\n            for (int j = i + 1; j < n; j++) {                   // n(n - 1)/2 pairs\n                long sum = w[i] + w[j];\n                if (sum % 2 == 0) even++;\n                if (sum % 3 == 0) three++;\n            }\n        System.out.println(even + \" \" + three);\n    }\n}\n",
      why: `<p>Correct, with <code>long</code> sums even, and fine for every small test. For n = 2·10⁵ it computes about 2·10¹⁰ sums, so the performance tests hit the time limit. Counting by remainder replaces the pairs with five counters.</p>`,
      testIndex: 13
    },
    {
      id: "w4", label: "Counting each pair twice", defect: "contract",
      find: "        return c * (c - 1) / 2;",
      replace: "        return c * (c - 1);                                   // ordered pairs",
      why: `<p>c(c − 1) counts ordered pairs: (2, 5) and (5, 2) both. The statement counts a pair of coaches once. For 3 6 9 this version prints 2 6 instead of 1 3. Note that the cross term c₁·c₂ is already unordered, which is why simply halving the final answer would not be a correct fix either.</p>`,
      testIndex: 2
    }
  ],
  variations: [
    `<p><b>Pairs of Songs With Total Durations Divisible by 60 (LeetCode 1010).</b> The same idea with 60 remainders: remainder r pairs with 60 − r, and remainders 0 and 30 pair among themselves.</p>`,
    `<p><b>Any divisor k.</b> Count the weights in k buckets by remainder; pairs come from buckets r and k − r for r &lt; k − r, plus C(c, 2) inside bucket 0 and, when k is even, inside bucket k/2. O(n + k).</p>`,
    `<p><b>Number of Good Pairs (LeetCode 1512).</b> Pairs of equal values: count each value in a <code>HashMap</code> and add C(c, 2) per value, or add the count so far while scanning.</p>`,
    `<p><b>Subarrays instead of pairs.</b> Subarray Sums Divisible by K (LeetCode 974) applies the same remainder counting to prefix sums; there the values can be negative, so use <code>Math.floorMod</code> instead of <code>%</code>.</p>`
  ],
  explain: `<p>"Two hundred thousand coaches means about two times ten to the ten pairs, so I can't check pairs. Whether a pair qualifies depends only on the remainders of the two weights. A sum is even exactly when both weights have the same parity, and it's divisible by three exactly when the remainders mod three are zero and zero, or one and two. So I read the weights once and count how many leave each remainder mod two and mod three. The even pairs are c zero choose two plus c one choose two from the parity counts; the pairs divisible by three are c zero choose two plus c one times c two from the mod-three counts. The trap is mod three: two remainders of one don't add up to a multiple of three. The answers reach twenty billion, so the counters and products are long. That's O(n) time and constant space. I'd test a single coach, all equal weights, and the largest weights."</p>`,
  followups: [
    { q: "What if the divisor were 60 instead of 3?", a: "Count 60 buckets by remainder. Remainder r pairs with 60 − r: add c_r · c_(60 − r) for r from 1 to 29, plus C(c_0, 2) and C(c_30, 2) for the two remainders that pair with themselves. Still O(n)." },
    { q: "What if weights could be negative?", a: "Java's % keeps the sign of the dividend, so −4 % 3 is −1, and indexing an array with it throws. Use Math.floorMod(w, 3), which always returns 0, 1 or 2." }
  ],
  insight: {
    trigger: "Count pairs whose sum (or difference) is divisible by a small number, with n too large for a pair loop.",
    technique: "Count the values by remainder, then combine the buckets: C(c, 2) inside a bucket that pairs with itself, c₁·c₂ across two complementary buckets.",
    invariant: "After reading i values, each bucket holds how many of them leave that remainder.",
    trap: "int products, pairing equal remainders when the divisor is not 2, and counting ordered pairs."
  },
  related: ["P1010", "P1512", "P0974", "RS04"]
};
