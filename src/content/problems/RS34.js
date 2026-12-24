export default {
  id: "RS34",
  source: "Rail Saathi original",
  site: "original",
  title: "Freight Loading",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["binary-search-answer", "greedy"],
  module: "m28",

  statement: `<p>A Rail Saathi goods train has w wagons, all built to the same capacity C kilograms. On the platform, n parcels wait in a fixed order, and they must go into the train in that order: wagon 1 takes the first few parcels, wagon 2 the next few, and so on. So every wagon receives a block of consecutive parcels, and a wagon may also stay empty. The parcels in one wagon may weigh at most C kilograms in total.</p>
<p>The depot wants to order wagons that are no bigger than necessary. Find the smallest capacity C that allows all n parcels to be loaded.</p>
<p><b>Input.</b> The first line holds n and w. The second line holds the weights p<sub>1</sub>, …, p<sub>n</sub> in loading order.</p>
<p><b>Output.</b> One integer: the smallest capacity C.</p>
<p><b>Constraints.</b> 1 ≤ n ≤ 2·10⁵ · 1 ≤ w ≤ 2·10⁵ · 1 ≤ p<sub>i</sub> ≤ 10⁹ · time limit 2 seconds</p>
<p><b>Program.</b> A <code>public class Main</code> that reads standard input and writes standard output.</p>`,
  examples: [
    { input: "5 2\n4 2 7 3 5", output: "13", explain: `<p>Loading 4, 2, 7 into the first wagon and 3, 5 into the second needs capacity 13. With capacity 12 the first wagon can take only 4 and 2, the second only 7 and 3, and the 5 would need a third wagon.</p>` },
    { input: "3 5\n6 1 2", output: "6", explain: `<p>There are more wagons than parcels, so every parcel can travel alone, and the heaviest parcel, 6, decides the capacity.</p>` },
    { input: "3 1\n1000000000 1000000000 1000000000", output: "3000000000", explain: `<p>A single wagon must take all three parcels, so the capacity is their total weight, which no longer fits in an int.</p>` }
  ],

  contract: `<p><b>Input:</b> n and w, then n weights in loading order. <b>Rule:</b> the parcels are split, in order, into at most w consecutive blocks, one per wagon, and every block may weigh at most C. <b>Output:</b> the smallest C for which such a split exists.</p>`,
  clarify: [
    { q: "May the order of the parcels change?", a: "No. Each wagon takes a block of consecutive parcels, in the given order." },
    { q: "Must every wagon be used?", a: "No. A wagon may stay empty, so having more wagons than parcels is allowed: then each parcel can travel alone." },
    { q: "How large can the answer be?", a: "Up to the total weight, 2·10⁵ × 10⁹ = 2·10¹⁴, so the answer and every sum of weights need a long." },
    { q: "Can a parcel be split between wagons?", a: "No. A parcel goes into one wagon whole, so the capacity can never be smaller than the heaviest parcel." }
  ],
  constraints: `<p>1 ≤ n ≤ 2·10⁵ · 1 ≤ w ≤ 2·10⁵ · 1 ≤ p<sub>i</sub> ≤ 10⁹ · 2 seconds</p>`,
  target: `<p>Trying every capacity from the heaviest parcel up to the total is up to 2·10¹⁴ candidates, each needing an O(n) check. But the answer is monotone: if capacity C is enough, so is every larger one. So binary search over the range from the heaviest parcel to the total weight needs about log₂(2·10¹⁴) ≈ 48 checks, and a greedy check is O(n): about 10⁷ simple steps in all.</p>`,
  handExample: {
    input: "4 2\n8 3 5 4",
    answer: "11",
    accept: ["11", "eleven"],
    explain: `<p>The split 8, 3 | 5, 4 has loads 11 and 9, so capacity 11 is enough. With capacity 10, the first wagon takes only the 8 (8 + 3 = 11 is too much), the second takes 3 and 5, and the 4 would need a third wagon.</p>`
  },
  six: {
    contract: "Split the parcels, in order, into at most w consecutive blocks; print the smallest capacity C such that every block weighs at most C.",
    constraints: "n, w ≤ 2·10⁵ and weights ≤ 10⁹: sums up to 2·10¹⁴ need a long; O(n log(total)) work.",
    example: "4 2 7 3 5 with two wagons → 13 (4 2 7 | 3 5).",
    brute: "Try capacities from the heaviest parcel upwards and check each greedily: up to 2·10¹⁴ checks of O(n).",
    bottleneck: "Checking capacities one by one. Feasibility is monotone in C, so binary search finds the boundary in about 48 checks.",
    invariant: "Capacity hi is enough and every capacity below lo is not, with lo starting at the heaviest parcel. It breaks if lo starts below the heaviest parcel, if the load is an int, or if a capacity that works is skipped with hi = mid − 1."
  },
  hints: {
    h1: `<p>Suppose someone hands you a capacity C. How quickly can you decide whether the parcels can be loaded with it? And if C works, what about C + 1?</p>`,
    h2: `<p>For a fixed C, filling each wagon until the next parcel would not fit uses the fewest wagons possible. Larger capacities never need more wagons, so the capacities that work form a range [answer, ∞). Search for the start of that range between the heaviest parcel and the total weight.</p>`,
    idea: `<p><code>lo</code> = heaviest parcel, <code>hi</code> = total weight, both <code>long</code>. While <code>lo &lt; hi</code>: <code>mid = lo + (hi − lo) / 2</code>; if the greedy fill with capacity <code>mid</code> needs at most w wagons, set <code>hi = mid</code>, otherwise <code>lo = mid + 1</code>. Print <code>lo</code>.</p>`
  },
  steps: [
    { label: "Read the parcels and the bounds", html: `<p>Read the weights into an <code>int[]</code> and compute the heaviest parcel and the total weight as <code>long</code>s. The answer is at least the heaviest parcel (no parcel can be split) and at most the total (one wagon takes everything).</p>` },
    { label: "Check one capacity greedily", html: `<p>Fill wagon after wagon: add each parcel to the current wagon if it fits, otherwise start a new wagon with it. Count the wagons used. Keep the load in a <code>long</code>, since a single wagon can hold up to 2·10¹⁴ kilograms.</p>` },
    { label: "Search for the smallest capacity that works", html: `<p>With <code>lo</code> and <code>hi</code> as above, test <code>mid = lo + (hi − lo) / 2</code>. If it needs at most w wagons, the answer is at most <code>mid</code>: <code>hi = mid</code>. Otherwise every capacity up to <code>mid</code> fails: <code>lo = mid + 1</code>.</p>` },
    { label: "Print the boundary", html: `<p>When <code>lo == hi</code>, that capacity works and the one below it does not, so print <code>lo</code>.</p>` }
  ],
  correctness: `<p><b>The greedy check is exact.</b> Fix a capacity C at least as large as the heaviest parcel. Claim: after the greedy has placed the first i parcels, it uses the fewest wagons possible for them, and among loadings with that many wagons its last wagon is as light as possible. Adding the next parcel to the last wagon when it fits keeps both properties, and when it does not fit, no loading with the same number of wagons can take it either, because their last wagons are at least as heavy. So the greedy count is the minimum number of wagons for C.</p>
<p><b>Monotone.</b> Any loading that fits capacity C also fits every larger capacity, so if C works, every C' &gt; C works. The capacities that work are exactly those from the answer upwards.</p>
<p><b>Search invariant.</b> Capacity <code>hi</code> works, and every capacity below <code>lo</code> fails. It holds at the start: the total weight works (one wagon, the others empty), and anything below the heaviest parcel fails. If <code>mid</code> works, setting <code>hi = mid</code> keeps the first half; if it fails, then by monotonicity everything up to <code>mid</code> fails, so <code>lo = mid + 1</code> keeps the second. The range shrinks every step, and when <code>lo == hi</code> this capacity works while every smaller one fails: it is the answer.</p>`,
  complexity: `<p><b>Time.</b> The search range is at most 2·10¹⁴ wide, so the loop runs at most ⌈log₂(2·10¹⁴)⌉ = 48 times, and each check is one pass over the n parcels: about 48 × 2·10⁵ ≈ 10⁷ additions and comparisons. Reading the input is O(n).</p>
<p><b>Space.</b> O(n) for the weights, 0.8 MB; the check itself uses O(1) extra memory.</p>`,
  wrong: [
    {
      id: "w1", label: "Starting the search below the heaviest parcel", defect: "invariant",
      find: "        long lo = heaviest, hi = total;              // the answer lies in [heaviest, total]",
      replace: "        long lo = 1, hi = total;                     // starts below the heaviest parcel",
      why: `<p>The greedy check assumes every parcel fits into an empty wagon. Below the heaviest parcel it quietly puts that parcel into a wagon of its own anyway, so the wagon count looks fine although the wagon is overloaded. With parcels 1 and 10 and two wagons, every capacity from 1 to 10 "needs" two wagons, and the search returns 1 instead of 10. Starting at the heaviest parcel is part of the invariant: every capacity below <code>lo</code> must really fail.</p>`,
      testIndex: 5
    },
    {
      id: "w2", label: "Keeping a wagon's load in an int", defect: "overflow",
      find: "        long load = 0;",
      replace: "        int load = 0;                                 // a wagon's load can pass 2^31 - 1",
      why: `<p>One parcel fits in an int, but one wagon can carry many parcels. With three parcels of 10⁹ and capacity 2·10⁹, the third parcel makes <code>load + x</code> equal 3·10⁹, which wraps to a negative number, so the check decides that the parcel fits and one wagon is enough. The search then settles on 2000000000 instead of 3000000000. Every sum of weights here needs a <code>long</code>.</p>`,
      testIndex: 3
    },
    {
      id: "w3", label: "Trying every capacity in turn", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        int n = Integer.parseInt(st.nextToken()), w = Integer.parseInt(st.nextToken());\n        int[] p = new int[n];\n        st = new StringTokenizer(in.readLine());\n        long heaviest = 0;\n        for (int i = 0; i < n; i++) { p[i] = Integer.parseInt(st.nextToken()); heaviest = Math.max(heaviest, p[i]); }\n        long cap = heaviest;\n        while (wagonsNeeded(p, cap) > w) cap++;                        // one capacity at a time\n        System.out.println(cap);\n    }\n\n    private static int wagonsNeeded(int[] p, long cap) {\n        int wagons = 1;\n        long load = 0;\n        for (int x : p) {\n            if (load + x > cap) { wagons++; load = 0; }\n            load += x;\n        }\n        return wagons;\n    }\n}\n",
      why: `<p>The check is right and so is the first capacity that passes, but the distance from the heaviest parcel to the answer can be enormous. In the first performance test the answer is about 10¹¹, so this loop would run about 10¹¹ checks of 2·10⁵ parcels each. Because feasibility is monotone, binary search needs only about 48 checks.</p>`,
      testIndex: 13
    },
    {
      id: "w4", label: "Moving hi past a capacity that works", defect: "off-by-one",
      find: "            if (wagonsNeeded(p, mid) <= w) hi = mid;  // mid works: the answer is mid or smaller",
      replace: "            if (wagonsNeeded(p, mid) <= w) hi = mid - 1;   // steps past a capacity that works",
      why: `<p>When <code>mid</code> works, it may be the answer itself, so it must stay in the range. With four parcels of 1 and two wagons the first <code>mid</code> is 2, the true answer; <code>hi = mid − 1</code> throws it away, and the search ends at 1, a capacity that needs four wagons. The invariant "<code>hi</code> works" is broken by that single step.</p>`,
      testIndex: 4
    }
  ],
  variations: [
    `<p><b>Capacity To Ship Packages Within D Days (LeetCode 1011) and Split Array Largest Sum (LeetCode 410).</b> The same problem with days or subarrays instead of wagons: the same bounds, the same greedy check and the same search.</p>`,
    `<p><b>Koko Eating Bananas (LeetCode 875).</b> Binary search on a speed, with a different monotone check: the hours needed at speed k, summed with <code>(pile + k − 1) / k</code>.</p>`,
    `<p><b>Season Pass Length (RS05).</b> Another Rail Saathi search on the answer: the shortest pass length that covers every travel day with at most p passes, checked greedily.</p>`,
    `<p><b>Reporting the loading plan.</b> After the search, run the greedy once more with the answer and record the first parcel of each wagon. Empty wagons are allowed, so that plan is valid as it stands, even when it uses fewer than w wagons.</p>`
  ],
  explain: `<p>"I need the smallest capacity that lets the parcels go into at most w wagons in order. If I fix a capacity, a greedy fill decides quickly whether it works: keep adding parcels to the current wagon and start a new one only when the next parcel doesn't fit; that uses the fewest wagons. And if a capacity works, every larger one works too, so I can binary search on the capacity. The lower end is the heaviest parcel, because a parcel can't be split, and the upper end is the total weight, because one wagon can take everything. The invariant is that hi always works and everything below lo fails; when mid works I set hi to mid, otherwise lo to mid plus one. The total can be two times ten to the fourteen, so the bounds and every wagon load are longs. That's about forty-eight checks of O(n) each. I'd test more wagons than parcels, a single wagon with huge parcels, and a light parcel before a heavy one, which catches a search that starts too low."</p>`,
  followups: [
    { q: "Why is the greedy fill the right check?", a: "For a fixed capacity, putting each parcel into the current wagon whenever it fits never hurts: by induction, after every parcel the greedy uses the fewest wagons possible and its last wagon is as light as any loading with that many wagons. So if the greedy needs more than w wagons, no loading can manage with w." },
    { q: "Could you avoid the binary search?", a: "A DP over (parcel, wagon) gives the exact answer in O(w · n²), far too slow here. The binary search works because feasibility is monotone in the capacity, which turns an optimisation problem into about 48 yes-or-no questions." }
  ],
  insight: {
    trigger: "The smallest (or largest) value of a parameter for which a yes-or-no check passes, where passing is monotone in the parameter.",
    technique: "Binary search on the answer between safe bounds, with a greedy O(n) check.",
    invariant: "hi always passes and everything below lo fails; stop when they meet.",
    trap: "A lower bound below the heaviest parcel, int loads, and hi = mid − 1 after a capacity that works."
  },
  related: ["P1011", "P0410", "P0875", "RS05"]
};
