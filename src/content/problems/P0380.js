export default {
  id: "P0380",
  source: "LeetCode 380",
  site: "leetcode",
  num: 380,
  title: "Insert Delete GetRandom O(1)",
  url: "https://leetcode.com/problems/insert-delete-getrandom-o1/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["design", "randomisation", "hashing"],
  module: "m26",

  contract: `<p>Design a class <code>RandomizedSet</code> that holds a set of distinct integers. <code>insert(val)</code> adds val and returns <code>true</code> if it was not present, otherwise returns <code>false</code>. <code>remove(val)</code> deletes val and returns <code>true</code> if it was present, otherwise returns <code>false</code>. <code>getRandom()</code> returns one of the current elements, each with the same probability; it is only called when the set is not empty. Every operation must take O(1) time on average.</p>`,
  clarify: [
    { q: "Can getRandom be called on an empty set?", a: "No, there is always at least one element when it is called, so it needs no empty check." },
    { q: "What exactly does 'the same probability' mean?", a: "If the set has k elements, each must be returned with probability 1/k on every call, independently of the order of insertion. Picking a random slot of an array that holds each element once does that." },
    { q: "Which values can appear?", a: "Any int, from −2³¹ to 2³¹ − 1, so no counting array indexed by value; a hash map is needed." },
    { q: "How will my getRandom be tested, if its answer is random?", a: "The course driver calls it many times for each getRandom in a test and records \"ok\" when every returned value is in the set and every element comes back often enough. A failure shows what went wrong, for example a value that is not in the set." }
  ],
  constraints: `<p>−2³¹ ≤ <code>val</code> ≤ 2³¹ − 1 · at most 2·10⁵ calls to <code>insert</code>, <code>remove</code> and <code>getRandom</code> · the set is not empty whenever <code>getRandom</code> is called</p>`,
  target: `<p>2·10⁵ calls at O(1) each is a few million steps. A <code>HashSet</code> alone gives O(1) insert and remove, but it has no "element number i", so a uniform pick must walk its iterator: O(n) per call, up to 10⁵ × 5·10⁴ = 5·10⁹ steps. An <code>ArrayList</code> alone gives O(1) random access but O(n) search and removal. Together they give O(1) average for all three, as long as removal never shifts the list.</p>`,
  handExample: {
    input: "insert(4), insert(9), insert(6), remove(4). What do values and indexOf hold afterwards, if removal moves the last element into the hole?",
    answer: "values = [6, 9]; indexOf = {6: 0, 9: 1}",
    accept: ["values = [6, 9]; indexOf = {6: 0, 9: 1}", "[6, 9]", "[6, 9], {6: 0, 9: 1}", "6 9", "[6,9] {6=0, 9=1}"],
    explain: `<p>After the inserts, values = [4, 9, 6] and indexOf = {4: 0, 9: 1, 6: 2}. Removing 4 copies the last element, 6, into index 0, records that 6 now lives at index 0, drops the last slot and deletes 4 from the map. Nothing else moves, so the removal is O(1).</p>`
  },
  six: {
    contract: "A set of distinct ints with insert and remove returning whether they changed the set, and getRandom returning each element with equal probability; all O(1) on average.",
    constraints: "Up to 2·10⁵ calls, any int values, getRandom never on an empty set: every operation must be O(1).",
    example: "insert(5) → true, remove(7) → false, insert(7) → true, getRandom() → 5 or 7, each half the time.",
    brute: "A HashSet with getRandom walking its iterator to a random position (O(n)), or an ArrayList with contains and remove(Object) (O(n)).",
    bottleneck: "A uniform pick needs positions 0..k−1 (an array), but removing from the middle of an array shifts everything after it. Fill the hole with the last element instead, and keep a map from value to position so the hole can be found in O(1).",
    invariant: "values holds each element exactly once and indexOf maps each element to its index in values. It breaks if remove forgets to record the moved element's new index, or deletes val from the map before re-pointing the last element (when val is itself the last)."
  },
  hints: {
    h1: `<p>Which structure lets you pick a uniformly random element in O(1)? Which one lets you find an element in O(1)? Can one of them make up for what the other lacks?</p>`,
    h2: `<p>Keep the elements in an <code>ArrayList</code>, so <code>get(random.nextInt(size))</code> is a fair O(1) pick, and a <code>HashMap</code> from each element to its index. Removing from the middle of the list would shift every later element and invalidate their indices. Which element could you move into the hole so that nothing shifts?</p>`,
    idea: `<p>insert: if the map has val, return false; otherwise map val to <code>values.size()</code> and append it. remove: find its index, copy the last element into that index, update the last element's entry in the map, delete the last slot with <code>values.remove(values.size() - 1)</code>, and only then delete val from the map. getRandom: <code>values.get(random.nextInt(values.size()))</code>.</p>`
  },
  steps: [
    { label: "Choose the two structures", html: `<p>An <code>ArrayList&lt;Integer&gt; values</code> holds each element once, so any index 0..k−1 names exactly one element. A <code>HashMap&lt;Integer, Integer&gt; indexOf</code> says where each element sits in that list.</p>` },
    { label: "Insert at the end", html: `<p>If <code>indexOf</code> already has val, return false. Otherwise record <code>indexOf.put(val, values.size())</code> and append; adding at the end of an <code>ArrayList</code> is amortised O(1).</p>` },
    { label: "Remove by moving the last element into the hole", html: `<p>Look up the index <code>at</code> of val. Copy the last element into <code>at</code> and update its map entry, then delete the last slot. Use <code>values.remove(values.size() - 1)</code>: with an <code>int</code> argument this is the remove-by-index overload, and removing the last index shifts nothing. Delete val from the map last, so that the case where val <i>is</i> the last element still ends with val gone.</p>` },
    { label: "Pick a random index", html: `<p><code>random.nextInt(values.size())</code> returns 0..size−1, each with equal probability (the bound is exclusive), and each index holds a different element, so every element has probability 1/size.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Between calls, <code>values</code> contains every element of the set exactly once, and for each element v, <code>values.get(indexOf.get(v)) == v</code>; the map has no other keys.</p>
<p><b>insert.</b> If val is present, nothing changes and false is right. Otherwise val is appended at index <code>size</code> and mapped to it, so both parts still hold.</p>
<p><b>remove.</b> If val is absent, nothing changes and false is right. Otherwise let <code>at</code> be its index and <code>last</code> the element at the end. Writing <code>last</code> into <code>at</code> and mapping <code>last → at</code> keeps the pair consistent for <code>last</code>; deleting the final slot then removes the duplicate copy of <code>last</code>; deleting val's key removes val from both structures. If val was the last element, <code>at</code> is the final index: the copy and the put are harmless, the slot deletion removes val, and the final <code>indexOf.remove(val)</code> undoes the put. Either way every other element keeps its index.</p>
<p><b>getRandom.</b> With k elements, <code>nextInt(k)</code> picks each index with probability 1/k, and by the invariant each index holds a different element, so each element is returned with probability 1/k.</p>`,
  complexity: `<p><b>Time.</b> insert: one <code>containsKey</code>, one <code>put</code> and one amortised O(1) <code>add</code>. remove: one <code>get</code>, two list writes, one <code>put</code>, one <code>remove</code> of the last index (no shifting) and one map <code>remove</code>. getRandom: one <code>nextInt</code> and one <code>get</code>. All O(1) on average (hash operations), so 2·10⁵ calls take a few million steps.</p>
<p><b>Space.</b> O(n) for n elements. Each element costs roughly 90 bytes: a boxed <code>Integer</code> in the list and another as the map key (values outside −128..127 are not cached), a boxed index, a <code>HashMap</code> node of about 32 bytes, and the slots of the list's and the map's arrays.</p>`,
  traceNote: `<p>The trace shows only the calls that change the structures. After <code>remove(10)</code>, 30 has moved from index 2 to index 0, its map entry says 0, and 20 has not moved at all.</p>`,
  wrong: [
    {
      id: "w1", label: "Deleting val from the map before re-pointing the last element", defect: "update-order",
      find: "        indexOf.put(last, at);\n        values.remove(values.size() - 1);                    // remove(int index): nothing shifts\n        indexOf.remove(val);                                 // after the move, so val == last works too\n",
      replace: "        indexOf.remove(val);                                 // removed first...\n        indexOf.put(last, at);                               // ...and put back when val is the last element\n        values.remove(values.size() - 1);\n",
      why: `<p>When val is the last element of the list, <code>last == val</code>, so the <code>put</code> after the delete writes val back into the map. The set then believes val is still present: after <code>insert(1)</code>, <code>remove(1)</code>, the next <code>insert(1)</code> returns false. The order matters only in this case, which is why the smallest test, a set of one element, finds it.</p>`,
      test: { a: [["RandomizedSet", "insert", "remove", "insert"], [[], [1], [1], [1]], 1], e: [null, true, true, true] }
    },
    {
      id: "w2", label: "Not recording where the last element moved", defect: "state-leak",
      find: "        indexOf.put(last, at);\n", replace: "",
      why: `<p>The list is right after the first removal, but the moved element's map entry still names its old position, so the invariant is broken. Later operations use that stale index: after inserting 1, 2, 3, removing 1 and inserting 4, the map says both 3 and 4 are at index 2. Removing 3 then deletes 4's slot instead, so the list keeps 3, which is no longer in the set, and getRandom returns it.</p>`,
      test: { a: [["RandomizedSet", "insert", "insert", "insert", "remove", "insert", "remove", "getRandom"], [[], [1], [2], [3], [1], [4], [3], []], 300], e: [null, true, true, true, true, true, true, "ok"] }
    },
    {
      id: "w3", label: "A HashSet and an iterator walk", defect: "too-slow",
      code: "import java.util.*;\n\nclass RandomizedSet {\n    private final Set<Integer> set = new HashSet<>();\n    private final Random random = new Random();\n\n    public RandomizedSet() {\n    }\n\n    public boolean insert(int val) { return set.add(val); }\n\n    public boolean remove(int val) { return set.remove(val); }\n\n    public int getRandom() {                          // walk the iterator to a random position: O(n)\n        int skip = random.nextInt(set.size());\n        Iterator<Integer> it = set.iterator();\n        while (skip-- > 0) it.next();\n        return it.next();\n    }\n}\n",
      why: `<p>insert and remove are O(1) and the pick is uniform, so every small test passes. But a <code>HashSet</code> has no positions, so getRandom walks on average half the set. On the second performance test, 99 999 calls on 10⁵ elements make about 5·10⁹ iterator steps, far past the limit. The contract asks for O(1) getRandom, which needs an array.</p>`,
      perf: 2
    },
    {
      id: "w4", label: "A random bound of size − 1", defect: "off-by-one",
      find: "return values.get(random.nextInt(values.size()));    // each index equally likely",
      replace: "return values.get(random.nextInt(values.size() - 1));   // the bound is already exclusive",
      why: `<p><code>nextInt(bound)</code> already excludes the bound, so subtracting 1 means the last index is never picked. With elements 1 and 2, every call returns 1, and the driver reports that 2 is returned too rarely. With one element, <code>nextInt(0)</code> throws <code>IllegalArgumentException</code>.</p>`,
      test: { a: [["RandomizedSet", "insert", "insert", "getRandom"], [[], [1], [2], []], 300], e: [null, true, true, "ok"] }
    }
  ],
  variations: [
    `<p><b>Duplicates allowed (LeetCode 381):</b> the list may hold a value several times, so the map goes from value to a <i>set</i> of indices. Removal takes any index from that set, moves the last element into it, and updates the moved element's index set.</p>`,
    `<p><b>Random Pick with Weight (LeetCode 528):</b> elements have weights instead of equal chances. Build prefix sums of the weights, draw a number in [1, total], and binary-search the first prefix at least that large: O(log n) per pick.</p>`,
    `<p><b>Linked List Random Node (LeetCode 382):</b> the size is unknown or the data is a stream, so there are no indices. Reservoir sampling keeps the i-th element with probability 1/i, which leaves every element equally likely after one pass.</p>`,
    `<p><b>Shuffle an Array (LeetCode 384):</b> the Fisher–Yates shuffle swaps position i with a random position in [i, n − 1], the same "random index plus swap" idea, and produces every order with equal probability.</p>`
  ],
  explain: `<p>"I need insert, remove and a uniform random pick, all in O(1). A random pick needs positions, so I keep the elements in an ArrayList and pick values.get(random.nextInt(size)); nextInt's bound is exclusive, so that's every index equally likely. To find an element quickly I keep a HashMap from value to its index. Insert appends and records the index. The hard part is remove: deleting from the middle of the list would shift everything, so instead I copy the last element into the hole, update that element's index in the map, delete the last slot, which is O(1), and only then remove val from the map, so the case where val is the last element still works. The invariant is that the list holds each element once and the map gives each element's index. Everything is O(1) on average with O(n) space. I'd test removing the only element and inserting it again, removing an element that was moved earlier, and a set of one element for getRandom."</p>`,
  followups: [
    { q: "How would you allow duplicates?", a: "Map each value to the set of its indices in the list. Insert adds the new index to that set. Remove takes any index from val's set, moves the last element into it, replaces the last element's old index with the new one in its own set, and deletes the last slot. All operations stay O(1) on average." },
    { q: "Is java.util.Random good enough here, and what if several threads call getRandom?", a: "For a fair pick, Random.nextInt(bound) is uniform. It is thread-safe but contended under many threads; ThreadLocalRandom.current().nextInt(bound) avoids that. The structure itself still needs a lock, because remove changes the list and the map together." }
  ],
  insight: {
    trigger: "Insert, delete and a uniformly random element, all O(1).",
    technique: "An ArrayList for positions plus a HashMap from value to index; remove by moving the last element into the hole, then deleting the last slot.",
    invariant: "The list holds each element once, and the map gives each element's current index.",
    trap: "Not updating the moved element's index, deleting val from the map too early when it is the last element, an iterator walk for getRandom, and nextInt(size − 1)."
  },
  related: ["P0382", "P0384", "P0528", "P0146"]
};
