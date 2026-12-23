export default {
  id: "P0217",
  source: "LeetCode 217",
  site: "leetcode",
  num: 217,
  title: "Contains Duplicate",
  url: "https://leetcode.com/problems/contains-duplicate/",
  difficulty: "Easy",
  tier: 1,
  minutes: 10,
  patterns: ["hashing", "complexity"],
  module: "m03",

  contract: `<p>You get an integer array <code>nums</code>. Return <code>true</code> if at least one value appears two or more times, and <code>false</code> if every element is different from every other. You do not have to say which value repeats or where.</p>`,
  clarify: [
    { q: "Do I need to return the repeated value or its positions?", a: "No. Only whether some value repeats." },
    { q: "May I sort the array?", a: "Sorting in place reorders the caller's array, so ask first. The hash-set version leaves the input untouched; the sorting version saves the extra memory." },
    { q: "How large and how negative can the values be?", a: "From −10⁹ to 10⁹, so a counting array over the value range (2·10⁹ + 1 slots) is out of the question." },
    { q: "How long can the array be?", a: "Up to 10⁵ elements, which is what rules out comparing every pair." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 10⁵ · −10⁹ ≤ <code>nums[i]</code> ≤ 10⁹</p>`,
  target: `<p>Comparing every pair is n(n − 1)/2 = 4 999 950 000 comparisons at n = 10⁵. The constraints table allows O(n²) only up to about n = 5000, because billions of steps leave no room for any extra work per step: the list-based version below makes exactly this many comparisons on boxed values and runs out of time. Sorting needs about n log₂ n ≈ 1.7·10⁶ comparisons, and a hash set needs n expected O(1) operations. Either O(n log n) or O(n) is the target.</p>`,
  handExample: {
    input: "nums = [8, 3, 5, 3, 9]",
    answer: "true",
    accept: ["true"],
    explain: `<p>The value 3 appears at index 1 and again at index 3, so the answer is <code>true</code>. A scan with a set stops at index 3, the moment it sees 3 for the second time.</p>`
  },
  six: {
    contract: "Return true if any value appears at least twice; false if all elements are different.",
    constraints: "n ≤ 10⁵ and values within ±10⁹: no counting array, and n(n − 1)/2 ≈ 5·10⁹ pair checks is far over the O(n²) limit of about n = 5000.",
    example: "[8, 3, 5, 3, 9] → true (3 appears twice); [5, 1, 8] → false.",
    brute: "Compare every pair i < j: n(n − 1)/2 comparisons in the worst case, O(n²) time and O(1) space.",
    bottleneck: "Each new element is compared with all earlier ones. A HashSet of the earlier values answers \"seen before?\" in O(1) expected time.",
    invariant: "Before index i, the set holds exactly the values of nums[0..i), all different. Swapping the HashSet for a List keeps the invariant but makes every lookup O(n)."
  },
  hints: {
    h1: `<p>For each element, what do you need to know about the elements before it? Count how many comparisons the obvious method makes when n = 10⁵.</p>`,
    h2: `<p>Keep the values seen so far in a structure that answers "is x in here?" in O(1). Which Java collection does that, and which one only looks as if it does?</p>`,
    idea: `<p>One pass with a <code>HashSet&lt;Integer&gt;</code>: <code>seen.add(x)</code> returns <code>false</code> when <code>x</code> is already there, so return <code>true</code> at that moment, and <code>false</code> after the loop. Sorting and comparing neighbours is the O(n log n) alternative with no set.</p>`
  },
  steps: [
    { label: "Count the work of the brute force", html: `<p>Element i is compared with the n − 1 − i elements after it, so the total is (n − 1) + (n − 2) + … + 0 = n(n − 1)/2. The dominant term is n²/2; Big O drops the constant and calls it O(n²). At n = 10⁵ that is about 5·10⁹ comparisons.</p>` },
    { label: "Remember what you have seen", html: `<p>Instead of looking back over the array, keep every value seen so far in a <code>HashSet&lt;Integer&gt;</code>. Finding a value in it costs O(1) expected, however many values it holds.</p>` },
    { label: "Let add do the lookup", html: `<p><code>Set.add</code> returns <code>false</code> when an equal element is already present, so one call both checks and inserts. A <code>false</code> means the current value appeared earlier: return <code>true</code>.</p>` },
    { label: "Finish the scan", html: `<p>If the loop ends, every value was new, so return <code>false</code>. The scan stops early on the first repeat, so its running time depends on where the first repeat is.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Before index <code>i</code> is processed, <code>seen</code> holds exactly the values of <code>nums[0..i)</code>, and those values are pairwise different.</p>
<p><b>Initialisation.</b> At <code>i = 0</code> the set is empty and so is the prefix.</p>
<p><b>Maintenance.</b> <code>seen.add(nums[i])</code> returns <code>false</code> exactly when <code>nums[i]</code> equals some earlier value, that is, when a pair j &lt; i with <code>nums[j] == nums[i]</code> exists, so returning <code>true</code> is correct. Otherwise <code>nums[i]</code> is new, it is now in the set, and the values of <code>nums[0..i]</code> are still pairwise different. <code>HashSet</code> compares <code>Integer</code> keys with <code>equals</code>, which compares the numbers, so the size of the values does not matter.</p>
<p><b>Termination.</b> If the loop finishes, the invariant at <code>i = n</code> says all n values are different, so <code>false</code> is correct.</p>`,
  complexity: `<p><b>Time.</b> The loop body runs at most n times. Each run does one <code>HashSet.add</code>: hash the boxed value, find its bucket, compare with the few keys there, and insert. That is O(1) expected, so the whole scan is O(n) expected. (A <code>HashMap</code> bin with many colliding keys is turned into a tree, so a single operation is O(log n) in the worst case.)</p>
<p><b>Best and worst case.</b> If the first two elements are equal, the method returns after two iterations: Θ(1). If all values are different, it adds all n of them: Θ(n). The brute force has the same best case and a Θ(n²) worst case.</p>
<p><b>Space.</b> Up to n boxed <code>Integer</code> values in the set, O(n); each costs a node and usually an object, tens of bytes. Sorting a primitive <code>int[]</code> in place needs only O(log n) stack space, at the price of O(n log n) time and a reordered array.</p>
<p><b>Hidden costs.</b> <code>List.contains</code> scans the list from the start, so "check a list, then add to it" does 0 + 1 + … + (n − 1) = n(n − 1)/2 comparisons: the brute force again, hidden inside one method call.</p>`,
  traceNote: `<p>The set grows by one value per row until <code>nums[3] = 1</code>, which is already in the set. <code>add</code> returns <code>false</code> and the method returns <code>true</code> without looking further.</p>`,
  wrong: [
    {
      id: "w1", label: "List.contains inside the loop", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean containsDuplicate(int[] nums) {\n        List<Integer> seen = new ArrayList<>();\n        for (int x : nums) {\n            if (seen.contains(x)) return true;           // a linear scan hidden inside one call\n            seen.add(x);\n        }\n        return false;\n    }\n}\n",
      why: `<p>The loop looks like one pass, but <code>ArrayList.contains</code> walks the list from the start and calls <code>equals</code> on every element. With no duplicate, element i costs i comparisons, so the total is n(n − 1)/2, about 5·10⁹ for n = 10⁵, each on a boxed <code>Integer</code>. It runs out of time on the first performance test. Counting the work inside library calls is part of counting the work.</p>`,
      perf: 1
    },
    {
      id: "w2", label: "Comparing neighbours without sorting", defect: "wrong-technique",
      code: "class Solution {\n    public boolean containsDuplicate(int[] nums) {\n        for (int i = 0; i + 1 < nums.length; i++)\n            if (nums[i] == nums[i + 1]) return true;     // only finds copies that sit side by side\n        return false;\n    }\n}\n",
      why: `<p>Comparing neighbours works only after sorting, because sorting is what puts equal values next to each other. Without it, copies that are apart go unnoticed: on <code>[3, 1, 3]</code> the neighbours are (3, 1) and (1, 3), so the method returns <code>false</code>.</p>`,
      test: { a: [[3, 1, 3]], e: true }, stress: true
    },
    {
      id: "w3", label: "Sorting, then reading one past the end", defect: "off-by-one",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean containsDuplicate(int[] nums) {\n        Arrays.sort(nums);\n        for (int i = 0; i < nums.length; i++)            // should stop at i < nums.length - 1\n            if (nums[i] == nums[i + 1]) return true;\n        return false;\n    }\n}\n",
      why: `<p>The sorting idea is right, but there are only n − 1 neighbouring pairs. When no duplicate is found earlier, the last iteration reads <code>nums[n]</code> and throws <code>ArrayIndexOutOfBoundsException</code>. Arrays with a duplicate return before reaching the end, which hides the bug. The one-element array <code>[7]</code> shows it at once.</p>`,
      test: { a: [[7]], e: false }
    }
  ],
  variations: [
    `<p><b>Contains Duplicate II (LeetCode 219).</b> A repeat counts only if the two indices are at most k apart: keep a set of the last k values, removing <code>nums[i − k]</code> as the window moves, or a map from each value to its last index.</p>`,
    `<p><b>Contains Duplicate III (LeetCode 220).</b> Values within t of each other, at most k positions apart: a <code>TreeSet</code> of the window with <code>floor</code> and <code>ceiling</code> gives O(n log k); buckets of width t + 1 give O(n).</p>`,
    `<p><b>Sorting instead of hashing.</b> <code>Arrays.sort</code> on an <code>int[]</code> (dual-pivot quicksort) takes O(n log n) time and O(log n) stack, then one pass compares neighbours. It saves the set's memory but reorders the input.</p>`,
    `<p><b>Find the Duplicate Number (LeetCode 287).</b> Values are in 1..n with one repeated, and you may neither modify the array nor use extra memory: binary search on the value, or Floyd's cycle detection on the index graph.</p>`
  ],
  explain: `<p>"I return true if any value appears at least twice. The array can have a hundred thousand elements with values up to a billion in size. The brute force compares every pair: that's n times n minus 1 over 2, about five billion comparisons here, so O(n squared) is out. I only need to know, for each element, whether its value appeared before, so I keep a HashSet of the values I've seen. HashSet.add returns false if the value is already there, so one call does the check and the insert, and I return true right then. If the loop finishes, everything was distinct, and I return false. The invariant is that before index i the set holds exactly the values of the first i elements. That's O(n) expected time and O(n) space. The best case is a repeat in the first two elements, constant time; the worst case is no repeat, all n added. One trap: an ArrayList with contains would look like one pass but is O(n squared) again. If memory mattered, I'd sort and compare neighbours, O(n log n), but that reorders the caller's array."</p>`,
  followups: [
    { q: "What if you could not use extra memory?", a: "Sort the array in place and compare neighbours. Arrays.sort on an int[] uses dual-pivot quicksort: O(n log n) time and O(log n) stack space. Say that this reorders the caller's array, and ask whether that is allowed." },
    { q: "What are the best and worst cases of your solution?", a: "Best case: the first two elements are equal, so it stops after two adds, Θ(1). Worst case: no value repeats, so all n values are added, Θ(n) expected time and Θ(n) space." }
  ],
  insight: {
    trigger: "Decide whether any value repeats.",
    technique: "One pass with a HashSet: add returns false on a repeat.",
    invariant: "Before index i, the set holds exactly the values of nums[0..i).",
    trap: "List.contains looks cheap but scans the whole list, turning one pass into O(n²)."
  },
  related: ["P1207", "P0287", "P1496", "P0001"]
};
