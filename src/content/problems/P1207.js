export default {
  id: "P1207",
  source: "LeetCode 1207",
  site: "leetcode",
  num: 1207,
  title: "Unique Number of Occurrences",
  url: "https://leetcode.com/problems/unique-number-of-occurrences/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["hashing", "java"],
  module: "m02",

  contract: `<p>You get an integer array <code>arr</code>. Count how many times each distinct value occurs. Return <code>true</code> if no two distinct values occur the same number of times, and <code>false</code> if some two values share a count. The values themselves may repeat freely; only their counts must differ.</p>`,
  clarify: [
    { q: "Must the values themselves be different?", a: "No. Values usually repeat. [1, 2, 2] is true, because 1 occurs once and 2 occurs twice." },
    { q: "What if there is only one distinct value?", a: "Then the answer is true: there is no other count to clash with." },
    { q: "Can values be negative?", a: "Yes, from −1000 to 1000. A counting array then needs an offset of 1000." },
    { q: "How large can a count get?", a: "Up to 1000, the length of the array. In Java that matters: boxed Integer objects outside −128 to 127 are not shared, so == on two equal counts can be false." }
  ],
  constraints: `<p>1 ≤ <code>arr.length</code> ≤ 1000 · −1000 ≤ <code>arr[i]</code> ≤ 1000</p>`,
  target: `<p>With n ≤ 1000, even the O(n²) recount is only about 10⁶ steps, so time is not what this problem tests. It tests choosing and using collections correctly: count with a map (or an offset array), then check that the counts are distinct with a set. That is O(n). Counts can exceed 127, which is exactly where boxed comparisons go wrong.</p>`,
  handExample: {
    input: "arr = [6, 6, 3, 6, 3, 9]",
    answer: "true",
    accept: ["true"],
    explain: `<p>6 occurs three times, 3 occurs twice and 9 once. The counts 3, 2 and 1 are all different, so the answer is <code>true</code>.</p>`
  },
  six: {
    contract: "True when no two distinct values occur the same number of times; the values themselves may repeat.",
    constraints: "n ≤ 1000 and values in [−1000, 1000]: time is no issue, but counts can exceed 127, so compare them as ints or with equals.",
    example: "[6, 6, 3, 6, 3, 9] → true (counts 3, 2, 1); [1, 2] → false (both occur once).",
    brute: "Count each element's value by rescanning the array, then compare the counts of every pair of values: O(n²).",
    bottleneck: "Counting once into a HashMap removes the rescans, and adding each count to a HashSet spots a repeated count in O(1).",
    invariant: "seen holds the counts of the values checked so far, all different. It breaks if counts are compared with == on Integer objects: equal counts above 127 then look different."
  },
  hints: {
    h1: `<p>There are two separate questions: how often does each value occur, and do two values share a count? Which Java collection answers each one?</p>`,
    h2: `<p>Count into a <code>HashMap&lt;Integer, Integer&gt;</code>. Then try to add every count to a <code>HashSet&lt;Integer&gt;</code>: <code>Set.add</code> returns <code>false</code> when the element is already in the set.</p>`,
    idea: `<p>Two passes. First <code>countOf.merge(x, 1, Integer::sum)</code> for every element. Then, for each count, <code>if (!seen.add(count)) return false;</code>. If every count was new, return <code>true</code>. Never compare two boxed counts with <code>==</code>.</p>`
  },
  steps: [
    { label: "Count each value", html: `<p><code>countOf.merge(x, 1, Integer::sum)</code> stores 1 for a new value and adds 1 to an existing count.</p>` },
    { label: "Look for a repeated count", html: `<p>Walk over the map's entries and add each count to a <code>HashSet</code>. <code>add</code> returns <code>false</code> when an equal count is already there, which means two values share it: return <code>false</code> at once.</p>` },
    { label: "Compare numbers, not references", html: `<p>Map values are <code>Integer</code> objects. A <code>HashSet</code> compares them with <code>equals</code>, which compares the numbers. <code>==</code> on two <code>Integer</code> objects compares references, and it only happens to work for values from −128 to 127, which autoboxing takes from a shared cache.</p>` },
    { label: "Answer", html: `<p>If the loop finishes, every count was new, so return <code>true</code>. A one-line alternative is <code>new HashSet&lt;&gt;(countOf.values()).size() == countOf.size()</code>, which gives up the early exit.</p>` }
  ],
  correctness: `<p><b>Counting.</b> Each element adds 1 to the count of exactly its own value, so after the first loop <code>countOf</code> maps every distinct value to its exact number of occurrences.</p>
<p><b>Invariant of the second loop.</b> After the entries of a set E of values have been checked, <code>seen</code> is exactly the set of their counts, and those counts are pairwise different, so <code>seen</code> has |E| elements.</p>
<p><b>Initialisation.</b> E and <code>seen</code> are both empty.</p>
<p><b>Maintenance.</b> <code>seen.add(c)</code> returns <code>false</code> exactly when an equal count is already in <code>seen</code>, that is, when an earlier value has the same count. Two distinct values then share a count, so returning <code>false</code> is correct. Otherwise <code>c</code> is new, and the invariant holds for E plus this value. <code>HashSet</code> decides "equal" with <code>Integer.equals</code> and <code>Integer.hashCode</code>, which depend only on the number, so a repeat is found whatever its size.</p>
<p><b>Termination.</b> If every entry is checked without a repeat, all counts are different, so <code>true</code> is correct.</p>`,
  complexity: `<p><b>Time.</b> n calls to <code>merge</code> and then m ≤ n calls to <code>add</code>, each O(1) on average: O(n) expected.</p>
<p><b>Space.</b> O(m) entries in the map and in the set. Counts and values outside −128..127 are separate boxed <code>Integer</code> objects.</p>
<p><b>Without boxing.</b> Values lie in [−1000, 1000], so an <code>int[2001]</code> indexed by <code>x + 1000</code> can count, and a <code>boolean[n + 1]</code> can mark the counts already seen: O(n + 2001) time and no objects at all.</p>`,
  traceNote: `<p>The map lists the values as 2, 5, 9. Value 2 brings the count 3 and value 5 the count 2, both new. Value 9 also has count 2, so <code>seen.add</code> returns <code>false</code> and the method stops in the third row.</p>`,
  wrong: [
    {
      id: "w1", label: "Comparing boxed counts with ==", defect: "collection-trap",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean uniqueOccurrences(int[] arr) {\n        Map<Integer, Integer> countOf = new HashMap<>();\n        for (int x : arr) countOf.merge(x, 1, Integer::sum);\n        List<Integer> counts = new ArrayList<>(countOf.values());\n        Collections.sort(counts);\n        for (int i = 1; i < counts.size(); i++)\n            if (counts.get(i) == counts.get(i - 1)) return false;   // compares two Integer references\n        return true;\n    }\n}\n",
      why: `<p>Sorting the counts and comparing neighbours is a fine idea, but <code>counts.get(i) == counts.get(i - 1)</code> compares two <code>Integer</code> references, not two numbers. Autoboxing reuses cached objects only for −128 to 127. With 127 copies of 1 and 127 copies of 2 both counts are the same cached object and the code answers correctly. With 128 copies of each, the two counts are different objects holding 128, so <code>==</code> is <code>false</code> and the method wrongly returns <code>true</code>. Every small test passes, which is what makes this bug dangerous. Use <code>equals</code>, <code>Integer.compare</code>, or unbox to <code>int</code> first.</p>`,
      testIndex: 8
    },
    {
      id: "w2", label: "Checking that the values are unique, not their counts", defect: "contract",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean uniqueOccurrences(int[] arr) {\n        Set<Integer> seen = new HashSet<>();\n        for (int x : arr) if (!seen.add(x)) return false;     // asks whether any value repeats\n        return true;\n    }\n}\n",
      why: `<p>This answers a different question: does any value occur twice? That is Contains Duplicate, negated. On <code>[1, 1]</code> there is a single value with count 2, so the counts are trivially unique and the answer is <code>true</code>, but this version sees the repeated 1 and returns <code>false</code>. Restating the contract with one small example of your own catches this before coding.</p>`,
      test: { a: [[1, 1]], e: true }
    },
    {
      id: "w3", label: "A counting array without an offset", defect: "edge-case",
      code: "class Solution {\n    public boolean uniqueOccurrences(int[] arr) {\n        int[] count = new int[1001];                 // indices 0..1000: no room for negative values\n        for (int x : arr) count[x]++;\n        boolean[] used = new boolean[arr.length + 1];\n        for (int c : count) {\n            if (c == 0) continue;\n            if (used[c]) return false;\n            used[c] = true;\n        }\n        return true;\n    }\n}\n",
      why: `<p>A counting array is a good choice for a small value range, and it avoids boxing entirely. But the range here is −1000 to 1000, and <code>count[x]</code> with a negative <code>x</code> throws <code>ArrayIndexOutOfBoundsException</code>. On <code>[-3]</code> the method crashes instead of returning <code>true</code>. The fix is <code>new int[2001]</code> and <code>count[x + 1000]++</code>.</p>`,
      test: { a: [[-3]], e: true }, stress: true
    }
  ],
  variations: [
    `<p><b>Contains Duplicate (LeetCode 217).</b> The same <code>HashSet.add</code> trick applied to the values themselves: the first <code>false</code> means a repeat.</p>`,
    `<p><b>Find Lucky Integer in an Array (LeetCode 1394).</b> Count the values, then return the largest value whose count equals the value itself.</p>`,
    `<p><b>Determine if Two Strings Are Close (LeetCode 1657).</b> Compare two strings by their letter counts: the same set of letters, and the same multiset of counts. Counting into <code>int[26]</code> and sorting the counts settles it.</p>`,
    `<p><b>Sort Characters By Frequency (LeetCode 451).</b> Count, then group the characters by count, either by sorting or with buckets indexed by count.</p>`
  ],
  explain: `<p>"I need to know whether two different values occur the same number of times; the values themselves can repeat. First I count: a HashMap from value to count, using merge. Then I check the counts for a repeat with a HashSet, because add returns false when the element is already there, so I can stop at the first repeated count. The invariant is that the set holds the counts I've checked so far and they're all different. That's O(n) expected time and O(number of distinct values) space. One Java detail matters here: the counts are Integer objects, and counts can go up to a thousand. If I compared two counts with double equals, I'd be comparing references, and that only works up to 127 because of the Integer cache. The set uses equals, so it's safe. I'd test a single value, two values that each occur once, values with 128 copies each, and negative values, because a counting array would need an offset."</p>`,
  followups: [
    { q: "Why does map.get(a) == map.get(b) sometimes work?", a: "Autoboxing calls Integer.valueOf, which returns shared cached objects for −128 to 127, so two small equal counts are the same object. From 128 on, each boxing creates a new object, and == compares references. Use equals, Integer.compare, or unbox to int." },
    { q: "Can you avoid boxing altogether?", a: "Yes. The values lie in [−1000, 1000], so count into an int[2001] with an offset of 1000, and mark counts already seen in a boolean[n + 1]. That is O(n + 2001) time with no objects created." }
  ],
  insight: {
    trigger: "Compare how often values occur, rather than the values themselves.",
    technique: "Count into a HashMap, then add the counts to a HashSet and watch for add returning false.",
    invariant: "seen holds the counts checked so far, and they are all different.",
    trap: "Comparing boxed Integer counts with ==, which breaks from 128 upwards; a counting array without an offset for negative values."
  },
  related: ["P0217", "RS01", "P0001"]
};
