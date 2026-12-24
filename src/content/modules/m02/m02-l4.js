// Lesson 2.4 · Collections and what they cost: ArrayList and amortised growth, ArrayDeque instead
// of Stack and LinkedList, HashMap and HashSet, LinkedHashMap, TreeMap and TreeSet, PriorityQueue
// with comparators, the cost of boxing, the Integer cache and ==, remove(int) versus
// remove(Object), comparator subtraction, mutated keys, and the cost table for the course.
// Outputs recorded with Java 21.0.13; internals checked against the JDK 21.0.13 source.
const GROW = [10, 15, 22, 33, 49];

export default {
  id: "m02-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m02-l3"],

  simple: `<p>Each Java collection is a data structure with its own costs: a resizable array, a hash table, a balanced tree or a heap. Picking the right one turns an O(n²) solution into O(n) or O(n log n), and knowing what each call costs lets you state your complexity with confidence. Collections hold objects, so an <code>int</code> is boxed into an <code>Integer</code>, which costs memory and brings one famous trap: comparing two <code>Integer</code> objects with <code>==</code>.</p>`,

  analogy: {
    text: `<p>The station's luggage office. A row of numbered lockers is an <code>ArrayList</code>: locker 37 is found at once, but squeezing a bag in at the front means moving every bag along. A cloakroom with token numbers is a <code>HashMap</code>: hand in the token and the bag comes back at once, in no particular order. The parcel shelf sorted by destination is a <code>TreeMap</code>: a little slower to use, but "the first parcel for a city after Kota" is easy. The queue at the counter where the next train's passengers go first is a <code>PriorityQueue</code>.</p>`,
    limit: `<p>A real cloakroom never loses a bag because its owner changed shirts, but a <code>HashMap</code> can lose an entry whose key object is changed after it was put in, because the map files every entry under the key's hash code at that moment.</p>`
  },

  how: `<p><b><code>ArrayList</code>: a resizable array.</b> <code>get</code> and <code>set</code> are O(1), and <code>add</code> at the end is amortised O(1). When the backing array is full, <code>add</code> allocates a bigger one and copies every element. The JDK 21 source sets the new capacity to old + old / 2, and a list created with <code>new ArrayList&lt;&gt;()</code> starts with a shared empty array and gets 10 slots at the first add. The recorded run of <code>ArrayListGrowth.java</code> watched a million adds: the list was full at sizes 10, 15, 22, 33, 49, 73, …, 30 new arrays in all, and the copies added up to 2 430 972 references, 2.43 per add. That is the amortised argument in numbers: each copy is paid for by the adds since the last one, because the capacity grows by a constant factor (M3 proves it). Adding or removing at index i shifts everything after it, O(n − i), so <code>add(0, x)</code> in a loop is O(n²). If you know the size, <code>new ArrayList&lt;&gt;(n)</code> avoids the copies.</p>
<p><b><code>ArrayDeque</code>: the stack and the queue.</b> A circular array with a head and a tail, so adding and removing at both ends is amortised O(1): <code>push</code>, <code>pop</code> and <code>peek</code> for a stack, <code>offer</code>, <code>poll</code> and <code>peek</code> (or the explicit <code>offerLast</code>, <code>pollFirst</code>, <code>peekFirst</code>) for a queue. Use it instead of <code>Stack</code>, which extends the old synchronised <code>Vector</code> and prints and iterates from the bottom (<code>[1, 2, 3]</code> after pushing 1, 2, 3, where an <code>ArrayDeque</code> shows <code>[3, 2, 1]</code>), and instead of <code>LinkedList</code>, which allocates a node object per element and makes <code>get(i)</code> O(n). <code>ArrayDeque</code> rejects <code>null</code> with a <code>NullPointerException</code>, which is useful: <code>poll()</code> returning <code>null</code> can then only mean "empty".</p>
<p><b><code>HashMap</code> and <code>HashSet</code>: hash tables.</b> <code>get</code>, <code>put</code>, <code>containsKey</code>, <code>remove</code>, <code>merge</code>, <code>getOrDefault</code>, <code>computeIfAbsent</code> and <code>Set.add</code> are O(1) on average. The key's <code>hashCode</code> picks a bucket (the JDK mixes the high bits into the low ones with <code>h ^ (h &gt;&gt;&gt; 16)</code>), and <code>equals</code> confirms the match, so both must be consistent and must not change while the key is in the map. The table doubles when it is three-quarters full, and since Java 8 a bucket with more than 8 entries becomes a small balanced tree once the table has at least 64 buckets, so even a bad hash degrades to O(log n) per lookup for <code>Comparable</code> keys instead of O(n). Iteration order is unspecified. <code>put</code> returns the old value (or <code>null</code>) and <code>Set.add</code> returns <code>false</code> when the element was already there, which saves a separate <code>contains</code> call. <code>LinkedHashMap</code> and <code>LinkedHashSet</code> cost the same and also remember insertion order; in Java 21 they have <code>firstEntry</code>, <code>lastEntry</code> and <code>pollFirstEntry</code>.</p>
<p><b><code>TreeMap</code> and <code>TreeSet</code>: sorted, O(log n).</b> A red-black tree keeps the keys in order, so besides <code>get</code>, <code>put</code> and <code>remove</code> in O(log n) you get the questions a hash table cannot answer: <code>floorKey(x)</code> (largest key ≤ x), <code>ceilingKey(x)</code> (smallest ≥ x), <code>higherKey</code>, <code>lowerKey</code>, <code>firstKey</code>, <code>lastKey</code>, <code>pollFirstEntry</code>, and views such as <code>headMap(x)</code> (keys &lt; x) and <code>tailMap(x)</code> (keys ≥ x). Each of those calls is O(log n); a view is cheap to create, iterating k entries of it costs O(log n + k), and in the JDK 21 source even the view's <code>size()</code> counts its entries one by one, O(k). Timetables are the Rail Saathi example: "the next departure at or after 09:40" is <code>ceilingKey(580)</code>, and it returns <code>null</code> when there is none.</p>
<p><b><code>PriorityQueue</code>: a binary heap.</b> <code>offer</code> and <code>poll</code> are O(log n), <code>peek</code> is O(1). The smallest element by the comparator comes out first, so a max-heap is <code>new PriorityQueue&lt;&gt;(Comparator.reverseOrder())</code>. Printing or iterating a priority queue shows its internal array order, not sorted order (<code>[1, 2, 4, 5, 3]</code> in the recorded run); only repeated <code>poll</code> gives sorted output. <code>remove(x)</code> and <code>contains(x)</code> scan the array, O(n). Building one from a whole collection with <code>new PriorityQueue&lt;&gt;(list)</code> heapifies in O(n).</p>
<p><b>Comparators.</b> Write <code>Comparator.comparingInt(Departure::minute).thenComparingInt(Departure::train)</code>, or <code>Integer.compare(a, b)</code> inside a lambda. Never <code>(a, b) -&gt; a - b</code>: the subtraction overflows when the values are far apart (2 000 000 000 − (−2 000 000 000) is −294 967 296), and the recorded run sorts <code>[-2000000000, 2000000000, 0]</code> into <code>[0, 2000000000, -2000000000]</code>. A comparator must return a negative number, zero or a positive number consistently; one that never returns a negative number left a list completely unsorted in the recorded run.</p>
<p><b>The cost of boxing.</b> A collection holds references to objects, so every <code>int</code> becomes an <code>Integer</code>: on HotSpot with its default settings 16 bytes for the object plus a 4-byte reference in the list. The recorded run of <code>BoxingCost.java</code> measured a million values: 4.0 MB as an <code>int[]</code>, 20.0 MB in a presized <code>ArrayList&lt;Integer&gt;</code>, 30.6 MB allocated in all when the list grew from empty, and 8.5 MB for a <code>HashMap&lt;Integer, Integer&gt;</code> with only 100 000 entries. Boxing also costs time (an allocation per value and an extra pointer to follow), so use <code>int[]</code> when the keys are small integers, for example counting with <code>int[26]</code> or <code>int[n + 1]</code>.</p>
<p><b>The <code>Integer</code> cache and <code>==</code>.</b> <code>==</code> on two <code>Integer</code> objects compares references. Autoboxing calls <code>Integer.valueOf</code>, whose specification promises to return cached objects for −128 to 127, so <code>==</code> happens to work for small values and fails above them: <code>127 == 127</code> is <code>true</code> and <code>128 == 128</code> is <code>false</code> in the recorded run. The classic interview bug is <code>map.get(a) == map.get(b)</code>: it passes every small test and fails when two counts reach 128. Compare with <code>equals</code>, or unbox one side into an <code>int</code> first. The upper end of the cache can even be raised with a JVM option (<code>-XX:AutoBoxCacheMax=1000</code> made <code>128 == 128</code> true in a test run), which is one more reason never to rely on it.</p>
<p><b>Two more API traps.</b> <code>List&lt;Integer&gt;</code> has two <code>remove</code> methods: <code>remove(int index)</code> and <code>remove(Object o)</code>. An <code>int</code> argument picks the index version, so <code>list.remove(1)</code> on <code>[10, 20, 30]</code> removes 20; to remove the value, write <code>list.remove(Integer.valueOf(10))</code>. And a key that changes after it was added is filed under its old hash code: in the recorded run, a list added to a <code>HashSet</code> and then extended could no longer be found, and adding it again made a set of size 2 holding two equal lists. Use immutable keys: records (lesson 2.5), strings, <code>List.copyOf</code>.</p>
<p><b>The cost table for the course.</b> n is the size of the collection, k the size of a range or result. "Amortised" means the average over a long sequence of calls. Hash costs are expected costs and include one <code>hashCode</code> and one or more <code>equals</code> calls on the key.</p>
<table>
<thead><tr><th>Lists and deques</th><th>Cost and note</th></tr></thead>
<tbody>
<tr><td><code>ArrayList</code> <code>get(i)</code>, <code>set(i, x)</code>, <code>size()</code>, <code>isEmpty()</code>, <code>getFirst()</code>, <code>getLast()</code>, <code>removeLast()</code></td><td>O(1); an array index</td></tr>
<tr><td><code>ArrayList</code> <code>add(x)</code>, <code>addLast(x)</code></td><td>amortised O(1); one O(n) copy when full; capacity × 1.5</td></tr>
<tr><td><code>ArrayList</code> <code>add(i, x)</code>, <code>remove(int i)</code>, <code>addFirst(x)</code>, <code>removeFirst()</code></td><td>O(n − i); shifts the elements after i</td></tr>
<tr><td><code>ArrayList</code> <code>contains(x)</code>, <code>indexOf(x)</code>, <code>remove(Object x)</code></td><td>O(n); a linear scan with <code>equals</code></td></tr>
<tr><td><code>ArrayList</code> <code>subList(a, b)</code></td><td>O(1); a view: changes write through to the list</td></tr>
<tr><td><code>ArrayList</code> <code>clear()</code>, <code>toArray()</code>, <code>new ArrayList&lt;&gt;(other)</code>, <code>addAll(other)</code></td><td>O(n)</td></tr>
<tr><td><code>ArrayDeque</code> <code>push</code>, <code>pop</code>, <code>peek</code>, <code>offer</code>, <code>poll</code>, <code>offerLast</code>, <code>pollFirst</code>, <code>peekFirst</code>, <code>addFirst</code>, <code>addLast</code>, <code>pollLast</code>, <code>peekLast</code>, <code>getFirst</code>, <code>getLast</code>, <code>removeFirst</code>, <code>removeLast</code></td><td>amortised O(1); circular array; no <code>null</code>, no index access</td></tr>
<tr><td><code>ArrayDeque</code> <code>contains(x)</code>, <code>remove(Object x)</code></td><td>O(n)</td></tr>
<tr><td><code>LinkedList</code> <code>get(i)</code></td><td>O(n); walks the nodes: prefer <code>ArrayDeque</code> or <code>ArrayList</code></td></tr>
</tbody>
</table>
<table>
<thead><tr><th>Hash, ordered and priority structures</th><th>Cost and note</th></tr></thead>
<tbody>
<tr><td><code>HashMap</code> <code>get</code>, <code>put</code>, <code>containsKey</code>, <code>remove</code>, <code>getOrDefault</code>, <code>merge</code>, <code>putIfAbsent</code>, <code>computeIfAbsent</code></td><td>O(1) expected; O(log n) worst case in a treeified bucket of <code>Comparable</code> keys</td></tr>
<tr><td><code>HashSet</code> <code>add</code>, <code>contains</code>, <code>remove</code></td><td>O(1) expected; <code>add</code> returns <code>false</code> for a duplicate</td></tr>
<tr><td><code>HashMap</code> <code>containsValue(v)</code></td><td>O(n); scans every entry</td></tr>
<tr><td>Iterating <code>keySet()</code>, <code>values()</code>, <code>entrySet()</code></td><td>O(n + capacity); order unspecified (<code>LinkedHashMap</code>: insertion order)</td></tr>
<tr><td><code>new HashMap&lt;&gt;()</code> filled with n puts</td><td>O(n) in total; resizes by doubling; <code>HashMap.newHashMap(n)</code> (Java 19+) presizes</td></tr>
<tr><td><code>LinkedHashMap</code> <code>firstEntry()</code>, <code>lastEntry()</code>, <code>pollFirstEntry()</code></td><td>O(1); Java 21 sequenced maps</td></tr>
<tr><td><code>TreeMap</code> <code>get</code>, <code>put</code>, <code>remove</code>, <code>containsKey</code>; <code>TreeSet</code> <code>add</code>, <code>contains</code>, <code>remove</code></td><td>O(log n); red-black tree</td></tr>
<tr><td><code>floorKey</code>, <code>ceilingKey</code>, <code>higherKey</code>, <code>lowerKey</code> (and the <code>…Entry</code> forms); <code>TreeSet</code> <code>floor</code>, <code>ceiling</code>, <code>higher</code>, <code>lower</code></td><td>O(log n); return <code>null</code> when no key qualifies</td></tr>
<tr><td><code>firstKey</code>, <code>lastKey</code>, <code>firstEntry</code>, <code>lastEntry</code>, <code>pollFirstEntry</code>, <code>pollLastEntry</code>; <code>TreeSet</code> <code>first</code>, <code>last</code>, <code>pollFirst</code>, <code>pollLast</code></td><td>O(log n); <code>firstKey</code> throws on an empty map, <code>firstEntry</code> returns <code>null</code></td></tr>
<tr><td><code>headMap</code>, <code>tailMap</code>, <code>subMap</code>, <code>headSet</code>, <code>tailSet</code></td><td>O(log n + k) to walk; a live view; its <code>size()</code> is O(k)</td></tr>
<tr><td><code>PriorityQueue</code> <code>offer</code>, <code>add</code>, <code>poll</code></td><td>O(log n); binary heap in an array</td></tr>
<tr><td><code>PriorityQueue</code> <code>peek</code>, <code>size</code>, <code>isEmpty</code></td><td>O(1)</td></tr>
<tr><td><code>PriorityQueue</code> <code>remove(Object x)</code>, <code>contains(x)</code></td><td>O(n); a scan; M12 shows lazy deletion instead</td></tr>
<tr><td><code>new PriorityQueue&lt;&gt;(collection)</code></td><td>O(n); heapify; iteration order is not sorted</td></tr>
</tbody>
</table>
<table>
<thead><tr><th>Arrays, strings and helpers</th><th>Cost and note</th></tr></thead>
<tbody>
<tr><td><code>Arrays.sort(int[])</code> (any primitive array)</td><td>O(n log n); dual-pivot quicksort with a heap-sort fallback in the JDK 21 source</td></tr>
<tr><td><code>Arrays.sort(T[], cmp)</code>, <code>list.sort(cmp)</code>, <code>Collections.sort(list)</code></td><td>O(n log n); TimSort, stable; about n comparisons on sorted input</td></tr>
<tr><td><code>Arrays.binarySearch(a, x)</code>, <code>Collections.binarySearch(list, x)</code></td><td>O(log n); the input must be sorted</td></tr>
<tr><td><code>Arrays.fill</code>, <code>copyOf</code>, <code>copyOfRange</code>, <code>equals</code>, <code>toString</code>, <code>clone()</code>, <code>System.arraycopy</code>, <code>Collections.reverse</code></td><td>O(n); <code>clone</code> and <code>copyOf</code> are shallow</td></tr>
<tr><td><code>Arrays.asList(a)</code>; <code>List.of(…)</code></td><td>O(1); O(n); a fixed-size view (no <code>add</code>); an immutable list</td></tr>
<tr><td><code>String</code> <code>charAt</code>, <code>length</code></td><td>O(1)</td></tr>
<tr><td><code>String</code> <code>substring(b, e)</code></td><td>O(e − b); copies (lesson 2.3)</td></tr>
<tr><td><code>String</code> <code>equals</code>, <code>compareTo</code>, <code>indexOf</code>, <code>contains</code>, <code>toCharArray</code>, <code>split</code>, <code>+</code>, <code>String.valueOf(char[])</code></td><td>O(n); <code>hashCode</code> is O(n) once, then cached</td></tr>
<tr><td><code>StringBuilder</code> <code>append</code>, <code>charAt</code>, <code>setCharAt</code>, <code>length</code>, <code>setLength(0)</code></td><td>amortised O(1) per character; the buffer doubles when full</td></tr>
<tr><td><code>StringBuilder</code> <code>insert(i, …)</code>, <code>deleteCharAt(i)</code>, <code>reverse()</code>, <code>toString()</code></td><td>O(n); shifts or copies characters</td></tr>
<tr><td><code>Integer.parseInt</code>, <code>Long.parseLong</code>, <code>String.valueOf(int)</code></td><td>O(digits); at most 10 or 19 digits, so O(1) in practice</td></tr>
</tbody>
</table>
<p>This lesson's first problem needs two of these structures, one to count and one to spot a repeat, and it has a verified wrong version that compares boxed values with <code>==</code>.</p>`,

  diagrams: [
    {
      id: "integer-cache", title: "Autoboxing shares cached Integer objects for −128..127, but not above",
      alt: "Left: the variables a and b both hold 127. Both arrows point to one Integer object holding 127, which lives in the Integer cache, a shared table of objects for minus 128 to 127. So a == b is true. Right: the variables c and d both hold 128. Each points to its own Integer object holding 128, created by Integer.valueOf because 128 is outside the cache. So c == d is false, while c.equals(d) is true.",
      svg: `<svg viewBox="0 0 640 220" xmlns="http://www.w3.org/2000/svg">
<rect class="c-mute" x="150" y="40" width="150" height="130" rx="10"/>
<text class="t-s" x="225" y="60" text-anchor="middle">Integer cache</text>
<text class="t-s" x="225" y="76" text-anchor="middle">−128 … 127</text>
<rect class="c-hl" x="185" y="96" width="80" height="40" rx="8"/><text class="t t-b" x="225" y="121" text-anchor="middle">127</text>
<rect class="c-box" x="20" y="64" width="64" height="32" rx="6"/><text class="t t-m" x="52" y="85" text-anchor="middle">a</text>
<rect class="c-box" x="20" y="132" width="64" height="32" rx="6"/><text class="t t-m" x="52" y="153" text-anchor="middle">b</text>
<path class="ar" d="M 86 80 L 181 108"/><path class="ar" d="M 86 148 L 181 124"/>
<text class="t" x="160" y="198" text-anchor="middle">a == b is true</text>
<rect class="c-box" x="360" y="64" width="64" height="32" rx="6"/><text class="t t-m" x="392" y="85" text-anchor="middle">c</text>
<rect class="c-box" x="360" y="132" width="64" height="32" rx="6"/><text class="t t-m" x="392" y="153" text-anchor="middle">d</text>
<rect class="c-alt" x="500" y="60" width="80" height="40" rx="8"/><text class="t t-b" x="540" y="85" text-anchor="middle">128</text>
<rect class="c-alt" x="500" y="128" width="80" height="40" rx="8"/><text class="t t-b" x="540" y="153" text-anchor="middle">128</text>
<path class="ar" d="M 426 80 L 496 80"/><path class="ar" d="M 426 148 L 496 148"/>
<text class="t" x="470" y="198" text-anchor="middle">c == d is false, c.equals(d) is true</text>
</svg>`
    },
    {
      id: "arraylist-growth", title: "ArrayList capacity grows by half each time it is full",
      alt: "A staircase of five backing arrays drawn as bars: capacity 10, then 15, then 22, then 33, then 49. Each new array is about 1.5 times the previous one. An add that finds the array full copies all current elements into the new array: 10 copies, then 15, 22 and 33. In a recorded run of one million adds, the list was full 30 times and copied 2 430 972 references in total, 2.43 per add.",
      svg: `<svg viewBox="0 0 640 230" xmlns="http://www.w3.org/2000/svg">
${GROW.map((c, k) => `<rect class="${k === GROW.length - 1 ? "c-hl" : "c-box"}" x="20" y="${18 + k * 36}" width="${c * 7}" height="26" rx="5"/><text class="t" x="${30 + c * 7}" y="${36 + k * 36}">capacity ${c}${k ? `: add #${GROW[k - 1] + 1} copied ${GROW[k - 1]}` : ": first array"}</text>`).join("")}
<text class="t-s" x="20" y="214">new capacity = old + old / 2; one million adds: 30 new arrays, 2.43 copies per add</text>
</svg>`
    }
  ],

  example: {
    title: "The traps, the growth and the costs, measured",
    tabs: [
      { label: "BoxedEquality.java", file: "practice/examples/m02-l4/BoxedEquality.java",
        output: "127 == 127: true   128 == 128: false   128 equals 128: true\n-128 == -128: true   -129 == -129: false\n100 each: get == get is true, equals is true, int == Integer is true\n200 each: get == get is false, equals is true, int == Integer is true\n" },
      { label: "CollectionTraps.java", file: "practice/examples/m02-l4/CollectionTraps.java",
        output: "remove(1):                 [10, 30]\nremove(Integer.valueOf(10)): [30]\nsorted with x - y:         [0, 2000000000, -2000000000]\nsorted with Integer::compare: [-2000000000, 0, 2000000000]\nbecause 2000000000 - (-2000000000) = -294967296\ncontains(route): false, contains([1, 2, 3]): false, size 1\nafter adding it again: size 2 [[1, 2, 3], [1, 2, 3]]\nStack [1, 2, 3] peek 3, ArrayDeque [3, 2, 1] peek 3\nArrayDeque.offer(null) threw NullPointerException\nPriorityQueue prints [1, 2, 4, 5, 3], polls 1 2 3 4 5\n" },
      { label: "ArrayListGrowth.java", file: "practice/examples/m02-l4/ArrayListGrowth.java",
        output: "new backing arrays: 30\ncapacity when full: [0, 10, 15, 22, 33, 49, 73, 109, 163, 244, 366, 549, 823, 1234] ... 810325\ngrowth ratios:      1.47 1.50 1.48 1.49 1.49 1.50\n1000000 adds copied 2430972 references, 2.43 per add\n" },
      { label: "BoxingCost.java", file: "practice/examples/m02-l4/BoxingCost.java",
        output: "int[1000000]                          4.0 MB\nnew ArrayList<Integer>(n), n adds    20.0 MB\nnew ArrayList<Integer>(), n adds     30.6 MB\nHashMap<Integer, Integer>, 1e5 puts   8.5 MB\n" },
      { label: "Timetable.java", file: "practice/examples/m02-l4/Timetable.java",
        output: "ceilingKey(580) = 610, floorKey(580) = 545, ceilingKey(901) = null\nheadMap(610) = {360=06:00 to Pune, 545=09:05 to Surat}\ntailMap(600) = {610=10:10 to Agra, 900=15:00 to Kota}\npollFirstEntry() = 360=06:00 to Pune, left [545, 610, 900]\nfree platforms [1, 5, 9]: floor(6) = 5, ceiling(6) = 9, pollFirst() = 1, then [5, 9]\npoll order: 12009 12431 12951\nPune bookings 3, Surat 0, trains to Pune [12127, 11007]\nput returns 1; add returns true, then false\nLinkedHashMap {Surat=4, Agra=1, Pune=2}\n" }
    ],
    note: `<p>Run each file with <code>java --source 21</code> and its name. <b>BoxedEquality.java</b> is the bug to remember: the same map code says "equal" at 100 bookings and "not equal" at 200. <b>CollectionTraps.java</b> puts each trap next to its fix. <b>ArrayListGrowth.java</b> and <b>BoxingCost.java</b> read the JVM's per-thread allocation counter (a HotSpot monitoring call): an add that allocates at least a new array's worth of bytes is a growth step. The capacity list starts at 0 because the first add replaces the shared empty array. <b>Timetable.java</b> uses every structure in the cost table on one station's departures; minute 580 is 09:40.</p>`
  },

  tryIt: [
    { type: "predict",
      q: `<p>What does this print?</p><pre><code>List&lt;Integer&gt; platforms = new ArrayList&lt;&gt;(List.of(3, 1, 2));
platforms.remove(1);
System.out.println(platforms);</code></pre>`,
      answer: "[3, 2]", accept: ["[3, 2]", "3, 2", "[3,2]", "3 2"],
      explain: `<p><code>1</code> is an <code>int</code>, so Java picks <code>remove(int index)</code> and removes the element at index 1, which is the value 1, leaving <code>[3, 2]</code>. Here the answer happens to look as if the value were removed; with <code>List.of(10, 20, 30)</code> the same call removes 20. To remove a value, write <code>platforms.remove(Integer.valueOf(1))</code>.</p>` },
    { type: "choose",
      q: `<p>You sort <code>int[]</code> pairs <code>{train, minute}</code> by departure minute, earliest first, and the code must be correct for any <code>int</code> values. Which comparator do you write?</p>`,
      options: [
        { t: "(a, b) -> a[1] - b[1]", ok: false, why: "Correct for minutes 0 to 1439, but the subtraction overflows for values far apart (2 000 000 000 − (−2 000 000 000) is negative), so it is not correct for any int." },
        { t: "Comparator.comparingInt(t -> t[1])", ok: true, why: "It compares with Integer.compare, which never overflows. The recorded run sorts the minutes as 45 375 610 960 1200." },
        { t: "(a, b) -> a[1] > b[1] ? 1 : 0", ok: false, why: "It never returns a negative number, so it breaks the comparator contract; in the recorded run the list stayed in its original order, 960 375 1200 45 610." },
        { t: "(a, b) -> Integer.compare(b[1], a[1])", ok: false, why: "Safe, but the arguments are swapped, so it sorts latest first: 1200 960 610 375 45 in the recorded run." }
      ] },
    { type: "predict",
      q: `<p>What does this print?</p><pre><code>Map&lt;String, Integer&gt; seats = new HashMap&lt;&gt;();
seats.put("B1", 128);
seats.put("B2", 128);
System.out.println(seats.get("B1") == seats.get("B2"));</code></pre>`,
      answer: "false", accept: ["false"],
      explain: `<p>Each <code>put</code> boxes 128 with <code>Integer.valueOf</code>, and 128 is outside the cache of −128 to 127, so the map holds two different <code>Integer</code> objects. <code>==</code> compares the references: <code>false</code>. With 127 it would print <code>true</code>, which is exactly why this bug survives small tests. Use <code>equals</code>, or unbox one side.</p>` }
  ],

  extraFiles: [
    { file: "practice/examples/m02-l4/PredictRemove.java", run: true, output: "[3, 2]\n" },
    { file: "practice/examples/m02-l4/ComparatorChoice.java", run: true, output: "comparingInt(t -> t[1]):        45 375 610 960 1200\n(a, b) -> a[1] > b[1] ? 1 : 0:  960 375 1200 45 610\nInteger.compare(b[1], a[1]):    1200 960 610 375 45\n" },
    { file: "practice/examples/m02-l4/PredictCache.java", run: true, output: "false\n" }
  ],

  mistakes: [
    { mistake: `<p>Comparing two <code>Integer</code> values with <code>==</code>, often as <code>map.get(a) == map.get(b)</code>.</p>`,
      fix: `<p>It compares references and works only inside the cache of −128 to 127. Use <code>a.equals(b)</code>, <code>Objects.equals(a, b)</code> when either can be <code>null</code>, or unbox: <code>int x = map.get(a);</code>.</p>` },
    { mistake: `<p>Calling <code>list.remove(i)</code> with an <code>int</code> when you meant to remove that value.</p>`,
      fix: `<p>An <code>int</code> argument selects <code>remove(int index)</code>. Remove a value with <code>list.remove(Integer.valueOf(x))</code>.</p>` },
    { mistake: `<p>Writing a comparator as <code>(a, b) -&gt; a - b</code>.</p>`,
      fix: `<p>The subtraction overflows for values far apart and silently gives the wrong order. Use <code>Integer.compare</code>, <code>Comparator.comparingInt</code> or <code>Comparator.naturalOrder()</code>.</p>` },
    { mistake: `<p>Using a mutable object (a <code>List</code>, an <code>int[]</code>, your own class with setters) as a <code>HashMap</code> key and changing it afterwards.</p>`,
      fix: `<p>The entry stays filed under the old hash code, so lookups miss it and duplicates appear. Use immutable keys such as records, strings or <code>List.copyOf</code>.</p>` },
    { mistake: `<p>Calling <code>contains</code> on a <code>List</code> or a <code>PriorityQueue</code> inside a loop, or <code>list.add(0, x)</code> repeatedly.</p>`,
      fix: `<p>Each call is O(n), so the loop is O(n²). Keep a <code>HashSet</code> next to the list for membership, and use an <code>ArrayDeque</code> to add at the front.</p>` },
    { mistake: `<p>Printing a <code>PriorityQueue</code> to check its order, or using <code>Stack</code> and <code>LinkedList</code> as stacks and queues.</p>`,
      fix: `<p>A heap prints in array order; poll to see priority order. <code>ArrayDeque</code> is the stack and the queue: O(1) at both ends, no synchronisation, no node objects.</p>` }
  ],

  production: `<p>These are the structures behind everyday services. Caches are hash maps: libraries such as Caffeine build on <code>ConcurrentHashMap</code>, and a small in-process LRU cache is a <code>LinkedHashMap</code> in access order whose <code>removeEldestEntry</code> drops the least recently used entry, a documented use of that class and the M27 design problem. Ordered maps answer range questions over time, such as "requests in the last minute" or "the next scheduled departure", in O(log n). Priority queues schedule work by deadline. Boxing is a real cost in high-volume Java: a service holding tens of millions of <code>Integer</code>s pays five times the memory of an <code>int[]</code> and more garbage collection, which is why primitive-collection libraries such as fastutil and Eclipse Collections exist. The <code>Integer</code>-cache bug also happens in production code reviews: a test with small IDs passes, and real IDs above 127 fail. Static-analysis tools such as SpotBugs and IntelliJ IDEA's inspections flag <code>==</code> between boxed numbers for that reason.</p>`,

  deeper: `<p><b>Inside <code>HashMap</code> (JDK 21 source).</b> The table length is a power of two, the default is 16 buckets, and the load factor is 0.75, so a default map doubles its table when the 13th entry arrives. The bucket index is <code>(n - 1) &amp; hash</code>, where <code>hash = h ^ (h &gt;&gt;&gt; 16)</code> mixes the high bits of <code>hashCode</code> into the low ones that the mask keeps. A bucket turns into a red-black tree when it holds more than 8 entries (<code>TREEIFY_THRESHOLD</code>) and the table has at least 64 buckets (<code>MIN_TREEIFY_CAPACITY</code>); below that the table resizes instead, and during a resize a tree bucket left with 6 or fewer entries turns back into a list. A correct <code>hashCode</code> is still your job: if every key returns the same hash, every operation pays for the collisions.</p>
<p><b>Why amortised O(1) needs a factor, not a step.</b> If <code>ArrayList</code> grew by a fixed 10 slots, n adds would copy about n²/20 elements in total. Growing by a factor g, the copies form a geometric series that ends with the last full size c &lt; n: c + c/g + c/g² + … = c · g / (g − 1), so fewer than 3n copies for g = 1.5 and 2n for doubling. The recorded run copied 2.43 per add, because its last full size was 810 325. <code>ArrayDeque</code> and <code>PriorityQueue</code> double while small (under 64 slots) and then grow by half, and <code>StringBuilder</code> roughly doubles.</p>
<p><b><code>Arrays.sort</code> and adversarial inputs.</b> A plain quicksort can be driven to O(n²) by a crafted input, which is a known attack on contest submissions in some languages. In the JDK 21 source, the dual-pivot quicksort that sorts primitive arrays switches to heap sort when its recursion gets too deep, so its worst case is O(n log n); sorting objects uses TimSort, a stable merge sort, also O(n log n) in the worst case.</p>
<p><b>The <code>Integer</code> cache's size.</b> The JDK 21 source reads the upper end from the system property <code>java.lang.Integer.IntegerCache.high</code>, which <code>-XX:AutoBoxCacheMax</code> sets; the lower end is fixed at −128. <code>Long</code>, <code>Short</code>, <code>Byte</code> and <code>Character</code> (up to 127) have fixed caches as well.</p>`,

  interview: {
    answer: `<p>"For counting I use a HashMap with merge, which is O(1) expected per element, so the whole pass is O(n). If the keys were small integers I'd use an int array instead, because boxing costs about five times the memory. When I compare two counts I compare ints or use equals, never == on Integer, because the Integer cache makes == work only from −128 to 127. If I needed the next larger key, I'd switch to a TreeMap with ceilingKey at O(log n); for a stack or a queue I'd use ArrayDeque, not Stack or LinkedList."</p>`,
    followups: [
      { q: "Why is ArrayList.add O(1) if it sometimes copies the whole array?", a: "The capacity grows by a constant factor, 1.5 in the JDK, so a copy of n elements happens only after about n / 3 cheap adds since the previous one. Spread over all adds, the copying is a constant per add: amortised O(1). A recorded million adds copied 2.43 references per add." },
      { q: "When would you choose a TreeMap over a HashMap?", a: "When I need order: the smallest or largest key, the nearest key below or above a value (floorKey, ceilingKey), or the keys in a range. Each costs O(log n). If I only need exact lookups, a HashMap's O(1) expected is faster." }
    ]
  },

  recall: {
    line: "ArrayList: O(1) get, amortised O(1) add; ArrayDeque for stacks and queues; HashMap O(1) expected; TreeMap O(log n) with floor and ceiling; PriorityQueue O(log n) offer and poll; equals, not ==, for Integer.",
    cards: [
      { front: "Why does map.get(a) == map.get(b) pass small tests and fail large ones?", back: "== compares Integer references, and autoboxing reuses cached objects only for −128 to 127. Compare with equals or unbox to int first." },
      { front: "What does list.remove(1) do on a List<Integer> holding [10, 20, 30]?", back: "It removes index 1 (the value 20), because an int argument selects remove(int index). Use remove(Integer.valueOf(10)) to remove a value." },
      { front: "Which collection answers \"smallest key at least x\", and at what cost?", back: "TreeMap.ceilingKey(x) or TreeSet.ceiling(x): O(log n), returning null when no key qualifies." },
      { front: "Why is (a, b) -> a - b a broken comparator?", back: "The subtraction overflows when a and b are far apart, which flips the sign and gives a wrong order. Use Integer.compare or Comparator.comparingInt." }
    ]
  },

  references: [
    { title: "Java SE 21: Collections Framework Overview", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/doc-files/coll-overview.html" },
    { title: "Java SE 21 API: Integer.valueOf(int) and the cache it promises", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Integer.html#valueOf(int)" },
    { title: "Java SE 21 API: java.util.TreeMap", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/TreeMap.html" }
  ],

  quick: [
    { type: "single", q: "Rail Saathi adds departures all day and repeatedly asks for the first departure at or after a given minute. Which structure fits best?",
      options: [
        { t: "A TreeMap from minute to train, with ceilingKey(minute)", ok: true, why: "Inserts and the ceiling query are both O(log n), and the keys stay sorted as departures are added." },
        { t: "A HashMap from minute to train, checking minute, minute + 1, … until a key is found", ok: false, why: "Each query can step through up to 1440 minutes, and a hash map has no notion of the next key." },
        { t: "An ArrayList sorted again after every insert", ok: false, why: "Each sort is O(n log n); even inserting in order with a shift is O(n) per departure." }
      ] },
    { type: "short", q: "You push 1, 2 and 3 onto an ArrayDeque with push and then print it. What is printed?",
      answers: ["[3, 2, 1]", "3, 2, 1", "[3,2,1]", "3 2 1"], why: "push adds at the front, so the deque prints from the top of the stack: [3, 2, 1]. A Stack would print [1, 2, 3], bottom first; both peek at 3." },
    { type: "single", q: "What does list.contains(x) cost on an ArrayList of n elements?",
      options: [
        { t: "O(1), like get(i)", ok: false, why: "get(i) uses the index; contains has to look for the value." },
        { t: "O(log n), because the list is an array", ok: false, why: "Only a sorted list allows binary search, and contains does not assume that." },
        { t: "O(n), a linear scan with equals", ok: true, why: "It compares x with each element in turn. Keep a HashSet beside the list when membership is asked often." }
      ] }
  ]
};
