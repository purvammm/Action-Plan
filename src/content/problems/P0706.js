export default {
  id: "P0706",
  source: "LeetCode 706",
  site: "leetcode",
  num: 706,
  title: "Design HashMap",
  url: "https://leetcode.com/problems/design-hashmap/",
  difficulty: "Easy",
  tier: 1,
  minutes: 30,
  patterns: ["hashing", "design"],
  module: "m05",

  contract: `<p>Write a class <code>MyHashMap</code> that maps integer keys to integer values without using any built-in hash table. <code>put(key, value)</code> adds the pair, or replaces the value if the key is already present; <code>get(key)</code> returns the value for the key, or −1 if it is absent; <code>remove(key)</code> deletes the key if it is present and does nothing otherwise.</p>`,
  clarify: [
    { q: "May I use java.util.HashMap or HashSet inside?", a: "No, building the table is the exercise. Arrays and your own node class are fine." },
    { q: "What does put do with a key that is already there?", a: "It replaces the value. The map never holds two entries for one key." },
    { q: "What does get return for a missing key?", a: "−1. Values are never negative, so −1 cannot be a real value." },
    { q: "How many keys and calls should I plan for?", a: "Keys and values are between 0 and 10⁶, with at most 10⁴ calls in total. A plain array of 10⁶ + 1 slots would also work here, but the lesson is the general table that works for any key range." }
  ],
  constraints: `<p>0 ≤ <code>key</code>, <code>value</code> ≤ 10⁶ · at most 10⁴ calls to <code>put</code>, <code>get</code> and <code>remove</code></p>`,
  target: `<p>With at most 10⁴ calls even O(n) per call would finish quickly, so the goal is the structure rather than speed: O(1) expected time per call from a table of short chains, kept short by a load factor of 0.75 and doubling, with O(n) space for n keys.</p>`,
  handExample: {
    input: "MyHashMap(), put(2, 5), put(2, 7), get(2), remove(2), get(2)",
    answer: "7, -1",
    accept: ["7, -1", "7 -1", "[7, -1]", "null, null, null, 7, null, -1"],
    explain: `<p>The second <code>put</code> replaces 5 with 7, so the first <code>get</code> returns 7. After <code>remove(2)</code> the key is gone, so the second <code>get</code> returns −1.</p>`
  },
  six: {
    contract: "put inserts or replaces, get returns the value or −1, remove deletes if present; no built-in hash tables.",
    constraints: "Keys and values in [0, 10⁶], at most 10⁴ calls: aim for O(1) expected per call with chaining.",
    example: "put(2, 5), put(2, 7), get(2) → 7, remove(2), get(2) → −1.",
    brute: "A list of (key, value) pairs searched from the start: O(n) per call. Or an int array of 10⁶ + 1 slots: O(1) per call but 4 MB however few keys there are.",
    bottleneck: "The list compares a key with every stored pair. A hash function sends each key to one bucket, so only that bucket's short chain is searched.",
    invariant: "Each present key is in exactly one node, in the bucket indexFor(key) picks for the current capacity, and size ≤ 0.75 × capacity. A put that adds a second node for a key, or a resize that keeps the old indices, breaks it."
  },
  hints: {
    h1: `<p>Start from an array of buckets. Given a key, how do you choose its bucket, and what happens when two keys choose the same one?</p>`,
    h2: `<p>Keep a linked chain of (key, value) nodes in each bucket. Invariant: every key is in exactly one node, in the bucket its hash picks. What must <code>put</code> check before it adds a node, and what must <code>remove</code> do when the node is the first in its chain?</p>`,
    idea: `<p>Use <code>Node[] buckets</code> with a power-of-two length and index <code>hash &amp; (length − 1)</code>. <code>put</code> searches the chain and updates or prepends; <code>get</code> searches the chain; <code>remove</code> unlinks with a <code>prev</code> pointer, or moves the bucket's head when there is none. When size passes 3/4 of the length, double the array and move every node to its new index.</p>`
  },
  steps: [
    { label: "Choose the bucket", html: `<p><code>indexFor</code> mixes the high bits of the key into the low ones (<code>key ^ (key &gt;&gt;&gt; 16)</code>, as <code>java.util.HashMap</code> does) and keeps the low bits with <code>&amp; (capacity − 1)</code>. The capacity is a power of two, so this equals the hash modulo the capacity.</p>` },
    { label: "Put: update or prepend", html: `<p>Search that bucket's chain. If a node already has the key, replace its value and stop. Otherwise put a new node at the front of the chain, increase <code>size</code>, and resize if <code>size</code> is now more than 3/4 of the capacity.</p>` },
    { label: "Get and remove", html: `<p><code>get</code> searches the chain and returns the value, or −1. <code>remove</code> searches with a <code>prev</code> pointer: if the node is the head, the bucket now starts at <code>n.next</code>; otherwise <code>prev.next</code> skips the node.</p>` },
    { label: "Resize by doubling", html: `<p>Allocate twice as many buckets and move every node to <code>indexFor(key, newCapacity)</code>, saving <code>n.next</code> before relinking each node.</p>` }
  ],
  correctness: `<p><b>Invariant</b> (between calls). (1) Every key that has been put and not removed is in exactly one node, holding its latest value; (2) that node is in the chain of <code>buckets[indexFor(key, capacity)]</code>; (3) there are no other nodes; (4) <code>size</code> is the number of nodes and size ≤ 0.75 × capacity.</p>
<p><b>Initially</b> the table is empty and all four parts hold.</p>
<p><b>get.</b> By (2) a present key can only be in its own bucket's chain, so searching that chain finds it exactly when it is present, and by (1) the node holds its latest value.</p>
<p><b>put.</b> If the chain already has the key, only its value changes. Otherwise, by (2), the key is absent from the whole table, so adding one node to this chain keeps (1)–(3); <code>size</code> grows by one and the resize restores (4).</p>
<p><b>remove.</b> By (1) and (2) there is at most one node to unlink, and it is in this chain. Both cases (head or not) unlink it and leave every other node where it was.</p>
<p><b>resize.</b> Every node is moved exactly once, to its bucket for the new capacity, so (2) holds again. No node is created or lost, so (1), (3) and <code>size</code> are unchanged, and doubling the capacity restores (4).</p>`,
  complexity: `<p><b>Time.</b> <code>indexFor</code> is O(1); each call then costs the length of one chain. With n keys in m buckets the load factor α = n / m stays at most 0.75, so for keys that hash evenly the expected chain length is O(1 + α) = O(1). A resize costs O(n), but the capacity doubles each time, so the resizes add O(1) amortised per <code>put</code>, the same aggregate argument as for a growing array. In the worst case every key lands in one bucket and a call costs O(n). <code>java.util.HashMap</code> caps that at O(log n): a chain longer than 8 nodes becomes a red-black tree once the table has at least 64 buckets (with fewer, it resizes instead).</p>
<p><b>Space.</b> One node per key plus the bucket array. The table grows only when n passes 0.75 m, so m stays below about 2.7 times the largest number of keys stored so far, and the total is O(n). Each node is a small object (header, key, value and a reference), roughly 24–32 bytes.</p>`,
  traceNote: `<p>The chains column lists the non-empty buckets, newest node first. Keys 3, 11 and 19 share bucket 3 while there are 8 buckets. The seventh stored key makes size 7 &gt; 6, the table doubles to 16, and 11 moves to bucket 11 while 19 stays in bucket 3.</p>`,
  wrong: [
    {
      id: "w1", label: "Adding a node without looking for the key", defect: "invariant",
      find: "        for (Node n = buckets[i]; n != null; n = n.next) {\n            if (n.key == key) {                       // already present: update in place\n                n.value = value;\n                return;\n            }\n        }\n",
      replace: "",
      why: `<p>A second <code>put(1, 2)</code> adds another node for key 1 instead of updating the first. <code>get</code> still looks correct, because it finds the newest node first, but <code>remove</code> unlinks only that node and the old value 1 comes back. The invariant "each key in exactly one node" is what makes a single unlink enough.</p>`,
      test: { ops: ["MyHashMap", "put", "put", "remove", "get"], a: [[], [1, 1], [1, 2], [1], [1]], e: [null, null, null, null, -1] }
    },
    {
      id: "w2", label: "Unlinking as if every node had a predecessor", defect: "null-pointer",
      find: "                if (prev == null) buckets[i] = n.next;   // the node is the head of its chain\n                else prev.next = n.next;",
      replace: "                prev.next = n.next;                      // assumes n has a node before it",
      why: `<p>When the key is in the first node of its chain, <code>prev</code> is still <code>null</code>, so <code>prev.next</code> throws a <code>NullPointerException</code>. The head has no predecessor: the bucket itself must point past it. (A dummy head node per bucket removes the special case.)</p>`,
      test: { ops: ["MyHashMap", "put", "remove", "get"], a: [[], [5, 50], [5], [5]], e: [null, null, null, -1] }
    },
    {
      id: "w3", label: "Rehashing with the old capacity", defect: "invariant",
      find: "                int i = indexFor(n.key, buckets.length);",
      replace: "                int i = indexFor(n.key, old.length);      // the index for the old capacity",
      why: `<p>After doubling, a key's bucket depends on one more bit of its hash. Key 8 belongs to bucket 0 of 8 but to bucket 8 of 16. Moving the nodes to their old indices leaves 8 in bucket 0, where <code>get</code>, which uses the new capacity, never looks.</p>`,
      test: { ops: ["MyHashMap", "put", "put", "put", "put", "put", "put", "put", "get"], a: [[], [0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [8, 80], [8]], e: [null, null, null, null, null, null, null, null, 80] }
    }
  ],
  variations: [
    `<p><b>Design HashSet (LeetCode 705):</b> the same table with keys only; <code>contains</code> replaces <code>get</code>.</p>`,
    `<p><b>Open addressing:</b> store the entries in the array itself and, on a collision, try the next slot (linear probing). Removal then needs a "deleted" marker, so that later searches do not stop early at the gap.</p>`,
    `<p><b>A direct-address table:</b> keys here are at most 10⁶, so <code>int[1_000_001]</code> filled with −1 gives O(1) worst case for a fixed 4 MB. A counting array beats a hash map whenever the key range is small and dense.</p>`,
    `<p><b>LRU Cache (LeetCode 146):</b> a hash map from key to node plus a doubly linked list in recency order; this problem's chains are the first half of that design.</p>`
  ],
  explain: `<p>"I'd build it the way java.util.HashMap does: an array of buckets, each holding a linked chain of key-value nodes. The hash mixes the high bits of the key into the low bits, and because the capacity is a power of two, and-ing with capacity minus one picks the bucket. The invariant is that every key lives in exactly one node, in the bucket its hash picks. So put first searches the chain and updates the value if the key is already there; only otherwise does it add a node at the front. Remove keeps a previous pointer, so it can unlink the first node of a chain as well as one in the middle. When the number of entries passes three quarters of the capacity, I double the table and move every node to its new bucket, which keeps the chains short: O(1) expected per call, and the resizes are O(1) amortised. The worst case is O(n) if every key collides; Java's HashMap turns long chains into trees to cap that at O(log n). I'd test updating a key, removing the head of a chain, and enough puts to force a resize."</p>`,
  followups: [
    { q: "Why must the capacity be a power of two for the bucket index?", a: "Then capacity − 1 is all ones in binary, so a bitwise and with it keeps exactly the low bits of the hash h, which equals h mod capacity when h is non-negative. That is also why the hash mixes the high bits in first: otherwise keys that differ only in their high bits would always share a bucket." },
    { q: "What changes if the keys are objects of your own class?", a: "The map relies on hashCode and equals: equal keys must have equal hash codes, and a key must not change in a way that changes its hash while it is stored, or it sits in a bucket where get never looks." }
  ],
  insight: {
    trigger: "Build a key-value map or set from scratch, or explain what HashMap operations cost.",
    technique: "An array of buckets with chains, a power-of-two capacity, a load factor of 0.75 and doubling.",
    invariant: "Each key is in exactly one node, in the bucket indexFor(key) picks for the current capacity.",
    trap: "A second node for an existing key, a null predecessor when removing a head, and rehashing with the old capacity."
  },
  related: ["P0705", "P0146", "P0380", "P0001"]
};
