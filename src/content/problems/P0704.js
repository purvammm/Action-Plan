export default {
  id: "P0704",
  source: "LeetCode 704",
  site: "leetcode",
  num: 704,
  title: "Binary Search",
  url: "https://leetcode.com/problems/binary-search/",
  difficulty: "Easy",
  tier: 1,
  minutes: 20,
  patterns: ["binary-search"],
  module: "m08",

  contract: `<p>You get an array <code>nums</code> of distinct integers sorted in ascending order, and an integer <code>target</code>. Return the index of <code>target</code> in <code>nums</code>, or −1 if it does not occur. The running time must be O(log n), so a linear scan does not meet the contract even though it returns the right index.</p>`,
  clarify: [
    { q: "Are the values distinct?", a: "Yes, so at most one index can match. (With duplicates, \"which index?\" becomes a real question; that is LeetCode 34.)" },
    { q: "What should I return when the target is missing?", a: "−1. The target may be smaller than every value, larger than every value, or fall between two values." },
    { q: "Can the array be empty?", a: "No, n ≥ 1. The template below handles n = 0 anyway, because the loop does not run and the final check fails." },
    { q: "Could lo + hi overflow?", a: "Not here (n ≤ 10⁴), but write lo + (hi − lo) / 2 anyway: the same template is used later on answer ranges up to 2·10⁹, where (lo + hi) / 2 overflows." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 10⁴ · −10⁴ &lt; <code>nums[i]</code>, <code>target</code> &lt; 10⁴ · all values distinct · <code>nums</code> sorted ascending · O(log n) required.</p>`,
  target: `<p>The contract fixes the target: O(log n), at most ⌈log₂(10⁴ + 1)⌉ = 14 probes. A linear scan (10⁴ steps) would finish instantly, so here the requirement is about the method, which every later binary search reuses. The point of this problem is a template you can prove: it must terminate, and it must stop exactly at the right index.</p>`,
  handExample: {
    input: "nums = [2, 5, 8, 12, 16, 23], target = 12",
    answer: "3",
    accept: ["3", "three"],
    explain: `<p>lo = 0, hi = 6: mid = 3, nums[3] = 12 ≥ 12, so hi = 3. mid = 1, 5 &lt; 12, so lo = 2. mid = 2, 8 &lt; 12, so lo = 3. Now lo = hi = 3 and nums[3] = 12, so the answer is index 3.</p>`
  },
  six: {
    contract: "Return the index of target in a sorted array of distinct values, or −1; O(log n) is required.",
    constraints: "n ≤ 10⁴ and |values| &lt; 10⁴: at most 14 probes. No overflow risk here, but use lo + (hi − lo) / 2 by habit.",
    example: "[2, 5, 8, 12, 16, 23], target 12 → 3.",
    brute: "Scan every index and compare: O(n) time, O(1) space. Correct, but it breaks the O(log n) contract.",
    bottleneck: "The scan ignores the order. One comparison with the middle value tells us which half cannot contain the target, so each probe can discard half of the remaining range.",
    invariant: "Every index before lo holds a value smaller than target, and every index from hi on holds a value at least target. It breaks with while (lo <= hi) on a half-open range, with lo = mid, and with hi = mid − 1."
  },
  hints: {
    h1: `<p>The array is sorted. Compare the target with one value in the middle. How much of the array can you rule out with that single comparison?</p>`,
    h2: `<p>Search for a boundary instead of the value: the first index whose value is at least <code>target</code>. Keep two indices with an invariant: everything before <code>lo</code> is smaller than target, everything from <code>hi</code> on is at least target. Which branch may keep <code>mid</code> in the range, and which may not?</p>`,
    idea: `<p><code>lo = 0, hi = n</code>. While <code>lo &lt; hi</code>: <code>mid = lo + (hi − lo) / 2</code>; if <code>nums[mid] &gt;= target</code>, set <code>hi = mid</code>, else <code>lo = mid + 1</code>. When the loop stops, <code>lo</code> is the first index with a value at least target; return it if <code>lo &lt; n</code> and <code>nums[lo] == target</code>, else −1.</p>`
  },
  steps: [
    { label: "Ask a yes/no question that is monotone", html: `<p>"Is <code>nums[i] &gt;= target</code>?" is false for a prefix of the indices and true for the rest, because the array is sorted. We binary search for the first true index; the target, if present, can only be there.</p>` },
    { label: "Set the range and write the invariant", html: `<p><code>lo = 0</code>, <code>hi = n</code>. The answer is in <code>[lo, hi]</code>, where <code>hi = n</code> stands for "every value is smaller". Invariant: the question is false at every index before <code>lo</code> and true at every index from <code>hi</code> on.</p>` },
    { label: "Halve the range", html: `<p>While <code>lo &lt; hi</code>, take <code>mid = lo + (hi − lo) / 2</code>, so <code>lo ≤ mid &lt; hi</code>. If the answer at <code>mid</code> is yes, <code>mid</code> may be the first yes, so keep it: <code>hi = mid</code>. If no, <code>mid</code> and everything before it are ruled out: <code>lo = mid + 1</code>.</p>` },
    { label: "Read the answer after the loop", html: `<p>The loop stops with <code>lo == hi</code>, the first index with a value at least target (or n). Check <code>lo &lt; n</code> before reading <code>nums[lo]</code>, then return <code>lo</code> if it holds the target, otherwise −1.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> <code>nums[i] &lt; target</code> for every <code>i &lt; lo</code>, and <code>nums[i] &gt;= target</code> for every <code>i &gt;= hi</code> (indices inside the array).</p>
<p><b>Initialisation.</b> <code>lo = 0</code> and <code>hi = n</code>: there is no index below 0 and none from n on, so both parts hold trivially.</p>
<p><b>Maintenance.</b> If <code>nums[mid] &gt;= target</code>, then every <code>i &gt;= mid</code> has <code>nums[i] &gt;= nums[mid] &gt;= target</code> because the array is sorted, so <code>hi = mid</code> keeps the second part. Otherwise <code>nums[mid] &lt; target</code>, so every <code>i ≤ mid</code> has <code>nums[i] &lt; target</code>, and <code>lo = mid + 1</code> keeps the first part.</p>
<p><b>Termination.</b> Because <code>lo ≤ mid &lt; hi</code>, both branches shrink <code>hi − lo</code>, a non-negative integer, by at least one (in fact to at most half), so the loop ends, with <code>lo == hi</code>. By the invariant, <code>lo</code> is then the first index whose value is at least target. If the target occurs at some index j, then <code>nums[j] &gt;= target</code> gives j ≥ lo, and every value at or after lo is at least target with nums[lo] the smallest of them, so j = lo. Hence the target occurs exactly when <code>lo &lt; n</code> and <code>nums[lo] == target</code>.</p>`,
  complexity: `<p><b>Time.</b> Write L = hi − lo, so mid = lo + ⌊L/2⌋. The new length is either mid − lo = ⌊L/2⌋ or hi − mid − 1 = ⌈L/2⌉ − 1, both at most ⌊L/2⌋. After k iterations the length is at most n/2<sup>k</sup>, so the loop runs at most ⌊log₂ n⌋ + 1 times: 14 for n = 10⁴. Each iteration is O(1) work on an array, so the time is O(log n).</p>
<p><b>Space.</b> Three int variables: O(1). No recursion, no collections.</p>`,
  traceNote: `<p>Watch <code>hi − lo</code> in each row: 6, then 2, then 1. Every row either moves <code>hi</code> down to <code>mid</code> (the answer may be <code>mid</code>) or moves <code>lo</code> past <code>mid</code>, and the loop stops when the two meet.</p>`,
  wrong: [
    {
      id: "w1", label: "while (lo <= hi) on a half-open range", defect: "off-by-one",
      find: "while (lo < hi) {",
      replace: "while (lo <= hi) {",
      why: `<p>With the half-open convention, <code>lo == hi</code> means the range is already empty and the answer is known. The extra iteration takes <code>mid = lo = hi</code>; if <code>nums[mid] &gt;= target</code> the branch sets <code>hi = mid</code>, which changes nothing, so the loop never ends. (When every value is smaller, it reads <code>nums[n]</code> instead and throws.) The loop condition must match the range convention: <code>&lt;</code> for <code>[lo, hi)</code>, <code>&lt;=</code> only for <code>[lo, hi]</code> with <code>hi = mid − 1</code>.</p>`,
      test: { a: [[5], 5], e: 0, lim: 100 }
    },
    {
      id: "w2", label: "lo = mid instead of lo = mid + 1", defect: "off-by-one",
      find: "else lo = mid + 1;",
      replace: "else lo = mid;",
      why: `<p>When <code>hi = lo + 1</code>, the midpoint is <code>lo</code> itself. If <code>nums[lo]</code> is too small, <code>lo = mid</code> leaves the range unchanged and the loop spins forever. The termination proof needs both branches to shrink <code>hi − lo</code>; <code>mid</code> is known to be too small, so it must be excluded with <code>mid + 1</code>.</p>`,
      test: { a: [[1, 3], 3], e: 1, lim: 100 }
    },
    {
      id: "w3", label: "hi = mid − 1 throws away the candidate", defect: "off-by-one",
      find: "if (nums[mid] >= target) hi = mid;",
      replace: "if (nums[mid] >= target) hi = mid - 1;",
      why: `<p>In this branch <code>mid</code> holds a value at least target, so it may be the very index we want. Setting <code>hi = mid − 1</code> moves it out of the range and breaks the invariant (index <code>hi</code> no longer satisfies the question). In [1, 3, 5] with target 3, the first probe is exactly the answer and is thrown away.</p>`,
      test: { a: [[1, 3, 5], 3], e: 1 }, stress: true
    },
    {
      id: "w4", label: "Reading nums[lo] without checking lo < n", defect: "edge-case",
      find: "return lo < nums.length && nums[lo] == target ? lo : -1;",
      replace: "return nums[lo] == target ? lo : -1;",
      why: `<p>When the target is larger than every value, the loop ends with <code>lo == n</code>: "no index qualifies". Reading <code>nums[n]</code> throws <code>ArrayIndexOutOfBoundsException</code>. The value n is a legal result of the search, so the check must come before the read.</p>`,
      test: { a: [[1, 3], 5], e: -1 }
    }
  ],
  variations: [
    `<p><b>The closed version:</b> <code>lo = 0, hi = n − 1, while (lo &lt;= hi)</code>, return <code>mid</code> on equality, otherwise <code>hi = mid − 1</code> or <code>lo = mid + 1</code>. It is also correct, with the invariant "if the target is present, it is in [lo, hi]". Bugs come from mixing the two conventions.</p>`,
    `<p><b>Search Insert Position (LeetCode 35):</b> the same loop; return <code>lo</code> itself, the first index with a value at least target.</p>`,
    `<p><b>Arrays.binarySearch:</b> returns the index when the key is found, otherwise −(insertion point) − 1, which is always negative. With duplicates it promises no particular match, so it cannot find a first occurrence.</p>`,
    `<p><b>First Bad Version (LeetCode 278):</b> no array at all, only a monotone yes/no question per index. The template is unchanged, which is what makes binary search on the answer (M8.4) possible.</p>`
  ],
  explain: `<p>"The array is sorted with distinct values and they want O(log n), so it's binary search. Instead of searching for the value directly, I search for a boundary: the first index whose value is at least the target. I keep lo and hi with the invariant that everything before lo is smaller than the target and everything from hi on is at least the target, starting with lo zero and hi equal to n. While lo is less than hi, I take mid as lo plus half the gap, which avoids overflow and keeps mid strictly below hi. If nums[mid] is at least the target, mid might be the answer, so hi becomes mid; otherwise lo becomes mid plus one. Both branches shrink the range, so the loop terminates, after at most about log n steps. When lo meets hi, it's the first candidate, so I return it if it's inside the array and equals the target, else minus one. O(log n) time, O(1) space. I'd test one element found and not found, a target below everything, and one above everything."</p>`,
  followups: [
    { q: "Why lo + (hi − lo) / 2 rather than (lo + hi) / 2?", a: "lo + hi can exceed 2³¹ − 1 when the range is large, for example an answer range up to 2·10⁹; lo + (hi − lo) / 2 never exceeds hi. (lo + hi) >>> 1 also works for non-negative ints." },
    { q: "How do you know the loop terminates?", a: "lo ≤ mid < hi, so hi = mid makes hi smaller and lo = mid + 1 makes lo larger. hi − lo is a non-negative integer that strictly decreases every iteration, so the loop must stop, and it stops with lo == hi." }
  ],
  insight: {
    trigger: "A sorted array, or any yes/no question over indices that switches from no to yes exactly once, and O(log n) is expected.",
    technique: "Binary search for the first index where the monotone question is true, on the half-open range [lo, hi).",
    invariant: "False before lo, true from hi on; keep mid when it may be the answer (hi = mid) and exclude it when it cannot (lo = mid + 1).",
    trap: "while (lo <= hi) with hi = mid, or lo = mid, loops forever; hi = mid − 1 skips the answer; nums[lo] needs lo < n first."
  },
  related: ["P0034", "P0033", "P0074", "P0875"]
};
