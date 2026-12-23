export default {
  id: "P0146",
  source: "LeetCode 146",
  site: "leetcode",
  num: 146,
  title: "LRU Cache",
  url: "https://leetcode.com/problems/lru-cache/",
  difficulty: "Medium",
  tier: 1,
  minutes: 35,
  patterns: ["design", "linked-list", "hashing"],
  module: "m10",

  contract: `<p>Design a class <code>LRUCache</code> that stores at most <code>capacity</code> key-value pairs. <code>get(key)</code> returns the stored value, or <code>-1</code> if the key is absent. <code>put(key, value)</code> stores the pair, replacing the old value if the key is already present. When a <i>new</i> key arrives and the cache is already full, the key that was used longest ago is removed first. A successful <code>get</code> and every <code>put</code> count as a use. Both operations must take O(1) time on average.</p>`,
  clarify: [
    { q: "Does a get count as a use?", a: "Yes. A successful get makes that key the most recently used one. A get that misses changes nothing and returns -1." },
    { q: "If put updates a key that is already cached, does that count as a use, and can it evict anything?", a: "It counts as a use, so the key becomes the most recent. It never evicts, because the number of keys does not change, even when the cache is full." },
    { q: "Can the capacity be 1?", a: "Yes, capacity is between 1 and 3000. With capacity 1 every new key evicts the previous one, which is a good edge case to test." },
    { q: "Must both operations really be O(1)?", a: "Yes, on average. That rules out scanning a list for the oldest key or for the position of a key." }
  ],
  constraints: `<p>1 ≤ <code>capacity</code> ≤ 3000 · 0 ≤ <code>key</code> ≤ 10⁴ · 0 ≤ <code>value</code> ≤ 10⁵ · at most 2·10⁵ calls to <code>get</code> and <code>put</code> in total</p>`,
  target: `<p>2·10⁵ calls at O(1) each is a few million basic steps. A design that scans the recency order costs O(capacity) per call, up to 3000 × 2·10⁵ = 6·10⁸ steps, and it breaks the contract anyway. So we need a lookup in O(1) (a hash map) and a recency order in which any entry can be moved or removed in O(1) (a doubly linked list).</p>`,
  handExample: {
    input: "capacity = 2; put(1, 1), put(2, 2), get(1), put(3, 3), get(2), get(3). What do the three gets return?",
    answer: "1, -1, 3",
    accept: ["1, -1, 3", "[1, -1, 3]", "1 -1 3"],
    explain: `<p><code>get(1)</code> returns 1 and makes key 1 the most recent, so the order is 1, 2 (most recent first). <code>put(3, 3)</code> finds the cache full and evicts the least recently used key, which is 2, not 1. So <code>get(2)</code> returns -1 and <code>get(3)</code> returns 3.</p>`
  },
  six: {
    contract: "A fixed-capacity key-value store: get returns the value or -1; put inserts or updates; a new key in a full cache first evicts the least recently used key; gets and puts both count as uses; both run in O(1) on average.",
    constraints: "Capacity up to 3000 and 2·10⁵ calls: O(1) average per call. A scan per call would be up to 6·10⁸ steps.",
    example: "Capacity 2: put(1,1), put(2,2), get(1) → 1, put(3,3) evicts key 2, get(2) → -1, get(3) → 3.",
    brute: "Keep the keys in a list ordered by last use and search it on every call to move the key to the front: O(capacity) per call, O(capacity) space.",
    bottleneck: "Finding a key's place in the recency order and taking it out of the middle. A hash map from key to list node finds the place in O(1), and a doubly linked node can unlink itself in O(1).",
    invariant: "The map holds exactly the cached keys, each mapped to its node, and the list runs from the most to the least recently used key. It breaks if eviction unlinks the node but leaves its map entry, or if a get or an update does not move the node to the front."
  },
  hints: {
    h1: `<p>You need two things at once: the value of any key in O(1), and the key that was used longest ago. Which structure gives you each one, and how could you connect them?</p>`,
    h2: `<p>Keep a doubly linked list in recency order (most recent at the front) and a <code>HashMap&lt;Integer, Node&gt;</code> from each key to its node. For each of get, update and eviction, write down what must change in <i>both</i> structures so that they keep holding the same keys.</p>`,
    idea: `<p>Use sentinel <code>head</code> and <code>tail</code> nodes, and store the key in each node. <code>get</code>: look up the node, unlink it and push it to the front. <code>put</code> on an existing key: update the value and move the node to the front. <code>put</code> on a new key: if the map is full, unlink <code>tail.prev</code> and remove its key from the map; then insert the new node at the front and into the map.</p>`
  },
  steps: [
    { label: "Choose the two structures", html: `<p>A <code>HashMap&lt;Integer, Node&gt;</code> answers "where is this key?" in O(1). A doubly linked list keeps the recency order, most recent after <code>head</code> and least recent before <code>tail</code>. Each node stores its key as well as its value, because eviction starts from the node and must also remove the map entry.</p>` },
    { label: "Write the two list helpers", html: `<p><code>unlink(node)</code> joins its neighbours to each other; <code>pushFront(node)</code> splices it in after <code>head</code>. Each is four pointer assignments. The sentinels mean neither helper ever checks for <code>null</code>, even when the list is empty.</p>` },
    { label: "Get: look up, then refresh", html: `<p>A miss returns -1 and changes nothing. A hit unlinks the node, pushes it to the front and returns its value.</p>` },
    { label: "Put an existing key: update, then refresh", html: `<p>Overwrite the value, unlink the node and push it to the front. Nothing is evicted, because the number of keys stays the same.</p>` },
    { label: "Put a new key: evict if full, then insert", html: `<p>If <code>map.size() == capacity</code>, take <code>lru = tail.prev</code>, unlink it and call <code>map.remove(lru.key)</code>. Then create the node, put it in the map and push it to the front.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Between calls: (1) the keys in the map are exactly the keys of the list nodes, and each maps to its own node; (2) the list, read from <code>head</code> to <code>tail</code>, orders the keys from most to least recently used; (3) there are at most <code>capacity</code> keys.</p>
<p><b>Initialisation.</b> The map is empty and <code>head.next == tail</code>, so all three parts hold.</p>
<p><b>Maintenance.</b> A <code>get</code> that misses changes nothing, which is correct: a miss is not a use. A hit moves the node to the front; the key is now the most recent, and the relative order of all other keys is unchanged, so (2) holds. Neither structure gains or loses a key. A <code>put</code> on an existing key does the same move after changing the value. A <code>put</code> on a new key with a full cache removes the last node, which by (2) is the least recently used key, from both the list and the map, so (1) still holds and the size drops to <code>capacity − 1</code>. Inserting the new node at the front of the list and into the map then keeps (1), puts the newest use first for (2), and brings the size back to at most <code>capacity</code> for (3).</p>
<p><b>Conclusion.</b> Since (1) holds, <code>get</code> returns -1 exactly for absent keys and the stored value otherwise. Since (2) holds, the node evicted is always the least recently used one, which is what the contract asks for.</p>`,
  complexity: `<p><b>Time:</b> every call does at most one <code>HashMap.get</code>, one <code>put</code> or <code>remove</code> (O(1) on average; <code>Integer</code> keys spread well over the buckets) and a constant number of pointer assignments in <code>unlink</code> and <code>pushFront</code>. So each call is O(1) on average, and 2·10⁵ calls take a few million steps. There are no loops anywhere in the class.</p>
<p><b>Space:</b> O(capacity). The cache holds at most <code>capacity</code> nodes (two <code>int</code> fields and two references each, about 32 bytes) plus one map entry per key (a <code>HashMap.Node</code> of about 32 bytes and a boxed <code>Integer</code> key, cached by Java only for −128 to 127), plus the two sentinels.</p>`,
  traceNote: `<p>Each row shows the key order after the call, most recent first. Watch <code>get(1)</code> move key 1 to the front, which is why <code>put(3, 3)</code> evicts key 2. Later <code>put(1, 10)</code> updates key 1 and moves it to the front without evicting anything.</p>`,
  wrong: [
    {
      id: "w1", label: "Evicting from the list but not from the map", defect: "state-leak",
      find: "            map.remove(lru.key);               // the node must know its key for this\n",
      replace: "",
      why: `<p>The evicted node leaves the list but stays in the map, so the two structures no longer hold the same keys. A later <code>get</code> of the evicted key finds the stale node, "unlinks" it again using its old <code>prev</code> and <code>next</code> pointers (which cuts live nodes out of the list) and returns a value that should be gone. With capacity 1, <code>put(1, 1)</code>, <code>put(2, 2)</code>, <code>get(1)</code> returns 1 instead of -1.</p>`,
      test: { ops: ["LRUCache", "put", "put", "get"], a: [[1], [1, 1], [2, 2], [1]], e: [null, null, null, -1] }
    },
    {
      id: "w2", label: "A get that does not refresh recency", defect: "update-order",
      find: "        unlink(node);\n        pushFront(node);                       // a read makes the key most recent\n",
      replace: "",
      why: `<p>A read is a use, so it must move the key to the front. Without the move, the list orders keys by insertion, which makes this a FIFO cache. After <code>put(1, 1)</code>, <code>put(2, 2)</code>, <code>get(1)</code>, the next new key evicts key 1 instead of key 2.</p>`,
      test: { ops: ["LRUCache", "put", "put", "get", "put", "get", "get"], a: [[2], [1, 1], [2, 2], [1], [3, 3], [2], [1]], e: [null, null, null, 1, null, -1, 1] }
    },
    {
      id: "w3", label: "Updating a key without refreshing it", defect: "update-order",
      find: "            node.value = value;\n            unlink(node);\n            pushFront(node);\n",
      replace: "            node.value = value;\n",
      why: `<p>A <code>put</code> on an existing key is also a use. If only the value changes, the key keeps its old place in the list and can be evicted next even though it was just written. With capacity 2, <code>put(1, 1)</code>, <code>put(2, 2)</code>, <code>put(1, 10)</code>, <code>put(3, 3)</code> should evict key 2, but this version evicts key 1, so <code>get(1)</code> returns -1 instead of 10.</p>`,
      test: { ops: ["LRUCache", "put", "put", "put", "put", "get"], a: [[2], [1, 1], [2, 2], [1, 10], [3, 3], [1]], e: [null, null, null, null, null, 10] }
    },
    {
      id: "w4", label: "Checking for a full cache before looking up the key", defect: "update-order",
      find: "        Node node = map.get(key);\n        if (node != null) {\n            node.value = value;\n            unlink(node);\n            pushFront(node);\n            return;\n        }\n        if (map.size() == capacity) {\n            Node lru = tail.prev;              // least recently used\n            unlink(lru);\n            map.remove(lru.key);               // the node must know its key for this\n        }\n",
      replace: "        if (map.size() == capacity) {          // checked before the lookup\n            Node lru = tail.prev;\n            unlink(lru);\n            map.remove(lru.key);\n        }\n        Node node = map.get(key);\n        if (node != null) {\n            node.value = value;\n            unlink(node);\n            pushFront(node);\n            return;\n        }\n",
      why: `<p>Eviction is only needed when a <i>new</i> key arrives. Checking the size first evicts the least recently used key even when <code>put</code> is only updating an existing key, so the cache loses an entry for no reason. With capacity 2, <code>put(1, 1)</code>, <code>put(2, 2)</code>, <code>put(2, 20)</code> evicts key 1, and <code>get(1)</code> returns -1 instead of 1.</p>`,
      test: { ops: ["LRUCache", "put", "put", "put", "get"], a: [[2], [1, 1], [2, 2], [2, 20], [1]], e: [null, null, null, null, 1] }
    }
  ],
  variations: [
    `<p><b>The <code>LinkedHashMap</code> shortcut:</b> Java's <code>LinkedHashMap</code> already threads a doubly linked list through its entries. Created as <code>new LinkedHashMap&lt;&gt;(capacity, 0.75f, true)</code>, the last argument switches it to access order, so every <code>get</code>, <code>getOrDefault</code> and <code>put</code> moves the entry to the end. Overriding <code>removeEldestEntry</code> to return <code>size() &gt; capacity</code> evicts the oldest entry after each insertion. The whole cache is about ten lines. In an interview, mention it, then build the hand-written version if the interviewer wants to see the mechanics.</p>`,
    `<p><b>LFU Cache (LeetCode 460):</b> evict the least <i>frequently</i> used key, with ties broken by least recent use. Keep a map from key to node, a map from each use count to its own doubly linked list in recency order, and the current minimum count. Every operation is still O(1).</p>`,
    `<p><b>Design Linked List (LeetCode 707):</b> the same sentinel nodes and <code>unlink</code>/<code>pushFront</code>-style helpers, with an index walk added for the operations by position.</p>`,
    `<p><b>A cache with expiry:</b> in a Rail Saathi seat-availability cache each entry might also expire after 30 seconds. Store the expiry time in the node and treat an expired entry as a miss on <code>get</code>; a background sweep or a min-heap by expiry time removes the rest.</p>`
  ],
  explain: `<p>"I need two things in O(1): the value for a key, and the key that was used longest ago. A hash map gives the first. For the second I keep a doubly linked list in recency order, most recent at the front, with sentinel head and tail nodes so the pointer code has no special cases. The map stores key to node, and each node stores its key too, because eviction starts from the node. On get, a miss returns minus one; a hit unlinks the node, pushes it to the front and returns the value. On put of an existing key I update the value and move it to the front, and I don't evict, because the size doesn't change. On put of a new key, if the cache is full, I unlink tail.prev and remove its key from the map, then insert the new node at the front and in the map. The invariant is that the map and the list hold the same keys and the list is in recency order. Every operation is a hash lookup and a few pointer changes, so O(1) average time, and O(capacity) space. I'd test capacity one, a get that refreshes a key, and an update in a full cache. In real Java code I'd mention LinkedHashMap with access order."</p>`,
  followups: [
    { q: "How would you make the cache safe to use from several threads?", a: "The simplest correct version locks around both get and put with one lock, because a get also changes the list. For more throughput, split the keys by hash into several independently locked LRU caches; the eviction order is then only approximately global, which most caches accept." },
    { q: "Why a doubly linked list and not a singly linked one?", a: "To unlink a node from the middle you must change its predecessor's next pointer. With prev pointers that predecessor is one step away; a singly linked list would need a walk from the head to find it, which is O(capacity)." }
  ],
  insight: {
    trigger: "A fixed-size store that evicts the entry used longest ago, with O(1) get and put.",
    technique: "A HashMap from key to node plus a doubly linked list in recency order, with sentinel head and tail nodes; each node stores its key.",
    invariant: "The map and the list hold exactly the same keys, and the list runs from most to least recently used.",
    trap: "Evicting from the list but not from the map; forgetting that a get and an update both refresh recency; evicting before checking whether the key already exists."
  },
  related: ["P0706", "P0155", "P0138", "P0460"]
};
