export default {
  id: "P0283",
  source: "LeetCode 283",
  site: "leetcode",
  num: 283,
  title: "Move Zeroes",
  url: "https://leetcode.com/problems/move-zeroes/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["array-inplace", "two-pointers"],
  module: "m05",

  contract: `<p>Rearrange the <code>int</code> array <code>nums</code> so that every 0 is at the end and the non-zero values keep their original relative order. Work in place: the method returns nothing, the caller sees the result in the same array, and you may not make a copy of the array.</p>`,
  clarify: [
    { q: "Must the non-zero values keep their order?", a: "Yes. Their relative order must not change. All zeros are equal, so their order cannot matter." },
    { q: "May I use a second array?", a: "No. The rearranging must happen in the given array with O(1) extra space. (Assigning a new array to the parameter would not even reach the caller.)" },
    { q: "What about negative numbers?", a: "They are non-zero like any other value and keep their place in the order; only 0 moves." },
    { q: "Does the number of writes matter?", a: "Only as a follow-up. The main requirement is O(n) time and O(1) extra space." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 10⁴ · −2³¹ ≤ <code>nums[i]</code> ≤ 2³¹ − 1</p>`,
  target: `<p>n ≤ 10⁴ is small, so even O(n²) shifting would finish in time. The real constraints are <i>in place</i> (O(1) extra space) and <i>stable</i> (the non-zeros keep their order). One pass with a read index and a write index gives O(n) time and O(1) space.</p>`,
  handExample: {
    input: "nums = [3, 0, 0, 9, 0, 1]",
    answer: "[3, 9, 1, 0, 0, 0]",
    accept: ["[3, 9, 1, 0, 0, 0]", "3, 9, 1, 0, 0, 0", "3 9 1 0 0 0"],
    explain: `<p>The non-zeros 3, 9 and 1 move to the front in the order they appeared, and the three zeros fill the end.</p>`
  },
  six: {
    contract: "Move every 0 to the end in place; the non-zeros keep their relative order; nothing is returned.",
    constraints: "n ≤ 10⁴, so time is not the issue; O(1) extra space and a stable order are.",
    example: "[3, 0, 0, 9, 0, 1] → [3, 9, 1, 0, 0, 0].",
    brute: "Copy the non-zeros into a new array, pad with zeros and copy back: O(n) time but O(n) extra space. Or bubble each zero to the end: O(n²) time.",
    bottleneck: "We only need to know where the next non-zero belongs. A write index that trails the read index gives that slot without any copy.",
    invariant: "nums[0..write) holds the non-zeros seen so far, in order, and nums[write..read) holds only zeros. Copying instead of swapping breaks the second part: the old values stay behind."
  },
  hints: {
    h1: `<p>Read the array from left to right. When you meet a non-zero value, where should it end up?</p>`,
    h2: `<p>Keep a write index: the slot where the next non-zero belongs. Everything before it is final. What can the slots between the write index and the read index contain?</p>`,
    idea: `<p>One pass: when <code>nums[read]</code> is non-zero, swap it with <code>nums[write]</code> and advance <code>write</code>. The slots between <code>write</code> and <code>read</code> only ever hold zeros, so each swap moves one zero back and one non-zero forward.</p>`
  },
  steps: [
    { label: "Give each index one job", html: `<p><code>read</code> visits every element once; <code>write</code> marks the slot for the next non-zero. The loop advances <code>read</code>; only a non-zero advances <code>write</code>.</p>` },
    { label: "Swap a non-zero into place", html: `<p>If <code>nums[read] != 0</code>, swap <code>nums[write]</code> and <code>nums[read]</code>, then <code>write++</code>. While no zero has been seen, <code>write == read</code> and the swap changes nothing.</p>` },
    { label: "Let zeros pass", html: `<p>A zero only advances <code>read</code>. It becomes part of the block of zeros between <code>write</code> and <code>read</code>.</p>` },
    { label: "Stop at the end", html: `<p>When <code>read</code> reaches the end, <code>nums[0..write)</code> holds the non-zeros in order and the rest are zeros. The answer is already in the array.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Before the iteration for <code>read</code>: (1) <code>nums[0..write)</code> are the non-zeros of the original <code>nums[0..read)</code> in their original order; (2) <code>nums[write..read)</code> are all 0; (3) <code>nums[read..n)</code> are untouched.</p>
<p><b>Initialisation.</b> <code>write = read = 0</code>: the first two ranges are empty and nothing has been touched.</p>
<p><b>Maintenance.</b> If <code>nums[read]</code> is 0, only <code>read</code> advances and the zero joins range (2). If it is a non-zero v and <code>write &lt; read</code>, then <code>nums[write]</code> is 0 by (2), so the swap puts v at <code>write</code> and the 0 at <code>read</code>. After both indices advance, v is the newest non-zero at the end of range (1), and range (2) has moved one place right and still holds only zeros. If <code>write == read</code>, the swap does nothing and both indices advance.</p>
<p><b>Termination.</b> At <code>read = n</code>, (1) says the front holds all the non-zeros in their original order and (2) says everything after them is 0. Only swaps changed the array, so it still holds exactly the original values.</p>`,
  complexity: `<p><b>Time.</b> n iterations, each with one comparison and at most one swap: O(n).</p>
<p><b>Space.</b> Two indices and one temporary variable: O(1). The copy-into-a-new-array brute force needs O(n) extra space, and bubbling zeros one position at a time needs O(n²) time in the worst case (all zeros first).</p>`,
  traceNote: `<p>Watch the gap between <code>write</code> and <code>read</code>: it only ever holds zeros, which is why each swap moves exactly one zero backwards.</p>`,
  wrong: [
    {
      id: "w1", label: "Copying forward without restoring zeros", defect: "invariant",
      find: "                int t = nums[write];                  // a zero, or nums[read] itself when write == read\n                nums[write] = nums[read];\n                nums[read] = t;\n",
      replace: "                nums[write] = nums[read];             // copies forward and leaves the old value behind\n",
      why: `<p>Copying moves the non-zero forward but leaves its old copy behind, so the slots after <code>write</code> are no longer zeros: <code>[0, 1]</code> becomes <code>[1, 1]</code>. Either swap, or add a second loop that fills <code>nums[write..n)</code> with zeros.</p>`,
      test: { a: [[0, 1]], e: [1, 0] }, stress: true
    },
    {
      id: "w2", label: "Swapping zeros with the last element", defect: "contract",
      code: "class Solution {\n    public void moveZeroes(int[] nums) {\n        int left = 0, right = nums.length - 1;\n        while (left < right) {\n            if (nums[left] == 0) {                    // throw the zero to the back\n                nums[left] = nums[right];\n                nums[right] = 0;\n                right--;\n            } else {\n                left++;\n            }\n        }\n    }\n}\n",
      why: `<p>Filling each zero's slot with the last element gathers the zeros at the end, but it moves later non-zeros in front of earlier ones: <code>[0, 1, 2]</code> becomes <code>[2, 1, 0]</code>. This is fine for "partition, any order" problems; here the relative order of the non-zeros is part of the contract.</p>`,
      test: { a: [[0, 1, 2]], e: [1, 2, 0] }
    },
    {
      id: "w3", label: "Assigning a new array to the parameter", defect: "state-leak",
      code: "class Solution {\n    public void moveZeroes(int[] nums) {\n        int[] result = new int[nums.length];          // starts as all zeros\n        int k = 0;\n        for (int x : nums) if (x != 0) result[k++] = x;\n        nums = result;                                // changes the local reference only\n    }\n}\n",
      why: `<p>Java passes the array <i>reference</i> by value. <code>nums = result</code> points the local variable at the new array, but the caller still holds the original, unchanged array. In-place problems must write into the given array (and this version also uses O(n) extra space).</p>`,
      test: { a: [[0, 3]], e: [3, 0] }
    }
  ],
  variations: [
    `<p><b>Remove Element (LeetCode 27):</b> the same read/write scan keeps the values that are not <code>val</code> and returns <code>write</code> as the new length; what lies beyond it does not matter.</p>`,
    `<p><b>Remove Duplicates from Sorted Array (LeetCode 26):</b> the write index keeps one copy of each value; compare with <code>nums[write − 1]</code> instead of with 0.</p>`,
    `<p><b>The Dutch national flag partition (LeetCode 75):</b> three groups instead of two need three regions and a pointer from each end.</p>`,
    `<p><b>Sort Array By Parity (LeetCode 905):</b> even values before odd ones with no order required, so swapping from both ends is allowed, unlike here.</p>`
  ],
  explain: `<p>"I first checked the two rules: the change has to happen inside the given array, and the non-zero values must keep their order. Time isn't a problem at ten thousand elements; space is. I keep two indices: read walks over every element, and write marks where the next non-zero belongs. The invariant is that everything before write is the non-zeros seen so far, in order, and everything between write and read is zero. So when read finds a non-zero, I swap it with the zero at write and move write forward; a zero just lets read move on. When read reaches the end, the array is finished. That's one pass, O(n) time and O(1) extra space. I'd test all zeros, no zeros, a zero at the front, and negative values."</p>`,
  followups: [
    { q: "How would you reduce the number of writes?", a: "Skip the swap when write == read, so elements already in place are never written; then only the non-zeros that sit after a zero move, two writes each. Copying forward and zero-filling the tail instead writes every slot exactly once." },
    { q: "What if the order of the non-zeros did not matter?", a: "Then two pointers from both ends work: swap a zero on the left with a non-zero on the right. Each misplaced zero is moved once, but the order of the non-zeros is lost, which is exactly why that version fails here." }
  ],
  insight: {
    trigger: "Rearrange an array in place while keeping the order of the items you keep (move, remove, compact).",
    technique: "Read and write indices in one pass; the write index is where the next kept item goes.",
    invariant: "nums[0..write) is final; nums[write..read) holds only the items being pushed back (here zeros).",
    trap: "Copying forward without restoring zeros, swapping from both ends (breaks the order), or assigning a new array to the parameter."
  },
  related: ["P0027", "P0026", "P0075"]
};
