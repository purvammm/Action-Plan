export default {
  id: "RS27",
  source: "Rail Saathi original",
  site: "original",
  title: "Crew Pairs",
  difficulty: "Medium",
  tier: 2,
  minutes: 20,
  patterns: ["greedy", "two-pointers"],
  module: "m23",

  statement: `<p>Rail Saathi runs its overnight trains with two people in every locomotive cab. Each crew member has an experience score, and the safety rules let two members work a night shift together only when their scores add up to at least <code>minTotal</code>. A member can be in at most one pair; members who are not paired work day shifts instead. The roster office wants as many night-shift pairs as possible.</p>
<p><b>Input.</b> An array <code>experience</code>, where <code>experience[i]</code> is the score of member i, and the requirement <code>minTotal</code>.</p>
<p><b>Output.</b> The largest number of pairs that can be formed so that the two scores in every pair add up to at least <code>minTotal</code> and no member is in two pairs.</p>
<p><b>Constraints.</b> 1 ≤ n = <code>experience.length</code> ≤ 10⁵ · 0 ≤ <code>experience[i]</code> ≤ 10⁹ · 1 ≤ <code>minTotal</code> ≤ 2·10⁹</p>
<p><b>Method.</b> <code>public int maxCrewPairs(int[] experience, int minTotal)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "experience = [4, 9, 2, 7, 5, 1], minTotal = 10", output: "2", explain: `<p>For example 1 with 9 and 4 with 7. Three pairs would need all six members, but the members with 1 and 2 can each reach 10 only with the 9, so at most one of them is paired.</p>` },
    { input: "experience = [5, 5, 5], minTotal = 10", output: "1", explain: `<p>Any two of them add up to exactly 10, which is enough. The third member has nobody left to pair with.</p>` },
    { input: "experience = [3, 3], minTotal = 7", output: "0", explain: `<p>The only possible pair adds up to 6, below 7, so nobody works a night shift.</p>` }
  ],

  contract: `<p>Given the scores and <code>minTotal</code>, return the largest number of disjoint pairs of members whose two scores add up to at least <code>minTotal</code>. Any two members may form a pair, members may stay unpaired, and the order of the array does not matter.</p>`,
  clarify: [
    { q: "Does a pair that reaches minTotal exactly count?", a: "Yes. The rule is \"at least\", so 0 and 1 with minTotal = 1 form a valid pair." },
    { q: "Must every member be paired?", a: "No. Unpaired members work day shifts; only the number of pairs counts." },
    { q: "Can any two members pair, or only neighbours in the array?", a: "Any two. The array is just a list of scores, so its order carries no meaning." },
    { q: "Can the sum of two scores overflow an int?", a: "Two scores add up to at most 2·10⁹, which is below 2³¹ − 1 ≈ 2.147·10⁹, so an int holds it, but only just. Adding in long removes the doubt for one cast." },
    { q: "May the method change the input array?", a: "It should not. If your method needs the scores in another order, rearrange a copy, so the caller's array is unchanged; that costs O(n) extra memory." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · 0 ≤ <code>experience[i]</code> ≤ 10⁹ · 1 ≤ <code>minTotal</code> ≤ 2·10⁹</p>`,
  target: `<p>With n = 10⁵ there are about 5·10⁹ pairs of members, so even checking every pair once is too slow, and trying every way to choose disjoint pairs is far worse. O(n log n), about 1.7·10⁶ basic steps for 10⁵ members, fits easily: that is the target.</p>`,
  handExample: {
    input: "experience = [3, 8, 5, 2, 6, 4, 7, 1], minTotal = 10",
    answer: "3",
    accept: ["3", "three"],
    explain: `<p>The member with 1 would need a partner with at least 9, and nobody has that, so at most seven members can be paired: three pairs. Three pairs are possible, for example 2 + 8, 3 + 7 and 4 + 6, each exactly 10.</p>`
  },
  six: {
    contract: "The most disjoint pairs whose two scores add up to at least minTotal; members may stay unpaired.",
    constraints: "n ≤ 10⁵, scores ≤ 10⁹, sums ≤ 2·10⁹ (an int, only just): sort in O(n log n), then one O(n) scan.",
    example: "[3, 8, 5, 2, 6, 4, 7, 1], 10 → 3 (2 + 8, 3 + 7, 4 + 6; the 1 has no partner).",
    brute: "Try every partner for the first free member, or leave it out, and recurse: exponential; a memo over the set of free members is O(2ⁿ · n).",
    bottleneck: "Only two members matter at each step: the weakest left decides whether a partner exists at all, and the strongest left is the partner that helps the weakest most.",
    invariant: "Members outside a[lo..hi] are settled, and some best pairing agrees with every choice so far. It breaks if the strongest is dropped when the pair falls short, or if lo and hi may meet."
  },
  hints: {
    h1: `<p>Think about the weakest member. When can that member be paired at all, and with whom is it easiest?</p>`,
    h2: `<p>Sort the scores. If the weakest falls short even with the strongest, nobody can partner the weakest, so leave the weakest out. If the weakest and the strongest together are enough, can you argue that some best pairing contains exactly that pair?</p>`,
    idea: `<p>Sort a copy and keep two pointers, <code>lo = 0</code> and <code>hi = n − 1</code>. While <code>lo &lt; hi</code>: if <code>a[lo] + a[hi] ≥ minTotal</code>, count a pair and move both pointers inwards; otherwise move only <code>lo</code>, because <code>a[lo]</code> has no partner. An exchange argument shows that pairing the weakest who is enough with the strongest never loses a pair.</p>`
  },
  steps: [
    { label: "Sort a copy", html: `<p>The order of the array means nothing, so sort a copy with <code>Arrays.sort</code>. The weakest member left is then at <code>lo</code> and the strongest at <code>hi</code>, and every member between them is still free.</p>` },
    { label: "Settle the weakest member", html: `<p>If <code>a[lo] + a[hi] &lt; minTotal</code>, the weakest member falls short even with the strongest, so it falls short with everyone: no partner exists. Leave it out with <code>lo++</code>. The strongest stays, because a stronger partner may still turn up for it.</p>` },
    { label: "Pair the weakest who is enough with the strongest", html: `<p>If <code>a[lo] + a[hi] ≥ minTotal</code>, count one pair and move both pointers inwards. The strongest member takes the weakest partner that works, which keeps the stronger members free for others who need them more.</p>` },
    { label: "Check the choice with an exchange", html: `<p>Suppose a best pairing does not contain (lo, hi). If hi is paired with j and lo with i, swap partners: (lo, hi) is valid by the test, and (i, j) is valid because <code>a[j] ≥ a[lo]</code> and <code>a[lo] + a[i] ≥ minTotal</code>. If only one of them is paired, give that member's partner up for the other one. The number of pairs never drops.</p>` },
    { label: "Stop when the pointers meet", html: `<p>Loop while <code>lo &lt; hi</code>. When they meet, at most one member is left, and nobody can pair with themself. Return the count; summing two scores in <code>long</code> keeps the comparison safe for any int inputs.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Sort so that a[0] ≤ … ≤ a[n − 1]. Before each iteration there is a best pairing M of all members such that every pair counted so far is in M, every member left out so far is unpaired in M, and so every other pair of M lies inside a[lo..hi].</p>
<p><b>Initialisation.</b> Nothing is settled yet, so any best pairing works.</p>
<p><b>Maintenance, when a[lo] + a[hi] &lt; minTotal.</b> If M paired lo with some j in lo + 1..hi, then a[lo] + a[j] ≤ a[lo] + a[hi] &lt; minTotal, so that pair would be invalid. So lo is unpaired in M, and leaving it out keeps the invariant.</p>
<p><b>Maintenance, when a[lo] + a[hi] ≥ minTotal.</b> We change M, without changing its size, into a best pairing that contains (lo, hi). Lo and hi cannot both be unpaired, since adding (lo, hi) would make M larger. If only hi is paired, with j, replace (j, hi) by (lo, hi). If only lo is paired, with i, replace (lo, i) by (lo, hi). If lo is paired with i and hi with j, replace both pairs by (lo, hi) and (i, j): the second is valid because a[j] ≥ a[lo], so a[i] + a[j] ≥ a[i] + a[lo] ≥ minTotal. Every exchange uses only members of a[lo..hi], so the earlier choices still agree with the new M.</p>
<p><b>Termination.</b> Each iteration settles at least one member, so the loop ends after at most n iterations, with at most one member left, who cannot form a pair. At that point every pair of M has been counted, so the count equals the size of a best pairing.</p>`,
  complexity: `<p><b>Time.</b> <code>clone</code> is O(n). <code>Arrays.sort</code> on an <code>int[]</code> (a dual-pivot quicksort) is O(n log n), about 1.7·10⁶ comparisons for n = 10⁵. The scan moves <code>lo</code> or both pointers in every iteration, so it runs at most n − 1 times: O(n). In total O(n log n).</p>
<p><b>Space.</b> The sorted copy, 4 bytes per member, about 400 KB for 10⁵: O(n). Sorting the caller's array in place would make it O(1) extra, at the price of a side effect the caller did not ask for.</p>`,
  traceNote: `<p>Each row is one decision on the sorted copy [1, 2, 4, 5, 7, 9]. The 2 falls short even with the 7, the strongest member still free at that point, so it is left out while the 7 stays and pairs with the 4. The loop stops when <code>lo</code> and <code>hi</code> meet at the 5, which has no partner left.</p>`,
  wrong: [
    {
      id: "w1", label: "Pairing the two strongest members first", defect: "greedy",
      code: "import java.util.*;\n\nclass Solution {\n    public int maxCrewPairs(int[] experience, int minTotal) {\n        int[] a = experience.clone();\n        Arrays.sort(a);\n        int pairs = 0, i = a.length - 1;\n        while (i >= 1) {\n            if ((long) a[i] + a[i - 1] >= minTotal) {        // the two strongest left work together\n                pairs++;\n                i -= 2;\n            } else {\n                i--;\n            }\n        }\n        return pairs;\n    }\n}\n",
      why: `<p>Putting the two strongest members together feels safe because their pair is the easiest to make valid. But it spends two strong members on one shift. For [1, 2, 9, 10] and 10, the 10 and the 9 form one pair and 1 + 2 is far too weak, so the count is 1, while 1 + 10 and 2 + 9 make 2. A strong member should be matched with the weakest partner that is just enough.</p>`,
      test: { a: [[1, 2, 9, 10], 10], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Dropping the strongest when a pair falls short", defect: "invariant",
      find: "                lo++;                                          // a[lo] falls short even with the strongest: no partner exists",
      replace: "                hi--;                                          // as in Boats to Save People: the strongest goes alone",
      why: `<p>In Boats to Save People the pair fails when it is too <i>heavy</i>, and then the heaviest person is the one who cannot share. Here the pair fails when it is too <i>weak</i>, and the member who can never be paired is the weakest one: a[lo] falls short with the strongest partner there is. Dropping a[hi] throws away the member most likely to help. For [1, 5, 5] and 10, 1 + 5 falls short, the version drops a 5, then 1 + 5 falls short again, and it returns 0 instead of 1 (5 + 5).</p>`,
      test: { a: [[1, 5, 5], 10], e: 1 }
    },
    {
      id: "w3", label: "Letting the pointers meet", defect: "off-by-one",
      find: "        while (lo < hi) {",
      replace: "        while (lo <= hi) {",
      why: `<p>With <code>lo &lt;= hi</code> the loop runs once more when both pointers stand on the same member, and that member is paired with themself whenever twice its score is enough. For a single member with 5 and <code>minTotal = 10</code> it reports one pair. Ask what the last iteration means: a pair needs two different members, so the loop runs while <code>lo &lt; hi</code>.</p>`,
      test: { a: [[5], 10], e: 0 }
    },
    {
      id: "w4", label: "Searching for each member's partner from the start", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int maxCrewPairs(int[] experience, int minTotal) {\n        int[] a = experience.clone();\n        Arrays.sort(a);\n        boolean[] used = new boolean[a.length];\n        int pairs = 0;\n        for (int hi = a.length - 1; hi > 0; hi--) {             // strongest first\n            if (used[hi]) continue;\n            for (int lo = 0; lo < hi; lo++) {                   // the weakest free partner who is enough\n                if (!used[lo] && (long) a[lo] + a[hi] >= minTotal) {\n                    used[lo] = used[hi] = true;\n                    pairs++;\n                    break;\n                }\n            }\n        }\n        return pairs;\n    }\n}\n",
      why: `<p>This makes the right choice, the weakest free partner who is enough, so every answer is correct. It is the search that costs too much: a member who fell short once is checked again for every weaker member that follows, although it can only fall short again. When no pair works it compares every pair, n²/2 = 5·10⁹ checks for 10⁵ members. The second pointer remembers that those members are settled, which makes the scan O(n).</p>`,
      perf: 3
    }
  ],
  variations: [
    `<p><b>Boats to Save People (LeetCode 881):</b> the condition is reversed (a pair may weigh at most a limit) and everyone must travel. The heaviest person always needs a boat; take the lightest along if the pair fits, otherwise the heaviest goes alone. The same two pointers, with the opposite pointer moved on failure.</p>`,
    `<p><b>Assign Cookies (LeetCode 455):</b> two different groups, children and cookies. Sort both and give each child, from the least greedy, the smallest cookie that satisfies it: the same "smallest that is enough" exchange.</p>`,
    `<p><b>Count every valid pair, not disjoint ones:</b> pairs may then share members, so the question is how many i &lt; j have a[i] + a[j] ≥ minTotal. After sorting, for each hi all positions from the first lo that works up to hi − 1 count at once, which is still one O(n) scan.</p>`,
    `<p><b>Minimize Maximum Pair Sum in Array (LeetCode 1877):</b> everyone is paired and the largest pair sum should be as small as possible; pairing the smallest with the largest is optimal by a similar exchange.</p>`
  ],
  explain: `<p>"Any two members can pair, so the order doesn't matter and I sort a copy. Then I look at the weakest and the strongest members still free. If even the strongest isn't enough for the weakest, nobody is, so the weakest is left out and I move lo. If they are enough together, I pair them and move both pointers. That choice is safe by an exchange argument: in any best pairing I can swap partners so that the weakest and strongest are together, because the strongest's old partner is at least as strong as the weakest and so still works with the weakest's old partner. Pairing the two strongest is the tempting mistake: one, two, nine, ten with ten gives one pair instead of two. Sorting is n log n and the scan is linear, with O(n) for the copy. Two scores reach at most two times ten to the nine, which fits in an int only just, so I add them as longs. I'd test one member, an exact sum, all equal scores and that one, two, nine, ten case."</p>`,
  followups: [
    { q: "How would you return the pairs themselves, with the members' original indices?", a: "Sort an array of indices by score instead of the scores (for example Integer[] with Comparator.comparingInt(i -> experience[i])), run the same scan over it, and record (index at lo, index at hi) whenever a pair is counted." },
    { q: "What if a night shift needed three members whose scores add up to at least minTotal?", a: "The exchange argument no longer works, and no simple greedy is known to be optimal: it is a form of bin covering, which is NP-hard in general. For small n a DP over subsets of free members, O(2ⁿ · n²), still gives the exact answer." }
  ],
  insight: {
    trigger: "Form as many disjoint pairs as possible, where a pair is valid when its two values together reach a threshold.",
    technique: "Sort, then two pointers: pair the weakest who is enough with the strongest; leave out a weakest who falls short even with the strongest.",
    invariant: "Members outside a[lo..hi] are settled, and some best pairing agrees with every choice made so far (proved by exchanging partners).",
    trap: "Pairing the two strongest, moving the wrong pointer on failure (the Boats to Save People habit), and letting lo meet hi."
  },
  related: ["P0881", "P0455", "P1029"]
};
