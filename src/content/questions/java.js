// java.js · interview questions on Java for DSA: collection APIs and their traps, numbers, strings,
// input and output, recursion and the stack (AUTHORING §6).
// Every claim about Java's behaviour or the JDK was checked against the JDK 21 source or a JDK 21
// run; the programs, the expected outputs and the source checks are in practice/banks/questions/
// (rerun with: node practice/banks/questions/verify.mjs). "A recorded run" means one of those
// programs on JDK 21 (64-bit HotSpot, compressed references); timings vary by machine.
export default [
  // ---------------------------------------------------------------- collections: choosing and traps
  {
    id: "java-stack-queue", category: "java", module: "m02", lesson: "m02-l4", difficulty: 1, frequency: "very common", must: 3,
    q: "<code>ArrayDeque</code>, <code>LinkedList</code> or <code>Stack</code> for a stack or a queue: which, and why?",
    answer: `<p><code>ArrayDeque</code> for both. It is a circular array, O(1) amortised at both ends, allocates no node per element, and rejects <code>null</code>, so <code>poll()</code> returning <code>null</code> can only mean empty. Its own documentation says it is likely to be faster than <code>Stack</code> as a stack and than <code>LinkedList</code> as a queue. As a stack I call <code>push</code>, <code>pop</code> and <code>peek</code>; as a queue <code>offer</code>, <code>poll</code> and <code>peek</code>.</p>
<p><code>Stack</code> extends <code>Vector</code>: its operations take a lock on every call (<code>pop</code> and <code>peek</code> are synchronised methods, and <code>push</code> goes through <code>Vector</code>'s synchronised <code>addElement</code>), which a single-threaded algorithm does not need, and it is also a <code>List</code>, so <code>add(0, 99)</code> or <code>get(0)</code> reach under the top; it even prints bottom first, [1, 2, 3] after pushing 1, 2, 3, where an <code>ArrayDeque</code> prints [3, 2, 1]. The JDK's <code>Stack</code> documentation itself recommends a <code>Deque</code>. <code>LinkedList</code> works, but pays a 24-byte node per element and accepts <code>null</code>.</p>`,
    why: `<p>A stack and a queue only touch the ends, and a circular array makes both ends cheap without moving elements: head and tail indices wrap around, and the array grows by a constant factor when full. A linked list gives the same O(1) bounds with an allocation and three references per element and worse locality. One trap remains with a deque: <code>push</code> works at the front and <code>offer</code> at the back, so mixing them on one deque mixes two orders. In a recorded run, push 1, offer 2, push 3 gave [3, 1, 2], and <code>poll()</code> returned 3.</p>`,
    followups: [
      { q: "What do <code>poll</code>, <code>pop</code> and <code>peek</code> do on an empty <code>ArrayDeque</code>?", a: "<code>poll</code> and <code>peek</code> return <code>null</code>; <code>pop</code>, <code>remove</code> and <code>element</code> throw <code>NoSuchElementException</code>. An empty <code>Stack</code> throws <code>EmptyStackException</code> from <code>pop</code>." },
      { q: "When would you still use a <code>LinkedList</code> as a queue?", a: "When the queue must hold <code>null</code> elements, or when you need <code>List</code> operations on the same object, such as removing through a <code>ListIterator</code>. For BFS and simulations, <code>ArrayDeque</code>." }
    ]
  },
  {
    id: "java-integer-cache", category: "java", module: "m02", lesson: "m02-l4", difficulty: 1, frequency: "common", must: 6,
    q: "Why can <code>Integer a = 1000, b = 1000; a == b</code> be false, and where does this bite in DSA code?",
    answer: `<p><code>==</code> on two <code>Integer</code>s compares references, not values. Autoboxing calls <code>Integer.valueOf</code>, which always returns cached objects for −128 to 127 and normally creates new ones outside that range. So <code>100 == 100</code> is true and <code>1000 == 1000</code> is false; <code>a.equals(b)</code> is true in both cases.</p>
<p>It bites when both sides are boxed: <code>map.get(a) == map.get(b)</code>, comparing two frequency maps in an anagram or window check, <code>stack.peek() == queue.peek()</code>, or elements of an <code>Integer[]</code>. Small tests pass because small counts are cached; in a recorded run two maps holding a count of 127 compared equal with <code>==</code>, and with 128 they did not. I compare with <code>equals</code>, <code>Objects.equals</code> when <code>null</code> is possible, or unbox first: <code>int x = map.get(a);</code>.</p>`,
    why: `<p>The cache exists because <code>Integer.valueOf</code> is specified to cache −128 to 127 (the JDK 21 source states that range and reads the upper end from a property). Outside it, two boxings of the same value are usually two objects, and <code>==</code> asks whether they are the same object. If one side is a primitive <code>int</code>, the other is unboxed and the comparison is numeric, which is why <code>int 1000 == Integer 1000</code> is true. The cache's upper end can even be raised: with <code>-XX:AutoBoxCacheMax=1000</code>, the recorded run printed true for 1000 == 1000, which shows the result depends on a JVM setting and must never be relied on.</p>`,
    followups: [
      { q: "Does <code>Long</code> behave the same way?", a: "Yes: <code>Long.valueOf</code> also caches −128 to 127, so <code>127L == 127L</code> is true and <code>128L == 128L</code> is false for boxed values. And <code>Long.valueOf(5).equals(5)</code> is false, because 5 boxes to an <code>Integer</code>." },
      { q: "Why not write <code>new Integer(x)</code> to make comparisons predictable?", a: "That constructor has been deprecated for removal since Java 9, and it would make <code>==</code> always false rather than always correct. The fix is to compare values, not to control identity." }
    ]
  },
  {
    id: "java-comparator-subtraction", category: "java", module: "m07", lesson: "m07-l2", difficulty: 1, frequency: "common",
    q: "What is wrong with writing a comparator as <code>(a, b) -&gt; a - b</code>?",
    answer: `<p>The subtraction overflows when the values are far apart, and then the sign is wrong. 2 000 000 000 − (−2 000 000 000) is 4·10<sup>9</sup>, which does not fit in an <code>int</code> and wraps to −294 967 296, so the comparator claims the larger value is smaller. In a recorded run, [−2000000000, 2000000000, 0] sorted with it came back as [0, 2000000000, −2000000000]; on 20 arrays of 2 000 random <code>int</code>s, 3 sorts threw "Comparison method violates its general contract!" and the other 17 returned unsorted arrays.</p>
<p>I write <code>Integer.compare(a, b)</code>, <code>Comparator.comparingInt(Booking::fare)</code>, or <code>Comparator.reverseOrder()</code> for descending order, which are correct for every value and just as short.</p>`,
    why: `<p>A comparator must give opposite signs for (a, b) and (b, a) and must be transitive. With overflow, both fail: the wrapped differences can make a &lt; b, b &lt; c and c &lt; a at the same time, so no order is consistent with all the answers. Merge-based sorts then either detect the inconsistency (TimSort throws when its run invariants break) or silently produce whatever order the comparisons led to. <code>Integer.compare</code> compares instead of subtracting, so it never overflows.</p>`,
    followups: [
      { q: "How do you sort by fare descending, then by PNR ascending?", a: "<code>Comparator.comparing(Booking::fare, Comparator.reverseOrder()).thenComparing(Booking::pnr)</code>, or <code>comparingInt(Booking::fare).reversed().thenComparing(Booking::pnr)</code>. Putting <code>.reversed()</code> at the very end reverses both keys: a recorded run gave P2 P1 P4 P3 instead of P1 P2 P3 P4." },
      { q: "Is subtraction ever safe in a comparator?", a: "Only when both values are known to be small enough that the difference cannot overflow, for example two non-negative ints. <code>Integer.compare</code> costs nothing in readability, so there is no reason to take the risk." }
    ]
  },
  {
    id: "java-remove-index", category: "java", module: "m02", lesson: "m02-l4", difficulty: 1, frequency: "occasional",
    q: "What does <code>list.remove(1)</code> do on a <code>List&lt;Integer&gt;</code>, and how do you remove the value 1?",
    answer: `<p><code>List</code> has two methods: <code>remove(int index)</code> and <code>remove(Object o)</code>. An <code>int</code> argument matches the index version exactly, so it wins: on [10, 20, 30], <code>list.remove(1)</code> removes 20 and leaves [10, 30]. To remove a value I pass an object: <code>list.remove(Integer.valueOf(10))</code> left [20, 30] in a recorded run, and <code>list.remove((Integer) x)</code> does the same.</p>
<p>A <code>Set&lt;Integer&gt;</code> has no index version, so <code>set.remove(1)</code> boxes the 1 and removes the value. The trap is specific to lists, and it is silent: the wrong element disappears and nothing fails until an answer is wrong.</p>`,
    why: `<p>Java picks an overload in phases: first among methods that apply without boxing, and only then with boxing. <code>remove(int)</code> applies to an <code>int</code> argument in the first phase, so <code>remove(Object)</code> is never considered. With an <code>Integer</code> argument, <code>remove(Object)</code> applies directly, so the value version runs. The same reasoning explains why <code>list.indexOf(1)</code> is fine: there is only one <code>indexOf</code>, taking <code>Object</code>.</p>`,
    followups: [
      { q: "What goes wrong when you remove by index inside a forward index loop?", a: "After <code>remove(i)</code> the next element moves to index i, and <code>i++</code> skips it. Loop backwards, or use <code>removeIf</code>, which also avoids the O(n) shift per removal." },
      { q: "What does <code>remove</code> cost on an <code>ArrayList</code>?", a: "O(n − i) for an index, because the tail shifts left, and O(n) for a value, because it first scans with <code>equals</code>. Removing from the end is O(1)." }
    ]
  },
  {
    id: "java-mutable-keys", category: "java", module: "m02", lesson: "m02-l4", difficulty: 2, frequency: "common",
    q: "What happens if you change an object after using it as a <code>HashMap</code> key or <code>HashSet</code> element?",
    answer: `<p>It stays filed under its old hash code, so the collection can no longer find it. In a recorded run I added the list [1, 2] to a <code>HashSet</code> and then appended 3 to it: <code>contains(route)</code> and <code>contains(List.of(1, 2, 3))</code> were both false, and adding the same list again made a set of size 2 holding two equal lists. A <code>TreeMap</code> key whose compared fields change breaks the tree's order in the same way.</p>
<p>So keys must not change while they are inside: use immutable keys such as <code>String</code>, records with final fields, <code>List.of</code> or <code>List.copyOf</code>, or remove the key, change it and put it back.</p>`,
    why: `<p>A hash collection picks the bucket once, at insertion, from <code>hashCode()</code>, and <code>HashMap</code> stores that hash in the entry. A later lookup computes the hash from the object's current state, goes to a different bucket and never sees the old entry; even when it lands in the same bucket, the stored hash no longer matches. Nothing in the collection is told that the key changed, so nothing moves. The same is true of any structure that orders or places elements by their content when they arrive, including <code>PriorityQueue</code>.</p>`,
    followups: [
      { q: "Is a record always a safe key?", a: "Its fields are final, but if a field refers to a mutable object such as an <code>ArrayList</code>, changing that list changes the record's hash code. Copy such fields in the constructor with <code>List.copyOf</code>." },
      { q: "What happens if you change the priority of an element inside a <code>PriorityQueue</code>?", a: "Nothing re-sifts it, so <code>poll</code> can return the wrong element: in a recorded run a train whose delay was raised from 10 to 90 minutes inside the heap was still polled first. Remove it and offer it again, or use lazy deletion." }
    ]
  },
  {
    id: "java-array-keys", category: "java", module: "m05", lesson: "m05-l3", difficulty: 1, frequency: "common",
    q: "Can you use an <code>int[]</code> as a <code>HashMap</code> key, for example a grid cell <code>{r, c}</code>?",
    answer: `<p>It compiles but does not work as intended: arrays keep <code>Object</code>'s identity-based <code>equals</code> and <code>hashCode</code>, so only the very same array object finds the entry. In a recorded run, <code>map.get(new int[]{2, 3})</code> returned <code>null</code> after putting another <code>{2, 3}</code>, and <code>new int[]{2, 3}.equals(new int[]{2, 3})</code> was false, while <code>Arrays.equals</code> was true.</p>
<p>Keys with value equality work: <code>List.of(2, 3)</code> or <code>record Cell(int r, int c)</code> both found the entry. For grids I usually encode the cell as an <code>int</code>, r · cols + c, which is fast and has a unique hash, and keep the record for readability when the map is small.</p>`,
    why: `<p>A hash map finds a key by <code>hashCode</code> and confirms it with <code>equals</code>. Arrays do not override either method, so two arrays with the same contents have unrelated identity hash codes and are never equal. <code>Arrays.hashCode</code> and <code>Arrays.equals</code> compute content-based values, but the map does not call them; a wrapper class or a record has to. Encoding the cell as one number avoids the object entirely and turns the key into the array index for visited and distance arrays.</p>`,
    followups: [
      { q: "How do you key anagram groups?", a: "By a value that equal anagrams share: the sorted letters as <code>new String(chars)</code> (\"rail\" gives \"ailr\"), or the 26 counts turned into a string. Never <code>chars.toString()</code>, which gives \"[C@…\", an identity string." },
      { q: "Why does printing a 2-D array show <code>[[I@…</code>?", a: "<code>Arrays.toString</code> calls <code>toString</code> on each row, and an <code>int[]</code> has only the identity version. <code>Arrays.deepToString(grid)</code> prints the contents." }
    ]
  },
  {
    id: "java-equals-hashcode", category: "java", module: "m02", lesson: "m02-l5", difficulty: 1, frequency: "very common",
    q: "What is the <code>equals</code> and <code>hashCode</code> contract, and what breaks if you override only <code>equals</code>?",
    answer: `<p>Objects that are equal must have equal hash codes; unequal objects may share one. <code>equals</code> must be reflexive, symmetric, transitive and consistent, false for <code>null</code>, and both results must stay stable while the object is in a hash collection. If I override only <code>equals</code>, two equal objects keep different identity hash codes, so a <code>HashSet</code> looks in the wrong bucket: in a recorded run <code>new Point(1, 2).equals(new Point(1, 2))</code> was true, but a set containing one did not contain the other.</p>
<p>In interview code I use a record, which generates consistent <code>equals</code>, <code>hashCode</code> and <code>toString</code> from its fields, or <code>Objects.equals</code> and <code>Objects.hash</code> in a class.</p>`,
    why: `<p>Hashing narrows the search to one bucket by hash code and only then asks <code>equals</code>. If equal objects can have different hash codes, they usually land in different buckets, and <code>equals</code> is never called on the pair, so duplicates appear and lookups miss. The reverse is allowed because collisions are resolved by <code>equals</code> inside the bucket; they only cost time. A constant <code>hashCode</code> is legal but sends every key to one bucket.</p>`,
    followups: [
      { q: "What does a constant <code>hashCode</code> cost?", a: "Every key collides. The bucket becomes a tree bin, O(log n) per lookup for <code>Comparable</code> keys and up to O(n) otherwise: a recorded run made about 5 000 <code>equals</code> calls per <code>get</code> with 10 000 such keys that were not <code>Comparable</code>." },
      { q: "What about <code>compareTo</code>?", a: "For <code>TreeMap</code> and <code>TreeSet</code>, <code>compareTo</code> (or the comparator) decides equality, so it should return 0 exactly when <code>equals</code> is true; otherwise the same data behaves differently in a <code>HashSet</code> and a <code>TreeSet</code>." }
    ]
  },
  {
    id: "java-concurrent-modification", category: "java", module: "m02", lesson: "m02-l4", difficulty: 2, frequency: "common",
    q: "Why does removing from a list inside a for-each loop throw <code>ConcurrentModificationException</code>, and how do you remove safely?",
    answer: `<p>A for-each loop uses an iterator, and the iterator remembers the list's modification count. <code>list.remove(x)</code> changes that count, and the iterator's next <code>next()</code> sees the mismatch and throws, with no second thread involved; a recorded run removing the even values of [1, 2, 3, 4] threw. There is a quirk: removing the second-to-last element does not throw, because <code>hasNext()</code> just compares the cursor with the new size, so the loop ends early and silently skips the last element. In the run, removing 2 from [1, 2, 3] gave [1, 3] without ever visiting 3.</p>
<p>Safe ways: <code>list.removeIf(x -&gt; x % 2 == 0)</code>, an explicit <code>Iterator</code> with <code>it.remove()</code>, or a backwards index loop. For maps, <code>map.values().removeIf(...)</code> or <code>map.entrySet().removeIf(...)</code>.</p>`,
    why: `<p>Java's collection iterators are fail-fast: rather than continuing over a structure whose shape has changed under them, which could skip or repeat elements, they check a counter and stop. The check is best effort, and the documentation says the behaviour cannot be guaranteed, which is exactly the second-to-last case. <code>Iterator.remove</code> is allowed because it updates the iterator's expected count along with the list, and <code>removeIf</code> works inside the collection in one pass.</p>`,
    followups: [
      { q: "Can a read cause this exception?", a: "Yes, in an access-order <code>LinkedHashMap</code>: <code>get</code> moves the entry, which is a structural change, so calling <code>get</code> while iterating its key set threw <code>ConcurrentModificationException</code> in a recorded run." },
      { q: "Does modifying the values of existing entries during iteration throw?", a: "No. <code>map.put</code> on an existing key or <code>entry.setValue</code> does not change the structure, so it is allowed; adding or removing keys is not." }
    ]
  },
  {
    id: "java-aslist-listof", category: "java", module: "m02", lesson: "m02-l4", difficulty: 2, frequency: "common",
    q: "How do <code>Arrays.asList</code>, <code>List.of</code> and <code>new ArrayList&lt;&gt;(...)</code> differ?",
    answer: `<p><code>Arrays.asList</code> returns a fixed-size view of the array: <code>set</code> and sorting work, <code>add</code> and <code>remove</code> throw <code>UnsupportedOperationException</code>, and writes go through to the array, so changing <code>backing[0]</code> to 100 showed up in the list in a recorded run. It allows <code>null</code>. <code>List.of</code> returns an unmodifiable list that rejects <code>null</code>: <code>List.of(1, null)</code> threw, and so did <code>List.of(1, 2).contains(null)</code>. <code>new ArrayList&lt;&gt;(List.of(...))</code> is the mutable one.</p>
<p>Two more differences matter. <code>Collections.unmodifiableList(src)</code> is a read-only view that shows later changes to <code>src</code>, while <code>List.copyOf(src)</code> is a snapshot: after <code>src.add(3)</code> they showed [1, 2, 3] and [1, 2]. And <code>Arrays.asList(int[])</code> is a <code>List&lt;int[]&gt;</code> with one element.</p>`,
    why: `<p>The behaviour follows from what each method returns. <code>Arrays.asList</code> wraps the original array without copying, and an array cannot change length, so the list cannot either. The <code>List.of</code> family returns compact immutable classes that reject <code>null</code> everywhere, including in <code>contains</code> and <code>indexOf</code>, which call <code>Objects.requireNonNull</code> in the JDK 21 source. Generics need reference types, so with an <code>int[]</code> the type parameter becomes <code>int[]</code> itself instead of boxing each element.</p>`,
    followups: [
      { q: "How do you turn an <code>int[]</code> into a <code>List&lt;Integer&gt;</code>?", a: "<code>Arrays.stream(a).boxed().toList()</code> for an unmodifiable list, or collect into an <code>ArrayList</code> if you need to change it; each value is boxed." },
      { q: "Is the list from <code>stream.toList()</code> mutable?", a: "No: <code>Stream.toList()</code> returns an unmodifiable list, and <code>add</code> threw <code>UnsupportedOperationException</code> in a recorded run. <code>collect(Collectors.toCollection(ArrayList::new))</code> gives a mutable one." }
    ]
  },
  {
    id: "java-aliasing", category: "java", module: "m02", lesson: "m02-l3", difficulty: 1, frequency: "common",
    q: "Why does <code>Arrays.fill(adj, new ArrayList&lt;&gt;())</code> give every vertex the same neighbours?",
    answer: `<p>Because it creates one list and copies the reference to that single list into every slot. In a recorded run, after <code>adj[0].add(7)</code> every vertex showed [7]; <code>Collections.nCopies(3, new ArrayList&lt;&gt;())</code> did the same. Each vertex needs its own list: <code>for (int i = 0; i &lt; n; i++) adj[i] = new ArrayList&lt;&gt;();</code>.</p>
<p>The same aliasing appears whenever a reference is copied instead of an object: <code>int[] b = a</code> makes b another name for a (setting <code>b[0] = 50</code> changed a), <code>grid.clone()</code> copies only the row references (a change through the copy changed the original grid), and in backtracking <code>res.add(path)</code> stores the one list that keeps changing: subsets of [1, 2] came out as [[], [], [], []] until I added <code>new ArrayList&lt;&gt;(path)</code>.</p>`,
    why: `<p>Java variables, array slots and collection elements hold references to objects, and assignment or <code>fill</code> copies the reference. Two references to one object see each other's changes, which is fine when intended and a bug when you meant two objects. <code>clone</code> on an array is shallow by definition: a new outer array with the same element values, which for a 2-D array are the row references.</p>`,
    followups: [
      { q: "How do you deep-copy an <code>int[][]</code>?", a: "Clone each row: <code>for (int i = 0; i &lt; n; i++) copy[i] = grid[i].clone();</code>. <code>Arrays.copyOf(grid, n)</code> is shallow too." },
      { q: "Why does the backtracking result end up full of empty lists?", a: "Every result entry is the same <code>path</code> object, and the backtracking removes every element it added, so at the end that one list is empty and every entry shows it. Copying when recording freezes each answer." }
    ]
  },
  {
    id: "java-comparator-equals", category: "java", module: "m15", lesson: "m15-l3", difficulty: 2, frequency: "occasional",
    q: "What happens when a <code>TreeSet</code>'s comparator says two different elements are equal?",
    answer: `<p>The set treats them as duplicates and keeps only the first, because sorted collections use the comparator, not <code>equals</code>. In a recorded run a <code>TreeSet</code> ordered by name length, given Pune, Agra, Surat, Delhi and Goa, kept [Goa, Pune, Surat]; a <code>TreeSet&lt;int[]&gt;</code> ordered by <code>p[0]</code> kept one of {5, 1} and {5, 2}; and a case-insensitive <code>TreeMap</code> given PUNE and then pune kept one entry, PUNE=200, the first key with the second value. A <code>PriorityQueue</code> with the same comparator kept both, because it is not a set.</p>
<p>The fix is a comparator that is a total order on everything that makes elements different: add tie-breakers with <code>thenComparing</code>, such as an id or an index.</p>`,
    why: `<p>A sorted set finds an element's place by comparing, and a comparison of 0 means "this place is taken". The <code>TreeMap</code> documentation says the ordering must be consistent with <code>equals</code> for the map to behave as a correct <code>Map</code>; with an inconsistent comparator it still works, but by the comparator's idea of equality. This is easy to hit in sweep-line code that keeps events in a <code>TreeSet</code> ordered by time: two events at the same time collapse into one unless the comparator also compares ids.</p>`,
    followups: [
      { q: "Does a <code>HashSet</code> care about the comparator?", a: "No: it uses <code>equals</code> and <code>hashCode</code>, so the same elements can be distinct in a <code>HashSet</code> and duplicates in a <code>TreeSet</code>. Making <code>compareTo</code> consistent with <code>equals</code> avoids the surprise." },
      { q: "How do you keep a sorted multiset in Java?", a: "A <code>TreeMap&lt;Integer, Integer&gt;</code> from value to count (<code>merge(v, 1, Integer::sum)</code>, and remove the key when its count reaches 0), or a <code>TreeSet</code> of (value, unique id) pairs." }
    ]
  },
  {
    id: "java-sort-descending", category: "java", module: "m07", lesson: "m07-l2", difficulty: 1, frequency: "common",
    q: "How do you sort an <code>int[]</code> in descending order in Java?",
    answer: `<p>Not with a comparator: there is no <code>Arrays.sort(int[], Comparator)</code>, and <code>Arrays.sort(fares, Collections.reverseOrder())</code> does not compile ("no suitable method found for sort(int[],Comparator&lt;Object&gt;)"). I sort ascending and reverse in place with two indices, which is O(n log n) plus O(n) with no boxing. Negating, sorting and negating back looks clever but breaks on <code>Integer.MIN_VALUE</code>, whose negation is itself: in a recorded run [3, −1, MIN_VALUE, 7] came out as [MIN_VALUE, 7, 3, −1].</p>
<p>If I need a comparator anyway, I box: an <code>Integer[]</code> sorted with <code>Collections.reverseOrder()</code> works, at the cost of an object per value and the object sort. For arrays of pairs such as intervals, <code>Arrays.sort(trips, Comparator.comparingInt(t -&gt; t[0]))</code> is fine, because each <code>int[]</code> row is an object.</p>`,
    why: `<p>Comparators are generic, <code>Comparator&lt;T&gt;</code>, and generics work only with reference types, so the primitive sorts offer only ascending order. Reversing after sorting is correct for any values because it only moves elements. Negation is not a bijection on <code>int</code>: the range is −2<sup>31</sup> to 2<sup>31</sup> − 1, so −(−2<sup>31</sup>) overflows back to −2<sup>31</sup>, and that one value keeps its place at the front.</p>`,
    followups: [
      { q: "How do you sort (value, index) pairs without boxing?", a: "Pack each pair into a <code>long</code>, <code>(long) value &lt;&lt; 32 | index</code>, sort the <code>long[]</code> and unpack with <code>(int) (x &gt;&gt; 32)</code> and <code>(int) x</code>; with non-negative indices this orders by value and then index, negative values included, which a recorded run checked against a stable index sort." },
      { q: "How do you sort indices by their values?", a: "Box the indices: <code>Integer[] idx</code> sorted with <code>Comparator.comparingInt(i -&gt; values[i])</code>. The object sort is stable, so equal values keep index order." }
    ]
  },
  {
    id: "java-binary-search-api", category: "java", module: "m08", lesson: "m08-l2", difficulty: 2, frequency: "occasional",
    q: "What does <code>Arrays.binarySearch</code> return when the key is missing, and what about duplicates?",
    answer: `<p>When the key is present it returns an index of some matching element, with no promise about which one: on [10, 20, 20, 20, 30], searching 20 returned 2 in a recorded run, the middle one. When the key is missing it returns −(insertion point) − 1, where the insertion point is the index of the first element greater than the key: 25 gave −5 (insertion point 4) and 5 gave −1.</p>
<p>So for "first occurrence", "lower bound" or "count of values below x" I write my own boundary search, or use <code>TreeSet</code> and <code>TreeMap</code> methods such as <code>ceiling</code> and <code>floor</code>. The input must be sorted: on [3, 1, 2], searching 3 returned −4, "not found", although 3 sits at index 0.</p>`,
    why: `<p>The method is a plain binary search that stops at the first probe that matches, so which duplicate it hits depends on the probe sequence. The encoding −(insertion point) − 1 is always negative, even for insertion point 0, so a single <code>int</code> tells found from missing and still carries the position: the insertion point is −(result + 1). On unsorted input the halving logic discards parts of the array based on a comparison that no longer means anything, so the answer is undefined.</p>`,
    followups: [
      { q: "How do you find the first occurrence of x yourself?", a: "Search the half-open range [0, n) for the first index with a[i] ≥ x, using <code>hi = mid</code> when a[mid] ≥ x and <code>lo = mid + 1</code> otherwise; then check that lo &lt; n and a[lo] == x." },
      { q: "How do you count the values in [a, b] in a sorted array?", a: "lowerBound(b + 1) − lowerBound(a), two boundary searches in O(log n); with <code>binarySearch</code> alone, duplicates make the returned index useless for counting." }
    ]
  },
  // ---------------------------------------------------------------- numbers
  {
    id: "java-overflow", category: "java", module: "m02", lesson: "m02-l1", difficulty: 2, frequency: "very common", must: 34,
    q: "How do you avoid overflow in sums, products and modular arithmetic in Java?",
    answer: `<p>First I check the ranges: <code>int</code> holds about ±2.1·10<sup>9</sup> and <code>long</code> about ±9.2·10<sup>18</sup>. Sums of many values go in a <code>long</code>: 10<sup>5</sup> fares of 10<sup>9</sup> summed to 276 447 232 in an <code>int</code> in a recorded run. Products need the cast before the multiplication: <code>(long) a * b</code> gave 10 000 000 000 for a = b = 100 000, while <code>(long) (a * b)</code> gave 1 410 065 408, because the product was computed in <code>int</code> and then widened.</p>
<p>With a modulus such as 10<sup>9</sup> + 7, I reduce after every addition and multiplication: two reduced values multiply to less than 10<sup>18</sup>, which fits in a <code>long</code>, but a sum of 20 unreduced products wrapped to a wrong positive number. For subtraction I write <code>(a - b + MOD) % MOD</code> or <code>Math.floorMod(a - b, MOD)</code>, because <code>%</code> keeps the sign. In tests, <code>Math.addExact</code> and <code>Math.multiplyExact</code> throw <code>ArithmeticException</code> on overflow instead of wrapping.</p>`,
    why: `<p>Java integer arithmetic is two's complement and wraps silently: there is no overflow exception, and <code>Integer.MIN_VALUE / -1</code> even returns <code>Integer.MIN_VALUE</code>. The type of an expression is decided by its operands, not by the variable it is assigned to, so <code>int * int</code> overflows before any widening. Reducing modulo m after each step keeps every intermediate value below m², which for m ≈ 10<sup>9</sup> is safely inside <code>long</code>. A wrapped value can come out positive, as the 20 products did, so the sign of the result proves nothing.</p>`,
    followups: [
      { q: "How do you detect overflow without exceptions?", a: "Check before the operation: for non-negative a and b, <code>a &gt; Long.MAX_VALUE - b</code> means a + b overflows and <code>a &gt; Long.MAX_VALUE / b</code> means a · b does. Beyond <code>long</code>, use <code>BigInteger</code>." },
      { q: "What overflows in <code>(lo + hi) / 2</code>?", a: "The sum: with lo = 1.5·10<sup>9</sup> and hi = 2·10<sup>9</sup> it gave −397 483 648 in a recorded run. <code>lo + (hi - lo) / 2</code> stays in range." }
    ]
  },
  {
    id: "java-negative-modulo", category: "java", module: "m02", lesson: "m02-l1", difficulty: 1, frequency: "common",
    q: "What does <code>-7 % 2</code> give in Java, and how do you get a non-negative remainder?",
    answer: `<p>−1. Java's <code>/</code> rounds toward zero, so −7 / 2 is −3, and <code>%</code> is defined to match, so the remainder has the sign of the dividend: −7 % 2 is −1 and 7 % −3 is 1. <code>Math.floorDiv</code> and <code>Math.floorMod</code> round toward negative infinity instead: floorDiv(−7, 2) is −4 and floorMod(−7, 2) is 1, all from a recorded run.</p>
<p>This matters for circular indices (<code>(i - 1 + n) % n</code>), shifting letters back (<code>((c - 'a' - k) % 26 + 26) % 26</code>), modular subtraction and bucket indices from hash codes, which can be negative: I use <code>Math.floorMod(h, n)</code>. For rounding up a positive division I write <code>(a + b - 1) / b</code>, or <code>Math.ceilDiv</code>, available since Java 18.</p>`,
    why: `<p>The language guarantees (a / b) · b + a % b == a, and with truncating division that forces the remainder to take the dividend's sign. floorMod keeps the same identity with floor division, so its result has the sign of the divisor and, for a positive modulus, lies in [0, m). The two-step form (x % m + m) % m does the same by hand: x % m lies strictly between −m and m, adding m makes it positive, and the second % brings it below m.</p>`,
    followups: [
      { q: "What is <code>Math.floorMod(7, -3)</code>?", a: "−2: floorMod takes the sign of the divisor, so with a negative modulus the result is in (m, 0]. With the usual positive modulus this never comes up." },
      { q: "Why is <code>Math.abs(h) % n</code> not a safe bucket index?", a: "<code>Math.abs(Integer.MIN_VALUE)</code> is still negative, and some real hash codes equal it: \"polygenelubricants\".hashCode() is −2 147 483 648, and <code>Math.abs(h) % 10</code> was −8 in a recorded run. <code>Math.floorMod(h, n)</code> gave 2." }
    ]
  },
  {
    id: "java-abs-min-value", category: "java", module: "m02", lesson: "m02-l1", difficulty: 2, frequency: "occasional",
    q: "Why can <code>Math.abs</code> return a negative number, and where does that bite?",
    answer: `<p>Because <code>int</code> has one more negative value than positive ones: −2<sup>31</sup> has no positive counterpart. <code>Math.abs(Integer.MIN_VALUE)</code> returns −2 147 483 648, as its documentation warns, and <code>-Integer.MIN_VALUE</code> is the same value. <code>Math.absExact</code> throws instead.</p>
<p>It bites in three common places in DSA code: hash-based indices, where <code>Math.abs(h) % n</code> can be negative (for "polygenelubricants", whose hash code is exactly <code>Integer.MIN_VALUE</code>, it gave −8 for n = 10); differences such as <code>Math.abs(a - b)</code>, where the subtraction overflows before <code>abs</code> sees it; and the negate-to-sort-descending trick, where MIN_VALUE stays at the front. I use <code>Math.floorMod(h, n)</code>, <code>Math.abs((long) a - b)</code> and an explicit reverse.</p>`,
    why: `<p>In two's complement, negation is "flip all bits and add one". For 1000…0 (−2<sup>31</sup>) that gives 0111…1 + 1 = 1000…0 again, so the value is its own negation. <code>Math.abs</code> is defined as the negation for negative inputs, so it inherits the case. The same holds for <code>long</code> with <code>Long.MIN_VALUE</code>.</p>`,
    followups: [
      { q: "Why does <code>(h &amp; 0x7fffffff) % n</code> work as a bucket index?", a: "Clearing the sign bit gives a non-negative value from 0 to 2<sup>31</sup> − 1, so the remainder is in [0, n). It maps h and h + 2<sup>31</sup> to the same value, which is harmless for hashing." },
      { q: "How do you compute |a − b| for any two ints?", a: "In <code>long</code>: <code>Math.abs((long) a - b)</code>; the difference of two ints always fits in a <code>long</code>, and so does its absolute value." }
    ]
  },
  {
    id: "java-shifts", category: "java", module: "m02", lesson: "m02-l2", difficulty: 2, frequency: "occasional",
    q: "What do <code>1 &lt;&lt; 31</code>, <code>1 &lt;&lt; 32</code> and <code>-8 &gt;&gt;&gt; 1</code> evaluate to in Java?",
    answer: `<p><code>1 &lt;&lt; 31</code> is −2 147 483 648, because bit 31 is the sign bit. <code>1 &lt;&lt; 32</code> is 1, not 0: for an <code>int</code> Java uses only the low five bits of the shift distance, so 32 acts as 0 and 33 as 1 (<code>1 &lt;&lt; 33</code> was 2 in a recorded run). Masks over more than 31 elements need <code>long</code> and <code>1L &lt;&lt; k</code>: <code>1L &lt;&lt; 32</code> is 4 294 967 296, while <code>(long) (1 &lt;&lt; 40)</code> is 256, because the shift happens in <code>int</code> first.</p>
<p><code>&gt;&gt;</code> shifts in copies of the sign bit, so −8 &gt;&gt; 1 is −4; <code>&gt;&gt;&gt;</code> shifts in zeros, so −8 &gt;&gt;&gt; 1 is 2 147 483 644 and −1 &gt;&gt;&gt; 28 is 15. <code>&gt;&gt;&gt; 1</code> also gives a safe midpoint, <code>(lo + hi) &gt;&gt;&gt; 1</code>, for non-negative bounds.</p>`,
    why: `<p>The Java language defines the shift distance as masked: low five bits for <code>int</code>, low six for <code>long</code>. That makes shifts cheap on hardware but turns "shift by 32" into "shift by 0". An arithmetic right shift divides by two rounding toward negative infinity, which keeps negative numbers negative; a logical shift treats the bits as unsigned. The midpoint trick works because lo + hi for non-negative ints is at most 2<sup>32</sup> − 2, which as an unsigned 32-bit value is exact, and <code>&gt;&gt;&gt; 1</code> divides that unsigned value by two.</p>`,
    followups: [
      { q: "How do you test bit k of a <code>long</code> mask?", a: "<code>(mask &gt;&gt; k &amp; 1L) == 1</code> or <code>(mask &amp; 1L &lt;&lt; k) != 0</code>. Writing <code>1 &lt;&lt; k</code> there is a bug for k ≥ 32, because the int shift wraps." },
      { q: "Does <code>(lo + hi) &gt;&gt;&gt; 1</code> work for negative bounds?", a: "No: for lo = −10 and hi = −3 it gave 2 147 483 641 in a recorded run. <code>lo + (hi - lo) / 2</code> gave −7, and works whenever hi − lo fits in an int." }
    ]
  },
  {
    id: "java-midpoint", category: "java", module: "m08", lesson: "m08-l1", difficulty: 2, frequency: "very common", must: 21,
    q: "Why write <code>lo + (hi - lo) / 2</code>, and when does a binary search loop forever?",
    answer: `<p><code>(lo + hi) / 2</code> overflows when lo + hi exceeds 2<sup>31</sup> − 1, which happens on large search spaces such as binary search on the answer: with lo = 10<sup>9</sup> and hi = 2·10<sup>9</sup> it gave −647 483 648 in a recorded run. <code>lo + (hi - lo) / 2</code> computes the same midpoint without the big sum, because hi − lo always fits when 0 ≤ lo ≤ hi.</p>
<p>A binary search loops forever when an iteration fails to shrink the range. The classic case is "last index with a[i] ≤ x" written as <code>while (lo &lt; hi)</code> with the lower midpoint and <code>lo = mid</code>: once hi = lo + 1, mid equals lo, so <code>lo = mid</code> changes nothing. The run got stuck at lo = 3, hi = 4 on [120, 250, 250, 480, 900]. The fix is to pair the midpoint with the update: the upper midpoint <code>lo + (hi - lo + 1) / 2</code> when a branch sets <code>lo = mid</code>, the lower one when a branch sets <code>hi = mid</code>; with that change the same search finished in 3 steps.</p>`,
    why: `<p>Termination needs a strictly decreasing measure, here hi − lo. With the lower midpoint, lo ≤ mid &lt; hi whenever lo &lt; hi, so <code>hi = mid</code> and <code>lo = mid + 1</code> both shrink the range, but <code>lo = mid</code> can leave it unchanged. With the upper midpoint, lo &lt; mid ≤ hi, so <code>lo = mid</code> and <code>hi = mid - 1</code> shrink it. Correctness needs the invariant as well ("the answer stays in [lo, hi]"); writing it down tells you which update each branch may use. A closed-interval search that sets <code>lo = mid</code> instead of <code>mid + 1</code> fails the same way: it also got stuck in the run.</p>`,
    followups: [
      { q: "Does <code>lo + (hi - lo) / 2</code> work when the bounds are negative?", a: "Yes, as long as hi − lo fits in an int, for example a search over [−10<sup>9</sup>, 10<sup>9</sup>]; for lo = −10 and hi = −3 it gave −7. <code>(lo + hi) &gt;&gt;&gt; 1</code> is only safe for non-negative bounds: it gave 2 147 483 641 there." },
      { q: "How many iterations does a search over [0, 2·10<sup>9</sup>] take?", a: "About log₂(2·10<sup>9</sup>) ≈ 31, because each step halves the range. That is why binary search on the answer fits easily even when each check costs O(n)." }
    ]
  },
  // ---------------------------------------------------------------- recursion and the stack
  {
    id: "java-deep-recursion", category: "java", module: "m02", lesson: "m02-l6", difficulty: 2, frequency: "common", must: 25,
    q: "How do you handle deep recursion in Java?",
    answer: `<p>First I estimate the depth. Every thread has a fixed stack, 1 MB by default on 64-bit Linux, and in recorded runs a trivial recursive method overflowed after anywhere from about 10 700 to 59 000 frames, fewer while it was still interpreted; methods with more locals get fewer. So a recursion that can go 10<sup>5</sup> deep, such as DFS on a path-shaped graph or a flood fill over a large grid, will throw <code>StackOverflowError</code>: the recursive fill of an open 1000 × 1000 grid did.</p>
<p>Then I pick a fix. Usually I rewrite it with an explicit <code>ArrayDeque</code> stack or as a loop: the iterative fill covered all 10<sup>6</sup> cells. If the recursive form is much clearer, I run it on a new thread with a bigger stack, <code>new Thread(null, task, "solver", 1L &lt;&lt; 29)</code>, then <code>start()</code> and <code>join()</code>; a 512 MB stack ran a recursion one million deep. <code>-Xss</code> sets the stack size of the threads the JVM starts, including the one that runs <code>main</code> (with <code>-Xss512m</code> the same recursion worked in <code>main</code>), but only when I control the JVM's flags, which is rarely the case on a judge.</p>`,
    why: `<p>Each active call keeps a frame with its locals, arguments and return address, and Java does not reuse frames for tail calls, so depth is limited by stack size divided by frame size. The thread constructor's <code>stackSize</code> is only a request: its documentation says the effect is highly platform dependent and may be ignored on some platforms, which is why a rewrite is the portable fix. Frame sizes also change while the program runs: the default run reached different depths in different attempts, while an interpreter-only run (<code>-Xint</code>) reached the same 10 717 frames every time.</p>`,
    followups: [
      { q: "Can you catch <code>StackOverflowError</code> and carry on?", a: "Not safely: it can be thrown at any call, including inside library code, and leave data half-updated. It is a sign that the depth must be reduced, not an exception to handle." },
      { q: "How do you turn a recursive DFS into an iterative one?", a: "Push the start on an <code>ArrayDeque</code>; pop a vertex, process it and push its unvisited neighbours, marking them when pushed so each is pushed once. For post-order work, push a (vertex, next-neighbour index) pair, or push the vertex twice with an \"exit\" flag." }
    ]
  },
  {
    id: "java-dfs-space", category: "java", module: "m18", lesson: "m18-l2", difficulty: 2, frequency: "common", must: 32,
    q: "What is the space complexity of a recursive DFS, and why does Java not save you with tail calls?",
    answer: `<p>The recursion stack holds one frame per vertex on the current path, so the extra space is O(h), where h is the deepest the recursion goes, plus O(V) for the visited marks. On a balanced tree h is O(log n), but on a path-shaped graph, a skewed tree or an open grid it is O(V): the recursive flood fill of an open 1000 × 1000 grid overflowed the default stack in a recorded run, and only worked on a thread with a 1 GB stack.</p>
<p>Some languages turn a call in tail position into a jump, so tail recursion uses constant stack. Java does not. javac compiles <code>return sumTail(n - 1, acc + n)</code> to a real <code>invokestatic</code> followed by <code>lreturn</code>, as <code>javap</code> shows, and HotSpot keeps a frame for every call: <code>sumTail(1 000 000, 0)</code> threw <code>StackOverflowError</code> even after the JIT had compiled it, while the loop version returned 500 000 500 000.</p>`,
    why: `<p>DFS only returns from a vertex after all of its descendants are finished, so every vertex on the current root-to-vertex path has an open frame; the longest such path bounds the stack. Tail-call elimination would need the compiler or the JVM to discard the caller's frame before the call, which neither javac nor HotSpot does, so the space stays O(depth). An explicit stack moves the same O(V) worst case to the heap, which is far larger than one thread's stack: the iterative fill held at most 499 501 waiting cells, as small <code>int[]</code> objects in heap memory.</p>`,
    followups: [
      { q: "How much space does BFS need in comparison?", a: "O(V) for the visited marks plus the queue, which holds at most the current frontier, up to two adjacent levels. It is O(V) in the worst case, for example a star where every vertex is at distance 1, but it never needs the call stack." },
      { q: "Is the iterative DFS order the same as the recursive one?", a: "Not automatically: popping from a stack visits the last-pushed neighbour first. Push the neighbours in reverse order to match, or keep an index of the next neighbour per vertex if the order matters, for example in a topological sort by finishing times." }
    ]
  },
  // ---------------------------------------------------------------- numbers, continued
  {
    id: "java-floating-point", category: "java", module: "m26", lesson: "m26-l2", difficulty: 2, frequency: "occasional",
    q: "Why should you avoid <code>==</code> on doubles, and how do you keep floating point out of DSA solutions?",
    answer: `<p>Most decimal fractions have no exact binary form, so errors appear at the last digit: <code>0.1 + 0.2 == 0.3</code> is false (the sum is 0.30000000000000004), and ten additions of 0.1 gave 0.9999999999999999 in a recorded run. If I must compare doubles, I compare with a tolerance, <code>Math.abs(x - y) &lt; 1e-9</code>. There are also special values: NaN is not equal to itself, and 0.0 == −0.0 is true while <code>Double.compare</code> and <code>equals</code> tell them apart, which matters in sorting and in a <code>HashSet&lt;Double&gt;</code>.</p>
<p>Better still, I avoid doubles. Distances are compared as squared distances in <code>long</code>, turns and orientation use integer cross products, ratios become fractions reduced by their gcd, and integer square roots are corrected: <code>(long) Math.sqrt(10<sup>18</sup> − 1)</code> gave 1 000 000 000, one too many, which a loop with <code>r * r &gt; n</code> fixes.</p>`,
    why: `<p>A double has a 53-bit significand, so it holds every integer up to 2<sup>53</sup> exactly, but values like 0.1 are rounded, and the rounding errors of different operations do not cancel. Near 10<sup>18</sup>, consecutive doubles are 128 apart, so a square root computed in double can land on the wrong side of an integer. Integer arithmetic in <code>long</code> is exact up to about 9.2·10<sup>18</sup>, so squared distances of coordinates up to 10<sup>9</sup> fit, and comparisons are exact.</p>`,
    followups: [
      { q: "How do casts and <code>Math.round</code> round?", a: "Casting truncates toward zero: <code>(int) 2.9</code> is 2 and <code>(int) -2.9</code> is −2. <code>Math.round</code> rounds halves up: <code>Math.round(2.5)</code> is 3 and <code>Math.round(-2.5)</code> is −2. A double too large for an int saturates: <code>(int) 1e10</code> is 2 147 483 647." },
      { q: "When you must binary-search on a real number, how do you stop?", a: "Run a fixed number of iterations, for example 100 halvings, instead of <code>while (hi - lo &gt; eps)</code>, which can loop forever when eps is smaller than the spacing of doubles near the answer." }
    ]
  },
  {
    id: "java-unboxing-null", category: "java", module: "m02", lesson: "m02-l4", difficulty: 1, frequency: "common",
    q: "Where do <code>NullPointerException</code>s come from in DSA code that never writes <code>null</code>?",
    answer: `<p>From unboxing. When a boxed <code>Integer</code> is <code>null</code> and Java needs an <code>int</code>, it calls <code>intValue()</code> on <code>null</code>. In a recorded run each of these threw: <code>int free = seats.get(k)</code> for a missing key, <code>seats.put(k, seats.get(k) + 1)</code> for a new key, <code>int v = memo[2]</code> on an <code>Integer[]</code> that had not been filled, and <code>Integer r = flag ? 1 : nullInteger</code>.</p>
<p>The fixes are the map methods built for this, <code>merge(k, 1, Integer::sum)</code> and <code>getOrDefault(k, 0)</code>, an <code>int[]</code> with a sentinel value when keys are small, and checking for <code>null</code> before unboxing a lookup.</p>`,
    why: `<p>Autoboxing hides calls: <code>x + 1</code> on an <code>Integer</code> is <code>x.intValue() + 1</code>, and storing the result boxes it again. The ternary case surprises people because of a typing rule: when one branch is an <code>int</code> and the other an <code>Integer</code>, the whole expression has type <code>int</code>, so the <code>Integer</code> branch is unboxed even though the target variable is an <code>Integer</code>. <code>merge</code> treats a missing key as "use the given value", so counting needs no branch at all.</p>`,
    followups: [
      { q: "Is <code>Integer total = 0; total += i;</code> in a loop correct?", a: "Yes, it computed 499 500 for 0 to 999 in a recorded run, but every step unboxes, adds and boxes a new <code>Integer</code> for values above 127. Use an <code>int</code> or a <code>long</code> for accumulators." },
      { q: "Why is an <code>Integer[]</code> memo sometimes useful anyway?", a: "<code>null</code> then means \"not computed\", which no real answer can collide with; with <code>int[]</code> you need a sentinel such as −1 and <code>Arrays.fill</code>, which fails if −1 can be a real answer." }
    ]
  },
  {
    id: "java-infinity", category: "java", module: "m20", lesson: "m20-l3", difficulty: 2, frequency: "common",
    q: "What goes wrong with <code>int INF = Integer.MAX_VALUE</code> in a shortest-path relaxation?",
    answer: `<p><code>dist[u] + w</code> overflows when <code>dist[u]</code> is still INF: INF + 5 is −2 147 483 644. In a recorded run, relaxing an edge out of a vertex that had not been reached yet set its neighbour's distance to that negative number, which then beats every real distance. With a check, <code>if (dist[u] != INF &amp;&amp; dist[u] + w &lt; dist[v])</code>, the neighbour correctly stayed at INF.</p>
<p>So I either guard every addition, or pick an INF with headroom, such as <code>1_000_000_000</code> or <code>Integer.MAX_VALUE / 2</code>, so that INF + w still fits, or keep distances in <code>long</code> with INF = <code>Long.MAX_VALUE / 4</code>. The same applies to min-plus DP tables that add a cost to an unreachable state.</p>`,
    why: `<p>Overflow wraps silently in Java, so the comparison sees a huge negative value as a short path. Dijkstra with a priority queue usually relaxes only from vertices it has popped, which have finite distances, so it hides the bug; Bellman–Ford, Floyd–Warshall and DP loops relax from every state and expose it. INF must also be larger than any real answer: with up to 10<sup>5</sup> vertices and weights up to 10<sup>9</sup>, a path can weigh up to about 10<sup>14</sup>, so the distances need <code>long</code> regardless of INF.</p>`,
    followups: [
      { q: "How large must INF be?", a: "Larger than the longest possible real answer, (V − 1) times the largest weight, and small enough that INF plus one more edge, or INF + INF in Floyd–Warshall, does not overflow; if no <code>int</code> value satisfies both, use <code>long</code>." },
      { q: "How do you report \"unreachable\" at the end?", a: "Compare with INF exactly (<code>dist[v] == INF</code>) and print the problem's marker, such as −1; with a guarded relaxation an unreachable vertex keeps exactly INF." }
    ]
  },
  // ---------------------------------------------------------------- strings and input
  {
    id: "java-string-equality", category: "java", module: "m09", lesson: "m09-l1", difficulty: 1, frequency: "very common",
    q: "Why can <code>s == \"PUNE\"</code> be false for a string that prints PUNE?",
    answer: `<p>Because <code>==</code> compares references and <code>equals</code> compares characters. String literals and constant expressions are interned, so <code>"PUNE" == "PU" + "NE"</code> was true in a recorded run: the compiler joins them into one literal. A string built at run time is a new object: with <code>String part = "PU"</code>, <code>part + "NE"</code> printed PUNE but <code>==</code> gave false, as did <code>new String("PUNE")</code>. Strings read from input or produced by <code>substring</code> or a <code>StringBuilder</code> are built at run time too.</p>
<p>So I always compare strings with <code>equals</code>, or <code>"PUNE".equals(s)</code> when s may be <code>null</code>. <code>intern()</code> returns the pooled copy, so <code>built.intern() == "PUNE"</code> was true, but it is never needed for correctness.</p>`,
    why: `<p>The string pool holds one object per distinct literal or constant expression in the loaded classes, so equal literals share an object and <code>==</code> happens to work for them. Concatenation involving a non-constant variable is evaluated at run time and allocates a new string, and so do I/O, <code>substring</code> and string building. Tests built from literals therefore pass with <code>==</code>, and the same code fails on real input.</p>`,
    followups: [
      { q: "Why might the buggy <code>==</code> pass your own tests?", a: "Tests often compare literals or constants, which are the same interned objects; the bug appears only when one side comes from input or is built at run time." },
      { q: "How do you compare strings ignoring case, or use that as a map key?", a: "<code>a.equalsIgnoreCase(b)</code> for one comparison; for keys, normalise with <code>toLowerCase()</code>, or use a <code>TreeMap</code> with <code>String.CASE_INSENSITIVE_ORDER</code>, which treated PUNE and pune as one key in a recorded run." }
    ]
  },
  {
    id: "java-string-building", category: "java", module: "m02", lesson: "m02-l3", difficulty: 1, frequency: "very common",
    q: "Why is <code>s += c</code> in a loop slow, and what does <code>StringBuilder</code> do instead?",
    answer: `<p>Strings are immutable, so every <code>+=</code> creates a new string and copies all the characters so far: building n characters copies about n²/2. In a recorded run, 20 000 appends of one character allocated 200.9 MB; a <code>StringBuilder</code> doing the same allocated 0.094 MB. <code>StringBuilder</code> keeps a growable array, starting at 16 characters and growing to 2c + 2 when full (16, 34, 70, 142, … in the run), so <code>append</code> is amortised O(1) and the whole build is O(n).</p>
<p>A single expression is not the problem: <code>p1 + p2 + p3 + p4</code> on four 100 000-character strings allocated exactly the 400 KB result, while the same as four <code>+=</code> steps allocated 900 KB. The loop is what makes it quadratic. Inside a builder, <code>insert(0, x)</code> and <code>deleteCharAt(0)</code> shift every character, O(n) each, so I append and call <code>reverse()</code> once at the end.</p>`,
    why: `<p>Growing the array by a factor makes the copies a geometric series, as for <code>ArrayList</code>: the JDK 21 source computes the new capacity as old + max(needed, old + 2). Repeated <code>+=</code> has no spare capacity to grow into, because each result is a new, exactly sized string, so step i copies i characters and the total is 1 + 2 + … + n. The compiler turns one concatenation expression into one operation that sizes the result once, which is why only the loop hurts.</p>`,
    followups: [
      { q: "<code>StringBuilder</code> or <code>StringBuffer</code>?", a: "<code>StringBuilder</code>. <code>StringBuffer</code> has the same methods, but they are synchronised (its <code>append</code> is a <code>synchronized</code> method), which single-threaded code does not need." },
      { q: "How do you reuse one builder for many test cases?", a: "<code>sb.setLength(0)</code> empties it and keeps its capacity, so later cases do not grow it again; or build all output in one builder and print it once at the end." }
    ]
  },
  {
    id: "java-substring-cost", category: "java", module: "m02", lesson: "m02-l3", difficulty: 2, frequency: "occasional",
    q: "In a word-break DP, why does calling <code>s.substring(i, j)</code> inside the double loop change the complexity, and how do you avoid it?",
    answer: `<p>In JDK 21, <code>substring</code> copies the characters it returns, so each call costs O(j − i) time and memory, and looking the new string up in a <code>HashSet</code> hashes all of it again, because a new string's hash is computed on first use. With O(n²) pairs (i, j), the DP becomes O(n³). In a recorded run, taking every substring of a 1 000-character string allocated 189 MB for 167 million copied characters, and a single <code>substring(0, 500 000)</code> allocated 500 KB.</p>
<p>The fixes: cap j − i at the longest dictionary word L, which makes it O(n · L²); or walk a trie of the dictionary from each start i, one character at a time, which needs no substrings at all and costs O(n · L). In general I pass indices instead of substrings, and compare in place with <code>regionMatches</code> or <code>startsWith(prefix, offset)</code>.</p>`,
    why: `<p>A substring is a new string with its own copy of the characters (the JDK 21 source copies the range with <code>Arrays.copyOfRange</code>), so its cost is proportional to its length, and so is computing its hash. An algorithm that looks O(n²) by counting loop iterations is O(n³) once each iteration does O(n) work. The trie avoids the copies because it extends the match from i by one character per step and stops as soon as no word continues, so each start costs at most L steps.</p>`,
    followups: [
      { q: "Is <code>s.charAt(i)</code> in a loop also slow?", a: "No: <code>charAt</code> is O(1), it reads one element of the string's array. Converting once with <code>toCharArray()</code> costs O(n) and is only worth it when you also modify the characters." },
      { q: "How do you compare two substrings in O(1)?", a: "Precompute prefix hashes with a base and a modulus; the hash of any range then comes from two prefix values, so two ranges compare in O(1), with a small chance of a false match, which you can reduce with two moduli or rule out by checking characters on a match." }
    ]
  },
  {
    id: "java-char-arithmetic", category: "java", module: "m02", lesson: "m02-l1", difficulty: 1, frequency: "occasional",
    q: "What does <code>'a' + 'b'</code> evaluate to in Java, and how do you do arithmetic on <code>char</code>s safely?",
    answer: `<p>195. A <code>char</code> is a 16-bit unsigned number, and <code>+</code> on two <code>char</code>s promotes them to <code>int</code>: 97 + 98. Concatenation goes left to right, so <code>"" + 'a' + 'b'</code> is "ab" while <code>'a' + 'b' + ""</code> is "195", both from a recorded run. The useful forms are <code>c - 'a'</code> for an index into an <code>int[26]</code>, <code>c - '0'</code> for a digit's value (<code>'7' - '0'</code> is 7, while <code>(int) '7'</code> is 55) and <code>(char) ('a' + k)</code> to go back to a letter.</p>
<p>Assignment needs a cast: <code>c = c + 1</code> does not compile ("possible lossy conversion from int to char"), but <code>c += 1</code> and <code>c++</code> do, because compound assignment includes the cast; starting from 'a', both together gave 'c'.</p>`,
    why: `<p>Java's binary numeric promotion turns <code>char</code>, <code>short</code> and <code>byte</code> operands into <code>int</code> before any arithmetic, so the result of <code>c + 1</code> is an <code>int</code>, and narrowing it back to <code>char</code> must be explicit. A compound assignment <code>c += 1</code> is defined as <code>c = (char) (c + 1)</code>, which is why it compiles. String concatenation is chosen only when one operand of <code>+</code> is already a <code>String</code>, and <code>+</code> associates to the left, so the order of operands decides whether numbers or text come out.</p>`,
    followups: [
      { q: "Why does an <code>int[26]</code> counter crash on some inputs?", a: "<code>c - 'a'</code> is only in 0 to 25 for lowercase letters: for 'A' it is −32 and for a digit negative too, so the array access throws. Normalise with <code>Character.toLowerCase</code>, size the array 128 for ASCII, or check the character first." },
      { q: "How do you turn a sorted <code>char[]</code> back into a string key?", a: "<code>new String(chars)</code> or <code>String.valueOf(chars)</code>; <code>chars.toString()</code> returns an identity string starting with \"[C@\"." }
    ]
  },
  {
    id: "java-split-scanner", category: "java", module: "m02", lesson: "m02-l6", difficulty: 1, frequency: "occasional",
    q: "What are the traps in <code>String.split</code>, and in calling <code>Scanner.nextLine()</code> after <code>nextInt()</code>?",
    answer: `<p><code>split</code> takes a regular expression. <code>"a.b.c".split(".")</code> returned zero parts in a recorded run, because "." matches every character; <code>split("\\\\.")</code> or <code>split(Pattern.quote("."))</code> gives [a, b, c]. Splitting on a single space keeps empty strings for leading and repeated spaces: <code>" 12  7 ".split(" ")</code> gave [, 12, , 7], while <code>trim().split("\\\\s+")</code> gave [12, 7]. Trailing empty strings are dropped, so <code>"a,b,,".split(",")</code> has two parts, and <code>split(",", -1)</code> keeps all four.</p>
<p><code>nextInt()</code> reads the number and leaves the rest of its line, including the newline, so the next <code>nextLine()</code> returns that empty remainder: on "3\\nNew Delhi\\n" it returned "" and only the second call returned "New Delhi". I call <code>nextLine()</code> once to finish the line, or read every line with a <code>BufferedReader</code> and parse it myself.</p>`,
    why: `<p>The pattern argument of <code>split</code> is compiled as a regex unless it is one character that is not a regex metacharacter (or an escaped one), which the JDK source handles on a fast path, so ".", "|", "$" and "+" mean their regex meaning. Leading empty strings appear because there is a separator before the first token, and the default limit of 0 removes only trailing ones. <code>Scanner</code> works on tokens separated by whitespace for <code>nextInt</code> and on line ends for <code>nextLine</code>; the two views do not consume the same characters.</p>`,
    followups: [
      { q: "How do you split on any run of commas and spaces?", a: "<code>line.trim().split(\"[,\\\\s]+\")</code>, a character class with a plus. For very large inputs, <code>StringTokenizer(line, \", \")</code> avoids regex altogether." },
      { q: "How do you read input until it ends?", a: "With a <code>BufferedReader</code>: <code>while ((line = br.readLine()) != null)</code>. <code>readLine</code> returns <code>null</code> at end of input, while <code>Scanner</code> needs <code>hasNext()</code> checks." }
    ]
  },
  {
    id: "java-fast-io", category: "java", module: "m02", lesson: "m02-l6", difficulty: 2, frequency: "occasional",
    q: "Why can <code>Scanner</code> and <code>System.out.println</code> make a correct solution time out, and what do you use instead?",
    answer: `<p>Both cost a lot per item. <code>Scanner</code> parses tokens with regular expressions through a 1 024-character buffer (in the JDK 21 source): reading 10<sup>6</sup> numbers took about 290 ms in a recorded run, against about 50 ms with <code>BufferedReader</code> plus <code>StringTokenizer</code> and about 10 ms with a hand-written byte reader. <code>System.out</code> is a <code>PrintStream</code> with a 128-byte buffer and automatic flushing, so <code>println</code> in a loop pushes each line out on its own: 10<sup>5</sup> lines to a file took 65 to 80 ms that way and about 1 ms as one <code>StringBuilder</code> printed once, in recorded runs.</p>
<p>So for judge-style input I read with <code>BufferedReader</code> and <code>StringTokenizer</code> (or a byte reader for millions of numbers) and write into one <code>StringBuilder</code> or a <code>PrintWriter</code> that I flush once at the end.</p>`,
    why: `<p>The costs are per call, so they grow with the number of tokens and lines, not with the work of the algorithm: a few hundred milliseconds of input handling can be most of a one-second limit. <code>BufferedReader</code> reads large blocks and <code>StringTokenizer</code> splits on fixed delimiter characters without regex; a byte reader skips even the <code>String</code> objects. Collecting output and writing it once replaces 10<sup>5</sup> flushes with one.</p>`,
    followups: [
      { q: "What is the catch with <code>PrintWriter</code>?", a: "<code>new PrintWriter(System.out)</code> has no automatic line flushing, so output sits in its buffer until <code>flush()</code> or <code>close()</code>; forget it and the judge sees nothing, or a truncated answer." },
      { q: "Does fast input matter in a LeetCode-style interview?", a: "No: the platform passes arguments to your method, so there is no parsing. It matters for programs that read standard input: online assessments in that style, like the course's HackerRank-style OA simulations, and judges such as CSES." }
    ]
  },
  // ---------------------------------------------------------------- generics, modern Java, state
  {
    id: "java-generic-arrays", category: "java", module: "m18", lesson: "m18-l1", difficulty: 1, frequency: "occasional",
    q: "Why does <code>new List&lt;Integer&gt;[n]</code> not compile, and how do you build an array of adjacency lists?",
    answer: `<p>Java forbids creating arrays of a generic type: that line fails with "generic array creation". The usual idiom creates a raw array and assigns it: <code>@SuppressWarnings("unchecked") List&lt;Integer&gt;[] adj = new ArrayList[n];</code>, then a loop that puts a new <code>ArrayList</code> in every slot. It compiles with an unchecked note and works, as a recorded run showed. The alternative with no warning is <code>List&lt;List&lt;Integer&gt;&gt; adj</code> filled with n lists.</p>
<p>Two mistakes are common here: forgetting the loop, so every slot is <code>null</code> and the first <code>add</code> throws, and filling all slots with one shared list. For weighted graphs the same idiom gives <code>List&lt;int[]&gt;[]</code> with <code>{to, weight}</code> pairs.</p>`,
    why: `<p>Arrays know their element type at run time and check every store: storing an <code>Integer</code> into an <code>Object[]</code> that is really a <code>String[]</code> threw <code>ArrayStoreException</code> in a recorded run. Generic types are erased at run time, so an array cannot check that an element is a <code>List&lt;Integer&gt;</code> rather than a <code>List&lt;String&gt;</code>. Allowing the creation would let a wrongly typed list slip in and fail much later with a <code>ClassCastException</code>, so the language rejects it. The raw-array idiom is safe in practice as long as the array never escapes to code that stores other list types.</p>`,
    followups: [
      { q: "What is the unchecked warning telling you?", a: "That the compiler cannot prove the array will hold only <code>List&lt;Integer&gt;</code>; if other code puts a different list in it, the error shows up later as a <code>ClassCastException</code> when an element is read." },
      { q: "When would you skip lists altogether?", a: "For large graphs: compressed arrays (an offsets array plus a targets array) or head/next/to edge arrays use plain <code>int</code>s, with no list objects and no boxing." }
    ]
  },
  {
    id: "java-sequenced", category: "java", module: "m02", lesson: "m02-l5", difficulty: 1, frequency: "occasional",
    q: "Which Java 21 features make interview code shorter and clearer?",
    answer: `<p>Sequenced collections are the most useful: <code>List</code>, <code>Deque</code>, <code>LinkedHashSet</code> and <code>LinkedHashMap</code> gained <code>getFirst()</code>, <code>getLast()</code>, <code>removeFirst()</code>, <code>removeLast()</code> and <code>reversed()</code>, and the map got <code>firstEntry()</code>, <code>lastEntry()</code>, <code>pollFirstEntry()</code> and <code>putFirst</code>. In a recorded run <code>stops.getLast()</code> gave Bhopal and <code>stops.reversed()</code> gave [Bhopal, Gwalior, Agra, Delhi]. They do not exist before Java 21: the same file fails to compile with <code>--release 17</code>.</p>
<p>Records give pairs and states with <code>equals</code>, <code>hashCode</code> and <code>toString</code> in one line, such as <code>record Cell(int r, int c) {}</code>. Pattern matching for <code>switch</code>, final in Java 21, handles a sealed type case by case with record patterns and guards, for example <code>case Waitlisted(int position) when position &lt;= 10 -&gt; …</code>, and that file too fails with <code>--release 17</code>. <code>var</code> trims long generic declarations. Java 25 adds compact source files with an instance <code>main</code> and <code>IO.println</code>; those are local only, since JDK 21 rejects such a file, which I checked.</p>`,
    why: `<p>These features remove boilerplate that hides the algorithm: <code>list.get(list.size() - 1)</code> becomes <code>getLast()</code>, and a hand-written pair class with three methods becomes one record line. <code>reversed()</code> returns a view rather than a copy, so it is O(1) and reflects later changes; after <code>stops.add("Itarsi")</code> the view started with Itarsi in the run. Records carry a hidden cost worth knowing: the generated <code>hashCode</code> for two ints is 31·r + c in JDK 21, which collides a lot for large grids.</p>`,
    followups: [
      { q: "Is <code>list.reversed()</code> a copy?", a: "No, a view: it costs O(1) to create, and changes to the list show through it. Copy it with <code>new ArrayList&lt;&gt;(list.reversed())</code> if you need a separate list." },
      { q: "Can you use records as heap elements?", a: "Yes: <code>PriorityQueue&lt;Eta&gt;</code> with <code>Comparator.comparingInt(Eta::minute)</code>. Their fields are final, which also protects you from changing a key while the record is inside the heap." }
    ]
  },
  {
    id: "java-memo-keys", category: "java", module: "m22", lesson: "m22-l1", difficulty: 2, frequency: "occasional",
    q: "How should you key a memo table in Java: an array, a <code>Long</code>, a <code>String</code> or a record?",
    answer: `<p>An array whenever the state fits in small integer ranges: <code>long[][] memo</code> needs no allocation per lookup. In a recorded run, 10<sup>6</sup> lookups allocated nothing with <code>long[][]</code>, 24 MB with a <code>HashMap&lt;Long, Long&gt;</code> keyed by a * 1000 + b (one boxed <code>Long</code> per lookup), and 48 MB with <code>String</code> keys such as <code>a + "," + b</code>, which also hash the new string every time. A map is right when the reachable states are few in a huge space, such as (index, remaining amount) with amounts up to 10<sup>9</sup>.</p>
<p>When I pack two ints into one <code>long</code>, I mask the low half: <code>(long) i &lt;&lt; 32 | (j &amp; 0xffffffffL)</code>. Without the mask a negative j sign-extends and erases i: (5, −1) packed to −1 in the run. A record key is the clearest, but its JDK 21 hash, 31·i + j, collides heavily when both parts are large.</p>`,
    why: `<p>A memoised solution makes one lookup per transition, often 10<sup>6</sup> to 10<sup>8</sup> of them, so a per-lookup allocation, hash computation and <code>equals</code> call dominates the running time. Array indexing is one bounds check and one load. The sign-extension bug comes from widening: a negative <code>int</code> becomes a <code>long</code> whose upper 32 bits are all ones, and OR-ing that into the key overwrites the bits that held i.</p>`,
    followups: [
      { q: "Why is <code>Long.hashCode</code> of <code>(long) r &lt;&lt; 32 | c</code> a poor hash?", a: "It XORs the two halves, so the hash is r XOR c: a 1000 × 1000 grid has only 1 024 distinct values in a recorded run, and (r, c) and (c, r) always collide. Pack as r * cols + c instead." },
      { q: "How do you memoise on a set of visited cities?", a: "With a bitmask: <code>int[][] memo = new int[1 &lt;&lt; n][n]</code> for n up to about 20, indexed by (mask, last city), which is the bitmask DP of M23." }
    ]
  },
  {
    id: "java-static-state", category: "java", module: "m02", lesson: "m02-l5", difficulty: 1, frequency: "occasional",
    q: "Why can a static field make your solution fail on the second test case?",
    answer: `<p>A static field belongs to the class, not to a call, so it keeps its value for as long as the JVM runs. When several tests call your method in one JVM, as a test harness does, or a judge program loops over T test cases, anything left in a static counter, list or array leaks into the next test. In a recorded run, a method that counted into a static field returned 3 the first time and 6 for the same input the second time.</p>
<p>I keep state in local variables or instance fields that I reset at the start of each call, and in multi-case judge programs I allocate or clear per case; for big static arrays I clear only the part the case used, such as <code>Arrays.fill(seen, 0, n, false)</code>.</p>`,
    why: `<p>The method's result depends on hidden state, so it is no longer a function of its input; the first call is right only because the field started at zero. Clearing per case restores that, and clearing only the used prefix keeps the cost O(n) per case instead of O(max n), which matters when there are 10<sup>5</sup> tiny cases and the array was sized for the largest one.</p>`,
    followups: [
      { q: "Is an instance field safe instead?", a: "Only if a new object is created per test, which you may not control. Resetting at the start of the method, or using locals, is safe either way." },
      { q: "What other state leaks between cases in judge programs?", a: "Collections reused across cases, a <code>StringBuilder</code> that is not emptied, and leftover input from a case you stopped reading early, which shifts every later case." }
    ]
  }
];
