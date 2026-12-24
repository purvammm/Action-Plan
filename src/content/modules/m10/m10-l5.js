// Lesson 10.5 · Pointer-heavy designs. LinkedHashMap details checked against the JDK 21 source
// (java.base/java/util/LinkedHashMap.java and HashMap.java, Corretto 21.0.13). Outputs recorded
// with Java 21.0.13 from the files in practice/examples/m10-l5/.
const box = (x, y, label, cls = "c-box", w = 80) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="34" rx="6"/><text class="t" x="${x + w / 2}" y="${y + 22}" text-anchor="middle">${label}</text>`;
const link = (x1, y1, x2, y2, cls = "ar") => `<path class="${cls}" d="M ${x1} ${y1} L ${x2} ${y2}"/>`;
// a doubly linked row: next arrows above the centre line, prev arrows below it
const row = (y, items) => {
  let out = "", x = 10;
  const pos = [];
  for (const it of items) { pos.push([x, it.w || 80]); out += box(x, y, it.label, it.cls || "c-box", it.w || 80); x += (it.w || 80) + 34; }
  for (let i = 0; i + 1 < pos.length; i++) {
    const right = pos[i][0] + pos[i][1], left = pos[i + 1][0];
    out += link(right, y + 11, left - 5, y + 11) + link(left, y + 24, right + 5, y + 24);
  }
  return out;
};

export default {
  id: "m10-l5",
  minutes: 60,
  label: "Core",
  prereqs: ["m10-l1", "m05-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Some designs need two things at once: find an item by its key straight away, and keep the items in an order that changes all the time. A hash map does the first and a doubly linked list does the second. Store the list's nodes as the map's values, and every operation becomes "look the node up, then move or remove it", both in constant time. An LRU cache, which forgets the item used longest ago when it is full, is the classic example, and Java's <code>LinkedHashMap</code> already contains both parts.</p>`,
  analogy: {
    text: `<p>A station cloakroom. The token board tells the attendant at once where each bag hangs (the map). The bags hang on one long rail in the order they were last handled, the latest at the front (the list). When a passenger collects a bag and hands it back, it goes to the front of the rail. When the rail is full and a new bag arrives, the bag at the far end, untouched for longest, goes to the store room, and its token comes off the board.</p>`,
    limit: `<p>On a real rail, moving a bag to the front means sliding the others along; in the list, moving a node takes six pointer assignments and nothing else shifts. And the attendant remembers to remove the token, while code has to be told: evicting from the list but not from the map is the most common LRU bug.</p>`
  },
  how: `<p><b>Two structures, one set of nodes.</b> An LRU (least recently used) cache with capacity c keeps a <code>HashMap&lt;Integer, Node&gt;</code> from each key to its node, and a doubly linked list of those nodes between two sentinels, from the most recently used (<code>head.next</code>) to the least recently used (<code>tail.prev</code>) (first diagram). Each node stores its key as well as its value. The invariant: the map and the list hold exactly the same keys, and the list order is the order of last use.</p>
<p><b>get(key).</b> Look the key up in the map. On a miss, return −1. On a hit, unlink the node and push it to the front (a read is a use), then return its value (second diagram). Unlinking is two assignments, <code>node.prev.next = node.next; node.next.prev = node.prev;</code>, and pushing to the front four, as in lesson 10.1.</p>
<p><b>put(key, value).</b> Look the key up first. If it exists, change its value and move it to the front: an update is a use and never evicts. If it is new and the map already holds c keys, evict <code>tail.prev</code>: unlink it and remove <i>its key</i> from the map, which is why nodes store keys. Then create the node, put it in the map and push it to the front. Checking "full" before looking the key up is a classic bug: an update of a key that is already cached would evict another key for nothing.</p>
<p><b>Why doubly linked, why sentinels.</b> To unlink a node from the middle you must change its predecessor; with a <code>prev</code> field the predecessor is one step away, while a singly linked list would need a walk from the head, O(c). The sentinels guarantee that every real node has a <code>prev</code> and a <code>next</code>, so neither <code>unlink</code> nor <code>pushFront</code> ever tests for <code>null</code>, and the empty cache needs no special case.</p>
<p><b>The <code>LinkedHashMap</code> shortcut.</b> <code>LinkedHashMap</code> threads a doubly linked list through its hash-table entries: in the JDK 21 source each entry extends <code>HashMap.Node</code> with <code>before</code> and <code>after</code> fields, and the map keeps <code>head</code> (the eldest) and <code>tail</code> (the youngest) fields rather than sentinels. Two facts turn it into an LRU cache:</p>
<ul>
<li>The constructor <code>LinkedHashMap(int initialCapacity, float loadFactor, boolean accessOrder)</code> with <code>accessOrder = true</code> orders the entries from least recently to most recently accessed. The documentation lists the calls that count as an access: <code>put</code>, <code>putIfAbsent</code>, <code>get</code>, <code>getOrDefault</code>, <code>compute</code>, <code>computeIfAbsent</code>, <code>computeIfPresent</code> and <code>merge</code> (and <code>replace</code> when it replaces a value). <code>containsKey</code> and iterating over the views do not count.</li>
<li><code>protected boolean removeEldestEntry(Map.Entry&lt;K,V&gt; eldest)</code> returns <code>false</code> by default. <code>put</code> and <code>putAll</code> call it after inserting a <i>new</i> mapping (in <code>HashMap.putVal</code>, an update of an existing key returns before the insertion hook runs), and if it returns <code>true</code> the eldest entry, the least recently used one, is removed. Override it to return <code>size() &gt; capacity</code>.</li>
</ul>
<p><code>SeatCache.java</code> runs the hand-written cache and the shortcut side by side on the same operations and gets the same answers and the same order. One trap: in access order, <code>get</code> moves an entry and so counts as a structural change, and calling it while iterating over <code>keySet()</code> throws <code>ConcurrentModificationException</code> (<code>GetWhileIterating.java</code>).</p>
<p><b>Copying a list with random pointers (LeetCode 138).</b> Each node has a <code>next</code> and a <code>random</code> pointer to any node or <code>null</code>; a deep copy must point the copies only at copies. <i>With a map:</i> pass 1 creates one copy per node in a <code>HashMap&lt;Node, Node&gt;</code> (identity keys, because <code>Node</code> has no <code>equals</code>); pass 2 sets <code>copy.next = map.get(orig.next)</code> and <code>copy.random = map.get(orig.random)</code>, and <code>get(null)</code> returning <code>null</code> covers the ends. O(n) time and O(n) extra space. <i>By weaving:</i> insert each copy right after its original, A, A′, B, B′, …, so that the copy of any node x is <code>x.next</code>; then <code>x.next.random = x.random.next</code> wherever <code>x.random</code> is not <code>null</code>; then unweave both lists, restoring the original (third diagram). O(n) time and O(1) extra space besides the copy.</p>
<p><b>Designing a linked list (LeetCode 707).</b> The same tools make a list class: sentinels, a size field, and an index walk for <code>get(index)</code>, <code>addAtIndex</code> and <code>deleteAtIndex</code>. With prev links you can walk from the nearer end, as <code>java.util.LinkedList</code> does. The edge cases are all about indices: adding at <code>index == size</code> appends, an index above <code>size</code> does nothing, and an invalid index returns −1 from <code>get</code>.</p>`,
  diagrams: [
    {
      id: "lru-structure", title: "A map of nodes beside a doubly linked list",
      alt: "An LRU cache of capacity 3 holding three trains. The doubly linked list runs head sentinel, 101=40, 303=0, 202=12, tail sentinel, with next arrows above and prev arrows below each pair. 101 is the most recently used key, at head.next; 202 is the least recently used, at tail.prev, and will be evicted next. Under each node is its map entry, key 101, key 303 and key 202, with an arrow up to the node, so a lookup jumps straight to the node.",
      svg: `<svg viewBox="0 0 600 230" xmlns="http://www.w3.org/2000/svg">
${row(40, [{ label: "head", cls: "c-mute", w: 60 }, { label: "101=40", cls: "c-hl" }, { label: "303=0" }, { label: "202=12", cls: "c-alt" }, { label: "tail", cls: "c-mute", w: 60 }])}
<text class="t-s" x="144" y="28" text-anchor="middle">most recent</text>
<text class="t-s" x="372" y="28" text-anchor="middle">least recent: evicted next</text>
${box(104, 140, "key 101", "c-box", 80)}${box(218, 140, "key 303", "c-box", 80)}${box(332, 140, "key 202", "c-box", 80)}
${link(144, 140, 144, 80)}${link(258, 140, 258, 80)}${link(372, 140, 372, 80)}
<text class="t-s" x="10" y="200">map: each key points to its node, so get and put find it in O(1);</text>
<text class="t-s" x="10" y="218">the list keeps the order of last use, and the sentinels never leave.</text>
</svg>`
    },
    {
      id: "lru-get", title: "get(303): unlink the node, then push it to the front",
      alt: "Before: head sentinel, 101=40, 303=0, 202=12, tail sentinel. get(303) returns 0, then unlinks its node (101 and 202 now point at each other, two assignments) and pushes it to the front (four assignments). After: head sentinel, 303=0, 101=40, 202=12, tail sentinel. 303 is now the most recently used key and 202 is still the least recently used.",
      svg: `<svg viewBox="0 0 600 220" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="10" y="20">before get(303)</text>
${row(34, [{ label: "head", cls: "c-mute", w: 60 }, { label: "101=40" }, { label: "303=0", cls: "c-hl" }, { label: "202=12" }, { label: "tail", cls: "c-mute", w: 60 }])}
<text class="t t-b" x="10" y="112">after: unlink (2 assignments), then pushFront (4)</text>
${row(126, [{ label: "head", cls: "c-mute", w: 60 }, { label: "303=0", cls: "c-hl" }, { label: "101=40" }, { label: "202=12" }, { label: "tail", cls: "c-mute", w: 60 }])}
<text class="t-s" x="10" y="200">get returns 0. Nothing is copied or shifted: two assignments unlink, four push to the front.</text>
</svg>`
    },
    {
      id: "weave-copies", title: "Copying random pointers by weaving the copies in",
      alt: "Top row: the original list A, B, C, with random pointers A to C, B to A and C to null, written under the nodes. Bottom row: after weaving, A, A prime, B, B prime, C, C prime, where each copy, highlighted, sits right after its original. Because the copy of any node x is x.next, the copy's random pointer is x.random.next: A prime's random is C.next, which is C prime. Finally the two lists are separated again and the original is restored.",
      svg: `<svg viewBox="0 0 600 230" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="10" y="20">original</text>
${box(40, 34, "A", "c-box", 56)}${link(96, 51, 134, 51)}${box(140, 34, "B", "c-box", 56)}${link(196, 51, 234, 51)}${box(240, 34, "C", "c-box", 56)}${link(296, 51, 324, 51)}<text class="t-s" x="330" y="56">null</text>
<text class="t-s" x="68" y="88" text-anchor="middle">random C</text><text class="t-s" x="168" y="88" text-anchor="middle">random A</text><text class="t-s" x="268" y="88" text-anchor="middle">random null</text>
<text class="t t-b" x="10" y="124">woven: the copy of x is x.next</text>
${box(10, 138, "A", "c-box", 50)}${link(60, 155, 80, 155)}${box(86, 138, "A′", "c-hl", 50)}${link(136, 155, 156, 155)}${box(162, 138, "B", "c-box", 50)}${link(212, 155, 232, 155)}${box(238, 138, "B′", "c-hl", 50)}${link(288, 155, 308, 155)}${box(314, 138, "C", "c-box", 50)}${link(364, 155, 384, 155)}${box(390, 138, "C′", "c-hl", 50)}${link(440, 155, 460, 155)}<text class="t-s" x="466" y="160">null</text>
<text class="t-s" x="10" y="200">A′.random = A.random.next = C.next = C′; B′.random = A′; C′.random = null.</text>
<text class="t-s" x="10" y="218">Then unweave: every original takes back its old next, and the copies form their own list.</text>
</svg>`
    }
  ],
  example: {
    title: "A seat-availability cache two ways, and a route with transfer pointers",
    tabs: [
      { label: "SeatCache.java", file: "practice/examples/m10-l5/SeatCache.java",
        output: "operation    returns (by hand | LinkedHashMap)    keys, most recent first (by hand | LinkedHashMap)\nput 101 40   - | -                                [101] | [101]\nput 202 12   - | -                                [202, 101] | [202, 101]\nput 303 0    - | -                                [303, 202, 101] | [303, 202, 101]\nget 101      40 | 40                              [101, 303, 202] | [101, 303, 202]\nput 404 25   - | -                                [404, 101, 303] | [404, 101, 303]\nget 202      -1 | -1                              [404, 101, 303] | [404, 101, 303]\nput 303 7    - | -                                [303, 404, 101] | [303, 404, 101]\nget 101      40 | 40                              [101, 303, 404] | [101, 303, 404]\nput 505 18   - | -                                [505, 101, 303] | [505, 101, 303]\nget 404      -1 | -1                              [505, 101, 303] | [505, 101, 303]\n" },
      { label: "CopyRoute.java", file: "practice/examples/m10-l5/CopyRoute.java",
        output: "original:          11(13) 12(13) 13(-) 14(11) 15(15)\ncopy with a map:   11(13) 12(13) 13(-) 14(11) 15(15), shares nodes: false\ncopy by weaving:   11(13) 12(13) 13(-) 14(11) 15(15), shares nodes: false\noriginal restored: true\n" }
    ],
    note: `<p>Run them with <code>java --source 21 SeatCache.java</code> and <code>java --source 21 CopyRoute.java</code>. Rail Saathi's seat-availability service caches the answer for the three trains asked about most recently. <code>get 101</code> makes 101 the most recent, so <code>put 404</code> evicts 202, the least recently used, and the next <code>get 202</code> misses. <code>put 303 7</code> updates a cached key, so nothing is evicted. The <code>LinkedHashMap</code> column is printed with Java 21's <code>sequencedKeySet().reversed()</code>, because the map itself iterates from least to most recent. In <code>CopyRoute</code>, each station's transfer pointer is written in brackets: both copies reproduce every pointer, share no node with the original, and the weaving version puts the original back.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Predict the printed key order.</p><pre><code>Map&lt;Integer, String&gt; m = new LinkedHashMap&lt;&gt;(16, 0.75f, true);
m.put(1, "Pune");
m.put(2, "Surat");
m.put(3, "Agra");
m.get(1);
m.put(2, "Surat Jn");
m.containsKey(3);
System.out.println(m.keySet());</code></pre>`,
      answer: "[3, 1, 2]", accept: ["[3, 1, 2]", "3, 1, 2", "[3,1,2]", "3 1 2"],
      explain: `<p>Access order lists the least recently accessed key first. <code>get(1)</code> moves 1 to the end, <code>put(2, …)</code> on an existing key is an access too and moves 2 to the end, and <code>containsKey(3)</code> is not an access. So 3, 1, 2. With <code>false</code> (insertion order) the same calls print [1, 2, 3]. <code>AccessOrder.java</code> prints both.</p>` },
    { type: "choose", q: `<p>Why does each node of the hand-written LRU cache store its key, when the map already has the keys?</p>`,
      options: [
        { t: "Eviction starts from the node at tail.prev and must remove its key from the map", ok: true, why: "The list tells you which node is least recent; without the key inside it, map.remove would need a search through the map." },
        { t: "get compares the key in the node with the key it was asked for", ok: false, why: "The map already found the right node by its key; get never compares keys again." },
        { t: "The HashMap needs it to compute hash codes", ok: false, why: "The map hashes its own key objects; the node's key field is for the eviction step." },
        { t: "To keep the list sorted by key", ok: false, why: "The list is ordered by recency, not by key." }
      ] },
    { type: "fixbug", q: `<p>This <code>LinkedHashMap</code> cache of capacity 2 holds only one entry after <code>put(1, 10)</code> and <code>put(2, 20)</code>: it prints <code>{2=20}</code>. Fix the line inside <code>removeEldestEntry</code>.</p>`,
      code: "new LinkedHashMap<>(16, 0.75f, true) {\n    @Override\n    protected boolean removeEldestEntry(Map.Entry<Integer, Integer> eldest) {\n        return size() >= capacity;\n    }\n};",
      answer: "return size() > capacity;",
      accept: ["return size() > capacity;", "return size() > capacity", "return size()>capacity;"],
      explain: `<p>The method runs after the new entry is inserted, so the map already holds it: a full cache of capacity 2 has size 3 at that moment. With <code>&gt;=</code> it evicts as soon as the size reaches 2 and never holds more than one entry. <code>EldestOff.java</code> prints <code>size() &gt;= capacity: {2=20}</code> and <code>size() &gt; capacity:  {1=10, 2=20}</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m10-l5/AccessOrder.java", run: true, output: "accessOrder = true: [3, 1, 2]\naccessOrder = false: [1, 2, 3]\n" },
    { file: "practice/examples/m10-l5/EldestOff.java", run: true, output: "size() >= capacity: {2=20}\nsize() > capacity:  {1=10, 2=20}\n" },
    { file: "practice/examples/m10-l5/GetWhileIterating.java", run: true, output: "accessOrder = false: sum 60\naccessOrder = true: ConcurrentModificationException\n" }
  ],
  mistakes: [
    { mistake: `<p>Evicting the node from the list but leaving its key in the map.</p>`, fix: `<p>The map then grows without limit and <code>get</code> still finds the evicted node. Every eviction is two steps: <code>unlink(lru)</code> and <code>map.remove(lru.key)</code> (P0146#w1).</p>` },
    { mistake: `<p>Treating only <code>put</code> of a new key as a use: a <code>get</code> or an update that does not move the node to the front.</p>`, fix: `<p>Then the cache evicts a key that was just read or rewritten. Move the node to the front in <code>get</code> and in the update branch of <code>put</code> (P0146#w2, P0146#w3).</p>` },
    { mistake: `<p>Checking whether the cache is full before looking the key up.</p>`, fix: `<p>An update of a cached key then evicts some other key although the size does not change. Look up first; evict only when inserting a new key into a full cache (P0146#w4).</p>` },
    { mistake: `<p>Building the <code>LinkedHashMap</code> cache with <code>new LinkedHashMap&lt;&gt;(capacity)</code>, or testing <code>size() &gt;= capacity</code>.</p>`, fix: `<p>Without the three-argument constructor and <code>true</code>, the map keeps insertion order and the cache becomes first in, first out: reads never refresh anything. And the eviction test runs after the insert, so it must be <code>size() &gt; capacity</code> (<code>EldestOff.java</code>).</p>` },
    { mistake: `<p>Copying a random pointer as it is: <code>copy.random = orig.random</code>.</p>`, fix: `<p>The copy then points into the original list, so changing the copy's targets changes the original's nodes. Translate every pointer through the map, or through <code>x.random.next</code> after weaving (P0138#w1).</p>` }
  ],
  production: `<p>Caches are where this design lives. An in-process Java cache for a few thousand entries is often exactly the <code>LinkedHashMap</code> subclass from this lesson. Larger systems keep the idea but change the details. Redis documents that its LRU eviction is an approximation: it samples a few keys and evicts the one idle longest, because a true LRU list would cost more memory per key. The Caffeine caching library for Java uses Window TinyLFU, an LRU admission window in front of a segmented LRU, because plain LRU has a poor hit rate on workloads such as full scans. Operating systems and databases use similar approximations for page caches and buffer pools.</p>
<p>Two engineering points matter in production. Concurrency: a <code>get</code> changes the list, so even reads need a lock; <code>LinkedHashMap</code> is not synchronised, and wrapping it in <code>Collections.synchronizedMap</code> serialises every call. Measurement: an LRU cache is only as good as its hit rate, so production caches report hits, misses and evictions. In Rail Saathi, the seat-availability service caches answers per train and date, and a release would watch the miss rate after a change in capacity. Copying linked structures with arbitrary pointers is the same problem as cloning object graphs, which Java's serialisation solves with an identity map from each original object to its handle, like the <code>HashMap&lt;Node, Node&gt;</code> here.</p>`,
  deeper: `<p><b>LFU caches (LeetCode 460).</b> Evicting the least <i>frequently</i> used key, ties broken by recency, stays O(1) with one more level: a map from key to node, a map from each frequency to a doubly linked list of the nodes with that count (in recency order), and the current minimum frequency. A use moves a node from list f to list f + 1; eviction takes the least recent node of the minimum-frequency list.</p>
<p><b>Expiry.</b> If every entry lives for the same time, the order of insertion is also the order of expiry, so an insertion-ordered list can be trimmed from its eldest end. With different lifetimes, keep the expiry time in the node, check it on <code>get</code> (lazy expiry), and clean up with a <code>PriorityQueue</code> or a <code>TreeMap</code> keyed by expiry time.</p>
<p><b>Java 21 sequenced maps.</b> <code>LinkedHashMap</code> also implements <code>SequencedMap</code>: <code>firstEntry()</code> is the eldest entry, <code>pollFirstEntry()</code> removes it, and <code>putFirst</code> and <code>putLast</code> place an entry explicitly. The documentation notes that these explicit-positioning methods do not count as accesses in access order, and <code>sequencedKeySet().reversed()</code> is a view that copies nothing.</p>
<p><b>Lock-free and approximate designs.</b> Moving a node on every read is a write to shared memory, which limits scaling. Clock (second-chance) replacement sets a "recently used" bit on read and sweeps a circular list on eviction, trading exact LRU order for cheap reads; it is the classic page-replacement approximation in operating systems.</p>`,
  interview: {
    answer: `<p>"I need O(1) lookup and O(1) reordering, so I'd combine a hash map with a doubly linked list. The map goes from each key to its node, and the list keeps the nodes in order of use, most recent right after a head sentinel and least recent just before a tail sentinel; each node stores its key and value. The invariant is that the map and the list always hold exactly the same keys. get looks the key up; on a hit it unlinks the node and pushes it to the front, then returns the value, and on a miss it returns minus one. put looks the key up first: if it exists, I update the value and move it to the front. If it's new and the cache is full, I evict tail.prev, unlinking it and removing its key from the map, which is why the node keeps its key, then insert the new node in both. Every call is a map operation plus a constant number of pointer changes, so O(1) average, and the space is O(capacity). The sentinels mean no null checks. In real Java code I'd mention LinkedHashMap with access order true and removeEldestEntry returning size greater than capacity, and then build the hand-written version if you want to see the mechanics."</p>`,
    followups: [
      { q: "Why not use a singly linked list?", a: "To unlink a node from the middle I have to change its predecessor's next, and with only next pointers I'd have to walk from the head to find it, O(capacity). The prev pointer makes the predecessor one step away." },
      { q: "How would you make it thread-safe?", a: "Because get also reorders the list, both get and put must hold one lock, for example a ReentrantLock or synchronized methods. For more throughput, split the keys by hash into independently locked smaller caches, accepting an approximate global LRU order, or use a library such as Caffeine." }
    ]
  },
  recall: {
    line: "LRU = HashMap<key, node> + doubly linked list with sentinels; get: look up, move to front; put: look up first, update or (evict tail.prev from both) and insert at the front.",
    cards: [
      { front: "Which cue points to a hash map plus a doubly linked list?", back: "O(1) lookup by key and O(1) reordering or removal at the same time: an LRU cache, an ordered set with O(1) deletes, a history with back and forward." },
      { front: "Invariant of the hand-written LRU cache?", back: "The map holds exactly the keys in the list, each with its own node, and the list runs from most recently used (head.next) to least recently used (tail.prev)." },
      { front: "Cost of get and put in the LRU cache, and its space?", back: "O(1) average each: one or two HashMap operations plus at most six pointer assignments. Space O(capacity): one node and one map entry per key." },
      { front: "The LinkedHashMap LRU in two lines?", back: "super(16, 0.75f, true) for access order, and override protected boolean removeEldestEntry(Map.Entry<K,V> eldest) to return size() > capacity." },
      { front: "Java trap: what happens if you call get while iterating over an access-ordered LinkedHashMap?", back: "get moves the entry, a structural change, so the iterator throws ConcurrentModificationException." }
    ]
  },
  references: [
    { title: "Java SE 21 API: LinkedHashMap (access order and removeEldestEntry)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/LinkedHashMap.html" },
    { title: "Redis documentation: Key eviction (the approximated LRU algorithm)", url: "https://redis.io/docs/latest/develop/reference/eviction/" },
    { title: "Caffeine wiki: Efficiency (why Window TinyLFU instead of plain LRU)", url: "https://github.com/ben-manes/caffeine/wiki/Efficiency" }
  ],
  quick: [
    { type: "single", q: "An LRU cache of capacity 2 runs put(1, 1), put(2, 2), get(1), put(3, 3). Which key is evicted?",
      options: [
        { t: "2", ok: true, why: "get(1) made 1 the most recent, so 2 is the least recently used when 3 arrives." },
        { t: "1", ok: false, why: "1 was read after 2 was written, so it is more recent than 2." },
        { t: "None: the cache grows to three keys", ok: false, why: "A new key in a full cache always evicts one key first." }
      ] },
    { type: "short", q: "Which value must the boolean argument of LinkedHashMap's three-argument constructor have for an LRU cache?",
      answers: ["true", "accessOrder = true", "accessOrder true"], why: "true selects access order (least recently accessed first); false keeps insertion order and gives a FIFO cache." },
    { type: "multi", q: "In an access-ordered LinkedHashMap, which calls move an existing entry to the most recent end?",
      options: [
        { t: "get(key)", ok: true, why: "A get on an existing key is an access." },
        { t: "put(key, newValue) on a key that is already there", ok: true, why: "put counts as an access; HashMap.putVal calls the access hook when it updates an existing mapping." },
        { t: "getOrDefault(key, -1) on an existing key", ok: true, why: "getOrDefault is listed as an access and calls the same hook." },
        { t: "containsKey(key)", ok: false, why: "The documentation states that no methods other than the listed ones generate accesses; containsKey only tests membership." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "A fixed-capacity cache that evicts the least recently used entry, with O(1) get and put",
      "Find an item by key and also move or remove it inside an ordered sequence, both in O(1)",
      "Copy a linked structure with extra pointers (random, child, neighbours) so that the copy keeps its shape",
      "Design a list-like class: insert and delete at positions (707), or a history with back and forward (1472)"
    ],
    not: [
      "Not when eviction depends on frequency, priority or arbitrary expiry times: use LFU buckets, a heap or a TreeMap",
      "Not when only insertion order matters and nothing is reordered on reads: an insertion-ordered LinkedHashMap or an ArrayDeque is enough",
      "Not when you only look items up by key: a HashMap alone does it"
    ]
  },
  idea: "Store the list's nodes as the map's values: the map finds a node in O(1) and the doubly linked list moves or removes it in O(1), so every operation is one lookup plus a constant number of pointer changes.",
  invariant: "// map holds exactly the keys in the list, each with its own node; the list runs from most recently used (head.next) to least (tail.prev)",
  correctness: `<p><b>LRU cache</b> (an invariant kept by every operation). Claim: the map and the list hold the same set of keys, each key's node is the map's value for it, there are at most <code>capacity</code> keys, and the list order is the order of last use, most recent first. <i>Initially</i> both are empty and the sentinels point at each other. <i>get, miss:</i> nothing changes. <i>get, hit:</i> the key's node becomes the most recently used and is moved to the front; the key sets do not change. <i>put of an existing key:</i> its value changes and its node moves to the front; the sets and the size do not change, so nothing should be evicted. <i>put of a new key into a full cache:</i> by the invariant, <code>tail.prev</code> is the least recently used key, which is the one LRU must evict; it leaves both the list and the map, then the new key enters both at the front, so the size stays at <code>capacity</code> and the order is still the order of last use. <i>put of a new key with room:</i> it enters both at the front. Each case restores the claim, so every <code>get</code> returns the latest value of a cached key and every eviction removes exactly the least recently used key.</p>
<p><b>The shortcut.</b> With access order, <code>LinkedHashMap</code>'s own list runs from least to most recently accessed, and the calls LRU treats as uses (<code>get</code>, <code>getOrDefault</code>, <code>put</code>) are exactly the documented accesses. <code>removeEldestEntry</code> runs only after a new key is inserted, with the head of that list as <code>eldest</code>, so returning <code>size() &gt; capacity</code> evicts the least recently used key precisely when a new key overfills the cache.</p>
<p><b>Copy with a map.</b> Pass 1 creates exactly one copy per original node, so the map is a one-to-one correspondence. Pass 2 sets every copy's <code>next</code> and <code>random</code> to the copies of the originals' targets (or <code>null</code>), so the copy has the same shape and refers to no original node. Weaving gets the same correspondence without a map: after step 1, the copy of x is <code>x.next</code>; step 3 restores every original <code>next</code>.</p>`,
  cost: `<p><b>LRU, hand-written.</b> <code>get</code>: one <code>HashMap.get</code> (O(1) average) and at most six assignments. <code>put</code>: one <code>get</code>, possibly one <code>remove</code> and one <code>put</code> on the map (each O(1) average; <code>Integer</code> keys spread well over the buckets), and at most a dozen assignments. So O(1) average per call, with no loops at all. Space: O(capacity), one node (two ints and two references) plus one map entry and one boxed key per cached key, and two sentinels.</p>
<p><b>LinkedHashMap.</b> The same bounds: each entry is a hash-table node with two extra references, <code>before</code> and <code>after</code>, and the documentation describes its performance as "likely to be just slightly below that of HashMap". Iteration takes time proportional to the size, not the table capacity.</p>
<p><b>Copying random pointers.</b> With a map: two passes, O(n) time, O(n) extra space for the map. By weaving: three passes, O(n) time, O(1) extra space besides the n new nodes. <b>Design Linked List:</b> O(1) at the ends, O(min(i, n − i)) at index i with prev links.</p>`,
  template: {
    file: "practice/templates/m10-l5.java",
    varies: `<p>What varies: what counts as a use (reads and writes for LRU, writes only for a FIFO cache), what is evicted (the tail for LRU, the head of the minimum-frequency list for LFU, expired entries first), how capacity is measured (entries, or a running total of weights), and whether a library class (<code>LinkedHashMap</code>) is allowed or the interviewer wants the mechanics.</p>`
  },
  trace: {
    widget: "linked-list", engine: "lru",
    input: { capacity: 2, ops: ["put 12 40", "put 21 15", "get 12", "put 33 8", "get 21", "put 12 39", "get 33"] },
    intro: `<p>A cache of capacity 2 for seat counts: train 12 has 40 seats left, train 21 has 15, and so on. Before each step, predict what the operation returns and what <code>put</code> must do: update and refresh, insert with room, or evict and insert. Watch which key sits at <code>tail.prev</code> each time a new key arrives.</p>`,
    second: { input: { capacity: 3, ops: ["put 1 5", "put 2 6", "put 3 7", "get 1", "put 4 8", "get 2", "put 3 9", "get 1"] }, columns: ["op", "list"],
      intro: `<p>Now fill the table for a second input without the visualiser: after each operation, write the keys in the list, most recent first, for example <code>[2, 5]</code>. A <code>put</code> that evicts has two rows: one after the eviction and one after the insertion.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the LRU cache's put method in order and indent it",
    lines: [
      { code: "public void put(int key, int value) {", indent: 0 },
      { code: "Node node = map.get(key);", indent: 1 },
      { code: "if (node != null) {", indent: 1 },
      { code: "node.value = value;", indent: 2 },
      { code: "moveToFront(node);", indent: 2 },
      { code: "return;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "if (map.size() == capacity) {", indent: 1 },
      { code: "Node lru = tail.prev;", indent: 2 },
      { code: "unlink(lru);", indent: 2 },
      { code: "map.remove(lru.key);", indent: 2 },
      { code: "}", indent: 1 },
      { code: "Node fresh = new Node(key, value);", indent: 1 },
      { code: "map.put(key, fresh);", indent: 1 },
      { code: "pushFront(fresh);", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "map.remove(key);", indent: 2, defect: "state-leak", why: "That removes the new key, which is not even in the map; the evicted key stays in the map for ever (the shape of P0146#w1)." },
      { code: "Node lru = head.next;", indent: 2, defect: "invariant", why: "head.next is the most recently used node; LRU evicts the least recently used one, at tail.prev." },
      { code: "if (map.size() > capacity) {", indent: 1, defect: "off-by-one", why: "The check runs before the insert, so a full cache has size == capacity; with > the cache grows to capacity + 1 keys." }
    ]
  },
  ladder: {
    warmup: ["P0707"],
    core: ["P0146", "P0138"],
    stretch: ["P0460"],
    disguised: ["P1472"],
    deeper: [
      { title: "AtCoder ABC 344 E Insert or Erase", url: "https://atcoder.jp/contests/abc344/tasks/abc344_e" },
      { title: "CSES 2162 Josephus Problem I", url: "https://cses.fi/problemset/task/2162" }
    ]
  },
  bugs: [{ ref: "P0146#w1" }, { ref: "P0146#w2" }, { ref: "P0146#w4" }, { ref: "P0138#w1" }],
  whatIf: [
    { q: "What if the cache must evict the least frequently used key, with ties broken by recency?", a: "Recency order alone no longer decides. Keep a map from key to node, a map from each use count to a doubly linked list of its nodes in recency order, and the minimum count; every operation is still O(1) (LFU Cache, LeetCode 460)." },
    { q: "What if every entry must also expire 30 seconds after it was written?", a: "Store the expiry time in the node and treat an expired entry as a miss on get. Because every entry lives equally long, write order is expiry order: a separate insertion-ordered list (or a queue) can be trimmed from its oldest end." },
    { q: "What if several threads use the cache?", a: "get changes the list, so get and put both need the same lock; LinkedHashMap is not synchronised. For higher throughput, shard the keys across several locked caches or use an approximate policy, as Redis and Caffeine do." },
    { q: "What if capacity is measured in bytes rather than entries?", a: "Store each entry's size in its node, keep a running total, and after an insert evict from tail.prev while the total is over the budget; one put may then evict several keys." }
  ],
  contrast: {
    pattern: "heap",
    text: `<p><b>A recency list or a priority structure?</b> LRU only ever needs "the least recently used key", and recency changes by moving a node to the front, so a doubly linked list gives O(1). When eviction depends on a value that can change arbitrarily, such as an expiry time, a priority or a score, use a <code>PriorityQueue</code> or a <code>TreeMap</code> keyed by that value, at O(log n) per change. The cue is what decides eviction: "used longest ago" means a list; "smallest expiry" or "lowest priority" means a heap or an ordered map; "least frequently used" means frequency buckets of lists.</p>`
  }
};
