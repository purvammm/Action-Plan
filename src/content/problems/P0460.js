export default {
  id: "P0460",
  source: "LeetCode 460",
  site: "leetcode",
  num: 460,
  title: "LFU Cache",
  url: "https://leetcode.com/problems/lfu-cache/",
  difficulty: "Hard",
  tier: 1,
  minutes: 40,
  patterns: ["design", "hashing", "linked-list"],
  module: "m27",

  contract: `<p>Design a class <code>LFUCache</code> that stores at most <code>capacity</code> key-value pairs. <code>get(key)</code> returns the stored value, or <code>-1</code> if the key is absent. <code>put(key, value)</code> stores the pair, replacing the value if the key is already cached. Every cached key has a use count: it starts at 1 when <code>put</code> inserts the key, and goes up by 1 on every successful <code>get</code> and every <code>put</code> to that key. When a <i>new</i> key arrives and the cache is full, the key with the smallest use count is removed first; if several keys share that count, the one whose last use is oldest goes. Both operations must run in O(1) time on average.</p>`,
  clarify: [
    { q: "Does a get that misses count as a use or change anything?", a: "No. A miss returns -1 and leaves every count and the recency order exactly as they were." },
    { q: "Does put on a key that is already cached count as a use, and can it evict?", a: "It counts: the count goes up by 1 and the key becomes the most recent of its count. It never evicts, because the number of keys does not change." },
    { q: "When several keys share the smallest count, which one is evicted?", a: "The least recently used of them, that is, the one whose last get or put is oldest." },
    { q: "If an evicted key is put again later, does it keep its old count?", a: "No. Eviction forgets the key completely; when it comes back it starts again at count 1." },
    { q: "Can the capacity be 0?", a: "The constraints say it is at least 1. If 0 were allowed, put would have to do nothing, because there is no room for any key; one guard at the top of put would handle it." }
  ],
  constraints: `<p>1 ≤ <code>capacity</code> ≤ 10⁴ · 0 ≤ <code>key</code> ≤ 10⁵ · 0 ≤ <code>value</code> ≤ 10⁹ · at most 2·10⁵ calls to <code>get</code> and <code>put</code> in total</p>`,
  target: `<p>2·10⁵ calls at O(1) each is a few million basic steps. Scanning every key for the least used one costs O(capacity) per eviction: up to 10⁴ × 2·10⁵ = 2·10⁹ steps, far too slow. A <code>TreeSet</code> ordered by (count, last use) would cost O(log capacity) per call, about 14 tree levels, which is affordable for 2·10⁵ calls, but the contract asks for O(1) on average: hash maps for every lookup, keys grouped by count in recency order, and the smallest count remembered in a field.</p>`,
  handExample: {
    input: "capacity = 2; put(1, 1), get(1), put(2, 2), put(3, 3), get(1), get(2), get(3). What do the last three gets return?",
    answer: "1, -1, 3",
    accept: ["1, -1, 3", "[1, -1, 3]", "1 -1 3"],
    explain: `<p>After <code>get(1)</code>, key 1 has count 2. Key 2 arrives with count 1, so when <code>put(3, 3)</code> finds the cache full it evicts key 2, the least used key, even though key 1 was used longer ago. An LRU cache would have evicted key 1 instead. So the gets return 1, -1 and 3.</p>`
  },
  six: {
    contract: "Fixed capacity; get returns the value or -1; put inserts or updates; each hit and each put to a cached key adds one use; a new key in a full cache first evicts the key with the fewest uses, the least recently used of those on a tie; O(1) average per call.",
    constraints: "Capacity ≤ 10⁴ and 2·10⁵ calls: a scan per eviction is up to 2·10⁹ steps, so each call must be O(1) on average.",
    example: "Capacity 2: put(1,1), get(1), put(2,2), put(3,3) evicts key 2 (one use) and keeps key 1 (two uses): get(1) → 1, get(2) → -1, get(3) → 3.",
    brute: "Store {value, count, time of last use} for each key and scan all keys on eviction for the smallest (count, last use): O(capacity) per eviction.",
    bottleneck: "Finding the least used key. A use only moves a key from count f to f + 1, so group the keys by count, keep each group in recency order, and remember the smallest count in a field.",
    invariant: "keysByCount[f] holds exactly the keys used f times, least recent first, and minCount is the smallest count present. It breaks if a new key does not reset minCount to 1, or if minCount is not moved up when its last key is used."
  },
  hints: {
    h1: `<p>In an LRU cache one ordering was enough. Here keys are ordered first by how often they were used and then by how recently. When a key is used once more, how far can it move in that order?</p>`,
    h2: `<p>A key's count only ever goes from f to f + 1. Keep a map from each count to the keys with that count, in recency order, and a field <code>minCount</code> with the smallest count present. Which operations can change <code>minCount</code>, and to what value?</p>`,
    idea: `<p>Three maps: key → value, key → count, and count → <code>LinkedHashSet</code> of keys. <code>touch(key)</code> removes the key from set f (deleting the set when it becomes empty, and if f was <code>minCount</code>, setting <code>minCount = f + 1</code>) and adds it to set f + 1. Evict with <code>keysByCount.get(minCount).removeFirst()</code>. After inserting a new key at count 1, set <code>minCount = 1</code>.</p>`
  },
  steps: [
    { label: "Choose the state", html: `<p><code>values</code> (key → value), <code>counts</code> (key → use count), <code>keysByCount</code> (count → <code>LinkedHashSet</code> of keys) and <code>int minCount</code>. A <code>LinkedHashSet</code> adds at the end, removes any element and removes the oldest element in O(1), so each set keeps its keys in recency order for free.</p>` },
    { label: "Write touch: one more use", html: `<p>Read the count f, remove the key from set f, add it to the end of set f + 1 and store f + 1. If set f is now empty, delete it from the map; if f was <code>minCount</code>, the new minimum is f + 1, because the key just moved there and nothing was below f.</p>` },
    { label: "Get: miss or touch", html: `<p>A miss returns -1 and changes nothing. A hit calls <code>touch</code> and returns the value.</p>` },
    { label: "Put an existing key: update, then touch", html: `<p>Overwrite the value and call <code>touch</code>. There is no eviction, because the number of keys stays the same.</p>` },
    { label: "Put a new key: evict if full, then insert at count 1", html: `<p>If the cache is full, <code>keysByCount.get(minCount).removeFirst()</code> is the victim: the least recent key among the least used. Delete its set if it is now empty, and remove the victim from <code>values</code> and <code>counts</code>. Then insert the new key with count 1 at the end of set 1 and set <code>minCount = 1</code>, since no count can be smaller.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Between calls: (1) <code>values</code> and <code>counts</code> hold the same keys, the cached ones, at most <code>capacity</code> of them; (2) for every f, <code>keysByCount[f]</code> is exactly the set of cached keys whose count is f, ordered from least to most recently used, and no stored set is empty; (3) if the cache is not empty, <code>minCount</code> is the smallest key of <code>keysByCount</code>.</p>
<p><b>Initialisation.</b> All maps are empty, so (1) and (2) hold and (3) says nothing.</p>
<p><b>touch(key) with count f.</b> The key leaves set f and joins the end of set f + 1, where it is now the most recent key with count f + 1; every other key keeps its count and its place, so (2) holds. If set f became empty and f was <code>minCount</code>, no cached key has a count below f + 1 and the key itself has f + 1, so the minimum is f + 1. Otherwise some key still has the old minimum (counts only grow, and only this key changed), so <code>minCount</code> stays right: (3) holds.</p>
<p><b>The operations.</b> A <code>get</code> miss changes nothing, which is correct because a miss is not a use. A hit, and a <code>put</code> to a cached key, are one use each, which <code>touch</code> records. A <code>put</code> of a new key into a full cache removes the first key of <code>keysByCount[minCount]</code>: by (3) that set holds the keys with the smallest count and by (2) its first key is the least recent of them, which is exactly the key the contract evicts. Removing it from all three maps keeps (1) and (2). Inserting the new key at the end of set 1 keeps (2), and <code>minCount = 1</code> is right because no count is below 1.</p>
<p><b>Conclusion.</b> By (1), <code>get</code> returns -1 exactly for absent keys and the stored value otherwise; by (2) and (3), every eviction removes the key the contract names.</p>`,
  complexity: `<p><b>Time.</b> Each call does a constant number of <code>HashMap</code> <code>get</code>, <code>put</code>, <code>containsKey</code>, <code>remove</code> and <code>computeIfAbsent</code> calls (O(1) on average) and at most one <code>LinkedHashSet</code> <code>add</code>, <code>remove</code> or <code>removeFirst</code>. A <code>LinkedHashSet</code> is a hash table with a doubly linked list threaded through its entries, so removing any element, or the oldest one, is O(1) too. There are no loops, so every call is O(1) on average and 2·10⁵ calls cost a few million steps.</p>
<p><b>Space.</b> O(capacity). Each cached key has one entry in <code>values</code>, one in <code>counts</code> and one in a <code>LinkedHashSet</code> (roughly 40 to 50 bytes each with the boxed <code>Integer</code>s; Java caches boxes only for −128 to 127), and there are at most <code>capacity</code> sets.</p>`,
  traceNote: `<p>Watch <code>minCount</code>. <code>get(7)</code> empties the count-1 set, so <code>minCount</code> moves up to 2. <code>put(9, 90)</code> then evicts key 5, the less recent of the two keys with count 2, and the new key brings <code>minCount</code> back to 1. Later <code>put(4, 40)</code> evicts 9, not 7, because the update <code>put(7, 71)</code> gave key 7 its third use.</p>`,
  wrong: [
    {
      id: "w1", label: "Setting the minimum count only for the first key", defect: "invariant",
      find: "        minCount = 1;                                           // a new key is the least used of all",
      replace: "        if (minCount == 0) minCount = 1;                        // only the very first key sets it",
      why: `<p>Every new key has count 1, so every insertion must set <code>minCount</code> back to 1, not just the first. Here <code>get(1)</code> moves the minimum up to 2, then key 2 arrives with count 1 but <code>minCount</code> stays 2. <code>put(3, 3)</code> therefore evicts from the count-2 set, which holds key 1, the most used key, and keeps key 2, the least used one. Part (3) of the invariant is broken as soon as key 2 is inserted.</p>`,
      test: { ops: ["LFUCache", "put", "get", "put", "put", "get", "get", "get"], a: [[2], [1, 1], [1], [2, 2], [3, 3], [1], [2], [3]], e: [null, null, 1, null, null, 1, -1, 3] }
    },
    {
      id: "w2", label: "Not moving the minimum count up when its last key is used", defect: "invariant",
      find: "            if (minCount == f) minCount = f + 1;                // it was the last key with the minimum count\n",
      replace: "",
      why: `<p>When <code>touch</code> takes the last key out of the set for <code>minCount</code>, that set is deleted and the minimum moves up by one. Without the update, <code>minCount</code> names a count that no key has. With capacity 1, <code>get(1)</code> moves key 1 to count 2 and deletes the count-1 set; the next <code>put(2, 2)</code> asks for <code>keysByCount.get(1)</code>, gets <code>null</code>, and throws <code>NullPointerException</code>. Tests whose evictions happen while the minimum set still has keys pass, which is why this bug survives the first examples people try.</p>`,
      test: { ops: ["LFUCache", "put", "get", "put", "get"], a: [[1], [1, 1], [1], [2, 2], [2]], e: [null, null, 1, null, 2] }
    },
    {
      id: "w3", label: "A HashSet for each count", defect: "collection-trap",
      code: "import java.util.*;\n\nclass LFUCache {\n    private final int capacity;\n    private final Map<Integer, Integer> values = new HashMap<>();\n    private final Map<Integer, Integer> counts = new HashMap<>();\n    private final Map<Integer, Set<Integer>> keysByCount = new HashMap<>();\n    private int minCount = 0;\n\n    public LFUCache(int capacity) {\n        this.capacity = capacity;\n    }\n\n    public int get(int key) {\n        Integer value = values.get(key);\n        if (value == null) return -1;\n        touch(key);\n        return value;\n    }\n\n    public void put(int key, int value) {\n        if (values.containsKey(key)) {\n            values.put(key, value);\n            touch(key);\n            return;\n        }\n        if (values.size() == capacity) {\n            Set<Integer> coldest = keysByCount.get(minCount);\n            int victim = coldest.iterator().next();             // a HashSet has no recency order\n            coldest.remove(victim);\n            if (coldest.isEmpty()) keysByCount.remove(minCount);\n            values.remove(victim);\n            counts.remove(victim);\n        }\n        values.put(key, value);\n        counts.put(key, 1);\n        keysByCount.computeIfAbsent(1, c -> new HashSet<>()).add(key);\n        minCount = 1;\n    }\n\n    private void touch(int key) {\n        int f = counts.get(key);\n        Set<Integer> set = keysByCount.get(f);\n        set.remove(key);\n        if (set.isEmpty()) {\n            keysByCount.remove(f);\n            if (minCount == f) minCount = f + 1;\n        }\n        counts.put(key, f + 1);\n        keysByCount.computeIfAbsent(f + 1, c -> new HashSet<>()).add(key);\n    }\n}\n",
      why: `<p>The counts are right, but a <code>HashSet</code> iterates in the order of its hash buckets, not in the order keys were added, so "the first key" is not the least recently used one. Small <code>Integer</code> keys land in buckets by value, so this version evicts the smallest key among the least used. After <code>put(2, 2)</code> and <code>put(1, 1)</code>, <code>put(3, 3)</code> must evict key 2, the older one, but this version evicts key 1. The tie rule needs an ordered set: <code>LinkedHashSet</code> keeps insertion order, and a key that is used is removed and added again, which moves it to the end.</p>`,
      test: { ops: ["LFUCache", "put", "put", "put", "get", "get"], a: [[2], [2, 2], [1, 1], [3, 3], [2], [1]], e: [null, null, null, null, -1, 1] }
    },
    {
      id: "w4", label: "Scanning every key to find the victim", defect: "too-slow",
      code: "import java.util.*;\n\nclass LFUCache {\n    private final int capacity;\n    private final Map<Integer, long[]> entries = new HashMap<>();   // key -> {value, count, last use}\n    private long clock = 0;\n\n    public LFUCache(int capacity) {\n        this.capacity = capacity;\n    }\n\n    public int get(int key) {\n        long[] e = entries.get(key);\n        if (e == null) return -1;\n        e[1]++;\n        e[2] = ++clock;\n        return (int) e[0];\n    }\n\n    public void put(int key, int value) {\n        long[] e = entries.get(key);\n        if (e != null) { e[0] = value; e[1]++; e[2] = ++clock; return; }\n        if (entries.size() == capacity) {\n            int victim = -1;\n            long[] worst = null;\n            for (Map.Entry<Integer, long[]> x : entries.entrySet()) {     // O(capacity) per eviction\n                long[] v = x.getValue();\n                if (worst == null || v[1] < worst[1] || (v[1] == worst[1] && v[2] < worst[2])) { worst = v; victim = x.getKey(); }\n            }\n            entries.remove(victim);\n        }\n        entries.put(key, new long[]{value, 1, ++clock});\n    }\n}\n",
      why: `<p>Storing a count and a timestamp per key is correct, and it is the natural first design. The eviction scan is the problem. In the second performance test the cache holds 10⁴ keys and about 1.75·10⁵ puts each evict one, so the scans inspect roughly 1.75·10⁹ entries, far over the limit. Grouping keys by count and keeping <code>minCount</code> turns the scan into one <code>removeFirst</code>.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>LRU Cache (LeetCode 146):</b> the special case with a single ordering. One recency list plus a key-to-node map; LFU adds a list per count and the minimum count.</p>`,
    `<p><b>Hand-written lists instead of <code>LinkedHashSet</code>.</b> Interviewers sometimes ask for the version without library ordering: a node per key holding the key, value and count, and a doubly linked list with sentinels per count. <code>touch</code> unlinks the node from list f and pushes it onto list f + 1; eviction unlinks the tail of the list for <code>minCount</code>. The invariant and the <code>minCount</code> rules are exactly the same.</p>`,
    `<p><b>A <code>TreeSet</code> of (count, last use, key).</b> Simpler to get right under pressure: update a key by removing its old tuple and adding a new one, and evict with <code>pollFirst</code>. Every call is O(log capacity), which passes here; say clearly that it does not meet the O(1) requirement.</p>`,
    `<p><b>Maximum Frequency Stack (LeetCode 895):</b> the same "group by count and track the extreme count" idea, but popping from the highest count instead of evicting from the lowest.</p>`
  ],
  explain: `<p>"I need get and put in O(1), and eviction by smallest use count, with ties going to the least recently used key. A use only moves a key from count f to f plus one, so I group keys by count. I keep three hash maps: key to value, key to count, and count to a LinkedHashSet of keys, which keeps each group in recency order. I also keep minCount, the smallest count present. A use is a touch: remove the key from set f, delete that set if it's empty, and if f was the minimum, the minimum becomes f plus one; then add the key to the end of set f plus one. Get is a lookup plus a touch. Put on an existing key updates the value and touches it. Put on a new key, when the cache is full, removes the first key of the set for minCount, which is the least recent of the least used; then inserts the key at count one and sets minCount to one. Every step is a constant number of hash operations, so O(1) average per call and O(capacity) space. I'd test capacity one, a tie on count, and a get that empties the minimum set."</p>`,
  followups: [
    { q: "Why does minCount never need a search?", a: "It only changes in two ways. A new key has count 1, the smallest possible, so it sets minCount to 1. A touch can only empty the set for minCount by moving its last key to minCount + 1, and that key is then the new minimum. No other operation lowers or raises it." },
    { q: "How would you write it without LinkedHashSet?", a: "With a node per key (key, value, count, prev, next) and one doubly linked list with sentinels per count, kept in a map from count to list. touch unlinks the node and pushes it onto the next count's list; eviction removes the node before the tail sentinel of the minCount list. The cost stays O(1) per call." }
  ],
  insight: {
    trigger: "Evict by how often a key was used, with ties by how recently, and every call O(1).",
    technique: "HashMaps for value and count, a map from count to a LinkedHashSet of keys in recency order, and a minCount field.",
    invariant: "keysByCount[f] holds exactly the keys used f times, least recent first; minCount is the smallest count present.",
    trap: "Not resetting minCount to 1 for every new key, not moving it up when its set empties, and using a HashSet, which has no recency order."
  },
  related: ["P0146", "P0706", "P0295", "P1472"]
};
