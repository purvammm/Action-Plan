export default {
  id: "P1679",
  source: "LeetCode 1679",
  site: "leetcode",
  num: 1679,
  title: "Max Number of K-Sum Pairs",
  url: "https://leetcode.com/problems/max-number-of-k-sum-pairs/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["hashing", "two-pointers"],
  module: "m01",

  contract: `<p>You get an integer array <code>nums</code> and an integer <code>k</code>. One operation picks two elements whose values add up to <code>k</code> and removes both from the array. Return the largest number of operations you can perform. Each position can be removed only once, so the operations use disjoint pairs of positions.</p>`,
  clarify: [
    { q: "Can one element take part in two operations?", a: "No. An operation removes both of its elements, so every position is used at most once." },
    { q: "Does it matter which copy of a value I pair with?", a: "No. Copies of the same value are interchangeable, and only the number of operations is returned." },
    { q: "What if x and k − x are the same value?", a: "Then a pair needs two copies of it: c copies of k / 2 give c / 2 operations, rounded down." },
    { q: "Can a sum overflow an int?", a: "Values and k are at most 10⁹, so two values add up to at most 2·10⁹, which still fits (the int limit is 2 147 483 647). k − x lies between −10⁹ and 10⁹." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 10⁵ · 1 ≤ <code>nums[i]</code> ≤ 10⁹ · 1 ≤ <code>k</code> ≤ 10⁹</p>`,
  target: `<p>With n = 10⁵, searching for a partner for every element is about n²/2 = 5·10⁹ checks, which is far too slow. The target is O(n log n), by sorting and walking two pointers inward, or O(n) expected with a hash map of counts. Values go up to 10⁹, so a counting array indexed by value is out of the question.</p>`,
  handExample: {
    input: "nums = [2, 4, 4, 2, 4], k = 6",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>Every operation needs one 2 and one 4. There are two 2s and three 4s, so two operations are possible and one 4 is left over. No other combination adds up to 6.</p>`
  },
  six: {
    contract: "Count the largest number of disjoint pairs of positions whose values add up to k; each position is used at most once.",
    constraints: "n ≤ 10⁵ and values up to 10⁹: O(n²) pairing is 5·10⁹ checks, too slow; aim for O(n) or O(n log n), and no counting array.",
    example: "[2, 4, 4, 2, 4], k = 6 → 2: two 2 + 4 pairs, with one 4 left over.",
    brute: "For each unused element, scan the rest for an unused partner and mark both: O(n²) time, O(n) space for the flags.",
    bottleneck: "The scan looks for a single known value, k − x. A count of the numbers still waiting for a partner answers that in O(1).",
    invariant: "The map counts unpaired numbers seen so far and never holds both x and k − x. It breaks if x is inserted before the lookup (k / 2 pairs with itself) or if a set replaces the counts."
  },
  hints: {
    h1: `<p>Fix one number <code>x</code>. Its partner must be one specific value. Does it matter which copy of that value you pair it with, or when?</p>`,
    h2: `<p>Scan from left to right and keep a count of the numbers that arrived earlier and are still unpaired. When <code>x</code> arrives, is a <code>k − x</code> waiting for it?</p>`,
    idea: `<p>For each <code>x</code>: if <code>waiting[k − x] &gt; 0</code>, decrement it and count one operation; otherwise increment <code>waiting[x]</code>. Look up before you insert, and keep counts rather than a set.</p>`
  },
  steps: [
    { label: "Group by partner value", html: `<p>A value <code>x</code> can only pair with <code>k − x</code>, and copies of a value are interchangeable. So the question is only how many copies of each value are still waiting for a partner.</p>` },
    { label: "Keep a waiting room", html: `<p>Use a <code>HashMap&lt;Integer, Integer&gt;</code> named <code>waiting</code> from value to the number of unpaired copies seen so far. It starts empty.</p>` },
    { label: "Pair on arrival, or wait", html: `<p>For each <code>x</code>, read <code>count = waiting.getOrDefault(k − x, 0)</code>. If it is positive, count an operation and take one partner out (remove the key when its count reaches zero, to keep the map small). Otherwise <code>x</code> waits: <code>waiting.merge(x, 1, Integer::sum)</code>.</p>` },
    { label: "Return the count", html: `<p>After the scan, <code>ops</code> is the number of operations. Nothing else needs to be checked: numbers still waiting have no partner left.</p>` }
  ],
  correctness: `<p><b>An upper bound.</b> Every operation uses one copy of some value <code>v</code> and one copy of <code>k − v</code>. For a pair of values <code>v ≠ k − v</code> with counts <code>c<sub>v</sub></code> and <code>c<sub>k−v</sub></code>, no solution can make more than <code>min(c<sub>v</sub>, c<sub>k−v</sub>)</code> operations from that pair, and the value <code>k / 2</code> allows at most <code>⌊c / 2⌋</code>. The sum of these bounds limits every solution.</p>
<p><b>Invariant.</b> After each element, <code>waiting</code> holds exactly the unpaired numbers seen so far, and it never contains both <code>v</code> and <code>k − v</code>. A newcomer equal to <code>v</code> consumes a waiting <code>k − v</code> whenever one exists, so the two never wait together, and at most one copy of <code>k / 2</code> waits at any time. The lookup happens before the insert, so an element is never paired with itself.</p>
<p><b>The scan reaches the bound.</b> For a value pair <code>{v, k − v}</code>, let <code>p</code> be the number of operations formed from it. At the end, <code>c<sub>v</sub> − p</code> copies of <code>v</code> and <code>c<sub>k−v</sub> − p</code> copies of <code>k − v</code> are waiting, and by the invariant one of these numbers is 0, so <code>p = min(c<sub>v</sub>, c<sub>k−v</sub>)</code>. For <code>k / 2</code> at most one copy is left, so <code>p = ⌊c / 2⌋</code>. The scan meets every upper bound, so it is optimal.</p>`,
  complexity: `<p><b>Time.</b> n iterations. Each does one <code>getOrDefault</code> and then one <code>remove</code>, <code>put</code> or <code>merge</code> on a <code>HashMap</code>: O(1) on average, so O(n) expected. If many keys shared a bucket, the treeified bin makes one operation O(log n), so the worst case is O(n log n).</p>
<p><b>Space.</b> The map holds only unpaired values, at most n distinct keys: O(n), with boxed <code>Integer</code> keys and counts.</p>
<p><b>The sorting alternative.</b> <code>Arrays.sort</code> on an <code>int[]</code> (dual-pivot quicksort) costs O(n log n) time and O(log n) stack, then two pointers walk inward in O(n), with no map at all.</p>`,
  traceNote: `<p>The first 3 waits instead of pairing with itself, because the lookup happens before the insert. Each later 3 either takes the waiting 3 or becomes the new waiting one, so the map never holds more than one 3 at a time.</p>`,
  wrong: [
    {
      id: "w1", label: "Inserting before the lookup", defect: "update-order",
      find: "            int count = waiting.getOrDefault(need, 0);         // query first...\n            if (count > 0) {\n                ops++;                                         // x takes one waiting partner\n                if (count == 1) waiting.remove(need); else waiting.put(need, count - 1);\n            } else {\n                waiting.merge(x, 1, Integer::sum);             // ...insert only when x stays unpaired\n            }\n",
      replace: "            waiting.merge(x, 1, Integer::sum);                 // x waits before the lookup\n            int count = waiting.getOrDefault(need, 0);\n            if (count > 0) {\n                ops++;\n                if (count == 1) waiting.remove(need); else waiting.put(need, count - 1);\n            }\n",
      why: `<p>The waiting room must hold only numbers that arrived <i>before</i> <code>x</code>. Inserting <code>x</code> first means a value equal to <code>k / 2</code> finds itself, so a single 3 with <code>k = 6</code> counts as one operation. This version has a second defect: when <code>x</code> does find a real partner, <code>x</code> itself stays in the map and can be paired again later. It is the same query-before-insert rule as in Two Sum, here with counts.</p>`,
      test: { a: [[3], 6], e: 0 }
    },
    {
      id: "w2", label: "A set instead of counts", defect: "edge-case",
      code: "import java.util.*;\n\nclass Solution {\n    public int maxOperations(int[] nums, int k) {\n        Set<Integer> waiting = new HashSet<>();\n        int ops = 0;\n        for (int x : nums) {\n            if (waiting.remove(k - x)) ops++;          // takes a partner if one is waiting\n            else waiting.add(x);                       // a second waiting copy of x is lost\n        }\n        return ops;\n    }\n}\n",
      why: `<p>A <code>HashSet</code> can say whether a value is waiting, but not how many copies are. On <code>[1, 1, 3, 3]</code> with <code>k = 4</code> the second 1 is added to a set that already holds 1, so it vanishes. The first 3 takes the only 1, and the second 3 finds nothing: 1 operation instead of 2. Duplicates are on the edge-case checklist for exactly this kind of bug.</p>`,
      test: { a: [[1, 1, 3, 3], 4], e: 2 }, stress: true
    },
    {
      id: "w3", label: "Searching for a partner with nested loops", defect: "too-slow",
      code: "class Solution {\n    public int maxOperations(int[] nums, int k) {\n        boolean[] used = new boolean[nums.length];\n        int ops = 0;\n        for (int i = 0; i < nums.length; i++) {\n            if (used[i]) continue;\n            for (int j = i + 1; j < nums.length; j++) {\n                if (!used[j] && nums[i] + nums[j] == k) {\n                    used[i] = used[j] = true;\n                    ops++;\n                    break;\n                }\n            }\n        }\n        return ops;\n    }\n}\n",
      why: `<p>This version gives correct answers: pairing each element with any available partner is optimal, by the same counting argument. But when partners are rare, the inner loop scans almost the whole rest of the array for every element, about n²/2 = 5·10⁹ checks at n = 10⁵. It runs out of time on the first performance test, where the values are random up to 10⁹ and almost nothing pairs.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Sort and use two pointers.</b> After sorting, compare <code>nums[lo] + nums[hi]</code> with <code>k</code>: equal means pair them and move both pointers; smaller means the smallest element can pair with nothing that is left, so <code>lo++</code>; larger means <code>hi--</code>. That is O(n log n) time and no map.</p>`,
    `<p><b>Two Sum (LeetCode 1).</b> One pair, and the answer is its indices. The lookup of <code>k − x</code> is the same, but nothing is consumed, so a value-to-index map is enough.</p>`,
    `<p><b>Count all pairs i &lt; j with sum k, not disjoint.</b> Add <code>seen[k − x]</code> to the answer for every element and always insert <code>x</code>. The answer can reach about n²/2, so it needs a <code>long</code>.</p>`,
    `<p><b>Array of Doubled Pairs (LeetCode 954).</b> Pairs of the form (x, 2x) with counts. Processing values in order of absolute size makes each pairing choice forced.</p>`
  ],
  explain: `<p>"Let me restate it: each operation removes two elements that add up to k, every element can be used once, and I want the most operations. With n up to a hundred thousand, trying every pair is about five billion checks, so I need O(n) or O(n log n). Values go up to a billion, so no counting array. The key observation is that x can only pair with k minus x, and copies are interchangeable. So I scan once and keep a hash map of numbers that are still waiting for a partner, with counts. When x arrives, I look up k minus x first. If one is waiting, I use it up and count an operation; otherwise x joins the waiting room. Looking up before inserting matters: otherwise a single copy of k over 2 would pair with itself. The map never holds both x and k minus x, which is why the count per value pair ends up as the minimum of the two counts, and that's the best anyone can do. It's O(n) expected time and O(n) space. I'd test duplicates on both sides, three copies of k over 2, a single element, and values near a billion."</p>`,
  followups: [
    { q: "Can you solve it without the hash map?", a: "Sort in place and use two pointers from both ends: O(n log n) time and O(log n) stack space for the sort. If the smallest and largest remaining values add up to k, pairing them is safe; if the sum is too small, the smallest has no partner left; if too large, the largest has none." },
    { q: "What if you had to return the pairs of indices, not just the count?", a: "Store a queue of waiting indices per value, for example a Map<Integer, ArrayDeque<Integer>>. When x consumes a partner, poll one index from the queue for k − x and record the pair with x's own index." }
  ],
  insight: {
    trigger: "Pair up elements so that each pair has a fixed sum, with every element used at most once.",
    technique: "A count map of unpaired numbers: each new x consumes a waiting k − x, or waits itself.",
    invariant: "The map never holds both x and k − x; look up before you insert.",
    trap: "A HashSet forgets duplicates, and inserting before the lookup lets k / 2 pair with itself."
  },
  related: ["P0001", "P0881", "P0167"]
};
