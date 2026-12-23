// M1 · Modern Java and the toolchain
// Lesson 1.3 is the calibration ("golden") lesson for every author: match its
// depth, tone and structure. The M1 author completes the rest of this file.

const l1_3 = {
  id: 'l1-3',
  num: '1.3',
  title: 'Collections and generics',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l1-2'],
  simple:
    'A collection holds many objects and gives you a fast way to find, order or queue them. `HashMap` finds a value by turning the key into a number and jumping straight to a slot, which only works when `equals` and `hashCode` agree. Generics let the compiler check what goes into a collection, but those checks are gone at run time.',
  analogy: {
    text:
      'A `HashMap` is the rack of pigeonholes behind the packing counter at the Rasoi Rush dark store in Baner. Each order slip has a long number; the packer uses the last few digits to pick a pigeonhole and only then reads the handful of slips inside. When too many holes hold several slips, the store fits a rack with twice as many holes and re-sorts every slip into it.',
    limit:
      'The analogy breaks at treeification: no real rack turns one crowded hole into a sorted tree, and a real packer never has to check that two slips with the same number are really the same order.',
  },
  how: `#### Hashing and buckets

A \`HashMap\` is an array of *bins* (buckets) whose length is always a power of two. On \`put(key, value)\` it calls \`key.hashCode()\`, then mixes the high 16 bits into the low 16 bits with \`h ^ (h >>> 16)\`. It picks the bin with \`(n - 1) & hash\`, where \`n\` is the table length. Because \`n\` is a power of two, the mask is a cheap replacement for \`hash % n\`, and the mixing step stops keys that differ only in their high bits from all landing in the same bin.

Inside a bin, entries are \`Node\` objects. A lookup first compares the stored hash (an \`int\` comparison), and only calls \`equals\` when the hashes match. So a lookup touches one bin and usually one or two nodes, which is why \`get\` and \`put\` are O(1) on average.

The table grows when \`size\` exceeds \`capacity × loadFactor\`. With the defaults (16 bins, load factor 0.75) the threshold is 12, so the 13th \`put\` doubles the table to 32. Each node then either keeps its index \`i\` or moves to \`i + oldCapacity\`, decided by a single bit of its hash. A resize is O(n), but it happens so rarely that each \`put\` costs O(1) *amortised*. When you know the final size, create the map with \`HashMap.newHashMap(500)\` (JDK 19 and later). It sizes the table so that 500 entries fit without a resize. \`new HashMap<>(500)\` does not: it sets the capacity to 512, and the map resizes after 384 entries.

{{diagram:hashmap-bins}}

#### Collisions and treeified bins

Two keys *collide* when they land in the same bin. A few collisions are normal; the bin just holds a short linked list. If one bin reaches 8 nodes (\`TREEIFY_THRESHOLD\`), \`HashMap\` turns that bin into a red-black tree of \`TreeNode\`s, so a lookup inside it costs O(log n) instead of O(n). There is a guard: when the table has fewer than 64 bins (\`MIN_TREEIFY_CAPACITY\`), the map resizes instead, because a crowded bin in a small table usually means the table is too small, not that the hash function is bad. A tree bin shrinks back to a list at 6 nodes. Keys that implement \`Comparable\` order the tree cleanly; other keys fall back to a tie-break on class name and identity hash.

Treeified bins exist to defend against *hash flooding*: an attacker who can choose keys (JSON field names, query parameters, headers) can send thousands that collide. With lists, each insert scans the whole bin, so n inserts cost O(n²); with trees they cost O(n log n).

#### The \`equals\` and \`hashCode\` contract

The rule has two halves. If \`a.equals(b)\`, then \`a.hashCode() == b.hashCode()\`. Unequal objects may share a hash code; that is just a collision. And while an object is a key in a hash-based collection, the fields used by \`equals\` and \`hashCode\` must not change.

- Override \`equals\` but not \`hashCode\`: two equal objects keep different identity hash codes, land in different bins, and a \`HashSet\` stores both.
- Mutate a key after inserting it: the entry stays in the bin chosen by the *old* hash, so neither the mutated key nor a fresh copy of the old key finds it.
- Records solve both by construction: their components are \`final\`, and the compiler generates \`equals\` and \`hashCode\` from all of them.

#### Ordered and sequenced collections

| Collection | Structure | Order | Typical cost |
|---|---|---|---|
| \`HashMap\` | array of bins | none (do not rely on it) | O(1) average |
| \`LinkedHashMap\` | bins plus a doubly linked list | insertion, or access with \`accessOrder = true\` | O(1) average |
| \`TreeMap\` | red-black tree | sorted by key | O(log n), plus \`floorKey\`, \`headMap\` and range views |
| \`ArrayList\` | resizable array | index | O(1) \`get\`, amortised O(1) append, O(n) insert in the middle |
| \`ArrayDeque\` | circular array | both ends | amortised O(1) at either end, no \`null\` elements |

\`ArrayDeque\` is the right stack and queue. \`Stack\` is a synchronised legacy class built on \`Vector\`, and \`LinkedList\` allocates a node per element and scatters them across the heap. JDK 21 added *sequenced collections* (JEP 431): \`List\`, \`Deque\`, \`LinkedHashSet\`, \`LinkedHashMap\` and \`TreeMap\` now share \`getFirst()\`, \`getLast()\`, \`reversed()\` and, for maps, \`firstEntry()\` and \`pollLastEntry()\`. A \`TreeMap\` with a comparator that is inconsistent with \`equals\` (for example, comparing only by price) silently merges keys the comparator calls equal.

#### Generics: invariance, PECS and erasure

A \`List<Integer>\` is not a \`List<Number>\`. If it were, you could add a \`Double\` to a list of integers through the wider type. Wildcards give you safe flexibility: read from a *producer* typed \`? extends T\`, and write into a *consumer* typed \`? super T\`. The mnemonic is **PECS**: Producer Extends, Consumer Super. \`Collections.copy(List<? super T> dest, List<? extends T> src)\` is the textbook case.

Generics are checked at compile time and then *erased*: the compiler replaces type variables with their bounds (usually \`Object\`) and inserts casts. At run time \`List<String>\` and \`List<Integer>\` are the same \`ArrayList\` class. So you cannot write \`new T()\` or \`x instanceof List<String>\`, and two overloads that differ only in type arguments clash. Libraries recover generic types through a trick: an anonymous subclass such as \`new ParameterizedTypeReference<List<Product>>() {}\` keeps its type argument in class metadata, which Spring's \`RestClient\` and Jackson read with reflection.`,
  diagrams: [
    {
      id: 'hashmap-bins',
      type: 'raw',
      title: 'Inside a HashMap: bins, a chained bin and a treeified bin',
      desc:
        'A table of eight bins numbered 0 to 7. The key RR-SKU-0042 is hashed, its high bits are mixed into its low bits, and the index is computed as the table length minus one, bitwise-and the hash. Bin 2 holds a short linked list of two nodes. Bin 5 holds a red-black tree of three TreeNodes, which happens when a bin reaches eight entries in a table of at least 64 bins.',
      svg: `<svg viewBox="0 0 600 300" xmlns="http://www.w3.org/2000/svg">
<g class="dg-node dg-note"><rect class="dg-shape" x="16" y="12" width="568" height="44" rx="10"/>
<text class="dg-text" x="300" y="29" text-anchor="middle">hash = h ^ (h &gt;&gt;&gt; 16)      index = (n − 1) &amp; hash</text>
<text class="dg-small" x="300" y="46" text-anchor="middle">"RR-SKU-0042" → hashCode → spread → bin</text></g>
<g class="dg-node dg-box">
<rect class="dg-shape" x="40" y="80" width="60" height="40" rx="6"/><rect class="dg-shape" x="104" y="80" width="60" height="40" rx="6"/>
<rect class="dg-shape" x="168" y="80" width="60" height="40" rx="6"/><rect class="dg-shape" x="232" y="80" width="60" height="40" rx="6"/>
<rect class="dg-shape" x="296" y="80" width="60" height="40" rx="6"/><rect class="dg-shape" x="360" y="80" width="60" height="40" rx="6"/>
<rect class="dg-shape" x="424" y="80" width="60" height="40" rx="6"/><rect class="dg-shape" x="488" y="80" width="60" height="40" rx="6"/></g>
<text class="dg-small" x="70" y="104" text-anchor="middle">0</text><text class="dg-small" x="134" y="104" text-anchor="middle">1</text>
<text class="dg-small" x="198" y="104" text-anchor="middle">2</text><text class="dg-small" x="262" y="104" text-anchor="middle">3</text>
<text class="dg-small" x="326" y="104" text-anchor="middle">4</text><text class="dg-small" x="390" y="104" text-anchor="middle">5</text>
<text class="dg-small" x="454" y="104" text-anchor="middle">6</text><text class="dg-small" x="518" y="104" text-anchor="middle">7</text>
<text class="dg-small dg-muted" x="16" y="74">table (n = 8)</text>
<g class="dg-node dg-service"><rect class="dg-shape" x="158" y="144" width="80" height="34" rx="10"/><rect class="dg-shape" x="158" y="204" width="80" height="34" rx="10"/></g>
<text class="dg-small" x="198" y="165" text-anchor="middle">Node A</text><text class="dg-small" x="198" y="225" text-anchor="middle">Node B</text>
<path class="dg-edge dg-call" d="M198,120 L198,142" marker-end="url(#ah-hashmap-bins)"/><path class="dg-edge dg-call" d="M198,178 L198,202" marker-end="url(#ah-hashmap-bins)"/>
<text class="dg-small dg-muted" x="198" y="260" text-anchor="middle">chained bin: list</text>
<g class="dg-node dg-state"><rect class="dg-shape" x="350" y="144" width="80" height="34" rx="17"/><rect class="dg-shape" x="296" y="210" width="80" height="34" rx="17"/><rect class="dg-shape" x="404" y="210" width="80" height="34" rx="17"/></g>
<text class="dg-small" x="390" y="165" text-anchor="middle">TreeNode</text><text class="dg-small" x="336" y="231" text-anchor="middle">TreeNode</text><text class="dg-small" x="444" y="231" text-anchor="middle">TreeNode</text>
<path class="dg-edge dg-call" d="M390,120 L390,142" marker-end="url(#ah-hashmap-bins)"/>
<path class="dg-edge dg-line" d="M372,178 L346,208"/><path class="dg-edge dg-line" d="M408,178 L434,208"/>
<text class="dg-small dg-muted" x="390" y="270" text-anchor="middle">treeified bin: 8+ entries, table ≥ 64</text>
</svg>`,
    },
  ],
  example: {
    intro:
      'Two short programs. The first peeks inside `HashMap` with reflection, so you can watch the table double and a flooded bin turn into a tree. The second shows what happens when a key breaks the `equals`/`hashCode` contract. Both run with plain `java`, no build tool.',
    tabs: [
      { label: 'Inside the table', example: 'm01/l1-3/hashmap-peek' },
      { label: 'Keys that break the contract', example: 'm01/l1-3/mutable-key' },
    ],
    after:
      'Read the collision run carefully. Keys 9 and 10 did not create a tree; they doubled the table twice, from 16 to 64, because treeifying a bin in a small table is the wrong fix. Only key 11, in a 64-bin table, produced `TreeNode`. In the second program, the mutated key and a fresh copy of the original key both miss, although the map still holds one entry. That entry is stranded in the bin chosen by the old hash.',
  },
  tryIt: [
    {
      id: 'l1-3-t1',
      type: 'predict',
      prompt: 'You create `new HashMap<String, Integer>()` and put 13 distinct keys into it. What is the table length after the 13th `put`?',
      options: [
        { text: '16', correct: false, why: 'The threshold for 16 bins is 16 × 0.75 = 12. The 13th entry pushes `size` past it, so the table cannot stay at 16.' },
        { text: '32', correct: true, why: 'Right. The 13th `put` exceeds the threshold of 12 and the table doubles from 16 to 32, as the recorded run shows (`size 13 -> table length 32`).' },
        { text: '13', correct: false, why: 'Table lengths are always powers of two, so the index can be computed with a bit mask.' },
        { text: '64', correct: false, why: 'One resize doubles the table once. 64 appears only after the 25th entry.' },
      ],
    },
    {
      id: 'l1-3-t2',
      type: 'fixbug',
      prompt:
        'Rasoi Rush deduplicates basket lines in a `HashSet<BasketLine>`, but customers still see the same SKU twice. Click the line that causes the bug.',
      code: `final class BasketLine {
    private final String sku;
    private final int quantity;
    BasketLine(String sku, int quantity) { this.sku = sku; this.quantity = quantity; }
    @Override public boolean equals(Object o) {
        return o instanceof BasketLine b && sku.equals(b.sku) && quantity == b.quantity;
    }
    // no hashCode override
}`,
      bugLines: [8],
      fix: 'Override `hashCode` with the same fields as `equals` (`Objects.hash(sku, quantity)`), or make it `record BasketLine(String sku, int quantity) {}` and let the compiler generate both.',
      why: 'Without `hashCode`, each object keeps its identity hash, so two equal lines land in different bins and the set never compares them with `equals`.',
    },
    {
      id: 'l1-3-t3',
      type: 'fill',
      prompt: 'Complete the signature so it accepts a `List<Integer>` as the source and a `List<Number>` as the destination.',
      code: 'static <T> void copyAll(List<___ T> dest, List<___ T> src)',
      blanks: [['? super', '?super'], ['? extends', '?extends']],
      why: 'The destination *consumes* `T` values, so it takes `? super T`; the source *produces* them, so it takes `? extends T`. That is PECS.',
    },
  ],
  mistakes: [
    {
      mistake: 'Using an object with mutable fields as a map key, then changing one of those fields.',
      fix: 'Use immutable keys: records, `String`, or IDs such as `RR-SKU-0042`. If a key must change, remove the entry, change the key, and put it back.',
    },
    {
      mistake: 'Overriding `equals` without `hashCode`, or including different fields in each.',
      fix: 'Generate both from the same fields, or use a record. Add a unit test that puts two equal objects in a `HashSet` and asserts the size is 1.',
    },
    {
      mistake: 'Relying on `HashMap` iteration order, for example in an API response or a test assertion.',
      fix: 'Order is unspecified and changes when the table resizes. Use `LinkedHashMap` for insertion order, `TreeMap` for sorted order, or sort explicitly before returning.',
    },
    {
      mistake: 'Writing `new HashMap<>(n)` and expecting it to hold `n` entries without resizing.',
      fix: 'The argument is the capacity, and the map resizes at capacity × 0.75. Use `HashMap.newHashMap(n)` (JDK 19 and later), which sizes for `n` entries.',
    },
    {
      mistake: 'Using `Stack` or `LinkedList` as a stack or queue.',
      fix: 'Use `ArrayDeque`: no synchronisation cost, no node per element, better cache locality. Use `ConcurrentLinkedDeque` or a `BlockingQueue` when threads share it.',
    },
  ],
  production:
    'Collections choices show up in production in three ways. **Memory:** each `HashMap` entry costs a 32-byte node plus the key and value objects, so ten million boxed entries can use well over a gigabyte of heap. At that size, consider arrays, a primitive-collection library, or moving the data out of the heap into Redis or PostgreSQL. **Determinism:** responses and logs built by iterating a `HashMap` change order between JDK versions and table sizes, which breaks snapshot tests and caches keyed on the response body, so sort explicitly. **Safety:** maps filled from untrusted input (JSON field names, query parameters) are a hash-flooding target. Treeified bins blunt the attack, and Spring and Jackson also limit request sizes. For state shared between request threads, `HashMap` is not safe at all; use `ConcurrentHashMap` (lesson 1.6). Do not hand-roll an LRU cache with `LinkedHashMap` for a service: Caffeine (lesson 7.1) gives you size bounds, expiry and statistics.',
  deeper:
    'Why does a resize never rehash? With a power-of-two length, an entry at index `i` either stays at `i` or moves to `i + oldCap`, depending on one bit of its stored hash, so `resize()` splits each bin into a "lo" list and a "hi" list in one pass. `String` caches its hash code in a field, which makes string keys cheap to re-hash. Inside a tree bin, keys are ordered by hash first, then by `compareTo` when both keys are the same `Comparable` class, and finally by `tieBreakOrder`, which compares class names and identity hash codes. That is why a flood of non-comparable colliding keys still works but is slower. `ConcurrentHashMap` uses the same bin layout but no `null` keys or values: reads take no lock, an insert into an empty bin is a compare-and-set, and an insert into a busy bin locks only that bin\'s first node. Several threads cooperate on a resize, so `size()` is only an estimate while writes are running.',
  interview: {
    answer:
      'A `HashMap` is an array of bins whose length is a power of two. On `put` it takes the key\'s `hashCode`, mixes the high bits into the low bits, and picks a bin with `(n - 1) & hash`. Inside the bin it compares hashes first and then calls `equals`. Colliding keys form a linked list; once a bin has eight entries and the table has at least 64 bins, the bin becomes a red-black tree, so a flood of collisions costs O(log n) instead of O(n). When the size passes capacity times the 0.75 load factor, the table doubles. That costs O(n) once, but amortised O(1) per put. All of this depends on keys being immutable and keeping the `equals`/`hashCode` contract.',
    followUps: [
      {
        q: 'Why is the table length always a power of two?',
        a: 'So the bin index is a bit mask instead of a modulo, and so a resize can move each entry with one bit test: it either stays at `i` or moves to `i + oldCapacity`.',
      },
      {
        q: 'How does `ConcurrentHashMap` differ?',
        a: 'No `null` keys or values. Reads take no lock, empty-bin inserts use compare-and-set, busy bins lock only their first node, resizes are shared between threads, and `size()` is an estimate under concurrent writes.',
      },
    ],
  },
  recall: {
    line: 'HashMap: power-of-two array of bins; spread the hash, mask the index, chain, then tree at 8 (table ≥ 64), double at 0.75 load.',
    cards: [
      { front: 'When does a `HashMap` bin turn into a tree?', back: 'When it reaches 8 entries and the table has at least 64 bins. With a smaller table the map resizes instead. A tree bin turns back into a list at 6.' },
      { front: 'What breaks if you override `equals` but not `hashCode`?', back: 'Equal objects keep different identity hash codes, so they land in different bins: a `HashSet` stores both, and a lookup with an equal key misses.' },
      { front: 'What does PECS mean? Give the standard example.', back: 'Producer Extends, Consumer Super: read from `? extends T`, write into `? super T`, as in `Collections.copy(List<? super T> dest, List<? extends T> src)`.' },
      { front: 'Why can you not write `x instanceof List<String>`?', back: 'Type erasure: type arguments are removed after compilation, so at run time every `List<...>` is the same class and the check is impossible.' },
    ],
  },
  quick: [
    {
      id: 'l1-3-q1',
      type: 'single',
      prompt: 'Which class should replace `java.util.Stack` for a single-threaded stack?',
      options: [
        { text: '`ArrayDeque`', correct: true, why: 'Amortised O(1) `push` and `pop` on a circular array, with no locking and no node per element.' },
        { text: '`LinkedList`', correct: false, why: 'It works, but it allocates a node per element and has poor cache locality.' },
        { text: '`Vector`', correct: false, why: '`Vector` is the synchronised legacy list that `Stack` extends; it has the same overhead.' },
        { text: '`PriorityQueue`', correct: false, why: 'It orders by priority, not last-in-first-out.' },
      ],
    },
    {
      id: 'l1-3-q2',
      type: 'multi',
      prompt: 'Which statements are consequences of type erasure? Select all that apply.',
      options: [
        { text: 'You cannot write `new T()` inside a generic method.', correct: true, why: 'At run time `T` is just its bound, so the JVM does not know which constructor to call.' },
        { text: '`List<String>` and `List<Integer>` have the same run-time class.', correct: true, why: 'Both are plain `ArrayList` (or whatever implementation) after erasure.' },
        { text: 'Two overloads `f(List<String>)` and `f(List<Integer>)` cannot coexist.', correct: true, why: 'After erasure both have the signature `f(List)`, which is a compile-time clash.' },
        { text: 'The JVM checks generic type arguments on every `add` call.', correct: false, why: 'The compiler checks them; the JVM sees raw types. Casts are inserted where values come back out.' },
      ],
    },
    {
      id: 'l1-3-q3',
      type: 'short',
      prompt: 'A default `HashMap` (16 bins, load factor 0.75) is empty. Which `put`, counting from 1, triggers the first resize? Type the number.',
      accept: ['13', '/^13(th)?$/i'],
      answer: 'The 13th: the threshold is 16 × 0.75 = 12, and the 13th entry pushes the size past it.',
      why: 'The map resizes when `size` exceeds the threshold, not when it reaches it. The recorded run shows `size 13 -> table length 32`.',
    },
  ],
  refs: [
    { title: 'Java SE 25 API: java.util.HashMap', url: 'https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/HashMap.html' },
    { title: 'JEP 431: Sequenced Collections', url: 'https://openjdk.org/jeps/431' },
    { title: 'Java Language Specification (SE 25), 4.6 Type Erasure', url: 'https://docs.oracle.com/javase/specs/jls/se25/html/jls-4.html#jls-4.6' },
  ],
};

export default {
  id: 'm01',
  num: 1,
  phase: 1,
  title: 'Modern Java and the toolchain',
  lessons: [l1_3],
};
