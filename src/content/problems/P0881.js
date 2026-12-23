export default {
  id: "P0881",
  source: "LeetCode 881",
  site: "leetcode",
  num: 881,
  title: "Boats to Save People",
  url: "https://leetcode.com/problems/boats-to-save-people/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["two-pointers", "greedy", "sorting"],
  module: "m03",

  contract: `<p>You get an array <code>people</code>, where <code>people[i]</code> is the weight of person i, and a boat limit <code>limit</code>. Each boat carries <b>at most two</b> people, and their total weight must not exceed <code>limit</code>. Every person weighs at most <code>limit</code>, so anyone can travel alone. Return the minimum number of boats needed to carry everyone.</p>`,
  clarify: [
    { q: "Can a boat carry three very light people?", a: "No. At most two people per boat, however light they are." },
    { q: "Can someone be too heavy for any boat?", a: "No: people[i] ≤ limit, so one boat per person always works, and the answer is at most n." },
    { q: "Is the limit inclusive?", a: "Yes. Two people whose weights add up to exactly limit may share a boat." },
    { q: "May I sort the array?", a: "Sorting reorders the caller's array. That is usually fine in an interview, but say so; copy the array first if the caller still needs the original order." }
  ],
  constraints: `<p>1 ≤ <code>people.length</code> ≤ 5·10⁴ · 1 ≤ <code>people[i]</code> ≤ <code>limit</code> ≤ 3·10⁴</p>`,
  target: `<p>The constraints table allows O(n²) up to about n = 5000. Here n is ten times larger, so n² = 2.5·10⁹ steps is too many, and the target is O(n log n): sorting costs about n log₂ n ≈ 7.8·10⁵ comparisons, and one linear pass follows. The weights are at most 3·10⁴, so a counting sort would even allow O(n + limit). Sums of two weights stay below 6·10⁴, far inside an <code>int</code>.</p>`,
  handExample: {
    input: "people = [6, 2, 5, 3], limit = 8",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>Sorted, the weights are 2, 3, 5, 6. The heaviest, 6, fits with the lightest, 2 (total 8), and the next pair, 3 and 5, also totals 8. Two boats; one boat is impossible because a boat holds at most two people.</p>`
  },
  six: {
    contract: "Minimum boats for everyone; at most two people per boat, with total weight at most limit; everyone fits alone.",
    constraints: "n ≤ 5·10⁴: n² = 2.5·10⁹ is too slow, so aim for O(n log n); weights ≤ 3·10⁴ would also allow a counting sort.",
    example: "[6, 2, 5, 3] with limit 8 → 2 boats: 2 + 6 and 3 + 5.",
    brute: "Try every way to pair people up (exponential), or, for each heaviest person, scan everyone for the best partner (O(n²)).",
    bottleneck: "The heaviest waiting person must board some boat, and the lightest waiting person is the best partner to try. After sorting, both are at the ends of the array.",
    invariant: "people[lo..hi] are still waiting, and the boats launched so far extend to an optimal plan. It breaks with \"pair the two lightest\", or with lo < hi, which never counts the last person."
  },
  hints: {
    h1: `<p>Think about the heaviest person. Who is the best partner to try for them, and what does it mean if even that partner does not fit?</p>`,
    h2: `<p>Sort the weights. Keep <code>lo</code> at the lightest person still waiting and <code>hi</code> at the heaviest. Every boat takes <code>people[hi]</code>; it also takes <code>people[lo]</code> when the two fit together.</p>`,
    idea: `<p>While <code>lo &lt;= hi</code>: if <code>people[lo] + people[hi] &lt;= limit</code>, move <code>lo</code> forward; then move <code>hi</code> back and count a boat. An exchange argument shows that pairing the heaviest with the lightest, whenever they fit, never costs a boat.</p>`
  },
  steps: [
    { label: "Read the constraints", html: `<p>n up to 5·10⁴ rules out O(n²) and points to sorting plus a linear pass. Every person fits alone, so there is never a "no answer" case.</p>` },
    { label: "Sort the weights", html: `<p><code>Arrays.sort(people)</code> puts the lightest waiting person at <code>lo = 0</code> and the heaviest at <code>hi = n − 1</code>.</p>` },
    { label: "Decide the heaviest person's boat", html: `<p>If <code>people[lo] + people[hi] &lt;= limit</code>, the lightest rides with the heaviest: <code>lo++</code>. Otherwise nobody can ride with the heaviest, because everyone else weighs at least <code>people[lo]</code>. Either way the heaviest leaves: <code>hi--</code> and <code>boats++</code>.</p>` },
    { label: "Count the last person too", html: `<p>Loop while <code>lo &lt;= hi</code>, not <code>lo &lt; hi</code>. When both point at the same person, that person still needs a boat.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Before each iteration, the people in <code>people[lo..hi]</code> are exactly those still waiting, and the boats launched so far, together with some optimal plan for the waiting people, form an optimal plan for everyone.</p>
<p><b>Initialisation.</b> Nobody has left, and an optimal plan for everyone exists, so the invariant holds trivially.</p>
<p><b>Maintenance.</b> Let h be the heaviest waiting person and l the lightest. If <code>l + h &gt; limit</code>, nobody can share with h, since everyone else weighs at least l, so every valid plan sends h alone. If <code>l + h ≤ limit</code>, take an optimal plan for the waiting people in which h and l are not together. If h shares with x and l shares with y, swap partners: h with l, and x with y. This is valid because y ≤ h, so x + y ≤ x + h ≤ limit. If one of h and l travels alone, move the other one's partner to a boat of its own and put h with l: the number of boats does not grow. In every case some optimal plan uses the boat (h, l), so launching it keeps the invariant.</p>
<p><b>Termination.</b> Each iteration removes h, so the loop ends after at most n iterations, when <code>lo &gt; hi</code> and nobody waits. The invariant then says the boats launched form an optimal plan.</p>`,
  complexity: `<p><b>Time.</b> <code>Arrays.sort</code> on an <code>int[]</code> is O(n log n). The loop decrements <code>hi</code> in every iteration, so it runs at most n times with O(1) work each. Total O(n log n), dominated by the sort.</p>
<p><b>Space.</b> O(log n) stack for sorting the primitive array, plus three ints. A counting sort over weights 1..limit would use O(limit) extra space and O(n + limit) time.</p>
<p><b>The quadratic alternative.</b> Scanning all n people to find each boat's partner costs up to n² = 2.5·10⁹ checks at n = 5·10⁴, which is exactly what the target rules out.</p>`,
  traceNote: `<p>Each row launches one boat and moves <code>hi</code> down by one. <code>lo</code> moves only in rows where <code>share</code> is true. In the first row 1 + 5 = 6 is over the limit, so 5 travels alone; the remaining four people then pair up as 1 + 4 and 2 + 3.</p>`,
  wrong: [
    {
      id: "w1", label: "Pairing the two lightest people", defect: "greedy",
      code: "import java.util.*;\n\nclass Solution {\n    public int numRescueBoats(int[] people, int limit) {\n        Arrays.sort(people);\n        int i = 0, boats = 0;\n        while (i < people.length) {\n            if (i + 1 < people.length && people[i] + people[i + 1] <= limit) i += 2;   // the two lightest together\n            else i++;\n            boats++;\n        }\n        return boats;\n    }\n}\n",
      why: `<p>Putting the two lightest people together feels efficient, but it uses up the partners that heavy people need. On <code>[1, 1, 2, 2]</code> with limit 3, the two 1s share a boat and each 2 then travels alone: 3 boats. Pairing each 2 with a 1 needs only 2. A greedy choice needs an exchange argument before it is trusted, and this one fails it.</p>`,
      test: { a: [[1, 1, 2, 2], 3], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Stopping when the pointers meet", defect: "off-by-one",
      find: "        while (lo <= hi) {\n",
      replace: "        while (lo < hi) {                                // the last person alone is never counted\n",
      why: `<p>When <code>lo == hi</code>, one person is still waiting and needs a boat. With <code>lo &lt; hi</code> the loop stops before counting them, so <code>[7]</code> with limit 10 needs 0 boats according to this version. Checking the last iteration, with one person left, catches it.</p>`,
      test: { a: [[7], 10], e: 1 }
    },
    {
      id: "w3", label: "Scanning everyone for each boat's partner", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int numRescueBoats(int[] people, int limit) {\n        Arrays.sort(people);\n        int n = people.length, boats = 0;\n        boolean[] gone = new boolean[n];\n        for (int i = n - 1; i >= 0; i--) {               // the heaviest person still waiting\n            if (gone[i]) continue;\n            gone[i] = true;\n            boats++;\n            int best = -1;\n            for (int j = 0; j < n; j++)                  // scans everyone for the heaviest partner who fits\n                if (!gone[j] && people[i] + people[j] <= limit) best = j;\n            if (best >= 0) gone[best] = true;\n        }\n        return boats;\n    }\n}\n",
      why: `<p>This "best fit" version gives correct answers: the same exchange argument shows that giving the heaviest person the heaviest partner who fits is also optimal. But each boat scans all n people, so it does up to n² = 2.5·10⁹ checks at n = 5·10⁴. On the second performance test, where nobody can share, every scan runs to the end and the time limit is exceeded. This is the n ≤ 5000 row of the constraints table in action.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>A counting sort instead of Arrays.sort.</b> Weights are at most 3·10⁴, so count the people of each weight and run the same two pointers over weights, consuming counts: O(n + limit) time.</p>`,
    `<p><b>Max Number of K-Sum Pairs (LeetCode 1679).</b> Pairs must add up to exactly k instead of at most a limit. After sorting, the same inward walk works, with a different rule for which pointer moves.</p>`,
    `<p><b>The smallest possible largest pair sum (LeetCode 1877).</b> Split an even-length array into pairs so that the largest pair sum is as small as possible. Pair the smallest with the largest after sorting; an exchange argument of the same shape shows this is optimal.</p>`,
    `<p><b>Three people per boat.</b> The problem becomes a form of bin packing, which is NP-hard in general, and the simple two-pointer greedy no longer gives the optimum.</p>`
  ],
  explain: `<p>"Each boat holds at most two people within a weight limit, and everyone fits alone, so I want the fewest boats. n goes up to fifty thousand, which is past the n squared range of about five thousand, so I'm aiming for O(n log n). I sort the weights and use two pointers, lo at the lightest waiting person and hi at the heaviest. The heaviest person has to go in some boat. If the lightest person fits with them, I put them together and move lo; otherwise nobody fits with the heaviest, so they go alone. Either way I move hi and count a boat, and I loop while lo is at most hi, so the last single person is counted too. Why it's optimal: if the lightest fits with the heaviest, I can take any optimal plan and swap partners so that those two share, without adding a boat. Pairing the two lightest instead is a tempting greedy that fails, for example on 1, 1, 2, 2 with limit 3. The cost is the sort, O(n log n), plus a linear pass. I'd test one person, two people exactly at the limit, nobody able to share, and that 1, 1, 2, 2 case."</p>`,
  followups: [
    { q: "Why is it safe to pair the heaviest with the lightest?", a: "If they fit, take any optimal plan. If the heaviest h shares with x and the lightest l with y, swap to (h, l) and (x, y): y ≤ h, so x + y ≤ x + h ≤ limit. If either travels alone, rearranging does not add a boat. So some optimal plan contains the boat (h, l)." },
    { q: "Can you do better than O(n log n)?", a: "Yes, because weights are at most 3·10⁴: count the people per weight (a counting sort) and walk two pointers over the weights, consuming counts. That is O(n + limit) time and O(limit) space." }
  ],
  insight: {
    trigger: "Pair items under a capacity, at most two per container, using the fewest containers.",
    technique: "Sort, then two pointers: the heaviest always leaves, together with the lightest if they fit.",
    invariant: "The boats so far plus an optimal plan for people[lo..hi] is optimal for everyone.",
    trap: "Pairing the two lightest people, and a loop condition lo < hi that drops the last person."
  },
  related: ["P1679", "P0167", "P0001"]
};
