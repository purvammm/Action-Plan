export default {
  id: "P0128",
  source: "LeetCode 128",
  site: "leetcode",
  num: 128,
  title: "Longest Consecutive Sequence",
  url: "https://leetcode.com/problems/longest-consecutive-sequence/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["hashing"],
  module: "m05",

  contract: `<p>You get an unsorted <code>int</code> array <code>nums</code>. Return the length of the longest run of consecutive integers x, x + 1, …, x + L − 1 that all occur in <code>nums</code>. Their positions in the array do not matter, and a value that appears several times counts once. The task asks for O(n) time.</p>`,
  clarify: [
    { q: "Must the values be next to each other in the array?", a: "No. Only the values matter: in [10, 4, 20, 1, 3, 2, 11] the run 1, 2, 3, 4 is spread over the array." },
    { q: "How do duplicates count?", a: "Once. [1, 2, 2, 3] has a run of length 3." },
    { q: "What should an empty array return?", a: "0. A single element gives 1." },
    { q: "May I sort?", a: "Sorting is correct but O(n log n). The task asks for O(n), which a hash set gives in expectation." }
  ],
  constraints: `<p>0 ≤ <code>nums.length</code> ≤ 10⁵ · −10⁹ ≤ <code>nums[i]</code> ≤ 10⁹ · O(n) time required</p>`,
  target: `<p>n = 10⁵ and values up to ±10⁹, so a counting array indexed by value is out of the question. Sorting is O(n log n), fine in practice but not what is asked. A <code>HashSet</code> gives O(1) expected membership tests, so the target is O(n) expected time and O(n) space.</p>`,
  handExample: {
    input: "nums = [6, 4, 1, 5, 9, 2]",
    answer: "3",
    accept: ["3", "three"],
    explain: `<p>The values form the runs 1–2 (length 2), 4–6 (length 3) and 9 (length 1). The longest is 4, 5, 6.</p>`
  },
  six: {
    contract: "The length of the longest run of consecutive integers present in nums (any positions, duplicates count once); 0 for an empty array.",
    constraints: "n ≤ 10⁵, values in ±10⁹: no counting array; O(n) expected with a hash set.",
    example: "[6, 4, 1, 5, 9, 2] → 3 (4, 5, 6).",
    brute: "From every value, count upwards while the next value is present. With a set that is O(n²) on one long run; sorting and scanning is O(n log n).",
    bottleneck: "Walking up from every value measures the same run again and again. Only the run's smallest value, the one whose x − 1 is absent, needs to walk.",
    invariant: "The set holds every distinct value, and a walk starts only at a value x with x − 1 absent, so each run is walked once, by its start. Iterating over nums instead of the set breaks the O(n) bound when a start value repeats."
  },
  hints: {
    h1: `<p>Put the values in a set so that "is v present?" costs O(1). If you then walked upwards from every value, how many times would the same run be walked?</p>`,
    h2: `<p>Every run has exactly one value whose predecessor x − 1 is missing: its smallest value. What if only those values walk?</p>`,
    idea: `<p>Build a <code>HashSet</code> of the values. For each distinct x in the set with x − 1 not in the set, count <code>length</code> while <code>x + length</code> is in the set, and keep the maximum. Iterate over the set, not over <code>nums</code>, so that each start walks once.</p>`
  },
  steps: [
    { label: "Put every value in a set", html: `<p>Add all values to a <code>HashSet&lt;Integer&gt;</code>. Duplicates collapse, and <code>contains</code> is O(1) expected.</p>` },
    { label: "Find the starts of runs", html: `<p>Iterate over the set. If <code>x − 1</code> is in the set, x lies inside a run whose start will measure it, so skip it.</p>` },
    { label: "Walk each run once", html: `<p>From a start x, increase <code>length</code> while <code>x + length</code> is in the set. The values reach at most 10⁹ + 10⁵, so the sum fits in an <code>int</code>.</p>` },
    { label: "Keep the best", html: `<p>Update <code>best = Math.max(best, length)</code> after each walk and return it. An empty array never enters the loop and returns 0.</p>` }
  ],
  correctness: `<p><b>Runs.</b> The distinct values split into maximal runs of consecutive integers, and the answer is the length of the longest run. Each maximal run has exactly one start, its smallest value s, for which s − 1 is absent; every other value v in the run has v − 1 present.</p>
<p><b>Invariant.</b> After some of the distinct values have been visited, <code>best</code> is the length of the longest run whose start has been visited (0 if none).</p>
<p><b>Initialisation.</b> Nothing has been visited and <code>best</code> = 0.</p>
<p><b>Maintenance.</b> A value with x − 1 present is not a start, so skipping it keeps the invariant. If x − 1 is absent, x is the start of its run, and the inner loop counts x, x + 1, … up to the first missing value, which is exactly the length of that run; <code>best</code> takes it into account.</p>
<p><b>Termination.</b> Every distinct value is visited, so every start is visited, and <code>best</code> is the length of the longest run.</p>`,
  complexity: `<p><b>Time.</b> Building the set is n <code>add</code> calls, O(n) expected. In the loop, each distinct value makes one <code>contains(x − 1)</code> call. Only starts walk, and the runs they walk are disjoint: a run of length L costs L <code>contains</code> calls (L − 1 that succeed and one that fails), so all the walks together make exactly d calls, where d ≤ n is the number of distinct values. With the d checks of <code>x − 1</code>, that is 2d calls: O(n) expected. Iterating over <code>nums</code> instead would repeat a walk for every copy of a start value: 50 000 copies of the start of a 50 000-long run cost 2.5·10⁹ calls.</p>
<p><b>Space.</b> The set holds up to n boxed <code>Integer</code> values, O(n): roughly 40–50 bytes per entry, a few megabytes for 10⁵ values.</p>`,
  traceNote: `<p>The rows follow the set's iteration order, not the array's. Only the rows marked <code>yes</code> walk; 2, 3, 4 and 11 are skipped because their predecessor is present.</p>`,
  wrong: [
    {
      id: "w1", label: "Walking from every value", defect: "too-slow",
      find: "            if (values.contains(x - 1)) continue;     // x is inside a run; its start will measure it\n",
      replace: "",
      why: `<p>Without the start check, every value walks to the end of its run. On one run of n values that is n + (n − 1) + … + 1 ≈ n²/2 <code>contains</code> calls, about 5·10⁹ for n = 10⁵. The answer is right; the work is quadratic.</p>`,
      perf: 2
    },
    {
      id: "w2", label: "Iterating over nums instead of the set", defect: "too-slow",
      find: "        for (int x : values) {                        // each distinct value once (not each element of nums)",
      replace: "        for (int x : nums) {                          // a start that repeats walks its run again each time",
      why: `<p>The start check is there, but every <i>copy</i> of a start value passes it and walks the whole run again. With 50 000 copies of the smallest value of a 50 000-long run, that is 2.5·10⁹ steps. Iterate over the distinct values (the set), so each start walks once.</p>`,
      perf: 3
    },
    {
      id: "w3", label: "Sorting and resetting on duplicates", defect: "edge-case",
      code: "import java.util.*;\n\nclass Solution {\n    public int longestConsecutive(int[] nums) {\n        if (nums.length == 0) return 0;\n        int[] a = nums.clone();\n        Arrays.sort(a);\n        int best = 1, run = 1;\n        for (int i = 1; i < a.length; i++) {\n            if (a[i] == a[i - 1] + 1) run++;\n            else run = 1;                               // a duplicate also resets the run\n            best = Math.max(best, run);\n        }\n        return best;\n    }\n}\n",
      why: `<p>After sorting, a duplicate is neither a step of +1 nor a break in the run, but this code treats it as a break: in <code>[1, 2, 2, 3]</code> the second 2 resets the run, so it returns 2. Skip equal neighbours (<code>if (a[i] == a[i − 1]) continue;</code>). The sort also makes this O(n log n), not the O(n) asked for.</p>`,
      test: { a: [[1, 2, 2, 3]], e: 3 }, stress: true
    }
  ],
  variations: [
    `<p><b>Sort first:</b> sort a copy, skip duplicates and count the +1 steps: O(n log n) time. A fine first answer to state before improving to O(n).</p>`,
    `<p><b>Values arriving one by one:</b> keep a map from the endpoints of each run to its length. When a new x arrives, join the run ending at x − 1 and the run starting at x + 1 into one of length left + 1 + right, and update the two new endpoints: O(1) expected per value.</p>`,
    `<p><b>Union-find:</b> union x with x + 1 whenever both are present and track the size of each set. Also close to O(n), and natural when the question adds or links values over time.</p>`,
    `<p><b>Maximum Consecutive Floors Without Special Floors (LeetCode 2274):</b> the complementary question, the longest gap between sorted special values.</p>`
  ],
  explain: `<p>"Sorting would give O(n log n), but the task asks for O(n), and the values go up to a billion, so a counting array is out. I put all the values in a HashSet, which removes duplicates and gives constant-time lookups. The observation that makes it linear is that every run of consecutive values has exactly one start, the value whose predecessor is missing. So I iterate over the set, skip any x whose x minus one is present, and from each start I count upwards while the next value is in the set, keeping the maximum. Every value is part of exactly one walk, so the total work is O(n) expected, with O(n) space for the set. One detail: I iterate over the set, not the array, or a start value that appears many times would repeat its walk each time. I'd test an empty array, duplicates like 1, 2, 2, 3, negative values, and values at plus and minus a billion."</p>`,
  followups: [
    { q: "What if values arrive one at a time and you must report the longest run after each?", a: "Keep a map from the endpoints of each run to its length. For a new x, look up the run ending at x − 1 and the run starting at x + 1, merge them into one run of left + 1 + right, and write that length at the two new endpoints. O(1) expected per value; union-find also works." },
    { q: "Would the sorting solution be accepted?", a: "It is correct and simple at O(n log n), so it is a good first answer to state. Then improve to O(n) with the set, since the task asks for it. In the sorted scan, duplicates must neither extend nor reset the run." }
  ],
  insight: {
    trigger: "The longest run of consecutive values in an unsorted array, in O(n).",
    technique: "A HashSet of the values; walk upwards only from values whose predecessor is missing.",
    invariant: "Each run is walked exactly once, from its smallest value.",
    trap: "Walking from every value (O(n²)), iterating over nums so repeated starts walk again, and resetting the run on duplicates after sorting."
  },
  related: ["P0217", "P0001", "P0049"]
};
