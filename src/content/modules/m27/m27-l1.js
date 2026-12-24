// Lesson 27.1 · Designing with invariants. Outputs recorded with Java 21.0.13 from the files in
// practice/examples/m27-l1/. The LFU description matches the course's reference for P0460, which uses
// LinkedHashSet.removeFirst (a Java 21 sequenced-collection method).
const box = (x, y, label, cls = "c-box", w = 120, h = 34) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/><text class="t" x="${x + w / 2}" y="${y + h / 2 + 5}" text-anchor="middle">${label}</text>`;
const pair = (x, y, label, cls = "c-box") => `<rect class="${cls}" x="${x}" y="${y}" width="62" height="28" rx="5"/><text class="t" x="${x + 31}" y="${y + 19}" text-anchor="middle">${label}</text>`;

// Diagram 1: the design method as a loop.
const methodSvg = `<svg viewBox="0 0 600 236" xmlns="http://www.w3.org/2000/svg">
${box(10, 20, "operations + costs", "c-hl", 170)}${box(215, 20, "one structure each", "c-box", 170)}${box(420, 20, "field meanings", "c-box", 170)}
${box(420, 110, "invariants", "c-hl", 170)}${box(215, 110, "each op restores all", "c-box", 170)}${box(10, 110, "checkRep + model test", "c-alt", 170)}
<path class="ar" d="M 182 37 L 211 37"/><path class="ar" d="M 387 37 L 416 37"/><path class="ar" d="M 505 56 L 505 106"/>
<path class="ar" d="M 418 127 L 389 127"/><path class="ar" d="M 213 127 L 184 127"/>
<text class="t-s" x="10" y="178">Write the middle boxes as comments before any method body. A bug in a design is nearly always</text>
<text class="t-s" x="10" y="196">an operation that changed one field and forgot another, so check every operation against every</text>
<text class="t-s" x="10" y="214">invariant, and let checkRep() and a random test against a slow model find what you missed.</text>
</svg>`;

// Diagram 2: versioned seat histories.
const snapSvg = (() => {
  const rows = [["seat 2", [["0:1", "c-box"], ["1:1", "c-box"]]], ["seat 4", [["0:1", "c-hl"], ["2:0", "c-box"]]], ["seat 5", [["1:2", "c-box"]]]];
  let out = `<text class="t-s" x="10" y="20">history.get(seat): (version:status) pairs, versions strictly increasing</text>`;
  rows.forEach(([name, ps], r) => {
    const y = 34 + r * 42;
    out += `<text class="t" x="10" y="${y + 19}">${name}</text>`;
    ps.forEach(([lab, cls], i) => { out += pair(80 + i * 74, y, lab, cls); });
  });
  out += `<text class="t" x="260" y="70">get(4, 1): the last pair with version &lt;= 1</text>`;
  out += `<text class="t" x="260" y="92">is 0:1, so seat 4 was booked at snapshot 1.</text>`;
  out += `<text class="t" x="260" y="132">get(5, 0): no pair with version &lt;= 0: 0 (free).</text>`;
  out += `<text class="t-s" x="10" y="176">Seat 2 was cancelled and rebooked before snapshot 1 was taken: the second set() overwrote the</text>`;
  out += `<text class="t-s" x="10" y="194">pair of the current version instead of adding one. Seats that never change store nothing at all,</text>`;
  out += `<text class="t-s" x="10" y="212">so memory is O(seats + sets), not O(seats × snapshots).</text>`;
  return `<svg viewBox="0 0 600 224" xmlns="http://www.w3.org/2000/svg">${out}</svg>`;
})();

export default {
  id: "m27-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m10-l5", "m05-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A design question asks you to build a class whose operations must all be fast, such as a cache, a history with back and forward, or an array you can take snapshots of. The way to get it right is to decide, before writing any method, what each field means and which facts must stay true between calls. Then every operation does its job and puts those facts back before it returns. Almost every bug in a design is a field that one operation forgot to update.</p>`,
  analogy: {
    text: `<p>A station master keeps three records that must always agree: the departure board, the train register and the platform roster. Every event, an arrival, a delay, a cancellation, is entered in all three before the next event is handled. If the clerk at the board posts a delay but nobody changes the register, the next enquiry gets a wrong answer, although each record on its own looks fine.</p>`,
    limit: `<p>In an office, a sharp-eyed colleague eventually notices that the records disagree. In code nothing notices unless you write the check yourself, which is what <code>checkRep()</code> and a random test against a slow model are for. And the clerks handle one event at a time; when several threads call the methods at once, keeping the records in step needs locks (lesson 27.2).</p>`
  },
  how: `<p><b>The method.</b> Design problems reward the same five steps every time (first diagram). List the operations and the cost each one must have. Choose one structure for each operation that must be fast. Write one line per field saying what it means. Write the invariants, the facts that tie the fields together. Then, for each operation, check that it restores every invariant before it returns. Only now write the method bodies. Finally put the invariants into a <code>checkRep()</code> method and call it after every operation of a random test against a slow, obviously correct model.</p>
<p><b>The LRU cache, as an example of the method.</b> Lesson 10.5 built it from a <code>HashMap&lt;Integer, Node&gt;</code> and a doubly linked list. Written as fields and invariants: <code>map</code> holds exactly the cached keys, each with its own node; the list holds the same nodes, most recently used first; <code>map.size() &lt;= capacity</code>. A <code>get</code> moves one node and changes no key set. A <code>put</code> of a new key into a full cache removes the last node from both structures, then adds the new one to both. Each sentence is something you can check, and the classic bugs (evicting from the list but not the map, an update that does not refresh) are exactly the operations that forget one of them.</p>
<p><b>Snapshot array (LeetCode 1146).</b> The operations are <code>set(index, value)</code>, <code>snap()</code>, which returns an id, and <code>get(index, snapId)</code>, with up to 5 × 10<sup>4</sup> calls. Copying the whole array at every snap costs O(n) per snap. Instead store versions only where something changed. Fields: <code>snapId</code>, the id the next <code>snap()</code> will return, so every <code>set</code> belongs to version <code>snapId</code>; and for every index a list of (version, value) pairs. Invariant: each list has strictly increasing versions, none above <code>snapId</code>. A <code>set</code> overwrites the last pair when it already has the current version, and appends otherwise; <code>snap()</code> returns <code>snapId++</code>; <code>get(i, s)</code> binary-searches for the last pair with version ≤ s, or answers 0 (second diagram). <code>SeatSnapshots.java</code> runs 20 000 random operations against a model that copies the coach at every snapshot: no mismatch, 9 541 stored pairs against 201 350 copied cells.</p>
<p><b>Product of the last k numbers (LeetCode 1352).</b> A stream of non-negative numbers and queries for the product of the last k. Field: <code>prefix.get(i)</code> is the product of the first i numbers since the most recent 0, so <code>prefix.get(0) == 1</code>. Every number since that 0 is non-zero, so the product of the last k is a division of two prefixes when k reaches no further back than the 0, and 0 when it does. Adding a 0 resets the list. Each call is O(1). Check the size promises in the statement: the prefix products since the last 0 can be far larger than any product a query asks for, so keep them in <code>long</code> and know where even that would overflow.</p>
<p><b>A hash map and a hash set from scratch (LeetCode 706 and 705).</b> Lesson 5.2 built the chained map; as a design its fields are the bucket table and <code>size</code>. Invariants: every key sits in the bucket its hash selects for the <i>current</i> capacity, no key is stored twice, <code>size</code> is the number of stored keys, and <code>size</code> stays at most 0.75 times the capacity. So <code>put</code> must look for the key before adding (or a later <code>remove</code> leaves a stale copy behind), and a resize must rehash every key with the new capacity (rehashing with the old one leaves keys in buckets that lookups never visit).</p>
<p><b>A history with back and forward (the warm-up, LeetCode 1472).</b> A browser history is a sequence of pages with a cursor on the current one. Before you code it, write the meaning of every field you choose and decide two things: what a visit does to the pages ahead of the cursor, and whether those pages must leave memory or only become unreachable. Then check <code>back</code> and <code>forward</code> against the ends.</p>
<p><b>LFU cache (LeetCode 460), the practice session.</b> Evict the key used least often, breaking ties by the least recent use, all in O(1). The design has four fields: a map from key to value, a map from key to use count, a map from each count to the keys with that count in recency order (a <code>LinkedHashSet</code> keeps both O(1) removal and order), and <code>minCount</code>, the smallest count present. The invariants: the three maps describe the same keys, no count maps to an empty set, and <code>minCount</code> is the smallest count whenever the cache is not empty. The practice session asks you to turn those sentences into code; the hard part is listing every operation that can change <code>minCount</code>.</p>`,
  diagrams: [
    { id: "design-method", title: "The design method: fields and invariants before method bodies",
      alt: "Six boxes in sequence. Operations and costs lead to one structure for each fast operation, which leads to one line of meaning per field, which leads to the invariants that tie the fields together, which lead to checking that each operation restores all of them, which leads to checkRep and a random test against a slow model. Write the middle boxes as comments before any method body, because a bug in a design is nearly always an operation that changed one field and forgot another.",
      svg: methodSvg },
    { id: "versioned-seats", title: "A snapshot array stores versions only where something changed",
      alt: "Three seat histories of (version: status) pairs with strictly increasing versions. Seat 2 holds 0:1 and 1:1, seat 4 holds 0:1 and 2:0, seat 5 holds 1:2. get(4, 1) takes the last pair with version at most 1, which is 0:1, so seat 4 was booked at snapshot 1. get(5, 0) finds no pair with version at most 0, so the seat was free (0). Seat 2 was cancelled and rebooked before snapshot 1, so the second set overwrote the current version's pair instead of adding one. Seats that never change store nothing, so memory is proportional to seats plus sets, not seats times snapshots.",
      svg: snapSvg }
  ],
  example: {
    title: "A coach's seat map with snapshots, and products over a stream",
    tabs: [
      { label: "SeatSnapshots.java", file: "practice/examples/m27-l1/SeatSnapshots.java",
        output: "snapshots: Pune 0, Lonavala 1, Karjat 2\nseat 2: 1 1 1\nseat 4: 1 1 0\nseat 5: 0 2 2\npairs stored: 5\n20000 random operations, 4027 snapshots, mismatches: 0\npairs stored: 9541, cells in the copies: 201350\n" },
      { label: "LastKProduct.java", file: "practice/examples/m27-l1/LastKProduct.java",
        output: "after 3 0 2 5 4: k=2 -> 20, k=3 -> 40, k=4 -> 0\nafter 8: k=2 -> 32, prefixes [1, 2, 10, 40, 320]\n50000 random queries, mismatches: 0\n" }
    ],
    note: `<p>Run them with <code>java --source 21 SeatSnapshots.java</code> and <code>java --source 21 LastKProduct.java</code>. A Rail Saathi coach records seat status (0 free, 1 booked, 2 blocked) and takes a snapshot as the train leaves each station, so a dispute about seat 4 at Lonavala is answered from snapshot 1. Seat 2 was cancelled and rebooked at Lonavala before departure, which overwrote one pair instead of storing two. The second half of <code>SeatSnapshots</code> is the testing habit of this lesson: the same random operations on the design and on a slow model, with <code>checkRep()</code> after every one. <code>LastKProduct</code> shows the reset at 0 (k = 4 reaches back over it) and checks 50 000 random queries against a brute-force product.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The product-of-the-last-k design receives 3, 0, 2, 5 and 4. What does <code>product(4)</code> return?</p>`,
      answer: "0", accept: ["0", "zero"],
      explain: `<p>The last four numbers are 0, 2, 5 and 4, so the product is 0. In the design, adding 0 reset <code>prefix</code> to [1], so only three numbers lie after the 0, and k = 4 &gt; 3 means the window reaches the 0. <code>LastKProduct.java</code> prints <code>k=4 -&gt; 0</code>, beside 20 and 40 for k = 2 and 3.</p>` },
    { type: "choose", q: `<p>In the LFU design, <code>get(key)</code> moves the key from the set for count f to the set for count f + 1. When must <code>minCount</code> change?</p>`,
      options: [
        { t: "When f == minCount and the set for f is now empty: minCount becomes f + 1", ok: true, why: "The moved key was the last one with the smallest count, and it now has f + 1, which is the new smallest count. In every other case the smallest count is unchanged." },
        { t: "Never: only put changes minCount", ok: false, why: "Then a use of the last least-used key leaves minCount pointing at an empty or missing set, and the next eviction fails (the module lab plants exactly this bug)." },
        { t: "Always: minCount becomes f + 1", ok: false, why: "If other keys still have count f (or less), minCount must stay; raising it would evict the wrong key." },
        { t: "Recompute it by scanning every count", ok: false, why: "Correct, but O(number of counts) per call instead of O(1); the invariant says exactly when it can change." }
      ] },
    { type: "fixbug", q: `<p>This snapshot array appends a pair on every <code>set</code>. After <code>set(0, 1)</code>, <code>set(0, 2)</code> and <code>snap()</code>, a lookup that finds the first pair with version ≥ 0 returns 1 instead of 2. Fix the line in <code>set</code> so that the history keeps strictly increasing versions.</p>`,
      code: "void set(int i, int value) {\n    List<int[]> h = history.get(i);\n    h.add(new int[]{snapId, value});\n}",
      answer: "if (!h.isEmpty() && h.get(h.size() - 1)[0] == snapId) h.get(h.size() - 1)[1] = value; else h.add(new int[]{snapId, value});",
      accept: ["if (!h.isEmpty() && h.get(h.size() - 1)[0] == snapId) h.get(h.size() - 1)[1] = value; else h.add(new int[]{snapId, value});", "if (!h.isEmpty() && h.get(h.size() - 1)[0] == snapId) h.get(h.size() - 1)[1] = value; else h.add(new int[]{snapId, value})", "if (!h.isEmpty() && h.getLast()[0] == snapId) h.getLast()[1] = value; else h.add(new int[]{snapId, value});"],
      explain: `<p>Two sets in the same version broke the invariant "versions strictly increasing": the history held 0:1 and 0:2, and a search that stops at the first pair of version 0 returns the stale value. Overwrite when the last pair already has the current version. <code>DuplicateVersions.java</code> prints <code>buggy: get(0) = 1, pairs 2</code> and <code>fixed: get(0) = 2, pairs 1</code>. The invariant also halves the memory in this case.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m27-l1/DuplicateVersions.java", run: true, output: "buggy: get(0) = 1, pairs 2\nfixed: get(0) = 2, pairs 1\n" },
    { file: "practice/examples/m27-l1/AssertOff.java", run: true, output: "assertions enabled: false\nstill running with size = -1\n" }
  ],
  mistakes: [
    { mistake: `<p>Writing methods before deciding what each field means, so two fields slowly drift apart.</p>`,
      fix: `<p>Write one comment line per field and the invariants that link them, then check every method against every line. A <code>put</code> that adds a node without looking for the key first stores it twice, and a later <code>remove</code> deletes only one copy (P0706#w1).</p>` },
    { mistake: `<p>An operation that updates the field it is about and forgets a shared one.</p>`,
      fix: `<p>A visit that appends the new page but leaves the old forward pages reachable lets <code>forward</code> return a page the user abandoned (P1472#w1). For each operation, list every field it must touch, including the ones it does not "own".</p>` },
    { mistake: `<p>Clamping a cursor to the physical size of a list instead of its logical end.</p>`,
      fix: `<p>If a design reuses list slots, the list's <code>size()</code> is no longer the last valid position; keep that end in its own field and clamp to it (P1472#w2). The same holds for "stop at the homepage" at the other end (P1472#w3).</p>` },
    { mistake: `<p>Taking a full copy of the state at every snapshot or undo step.</p>`,
      fix: `<p>It is O(n) per snapshot in time and memory: 201 350 cells against 9 541 stored pairs in <code>SeatSnapshots.java</code>. Store changes with a version number and search the versions.</p>` },
    { mistake: `<p>Checking invariants with Java's <code>assert</code> and trusting that it ran.</p>`,
      fix: `<p>Assertions are disabled unless the JVM starts with <code>-ea</code>, and the source launcher is no exception: <code>AssertOff.java</code> prints <code>assertions enabled: false</code> and carries on with a negative size. Throw <code>AssertionError</code> yourself in <code>checkRep()</code>, as the template does, or run your tests with <code>java -ea</code>.</p>` }
  ],
  production: `<p>Invariants are how real systems stay correct under change. A relational database enforces declared invariants on every write: <code>NOT NULL</code>, <code>UNIQUE</code>, foreign keys and <code>CHECK</code> constraints, the SQL you already use every day, are a <code>checkRep()</code> that the database runs for you and that no application bug can skip. Many databases, PostgreSQL among them, implement snapshot reads by keeping several versions of a row tagged with transaction ids, and a transaction reads the newest version not newer than its snapshot: the snapshot array at the scale of a whole database. Git stores every commit as a snapshot that shares unchanged files with earlier ones, the same "store only what changed" idea.</p>
<p>Caches show the design trade-offs. Redis offers LFU eviction policies next to LRU, and its documentation describes approximate, decaying counters instead of exact counts, because exact frequency buckets cost memory per key. The HTML standard's session history drops the forward entries when you navigate after going back, the behaviour LeetCode 1472 asks for. In Rail Saathi, the seat-map service keeps one versioned history per coach and date, so that a refund dispute can be answered from the snapshot taken at departure, and its nightly test replays a day of real operations against a slow model that copies every snapshot.</p>`,
  deeper: `<p><b>Representation invariants and abstraction functions.</b> Liskov and Guttag's vocabulary for this lesson: the representation invariant says which field values are legal (strictly increasing versions), and the abstraction function says what abstract value a legal representation stands for (the array at each snapshot). An operation is correct when it maps legal representations to legal ones and the abstract values change as the specification says. <code>checkRep()</code> tests the first half; the slow model tests the second.</p>
<p><b>Persistent data structures.</b> The snapshot array is a "fat node" persistent array: every cell keeps its own history. The other classic technique is path copying: to change a balanced tree, copy only the nodes on the path from the root to the change, and keep the old root as the old version, O(log n) extra memory per update. Functional languages build their immutable maps and vectors this way, and copy-on-write collections such as Java's <code>CopyOnWriteArrayList</code> are the simplest version, copying the whole array on each write.</p>
<p><b>O(1) LFU.</b> The design in this lesson, frequency buckets of recency-ordered keys plus a minimum count, is the one described in "An O(1) algorithm for implementing the LFU cache eviction scheme" (Shah, Mitra and Matani, arXiv 2110.11602). Production caches usually prefer approximate frequency (counting sketches, decay over time), because pure LFU keeps keys that were popular long ago.</p>
<p><b>Property-based testing.</b> The random test against a model is property-based testing. Libraries such as jqwik for Java generate the operation sequences for you and shrink a failing sequence to a minimal one automatically; the module lab does the shrinking by hand in 40 lines.</p>`,
  interview: {
    answer: `<p>"Before writing any code I list the operations and the cost each needs, because that picks the structures. For a snapshot array, set and snap must be O(1) and get can be logarithmic, so I won't copy the array on every snap. Then I write the fields as sentences. snapId is the id the next snap will return, so every set belongs to version snapId. For each index I keep a list of version and value pairs, and the invariant is that the versions in each list are strictly increasing and never above snapId. Now I check each operation against that. set overwrites the last pair if it already has the current version, otherwise it appends, which keeps the versions strictly increasing. snap just returns snapId and increments it, so older versions are frozen. get binary-searches one index's list for the last pair with version at most the requested snapshot, and returns zero if there's none. That's O(1) amortised for set and snap, O(log v) for get, and memory proportional to the number of sets. To test it I'd write a checkRep that asserts the invariant and run random operations against a slow version that copies the array at every snap."</p>`,
    followups: [
      { q: "What would change if snapshots could be deleted to save memory?", a: "Pairs whose version is older than the oldest live snapshot can be merged: keep only the newest such pair per index. The invariant gains a field, the oldest live snapshot id, and get must reject deleted ids; a background compaction pass, like vacuuming in an MVCC database, restores the invariant without slowing set." },
      { q: "How do you know your design is correct before running it?", a: "Induction over the operations: the constructor establishes the invariants, and each operation, assuming them on entry, restores them before it returns; then every query's answer follows from the invariants. I'd check that argument for each operation, then confirm it with checkRep and a model-based random test." }
    ]
  },
  recall: {
    line: "Operations and costs → one structure each → a meaning for every field → invariants → every operation restores them → checkRep and a random test against a slow model.",
    cards: [
      { front: "Which cues say \"design with invariants\"?", back: "\"Design a class with these operations, each in O(1) or O(log n)\"; two structures that must agree; history, snapshots, undo, back and forward; queries over the last k items of a stream." },
      { front: "Snapshot array: fields and invariant?", back: "snapId (the next snap's id; sets write version snapId) and, per index, (version, value) pairs with strictly increasing versions ≤ snapId; get(i, s) = the last pair with version ≤ s, else 0." },
      { front: "Cost of the snapshot array?", back: "set O(1) amortised, snap O(1), get O(log v) for v versions of one index; memory O(n + number of sets), against O(n) per snap for copies." },
      { front: "LFU: which operations change minCount?", back: "Inserting a new key sets it to 1; using the last key with count minCount raises it by 1. Evictions take from minCount's set and are always followed by an insert." },
      { front: "Java traps when checking a design?", back: "assert does nothing without -ea, so throw AssertionError in checkRep; list.remove(int) removes by index, remove(Integer.valueOf(x)) by value." }
    ]
  },
  references: [
    { title: "Java SE 21 API: LinkedHashSet (removeFirst and the sequenced-collection methods)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/LinkedHashSet.html" },
    { title: "Shah, Mitra and Matani, An O(1) algorithm for implementing the LFU cache eviction scheme (arXiv 2110.11602)", url: "https://arxiv.org/abs/2110.11602" },
    { title: "Oracle, Programming with Assertions (enabling with -ea)", url: "https://docs.oracle.com/javase/8/docs/technotes/guides/language/assert.html" }
  ],
  quick: [
    { type: "single", q: "Why does the snapshot array's set() overwrite the last pair when it already has the current version, instead of appending?",
      options: [
        { t: "To keep the versions in each history strictly increasing, so the binary search finds one pair per version", ok: true, why: "Two pairs with the same version make 'the last pair with version ≤ s' depend on how the search breaks ties, and waste memory." },
        { t: "Because ArrayList.add is O(n)", ok: false, why: "add at the end is O(1) amortised; the reason is the invariant." },
        { t: "So that get can run in O(1)", ok: false, why: "get is still a binary search, O(log v); overwriting keeps it correct, not faster." },
        { t: "It makes no difference to correctness", ok: false, why: "DuplicateVersions.java shows a lookup returning the stale value when duplicates are allowed." }
      ] },
    { type: "short", q: "The product-of-the-last-k design receives 2, 5 and 4 (no zeros). What is product(2)?",
      answers: ["20", "twenty"], why: "The last two numbers are 5 and 4. In the design: prefix = [1, 2, 10, 40], so product(2) = prefix[3] / prefix[1] = 40 / 2 = 20." },
    { type: "single", q: "A hand-written hash set doubles its table. With which capacity must every key be placed again?",
      options: [
        { t: "The new capacity", ok: true, why: "Lookups compute the bucket from the current capacity, so every key must sit where the new capacity sends it (P0706#w3 rehashes with the old one)." },
        { t: "The old capacity", ok: false, why: "Keys would stay in buckets that lookups with the new capacity never visit: get misses keys that are stored." },
        { t: "Either: keys are found by scanning the whole table", ok: false, why: "A hash table never scans the whole table on a lookup; that would make it O(n)." },
        { t: "No key needs to move", ok: false, why: "With a power-of-two capacity, each key either stays or moves up by the old capacity, depending on one more bit of its hash." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Design a class that supports …, each in O(1) (or O(log n))\"",
      "Two or more structures must agree after every call: a map plus a list, a map plus a TreeSet, counts plus buckets",
      "History, versions, snapshots, undo and redo, back and forward",
      "Queries over the last k items of a stream (sum, product, count)",
      "\"Implement X without using the built-in library\" (HashMap, HashSet, a linked list)"
    ],
    not: [
      "Not when one library class already gives every operation (TreeMap for floor queries, LinkedHashMap for LRU): say so, use it, and build the mechanics only if asked",
      "Not when only one operation is asked for: that is an algorithm question, not a design",
      "Not when the question is about many machines, failures or networks: that belongs to the System Design course"
    ]
  },
  idea: "Choose one structure per required operation, write down what each field means and which facts tie the fields together, and make every operation restore all of those facts before it returns; then every answer follows from the invariants.",
  invariant: "// history.get(i): (version, value) pairs, versions strictly increasing and <= snapId; i's value at snapshot s is the last pair with version <= s, or 0",
  correctness: `<p><b>The general argument</b> (induction over the sequence of calls). <i>Base:</i> the constructor establishes every invariant. <i>Step:</i> each operation, assuming the invariants hold when it starts, restores them before it returns, whatever it changes on the way. Then the invariants hold between any two calls, and each query's answer is correct because it reads structures whose meaning the invariants guarantee. The proof obligation is therefore one small check per operation per invariant, which is why the method writes them down first.</p>
<p><b>Snapshot array.</b> <i>Constructor:</i> every history is empty and snapId = 0. <i>set(i, v):</i> the only pair it can add has version snapId, which is at least every version present; if the last pair already has that version it is overwritten, so the versions stay strictly increasing and at most snapId. <i>snap():</i> returns snapId and increments it, so every existing version is now below snapId: no later set can change those versions, which freezes snapshot s. <i>get(i, s):</i> the value of index i at snapshot s is the value of the last set on i before the s-th snap, that is, the last set with version ≤ s. Because versions are strictly increasing, the last pair with version ≤ s is exactly the final value written in the latest version ≤ s that had writes, and if no pair exists, i was never set and its value is 0.</p>
<p><b>Product of the last k.</b> Invariant: <code>prefix.get(j)</code> is the product of the first j numbers after the latest 0, all non-zero. Adding x ≠ 0 appends <code>last · x</code>, which keeps it; adding 0 resets to [1], which states it for an empty run. With n numbers in the run, the last k (k ≤ n) multiply to <code>prefix.get(n) / prefix.get(n - k)</code>, an exact division because every factor is non-zero; for k &gt; n the window contains the 0, so the product is 0.</p>
<p><b>Chained hash set.</b> Invariant: each key appears once, in bucket index(hash(key), capacity). <code>add</code> searches that bucket first, <code>remove</code> deletes from it, and <code>resize</code> places every key by the new capacity, so lookups, which compute the same bucket, find exactly the stored keys.</p>`,
  cost: `<p><b>Snapshot array:</b> <code>set</code> is one <code>List.get</code>, one look at the last pair and either an in-place write or <code>ArrayList.add</code>, O(1) amortised. <code>snap</code> is O(1). <code>get</code> is a binary search over one index's history, O(log v) for v versions, at most about 16 steps for 5 × 10<sup>4</sup> versions. Memory is O(n) empty lists plus one small <code>int[2]</code> per stored version: O(n + number of sets), against O(n) per snapshot for copies. <b>Product of the last k:</b> O(1) per call; the <code>ArrayList&lt;Long&gt;</code> boxes each prefix in a <code>Long</code> object, several times the 8 bytes of the value, and a <code>long[]</code> with a size counter would avoid that. <b>Chained hash set:</b> O(1) expected per call; a resize is O(n) but happens after n/2 insertions since the last one, so O(1) amortised. <b>LFU:</b> every operation is a constant number of <code>HashMap</code> and <code>LinkedHashSet</code> calls, O(1) expected each; <code>LinkedHashSet.removeFirst()</code> (Java 21) takes the least recent key of a count in O(1).</p>`,
  template: {
    file: "practice/templates/m27-l1.java",
    varies: `<p>What varies between problems: <b>the operations and their costs</b> (which decide the structures), <b>what a version is</b> (a snapshot id, a timestamp in LeetCode 981, a transaction number), <b>what "the last k" means</b> (a product with resets at 0, a sum with prefix differences, a count in a window), <b>how a structure is rebuilt</b> (rehash on resize, compaction of old versions), and <b>which invariants checkRep tests</b>. The method itself does not vary.</p>`
  },
  trace: {
    widget: "linked-list", engine: "lru",
    input: { capacity: 3, ops: ["put 11 40", "put 22 15", "put 33 8", "get 11", "put 44 20", "get 22", "put 33 9", "get 11", "put 55 30"] },
    intro: `<p>The LRU cache of lesson 10.5, now read as a design with invariants: the map and the list hold the same keys, the list runs from the most to the least recently used, and the size never exceeds the capacity. Before each step, predict what the operation returns and which invariant it could break if it did only half its work (for example, an eviction that left the key in the map).</p>`,
    second: { input: { capacity: 2, ops: ["put 7 70", "put 8 80", "get 7", "put 9 90", "get 8", "put 7 71", "get 9", "put 6 60"] }, columns: ["op", "key", "list"],
      intro: `<p>Now fill the table for a second input without the visualiser: after each step, the operation, the key it is about, and the keys in the list, most recent first. A <code>put</code> that evicts has two rows: after the eviction and after the insertion. Check at every row that the list never holds more than two keys.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill in the snapshot array",
    code: "void set(int i, int value) {\n    List<int[]> h = history.get(i);\n    if (!h.isEmpty() && h.get(h.size() - 1)[0] == [[1]]) h.get(h.size() - 1)[1] = value;\n    else h.add(new int[]{snapId, value});\n}\n\nint snap() {\n    return [[2]];\n}\n\nint get(int i, int s) {\n    List<int[]> h = history.get(i);\n    int lo = 0, hi = h.size();\n    while (lo < hi) {\n        int mid = lo + (hi - lo) / 2;\n        if (h.get(mid)[0] [[3]] s) hi = mid; else lo = mid + 1;\n    }\n    return lo == 0 ? 0 : [[4]];\n}",
    blanks: [
      { answer: "snapId", options: ["snapId", "snapId - 1", "s"], why: "Every set belongs to the version that the next snap will close, snapId. Comparing with snapId − 1 would overwrite the value of a snapshot already taken." },
      { answer: "snapId++", options: ["snapId++", "++snapId", "snapId"], why: "snap returns the current id and moves on, so the first snap returns 0. ++snapId would return 1 first; returning snapId without incrementing would never freeze a version." },
      { answer: ">", options: [">", ">=", "<"], why: "The loop finds the first pair with version greater than s, so the pair before it is the last one with version ≤ s. With >= a pair with version exactly s would be skipped." },
      { answer: "h.get(lo - 1)[1]", options: ["h.get(lo - 1)[1]", "h.get(lo)[1]", "h.get(lo - 1)[0]"], why: "lo is the first pair after snapshot s, so the answer is the value of the pair just before it. h.get(lo) is too new (or out of range), and [0] is the version, not the value." }
    ]
  },
  ladder: {
    warmup: ["P0705", "P0706"],
    core: ["P1146", "P1352"],
    stretch: ["P0352"],
    disguised: ["P0981"],
    deeper: [
      { title: "CSES 1163 Traffic Lights (a set and a multiset kept in step)", url: "https://cses.fi/problemset/task/1163" },
      { title: "CSES 1091 Concert Tickets (a multiset with floor queries)", url: "https://cses.fi/problemset/task/1091" },
      { title: "CSES 1144 Salary Queries (updates and range counts)", url: "https://cses.fi/problemset/task/1144" }
    ]
  },
  bugs: [{ ref: "P1472#w1" }, { ref: "P1472#w2" }, { ref: "P1472#w3" }, { ref: "P0706#w3" }],
  whatIf: [
    { q: "What if the snapshot array must answer get for a snapshot id that was never taken?", a: "The contract changes: decide whether to throw, return the current value, or clamp to the latest snapshot. Add snapId to the checks of get (s < snapId), and write the rule into the field comment so every method agrees." },
    { q: "What if the product of the last k numbers could include negative numbers or must be returned modulo 10^9 + 7?", a: "Negatives are fine for the division, which stays exact. Modulo a prime, division becomes multiplication by an inverse (26.2), which needs non-zero residues: a number that is a multiple of the modulus behaves like a 0 and must reset the prefix too." },
    { q: "What if several threads call the design at once?", a: "Every operation that touches more than one field must happen as one atomic step, or other threads see a half-updated state that breaks the invariants. The simplest fix is one lock held by every public method; lesson 27.2 gives the short interview answer." },
    { q: "What if the LFU cache must forget old popularity (a key used 1000 times last year should not stay for ever)?", a: "Pure LFU cannot do that. Age the counts (halve them periodically) or switch to a policy such as TinyLFU or LRU with an admission filter; the invariants then include the decay rule." }
  ],
  contrast: {
    pattern: "ordered-map",
    text: `<p><b>Design it yourself, or reach for an ordered map?</b> Many design questions are one <code>TreeMap</code> in disguise: a time-based store (981) is <code>floorEntry</code> per key, a calendar (729) is a floor and a ceiling check. When a library structure already answers every operation in the required time, the interview answer is to say so and use it. A design with its own invariants is needed when no single structure does everything: O(1) eviction by frequency and recency (LFU), O(1) random picks plus O(1) removal (380), or a map and an ordered set that must change together (the Rail Saathi departure board). The cue is whether you can name one class whose methods are exactly the operations asked for.</p>`
  }
};
