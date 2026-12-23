export default {
  id: "P0238",
  source: "LeetCode 238",
  site: "leetcode",
  num: 238,
  title: "Product of Array Except Self",
  url: "https://leetcode.com/problems/product-of-array-except-self/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["prefix-sums"],
  module: "m05",

  contract: `<p>You get an <code>int</code> array <code>nums</code>. Return an array <code>answer</code> of the same length in which <code>answer[i]</code> is the product of all the elements of <code>nums</code> except <code>nums[i]</code>. Division is not allowed and the method must run in O(n) time. The inputs guarantee that the product of any prefix or suffix of <code>nums</code> fits in a 32-bit <code>int</code>.</p>`,
  clarify: [
    { q: "May I divide the total product by nums[i]?", a: "No, division is not allowed. It would also break on a zero: the total becomes 0 and 0 / 0 throws." },
    { q: "Can the values be zero or negative?", a: "Yes, they range from −30 to 30. One zero makes every other answer 0; two zeros make every answer 0." },
    { q: "Can the running products overflow?", a: "The problem guarantees that every prefix and suffix product fits in an int, so int is enough for the left and right products." },
    { q: "Does the output array count as extra space?", a: "No. The follow-up asks for O(1) extra space apart from the output, which the two-pass method meets." }
  ],
  constraints: `<p>2 ≤ <code>nums.length</code> ≤ 10⁵ · −30 ≤ <code>nums[i]</code> ≤ 30 · every prefix and suffix product fits in a 32-bit int · no division · O(n) time</p>`,
  target: `<p>With n = 10⁵, multiplying all the other elements for each index costs n(n − 1) ≈ 10¹⁰ multiplications: far too slow. Prefix and suffix products give O(n) in two passes, and O(1) extra space if the left products are built inside the output array.</p>`,
  handExample: {
    input: "nums = [3, 1, 2]",
    answer: "[2, 6, 3]",
    accept: ["[2, 6, 3]", "2, 6, 3", "2 6 3"],
    explain: `<p>Index 0: 1 × 2 = 2. Index 1: 3 × 2 = 6. Index 2: 3 × 1 = 3. Each is (product to the left) × (product to the right).</p>`
  },
  six: {
    contract: "answer[i] = the product of every element except nums[i]; no division; O(n).",
    constraints: "n ≤ 10⁵, values in [−30, 30] including 0; prefix and suffix products fit in an int.",
    example: "[3, 1, 2] → [2, 6, 3].",
    brute: "For each i, multiply every other element: O(n²) time, about 10¹⁰ multiplications at n = 10⁵.",
    bottleneck: "The products to the left and to the right of i are rebuilt for every i, although each changes by only one element when i moves by one.",
    invariant: "Pass 1: answer[i] holds the product of nums[0..i). Pass 2: right holds the product of nums(i..n) at the moment it is used for i. Updating right before multiplying breaks it."
  },
  hints: {
    h1: `<p>The product of everything except <code>nums[i]</code> splits into two parts. Which two?</p>`,
    h2: `<p>answer[i] = (product of the elements to the left of i) × (product of the elements to the right of i). Can one pass from the left produce all the left products, and one pass from the right all the right products?</p>`,
    idea: `<p>First pass: <code>answer[0] = 1</code> and <code>answer[i] = answer[i − 1] * nums[i − 1]</code>. Second pass from the right with <code>right = 1</code>: <code>answer[i] *= right</code>, then <code>right *= nums[i]</code>.</p>`
  },
  steps: [
    { label: "Split each product in two", html: `<p>For every i the answer is the product of the prefix <code>nums[0..i)</code> times the product of the suffix <code>nums(i..n)</code>. An empty product is 1.</p>` },
    { label: "Fill in the left products", html: `<p>Set <code>answer[0] = 1</code>; for i from 1 to n − 1, <code>answer[i] = answer[i − 1] * nums[i − 1]</code>.</p>` },
    { label: "Sweep in the right products", html: `<p>Keep <code>right = 1</code>. For i from n − 1 down to 0: first <code>answer[i] *= right</code>, then <code>right *= nums[i]</code>, so <code>right</code> never contains <code>nums[i]</code> when it is used for i.</p>` },
    { label: "Return the output array", html: `<p>No array besides <code>answer</code> was needed, so the extra space is one variable. Zeros need no special case.</p>` }
  ],
  correctness: `<p><b>Pass 1 invariant.</b> After the iteration for i, <code>answer[j]</code> = nums[0] × … × nums[j − 1] for every j ≤ i. It holds for j = 0, the empty product 1, and <code>answer[i] = answer[i − 1] * nums[i − 1]</code> extends the previous prefix product by exactly one element.</p>
<p><b>Pass 2 invariant.</b> Just before the iteration for i, <code>right</code> = nums[i + 1] × … × nums[n − 1], and every <code>answer[j]</code> with j &gt; i is final. <i>Initialisation:</i> i = n − 1 and <code>right</code> = 1, the empty product. <i>Maintenance:</i> <code>answer[i]</code> still holds the left product from pass 1, so multiplying it by <code>right</code> gives the product of every element except <code>nums[i]</code>, which is final; then <code>right *= nums[i]</code> makes <code>right</code> the product of nums[i..n − 1], the invariant for i − 1. <i>Termination:</i> after i = 0 every entry is final.</p>
<p>No division is used, so a zero is handled like any other value: it simply becomes part of the left or right product of every other index.</p>`,
  complexity: `<p><b>Time.</b> Two passes of n − 1 and n iterations with one or two multiplications each: O(n). The brute force does n(n − 1) multiplications, about 10¹⁰ at n = 10⁵.</p>
<p><b>Space.</b> The output array, which does not count, plus one <code>int</code>: O(1) extra. Keeping separate left and right arrays would use O(n) extra.</p>`,
  traceNote: `<p>The first rows build the left products inside <code>answer</code>. In the right-to-left rows, <code>product used</code> is the product of the elements to the right of i at the moment it multiplies <code>answer[i]</code>; it takes in <code>nums[i]</code> only afterwards.</p>`,
  wrong: [
    {
      id: "w1", label: "Dividing the total product", defect: "edge-case",
      code: "class Solution {\n    public int[] productExceptSelf(int[] nums) {\n        int total = 1;\n        for (int x : nums) total *= x;\n        int[] answer = new int[nums.length];\n        for (int i = 0; i < nums.length; i++) answer[i] = total / nums[i];   // breaks on a zero\n        return answer;\n    }\n}\n",
      why: `<p>Besides using the forbidden division, it breaks as soon as <code>nums</code> holds a zero: the total is 0, so every other answer comes out as 0, and at the zero itself <code>0 / 0</code> throws <code>ArithmeticException</code>. Prefix and suffix products need no case analysis for zeros.</p>`,
      test: { a: [[1, 0, 3]], e: [0, 3, 0] }
    },
    {
      id: "w2", label: "Updating right before using it", defect: "update-order",
      find: "            answer[i] *= right;                       // use right first ...\n            right *= nums[i];                         // ... then let it include nums[i]",
      replace: "            right *= nums[i];                         // right now includes nums[i] itself\n            answer[i] *= right;",
      why: `<p>With the two lines swapped, <code>right</code> already contains <code>nums[i]</code> when it multiplies <code>answer[i]</code>, so every answer includes the element it should leave out: <code>[2, 3]</code> gives <code>[6, 6]</code>. Decide for each step what must be read before it is changed.</p>`,
      test: { a: [[2, 3]], e: [3, 2] }, stress: true
    },
    {
      id: "w3", label: "Multiplying all the others for each index", defect: "too-slow",
      code: "class Solution {\n    public int[] productExceptSelf(int[] nums) {\n        int n = nums.length;\n        int[] answer = new int[n];\n        for (int i = 0; i < n; i++) {\n            int p = 1;\n            for (int j = 0; j < n; j++) if (j != i) p *= nums[j];   // n - 1 multiplications per index\n            answer[i] = p;\n        }\n        return answer;\n    }\n}\n",
      why: `<p>Correct, and it needs no division, but it does n − 1 multiplications for each of the n indices: about 10¹⁰ for n = 10⁵. Neighbouring indices share almost all of their factors, which is what the prefix and suffix products reuse.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Two helper arrays:</b> <code>left[i]</code> and <code>right[i]</code> hold the prefix and suffix products, and <code>answer[i] = left[i] * right[i]</code>. Easier to see first; O(n) extra space.</p>`,
    `<p><b>Trapping Rain Water (LeetCode 42):</b> prefix maxima from the left and suffix maxima from the right, combined per index: the same two-direction shape with <code>max</code> instead of a product.</p>`,
    `<p><b>Maximum Product Subarray (LeetCode 152):</b> keep the running maximum and minimum products, because a negative number swaps them.</p>`,
    `<p><b>Minimum Penalty for a Shop (LeetCode 2483):</b> a count from the left and a count from the right, combined at each split point.</p>`
  ],
  explain: `<p>"Division is ruled out, and the obvious method, multiplying all the other elements for each index, is quadratic: ten to the ten multiplications for a hundred thousand elements. So I split each answer into the product of everything to the left of i and the product of everything to the right. In a first pass from the left I store the left products in the answer array, starting with one for the empty prefix. In a second pass from the right I keep a running product of the elements to the right; at each index I multiply it into the answer first and only then fold in the current element, so it never includes nums of i. That's two passes, O(n) time, and O(1) extra space because the output array holds the left products. Zeros need no special case. I'd test two elements, a single zero, two zeros and negative values."</p>`,
  followups: [
    { q: "How would you do it if division were allowed?", a: "Count the zeros. With none, answer[i] = total / nums[i]. With exactly one, only the zero's position gets the product of the others and every other answer is 0. With two or more, every answer is 0. The two-pass method needs none of this case analysis." },
    { q: "What if the products could overflow an int?", a: "Use long for the running products, or work modulo a prime if the question asks for that; the two passes stay the same. Division modulo a prime would need a modular inverse, one more reason to avoid it." }
  ],
  insight: {
    trigger: "For every index, combine everything except that index (product, sum, maximum) without recomputing it n times.",
    technique: "Prefix results from the left and suffix results from the right, combined per index; the output array can hold the prefix half.",
    invariant: "right is the product of the elements strictly to the right of i when it multiplies answer[i].",
    trap: "Dividing the total (forbidden, and it fails on zeros) and updating right before using it."
  },
  related: ["P0042", "P0152", "P0560"]
};
