export default {
  id: "P0167",
  source: "LeetCode 167",
  site: "leetcode",
  num: 167,
  title: "Two Sum II - Input Array Is Sorted",
  url: "https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["two-pointers"],
  module: "m06",
  seenInGuide: true,

  contract: `<p>You get an integer array <code>numbers</code> sorted in non-decreasing order and an integer <code>target</code>. Exactly one pair of positions i &lt; j has <code>numbers[i] + numbers[j] == target</code>. Return <code>[i + 1, j + 1]</code>: the two positions counted from 1, smaller first. One position cannot be used twice, and the solution may use only constant extra space.</p>`,
  clarify: [
    { q: "Are the returned positions 0-based or 1-based?", a: "1-based, smaller first. For numbers = [1, 3, 4, 8] and target 7 the answer is [2, 3], not [1, 2]." },
    { q: "Can one element be used twice?", a: "No. Two equal values at different positions are fine ([2, 2] with target 4 gives [1, 2]), but a single position cannot pair with itself." },
    { q: "Is there always exactly one answer?", a: "Yes, so the scan can return as soon as it finds a matching pair, and no tie-breaking is needed." },
    { q: "How much extra space may I use?", a: "O(1). That rules out the HashMap used for the unsorted Two Sum, and the sorted order is what makes O(1) possible." }
  ],
  constraints: `<p>2 ≤ n ≤ 3·10⁴ · −1000 ≤ <code>numbers[i]</code> ≤ 1000 · sorted in non-decreasing order · −1000 ≤ <code>target</code> ≤ 1000 · exactly one solution</p>`,
  target: `<p>With n = 3·10⁴, trying every pair is about 4.5·10⁸ checks. It may pass, but it ignores the sorted order. Binary-searching each element's partner gives O(n log n) with O(1) space. Two pointers give O(n) time and O(1) space, which is what the problem is asking for. Sums stay within ±2000, so <code>int</code> is safe.</p>`,
  handExample: {
    input: "numbers = [1, 3, 4, 8], target = 7",
    answer: "[2, 3]",
    accept: ["[2, 3]", "[2,3]", "2 3", "2, 3"],
    explain: `<p>3 + 4 = 7, and 3 and 4 sit at positions 2 and 3 when counting from 1. No other pair adds up to 7.</p>`
  },
  six: {
    contract: "Sorted array with exactly one pair that sums to target; return its 1-based positions, smaller first, using O(1) extra space.",
    constraints: "n ≤ 3·10⁴ and values in ±1000, so no overflow; aim for O(n) time and O(1) space.",
    example: "[1, 3, 4, 8], target 7 → [2, 3] (3 + 4).",
    brute: "Try every pair i < j: O(n²) time, O(1) space.",
    bottleneck: "The brute force never uses the order. Comparing the smallest and largest remaining values shows that one of them cannot be in the answer, so every step can discard one value.",
    invariant: "The answer pair lies inside [lo, hi]. It breaks if the pointer on the wrong side moves, because the answer then drops out of the range."
  },
  hints: {
    h1: `<p>Look at the smallest and the largest value. If their sum is below the target, can the smallest value be part of the answer at all?</p>`,
    h2: `<p>Keep two indices <code>lo</code> and <code>hi</code> with the invariant "the answer lies inside [lo, hi]". Compare <code>numbers[lo] + numbers[hi]</code> with the target and work out which end can be discarded without losing the answer.</p>`,
    idea: `<p>Start with <code>lo = 0</code> and <code>hi = n − 1</code>. If the sum is too small, <code>lo++</code>: <code>numbers[lo]</code> is too small even with the largest partner left. If it is too large, <code>hi--</code>: <code>numbers[hi]</code> is too large even with the smallest partner left. If it is equal, return <code>[lo + 1, hi + 1]</code>.</p>`
  },
  steps: [
    { label: "Start at both ends", html: `<p>Set <code>lo = 0</code> and <code>hi = n − 1</code>. Every pair of positions lies inside this range, so the invariant holds at the start.</p>` },
    { label: "Compare the end sum with the target", html: `<p>Compute <code>sum = numbers[lo] + numbers[hi]</code>. If it equals the target, the only answer has been found.</p>` },
    { label: "Discard the end that cannot be in the answer", html: `<p>If <code>sum &lt; target</code>, pairing <code>numbers[lo]</code> with any value at or before <code>hi</code> gives at most <code>sum</code>, so <code>lo</code> is finished: <code>lo++</code>. If <code>sum &gt; target</code>, pairing <code>numbers[hi]</code> with any value at or after <code>lo</code> gives at least <code>sum</code>, so <code>hi--</code>.</p>` },
    { label: "Return 1-based positions", html: `<p>Return <code>new int[]{lo + 1, hi + 1}</code>. The final <code>return new int[0]</code> is never reached, because a solution is promised; it is there only so that the method compiles.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> If (i*, j*) is the answer pair, then lo ≤ i* &lt; j* ≤ hi.</p>
<p><b>Initialisation.</b> lo = 0 and hi = n − 1 include every position.</p>
<p><b>Maintenance.</b> Let s = <code>numbers[lo] + numbers[hi]</code>. If s equals the target we return (lo, hi), which is the answer because only one pair qualifies. If s &lt; target, then for every k with lo &lt; k ≤ hi, <code>numbers[lo] + numbers[k]</code> ≤ s &lt; target because the array is sorted, so no pair inside [lo, hi] uses position lo. Since i* ≥ lo and i* ≠ lo, we have i* ≥ lo + 1, and incrementing lo keeps the invariant. If s &gt; target, then for every k with lo ≤ k &lt; hi, <code>numbers[k] + numbers[hi]</code> ≥ s &gt; target, so j* ≤ hi − 1 and decrementing hi keeps the invariant.</p>
<p><b>Termination.</b> Each step without a return shrinks hi − lo by 1, so the loop stops after at most n − 1 steps. It cannot reach lo ≥ hi without returning, because the invariant needs lo ≤ i* &lt; j* ≤ hi, which leaves room for two positions. So the loop returns the answer.</p>`,
  complexity: `<p><b>Time:</b> each iteration either returns or moves one pointer inward, so there are at most n − 1 iterations of O(1) work: O(n).</p>
<p><b>Space:</b> two indices and the two-element result: O(1). For comparison, the HashMap approach from Two Sum is O(n) expected time but O(n) space with boxed <code>Integer</code> keys, and binary-searching every partner is O(n log n) time with O(1) space.</p>`,
  traceNote: `<p>Each row is one comparison of the two end values. When the sum is below the target the left value is discarded, and when it is above the right value is; the answer pair never leaves the range between the pointers.</p>`,
  wrong: [
    {
      id: "w1", label: "Returning 0-based positions", defect: "contract",
      find: "return new int[]{lo + 1, hi + 1};   // the answer is 1-based", replace: "return new int[]{lo, hi};",
      why: `<p>The pair is right but the positions are not. The contract counts positions from 1, so Java's 0-based indices must be shifted by one.</p>`,
      test: { a: [[1, 3], 4], e: [1, 2] }
    },
    {
      id: "w2", label: "Moving the pointer on the wrong side", defect: "invariant",
      find: "            if (sum < target) lo++;          // numbers[lo] is too small even with the largest partner left\n            else hi--;                       // numbers[hi] is too large even with the smallest partner left",
      replace: "            if (sum < target) hi--;\n            else lo++;",
      why: `<p>When the sum is too small, dropping the largest value makes every remaining sum smaller still. The step discards a value that may be in the answer, so the invariant "the answer lies inside [lo, hi]" no longer holds and the loop can run out without finding the pair.</p>`,
      test: { a: [[1, 2, 3], 5], e: [2, 3] }, stress: true
    },
    {
      id: "w3", label: "A HashMap that inserts before it looks up", defect: "update-order",
      code: "import java.util.*;\n\nclass Solution {\n    public int[] twoSum(int[] numbers, int target) {\n        Map<Integer, Integer> indexOf = new HashMap<>();\n        for (int i = 0; i < numbers.length; i++) {\n            indexOf.put(numbers[i], i);\n            Integer j = indexOf.get(target - numbers[i]);\n            if (j != null) return new int[]{Math.min(i, j) + 1, Math.max(i, j) + 1};\n        }\n        return new int[0];\n    }\n}\n",
      why: `<p>When the partner of a value is the value itself (target = 2·x), the lookup finds the element that was just inserted and pairs one position with itself. The map version also uses O(n) space, which this problem does not allow; the sorted order makes the map unnecessary.</p>`,
      test: { a: [[2, 2], 4], e: [1, 2] }
    }
  ],
  variations: [
    `<p><b>Two Sum (LeetCode 1):</b> the same question on an unsorted array, returning 0-based indices. Sorting would lose the original positions, so a HashMap from value to index is the usual answer: look up the complement, then insert.</p>`,
    `<p><b>3Sum (LeetCode 15):</b> fix the first value and run this scan on the rest of a sorted array, with duplicate skipping so that each triple appears once.</p>`,
    `<p><b>Counting pairs below a target:</b> when <code>numbers[lo] + numbers[hi] &lt; target</code>, every pair (lo, k) with lo &lt; k ≤ hi also qualifies, so add hi − lo at once and move lo. O(n) for a count that can be O(n²).</p>`,
    `<p><b>Squares of a Sorted Array (LeetCode 977):</b> the same two ends, but the question is which end holds the larger square; fill the result from the back.</p>`
  ],
  explain: `<p>"First I noted what's given: the array is sorted, there's exactly one answer, the positions are 1-based, and I may only use constant space, so the hash map from Two Sum is out. I put one pointer at each end. If the sum is too small, the left value can't be part of any remaining pair, because even its largest partner isn't enough, so I move the left pointer forward. If the sum is too big, the right value is too big even with its smallest partner, so I move the right pointer back. The invariant is that the answer pair always lies between the two pointers, and each step discards exactly one value that can't be in it. Each step moves one pointer, so it's O(n) time and O(1) space. I'd test two elements, a pair of equal values like 2 and 2 with target 4, negative numbers, and a pair at the far ends."</p>`,
  followups: [
    { q: "What if several pairs could match and you had to return all of them?", a: "When the sum equals the target, record the pair and move both pointers, skipping over equal values so that each distinct pair of values appears once. The scan stays O(n) apart from the output." },
    { q: "Why not binary-search each element's partner?", a: "That is correct and also O(1) space, at O(n log n) time. It is a fine first answer, but the two-pointer scan reuses what each comparison tells you about both ends and reaches O(n)." }
  ],
  insight: {
    trigger: "A sorted array and a pair with a target sum, with O(1) extra space.",
    technique: "Opposite-end two pointers that discard one end per comparison.",
    invariant: "The answer pair always lies inside [lo, hi].",
    trap: "Returning 0-based positions, and moving the pointer on the wrong side."
  },
  related: ["P0001", "P0015", "P0011", "P0977"]
};
