export default {
  id: "P0027",
  source: "LeetCode 27",
  site: "leetcode",
  num: 27,
  title: "Remove Element",
  url: "https://leetcode.com/problems/remove-element/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["array-inplace", "two-pointers"],
  module: "m01",

  contract: `<p>You get an integer array <code>nums</code> and a value <code>val</code>. Remove every occurrence of <code>val</code> <b>in place</b>: rearrange <code>nums</code> so that its first <code>k</code> positions hold exactly the elements that are not equal to <code>val</code>, then return <code>k</code>. The survivors may appear in any order, and whatever is left in positions <code>k</code> onwards does not matter. The judge checks the returned <code>k</code> and the contents of <code>nums[0..k)</code>; this course's harness shows both as <code>[k, nums[0..k) sorted]</code>.</p>`,
  clarify: [
    { q: "Must the survivors keep their original order?", a: "No. Any order is accepted, because the judge sorts nums[0..k) before comparing. The two-index method keeps the order anyway." },
    { q: "What should the positions from k onwards contain?", a: "Anything. Only the first k positions and the returned k are checked." },
    { q: "May I build a new array and copy it back?", a: "Not in the spirit of the problem: it asks for an in-place change with O(1) extra memory. A copy uses O(n) extra space." },
    { q: "Can the array be empty, or contain only val?", a: "Yes to both. An empty array returns 0, and an array made only of val also returns 0." }
  ],
  constraints: `<p>0 ≤ <code>nums.length</code> ≤ 100 · 0 ≤ <code>nums[i]</code> ≤ 50 · 0 ≤ <code>val</code> ≤ 100</p>`,
  target: `<p>With at most 100 elements, time is never the issue: even O(n²) shifting is only about 10⁴ moves. The binding constraint is memory, because the change must happen in place with O(1) extra space. One pass with a read index and a write index meets that in O(n) time, and it is also the version that is easiest to get right.</p>`,
  handExample: {
    input: "nums = [6, 2, 6, 6, 5], val = 6",
    answer: "2",
    accept: ["2", "k = 2", "k=2", "[2, [2, 5]]", "2, [2, 5]"],
    explain: `<p>Two elements are not 6, so <code>k = 2</code>, and the first two positions must hold 2 and 5 in some order. The two-index method gives <code>nums = [2, 5, 6, 6, 5]</code>: the tail is left over from the original array and is ignored.</p>`
  },
  six: {
    contract: "Rearrange nums in place so that nums[0..k) holds exactly the elements not equal to val, in any order, and return k; positions from k on do not matter.",
    constraints: "n ≤ 100 and values ≤ 50, so time is no issue; the rule that binds is in place with O(1) extra memory.",
    example: "[6, 2, 6, 6, 5] with val 6 → k = 2, and nums starts with 2 and 5.",
    brute: "Copy the survivors into a new list and write them back: O(n) time but O(n) extra space. In place, shifting the tail left at every match costs O(n²) moves.",
    bottleneck: "Shifting moves the same elements again and again. Each survivor needs only one move, straight to the next free slot at the front.",
    invariant: "nums[0..k) holds the survivors of nums[0..i), and k ≤ i. It breaks if k moves before the write, or if the read index moves past a value that was just swapped in."
  },
  hints: {
    h1: `<p>You need to track two positions at once: where the next element is read from, and where the next survivor should be written. Can one of them ever overtake the other?</p>`,
    h2: `<p>Keep a write index <code>k</code> such that <code>nums[0..k)</code> holds the survivors found so far, while a read index <code>i</code> visits every element once. Because <code>k ≤ i</code>, writing to <code>nums[k]</code> never destroys a value that has not been read yet.</p>`,
    idea: `<p>One pass. For each <code>i</code>, if <code>nums[i] != val</code>, copy it to <code>nums[k]</code> and then increment <code>k</code>. Elements equal to <code>val</code> are skipped. Return <code>k</code>.</p>`
  },
  steps: [
    { label: "Give each index one job", html: `<p><code>i</code> is the read index: it visits every element exactly once. <code>k</code> is the write index: the next free slot for a survivor. Both start at 0.</p>` },
    { label: "Copy each survivor forward", html: `<p>When <code>nums[i] != val</code>, write it to <code>nums[k]</code> and only then increment <code>k</code>. Write first, move second: <code>k</code> always names the slot to fill next.</p>` },
    { label: "Skip the rest", html: `<p>When <code>nums[i] == val</code>, do nothing. <code>i</code> moves on and <code>k</code> stays, so that slot will be overwritten by the next survivor. The gap <code>i − k</code> is the number of copies of <code>val</code> skipped so far.</p>` },
    { label: "Return the count", html: `<p>After the loop, <code>nums[0..k)</code> holds every survivor and <code>k</code> is how many there are. Leave the tail alone; the contract ignores it.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> At the start of iteration <code>i</code>: <code>nums[0..k)</code> holds, in their original order, the elements of the original <code>nums[0..i)</code> that differ from <code>val</code>; <code>k ≤ i</code>; and <code>nums[i..n)</code> still holds its original values.</p>
<p><b>Initialisation.</b> With <code>i = k = 0</code> both prefixes are empty and nothing has been written.</p>
<p><b>Maintenance.</b> The read of <code>nums[i]</code> sees an original value, by the third part. If it differs from <code>val</code>, it is written to position <code>k ≤ i</code>, which extends the survivors of <code>nums[0..i)</code> by exactly this element, and <code>k + 1 ≤ i + 1</code>. The write lands at an index no larger than <code>i</code>, so <code>nums[i + 1..n)</code> stays untouched. If <code>nums[i] == val</code>, nothing changes and <code>k ≤ i &lt; i + 1</code>. Either way the invariant holds for <code>i + 1</code>.</p>
<p><b>Termination.</b> The loop ends with <code>i = n</code>, so <code>nums[0..k)</code> holds exactly the survivors of the whole array and <code>k</code> is their number, which is what the contract asks for.</p>`,
  complexity: `<p><b>Time.</b> The loop runs n times. Each iteration does one comparison, at most one array write and at most one increment, all O(1). Total O(n), with at most n writes.</p>
<p><b>Space.</b> Two <code>int</code> indices, so O(1) extra space. No collection is created.</p>
<p><b>Compared with the alternatives.</b> Copying the survivors into an <code>ArrayList&lt;Integer&gt;</code> is also O(n) time, but it allocates O(n) boxed values. Shifting the tail left at every match moves up to n − i elements per removal, so it is O(n²) in the worst case.</p>`,
  traceNote: `<p>Follow the gap between <code>i</code> and <code>k</code>. It grows by one each time a 4 is skipped, and <code>k</code> never passes <code>i</code>. In the <code>nums</code> column each survivor lands in the slot that <code>k</code> pointed to before it moved.</p>`,
  wrong: [
    {
      id: "w1", label: "Moving the write index before writing", defect: "off-by-one",
      find: "                nums[k] = nums[i];                   // write first...\n                k++;                                 // ...then move the write index\n",
      replace: "                k++;                                 // moved too early\n                nums[k] = nums[i];\n",
      why: `<p><code>k</code> must name the next free slot. Incrementing it first skips slot 0 for ever and writes every survivor one place too far to the right. On <code>[3, 2]</code> with <code>val = 3</code> the method returns the right <code>k = 1</code>, but <code>nums[0]</code> still holds the 3 that should have been removed. If no element is removed, the last write goes past the end of the array and throws <code>ArrayIndexOutOfBoundsException</code>.</p>`,
      test: { a: [[3, 2], 3], e: [1, [2]] }
    },
    {
      id: "w2", label: "Swapping in the last element, then moving on", defect: "update-order",
      code: "class Solution {\n    public int removeElement(int[] nums, int val) {\n        int n = nums.length;\n        for (int i = 0; i < n; i++) {\n            if (nums[i] == val) {\n                nums[i] = nums[n - 1];       // bring the last element here\n                n--;                         // shrink, but the for loop still does i++\n            }\n        }\n        return n;\n    }\n}\n",
      why: `<p>Copying the last element into the hole and shrinking the array is a valid idea when <code>val</code> is rare. The bug is that the <code>for</code> loop advances <code>i</code> after the swap, so the element that was just moved into <code>nums[i]</code> is never checked. On <code>[3, 3]</code> the second 3 lands at index 0, the loop moves on, and the method returns 1. The fix is to advance <code>i</code> only when <code>nums[i] != val</code>: <code>while (i &lt; n) { if (nums[i] == val) nums[i] = nums[--n]; else i++; }</code>.</p>`,
      test: { a: [[3, 3], 3], e: [0, []] }
    },
    {
      id: "w3", label: "Counting the survivors without moving them", defect: "contract",
      code: "class Solution {\n    public int removeElement(int[] nums, int val) {\n        int k = 0;\n        for (int x : nums) if (x != val) k++;\n        return k;                              // the right count, but nums was never rearranged\n    }\n}\n",
      why: `<p>The return value is only half of the contract. The judge also reads <code>nums[0..k)</code>, and here those positions still hold the original elements, including copies of <code>val</code>. On <code>[3, 2]</code> with <code>val = 3</code> the method returns 1 while <code>nums[0]</code> is still 3. A test that checks only the returned number would pass this version, which is why the harness checks the array too.</p>`,
      test: { a: [[3, 2], 3], e: [1, [2]] }
    }
  ],
  variations: [
    `<p><b>Remove Duplicates from Sorted Array (LeetCode 26).</b> The same two indices. A value is kept when it differs from the last kept value, <code>nums[k − 1]</code>, which works because the array is sorted.</p>`,
    `<p><b>Move Zeroes (LeetCode 283).</b> Run this pass with <code>val = 0</code>, then fill <code>nums[k..n)</code> with zeros. The survivors keep their order and the zeros end up at the back.</p>`,
    `<p><b>When <code>val</code> is rare.</b> Overwrite a match with the last element and shrink the array, advancing <code>i</code> only when <code>nums[i] != val</code>. The number of writes then equals the number of removals, but the survivors' order is lost.</p>`,
    `<p><b>Remove Duplicates from Sorted Array II (LeetCode 80).</b> Each value may appear at most twice: keep <code>nums[i]</code> when <code>k &lt; 2</code> or it differs from <code>nums[k − 2]</code>.</p>`
  ],
  explain: `<p>"Let me restate the contract: I rearrange nums in place so that the first k slots hold everything that isn't val, in any order, and I return k. The array has at most a hundred elements, so time doesn't matter here; the real rule is in place with constant extra memory. I'll use two indices. i is the read index and visits every element once. k is the write index, the next free slot for a survivor. When nums of i isn't val, I copy it into nums of k and then increment k. When it is val, I just move on. The invariant is that nums from 0 to k holds the survivors of everything I've read so far, and k never passes i, so a write can't overwrite something I haven't read yet. That's O(n) time and O(1) space. I'd test an empty array, an array made only of val, an array without val, and a case where the first element has to go, because that's where an off-by-one in k shows up."</p>`,
  followups: [
    { q: "Can you do fewer writes when val is rare?", a: "Yes. When nums[i] == val, copy nums[n − 1] into nums[i] and shrink n, without advancing i; otherwise advance i. Writes then equal the number of removals, but the order of the survivors is lost." },
    { q: "Does your version keep the survivors in their original order?", a: "Yes. Survivors are copied forward in the order they are read, and a write never passes the read index, so this is a stable filter. That is why the same loop solves Move Zeroes." }
  ],
  insight: {
    trigger: "Remove or filter elements of an array in place and report the new length.",
    technique: "Two indices: a read index that visits every element once, and a write index that marks the next free slot.",
    invariant: "nums[0..k) holds the survivors of nums[0..i), and k ≤ i, so a write never overwrites an unread value.",
    trap: "Moving the write index before the write, or advancing the read index past a value that was just swapped in."
  },
  related: ["P0283", "P0026", "P0080", "P0344"]
};
