// M1 · Modern Java and the toolchain
// Lesson 1.3 (inline below) is the calibration ("golden") lesson for every
// author: match its depth, tone and structure. The other lessons live in their
// own files (m01-l1-N.mjs); this file imports them in syllabus order and holds
// the module-level fields: quiz, checkpoint, summary, cheat sheets, references.
import l1_1 from './m01-l1-1.mjs';
import l1_2 from './m01-l1-2.mjs';
import l1_4 from './m01-l1-4.mjs';
import l1_5 from './m01-l1-5.mjs';
import l1_6 from './m01-l1-6.mjs';
import l1_7 from './m01-l1-7.mjs';
import l1_8 from './m01-l1-8.mjs';
import l1_9 from './m01-l1-9.mjs';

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

Two keys *collide* when they land in the same bin. A few collisions are normal; the bin just holds a short linked list. When you add an entry to a bin that already holds 8 nodes (\`TREEIFY_THRESHOLD\`), so the bin would hold a 9th, \`HashMap\` turns that bin into a red-black tree of \`TreeNode\`s, so a lookup inside it costs O(log n) instead of O(n). There is a guard: when the table has fewer than 64 bins (\`MIN_TREEIFY_CAPACITY\`), the map resizes instead, because a crowded bin in a small table usually means the table is too small, not that the hash function is bad. When a resize splits a tree bin and a half keeps 6 nodes or fewer (\`UNTREEIFY_THRESHOLD\`), that half becomes a list again. Keys that implement \`Comparable\` order the tree cleanly; other keys fall back to a tie-break on class name and identity hash.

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
      'A `HashMap` is an array of bins whose length is a power of two. On `put` it takes the key\'s `hashCode`, mixes the high bits into the low bits, and picks a bin with `(n - 1) & hash`. Inside the bin it compares hashes first and then calls `equals`. Colliding keys form a linked list; once a bin grows past eight entries and the table has at least 64 bins, the bin becomes a red-black tree, so a flood of collisions costs O(log n) instead of O(n). When the size passes capacity times the 0.75 load factor, the table doubles. That costs O(n) once, but amortised O(1) per put. All of this depends on keys being immutable and keeping the `equals`/`hashCode` contract.',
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
    line: 'HashMap: power-of-two array of bins; spread the hash, mask the index, chain, then tree past 8 per bin (table ≥ 64), double at 0.75 load.',
    cards: [
      { front: 'When does a `HashMap` bin turn into a tree?', back: 'When an entry is added to a bin that already holds 8 (so the 9th) and the table has at least 64 bins. With a smaller table the map resizes instead. A resize turns a tree bin with 6 or fewer nodes back into a list.' },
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

const quiz = [
  {
    id: 'm01-q01',
    type: 'single',
    prompt: 'Rasoi Rush is starting a Spring Boot 4.2 service that goes to production in 2027. Which JDK choice is sound?',
    options: [
      { text: 'Java 25, the current LTS, from a distribution such as Temurin or Corretto', correct: true, why: 'LTS releases get years of updates and Boot 4.2 supports Java 17 to 27. Distributions differ in licence and support, not in behaviour (lesson 1.1).' },
      { text: 'Java 27, because it is the newest release', correct: false, why: 'A non-LTS release stops getting updates when the next one ships, so 27 is for trying features, not for production.' },
      { text: 'Java 25 with `--enable-preview` switched on in the build, to use preview APIs early', correct: false, why: 'Preview class files run only on the exact release that compiled them, so the next JDK upgrade breaks the service.' },
      { text: 'Java 17, the oldest release Boot 4.2 accepts', correct: false, why: 'It runs, but you give up the JDK 24 pinning fix, gatherers and scoped values, and its support ends years before 25\'s.' },
    ],
  },
  {
    id: 'm01-q02',
    type: 'multi',
    prompt: 'Which statements about records, sealed types and pattern matching on Java 25 are true? Select all that apply.',
    options: [
      { text: 'A compact constructor can validate and normalise components before the fields are assigned.', correct: true, why: 'That is how `Money` rejects negative amounts and sets the scale to 2 (lesson 1.2).' },
      { text: 'A `switch` over a sealed interface that covers every permitted record needs no `default`.', correct: true, why: 'It is exhaustive, so adding a new subtype becomes a compile error at every such switch, as the second recorded run shows.' },
      { text: 'A record can extend an abstract base class to share fields.', correct: false, why: 'Records implicitly extend `java.lang.Record`; they can implement interfaces only.' },
      { text: 'A guarded case placed after the unguarded case for the same record type does not compile.', correct: true, why: 'The unguarded case dominates it, and the compiler rejects dominated cases.' },
      { text: 'The unnamed pattern `_` still needs `--enable-preview`.', correct: false, why: 'Unnamed variables and patterns are final since Java 22.' },
    ],
  },
  {
    id: 'm01-q03',
    type: 'single',
    prompt: 'A `HashMap` has 16 bins, and every new key collides into the same bin. What happens when the ninth such key is added?',
    options: [
      { text: 'The table doubles to 32 bins and the bin stays a linked list, because the table has fewer than 64 bins.', correct: true, why: 'Recorded in lesson 1.3: `colliding keys 9: table length 32, bin type Node`. Only key 11, in a 64-bin table, produced `TreeNode`.' },
      { text: 'The bin becomes a red-black tree at once.', correct: false, why: 'Treeifying needs `MIN_TREEIFY_CAPACITY`, a table of at least 64 bins; a smaller table resizes instead.' },
      { text: 'The map throws `IllegalStateException`.', correct: false, why: 'Collisions are legal; they only make lookups in that bin slower.' },
      { text: 'The new key replaces the oldest entry in the bin.', correct: false, why: 'A `HashMap` never drops entries. Equal keys replace values; colliding keys are chained.' },
    ],
  },
  {
    id: 'm01-q04',
    type: 'match',
    prompt: 'Match each collection to the property that makes it the right choice.',
    pairs: [
      { left: '`LinkedHashMap`', right: 'Insertion or access order at O(1) average cost' },
      { left: '`TreeMap`', right: 'Sorted keys with `floorKey` and range views, O(log n)' },
      { left: '`ArrayDeque`', right: 'Amortised O(1) at both ends, no `null` elements' },
      { left: '`HashMap`', right: 'O(1) average lookups, no defined iteration order' },
      { left: '`ConcurrentHashMap`', right: 'Atomic per-key `merge` and `compute` from many threads' },
    ],
    why: 'Each structure buys one property at a cost: links for order, a tree for sorting, a circular array for both ends, bins for raw speed, per-bin locking for concurrency. Choose by the property you need, not by habit.',
  },
  {
    id: 'm01-q05',
    type: 'short',
    prompt: 'Which method of `java.util.stream.Gatherers` (final in JDK 24) calls a slow service for each element with at most 8 calls in flight and keeps the results in encounter order?',
    accept: ['mapConcurrent', 'Gatherers.mapConcurrent', '/^(gatherers\\.)?mapconcurrent(\\(.*\\))?$/i'],
    answer: '`Gatherers.mapConcurrent(8, fn)`, which runs the calls on virtual threads.',
    why: 'It bounds concurrency without a thread pool, and the recorded run in lesson 1.4 returned the stock checks in their original order.',
  },
  {
    id: 'm01-q06',
    type: 'single',
    prompt: 'What does `new BigDecimal("1.005").setScale(2, RoundingMode.HALF_EVEN)` return?',
    options: [
      { text: '`1.00`', correct: true, why: 'The tie goes to the even neighbour. The lesson 1.5 run printed `1.005 HALF_UP -> 1.01, HALF_EVEN -> 1.00`.' },
      { text: '`1.01`', correct: false, why: 'That is `HALF_UP`, which always rounds a tie upwards.' },
      { text: '`1.005`', correct: false, why: '`setScale(2, ...)` always returns two decimal places.' },
      { text: 'It throws `ArithmeticException`', correct: false, why: 'Only `RoundingMode.UNNECESSARY` throws when rounding is needed.' },
    ],
  },
  {
    id: 'm01-q07',
    type: 'multi',
    prompt: 'Which choices keep the "20-minute delivery" check correct and testable? Select all that apply.',
    options: [
      { text: 'Store `placedAt` as an `Instant` (`timestamptz` in PostgreSQL)', correct: true, why: 'An instant is the same moment on every server, whatever its zone.' },
      { text: 'Inject a `Clock` and call `Instant.now(clock)`', correct: true, why: 'Tests pass `Clock.fixed` or `Clock.offset` instead of sleeping, as the recorded check did.' },
      { text: 'Call `LocalDateTime.now()` inside the check', correct: false, why: 'It reads the system clock in the server\'s default zone, so the result depends on where and when the code runs.' },
      { text: 'Measure with `Duration.between(placedAt, deliveredAt)`', correct: true, why: 'Arithmetic on two instants is exact and independent of zones.' },
      { text: 'Convert to `Asia/Kolkata` before storing, because all stores are in India', correct: false, why: 'Store instants and convert only for display; the same service may later serve other zones.' },
    ],
  },
  {
    id: 'm01-q08',
    type: 'single',
    prompt: 'Two instances of `inventory-service` run behind a load balancer and both reserve stock for `RR-SKU-0042`. Which mechanism prevents overselling?',
    options: [
      { text: 'A database row lock, or a conditional `UPDATE ... WHERE stock >= :qty` with a row-count check', correct: true, why: 'Only the database is shared by both JVMs; lessons 5.4 and 6.6 show the locks and version checks.' },
      { text: '`synchronized` on the reserve method', correct: false, why: 'A monitor exists inside one JVM; the other instance never sees it.' },
      { text: 'An `AtomicInteger` stock counter', correct: false, why: 'Atomic within one JVM only, and lost on every restart.' },
      { text: 'Marking the stock field `volatile`', correct: false, why: 'It gives visibility inside one JVM, not atomicity, and nothing across instances.' },
    ],
  },
  {
    id: 'm01-q09',
    type: 'single',
    prompt: 'A worker thread loops `while (running) { }` on a plain `boolean` field, and the main thread later sets `running = false`. What does the Java Memory Model allow?',
    options: [
      { text: 'The worker may never stop, because no happens-before edge makes the write visible to it.', correct: true, why: 'The lesson 1.6 run printed `worker is STILL RUNNING` until the field became `volatile`; the JIT may hoist the read out of the loop.' },
      { text: 'The worker stops after the next CPU cache flush, so the code is correct.', correct: false, why: 'Nothing guarantees that without synchronisation.' },
      { text: 'The program throws `IllegalMonitorStateException`.', correct: false, why: 'That exception is about calling `wait` or `notify` without holding the monitor.' },
      { text: 'The compiler rejects the loop as unsafe.', correct: false, why: 'Data races compile; the memory model only says what correctly synchronised code can rely on.' },
    ],
  },
  {
    id: 'm01-q10',
    type: 'single',
    prompt: '64 virtual threads each sleep 100 ms inside a `synchronized` method of their own object, with `-Djdk.virtualThreadScheduler.parallelism=4`. Roughly how long does the batch take on JDK 25?',
    options: [
      { text: 'About 100 ms', correct: true, why: 'Since JEP 491 (JDK 24), a virtual thread can unmount inside `synchronized`, so all 64 sleep at once, as recorded.' },
      { text: 'About 1,600 ms', correct: false, why: 'That was JDK 21, where each sleeping thread pinned one of the 4 carriers: 64 / 4 × 100 ms.' },
      { text: 'About 6,400 ms', correct: false, why: 'That would mean one task at a time, which only a single shared lock would cause.' },
      { text: 'It deadlocks', correct: false, why: 'Each task locks its own object, so there is no cycle of locks.' },
    ],
  },
  {
    id: 'm01-q11',
    type: 'short',
    prompt: 'Which `java.lang` class, final in JDK 25 under JEP 506, binds an immutable correlation ID for the duration of one call?',
    accept: ['ScopedValue', 'java.lang.ScopedValue', '/^(java\\.lang\\.)?scopedvalue$/i'],
    answer: '`ScopedValue`, as in `ScopedValue.where(CORRELATION_ID, "c-7f3a").run(() -> handle(order))`.',
    why: 'Unlike a `ThreadLocal`, the binding cannot be changed and disappears when the call returns, so millions of short virtual threads leak nothing.',
  },
  {
    id: 'm01-q12',
    type: 'order',
    prompt: 'Put these phases of Maven\'s default lifecycle in the order that `./mvnw install` runs them.',
    items: ['validate', 'compile', 'test', 'package', 'integration-test', 'verify', 'install'],
    why: 'Asking for a phase runs every earlier phase first. Surefire\'s unit tests run before packaging, Failsafe\'s integration tests after it, and `verify` is where Failsafe fails the build, before anything is copied into `~/.m2`.',
  },
  {
    id: 'm01-q13',
    type: 'single',
    prompt: '`app` imports Spring Boot 4.2.1\'s BOM, which manages commons-lang3 3.21.0, and also declares commons-lang3 with `<version>3.12.0</version>` in its own `<dependencies>`. Which version does `app` get?',
    options: [
      { text: '3.12.0', correct: true, why: 'An explicit version in a project\'s own dependencies beats managed versions for that project, so a stale pin defeats even a good BOM.' },
      { text: '3.21.0', correct: false, why: 'That is what `app` gets once the `<version>` is removed, or when commons-lang3 arrives only transitively, as in the lesson 1.8 BOM run.' },
      { text: 'The higher of the two', correct: false, why: 'Highest-wins is Gradle\'s rule, not Maven\'s.' },
      { text: 'The build fails with a conflict', correct: false, why: 'Maven applies its rules silently; nothing fails unless you add enforcer rules.' },
    ],
  },
  {
    id: 'm01-q14',
    type: 'match',
    prompt: 'Match each mechanism to what the lesson 1.9 runs printed for it.',
    pairs: [
      { left: 'Up-to-date checks', right: '`6 actionable tasks: 6 up-to-date`' },
      { left: 'Build cache after `clean`', right: '`8 actionable tasks: 4 executed, 4 from cache`' },
      { left: 'Configuration cache', right: '`Configuration cache entry reused.`' },
      { left: 'Gradle conflict resolution', right: '`3.12.0 -> 3.18.0`' },
      { left: 'CycloneDX plugin defaults', right: '15 components, 11 of them test-only' },
    ],
    why: 'Three different mechanisms skip three different kinds of work; highest-wins rewrote the requested version; and the size of an SBOM depends on which configurations it scans.',
  },
  {
    id: 'm01-q15',
    type: 'multi',
    prompt: 'Which practices give `order-service` an SBOM and a CVE scan you can trust? Select all that apply.',
    options: [
      { text: 'Generate one SBOM per deployable from its runtime classpath', correct: true, why: 'That is what ships; the plugin defaults and the aggregates listed more than that.' },
      { text: 'Scan in every CI build and keep the SBOMs of deployed versions in a monitoring tool', correct: true, why: 'Advisories are published for old versions all the time, long after a release passed its scan.' },
      { text: 'Record each suppressed finding with a reason, an owner and an expiry date', correct: true, why: 'Otherwise exceptions outlive their reasons and real findings hide behind them.' },
      { text: 'Treat `No issues found` as proof that the service is safe', correct: false, why: 'It only means no matching advisory has been published yet.' },
      { text: 'Use the aggregate SBOM of the whole Maven build for every service', correct: false, why: 'The recorded aggregate listed commons-lang3 3.18.0, a version that `app` never ran.' },
    ],
  },
];

const cheatsheets = [
  {
    id: 'cs-java25',
    title: 'Java 25 features',
    intro: 'What Java 25 LTS gives a developer arriving from Java 8, with the release that made each feature final, and the previews you will meet on JDK 27. Release and JEP numbers checked on openjdk.org.',
    sections: [
      {
        title: 'Language (final)',
        md: `| Feature | Example | Final in |
|---|---|---|
| \`var\` for local variables | \`var lines = new ArrayList<OrderLine>();\` | 10 |
| Switch expressions | \`int fee = switch (zone) { case NEAR -> 25; case FAR -> 35; };\` | 14 |
| Text blocks | \`"""\` multi-line strings for SQL and JSON | 15 |
| Records | \`record Money(BigDecimal rupees) {}\` | 16 |
| Pattern matching for \`instanceof\` | \`if (state instanceof Packed p)\` | 16 |
| Sealed classes and interfaces | \`sealed interface OrderState permits Placed, Packed\` | 17 |
| Pattern matching for \`switch\`, record patterns | \`case Packed(var id, var store) ->\` | 21 |
| Unnamed variables and patterns | \`case OutForDelivery(var id, _, _) ->\` | 22 |
| Module import declarations (JEP 511) | \`import module java.base;\` | 25 |
| Compact source files and instance \`main\` (JEP 512) | \`void main() { IO.println("Rasoi Rush"); }\` | 25 |
| Flexible constructor bodies (JEP 513) | validate arguments before \`super(...)\` | 25 |`,
      },
      {
        title: 'Libraries and the JVM (final)',
        md: `| Feature | What you use | Final in |
|---|---|---|
| \`HashMap.newHashMap(n)\`, \`ExecutorService\` is \`AutoCloseable\` | sized maps, \`try (var pool = ...)\` | 19 |
| Sequenced collections (JEP 431) | \`getFirst()\`, \`getLast()\`, \`reversed()\` | 21 |
| Virtual threads (JEP 444) | \`Executors.newVirtualThreadPerTaskExecutor()\` | 21 |
| Multi-file source launch (JEP 458) | \`java Main.java\` compiles the files it uses | 22 |
| \`synchronized\` without pinning (JEP 491) | blocking inside \`synchronized\` unmounts | 24 |
| Stream gatherers (JEP 485) | \`windowFixed\`, \`windowSliding\`, \`scan\`, \`mapConcurrent\` | 24 |
| Scoped values (JEP 506) | \`ScopedValue.where(KEY, value).run(...)\` | 25 |
| Key Derivation Function API (JEP 510) | \`javax.crypto.KDF\` | 25 |
| Compact object headers (JEP 519) | opt in with \`-XX:+UseCompactObjectHeaders\` | 25 |
| JFR CPU-time profiling (JEP 509) | experimental, Linux only | 25 |

JDK 27 changes two defaults: G1 is the default collector in every environment (JEP 523) and compact object headers are on by default (JEP 534).`,
      },
      {
        title: 'Preview in JDK 27 (never in production)',
        md: `| Feature | Status |
|---|---|
| \`StructuredTaskScope\` (structured concurrency) | seventh preview, JEP 533; final in JDK 28 (JEP 543, integrated) |
| Primitive types in patterns, \`instanceof\` and \`switch\` | fifth preview, JEP 532 |
| Lazy constants | third preview, JEP 531 |

\`\`\`terminal
$ java --enable-preview --source 27 Fanout.java
$ javac --release 27 --enable-preview Fanout.java
$ java --enable-preview Fanout
\`\`\`

A class compiled with preview features runs only on the exact release that compiled it.`,
      },
      {
        title: 'Everyday commands',
        md: `| Command | Use |
|---|---|
| \`java -version\` | which release and vendor is running |
| \`sdk install java 25.0.5.1+2-tem\`, \`sdk use java 27.0.1.1+4-tem\` | install a JDK, switch the current shell (SDKMAN!) |
| \`jshell\` | try an API in seconds; \`/save\` and \`/open\` keep snippets |
| \`java Main.java\` | run source files without \`javac\` or a build tool |`,
      },
    ],
  },
  {
    id: 'cs-collections',
    title: 'Collections complexity',
    intro: 'Typical costs of the JDK collections you use in services, and the defaults behind `HashMap`. Costs are average or amortised unless stated.',
    sections: [
      {
        title: 'Lists, queues and deques',
        md: `| Collection | Access | Add | Remove | Notes |
|---|---|---|---|---|
| \`ArrayList\` | \`get(i)\` O(1), \`contains\` O(n) | append amortised O(1), insert at \`i\` O(n) | O(n), except at the end | the default list |
| \`LinkedList\` | \`get(i)\` O(n) | O(1) at either end | O(1) at either end | a node per element; prefer \`ArrayDeque\` |
| \`ArrayDeque\` | \`peekFirst\`, \`peekLast\` O(1) | amortised O(1) at either end | O(1) at either end | the stack and the queue; no \`null\` |
| \`PriorityQueue\` | \`peek\` O(1), \`contains\` O(n) | \`offer\` O(log n) | \`poll\` O(log n) | iteration order is not sorted |
| \`CopyOnWriteArrayList\` | \`get\` O(1) | O(n), copies the array | O(n) | read-mostly lists shared by threads |`,
      },
      {
        title: 'Maps and sets',
        md: `| Collection | get, put, remove | Order | Notes |
|---|---|---|---|
| \`HashMap\`, \`HashSet\` | O(1), O(log n) inside a tree bin | none | one \`null\` key allowed |
| \`LinkedHashMap\`, \`LinkedHashSet\` | O(1) | insertion, or access with \`accessOrder = true\` | sequenced: \`firstEntry()\`, \`pollLastEntry()\` |
| \`TreeMap\`, \`TreeSet\` | O(log n) | sorted by key or comparator | \`floorKey\`, \`ceilingKey\`, \`headMap\`, \`subMap\` |
| \`ConcurrentHashMap\` | O(1), lock-free reads | none | no \`null\` keys or values; \`size()\` is an estimate under writes |
| \`EnumMap\`, \`EnumSet\` | O(1), array or bit set | enum declaration order | the fastest choice for enum keys |`,
      },
      {
        title: 'HashMap numbers',
        md: `- Default capacity 16, load factor 0.75: the 13th \`put\` doubles the table to 32.
- Index: \`(n - 1) & (h ^ (h >>> 16))\`, so the table length is always a power of two.
- A crowded bin becomes a red-black tree once it grows past 8 entries (\`TREEIFY_THRESHOLD\`) and the table has at least 64 bins (\`MIN_TREEIFY_CAPACITY\`); a smaller table resizes instead. A tree shrinks back to a list at 6.
- \`HashMap.newHashMap(500)\` holds 500 entries without resizing; \`new HashMap<>(500)\` resizes after 384.
- Keys must be immutable, and \`equals\` and \`hashCode\` must use the same fields.`,
      },
      {
        title: 'Immutability and generics',
        md: `- \`List.of\`, \`Set.of\`, \`Map.of\`: unmodifiable, reject \`null\`.
- \`List.copyOf(list)\`: unmodifiable copy; use it in record compact constructors.
- \`Collections.unmodifiableList(list)\`: a read-only *view*; the original can still change.
- \`stream.toList()\`: unmodifiable; \`Collectors.toList()\` promises nothing about mutability.
- PECS: read from \`? extends T\`, write into \`? super T\`.
- Erasure: no \`new T()\`, no \`instanceof List<String>\`, no overloads that differ only in type arguments.`,
      },
    ],
  },
  {
    id: 'cs-concurrency',
    title: 'Concurrency',
    intro: 'The tool for each concurrency problem, the happens-before rules behind them, and the virtual-thread rules for Java 25.',
    sections: [
      {
        title: 'Pick the tool',
        md: `| Problem | Tool | Watch out |
|---|---|---|
| A flag or a published reference | \`volatile\` | visibility only, never \`count++\` |
| A shared counter | \`AtomicLong\`, \`LongAdder\` under heavy contention | \`LongAdder.sum()\` is not a snapshot |
| A per-key update | \`ConcurrentHashMap.merge\`, \`compute\`, \`computeIfAbsent\` | \`get\` then \`put\` is a race |
| An invariant over several fields | \`synchronized\` or \`ReentrantLock\` | lock in one global order; \`tryLock(timeout)\` |
| Stock or money across instances | database row lock, conditional update, \`@Version\` | in-memory locks do not cross JVMs |
| Many blocking calls | virtual threads plus timeouts | limit the resource, not the threads |
| CPU-heavy work | a fixed pool sized to the cores | virtual threads do not add cores |
| Request context | \`ScopedValue\` | \`ThreadLocal\` leaks with millions of threads |`,
      },
      {
        title: 'Happens-before edges',
        md: `- Program order within one thread.
- Unlocking a monitor happens-before every later lock of the same monitor.
- A write to a \`volatile\` field happens-before every later read of it.
- \`Thread.start()\` happens-before the started thread's actions; a thread's actions happen-before a successful \`join()\` on it.
- Concurrent collections and \`CompletableFuture\` document their own edges (put before get, completion before dependent stages).
- Two threads, one write, no edge between them: a data race.`,
      },
      {
        title: 'Executors and futures',
        md: `\`\`\`java
try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {          // JDK 19+: close() waits
    var stock = CompletableFuture.supplyAsync(() -> inventory.check(sku), pool);
    var price = CompletableFuture.supplyAsync(() -> catalogue.price(sku), pool);
    var eta = CompletableFuture.supplyAsync(() -> riders.eta(pin), pool)
            .completeOnTimeout(Eta.UNKNOWN, 300, TimeUnit.MILLISECONDS);
    return stock.thenCombine(price, Quote::new).thenCombine(eta, Quote::withEta).join();
}
\`\`\`

- Always pass an executor to \`supplyAsync\` for blocking work; the default common pool has about one thread per core for the whole JVM.
- \`orTimeout\` fails with \`TimeoutException\`; \`completeOnTimeout\` supplies a fallback; \`exceptionally\` maps a failure to a value.`,
      },
      {
        title: 'Virtual threads on Java 25',
        md: `- One virtual thread per task; never pool them. Bound concurrency with a \`Semaphore\` or the resource's own pool.
- Carriers: a \`ForkJoinPool\` with one carrier per core by default (\`-Djdk.virtualThreadScheduler.parallelism\`).
- Since JDK 24 (JEP 491) blocking inside \`synchronized\` unmounts; native frames (JNI, foreign functions) still pin. JFR event: \`jdk.VirtualThreadPinned\`.
- Spring Boot: \`spring.threads.virtual.enabled=true\`; then HikariCP and HTTP client pools become the limits.
- Structured concurrency is Preview in JDK 27: \`java --enable-preview --source 27 Fanout.java\`.`,
      },
      {
        title: 'Diagnostics',
        md: `| Command | Shows |
|---|---|
| \`jcmd <pid> Thread.print\` | every thread's stack, held locks and Java-level deadlocks |
| \`jcmd <pid> Thread.dump_to_file -format=json threads.json\` | a readable dump that includes virtual threads |
| \`jcmd <pid> JFR.start duration=60s filename=rec.jfr\` | a flight recording to open in Mission Control |`,
      },
    ],
  },
  {
    id: 'cs-build',
    title: 'Compose, Maven and Gradle commands',
    intro: 'The commands the labs use, with Maven 3.10.3 through `./mvnw`, Gradle 9.9.4 through `./gradlew`, and Docker Compose for local services.',
    sections: [
      {
        title: 'Maven (./mvnw)',
        md: `| Command | What it does |
|---|---|
| \`./mvnw -v\` | the Maven, Java and OS versions the wrapper uses |
| \`./mvnw verify\` | compile, unit tests, package, integration tests, checks |
| \`./mvnw -B -ntp verify\` | the same, for CI: batch mode, no download progress |
| \`./mvnw -pl app -am verify\` | one module plus the modules it needs |
| \`./mvnw -rf :app verify\` | resume a failed reactor build from \`app\` |
| \`./mvnw -Dtest=OrderIdTest test\` | one unit test class |
| \`./mvnw -Dit.test=OrderFlowIT verify\` | one integration test class |
| \`./mvnw -DskipITs verify\` | skip Failsafe only |
| \`./mvnw dependency:tree -Dverbose\` | the resolved graph, with omitted versions and reasons |
| \`./mvnw dependency:analyze\` | used but undeclared, declared but unused |
| \`./mvnw help:effective-pom\` | the POM after inheritance and profiles |
| \`./mvnw help:describe -Dcmd=verify\` | the lifecycle phases and default bindings |
| \`./mvnw wrapper:wrapper -Dmaven=3.10.3\` | create or upgrade the wrapper |`,
      },
      {
        title: 'Gradle (./gradlew)',
        md: `| Command | What it does |
|---|---|
| \`./gradlew build\` | compile, test and assemble every project |
| \`./gradlew :order-rules:test --tests 'in.rasoirush.rules.RulesTest'\` | one test class |
| \`./gradlew :order-cli:dependencies --configuration runtimeClasspath\` | one resolved classpath as a tree |
| \`./gradlew :order-cli:dependencyInsight --dependency commons-lang3 --configuration runtimeClasspath\` | why a version was selected |
| \`./gradlew dependencies --write-locks\` | write \`gradle.lockfile\` for locked configurations |
| \`./gradlew build --configuration-cache\` | use the configuration cache for one run |
| \`./gradlew tasks\` | the tasks you can run |
| \`./gradlew wrapper --gradle-version 9.9.4\` | upgrade the wrapper |
| \`./gradlew --stop\` | stop running Gradle daemons |`,
      },
      {
        title: 'SBOM and scanning',
        md: `| Command | What it does |
|---|---|
| \`./gradlew cyclonedxBom\` | Direct SBOMs plus the aggregate in \`build/reports/cyclonedx/bom.json\` |
| \`./gradlew :order-cli:cyclonedxDirectBom\` | one project's SBOM in \`order-cli/build/reports/cyclonedx-direct/\` |
| \`./mvnw package\` with \`makeAggregateBom\` bound | \`target/bom.json\` plus one per module |
| \`jq -r '.components[] \\| .group + ":" + .name + ":" + .version' bom.json\` | list the components |
| \`osv-scanner scan source -L app/target/bom.json\` | match the components against OSV advisories |`,
      },
      {
        title: 'Docker Compose (local services)',
        md: `| Command | What it does |
|---|---|
| \`docker compose -f labs/infra/compose.yaml --profile db up -d --wait\` | start PostgreSQL only and wait until it is healthy |
| \`docker compose -f labs/infra/compose.yaml --profile db --profile cache up -d --wait\` | PostgreSQL and Valkey |
| \`docker compose -f labs/infra/compose.yaml --profile db ps\` | status and health of the services in a profile |
| \`docker compose -f labs/infra/compose.yaml --profile db logs -f postgres\` | follow one service's log |
| \`docker compose -f labs/infra/compose.yaml --profile db exec postgres psql -U rasoi\` | a \`psql\` prompt inside the container |
| \`docker compose -f labs/infra/compose.yaml --profile "*" down -v\` | stop everything and delete its volumes (end of every lab) |
| \`docker system df\` | disk used by images, containers and volumes |`,
      },
    ],
  },
];

export default {
  id: 'm01',
  num: 1,
  phase: 1,
  title: 'Modern Java and the toolchain',
  intro:
    'Every later module assumes that you write Java 25 the way product teams do, and that you can build, test and ship it with confidence. This module closes the gap from Java 8-era habits. You will model Rasoi Rush orders with records and sealed types, explain `HashMap` and the Java Memory Model at interview depth, use streams, `BigDecimal` and `java.time` without the classic bugs, and run thousands of blocking tasks on virtual threads. Then you take control of the toolchain behind the labs: the JDK on WSL 2, Maven 3.10 through its wrapper, Gradle 9 with the Kotlin DSL, and dependency hygiene with SBOMs and CVE scans. The worked examples are recorded runs on JDK 25, with JDK 21 and 27 where a comparison or a preview needs them. The phase ends with a checkpoint: a mixed test, a broken build to repair and a race to fix.',
  objectives: [
    'Set up JDK 25 on WSL 2 and use source-file launch, `jshell` and `--enable-preview` correctly.',
    'Model domain data with records, sealed interfaces and exhaustive pattern-matching `switch`.',
    'Explain `HashMap` internals, the `equals`/`hashCode` contract and generics at interview depth, and choose the right collection.',
    'Write correct stream pipelines, money calculations with `BigDecimal`, and time logic with an injected `Clock`.',
    'Explain races, `volatile`, `synchronized` and happens-before, and use virtual threads without pinning or pool exhaustion.',
    'Build multi-module projects with Maven and Gradle, control dependency versions, and prove what ships with an SBOM and a CVE scan.',
  ],
  lessons: [l1_1, l1_2, l1_3, l1_4, l1_5, l1_6, l1_7, l1_8, l1_9],
  quiz,
  closing: {
    type: 'checkpoint',
    id: 'cp-m01',
    title: 'Checkpoint: Modern Java and the toolchain',
    minutes: 60,
    steps: [
      {
        title: 'Mixed test',
        minutes: 15,
        kind: 'mixed-quiz',
        from: ['m01'],
        count: 15,
        body: 'Fifteen questions drawn from all nine lessons of this module, interleaved. Answer each before revealing it, aim for 12 or more, and turn every miss into a card with **Make a card**.',
      },
      {
        title: 'Practical: Repair a broken build and fix a race',
        minutes: 35,
        kind: 'practical',
        body: 'Make a broken multi-module build pass from a clean clone, then fix the race condition that its stress test exposes. Work through the checklist, run the verify script, and open the model solution only after your attempt.',
      },
      { title: 'Spoken question', minutes: 10, kind: 'spoken' },
    ],
    spoken: {
      q: 'A stress test shows that `inventory-service` sometimes reserves more units of `RR-SKU-0042` than it has. Explain what `volatile`, `synchronized` and happens-before have to do with it, how you fix it in one JVM and across instances, and what changes when the service runs on virtual threads.',
      points: [
        'Names the race: a check-then-act or read-modify-write on shared stock, so two threads both pass the check.',
        'Separates visibility from atomicity: `volatile` fixes the first, not the second.',
        'States the happens-before edges: monitor unlock to lock, volatile write to read, thread start and join.',
        'Fixes it in one JVM with an atomic update (compare-and-set, `ConcurrentHashMap.compute`) or a lock for multi-field invariants, with the trade-offs.',
        'Moves the decision to the database across instances: a conditional `UPDATE` with a row-count check, or `SELECT ... FOR UPDATE` in a short transaction.',
        'On virtual threads: `synchronized` no longer pins since JDK 24, threads are not pooled, and the connection pool becomes the limit to size and time out.',
        'Proves the fix with a repeatable many-thread stress test that checks exact counts.',
      ],
      model:
        'The bug is a race on shared state. Reserving means "read the stock, check it, write stock minus quantity", and two threads can interleave those steps: both read 3, both reserve 2, and the shelf is oversold. Making the field `volatile` would not fix it. A volatile write happens-before every later read of that field, so it gives visibility, but the read and the write are still two separate steps. `synchronized` gives both mutual exclusion and visibility, because unlocking a monitor happens-before the next lock of the same monitor. Inside one JVM I would make the update atomic: a compare-and-set loop on an `AtomicInteger`, `ConcurrentHashMap.compute` per SKU, or a lock when the invariant spans several fields. But `inventory-service` runs as several instances that share no memory, so the real fix belongs in PostgreSQL: `UPDATE stock SET units = units - :qty WHERE sku = :sku AND units >= :qty`, then check that one row changed, or a `SELECT ... FOR UPDATE` in a short transaction. Virtual threads do not change that design. Since JDK 24 `synchronized` no longer pins carriers, but with thousands of concurrent requests the connection pool becomes the limit, so I size it and set timeouts instead of pooling threads. Finally I prove the fix with a stress test: hundreds of threads, repeated runs, and an exact final count every time.',
    },
  },
  summary: `Java 25 gives you a sharper toolkit than Java 8, and the toolchain decides what actually ships.

- **1.1** Java 25 is the LTS (29 is next); distributions differ in licence and support; preview features need \`--enable-preview\` and one exact release; on Windows, code lives in WSL 2's Linux file system.
- **1.2** Records for values, sealed interfaces for closed sets, \`switch\` with record patterns and guards, and no \`default\`.
- **1.3** \`HashMap\` spreads hashes into power-of-two bins, treeifies crowded bins only in tables of 64 or more, and doubles at 0.75 load; keys must be immutable and honour \`equals\`/\`hashCode\`.
- **1.4** Streams are lazy; \`toMap\` needs a merge function; gatherers (JDK 24) add windows and bounded concurrency; \`Optional\` is a return type.
- **1.5** \`BigDecimal\` from strings with an explicit rounding mode; store \`Instant\`, inject \`Clock\`; log an exception once.
- **1.6** Visibility is not atomicity: \`volatile\` versus atomics, \`ConcurrentHashMap.merge\` and locks; the database across instances.
- **1.7** Virtual threads for blocking I/O, not CPU work; JDK 24 ended \`synchronized\` pinning; scoped values are final in 25; structured concurrency is Preview in JDK 27.
- **1.8** Maven phases run goals in order; nearest wins unless a managed or explicit version decides; Failsafe fails the build at \`verify\`; wrapper and enforcer.
- **1.9** Gradle picks the highest version and resolves each classpath separately; the catalogue requests, it does not enforce; SBOM the runtime classpath of each artefact and scan it every build.

| Situation | Choose |
|---|---|
| Value object, DTO or event | a record with a compact constructor |
| A closed set of states | a sealed interface of records and an exhaustive \`switch\` |
| Shared counter in one JVM | \`AtomicLong\`, or \`LongAdder\` under contention |
| Stock across instances | a database row lock or a conditional update |
| 10,000 blocking calls | virtual threads with timeouts and a resource limit |
| CPU-heavy batch | a fixed pool sized to the cores |
| One version across modules | \`<dependencyManagement>\` or a BOM (Maven); a platform or constraints (Gradle) |
| Evidence of what ships | a runtime-classpath SBOM per artefact, scanned in CI |

#### Top traps

1. Overriding \`equals\` without \`hashCode\`, or changing a key inside a map.
2. \`double\` for money, and \`equals\` on \`BigDecimal\`.
3. \`volatile\` on a counter that is incremented.
4. Pooling virtual threads, or forgetting that HikariCP is now the limit.
5. Stale version pins: Maven keeps them, Gradle keeps them on the compile classpath.
6. Shipping preview features or test libraries.`,
  cheatsheets,
  refs: [
    { title: 'OpenJDK: JDK 25 (features and schedule)', url: 'https://openjdk.org/projects/jdk/25/' },
    { title: 'Java SE 25 API documentation', url: 'https://docs.oracle.com/en/java/javase/25/docs/api/index.html' },
    { title: 'The Java Language Specification, Java SE 25 Edition', url: 'https://docs.oracle.com/javase/specs/jls/se25/html/index.html' },
    { title: 'Apache Maven: guides', url: 'https://maven.apache.org/guides/index.html' },
    { title: 'Gradle User Manual', url: 'https://docs.gradle.org/current/userguide/userguide.html' },
  ],
};
