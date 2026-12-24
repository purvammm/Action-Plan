export default {
  id: "P0136",
  source: "LeetCode 136",
  site: "leetcode",
  num: 136,
  title: "Single Number",
  url: "https://leetcode.com/problems/single-number/",
  difficulty: "Easy",
  tier: 2,
  minutes: 10,
  patterns: ["bits", "hashing"],
  module: "m26",

  contract: `<p>You get a non-empty integer array <code>nums</code> in which every value appears exactly twice, except one value that appears exactly once. Return that single value. The intended solution runs in linear time and uses only constant extra memory.</p>`,
  clarify: [
    { q: "Does every other value appear exactly twice?", a: "Yes, and exactly one value appears once. The XOR trick depends on that: if other values could appear three times, it no longer works (that is Single Number II)." },
    { q: "Can the values be negative or zero?", a: "Yes, from −3·10⁴ to 3·10⁴. XOR works on the bits of negative numbers too, but a counting array indexed by value would need an offset." },
    { q: "Is extra memory allowed?", a: "The problem asks for constant extra space. A HashMap or HashSet of counts is O(n), and sorting changes the input and costs O(n log n)." },
    { q: "Can the array be empty?", a: "No. It has at least one element, and its length is always odd." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 3·10⁴ · −3·10⁴ ≤ <code>nums[i]</code> ≤ 3·10⁴ · every value appears twice except one, which appears once</p>`,
  target: `<p>With n ≤ 3·10⁴, time is not the hard part: even comparing every pair is about 4.5·10⁸ steps, which one measured run on the course machine finished in about 0.8 s, so no performance test here can separate the slow versions. What decides the answer is the memory rule: O(n) time with O(1) extra space. Counting needs a map; XOR needs one <code>int</code>.</p>`,
  handExample: {
    input: "nums = [7, 3, 5, 3, 7]",
    answer: "5",
    accept: ["5", "five"],
    explain: `<p>7 and 3 each appear twice and 5 appears once. XOR-ing everything gives 7 ^ 3 ^ 5 ^ 3 ^ 7 = (7 ^ 7) ^ (3 ^ 3) ^ 5 = 0 ^ 0 ^ 5 = 5.</p>`
  },
  six: {
    contract: "Every value appears twice except one; return the value that appears once, in O(n) time and O(1) extra space.",
    constraints: "n ≤ 3·10⁴, values within ±3·10⁴ (negatives allowed); the space rule, not time, rules out counting.",
    example: "[7, 3, 5, 3, 7] → 5.",
    brute: "Count each value in a HashMap and return the one with count 1: O(n) time but O(n) extra space.",
    bottleneck: "The map remembers which values were seen, but we only need what is left over after pairs cancel. XOR cancels pairs: x ^ x = 0 and x ^ 0 = x, in any order.",
    invariant: "result is the XOR of nums[0..i), so every value seen twice contributes nothing. It breaks if result starts at nums[0] and the loop XORs nums[0] again."
  },
  hints: {
    h1: `<p>You may not store the values you have seen. Is there an operation that, applied to a value twice, gives back what you started with, no matter what happened in between?</p>`,
    h2: `<p>XOR has exactly that property: <code>x ^ x = 0</code>, <code>x ^ 0 = x</code>, and the order of the operands does not matter. What is left after XOR-ing every element of the array?</p>`,
    idea: `<p>Start with <code>result = 0</code> and XOR every element into it. Each pair cancels to 0 wherever its two copies are, so <code>result</code> ends as the single value.</p>`
  },
  steps: [
    { label: "Start from the neutral value", html: `<p><code>int result = 0</code>, because <code>0 ^ x = x</code>: before any element is read, nothing has been combined.</p>` },
    { label: "Fold every element in", html: `<p>For each element, <code>result ^= nums[i]</code>. XOR works bit by bit: each bit of <code>result</code> records whether that bit has been set an odd number of times so far.</p>` },
    { label: "Read off the survivor", html: `<p>Every value that appears twice sets each of its bits an even number of times, so those bits return to 0. Only the bits of the single value are left: return <code>result</code>.</p>` }
  ],
  correctness: `<p><b>Facts about XOR.</b> On each bit, XOR is addition modulo 2. So it is associative and commutative, <code>x ^ x = 0</code> and <code>x ^ 0 = x</code>. This holds for negative <code>int</code>s too, because XOR acts on the 32 bits of their two's-complement form.</p>
<p><b>Invariant.</b> Before index i is processed, <code>result</code> equals the XOR of <code>nums[0..i)</code>. Initially that is the XOR of nothing, 0. Each step XORs in <code>nums[i]</code>, which extends the invariant to i + 1.</p>
<p><b>Termination.</b> After the loop, <code>result</code> is the XOR of the whole array. Reorder the operands so that the two copies of each repeated value sit side by side: each pair gives 0, and what remains is <code>0 ^ … ^ 0 ^ s = s</code>, the single value.</p>`,
  complexity: `<p><b>Time.</b> One pass of n XORs, each a single machine instruction: O(n).</p>
<p><b>Space.</b> One <code>int</code>: O(1). No map, no sorting, and the input is not modified. The HashMap version would store up to n/2 + 1 boxed entries, roughly 50 bytes each.</p>`,
  traceNote: `<p>Look at the last two columns side by side. While 1 and 2 have been seen once, <code>result</code> is the XOR of 4, 1 and 2; as their second copies arrive, they cancel, and only 4's bits (100) are left.</p>`,
  wrong: [
    {
      id: "w1", label: "Sorting and checking pairs, missing a single at the end", defect: "edge-case",
      code: "import java.util.*;\n\nclass Solution {\n    public int singleNumber(int[] nums) {\n        Arrays.sort(nums);\n        for (int i = 0; i + 1 < nums.length; i += 2)\n            if (nums[i] != nums[i + 1]) return nums[i];   // the first pair that does not match\n        return 0;                                         // ...but the single can be the largest value\n    }\n}\n",
      why: `<p>After sorting, pairs sit side by side, and the first position where a pair does not match holds the single value. But when the single value is the largest, every pair before it matches, the loop ends, and the method returns a made-up 0. The fallback should be <code>nums[nums.length − 1]</code>. This version also uses O(n log n) time and changes the caller's array.</p>`,
      test: { a: [[1, 1, 2]], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Seeding the XOR with the first element", defect: "off-by-one",
      find: "int result = 0;", replace: "int result = nums[0];",
      why: `<p>Starting from <code>nums[0]</code> is a common habit from "running maximum" loops, but this loop also XORs <code>nums[0]</code> again, so it cancels out and the result is the XOR of everything except the first element. For <code>[2, 2, 1]</code> that is 2 ^ 1 = 3. Either start at 0, or start at <code>nums[0]</code> and loop from index 1.</p>`,
      test: { a: [[2, 2, 1]], e: 1 }
    },
    {
      id: "w3", label: "A counting array without an offset", defect: "edge-case",
      code: "class Solution {\n    public int singleNumber(int[] nums) {\n        int[] count = new int[30_001];                 // one slot per value 0..30 000\n        for (int x : nums) count[x]++;                 // a negative value is not a valid index\n        for (int v = 0; v < count.length; v++) if (count[v] == 1) return v;\n        return -1;\n    }\n}\n",
      why: `<p>Counting by value works only when every value is a valid index. The constraints allow −3·10⁴, so <code>count[-1]</code> throws <code>ArrayIndexOutOfBoundsException</code>. Shifting every index by 3·10⁴ would fix the crash, but the array still uses 60 001 slots, which is not constant space in spirit; XOR needs none.</p>`,
      test: { a: [[-1, -1, -2]], e: -2 }
    }
  ],
  variations: [
    `<p><b>Single Number II (LeetCode 137):</b> every other value appears three times, so XOR no longer cancels them. Count each of the 32 bits modulo 3, or keep two masks (<code>ones</code> and <code>twos</code>) that track bits seen once and twice.</p>`,
    `<p><b>Single Number III (LeetCode 260):</b> two values appear once. XOR everything to get <code>a ^ b</code>, take its lowest set bit with <code>diff &amp; -diff</code>, and XOR the two groups of values with and without that bit separately.</p>`,
    `<p><b>Missing Number (LeetCode 268):</b> XOR the numbers 0..n together with all the values; everything present twice cancels and the missing number remains. The sum formula also works if you compute it in <code>long</code> or check that it cannot overflow.</p>`,
    `<p><b>Find the Duplicate Number (LeetCode 287):</b> one value repeated among n + 1 values in 1..n, without changing the array. XOR does not apply because the duplicate may appear many times; Floyd's cycle detection on <code>i → nums[i]</code> does.</p>`
  ],
  explain: `<p>"Every value appears twice except one, and I'm asked for constant extra space, so I can't keep a map of counts. XOR fits exactly: x XOR x is zero, x XOR zero is x, and the order doesn't matter, so if I XOR the whole array, each pair cancels wherever its copies are, and only the single value survives. I start with zero and XOR each element in; the invariant is that the result is the XOR of everything seen so far. It works for negative numbers because XOR acts on the two's-complement bits. That's one pass, O(n) time, O(1) space, and the input isn't changed. I'd test a one-element array, a single value of zero, negative values, and the single value at the start and at the end."</p>`,
  followups: [
    { q: "What if every other value appeared three times?", a: "XOR no longer cancels them. Count how many values have each of the 32 bits set, take each count modulo 3, and rebuild the single value from the bits that are left over. That is O(32n) time and O(1) space; the two-mask version (ones, twos) does the same in one pass." },
    { q: "What if two values appeared once?", a: "XOR everything to get a ^ b, which is non-zero because a ≠ b. Its lowest set bit, diff & -diff, is a bit where a and b differ. XOR the values that have that bit into one result and the others into another; each pair still cancels inside its group, leaving a and b." }
  ],
  insight: {
    trigger: "Every value appears an even number of times except one, with O(1) extra space required.",
    technique: "XOR every value together: pairs cancel because x ^ x = 0, in any order.",
    invariant: "result is the XOR of the values seen so far; every value seen twice contributes nothing.",
    trap: "Seeding with nums[0] and XOR-ing it again, a counting array that cannot index negative values, and a sorted scan that misses a single value at the end."
  },
  related: ["P0137", "P0260", "P0268", "P0287"]
};
