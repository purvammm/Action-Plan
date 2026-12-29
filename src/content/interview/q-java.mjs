// Interview question bank: Core Java, collections and the language (category `java`).
// One object per question; the shape is described in src/content/README.md and
// checked by tools/lib/schema.mjs (checkInterview). Model answers target Java 25
// and Spring Boot 4.2.1; anything that is a preview is labelled "Preview in JDK 27".
export default [
  {
    id: 'iq-java-01',
    cat: 'java',
    q: 'How does `HashMap` work internally, including collisions and resizing?',
    answer: `A \`HashMap\` is an array of bins whose length is always a power of two, created lazily on the first \`put\`. On \`put("RR-SKU-0042", 30)\` it takes the key's \`hashCode()\`, mixes the high 16 bits into the low 16 with \`h ^ (h >>> 16)\`, and picks the bin with \`(n - 1) & hash\`, a cheap mask instead of a modulo. If the bin is empty, the node goes straight in. Otherwise it walks the bin, comparing the stored hash first and calling \`equals\` only when the hashes match: a match replaces the value, no match appends a node.

That walk is the collision case, and short bins stay linked lists. When a bin would hold a ninth node, the map turns it into a red-black tree, but only once the table has at least 64 bins; below that it resizes instead, because a crowded bin in a small table usually means the table is too small. A tree keeps a flood of colliding keys at O(log n) per lookup.

The table resizes when the size exceeds capacity × load factor: with the default 16 bins and 0.75, the 13th entry doubles it to 32. Because the length doubles, each node either keeps its index \`i\` or moves to \`i + oldCapacity\`, decided by one bit of the hash it already stores, so \`hashCode()\` is never called again. For bulk loads I use \`HashMap.newHashMap(n)\`: \`new HashMap<>(n)\` sets the capacity, not how many entries fit.`,
    why: `The interviewer wants the mechanism in order, not a list of keywords: spread the hash, mask the index, compare hash then \`equals\`, chain, treeify, resize. A 3 says "buckets, linked lists, trees since Java 8". A 4 adds the 64-bin guard (the recorded run in [lesson 1.3](#/learn/m01/l1-3) resized twice before treeifying) and the one-bit split on resize. The trap is claiming that a resize calls \`hashCode()\` on every key again, or that a collision overwrites the existing entry.`,
    followUps: [
      {
        q: 'Why can a `HashMap` hold a `null` key, and where does it go?',
        a: `\`hash(null)\` is defined as 0, so the \`null\` key always lives in bin 0 and is matched with \`==\` rather than \`equals\`. Values may be \`null\` too, which makes a \`null\` from \`get\` ambiguous: use \`containsKey\` or \`getOrDefault\` when it matters. \`ConcurrentHashMap\` forbids both for exactly that reason.`,
      },
      {
        q: 'What happens if every key returns the same `hashCode`?',
        a: `Every key lands in one bin. The map first grows the table to 64 bins, then turns that bin into a tree, so lookups degrade to O(log n) rather than O(n). Inside the tree, keys are ordered by hash, then by \`compareTo\` if they are \`Comparable\`, then by a class-name and identity tie-break. It stays correct but slow, so fix the \`hashCode\`.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'standard opener in Java back-end screens across recent interview reports',
    modules: ['m01'],
    mustInclude: 1,
  },
  {
    id: 'iq-java-02',
    cat: 'java',
    q: 'What is the `equals`/`hashCode` contract, and what breaks if you override only one?',
    answer: `The contract has three parts. \`equals\` must be an equivalence relation: reflexive, symmetric, transitive, consistent from call to call, and \`false\` for \`null\`. If two objects are equal, their hash codes must be equal; unequal objects may share a hash code, which is only a collision. And the fields that both methods use must not change while the object sits in a hash-based collection.

Override only \`equals\`, and two equal \`BasketLine\` objects keep their identity hash codes, so they almost always land in different bins. A \`HashSet\` stores both, and \`map.get(new BasketLine("RR-SKU-0042", 2))\` misses, because \`HashMap\` compares the stored hash before it ever calls \`equals\`. Override only \`hashCode\`, and equal objects do share a bin, but the inherited \`equals\` is identity, so you still get duplicates, and a lookup succeeds only with the very same instance.

The quieter third failure is a mutable key: change a field that \`hashCode\` uses after inserting the object, and the entry is stranded in the bin chosen by the old hash, so neither the changed key nor a fresh copy of the old one finds it.

My defaults: a record for value types, so the compiler generates both methods from all components; otherwise both methods from the same fields, plus a unit test that adds two equal objects to a \`HashSet\` and asserts a size of 1. Entities are the exception, because their identity is a database row.`,
    why: `This checks whether you know why the contract exists: hash-based collections narrow the search by hash and confirm with \`equals\`. A 3 recites the rule. A 4 explains both one-sided failures, including the less obvious "only \`hashCode\`" case, and adds the mutable-key trap. Do not claim that unequal objects need different hash codes: that is not required, and a constant hash is legal but turns the map into a list. [Lesson 1.3](#/learn/m01/l1-3) records both bugs.`,
    followUps: [
      {
        q: 'When is `getClass()` better than `instanceof` inside `equals`, and when is it worse?',
        a: `With \`instanceof\`, a subclass instance can equal a parent instance; if the subclass adds a field to its own \`equals\`, symmetry breaks: \`a.equals(b)\` but not \`b.equals(a)\`. \`getClass()\` avoids that, but it also rejects harmless subclasses, such as Hibernate's lazy proxies. Final classes and records avoid the dilemma.`,
      },
      {
        q: 'Is `Objects.hash(sku, qty)` a good `hashCode`?',
        a: `It is correct, readable and fine for most classes. It allocates a varargs array and boxes primitives on every call, so for a key that is hashed millions of times I would write \`31 * sku.hashCode() + qty\` by hand or use a record, whose generated \`hashCode\` needs no array.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'often paired with the `HashMap` question in recent reports',
    modules: ['m01'],
    mustInclude: 2,
  },
  {
    id: 'iq-java-03',
    cat: 'java',
    q: 'When would you combine records, a sealed interface and pattern matching?',
    answer: `I reach for the combination when a value is exactly one of a fixed set of shapes, each shape carries its own data, and many places must handle every shape. A PaySetu payment result is the textbook case: \`Captured(txnId, amount)\`, \`Declined(reason)\` or \`Pending(pollAfter)\`. Each is a record, so it is an immutable value with validation in its compact constructor. The sealed interface \`PaymentResult\` closes the set, and callers use a \`switch\` with record patterns and guards and no \`default\`:

\`\`\`java
return switch (result) {
    case Captured(var txn, var amount) -> confirm(order, txn, amount);
    case Declined(var reason) when reason.retryable() -> retryLater(order);
    case Declined(var reason) -> cancel(order, reason);
    case Pending(var pollAfter) -> schedulePoll(order, pollAfter);
};
\`\`\`

The design decision is about which axis changes. With a sealed hierarchy, adding an operation is one new method with one switch, while adding a type breaks every switch at compile time. That is what I want for a domain that changes rarely and must never be half-handled: a pending UPI payment treated as a failure invites a retry and a double charge. When new types arrive often, or other teams add them, I keep an open interface with polymorphic methods instead.

The guarantee has two limits. Exhaustiveness holds within one build: if a library adds a subtype and your code is not recompiled, the switch throws \`MatchException\`. And over JSON or Kafka the set is not closed at all, so consumers need an explicit type field and a plan for types they do not know.`,
    why: `The interviewer is checking design judgement, not syntax. A 3 describes the three features and exhaustiveness. A 4 picks a case where a missed branch costs money, explains the trade-off (easy to add operations, deliberately hard to add types) and knows where the guarantee ends: separate compilation and serialised data. The trap is adding \`default ->\` "to be safe", which turns tomorrow's compile error into a silent production bug. [Lesson 1.2](#/learn/m01/l1-2) shows the compile error.`,
    followUps: [
      {
        q: 'Why not use the visitor pattern?',
        a: `A visitor gives the same coverage check, but each operation needs a visitor interface, an \`accept\` method on every type and a class per operation, so the logic is scattered. A sealed \`switch\` keeps each operation in one readable method, the compiler still checks coverage, and record patterns take the data apart in place.`,
      },
      {
        q: 'How do you send a sealed hierarchy over Kafka safely?',
        a: `Put the type in the payload, for example with Jackson's \`@JsonTypeInfo\` and \`@JsonSubTypes\`, and version the schema. Consumers must tolerate types they do not know, by mapping them to an \`Unknown\` record through \`defaultImpl\` or routing them to a dead-letter topic. When you add a subtype, deploy the consumers before the producers.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Often',
    freqNote: 'a modern-Java favourite in 2026 question banks and Java 21+ interviews',
    modules: ['m01'],
    mustInclude: 3,
  },
  {
    id: 'iq-java-04',
    cat: 'java',
    q: 'How does `ConcurrentHashMap` differ from `Hashtable` and `Collections.synchronizedMap`?',
    answer: `All three are safe to share between threads, but they scale very differently. \`Hashtable\`, a legacy class from Java 1.0, and \`Collections.synchronizedMap\` guard every method with one lock, so 200 request threads touching the map queue on a single monitor. Iterating them still needs a manual \`synchronized (map)\` block, or another thread's write can make the iterator throw \`ConcurrentModificationException\`.

\`ConcurrentHashMap\`, rewritten in JDK 8, has no global lock. Reads take no lock at all. A write into an empty bin is a compare-and-set, and a write into a busy bin locks only that bin's first node, so threads updating different SKUs rarely contend. A resize is shared: threads that arrive during it help move bins. Its iterators are weakly consistent: they never throw, and they may or may not show changes made while they run.

The part interviewers probe is atomicity. Each method is atomic, but a \`get\` followed by a \`put\` is a race, so I use \`merge\`, \`compute\` or \`computeIfAbsent\`. \`reserved.merge("PNQ-BANER", qty, Integer::sum)\` counts reservations per store correctly from any number of threads. Two cautions: keep the function passed to \`compute\` short and free of I/O, because it runs while the bin is locked, and treat \`size()\` as an estimate while writes are running.`,
    why: `The question checks lock granularity and atomic compound operations, not "it is thread-safe". A 3 mentions segments or bucket locks. A 4 describes the JDK 8 design (lock-free reads, compare-and-set on empty bins, per-bin locks), replaces check-then-put with \`merge\` or \`compute\`, and knows the function runs under the bin lock. The trap is describing Java 7's 16 segments as the current design.`,
    followUps: [
      {
        q: 'Why does `ConcurrentHashMap` reject `null` keys and values?',
        a: `So that \`null\` from \`get\` always means "absent". In a single-threaded \`HashMap\` you can tell the cases apart with \`containsKey\`, but in a concurrent map another thread can change the entry between the two calls, so the second answer proves nothing. Banning \`null\` keeps every single call unambiguous.`,
      },
      {
        q: 'Would you use a `ConcurrentHashMap` as a cache?',
        a: `Only for small, bounded data, such as a lookup table loaded at start-up. It has no size limit, no expiry and no eviction, so a cache of product prices grows until the heap is full. For a local cache I use Caffeine: bounded size, expiry, statistics and an eviction policy that beats plain LRU.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Trade-off',
    freq: 'Very often',
    freqNote: 'frequent follow-up to `HashMap` in recent SDE-2 interview reports',
    modules: ['m01'],
  },
  {
    id: 'iq-java-05',
    cat: 'java',
    q: '`ArrayList`, `LinkedList` or `ArrayDeque`: which do you use, and why?',
    answer: `I default to \`ArrayList\`, use \`ArrayDeque\` for stacks and queues, and almost never use \`LinkedList\`.

\`ArrayList\` is a resizable array: \`get(i)\` is O(1), appending is amortised O(1) because the array grows by half its size when full, and inserting or removing in the middle is O(n) because later elements shift. That shift is one \`System.arraycopy\` over contiguous memory, which CPUs do very fast.

\`LinkedList\` is a doubly linked list. Adding or removing is O(1) only once you hold the node, for example through an iterator; reaching the position is O(n). Each element costs a separate node object of about 24 bytes, and walking the list chases pointers across the heap, so in practice it usually loses to \`ArrayList\` even for insertions in the middle. It also implements \`Deque\`, but \`ArrayDeque\` does that job better: a circular array with amortised O(1) at both ends and no node per element. \`ArrayDeque\` rejects \`null\`, which is a feature, because \`poll()\` uses \`null\` to mean "empty".

At Rasoi Rush a basket's lines are an \`ArrayList\`, copied with \`List.copyOf\` inside the record; the queue of orders waiting for a picker in one thread is an \`ArrayDeque\`; and if several threads share that queue, it becomes a \`BlockingQueue\` such as \`ArrayBlockingQueue\`.`,
    why: `Interviewers want costs tied to memory layout, not a memorised table. A 3 says "\`ArrayList\` for reads, \`LinkedList\` for inserts". A 4 explains why that rule fails in practice (reaching the position is O(n), node overhead, cache locality) and names \`ArrayDeque\` as the stack and the queue. The trap is claiming that inserting into the middle of a \`LinkedList\` is O(1) without saying you need the node first.`,
    followUps: [
      {
        q: 'How does `ArrayList` grow, and when would you pre-size it?',
        a: `It starts without a backing array, allocates 10 slots on the first \`add\`, and grows to about 1.5 times its capacity when full, copying the elements each time. When you know the size, such as mapping 500 rows from a query, \`new ArrayList<>(500)\` avoids the intermediate copies; \`trimToSize()\` releases the slack in long-lived lists.`,
      },
      {
        q: 'Why is `java.util.Stack` discouraged?',
        a: `\`Stack\` extends \`Vector\`, so every call is synchronised even in one thread, and it inherits list methods that let callers insert into the middle of a stack. \`ArrayDeque\` with \`push\`, \`pop\` and \`peek\` is faster and has a narrower interface; the \`Stack\` Javadoc itself recommends a \`Deque\`.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Trade-off',
    freq: 'Very often',
    freqNote: 'classic collections question in screens and online tests',
    modules: ['m01'],
  },
  {
    id: 'iq-java-06',
    cat: 'java',
    q: 'Why do you get `ConcurrentModificationException`, and how do you remove items while iterating?',
    answer: `\`ArrayList\`, \`HashMap\` and most non-concurrent collections have fail-fast iterators. The collection counts structural changes in a \`modCount\` field; the iterator records the count when it starts and checks it on every \`next()\`. If the collection changed by any route other than the iterator itself, \`next()\` throws \`ConcurrentModificationException\`.

Despite the name, the usual cause is a single thread: a for-each loop that calls \`list.remove(line)\` on the list it is walking. The check is best effort, which makes it nastier. Removing the second-to-last element ends the loop without any exception, because \`hasNext()\` compares the cursor with the shrunken size, so the last element is silently skipped.

The fixes, in the order I reach for them: \`lines.removeIf(l -> l.qty() == 0)\`, which is clear and makes one pass; an explicit \`Iterator\` with \`it.remove()\` when the decision needs more code; or a new list built with a stream filter, which suits immutable data. For maps, \`map.entrySet().removeIf(...)\` or \`map.values().removeIf(...)\` work the same way.

The concurrent collections behave differently. \`ConcurrentHashMap\` iterators are weakly consistent and never throw, and \`CopyOnWriteArrayList\` iterates over a snapshot. Neither makes a check-then-act sequence atomic. The exception is a debugging aid, never a thread-safety guarantee.`,
    why: `The interviewer checks that you know the mechanism (\`modCount\`) and that this is a single-threaded bug far more often than a threading one. A 3 names \`Iterator.remove()\`. A 4 adds \`removeIf\`, the silent skip when the second-to-last element is removed, and the weakly consistent and snapshot iterators of the concurrent collections. The trap is calling \`CopyOnWriteArrayList\` "fail-safe" and therefore safe for compound updates.`,
    followUps: [
      {
        q: 'Is "fail-safe iterator" an official term?',
        a: `No. The JDK documentation says *weakly consistent* for \`ConcurrentHashMap\` and the other concurrent collections, and *snapshot* for \`CopyOnWriteArrayList\`. Using those names, and saying what each guarantees, sounds more precise than the "fail-safe" label that many question banks use.`,
      },
      {
        q: 'When is `CopyOnWriteArrayList` the right choice?',
        a: `When reads vastly outnumber writes and the list is small, such as event listeners or feature flags read on every request. Every write copies the whole array, so it is a poor choice for anything updated per request, and a large list makes each write expensive.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Debugging',
    freq: 'Often',
    freqNote: 'common in online tests and code-reading rounds',
    modules: ['m01'],
  },
  {
    id: 'iq-java-07',
    cat: 'java',
    q: 'Implement an LRU cache in Java. How would you make it thread-safe, and would you ship it?',
    answer: `The short version uses \`LinkedHashMap\` in access order, which moves an entry to the end on every \`get\` or \`put\`, plus its \`removeEldestEntry\` hook, which runs after each insertion:

\`\`\`java
final class LruCache<K, V> extends LinkedHashMap<K, V> {
    private final int maxEntries;
    LruCache(int maxEntries) {
        super(16, 0.75f, true);              // true = access order, not insertion order
        this.maxEntries = maxEntries;
    }
    @Override protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {
        return size() > maxEntries;          // evict after the put that overflows
    }
}
\`\`\`

With a capacity of 2, putting milk and paneer, reading milk and then putting bread evicts paneer. Both operations stay O(1).

If the interviewer rules out \`LinkedHashMap\`, I build the same two structures by hand: a \`HashMap<K, Node>\` for lookup and a doubly linked list with sentinel head and tail nodes for recency. \`get\` unlinks the node and relinks it at the head; \`put\` inserts at the head and, over capacity, removes \`tail.prev\` from both the list and the map.

Thread safety is the interesting part. In an access-ordered map a \`get\` is a write, because it relinks the entry, so readers must take the same lock as writers, and a read-write lock buys nothing. I would guard both methods with one lock and accept the contention.

In a real service I would ship neither. Caffeine gives a bounded, concurrent cache with expiry, statistics and an eviction policy that beats plain LRU on real traffic, so the hand-written version stays an interview exercise.`,
    why: `This tests data-structure fluency first and judgement second. A 3 produces the \`LinkedHashMap\` version. A 4 explains access order, writes the two-structure version on request, sees that \`get\` mutates the map so a read lock is wrong, and says what they would use in production. The trap is forgetting \`accessOrder = true\`, which silently gives you a FIFO cache instead of LRU.`,
    followUps: [
      {
        q: 'Why does iterating an access-ordered `LinkedHashMap` while calling `get` throw?',
        a: `Because \`get\` moves the entry to the end of the linked list, which counts as a structural modification. The iterator sees \`modCount\` change and throws \`ConcurrentModificationException\`. Iterate over \`entrySet()\` and read \`entry.getValue()\`, which does not count as an access, or iterate over a copy of the keys.`,
      },
      {
        q: 'How would you expire entries after 10 minutes?',
        a: `Store the write time with each value, treat old entries as misses in \`get\` and remove them, and run a periodic sweep so unread entries do not pile up. Hand-written caches grow bugs exactly here, so this is where I switch to Caffeine's \`expireAfterWrite(Duration.ofMinutes(10))\`.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Coding',
    freq: 'Often',
    freqNote: 'popular machine-coding prompt (LeetCode 146 style) in product-company rounds',
    modules: ['m01', 'm07'],
  },
  {
    id: 'iq-java-08',
    cat: 'java',
    q: 'How do `TreeMap`, `Comparable` and `Comparator` work together, and what does "consistent with equals" mean?',
    answer: `A \`TreeMap\` is a red-black tree: \`get\`, \`put\` and \`remove\` cost O(log n), and the keys stay sorted, which buys navigation methods a \`HashMap\` cannot offer. At Rasoi Rush a \`TreeMap<LocalTime, Slot>\` answers "first delivery slot from 18:40" with \`ceilingEntry(LocalTime.of(18, 40))\`, and \`headMap\` or \`subMap\` return range views.

The order comes from one of two places. \`Comparable\` is the type's own natural order, one \`compareTo\` written into the class, as in \`String\` or \`LocalTime\`. A \`Comparator\` is an external order passed to the constructor, so one type can be sorted many ways. I build comparators with \`Comparator.comparing(Product::price).thenComparing(Product::sku)\` rather than hand-written subtraction, which overflows for large \`int\` values.

The subtle part is that a \`TreeMap\` never calls \`equals\`. Two keys are the same key when \`compare\` returns 0. "Consistent with equals" means \`compare\` returns 0 exactly when \`equals\` returns \`true\`. Break that and the map silently merges keys: with a comparator on price alone, putting two different ₹45.00 products leaves one entry, holding the first key and the second value. \`BigDecimal\` itself is inconsistent with equals: a \`TreeSet\` treats \`30.0\` and \`30.00\` as one element, while a \`HashSet\` keeps both. So I always end a comparator with a unique tie-breaker, such as the SKU.`,
    why: `The interviewer wants more than "Comparable is internal, Comparator is external". A 4 knows that sorted collections decide equality with \`compare\`, shows the merged-keys bug and the \`BigDecimal\` scale example, and chains \`thenComparing\` with a unique tie-breaker. The trap is the subtraction comparator \`(a, b) -> a - b\`: comparing \`Integer.MIN_VALUE\` with 1 overflows to a large positive number and sorts the wrong way.`,
    followUps: [
      {
        q: 'Why does `Comparator.comparing(p -> p.price()).reversed()` not compile?',
        a: `Type inference cannot see through the chained call: when \`reversed()\` is applied, the lambda's parameter is inferred as \`Object\`, so \`p.price()\` does not exist. Use a method reference, \`Comparator.comparing(Product::price).reversed()\`, or give the lambda an explicit type, \`(Product p) -> p.price()\`.`,
      },
      {
        q: '`TreeMap` or a sorted `ArrayList`?',
        a: `A \`TreeMap\` when entries change often and you need ordered lookups or ranges along the way. For data built once and read many times, such as a day's slot table, a sorted array or list searched with \`Collections.binarySearch\` uses far less memory and scans faster, because there is no node per entry.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'Comparable versus Comparator recurs in screens; `TreeMap` follow-ups are common',
    modules: ['m01'],
  },
  {
    id: 'iq-java-09',
    cat: 'java',
    q: 'What are sequenced collections in Java 21, and what problem do they solve?',
    answer: `Sequenced collections (JEP 431, final in Java 21) give every collection with a defined encounter order one common API for both ends. Before 21, "get the last element" was different everywhere: \`list.get(list.size() - 1)\`, \`deque.getLast()\`, \`sortedSet.last()\`, a full iteration for a \`LinkedHashSet\`, and no direct way at all for a \`LinkedHashMap\`.

Three interfaces were added. \`SequencedCollection\` has \`getFirst\`, \`getLast\`, \`addFirst\`, \`addLast\`, \`removeFirst\`, \`removeLast\` and \`reversed()\`. \`SequencedSet\` refines it for sets. \`SequencedMap\` adds \`firstEntry\`, \`lastEntry\`, \`pollFirstEntry\`, \`pollLastEntry\`, \`putFirst\`, \`putLast\` and sequenced views of keys, values and entries. They were fitted into the existing hierarchy: \`List\` and \`Deque\` extend \`SequencedCollection\`, \`SortedSet\` extends \`SequencedSet\`, \`SortedMap\` extends \`SequencedMap\`, and \`LinkedHashSet\` and \`LinkedHashMap\` implement them. \`HashMap\` and \`HashSet\` do not, because they have no order.

\`reversed()\` returns a view, not a copy: calling \`addFirst\` on the reversed view of an \`ArrayList\` appends to the original. Two behaviours to remember: \`getFirst()\` on an empty list throws \`NoSuchElementException\`, and \`addFirst\` on a \`TreeSet\` throws \`UnsupportedOperationException\`, because the comparator decides where elements go.

In practice I type a parameter as \`SequencedCollection<OrderEvent>\` when a method needs "the latest status" and should accept a list or a deque.`,
    why: `This checks whether you keep up with the platform and know what an API guarantees. A 3 lists \`getFirst\` and \`getLast\`. A 4 explains which types gained the interfaces and why \`HashMap\` did not, that \`reversed()\` is a live view, and the \`UnsupportedOperationException\` on sorted sets. The trap is assuming \`getFirst()\` returns \`null\` on an empty collection: it throws.`,
    followUps: [
      {
        q: 'Can adding sequenced collections break existing code?',
        a: `Rarely, but yes. A class that implements \`List\` and already declared a \`getFirst()\` or \`reversed()\` method with a different return type no longer compiles against JDK 21. Code that only uses collections is unaffected, so scan your own collection classes, and libraries that ship them, before the upgrade.`,
      },
      {
        q: 'How do you get an unmodifiable sequenced view?',
        a: `Use \`Collections.unmodifiableSequencedCollection\`, \`unmodifiableSequencedSet\` or \`unmodifiableSequencedMap\`, added with JEP 431. The older \`unmodifiableList\` already returns a \`List\`, which is sequenced, but \`unmodifiableMap\` on a \`LinkedHashMap\` returns a plain \`Map\` and loses \`firstEntry()\`.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'listed as a Java 21 feature in 2026 question banks; rarely asked on its own',
    modules: ['m01'],
  },
  {
    id: 'iq-java-10',
    cat: 'java',
    q: 'A caller changed a list your method returned and corrupted your object. What is the difference between unmodifiable and immutable collections?',
    answer: `The bug usually looks like this: \`Basket\` keeps an \`ArrayList<OrderLine>\` and its getter returns it, so a caller's \`getLines().clear()\` empties the basket. Fixing it needs two different guarantees kept apart.

*Unmodifiable* means you cannot change the collection through this reference. *Immutable* means nobody can change it, and its elements are immutable too. \`Collections.unmodifiableList(lines)\` is only a read-only view: writes through the view throw, but whoever holds the original list can still change it, and the view shows those changes. \`List.copyOf(lines)\` copies into an unmodifiable list backed by nothing else, so it is immutable as long as the elements are.

The factories differ in details that bite. \`List.of\` and \`List.copyOf\` reject \`null\` elements, and even \`contains(null)\` on them throws \`NullPointerException\`. \`Stream.toList()\` is unmodifiable but allows \`null\`. \`Collectors.toList()\` promises nothing about mutability; today it returns an \`ArrayList\`. \`Arrays.asList\` is fixed-size and writes through to the array behind it.

So in \`Basket\` I copy once on the way in, \`this.lines = List.copyOf(lines)\`, or the same line in a record's compact constructor, and return the field directly, because the copy is already unmodifiable. Copying in every getter also works, but it allocates on every read.`,
    why: `The interviewer checks whether you separate a read-only view from real immutability and know where to copy. A 3 says "wrap it in \`unmodifiableList\`". A 4 explains that the view still reflects changes to the original, copies once on the way in with \`List.copyOf\`, and knows the \`null\` differences between the factories. The trap is assuming a record with a \`List\` component is immutable.`,
    followUps: [
      {
        q: 'Does `List.copyOf` always copy?',
        a: `No. If the argument is already an unmodifiable list created by \`List.of\` or \`List.copyOf\`, it returns the same instance, which is safe because nobody can change it. A copy of an \`ArrayList\` or of an \`unmodifiableList\` view always allocates a new list.`,
      },
      {
        q: 'Is a `List<Money>` made with `List.copyOf` immutable?',
        a: `Only if \`Money\` is. The list itself cannot change, but if its elements are mutable objects, a caller can still change their fields through the list. Records with immutable components, \`String\`, \`BigDecimal\` and \`Instant\` make the whole structure immutable.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'usually comes up with immutable-class questions in question banks',
    modules: ['m01'],
  },
  {
    id: 'iq-java-11',
    cat: 'java',
    q: 'Explain PECS. How would you type methods that read from one collection and write into another?',
    answer: `Generics are invariant: a \`List<Integer>\` is not a \`List<Number>\`, because if it were, you could add a \`Double\` to a list of integers through the wider type. Arrays made the opposite choice, which is why \`Object[] a = new String[1]; a[0] = 1;\` compiles and then throws \`ArrayStoreException\` at run time. Wildcards give the flexibility back without losing safety, and PECS says which one to use: Producer Extends, Consumer Super.

If a parameter only *produces* values you read, type it \`? extends T\`: you can read elements as \`T\` but cannot add anything except \`null\`. If it only *consumes* values you write, type it \`? super T\`: you can add \`T\` values, but reading gives you \`Object\`.

\`\`\`java
static BigDecimal total(Collection<? extends Priced> items) {         // producer
    return items.stream().map(Priced::price).reduce(BigDecimal.ZERO, BigDecimal::add);
}
static void copyLines(List<? extends OrderLine> src, Collection<? super OrderLine> dest) {
    dest.addAll(src);                                                  // consumer
}
\`\`\`

Now \`total\` accepts a \`List<OrderLine>\` or a \`Set<MealKit>\` when both implement \`Priced\`, and \`copyLines\` can write into a \`List<Object>\`. The JDK follows the same rule: \`Collections.copy(List<? super T> dest, List<? extends T> src)\`, and \`List.sort(Comparator<? super E>)\`, which lets one \`Comparator<Priced>\` sort lists of any priced type. I keep wildcards out of return types, because they push the awkwardness onto every caller.`,
    why: `This tests whether you can use generics, not only read them. A 3 recites PECS. A 4 explains invariance with the array counter-example, writes signatures that accept more types without casts, and knows the JDK's own examples. The trap is putting \`? extends\` on a parameter you need to add to, or returning a wildcard type that forces casts on every caller.`,
    followUps: [
      {
        q: 'What is wildcard capture?',
        a: `With a \`List<?>\` you cannot write \`list.set(i, list.get(j))\`, because the compiler cannot prove the two unknown types are the same. A private generic helper, \`<T> void swap(List<T> list, int i, int j)\`, *captures* the wildcard as \`T\`, so the public method keeps the simpler \`List<?>\` signature.`,
      },
      {
        q: 'When would you use a bounded type parameter instead of a wildcard?',
        a: `When the same type appears more than once and must match, or appears in the return type: \`<T extends Comparable<? super T>> T max(Collection<? extends T> items)\` ties the result to the element type. A wildcard fits when the type appears only once and the method does not care what it is.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'generics wildcards come up in deeper core-Java rounds',
    modules: ['m01'],
  },
  {
    id: 'iq-java-12',
    cat: 'java',
    q: 'What is type erasure, what can you not do because of it, and how do Spring and Jackson still know your generic types?',
    answer: `Generics exist for the compiler. It checks the types and then *erases* them: each type parameter becomes its bound, usually \`Object\`, and casts are inserted where values come back out. At run time a \`List<String>\` and a \`List<Integer>\` are the same \`ArrayList\` class, which kept Java 5 binary-compatible with older code.

That rules out \`new T()\`, \`T.class\`, \`new T[n]\`, \`x instanceof List<String>\`, a static field of type \`T\`, generic exception classes, and two overloads that differ only in type arguments, because both erase to the same signature. It also explains *bridge methods*. When \`Money implements Comparable<Money>\`, the class declares \`compareTo(Money)\`, but the erased interface method is \`compareTo(Object)\`, so the compiler adds a synthetic \`compareTo(Object)\` that casts and delegates. Reflection reports it with \`isBridge()\` returning \`true\`.

What erasure does not remove is the *declared* generic signature in the class file: the generic types of fields, method parameters, return types and the superclass. Frameworks read those with reflection. Spring's \`ResolvableType\` uses them to inject a \`Repository<Order>\` by its generic type. And the anonymous subclass trick, \`new ParameterizedTypeReference<List<Product>>() {}\`, works because the subclass's superclass is recorded as \`ParameterizedTypeReference<List<Product>>\`, so \`RestClient\` can tell Jackson to build a \`List<Product>\` instead of a list of maps. Jackson's own \`TypeReference\` works the same way.`,
    why: `The interviewer is probing what the compiler does versus what the JVM sees. A 3 lists what you cannot do. A 4 explains bridge methods and why super type tokens work: declared signatures survive erasure, object instances carry no type arguments. The trap is saying generic types are completely gone at run time, which leaves Spring's generic injection and \`ParameterizedTypeReference\` impossible to explain.`,
    followUps: [
      {
        q: 'What is heap pollution?',
        a: `A variable of a parameterised type that points at an object of another parameterisation, usually through raw types or unchecked casts. \`List raw = skus; raw.add(42);\` compiles with only a warning, and the \`ClassCastException\` appears later, where a \`String\` is read, far from the cause. Treat unchecked warnings as build errors.`,
      },
      {
        q: 'Why does `@SafeVarargs` exist?',
        a: `A generic varargs parameter such as \`List<T>...\` is really an array of an erased type, so the compiler warns about possible heap pollution at every call site. \`@SafeVarargs\` on a \`static\`, \`final\` or \`private\` method, or a constructor, promises that the method neither stores into nor exposes that array, which silences the warning for callers.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'asked in deeper Java rounds and Spring internals discussions',
    modules: ['m01', 'm10'],
  },
  {
    id: 'iq-java-13',
    cat: 'java',
    q: 'Find the top 3 SKUs by units sold from a list of order lines. What is the complexity?',
    answer: `I split it into two steps: total the units per SKU, then pick the top three. With streams:

\`\`\`java
List<String> top = lines.stream()
    .collect(groupingBy(OrderLine::sku, summingInt(OrderLine::qty)))
    .entrySet().stream()
    .sorted(Map.Entry.<String, Integer>comparingByValue().reversed()
            .thenComparing(Map.Entry.comparingByKey()))
    .limit(3)
    .map(Map.Entry::getKey)
    .toList();
\`\`\`

The grouping pass is O(n) for n lines, and sorting the m distinct SKUs is O(m log m). The explicit tie-breaker on the SKU matters: without it, two SKUs with equal totals can come out in either order, and a test or a cached response flips between runs.

If m is large, say every SKU across all dark stores, I would not sort them all. A min-heap of size k keeps the best k seen so far: offer each entry and \`poll()\` whenever the heap grows past k. That is O(m log k) time and O(k) extra space, effectively linear for k = 3, and a \`PriorityQueue\` with the ascending comparator does it in a few lines.

In production the better answer often comes first: if the lines live in PostgreSQL, \`SELECT sku, sum(qty) FROM order_line GROUP BY sku ORDER BY sum(qty) DESC, sku LIMIT 3\` aggregates next to the data instead of shipping every row into the heap. I would say that before writing any Java.`,
    why: `Interviewers use this to see clean stream code, correct complexity and judgement. A 3 produces a working pipeline. A 4 states O(n + m log m), offers the size-k heap for O(m log k), adds a deterministic tie-breaker, and points out that the database should aggregate when the data is there. The trap is the inference around \`comparingByValue().reversed()\`, which needs explicit type arguments to compile.`,
    followUps: [
      {
        q: 'Why a min-heap and not a max-heap for the top k?',
        a: `The heap holds the current best k, and you need fast access to the weakest of them to decide whether a new entry beats it. A min-heap keeps that weakest entry at the root, so each step is one comparison and at most one O(log k) adjustment. A max-heap of all m entries works too, but costs O(m) space.`,
      },
      {
        q: 'What changes if the order lines arrive as an endless Kafka stream?',
        a: `You cannot sort an unbounded stream, so you keep running totals per SKU, usually per time window such as the last hour, and update a small top-k structure as totals change. At scale that is a job for a stream processor such as Kafka Streams, with the window and the handling of late events defined explicitly.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Coding',
    freq: 'Often',
    freqNote: 'top-k with streams or a heap is a common coding-round task',
    modules: ['m01'],
  },
  {
    id: 'iq-java-14',
    cat: 'java',
    q: 'What does `Integer a = 128, b = 128; a == b` give, and which other autoboxing traps have you seen?',
    answer: `It gives \`false\`, while the same code with 127 gives \`true\`. Autoboxing calls \`Integer.valueOf\`, which returns cached instances for -128 to 127, and \`==\` on two \`Integer\` objects compares references, not values. So a comparison of boxed values passes in tests with small numbers and fails in production with large ones. Compare with \`equals\`, or unbox to \`int\` first.

Three more traps I look for in code review:

1. Unboxing \`null\`. \`int qty = stock.get(sku)\` throws \`NullPointerException\` when the SKU is missing. A sneakier form is \`Integer q = known ? stock.get(sku) : 0;\`: because one branch is an \`int\`, the whole conditional is an \`int\`, so the \`null\` from the map is unboxed and throws. Since JDK 15 the message names the culprit by default, "because the return value of \`Map.get(Object)\` is null", which saves time in logs.
2. Mismatched wrapper types. \`Map<Long, Order> byId\` queried with \`byId.get(42)\` returns \`null\` even when order 42 exists, because \`42\` boxes to an \`Integer\`, and a \`Long\` never equals an \`Integer\`. Write \`42L\`.
3. Overloads. On a \`List<Integer>\`, \`remove(1)\` removes the element at index 1, not the value 1; write \`remove(Integer.valueOf(1))\`.

Boxing also costs memory: every \`Integer\` outside the cache is a separate 16-byte object, which adds up in large maps.`,
    why: `The question checks reference versus value equality and attention to detail in review. A 3 explains the cache. A 4 knows that -128 to 127 is only the guaranteed minimum (the upper bound can be raised with a JVM flag), and spots the conditional-expression NPE and the \`Long\` key that never matches. The trap is treating the cache as something equality can rely on.`,
    followUps: [
      {
        q: 'Are `Long` and the other wrappers cached the same way?',
        a: `\`Long.valueOf\`, \`Short.valueOf\` and \`Byte.valueOf\` also cache -128 to 127, \`Character\` caches 0 to 127, and \`Boolean.valueOf\` returns two shared constants. Only \`Integer\`'s upper bound can be raised, with \`-XX:AutoBoxCacheMax\`. None of this makes \`==\` a correct way to compare values.`,
      },
      {
        q: 'How do you avoid boxing in a hot path?',
        a: `Use primitive streams (\`mapToInt(...).sum()\`), primitive functional interfaces such as \`IntPredicate\` and \`ToLongFunction\`, arrays, or a primitive-collection library for very large maps. Measure first with a profiler or JMH: in most request-handling code the boxing cost is noise next to the I/O.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Debugging',
    freq: 'Often',
    freqNote: 'output-prediction staple of online tests and screens',
    modules: ['m01'],
  },
  {
    id: 'iq-java-15',
    cat: 'java',
    q: 'Why is `String` immutable, how does the string pool work, and when do you need `StringBuilder`?',
    answer: `\`String\` is a \`final\` class whose characters sit in a private array that no method changes; every "modification" returns a new string. That one decision pays off several ways. Strings can be shared safely between threads and between unrelated code, which is what makes a pool possible. The hash code is cached after the first call, so strings make cheap, stable \`HashMap\` keys. And a validated value, such as a file path or a JDBC URL, cannot be changed by someone else after the check.

The pool holds one instance per distinct literal. \`"RR-SKU-0042" == "RR-SKU-0042"\` is \`true\` because both literals are the same pooled object, and compile-time constants such as \`"RR-" + "SKU"\` are folded into it as well. \`new String("RR-SKU-0042")\` always creates a new object, and strings built at run time are not pooled unless you call \`intern()\`. Since JDK 7 the pool lives in the ordinary heap. None of this changes the rule: compare strings with \`equals\`, never \`==\`.

Since JDK 9, *compact strings* store Latin-1 text in one byte per character, which halves the memory of most SKUs, identifiers and JSON keys.

For building strings, \`a + b + c\` in one expression is fine: since JDK 9 it compiles to an \`invokedynamic\` call that sizes the result once. Inside a loop, \`csv += line\` copies the whole string each time, O(n²) for a 10,000-line export, so I use one \`StringBuilder\`.`,
    why: `Interviewers expect reasons, not "for security". A 3 names immutability and the pool. A 4 connects immutability to the cached hash code and thread safety, knows the pool has been in the heap since JDK 7, separates compile-time constants from run-time concatenation, and knows when \`+\` is fine. The trap is recommending \`StringBuffer\`: it is the synchronised legacy class and almost never needed.`,
    followUps: [
      {
        q: 'Should you call `intern()` to save memory?',
        a: `Rarely. The pool is a hash table inside the JVM, so interning millions of distinct strings costs CPU and memory of its own. For many duplicate values from parsing, a small map used as a deduplication cache, or the JVM's \`-XX:+UseStringDeduplication\`, which shares the backing arrays of equal strings, is the safer tool.`,
      },
      {
        q: 'Why are passwords often kept in a `char[]` rather than a `String`?',
        a: `A \`String\` cannot be wiped: it stays in memory until the garbage collector reclaims it and can appear in a heap dump. A \`char[]\` can be overwritten with zeros right after use, which is why \`Console.readPassword\` returns one. In services the bigger rules are never logging secrets and treating heap dumps as sensitive.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'long-running screen favourite that still appears in 2026 interview reports',
    modules: ['m01'],
  },
  {
    id: 'iq-java-16',
    cat: 'java',
    q: 'Design an immutable value object for money at Rasoi Rush. What makes a class truly immutable?',
    answer: `I would make it a record and put every rule in the compact constructor, so an invalid \`Money\` cannot exist:

\`\`\`java
public record Money(BigDecimal rupees) {
    public static final Money ZERO = new Money(BigDecimal.ZERO);
    public Money {
        Objects.requireNonNull(rupees, "rupees");
        if (rupees.signum() < 0) throw new IllegalArgumentException("negative amount: " + rupees);
        rupees = rupees.setScale(2, RoundingMode.HALF_EVEN);
    }
    public Money plus(Money other) { return new Money(rupees.add(other.rupees)); }
    public Money times(int qty) { return new Money(rupees.multiply(BigDecimal.valueOf(qty))); }
}
\`\`\`

The rules hold for a record or a hand-written class. The class cannot be subclassed. Every field is \`private final\`. There are no setters, and "changes" such as \`plus\` return a new object. The constructor validates its input. Mutable inputs are copied on the way in and never handed out, so a \`List\` component gets \`List.copyOf\`. And \`this\` must not escape from the constructor, for example by registering a listener.

Normalising the scale in the constructor does more than tidy the output. \`BigDecimal.equals\` compares scale, so \`30.0\` and \`30.00\` are unequal; because every \`Money\` has scale 2, the record's generated \`equals\` and \`hashCode\` agree with numeric equality, and \`Money\` works as a map key.

What immutability buys: a \`Money\` can be shared across request threads without locks, because final fields are safely published when the constructor finishes; it can be cached and used as a key; and nobody downstream needs defensive copies. Jackson 3 builds records through the canonical constructor, so the same validation also runs on every JSON request body.`,
    why: `This is design shown in code. A 3 lists final fields and no setters. A 4 adds defensive copies, validation in one place and the \`this\`-escape rule, and explains why normalising the \`BigDecimal\` scale makes \`equals\` safe. The trap is "make the fields final" on its own: a final reference to a mutable \`List\` or \`Date\` is still mutable state. [Lesson 1.2](#/learn/m01/l1-2) builds the same record.`,
    followUps: [
      {
        q: 'Why not use `double`, or `long` paise, for the amount?',
        a: `\`double\` cannot represent most decimal fractions: ₹0.10 added ten times gives 0.9999999999999999, not 1.00. \`long\` paise are exact and fast and make a good storage format, but then every rate and percentage needs explicit integer rounding. \`BigDecimal\` with scale 2 keeps the arithmetic readable.`,
      },
      {
        q: 'How do you change one field of an immutable record?',
        a: `Write a *wither* that returns a copy, such as \`OrderLine withQty(int qty) { return new OrderLine(sku, qty, price); }\`. The canonical constructor runs again, so the new value is validated too. Java 25 has no built-in syntax for this, so a record with many components may justify a small builder.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Coding',
    freq: 'Often',
    freqNote: '"How do you create an immutable class?" recurs in recent interview reports',
    modules: ['m01'],
  },
  {
    id: 'iq-java-17',
    cat: 'java',
    q: 'What does the compiler generate for a record, and when should you not use one?',
    answer: `For \`record OrderLine(String sku, int qty, BigDecimal price) {}\` the compiler generates a \`private final\` field per component, a canonical constructor taking all three, public accessors named \`sku()\`, \`qty()\` and \`price()\` with no \`get\` prefix, and \`equals\`, \`hashCode\` and \`toString\` built from all components. The class is implicitly \`final\` and extends \`java.lang.Record\`. You may add static fields, static and instance methods, nested types, interfaces and a compact constructor for validation, but no extra instance fields and no superclass.

Three details matter in production. Equality compares each component with \`Objects.equals\`, so an array component is compared by reference: two \`Batch(String[] skus)\` records holding the same SKUs are not equal, which is why I use a \`List\` instead. The generated \`toString\` prints every component, so a record holding a customer's phone number or a PaySetu token leaks it into any log line that prints the record; override \`toString\` or keep secrets out of records that get logged. And the accessors are public API: renaming a component breaks every caller and every JSON consumer.

I use records for DTOs, events, value objects, map keys, \`@ConfigurationProperties\` and query projections. I avoid them for JPA entities, which need a no-argument constructor, mutable state and proxy subclasses, and for types whose internal representation I want to hide or change later.`,
    why: `The interviewer checks that you know records beyond "less boilerplate". A 3 lists the generated members. A 4 names the array-equality trap, the \`toString\` leak and the JPA limitation with its reason. The trap is calling records fully immutable: they are shallowly immutable, so mutable components still need copying in the compact constructor.`,
    followUps: [
      {
        q: 'Can a record override its accessors or `equals`?',
        a: `Yes. An explicit accessor must be \`public\` and return the component's type, for example to return a defensive copy, and \`equals\`, \`hashCode\` and \`toString\` can be overridden. Be careful: record patterns take a record apart through its accessors, and an \`equals\` that disagrees with the components surprises every reader.`,
      },
      {
        q: 'Can a record be a JPA `@Embeddable`?',
        a: `Yes. Since Jakarta Persistence 3.2 a record can be an embeddable, so a \`Money(amount, currency)\` value maps to columns of the owning table and stays immutable. The entity itself still cannot be a record, because Hibernate needs to create, change and proxy it.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'a staple of the Java 16+ topics in 2026 question banks',
    modules: ['m01', 'm04', 'm06'],
  },
  {
    id: 'iq-java-18',
    cat: 'java',
    q: 'How do guards, dominance, `null` and exhaustiveness work in a pattern-matching `switch`?',
    answer: `Cases are tried from top to bottom, and four rules decide what compiles and what happens at run time.

*Guards.* \`case OutForDelivery(var id, var rider, var eta) when eta.toMinutes() > 20\` matches only when the pattern matches and the condition is true. A guarded case never counts towards exhaustiveness, because the compiler cannot evaluate the condition, so an unguarded case for the same type must follow it.

*Dominance.* A case that can never match, because an earlier case already covers it, is a compile error. An unguarded \`case OutForDelivery o\` placed before the guarded one dominates it, so order cases from most to least specific.

*\`null\`.* A \`switch\` on a \`null\` selector throws \`NullPointerException\`, whatever its cases, unless it has an explicit \`case null\`, which can be combined as \`case null, default ->\`. Old code that expected \`default\` to absorb \`null\` was always wrong.

*Exhaustiveness.* Switch expressions, and any switch that uses patterns, must cover every possible value. For a sealed interface the compiler checks every permitted subtype, recursively through nested record patterns, so \`case Delivered(var id, _)\` covers all of \`Delivered\`. If a subtype the compiled code never saw appears at run time, because a library was rebuilt separately, the switch throws \`MatchException\` rather than doing nothing.

The unnamed pattern \`_\`, final since Java 22, marks components you do not need and keeps long patterns readable.`,
    why: `This separates people who have used pattern matching from people who have read about it. A 3 explains guards and exhaustiveness. A 4 knows that guarded cases do not count towards exhaustiveness, that a \`null\` selector still throws without \`case null\`, and what \`MatchException\` signals. The trap is thinking reading order is the only rule: the compiler also rejects dominated cases.`,
    followUps: [
      {
        q: 'Does an old-style `switch` statement over an enum have to be exhaustive?',
        a: `No. A classic \`switch\` statement with only constant labels may leave values unhandled, for compatibility. Switch expressions, and statements that use patterns or \`case null\`, must be exhaustive. That is a reason to prefer the expression form: the compiler tells you when a new enum constant or subtype arrives.`,
      },
      {
        q: 'How does pattern matching for `instanceof` change a typical `equals`?',
        a: `\`return o instanceof Sku other && code.equals(other.code);\` replaces the check, the cast and the extra variable. The binding \`other\` exists only where the match is known to have succeeded, so the compiler rejects any use of it on a path where the test may have failed. It is final since Java 16.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'more likely with teams already on Java 21 or 25, often as code reading',
    modules: ['m01'],
  },
  {
    id: 'iq-java-19',
    cat: 'java',
    q: 'Interface or abstract class in modern Java: how do you choose?',
    answer: `I start with an interface and reach for an abstract class only when subclasses must share state.

An interface defines what a type can do, and a class can implement many, so \`PaySetuClient\` can be both a \`PaymentGateway\` and \`AutoCloseable\`. Since Java 8 interfaces can carry \`default\` and \`static\` methods, since Java 9 \`private\` helper methods, and since Java 17 they can be \`sealed\` to close the set of implementations. What they cannot hold is instance state or a constructor.

An abstract class can hold fields, constructors and \`protected\` members, and enforce invariants in its constructor, but a class can extend only one. I use one for a template method with shared state, for example an \`AbstractNotifier\` that owns retry counters and calls an abstract \`send()\` implemented by the SMS and push subclasses.

Default methods bring a resolution rule worth knowing. If two interfaces supply the same default method, a method declared in the class or a superclass wins; otherwise the more specific interface wins; if neither applies, the class must override the method, and it may delegate with \`Sms.super.describe()\`.

In Spring Boot I no longer add interfaces only for proxies: Boot creates CGLIB subclass proxies by default, so \`@Transactional\` works on a plain class, as long as the class and the method are not \`final\`. I add an interface when there are genuinely several implementations or a module boundary to protect.`,
    why: `The interviewer checks that your answer is current. A 3 gives the Java 7 table (state, constructors, multiple inheritance). A 4 adds default, private and sealed interfaces and the diamond resolution rule, and ties the choice to real design and to how Spring creates proxies. The trap is "interfaces cannot have method bodies", which has been false since Java 8.`,
    followUps: [
      {
        q: 'Why were default methods added to Java?',
        a: `To evolve interfaces without breaking every implementation. Java 8 needed \`forEach\`, \`stream()\` and \`removeIf\` on the collection interfaces; as abstract methods they would have broken every collection class ever written. A default method gives existing implementations a body for free while letting them override it.`,
      },
      {
        q: 'Can an interface have a constructor or fields?',
        a: `No constructors and no instance fields. Any field declared in an interface is implicitly \`public static final\`, a constant. If implementations need shared state set up at construction, that points to an abstract class or, often better, composition: inject a collaborator that owns the state.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Trade-off',
    freq: 'Very often',
    freqNote: 'OOP staple of screens; expect default-method follow-ups',
    modules: ['m01', 'm02'],
  },
  {
    id: 'iq-java-20',
    cat: 'java',
    q: 'Predict the output of a stream that logs inside `filter` and `map` and ends with `findFirst()`. What does it tell you about how streams run?',
    answer: `Given this pipeline:

\`\`\`java
var first = Stream.of("RR-SKU-0042", "RR-SKU-0107", "RR-SKU-0230")
    .filter(s -> { System.out.println("filter " + s); return s.endsWith("7"); })
    .map(s -> { System.out.println("map " + s); return s.toLowerCase(); })
    .findFirst();
\`\`\`

it prints three lines, \`filter RR-SKU-0042\`, \`filter RR-SKU-0107\` and \`map RR-SKU-0107\`, and nothing about the third SKU.

Two rules explain it. Intermediate operations are lazy: \`filter\` and \`map\` only build the pipeline, and nothing runs until the terminal operation asks for elements. And elements travel through the whole pipeline one at a time, not stage by stage: the first SKU is filtered out, the second passes and goes straight into \`map\`, and \`findFirst\` short-circuits. It has its answer, so the source is never asked for the third element.

Stateful operations change the picture. \`sorted()\` must see every element before it can emit the first, so it acts as a barrier, and \`distinct()\` remembers everything it has seen.

The practical consequence is that side effects inside intermediate operations are unreliable. Since JDK 9, \`List.of(1, 2, 3).stream().peek(System.out::println).count()\` prints nothing at all, because the size is known and the pipeline is skipped. So \`peek\` is for debugging, and real work belongs in the terminal operation or a collector. A stream can also be consumed only once; a second terminal operation throws \`IllegalStateException\`.`,
    why: `The question checks whether you understand pull-based, element-by-element evaluation. A 3 says "streams are lazy". A 4 predicts the exact output, explains short-circuiting and stateful barriers, and knows \`count()\` can skip the pipeline, so side effects in \`peek\` or \`map\` are not guaranteed. The trap is predicting all the filter lines first and then all the map lines, as if each stage ran over the whole list.`,
    followUps: [
      {
        q: 'What changes if you add `.peek(...)` and `.sorted()` before the `filter`?',
        a: `\`sorted()\` is a barrier: it pulls all three SKUs from the source and sorts them before \`filter\` sees any, so the \`peek\` prints all three first. The \`filter\` and \`map\` lines stay the same here, because the input is already sorted and \`findFirst\` still stops at the first match. On an infinite stream, the sort never finishes.`,
      },
      {
        q: 'Is `peek` safe for logging in production?',
        a: `It is meant for debugging. Because the library may skip work it can prove unnecessary, a \`peek\` can run fewer times than you expect, and on a parallel stream in any order. When the log line matters, log inside the terminal operation or log the result.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Often',
    freqNote: 'stream laziness is a common code-reading question in Java 8+ rounds',
    modules: ['m01'],
  },
  {
    id: 'iq-java-21',
    cat: 'java',
    q: 'Group order lines by store and total the revenue with `BigDecimal`. What can go wrong with `groupingBy` and `toMap`?',
    answer: `I use \`groupingBy\` with a downstream collector, and I say which map type I want:

\`\`\`java
Map<String, BigDecimal> revenue = lines.stream()
    .collect(Collectors.groupingBy(
        Line::store,
        TreeMap::new,                                  // sorted keys, stable output
        Collectors.reducing(BigDecimal.ZERO, Line::amount, BigDecimal::add)));

Map<String, Integer> units = lines.stream()
    .collect(Collectors.toMap(Line::sku, Line::qty, Integer::sum));   // merge duplicates
\`\`\`

\`groupingBy(classifier)\` alone gives a \`HashMap\` of lists. The three-argument form takes a map factory and a downstream collector; \`TreeMap::new\` sorts the output, so a report or an API response does not change order between runs. \`reducing\` with \`BigDecimal::add\` keeps the money exact, while \`summingDouble\` would bring binary rounding errors into rupees.

\`toMap\` has two traps. Without a merge function, a second line for the same SKU throws \`IllegalStateException\` with a message such as "Duplicate key RR-SKU-0042 (attempted merging values 2 and 4)", so test data with one line per SKU passes and the first real basket fails. And \`toMap\` rejects \`null\` values with a \`NullPointerException\`, even though \`HashMap\` allows them. The four-argument version also takes a map factory, such as \`LinkedHashMap::new\`, to keep encounter order.

Other downstream collectors I use: \`counting()\`, \`mapping(Line::sku, toSet())\`, \`filtering(...)\`, \`partitioningBy\` for a two-way split, and \`teeing\` for two aggregates in one pass.

If the lines come from PostgreSQL, a \`GROUP BY store_code\` in SQL usually beats loading every row into the heap.`,
    why: `This is the most common Java 8+ coding task. A 3 writes a working \`groupingBy\`. A 4 chooses the map type on purpose, reduces money exactly, and names both \`toMap\` traps (duplicate keys and \`null\` values) before the interviewer does. The trap is \`summingDouble\` for money, or an unsorted \`HashMap\` in a response that tests compare as a string. [Lesson 1.4](#/learn/m01/l1-4) records the duplicate-key failure.`,
    followUps: [
      {
        q: 'How do you get both the order count and the revenue per store in one pass?',
        a: `Use \`teeing\` as the downstream collector: \`groupingBy(Line::store, teeing(counting(), reducing(BigDecimal.ZERO, Line::amount, BigDecimal::add), StoreStats::new))\`, where \`StoreStats\` is a record of count and total. Every element feeds both collectors, and the merger builds one record per store.`,
      },
      {
        q: 'What does `groupingByConcurrent` change?',
        a: `It collects into a \`ConcurrentMap\`, so a parallel stream can accumulate into one shared map instead of merging a map per thread. The result order is undefined, and it pays off only for large parallel pipelines; in sequential code \`groupingBy\` is simpler and deterministic.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Coding',
    freq: 'Very often',
    freqNote: 'collector tasks recur in Java 8+ coding rounds in recent reports',
    modules: ['m01'],
  },
  {
    id: 'iq-java-22',
    cat: 'java',
    q: 'Using streams, find the duplicate SKUs in a list and the first non-repeated character in a string.',
    answer: `Both are the same pattern: build a frequency map in encounter order, then filter it.

\`\`\`java
Map<String, Long> counts = skus.stream()
    .collect(groupingBy(Function.identity(), LinkedHashMap::new, counting()));
List<String> duplicates = counts.entrySet().stream()
    .filter(e -> e.getValue() > 1).map(Map.Entry::getKey).toList();

Optional<Character> firstUnique = word.chars().mapToObj(c -> (char) c)
    .collect(groupingBy(Function.identity(), LinkedHashMap::new, counting()))
    .entrySet().stream()
    .filter(e -> e.getValue() == 1).map(Map.Entry::getKey).findFirst();
\`\`\`

For \`RR-SKU-0042, RR-SKU-0107, RR-SKU-0042, RR-SKU-0311, RR-SKU-0107, RR-SKU-0042\` the duplicates are \`[RR-SKU-0042, RR-SKU-0107]\`, and for "paneer tikka" the first non-repeated character is \`p\`. Both run in O(n) time with extra space for the k distinct values.

The \`LinkedHashMap::new\` factory is what makes the second answer correct: a plain \`groupingBy\` returns a \`HashMap\`, whose order has nothing to do with the string, so its "first" entry would be wrong.

A shorter duplicate finder, \`skus.stream().filter(s -> !seen.add(s)).distinct().toList()\` with a \`HashSet\` declared outside, works in a sequential stream, but it relies on a side effect inside \`filter\`, which breaks on a parallel stream. I mention it and prefer the frequency map.

Two details earn extra credit. \`chars()\` returns UTF-16 code units, so an emoji in a product review would be split in two; \`codePoints()\` handles every Unicode character. And a plain loop with a \`HashMap\` is an equally good answer when the interviewer cares about clarity more than streams.`,
    why: `Interviewers use this to check fluent collectors and attention to order. A 3 writes a correct \`groupingBy\` with \`counting()\`. A 4 picks \`LinkedHashMap\` deliberately, states the complexity, explains why the \`seen.add\` shortcut is fragile, and knows \`codePoints()\` for full Unicode. The trap is collecting into a \`HashMap\` and then taking its "first" entry.`,
    followUps: [
      {
        q: 'How would you remove duplicates but keep the first occurrence of each?',
        a: `\`skus.stream().distinct().toList()\` keeps the first occurrence in encounter order, because \`distinct()\` on an ordered stream is stable. Deduplicating by one field, such as one line per SKU, needs a key: \`toMap(Line::sku, l -> l, (a, b) -> a, LinkedHashMap::new)\` keeps the first line for each SKU in order.`,
      },
      {
        q: 'What if the list holds 500 million SKUs and does not fit in memory?',
        a: `Then a frequency map in the heap is the wrong tool. Partition the data on disk by hash and count each partition separately, or, more realistically at Rasoi Rush, let PostgreSQL run \`GROUP BY sku HAVING count(*) > 1\` next to the data and return only the duplicates.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Coding',
    freq: 'Very often',
    freqNote: 'among the most reported Java 8 coding questions in recent interview experiences',
    modules: ['m01'],
  },
  {
    id: 'iq-java-23',
    cat: 'java',
    q: 'When does a parallel stream help, and why do you avoid them in request-handling code?',
    answer: `A parallel stream splits its source with a \`Spliterator\`, processes the parts on the common \`ForkJoinPool\` and merges the results. That pool has one thread fewer than the number of cores, and the calling thread helps.

It pays off when four things are true: lots of data, CPU-bound work per element, a source that splits cheaply (arrays, \`ArrayList\`, \`IntStream.range\`, not \`LinkedList\` or \`Stream.iterate\`), and a cheap, associative merge. Summing tax across ten million invoice lines in a nightly batch job qualifies; filtering a 40-item basket does not, because splitting costs more than the work. I measure with JMH before and after, because the gain is often zero.

In request-handling code I avoid them for three reasons. The common pool is shared by the whole JVM, including \`CompletableFuture\`'s default executor, so one request's parallel stream competes with every other request. A blocking call inside it, such as an HTTP call to \`inventory-service\`, parks pool threads and stalls unrelated work. And under load every core is already busy serving requests, so there is no idle CPU to gain.

Correctness changes too: \`forEach\` runs in no defined order, side effects into shared collections race, and \`reduce\` needs an associative operation with a true identity. For I/O fan-out I use virtual threads or \`Gatherers.mapConcurrent\` with a bound instead.`,
    why: `The interviewer wants a conditional answer with reasons, not "parallel is faster". A 3 mentions the common \`ForkJoinPool\`. A 4 lists the conditions for a speed-up (size, CPU-bound work, a splittable source, a cheap merge), explains the shared pool and blocking problems in a server, and proposes a measured alternative. The trap is putting blocking I/O inside \`parallelStream()\` to make calls concurrent.`,
    followUps: [
      {
        q: 'Can you run a parallel stream in your own `ForkJoinPool`?',
        a: `Submitting the pipeline from inside a custom pool, \`pool.submit(() -> list.parallelStream()...).join()\`, makes it run there, but that is undocumented behaviour, not a contract. If CPU work needs a dedicated pool, an explicit \`ExecutorService\` with tasks you split yourself is clearer and safe across JDK versions.`,
      },
      {
        q: 'Why must `reduce` be associative for parallel streams?',
        a: `Each thread reduces its own chunk and the library combines the partial results in an order it chooses. Addition is associative, so any grouping works; subtraction is not, so \`reduce(0, (a, b) -> a - b)\` gives different results sequentially and in parallel. The identity must be neutral as well: \`reduce(100, Integer::sum)\` adds 100 once per chunk.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Trade-off',
    freq: 'Often',
    freqNote: 'common follow-up in Java 8 rounds and question banks',
    modules: ['m01'],
  },
  {
    id: 'iq-java-24',
    cat: 'java',
    q: 'What are stream gatherers (JDK 24), and when would you write one?',
    answer: `Gatherers, final in JDK 24 under JEP 485, let you write your own *intermediate* operations. Collectors only ever customised the end of a pipeline; between the source and the terminal operation you had the fixed set of \`map\`, \`filter\`, \`flatMap\` and friends, so sliding windows, running totals or "first line per SKU" meant collecting to a list and post-processing.

\`stream.gather(gatherer)\` plugs one in. The JDK ships common ones in \`Gatherers\`: \`windowFixed(3)\` and \`windowSliding(3)\` for batches and moving windows, \`scan\` for running totals, \`fold\` for one accumulated value, and \`mapConcurrent(8, fn)\`, which calls \`fn\` on virtual threads with at most 8 calls in flight and keeps the results in encounter order.

A gatherer has up to four parts: an initialiser that creates private state; an integrator, called per element, that can push zero or more results downstream and can stop the stream early; an optional combiner for parallel streams; and a finisher that can emit buffered elements at the end. The finisher is why \`windowFixed(3)\` over eight values ends with a short window of two.

\`\`\`java
static <T, K> Gatherer<T, ?, T> distinctBy(Function<? super T, ? extends K> key) {
    return Gatherer.ofSequential(
        () -> new HashSet<K>(),                                    // per-stream state
        Gatherer.Integrator.ofGreedy((seen, element, downstream) ->
            !seen.add(key.apply(element)) || downstream.push(element)));
}
// lines.stream().gather(distinctBy(OrderLine::sku)) keeps the first line per SKU
\`\`\`

I write one when a stateful step should stay lazy and composable inside a pipeline; for one-off logic a loop is still clearer.`,
    why: `This checks whether you follow the platform past Java 21 and understand the stream model well enough to extend it. A 3 knows gatherers exist and names \`windowFixed\`. A 4 explains why collectors could not do this, names the four parts and what the finisher is for, and knows that \`mapConcurrent\` bounds concurrency on virtual threads. The trap is calling gatherers a preview feature: they are final since JDK 24.`,
    followUps: [
      {
        q: 'What does `Integrator.ofGreedy` tell the library?',
        a: `That the integrator never stops the stream on its own: it returns \`false\` only when downstream refuses more elements. The library can then choose a more efficient evaluation path. Use the plain \`Integrator.of\` when your logic can short-circuit, as a gatherer in the style of \`takeWhile\` does.`,
      },
      {
        q: 'How does `mapConcurrent` compare with a parallel stream for calling `inventory-service` per SKU?',
        a: `A parallel stream runs on the shared common pool, sized to the cores, so blocking calls starve it. \`mapConcurrent(8, this::checkStock)\` starts a virtual thread per call, caps the calls in flight at 8 to protect the downstream service, and preserves encounter order, which suits I/O-bound fan-out.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Concept',
    freq: 'Rarely',
    freqNote: 'new since JDK 24; appears in 2026 question banks but rarely in reports yet',
    modules: ['m01'],
  },
  {
    id: 'iq-java-25',
    cat: 'java',
    q: 'What is a functional interface, which kinds of method reference exist, and how do lambdas treat captured variables and checked exceptions?',
    answer: `A functional interface has exactly one abstract method, so a lambda or a method reference can implement it. Default and static methods do not count, nor do methods inherited from \`Object\`. \`@FunctionalInterface\` is optional, but it makes the compiler reject a second abstract method. Day to day I use the \`java.util.function\` set, \`Function\`, \`Predicate\`, \`Supplier\`, \`Consumer\` and \`BinaryOperator\`, plus primitive versions such as \`ToIntFunction\` that avoid boxing.

There are four kinds of method reference: static (\`Integer::parseInt\`); bound to a particular object (\`System.out::println\`, \`allowedSkus::contains\`); unbound, where the first argument becomes the receiver (\`OrderLine::sku\`); and constructor (\`ArrayList::new\`).

A lambda can read a local variable only if it is effectively final, because the lambda may run later or on another thread and receives a copy of the value. Fields have no such rule, which is how shared mutable state sneaks into lambdas and races. Inside a lambda, \`this\` means the enclosing object; in an anonymous class it means the anonymous instance.

Checked exceptions are the friction point: \`Function.apply\` declares none, so a lambda that calls \`Files.readString\` does not compile. I catch inside the lambda and rethrow \`UncheckedIOException\` with the cause, or define a small \`ThrowingFunction\` interface where a whole API needs it. An \`AtomicInteger\` counter used to dodge the effectively-final rule is usually a sign that the logic belongs in a collector.`,
    why: `The interviewer checks Java 8 fluency beyond syntax. A 3 defines a functional interface and gives examples. A 4 names the four method-reference kinds correctly (bound versus unbound is the usual slip), explains why captures must be effectively final and what \`this\` means in a lambda, and has a clean strategy for checked exceptions. The trap is "lambdas are anonymous inner classes": they compile differently and treat \`this\` differently.`,
    followUps: [
      {
        q: 'How is a lambda compiled?',
        a: `Not into an inner-class file. The compiler moves the body into a private synthetic method and emits an \`invokedynamic\` instruction; the first time it runs, \`LambdaMetafactory\` generates a class that implements the interface. A lambda that captures nothing is usually created once and reused, although the specification does not promise it.`,
      },
      {
        q: 'What is the difference between `Supplier<T>` and `Callable<T>`?',
        a: `Both produce a value from no arguments. \`Callable.call()\` declares \`throws Exception\`, which is why executors accept it for tasks that may fail with checked exceptions. \`Supplier.get()\` declares nothing and suits lazy values such as \`orElseGet\`. \`CompletableFuture.supplyAsync\` takes a \`Supplier\`, so checked exceptions must be wrapped there.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'standard Java 8 question in recent question banks',
    modules: ['m01'],
  },
  {
    id: 'iq-java-26',
    cat: 'java',
    q: 'What are the rules for using `Optional` well?',
    answer: `\`Optional<T>\` is a return type that puts "there may be no result" into the signature, so the caller has to decide what happens then. \`Optional<Product> findBySku(String sku)\` is the model use, and Spring Data's \`findById\` works the same way.

The rules I follow:

1. Never return \`null\` from a method declared to return \`Optional\`; return \`Optional.empty()\`.
2. Do not use it for fields, method parameters or collections. A field pays an extra allocation and \`Optional\` is not \`Serializable\`; a parameter is better served by an overload; an empty list already means "nothing".
3. Avoid \`get()\` and the \`isPresent()\`-then-\`get()\` pair. Chain instead: \`map\` to transform, \`flatMap\` when the next call also returns an \`Optional\`, \`filter\`, \`ifPresentOrElse\`, and \`orElseThrow(() -> new ProductNotFound(sku))\`, which a \`@RestControllerAdvice\` turns into a 404 problem detail.
4. Use \`orElseGet\` for anything expensive. The argument of \`orElse\` is evaluated even when a value is present, so \`orElse(catalogue.fetchDefault())\` calls the catalogue on every lookup.
5. Use \`OptionalInt\` and its siblings for primitives, and never compare optionals with \`==\` or synchronise on them, because they are value-based.

\`Optional\` does not remove \`null\` from Java; it documents absence at one boundary. For nullness everywhere else, Spring 7 uses JSpecify annotations that tools check at build time.`,
    why: `The interviewer is checking API taste. A 3 explains \`orElse\` versus \`orElseGet\`. A 4 states where \`Optional\` belongs and where it does not, with the reasons (allocation, serialisation, overloads), chains with \`map\` and \`flatMap\`, and maps the empty case to a real error response. The trap is \`Optional\` fields in entities or DTOs, which persistence and JSON mapping handle poorly.`,
    followUps: [
      {
        q: '`map` or `flatMap` on an `Optional`?',
        a: `\`map\` when the function returns a plain value: \`findBySku(sku).map(Product::price)\`. \`flatMap\` when it returns another \`Optional\`, so you do not end up with \`Optional<Optional<T>>\`: \`findCustomer(id).flatMap(Customer::defaultAddress)\`, where \`defaultAddress()\` itself returns \`Optional<Address>\`.`,
      },
      {
        q: 'Should a REST controller return an `Optional`?',
        a: `Not directly. Turn the empty case into an explicit response at the edge: \`service.find(id).orElseThrow(...)\` mapped to a 404 problem detail, or \`ResponseEntity.of(optional)\`, which answers 404 with an empty body. The exception route gives clients a consistent RFC 9457 error format.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'frequent in Java 8 rounds; misuse questions appear in 2026 question banks',
    modules: ['m01', 'm04'],
  },
  {
    id: 'iq-java-27',
    cat: 'java',
    q: 'Checked or unchecked exceptions: how do you design error handling in a Spring service?',
    answer: `Checked exceptions extend \`Exception\` but not \`RuntimeException\`, and the compiler forces callers to catch or declare them; for unchecked ones, \`RuntimeException\` and \`Error\`, it does not. My rule: a checked exception only for a recoverable condition the immediate caller is expected to handle, and unchecked for programming errors and for failures that should travel up to one central handler. In a Spring service that makes almost everything unchecked.

At Rasoi Rush I would design it in three layers. The domain throws its own unchecked exceptions with an error code, such as \`StockUnavailable("RR-SKU-0042", requested, available)\` or \`OrderNotFound(orderId)\`. Adapters translate infrastructure failures at the boundary, for example a PaySetu timeout into \`PaymentGatewayUnavailable\`, always passing the cause so the stack trace keeps the root. A \`@RestControllerAdvice\` maps each type to an RFC 9457 problem detail with the right status, and it is the only place that logs, once, with the correlation ID.

Two Spring facts shape this. \`@Transactional\` rolls back on unchecked exceptions and errors by default but commits on checked ones unless you add \`rollbackFor\`, so a checked business exception can leave half an order committed. And checked exceptions do not compose with lambdas and streams, whose functional interfaces declare none.

What I reject in review: \`catch (Exception e) {}\` that swallows, logging and rethrowing at every layer, and exceptions used for normal control flow.`,
    why: `The interviewer wants a policy with reasons, not two definitions. A 3 defines both kinds. A 4 says where exceptions are thrown, translated and handled, keeps causes, logs once, and knows the \`@Transactional\` rollback default for checked exceptions. The trap is making everything checked "so callers cannot forget", which spreads \`throws\` clauses through every layer and silently commits transactions.`,
    followUps: [
      {
        q: 'What do you do with `InterruptedException`?',
        a: `Propagate it, or, if you must catch it, restore the flag with \`Thread.currentThread().interrupt()\` before returning or throwing something else. Swallowing it hides a shutdown or cancellation request, so a pod waits out its whole termination grace period instead of stopping cleanly.`,
      },
      {
        q: 'Are exceptions expensive?',
        a: `Creating one captures the stack trace, which is the costly part and grows with stack depth. That is fine for real errors and wrong for normal control flow inside loops. For high-volume expected failures, such as validating every row of a large import, return a result type that lists the problems instead.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Very often',
    freqNote: 'standard screen question; the design follow-ups come at SDE-2',
    modules: ['m01', 'm04', 'm06'],
  },
  {
    id: 'iq-java-28',
    cat: 'java',
    q: 'How does try-with-resources work, and what happens when both the body and `close()` throw?',
    answer: `Any object that implements \`AutoCloseable\` can be declared in the \`try\` header, and the compiler generates the clean-up: when the block ends, normally or with an exception, each resource's \`close()\` runs in reverse order of declaration.

\`\`\`java
try (var conn = dataSource.getConnection();
     var ps = conn.prepareStatement("select qty from stock where sku = ?")) {
    ps.setString(1, "RR-SKU-0042");
    try (var rs = ps.executeQuery()) {
        return rs.next() ? rs.getInt("qty") : 0;
    }
}   // closes rs, then ps, then conn
\`\`\`

If the body throws and \`close()\` throws too, the body's exception is the one that propagates, and the close failure is attached to it with \`addSuppressed\`. You see it under "Suppressed:" in the stack trace, or through \`getSuppressed()\`. If the query fails and both closes fail, the caller sees the query failure carrying two suppressed exceptions, the statement's first, because it closed first. The old \`finally { conn.close(); }\` pattern did the opposite: the close exception replaced the original, and the real cause vanished from the logs.

Related traps: a \`return\` inside \`finally\` discards any exception thrown in the \`try\`, so a payment failure can turn into a silent success; since Java 9 you can write \`try (conn)\` for an effectively final variable declared earlier; and a \`null\` resource is allowed and skipped at close time.

In services this matters for JDBC objects, files, a Spring Data \`Stream<Order>\` that holds an open cursor and, since JDK 19, an \`ExecutorService\`, whose \`close()\` waits for submitted tasks.`,
    why: `The interviewer checks that you know the order and the suppressed-exception rule, which is the real improvement over \`finally\`. A 3 says resources are closed automatically. A 4 explains the reverse order, which exception wins and where the other one goes, and names the \`return\`-in-\`finally\` trap. The trap is claiming that the \`close()\` failure is lost: it is preserved as a suppressed exception.`,
    followUps: [
      {
        q: '`AutoCloseable` or `Closeable`?',
        a: `\`Closeable\` is the older I/O interface: its \`close()\` throws \`IOException\` and must be idempotent, so a second call does nothing. \`AutoCloseable.close()\` may throw any \`Exception\` and is only encouraged to be idempotent. Implement \`Closeable\` for I/O resources and \`AutoCloseable\` otherwise, and make \`close()\` safe to call twice either way.`,
      },
      {
        q: 'Why does a Spring Data `Stream` need try-with-resources?',
        a: `A repository method that returns \`Stream<Order>\` keeps a JDBC cursor, and its connection, open while you consume it. Consume it inside the transaction and close it with try-with-resources; otherwise the cursor stays open until the transaction ends, and a large export can hold pooled connections long enough to drain the pool.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'common in Java rounds, often as a predict-the-output question',
    modules: ['m01'],
  },
  {
    id: 'iq-java-29',
    cat: 'java',
    q: 'Why should you not use `double` for money, and what are the `BigDecimal` traps?',
    answer: `\`double\` stores binary fractions, and most decimal amounts have no exact binary form: \`0.1 + 0.2\` is \`0.30000000000000004\`. The error is tiny per operation, but it accumulates across lines and invoices, and a check such as "the subtotal is ₹199.00 or more, so delivery is free" can flip at the boundary. \`BigDecimal\` stores an unscaled integer and a scale, so \`30.00\` is exactly 3000 with scale 2.

The traps I check for in review:

1. \`new BigDecimal(0.1)\` captures the binary error exactly, all 55 decimal places of it. Build amounts from strings or integers; \`BigDecimal.valueOf(double)\` is acceptable for constants.
2. \`equals\` compares scale: \`30.0\` and \`30.00\` are not equal. Use \`compareTo(...) == 0\`, or normalise every amount to scale 2 in one place.
3. \`divide\` without a scale throws \`ArithmeticException\` for results such as 100 / 3, so always pass a scale and a \`RoundingMode\`.
4. Rounding is a business rule. \`HALF_EVEN\` rounds a tax of 1.5050 to 1.50 and \`HALF_UP\` to 1.51, so choose the mode and whether you round per line or per invoice, and match PaySetu's rule, or reconciliation flags paisa differences.
5. Values are immutable: \`total.add(tax);\` without assigning the result does nothing.

Splitting is the subtle one. A ₹100.00 discount over three lines is ₹33.33 each with ₹0.01 left over; give the remainder to one line, or the lines no longer add up to the discount. In PostgreSQL I store \`numeric(12,2)\` rupees or \`bigint\` paise.`,
    why: `The interviewer checks that you have handled money in code, not only heard the rule. A 3 says "use \`BigDecimal\`". A 4 names the constructor, \`equals\` and \`divide\` traps, treats the rounding mode and the rounding point as business rules, and handles remainders when splitting. The trap is \`HALF_UP\` everywhere by default, or a \`HashSet<BigDecimal>\` that keeps 30.0 and 30.00 as two values. [Lesson 1.5](#/learn/m01/l1-5) records these outputs.`,
    followUps: [
      {
        q: 'Why might a team store paise in a `long` instead?',
        a: `A \`long\` of paise is exact, compact and fast, maps to \`bigint\` with no scale questions, and its range is far beyond any order total. The cost is that rates, percentages and display formatting need explicit integer rounding everywhere. Many teams store paise and calculate with \`BigDecimal\` at the edges.`,
      },
      {
        q: 'How would you test the rounding rule?',
        a: `With parameterised tests on boundary values: amounts with a 5 in the third decimal place (1.005, 1.015, 1.5050), zero, the free-delivery threshold of ₹199.00 and one paisa either side, and a long basket where per-line and per-invoice rounding differ. Assert with \`compareTo\`, or on \`toPlainString()\`, so the scale is explicit.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'comes up most at payments and fintech companies',
    modules: ['m01', 'm05'],
  },
  {
    id: 'iq-java-30',
    cat: 'java',
    q: '`Instant`, `LocalDateTime` or `ZonedDateTime`: which do you store, and how do you test time-dependent code?',
    answer: `I store instants and convert at the edges. An \`Instant\` is a point on the UTC timeline, the same moment on every server, so \`placedAt\` and \`deliveredAt\` are instants, stored in PostgreSQL as \`timestamptz\`. A \`ZonedDateTime\` is an instant seen through a zone's rules, which I use to show "placed at 23:55" to a customer in Pune. \`LocalDate\` and \`LocalTime\` suit concepts with no zone at all, such as a store that opens at 07:00 local time. \`LocalDateTime\` is the risky one for events: without a zone it does not identify a moment.

India's single zone without daylight saving hides bugs that appear when a service starts serving Amsterdam. On 28 March 2027 the clocks there jump from 02:00 to 03:00: from 21:00 the evening before, \`plusDays(1)\` lands at 21:00 but \`plusHours(24)\` at 22:00, and a local time of 02:30 does not exist, so it is moved to 03:30. Pick the operation that matches the rule: a 24-hour SLA is a \`Duration\`, "same time tomorrow" is a calendar day.

For tests, business code never calls \`Instant.now()\` directly. I inject a \`java.time.Clock\`: production wires \`Clock.systemUTC()\` as a bean, and a test passes \`Clock.fixed(...)\` or \`Clock.offset(...)\`, so "late after 20 minutes" is checked at 19 and 21 minutes without sleeping. Scheduled jobs name their zone, as in \`@Scheduled(cron = "0 0 6 * * *", zone = "Asia/Kolkata")\`.`,
    why: `The interviewer is checking whether you separate a moment from how it is displayed, and whether your time logic is testable. A 3 says "store UTC". A 4 maps each type to a use, gives a concrete daylight-saving trap, separates \`Duration\` from calendar arithmetic, and injects a \`Clock\`. The trap is \`LocalDateTime.now()\` in business logic: dependent on the server's zone and impossible to test.`,
    followUps: [
      {
        q: 'Why is `SimpleDateFormat` a classic production bug?',
        a: `It keeps parsing state in instance fields, so one shared instance used by several request threads corrupts dates now and then, and old code often stored it in a \`static final\` field. \`DateTimeFormatter\` from \`java.time\` is immutable and thread-safe, so a shared constant is correct.`,
      },
      {
        q: 'How do you store a future delivery slot such as 18:00 to 18:30 in Baner?',
        a: `As a date and local times plus the store's zone, because the slot is defined in local terms: if a country changes its time rules, 18:00 must stay 18:00. Convert to instants when you compare with order events. One-off moments, such as when an order was placed, are stored as instants.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'appears in question banks and design discussions, more with multi-zone products',
    modules: ['m01', 'm05'],
  },
  {
    id: 'iq-java-31',
    cat: 'java',
    q: 'JPA entities go missing from a `HashSet` after you save them. Why, and how should entities implement `equals` and `hashCode`?',
    answer: `The usual cause is a \`hashCode\` based on the generated id. Before \`persist\` the id is \`null\`, so a new \`Order\` goes into the bin for that hash; after the insert the id becomes, say, 1042, the hash changes, and \`set.contains(order)\` looks in a different bin and misses. It is the mutable-key bug from \`HashMap\`, triggered by the database. Generating both methods from all fields, as Lombok's \`@Data\` does, is worse: every status change moves the entity, and touching lazy associations can fire queries or recurse on bidirectional links.

Inside one persistence context you do not need \`equals\` at all, because Hibernate guarantees one object per row. You need it for detached entities and \`Set\` associations, and there are two sound designs:

1. An immutable business key assigned at creation, such as the order number \`RR-PNQ-2027-000123\`, used in both methods.
2. An id-based \`equals\` that treats two entities as equal only when both ids are non-null and equal, with a constant \`hashCode\` such as \`Order.class.hashCode()\`, so the hash never changes. A large set then degrades into one bin, which is acceptable for association sizes.

Hibernate proxies add two rules. Compare with \`instanceof\`, because a lazy proxy is a subclass of the entity, so a \`getClass()\` comparison fails. And read the other object's id through its getter, because a proxy's own fields are never populated.`,
    why: `The interviewer checks whether you connect the \`hashCode\` contract to the entity lifecycle and to proxies. A 3 says "do not use Lombok \`@Data\` on entities". A 4 explains the id changing at \`persist\`, offers both designs with their trade-offs, and knows the proxy rules. The trap is a \`getClass()\` comparison or \`getClass().hashCode()\`, which make an entity disagree with its own lazy proxy. [Lesson 6.2](#/learn/m06/l6-2) covers entity equality.`,
    followUps: [
      {
        q: 'Why not assign a UUID in the constructor?',
        a: `That works well: generate a time-ordered UUID in the constructor, so the index stays healthy, and base \`equals\` and \`hashCode\` on it; both are then stable from the moment the object exists. The costs are a wider key than a \`bigint\` and an extra column if the database id stays numeric.`,
      },
      {
        q: 'Should an entity\'s `toString` include its associations?',
        a: `No. Printing \`lines\` from an \`Order\` loads a lazy collection, can throw \`LazyInitializationException\` outside a transaction, and on a bidirectional link \`Order\` prints \`OrderLine\`, which prints \`Order\` again until the stack overflows. Print the id and a few scalar fields.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'asked in Java and JPA deep dives and often raised in code reviews',
    modules: ['m01', 'm06'],
  },
  {
    id: 'iq-java-32',
    cat: 'java',
    q: 'What are the pitfalls of Java serialisation, and what do you use instead in services?',
    answer: `Java serialisation turns an object graph into bytes with \`ObjectOutputStream\`, for any class that implements \`Serializable\`. It looks free and causes four kinds of trouble.

*Versioning.* Without an explicit \`serialVersionUID\`, the JVM computes one from the class structure, so adding a field or a non-private method changes it, and bytes written by the previous release fail with \`InvalidClassException\`. Picture every cached product in Redis failing to load straight after a deploy.

*Invariants.* Deserialisation does not run your class's constructor; it fills the fields directly, so constructor validation is bypassed. Records are the exception: they are rebuilt through the canonical constructor, so a compact constructor's checks still run.

*Security.* Reading untrusted bytes can execute code. Attackers chain methods of classes already on the classpath, so-called gadget chains, which is how the 2015 Apache Commons Collections exploits worked. Serialisation filters (\`ObjectInputFilter\`, JEP 290, with context-specific filters from JEP 415) restrict which classes may be read, but the safe rule is never to deserialise Java objects from outside your trust boundary.

*Coupling.* Both sides need identical class names, and both must be Java.

In services I use explicit formats: JSON with Jackson 3 for HTTP and for Redis values, and Avro or Protobuf with a schema registry, or versioned JSON, for Kafka events. Spring Data Redis still defaults to JDK serialisation, so I configure a JSON serialiser explicitly.`,
    why: `The interviewer wants to know whether you understand the hidden contract and the security history, not the syntax of \`transient\`. A 3 explains \`serialVersionUID\` and \`transient\`. A 4 adds the constructor bypass, the record exception, deserialisation attacks with filters as a mitigation, and a concrete replacement for each channel. The trap is "add a \`serialVersionUID\` and it is safe": that fixes versioning only. [Lesson 7.2](#/learn/m07/l7-2) shows the Redis default.`,
    followUps: [
      {
        q: 'What does `transient` do, and what value does the field have afterwards?',
        a: `The field is skipped when the object is written, so after deserialisation it holds its type's default: \`null\`, \`0\` or \`false\`. Use it for derived or sensitive data, such as a cached total or a token, and recompute it in \`readObject\` if needed. JSON mappers follow their own rules: Jackson still writes the value if a public getter exposes it.`,
      },
      {
        q: 'How do you keep a serialisable singleton a singleton?',
        a: `Deserialisation creates a new instance, so a classic singleton needs a \`readResolve()\` method that returns the existing one. An \`enum\` singleton gets this for free, because enum constants are serialised by name and resolve to the existing constant. Spring singletons are managed by the container and should not be Java-serialised at all.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Trade-off',
    freq: 'Sometimes',
    freqNote: 'still listed in core-Java question banks, usually with `serialVersionUID`',
    modules: ['m01', 'm07', 'm10'],
  },
  {
    id: 'iq-java-33',
    cat: 'java',
    q: 'How does class loading work, and what is the difference between `ClassNotFoundException` and `NoClassDefFoundError`?',
    answer: `A class is loaded on first use, in three steps: *loading* finds the bytes and defines a \`Class\`, *linking* verifies the bytecode and prepares static fields, and *initialisation* runs the static initialisers, exactly once, on the first active use, such as \`new\` or a static method call.

Since JDK 9 there are three built-in loaders. The bootstrap loader, inside the JVM, loads core modules such as \`java.base\`; the platform loader loads most other Java SE and JDK modules; the application loader loads your class path or module path. They use parent delegation: a loader asks its parent first, so nobody can replace \`java.lang.String\` with their own copy. A Spring Boot executable jar adds its own loader, which reads the nested jars in \`BOOT-INF/lib\`.

A class's identity is its name *plus* its defining loader. Load the same class through two loaders and you get "\`Product\` cannot be cast to \`Product\`", a classic symptom with Spring Boot DevTools' restart class loader.

\`ClassNotFoundException\` is a checked exception from loading by name, as in \`Class.forName("org.postgresql.Driver")\`, when no loader finds the class. \`NoClassDefFoundError\` is an error: the code was compiled against the class, but the JVM cannot define it at run time, usually because a jar is missing. Its sneaky form is \`Could not initialize class X\`: the first use failed in a static initialiser with \`ExceptionInInitializerError\`, and every later use gets \`NoClassDefFoundError\`, so always look for the first error in the log.`,
    why: `The interviewer checks that you can reason about class-loading failures, not recite a diagram. A 3 explains delegation and the two exception types. A 4 knows that class identity includes the loader, explains the \`Could not initialize class\` sequence and where the real error is, and names JDK 9's platform loader. The trap is describing the "extension class loader" as current: the platform loader replaced it in JDK 9.`,
    followUps: [
      {
        q: 'How do you find which jar a class was loaded from?',
        a: `Start the JVM with \`-Xlog:class+load=info\`, or the older \`-verbose:class\`, which prints every class with its source. In code, \`Product.class.getProtectionDomain().getCodeSource().getLocation()\` returns the jar or directory. Both settle "which copy of this library are we running?" in minutes.`,
      },
      {
        q: 'How can a class-loader leak exhaust metaspace?',
        a: `A class stays loaded as long as its loader is reachable, and a loader stays reachable while any of its classes or objects are. One stray reference from a long-lived object, a \`ThreadLocal\` or a JDBC driver registration keeps a whole application's classes alive, so repeated redeploys in one JVM fill metaspace until \`OutOfMemoryError: Metaspace\`.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'JVM-basics question in deeper core-Java rounds',
    modules: ['m01'],
  },
  {
    id: 'iq-java-34',
    cat: 'java',
    q: 'Is Java pass-by-value or pass-by-reference? Explain it with the stack and the heap.',
    answer: `Java is always pass-by-value. For a primitive, the value is the number; for an object, the value is the reference, and the method gets a copy of that reference.

Each call gets a stack frame holding its parameters and local variables, which are primitives or references. Objects themselves live on the heap. So when \`checkout(order)\` calls \`applyCoupon(order)\`, both frames hold their own copy of a reference to the same \`Order\` on the heap. If \`applyCoupon\` calls \`order.addDiscount(...)\`, the caller sees the change, because there is only one object. If it assigns \`order = new Order(...)\`, only its own copy of the reference changes, and the caller still holds the original. That is why a \`swap(a, b)\` method cannot work in Java.

Immutable types look different but follow the same rule. A method that does \`total = total.add(tax)\` on a \`BigDecimal\` parameter changes nothing for the caller, because \`add\` returns a new object and only the local reference moves. Return the new value instead.

Two related facts are worth adding. Each thread has its own stack, but all threads share the heap, which is exactly why objects reachable from several threads need synchronisation while local primitives never do. And the JIT compiler may avoid heap allocation for objects that never escape a method, but that optimisation never changes these semantics.`,
    why: `The question checks precise language. A 3 says "pass-by-value, but objects are passed by reference", which is the common muddle. A 4 says the reference itself is passed by value, contrasts mutation with reassignment, and links per-thread stacks and the shared heap to thread safety. The trap is answering "pass-by-reference for objects": the \`swap\` method that cannot be written disproves it.`,
    followUps: [
      {
        q: 'Where do local variables, objects and static fields live?',
        a: `Local variables and parameters live in the thread's stack frame. Objects, including arrays and strings, live on the heap. Static fields belong to the class and sit in the heap alongside its \`Class\` object, while the class metadata itself lives in metaspace, outside the heap.`,
      },
      {
        q: 'What causes `StackOverflowError`, and how is it different from `OutOfMemoryError`?',
        a: `\`StackOverflowError\` means one thread's stack ran out of room for frames, usually because of unbounded recursion, such as two entities whose \`toString\` methods call each other. \`OutOfMemoryError: Java heap space\` means the heap cannot fit new objects even after garbage collection, usually a leak or an unbounded collection.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'frequent screening question in recent reports and question banks',
    modules: ['m01'],
  },
  {
    id: 'iq-java-35',
    cat: 'java',
    q: 'What has changed since Java 8 that you use every day in Java 25?',
    answer: `The changes I use daily fall into three groups.

In the language: \`var\` for local variables (Java 10) where the type is obvious; switch expressions (14) that return a value with no fall-through; text blocks (15) for SQL and JSON in tests; records (16) for DTOs, events and value objects; pattern matching for \`instanceof\` (16), which removes the cast; sealed interfaces (17); and pattern matching for \`switch\` with record patterns (21), which together let me model \`OrderState\` as a closed set the compiler checks. Java 25 added flexible constructor bodies, so I can validate arguments before calling \`super(...)\`.

In the libraries: \`List.of\` and \`Map.of\` (9); \`String.isBlank\`, \`strip\` and \`lines\` (11); the \`HttpClient\` (11); \`Stream.toList()\` (16); sequenced collections with \`getFirst()\` and \`reversed()\` (21); stream gatherers such as \`windowFixed\` and \`mapConcurrent\` (24); and \`ScopedValue\` for request context (25).

In the runtime: virtual threads (21), with \`synchronized\` pinning fixed in 24, so blocking code scales without a reactive rewrite; G1 as the default collector on server-class machines since 9; helpful \`NullPointerException\` messages, on by default since 15, that name the null expression; and \`java Main.java\` to run source files without a build.

What I keep out of production: preview features, which need \`--enable-preview\` and run only on the exact JDK release that compiled them.`,
    why: `The interviewer wants evidence that you write modern Java, not a recital of release notes. A 3 lists features. A 4 groups them, gives the release for the important ones, ties them to concrete code such as a sealed \`OrderState\` or request handling on virtual threads, and knows the status of preview features. The trap is stopping at lambdas and streams, which signals a decade-old skill set.`,
    followUps: [
      {
        q: 'Which JDK would you run in production in 2027, and why?',
        a: `Java 25, the current LTS, because LTS releases get years of updates and Spring Boot 4.2 supports Java 17 to 27. I would plan the move to Java 29, the next LTS due in September 2027, as a tested project, and use non-LTS releases such as 27 only to try features early.`,
      },
      {
        q: 'Which upcoming features are you watching?',
        a: `Structured concurrency, Preview in JDK 27 (seventh preview, JEP 533) and set to become final in JDK 28 under JEP 543; primitive types in patterns and lazy constants are also Preview in JDK 27. I try them with \`java --enable-preview --source 27 Fanout.java\` and keep them out of services until they are final.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'standard question for candidates with Java 8-era experience in 2026 question banks',
    modules: ['m01'],
  },
  {
    id: 'iq-java-36',
    cat: 'java',
    q: 'You are upgrading a Java 8 or 11 service to Java 25. What breaks, and how do you plan the upgrade?',
    answer: `I expect most breakage in libraries and the build rather than in my own code, and I plan it as a project with a rollback.

What typically breaks:

1. The Java EE modules were removed in JDK 11 (JEP 320), so JAXB, JAX-WS and \`javax.annotation\` must come from Maven, and the Spring Boot 3 and 4 lines use the Jakarta namespace, so \`javax.persistence\` becomes \`jakarta.persistence\`.
2. JDK 17 strongly encapsulates JDK internals (JEP 403). Old versions of Lombok, Mockito, Byte Buddy or Hibernate that reach into JDK internals fail with \`InaccessibleObjectException\` or \`IllegalAccessError\`. The fix is upgrading them; \`--add-opens\` is a temporary, documented exception.
3. Defaults changed. UTF-8 has been the default charset since JDK 18 (JEP 400), which changes file reading on a Windows server, and removed flags such as \`-XX:MaxPermSize\` or \`-XX:+UseConcMarkSweepGC\` now stop the JVM at start-up with "Unrecognized VM option".
4. New warnings to act on: dynamically loaded agents (JDK 21, JEP 451), which affects Mockito's inline mock maker, and the memory-access methods of \`sun.misc.Unsafe\` (JDK 24, JEP 498). The Security Manager is permanently disabled since JDK 24.

The plan: run \`jdeps --jdk-internals\` and \`jdeprscan\` on the jar; upgrade the Maven wrapper, the plugins and the Boot line first; compile with \`--release 25\` and fix the warnings; run the full test suite and a load test on the new JDK; then switch the base image and roll out as a canary. OpenRewrite has recipes for most mechanical changes.`,
    why: `This is a seniority question: the interviewer wants a risk-ordered plan, not a feature list. A 3 mentions \`javax\` to \`jakarta\`. A 4 names the encapsulation failures with the exception type and the right fix, the changed defaults, the tools (\`jdeps\`, \`jdeprscan\`, OpenRewrite) and a staged rollout. The trap is "add \`--add-opens\` until it works", which hides library debt until the next upgrade.`,
    followUps: [
      {
        q: 'What does `--release 25` do that `-source` and `-target` did not?',
        a: `It also compiles against the public API of that release, not only its language level and bytecode version. With \`-source 8 -target 8\` on a newer JDK, code could call APIs that do not exist on Java 8 and fail at run time with \`NoSuchMethodError\`. In Maven, the \`maven.compiler.release\` property sets it.`,
      },
      {
        q: 'Why might Mockito print a warning on JDK 21 and later?',
        a: `Its inline mock maker attaches a Java agent at run time, and JEP 451 makes the JVM warn about dynamically loaded agents, as a step towards disallowing them by default. The fix is to load Mockito as an agent explicitly with \`-javaagent\` in the Surefire configuration, as Mockito's documentation recommends.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Scenario',
    freq: 'Sometimes',
    freqNote: 'an experience question when a CV shows Java 8 or 11 projects',
    modules: ['m01', 'm03'],
  },
  {
    id: 'iq-java-37',
    cat: 'java',
    q: 'How does Maven decide which version of a transitive dependency you get, and how do BOMs change that?',
    answer: `Maven keeps exactly one version of each artefact on a classpath, and *dependency mediation* picks it: the nearest declaration in the dependency tree wins, and at equal depth the first one declared wins. It is not "newest wins". If \`app\` has a forgotten direct pin to commons-lang3 3.12.0 at depth 1 and \`pricing-lib\` needs 3.18.0 at depth 2, \`app\` gets 3.12.0 with no error, and \`pricing-lib\` runs against an older version than it was tested with. \`./mvnw dependency:tree -Dverbose\` shows the loser as "omitted for conflict with 3.12.0".

\`<dependencyManagement>\` changes the rules. A managed version applies wherever the artefact appears, including deep in the transitive graph, and supplies the version when a declaration leaves it out. A *BOM* is a POM full of managed versions that you import with \`<type>pom</type>\` and \`<scope>import</scope>\`; Spring Boot's \`spring-boot-dependencies\` is the one every service uses. Two precedence rules matter: an explicit \`<version>\` in a module's own dependencies still beats the managed one, which is how a stale pin defeats a good BOM, and when two imported BOMs manage the same artefact, the first import wins.

With Boot as the parent I override a version through its property, such as \`<commons-lang3.version>\`, so every use agrees. For enforcement I add the enforcer's \`dependencyConvergence\` or \`requireUpperBoundDeps\` rule, so a silent downgrade becomes a build failure. Gradle differs: it picks the highest requested version.`,
    why: `The interviewer checks that you can predict and control the classpath, where many run-time bugs start. A 3 says "nearest wins". A 4 adds the equal-depth rule, explains that managed versions reach transitive dependencies but lose to an explicit version, knows the BOM import order, and turns convergence into a build rule. The trap is assuming Maven picks the newest version, which is Gradle's behaviour. [Lesson 1.8](#/learn/m01/l1-8) records each case.`,
    followUps: [
      {
        q: 'How do you remove one unwanted transitive dependency?',
        a: `Add an \`<exclusion>\` to the dependency that brings it in, then check \`dependency:tree\` again, because an exclusion cuts only that one path. The enforcer's \`bannedDependencies\` rule, for example banning Log4j 1.x (\`log4j:log4j\`), fails the build if the artefact creeps back in through another library.`,
      },
      {
        q: 'How do you find every version conflict in a multi-module build?',
        a: `Run \`./mvnw dependency:tree -Dverbose\` and search for "omitted for conflict", or add \`-Dincludes=org.apache.commons:commons-lang3\` to focus on one artefact. Then make it permanent with the enforcer's \`dependencyConvergence\` rule, which fails on every artefact whose paths disagree, and fix each one by managing a single version.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'appears in 2026 question banks and in take-home build reviews',
    modules: ['m01', 'm03'],
  },
  {
    id: 'iq-java-38',
    cat: 'java',
    q: 'Your service compiles but throws `NoSuchMethodError` in production. How do you find the cause?',
    answer: `\`NoSuchMethodError\` means code compiled against one version of a class is running with another version that lacks that method or signature. A successful compile proves only that the *compile* classpath was right; the run-time classpath is a separate fact, so I go and establish it.

1. Read the whole message. It names the class and the exact method descriptor, including parameter and return types, so a changed return type shows up there too.
2. Find which jar supplied the class at run time: start with \`-Xlog:class+load=info\`, or log \`TheClass.class.getProtectionDomain().getCodeSource().getLocation()\`. Often there are two candidates and the wrong one won.
3. List what really ships: \`jar tf app.jar | grep BOOT-INF/lib\` for a Boot jar, or the SBOM that Actuator's \`sbom\` endpoint serves.
4. Compare with what the caller was built against: \`./mvnw dependency:tree -Dverbose -Dincludes=org.apache.commons:commons-lang3\` shows the mediated version and anything "omitted for conflict".

The usual root causes are a stale direct pin that won mediation, as when \`app\` pinned commons-lang3 3.12.0 while \`pricing-lib\` was built against 3.18.0; two artefacts that contain the same classes; or code compiled on a newer JDK without \`--release\`, calling an API the run-time JDK lacks.

The fix is one managed version through a BOM or \`<dependencyManagement>\`. The prevention is the enforcer's \`requireUpperBoundDeps\` rule, plus an integration test that starts the packaged jar rather than the IDE's classpath.`,
    why: `The interviewer wants a method, not a guess. A 3 says "version conflict, check the dependency tree". A 4 separates the compile and run-time classpaths, proves which jar loaded the class, inspects what the artefact really contains, and adds a build rule so the bug cannot return. The trap is "clean and rebuild", which changes nothing when the packaged dependencies are wrong.`,
    followUps: [
      {
        q: 'How is `NoSuchMethodError` different from `NoSuchMethodException`?',
        a: `\`NoSuchMethodException\` is a checked exception from reflection, such as \`getMethod(...)\` with a name that does not exist, and your code handles it. \`NoSuchMethodError\` is a \`LinkageError\` thrown by the JVM when compiled bytecode calls a method the loaded class does not have. The first is a failed lookup; the second is a broken build.`,
      },
      {
        q: 'Which related errors point to the same kind of problem?',
        a: `\`NoClassDefFoundError\`, \`AbstractMethodError\`, \`IncompatibleClassChangeError\` and \`NoSuchFieldError\` are all \`LinkageError\`s: the classes on the run-time classpath do not match what the code was compiled against. Debug them the same way, starting from which jar each class came from.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'production-debugging question in SDE-2 deep dives',
    modules: ['m01', 'm03'],
  },
  {
    id: 'iq-java-39',
    cat: 'java',
    q: 'A service keeps 10 million SKU-to-stock entries in a `HashMap` and needs a huge heap. Why, and what would you do?',
    answer: `Because a \`HashMap\` stores objects, not numbers. A class histogram of a \`HashMap<String, Integer>\` with a million 14-character SKU keys on JDK 25 shows about 114 bytes per entry: a 32-byte \`HashMap$Node\`, a 24-byte \`String\` plus a 32-byte byte array for its characters, a 16-byte \`Integer\`, and about 8 bytes of table slots. The payload, a stock count, is 4 bytes. Ten million entries are over a gigabyte of live data, and every entry is several objects the GC must trace.

What I would do, in order:

1. Question the design. Stock is shared across instances of \`inventory-service\`, so it belongs in PostgreSQL, with Redis in front if reads are hot; a copy in each pod is only a cache.
2. If the data must stay in memory, change the representation. Map each SKU to a dense \`int\` id once, then hold the stock in an \`int[]\`, 4 bytes per entry, or in a primitive \`int\`-to-\`int\` map from a library such as fastutil, which stores plain arrays and no object per entry.
3. Take the cheaper wins: avoid boxing the values, deduplicate repeated strings while loading, and on JDK 25 try \`-XX:+UseCompactObjectHeaders\`, which shrinks each node to 24 bytes (about 106 bytes per entry in the same test) and becomes the default in JDK 27.

On the real service I confirm with \`jcmd <pid> GC.class_histogram\` before and after; \`HashMap$Node\`, \`String\` and \`byte[]\` at the top tell the story.`,
    why: `The interviewer checks whether you can reason about object overhead and choose a representation. A 3 says "use a smaller map". A 4 estimates the cost per entry from the objects involved, questions whether the data belongs in the heap at all, proposes a primitive layout, and verifies with a class histogram. The trap is raising \`-Xmx\` and calling it fixed: the live set still has to be traced and still has to fit the container. [Lesson 12.3](#/learn/m12/l12-3) covers object headers.`,
    followUps: [
      {
        q: 'Why does `new HashMap<>(10_000_000)` not fix the memory problem?',
        a: `Pre-sizing avoids the resizes while loading, which saves CPU and temporary garbage, but the steady state holds the same nodes, keys and boxed values. \`new HashMap<>(n)\` treats \`n\` as a capacity, so it still resizes once the load factor is reached; \`HashMap.newHashMap(n)\` sizes for \`n\` entries, but the memory per entry barely changes.`,
      },
      {
        q: 'How would you share this data between eight pods?',
        a: `Not by holding eight full copies. Keep the source of truth in PostgreSQL, put hot reads behind Redis or a small per-pod Caffeine cache with a size limit and expiry, and accept a defined staleness for reads. The reservation itself must go to the database, because only the database sees every pod's updates.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Scenario',
    freq: 'Rarely',
    freqNote: 'appears in memory and collections deep dives, rarely as a standalone question',
    modules: ['m01', 'm12'],
  },
];
