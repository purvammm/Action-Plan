export default {
  id: "P0287",
  source: "LeetCode 287",
  site: "leetcode",
  num: 287,
  title: "Find the Duplicate Number",
  url: "https://leetcode.com/problems/find-the-duplicate-number/",
  difficulty: "Medium",
  tier: 1,
  minutes: 35,
  patterns: ["fast-slow", "binary-search-answer", "complexity"],
  module: "m03",

  contract: `<p>You get an array <code>nums</code> of n + 1 integers, each between 1 and n inclusive. Exactly one value occurs more than once (it may occur two or more times); every other value occurs at most once. Return the repeated value. Two extra rules decide the method: <code>nums</code> must not be changed, and you may use only O(1) extra memory.</p>`,
  clarify: [
    { q: "Can the repeated value occur more than twice?", a: "Yes. Then some values between 1 and n are missing altogether, which is exactly what breaks a sum or XOR formula." },
    { q: "May I sort the array, or mark values as seen by negating entries?", a: "No. The array must stay unchanged, so both are ruled out. Sorting a copy is not allowed either, because it needs O(n) extra memory." },
    { q: "How much extra memory may I use?", a: "O(1): a few variables. A HashSet or a boolean array of size n breaks the rule." },
    { q: "Is a repeated value guaranteed to exist?", a: "Yes, by the pigeonhole principle: n + 1 elements take values from only n possibilities, so two of them must be equal. The problem also promises that only one value repeats." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · <code>nums.length</code> = n + 1 · 1 ≤ <code>nums[i]</code> ≤ n · exactly one value appears two or more times · <code>nums</code> must not be modified · O(1) extra space</p>`,
  target: `<p>Here the constraints choose the method more than the size does. A <code>HashSet</code> is O(n) time but O(n) space; sorting is O(n log n) but changes the array (or copies it); comparing every pair keeps O(1) space but is O(n²), about 5·10⁹ comparisons at n = 10⁵. Two methods meet every rule: a binary search on the value that counts how many elements are ≤ the middle value (O(n log n) time, O(1) space), and Floyd's cycle detection on the arrows i → <code>nums[i]</code> (O(n) time, O(1) space).</p>`,
  handExample: {
    input: "nums = [4, 3, 1, 4, 2]",
    answer: "4",
    accept: ["4"],
    explain: `<p>n = 4, so the five values lie in 1..4. The value 4 occurs at indices 0 and 3; 1, 2 and 3 occur once each.</p>`
  },
  six: {
    contract: "n + 1 values in [1, n]; exactly one value repeats, possibly many times; return it without changing nums and with O(1) extra space.",
    constraints: "n ≤ 10⁵, so O(n²) pair checks are too slow; the no-change and O(1)-space rules exclude sorting and hash sets.",
    example: "[4, 3, 1, 4, 2] → 4.",
    brute: "Compare every pair of positions: O(n²) time, O(1) space, no changes. A HashSet would be O(n) time but O(n) space.",
    bottleneck: "We must find the repeat without remembering what we have seen. The values can do the remembering: index i points to index nums[i], and a repeated value is an index with two arrows into it.",
    invariant: "Phase 1: slow has made t moves and fast 2t. Phase 2: slow is a whole number of laps ahead of entry, so they meet at the cycle's entrance. Returning the phase 1 meeting point breaks it ([4, 6, 5, 1, 3, 2, 3] meets at 1)."
  },
  hints: {
    h1: `<p>Every value is a valid index into the array. What happens if you start at index 0 and keep jumping to <code>nums[current]</code>?</p>`,
    h2: `<p>The jumps 0 → <code>nums[0]</code> → <code>nums[nums[0]]</code> → … must repeat an index sooner or later, so the walk is a tail followed by a cycle. Which index has two different arrows pointing into it?</p>`,
    idea: `<p>Floyd's cycle detection. Move <code>slow</code> one jump and <code>fast</code> two jumps until they land on the same index. Then start <code>entry</code> at 0 and move <code>entry</code> and <code>slow</code> one jump at a time; they meet at the cycle's entrance, which is the repeated value.</p>`
  },
  steps: [
    { label: "Turn values into arrows", html: `<p>Read the array as a function: from index i you jump to index <code>nums[i]</code>. No value is 0, so nothing jumps back to index 0, and the walk from 0 must run into a cycle. The cycle's entrance is reached both from the tail and from inside the cycle, so two different indices hold the same value: the repeated one.</p>` },
    { label: "Meet inside the cycle", html: `<p>Start <code>slow</code> and <code>fast</code> at 0. Move <code>slow</code> one jump and <code>fast</code> two jumps until they are equal. Use a <code>do</code>–<code>while</code> loop, because they start equal.</p>` },
    { label: "Walk to the entrance", html: `<p>Start <code>entry</code> at 0. Move <code>entry</code> and <code>slow</code> one jump each until they are equal, and return <code>entry</code>. The phase 1 meeting point is usually <i>not</i> the answer.</p>` },
    { label: "Check the rules", html: `<p>The method uses three <code>int</code> variables and only reads <code>nums</code>, so it meets both the O(1)-space rule and the no-change rule.</p>` }
  ],
  correctness: `<p><b>Notation.</b> Let x(0) = 0 and x(k + 1) = <code>nums[x(k)]</code>. There are only n + 1 indices, so the walk repeats an index: let μ be the step at which it first enters its cycle and λ the cycle's length. No value is 0, so index 0 is not on the cycle and μ ≥ 1.</p>
<p><b>Phase 1 stops.</b> After t moves, <code>slow</code> = x(t) and <code>fast</code> = x(2t). They are equal exactly when both are on the cycle (t ≥ μ) and the gap t is a multiple of λ. The first multiple of λ that is at least μ is such a t, so the loop stops after at most μ + λ moves.</p>
<p><b>Phase 2 stops at the entrance.</b> After k more moves, <code>entry</code> = x(k) and <code>slow</code> = x(t + k). For k &lt; μ, <code>entry</code> is still on the tail while <code>slow</code> is on the cycle, so they differ. At k = μ, x(t + μ) = x(μ) because t is a whole number of laps. So the loop ends exactly at the entrance x(μ).</p>
<p><b>The entrance is the answer.</b> x(μ) is the value stored at x(μ − 1), which is on the tail, and at x(μ + λ − 1), which is on the cycle. These are two different indices holding the same value, so x(μ) is repeated, and the problem says only one value repeats.</p>`,
  complexity: `<p><b>Time.</b> Phase 1 stops after at most μ + λ ≤ n + 1 moves of <code>slow</code>, and <code>fast</code> makes twice as many jumps. Phase 2 makes μ ≤ n moves. Each move is one or two array reads, so the total is O(n). For comparison, the binary search on the value makes about log₂ n ≈ 17 counting passes over n elements: O(n log n).</p>
<p><b>Space.</b> Three <code>int</code> variables: O(1). The array is only read. A <code>HashSet&lt;Integer&gt;</code> would hold up to n boxed values (several megabytes at n = 10⁵), which is what the rule forbids.</p>`,
  traceNote: `<p>In the phase 1 rows <code>slow</code> and <code>fast</code> close in until they land on the same index, 1, which is not the answer. In phase 2 <code>entry</code> starts at 0 and meets <code>slow</code> at 3, the repeated value.</p>`,
  wrong: [
    {
      id: "w1", label: "The sum formula", defect: "contract",
      code: "class Solution {\n    public int findDuplicate(int[] nums) {\n        int n = nums.length - 1;\n        long sum = 0;\n        for (int x : nums) sum += x;\n        return (int) (sum - (long) n * (n + 1) / 2);   // assumes every other value appears once\n    }\n}\n",
      why: `<p>Subtracting 1 + 2 + … + n only works if every other value appears exactly once. The repeated value may appear k times, and then k − 1 other values are missing, so the difference mixes the extra copies with the missing values. For <code>[2, 2, 2]</code> it returns 6 − 3 = 3.</p>`,
      test: { a: [[2, 2, 2]], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Sorting the array", defect: "constraint",
      code: "import java.util.*;\n\nclass Solution {\n    public int findDuplicate(int[] nums) {\n        Arrays.sort(nums);                            // reorders the caller's array\n        for (int i = 1; i < nums.length; i++) {\n            if (nums[i] == nums[i - 1]) return nums[i];\n        }\n        return -1;\n    }\n}\n",
      why: `<p>The answer is right, but the method breaks a stated rule: it reorders the caller's array (the harness compares <code>nums</code> with a copy taken before the call and reports the change). Sorting a copy instead would use O(n) extra memory, the other rule.</p>`,
      test: { a: [[2, 1, 2]], e: 2 }
    },
    {
      id: "w3", label: "Returning the phase 1 meeting point", defect: "invariant",
      find: "        // Phase 2 invariant: slow is t steps ahead of entry, and t is a whole number of laps.\n        int entry = 0;\n        while (entry != slow) {\n            entry = nums[entry];\n            slow = nums[slow];\n        }\n        return entry;",
      replace: "        return slow;                                  // where the two pointers met",
      why: `<p>The pointers meet somewhere on the cycle, wherever the gap between them first becomes a whole number of laps. Only the cycle's entrance is guaranteed to have two arrows into it; phase 2 is what walks there.</p>`,
      test: { a: [[4, 6, 5, 1, 3, 2, 3]], e: 3 }
    },
    {
      id: "w4", label: "Comparing every pair", defect: "too-slow",
      code: "class Solution {\n    public int findDuplicate(int[] nums) {\n        for (int i = 0; i < nums.length; i++) {\n            for (int j = i + 1; j < nums.length; j++) {\n                if (nums[i] == nums[j]) return nums[i];\n            }\n        }\n        return -1;\n    }\n}\n",
      why: `<p>It respects both rules, but it is O(n²): when the repeated pair sits at the end, it checks about n²/2 = 5·10⁹ pairs at n = 10⁵. The constraint table says n = 10⁵ needs O(n log n) or better.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Binary search on the value (O(n log n), O(1) space):</b> for a candidate m, count the elements ≤ m. If the count is greater than m, the repeated value is ≤ m (pigeonhole); otherwise it is greater than m. It is easier to prove than Floyd's method and is also accepted in interviews.</p>`,
    `<p><b>Linked List Cycle II (LeetCode 142):</b> the same two phases on real list nodes; return the node where the cycle begins.</p>`,
    `<p><b>Find All Duplicates in an Array (LeetCode 442):</b> when you <i>may</i> change the array, mark value v as seen by negating <code>nums[v − 1]</code>: O(n) time and O(1) extra space.</p>`,
    `<p><b>Missing Number (LeetCode 268) and Set Mismatch (LeetCode 645):</b> when every value appears a known number of times, a sum or XOR formula is correct, because the missing and extra values cannot hide each other.</p>`
  ],
  explain: `<p>"I start with the constraints, because here they choose the method. I can't sort, since the array must stay unchanged, and I can't use a set, since the extra space must be constant. Comparing every pair fits those rules but is quadratic, about five billion comparisons for n equal to ten to the five. The observation that unlocks it is that every value is also an index, so I can read the array as arrows from i to nums[i]. Nothing points to index zero, so the walk from zero is a tail that runs into a cycle, and the cycle's entrance has two arrows into it, which means two positions hold the same value. That's the duplicate. I find it with Floyd's algorithm: slow moves one jump and fast moves two until they meet, then I restart one pointer at zero and move both one jump at a time, and they meet at the entrance. That's O(n) time and O(1) space, and I only read the array. I'd test [1, 1], a value repeated many times like [2, 2, 2], and an input where the first meeting point is not the answer."</p>`,
  followups: [
    { q: "Prove that a repeated value must exist.", a: "Pigeonhole principle: n + 1 elements take their values from only n possibilities, 1 to n, so at least two elements share a value." },
    { q: "What would you do if you were allowed to change the array?", a: "Use the values as positions: for each value v, look at index v and flip its sign (or swap v into slot v). The first value whose slot is already marked or occupied by v is the duplicate. That is O(n) time and O(1) extra space, but it destroys the input." }
  ],
  insight: {
    trigger: "n + 1 values in the range 1..n, no extra memory and no changes allowed.",
    technique: "Read each value as a pointer to an index and run Floyd's cycle detection; the cycle's entrance is the repeated value.",
    invariant: "In phase 2, slow is a whole number of laps ahead of entry, so they meet exactly at the entrance.",
    trap: "Returning the phase 1 meeting point, or a sum formula when the repeated value can appear more than twice."
  },
  related: ["P0142", "P0442", "P0268"]
};
