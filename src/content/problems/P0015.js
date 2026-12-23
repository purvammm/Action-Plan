export default {
  id: "P0015",
  source: "LeetCode 15",
  site: "leetcode",
  num: 15,
  title: "3Sum",
  url: "https://leetcode.com/problems/3sum/",
  difficulty: "Medium",
  tier: 1,
  minutes: 35,
  patterns: ["two-pointers", "sorting"],
  module: "m06",

  contract: `<p>You get an integer array <code>nums</code>. Return every triple of values <code>[a, b, c]</code>, taken from three different positions, with a + b + c = 0. A triple of values may appear only once in the output, even if several position triples produce it; a value may appear twice in a triple only if it occurs at two positions. The order of the triples, and of the values inside each triple, does not matter.</p>`,
  clarify: [
    { q: "What counts as a duplicate triple?", a: "Two triples with the same values in any order. [−1, 0, 1] and [0, 1, −1] are the same triple and must appear once, even when they come from different positions." },
    { q: "Can a value be used twice in one triple?", a: "Only if it occurs at two different positions: [−1, −1, 2] is valid when −1 appears at least twice." },
    { q: "Does the output order matter?", a: "No, neither the order of the triples nor the order inside a triple. The tests compare both as unordered." },
    { q: "What if no triple sums to 0?", a: "Return an empty list." },
    { q: "May I reorder the input?", a: "Yes. Sorting it in place is fine and is the first step of the usual solution." }
  ],
  constraints: `<p>3 ≤ n ≤ 3000 · −10⁵ ≤ <code>nums[i]</code> ≤ 10⁵</p>`,
  target: `<p>All position triples would be C(3000, 3) ≈ 4.5·10⁹ checks: far too slow. Sorting plus a two-pointer scan for each first value is O(n²), about 4.5·10⁶ steps for n = 3000. The sum of three values stays within ±3·10⁵, so <code>int</code> is safe.</p>`,
  handExample: {
    input: "nums = [-1, 2, -1, 0, 1]",
    answer: "[[-1, -1, 2], [-1, 0, 1]]",
    accept: ["[[-1,-1,2],[-1,0,1]]", "[[-1,0,1],[-1,-1,2]]"],
    explain: `<p>The two −1s and the 2 give a triple that uses a value twice. One −1 with 0 and 1 gives the second triple; using the other −1 instead gives the same values, so it is not listed again. Type the triples with their values in increasing order; the tests accept any order.</p>`
  },
  six: {
    contract: "All distinct value triples from three different positions that sum to 0, each triple once, in any order.",
    constraints: "n ≤ 3000 and values in ±10⁵: O(n²) after sorting; sums fit in an int.",
    example: "[-1, 2, -1, 0, 1] → [[-1, -1, 2], [-1, 0, 1]].",
    brute: "Three nested loops and a set of sorted triples to drop duplicates: O(n³) time, about 4.5·10⁹ checks for n = 3000.",
    bottleneck: "Once the first value is fixed, the other two must sum to its negative. On a sorted array that is Two Sum II, which two pointers solve in O(n).",
    invariant: "For the fixed first value, every unrecorded matching pair lies inside [lo, hi]. Equal first values and equal second values are skipped after their first use, so each triple is recorded once."
  },
  hints: {
    h1: `<p>Fix the smallest value of the triple. What problem is left for the other two values, and what would make that problem easy?</p>`,
    h2: `<p>Sort first. For each first value <code>nums[i]</code>, look for pairs in <code>nums[i + 1..]</code> that sum to <code>−nums[i]</code> with two pointers. Duplicate triples come from equal values, which are now neighbours: decide where to skip them so that no triple is lost and none is repeated.</p>`,
    idea: `<p>Sort. For each i whose value differs from <code>nums[i − 1]</code>, set <code>lo = i + 1</code> and <code>hi = n − 1</code>: move <code>lo</code> up if the sum is negative and <code>hi</code> down if it is positive. On a match, record it, move both pointers, and move <code>lo</code> past every copy of the value just used. Stop once <code>nums[i] &gt; 0</code>.</p>`
  },
  steps: [
    { label: "Sort to create order", html: `<p><code>Arrays.sort(nums)</code> gives the two-pointer scan its elimination argument and puts equal values next to each other, which is what makes duplicates easy to skip.</p>` },
    { label: "Fix the first value once per distinct value", html: `<p>Skip i when <code>nums[i] == nums[i − 1]</code>: the first copy of a value has already produced every triple that starts with it. Stop when <code>nums[i] &gt; 0</code>, because three values that are all positive cannot sum to 0.</p>` },
    { label: "Find the other two with two pointers", html: `<p>With <code>lo = i + 1</code> and <code>hi = n − 1</code>, compute the sum. If it is negative, <code>lo++</code>; if it is positive, <code>hi--</code>. This is Two Sum II with target <code>−nums[i]</code>.</p>` },
    { label: "Record, then skip copies", html: `<p>On a match, add <code>List.of(nums[i], nums[lo], nums[hi])</code>, move both pointers, and keep moving <code>lo</code> while <code>nums[lo] == nums[lo − 1]</code>. The comparison looks <i>back</i> at the value just used, so a value is skipped only after it has been used.</p>` }
  ],
  correctness: `<p><b>No triple is missed.</b> Take a zero-sum triple of values x ≤ y ≤ z found at positions p &lt; q &lt; r of the sorted array. Let i be the first position that holds x; then i ≤ p and i is not skipped, and y and z still lie in <code>nums[i + 1..]</code>. For this i the inner loop keeps the invariant "every pair of values (y', z') with y' + z' = −x that is not recorded yet occurs at some positions a &lt; b with lo ≤ a and b ≤ hi". If the sum is negative, <code>nums[lo]</code> plus any value at or before hi is too small, so position lo belongs to no such pair. If it is positive, position hi belongs to none. On a match, the pair (<code>nums[lo]</code>, <code>nums[hi]</code>) is recorded; any other pair with the same sum has a different smaller value, so it uses neither the copies of <code>nums[lo]</code> that are skipped nor position hi. The loop ends when lo ≥ hi, so by then every pair, including (y, z), has been recorded.</p>
<p><b>No triple appears twice.</b> Each distinct first value is used once. For a fixed first value, after each match the second value strictly increases (its copies are skipped), so later matches have a different second value and form different triples. Triples recorded for different first values differ in their smallest value.</p>`,
  complexity: `<p><b>Time:</b> <code>Arrays.sort</code> on an <code>int[]</code> (dual-pivot quicksort) takes O(n log n). For each of at most n first values, every inner iteration moves <code>lo</code> or <code>hi</code>, so the scan is O(n), and the total is O(n²) ≈ 4.5·10⁶ steps for n = 3000. Each recorded triple is a <code>List.of</code> of three boxed <code>Integer</code>s, and <code>ArrayList.add</code> is O(1) amortised.</p>
<p><b>Space:</b> the sort works in place on primitives (a recursion stack of O(log n)); apart from that only a few indices, plus the output itself.</p>`,
  traceNote: `<p>Each row is one comparison for the current first value <code>nums[i]</code>. After the first match both pointers move inward and meet the second match at once. The rows stop when <code>nums[i]</code> becomes positive.</p>`,
  wrong: [
    {
      id: "w1", label: "No skip for the first value", defect: "edge-case",
      find: "            if (i > 0 && nums[i] == nums[i - 1]) continue;       // same first value, same triples again\n",
      replace: "",
      why: `<p>A second copy of the first value sees a subset of the same suffix, so it finds the same pairs again and the output repeats a triple. Sorting makes the copies neighbours; the skip is what uses that.</p>`,
      test: { a: [[-1, -1, 0, 1]], e: [[-1, 0, 1]] }, stress: true
    },
    {
      id: "w2", label: "Skipping by looking at the next value", defect: "off-by-one",
      find: "if (i > 0 && nums[i] == nums[i - 1]) continue;",
      replace: "if (i + 1 < n && nums[i] == nums[i + 1]) continue;",
      why: `<p>This skips the <i>first</i> copy of a value instead of the later ones. The first copy is the only one whose suffix still contains the second copy, so a triple that uses the value twice, such as [−1, −1, 2], is never found.</p>`,
      test: { a: [[-1, -1, 2]], e: [[-1, -1, 2]] }
    },
    {
      id: "w3", label: "No skip for the second value", defect: "edge-case",
      find: "                    while (lo < hi && nums[lo] == nums[lo - 1]) lo++;   // skip copies of the second value\n",
      replace: "",
      why: `<p>After a match, the next copy of the second value pairs with the next copy of the third value and records the same triple again. Moving <code>lo</code> past every copy of the value just used prevents that.</p>`,
      test: { a: [[-2, 1, 1, 1, 1]], e: [[-2, 1, 1]] }
    },
    {
      id: "w4", label: "Every triple with a set", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public List<List<Integer>> threeSum(int[] nums) {\n        Set<List<Integer>> seen = new HashSet<>();\n        int n = nums.length;\n        for (int i = 0; i < n; i++)\n            for (int j = i + 1; j < n; j++)\n                for (int k = j + 1; k < n; k++)\n                    if (nums[i] + nums[j] + nums[k] == 0) {\n                        int[] t = {nums[i], nums[j], nums[k]};\n                        Arrays.sort(t);\n                        seen.add(List.of(t[0], t[1], t[2]));\n                    }\n        return new ArrayList<>(seen);\n    }\n}\n",
      why: `<p>The set handles duplicates correctly, but three nested loops over 3000 values make about 4.5·10⁹ checks. Fixing the first value and scanning the rest with two pointers replaces the two inner loops with one linear scan.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>3Sum Closest (LeetCode 16):</b> the same scan, keeping the sum nearest to a target. A single number is returned, so no duplicate skipping is needed.</p>`,
    `<p><b>4Sum (LeetCode 18):</b> two nested fixed values and a two-pointer scan, O(n³). Skip duplicates at every level, and add the four values in a <code>long</code>, because four values near 10⁹ overflow an <code>int</code>.</p>`,
    `<p><b>Counting position triples:</b> if every choice of three positions counts separately (3Sum With Multiplicity, LeetCode 923), count each value's frequency and combine frequencies with combinations instead of skipping copies.</p>`,
    `<p><b>Two Sum II (LeetCode 167)</b> is the inner loop on its own, and its elimination argument is the reason each pointer move is safe here.</p>`
  ],
  explain: `<p>"First I asked what a duplicate means: two triples with the same values in any order, so each value triple appears once. Three loops would be about 4.5 billion checks for 3000 numbers, so I sort and fix the first value. Then the other two values must sum to its negative, which is Two Sum on a sorted array: one pointer at each end, moving the left one up when the sum is too small and the right one down when it's too big. Duplicates come from equal neighbours after sorting, so I skip a first value that equals the previous one, and after a match I move the left pointer past every copy of the value I just used. I compare with the previous value rather than the next, so a triple like −1, −1, 2 isn't lost. Sorting is O(n log n) and the scans are O(n²) in total, with constant extra space apart from the output. I'd test all zeros, a triple that uses a value twice, a repeated first value, and an input with no triple."</p>`,
  followups: [
    { q: "Why compare nums[i] with nums[i − 1] and not with nums[i + 1]?", a: "Skipping when the next value is equal throws away the first copy, and only the first copy's suffix still contains the other copies. The triple that uses two copies, like [−1, −1, 2], would be lost. Comparing with the previous value keeps the first copy and skips the later ones." },
    { q: "Can you solve it without sorting?", a: "For each i, scan the rest with a HashSet to find pairs summing to −nums[i], and put sorted triples in a set to remove duplicates. It is still O(n²), but with hashing costs, boxed values and O(n²) possible set entries, and the duplicate handling is harder to reason about." }
  ],
  insight: {
    trigger: "List all unique triples (or k-tuples) of values with a target sum.",
    technique: "Sort, fix the first value, run two pointers on the rest, and skip equal neighbours after using them.",
    invariant: "For the fixed first value, every unrecorded matching pair lies inside [lo, hi].",
    trap: "Skipping by looking at the next value loses triples like [−1, −1, 2]; not skipping at all repeats triples."
  },
  related: ["P0167", "P0016", "P0018", "P0001"]
};
