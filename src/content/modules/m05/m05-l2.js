// Lesson 5.2 · Hashing from the inside: a small chained hash map in Java, the hashCode and equals
// contract, load factor and resizing, tree bins, anti-hash inputs and counting arrays. Every JDK
// detail was checked against the JDK 21 source (java/util/HashMap.java, java/lang/Integer.java,
// java/lang/Object.java, java/lang/runtime/ObjectMethods.java); outputs come from the files in
// practice/examples/m05-l2/ run with JDK 21.0.13.
const node = (x, y, w, h, cls, text) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/><text class="t-s" x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle">${text}</text>`;
const bucketRow = (x, y, h, idx, chain, w) => `<rect class="c-mute" x="${x}" y="${y}" width="34" height="${h}" rx="5"/><text class="t-s" x="${x + 17}" y="${y + h / 2 + 4}" text-anchor="middle">[${idx}]</text>${chain.length ? chain.map((c, k) => (k ? `<path class="ar" d="M ${x + 44 + k * (w + 22) - 20} ${y + h / 2} L ${x + 44 + k * (w + 22) - 9} ${y + h / 2}"/>` : "") + node(x + 44 + k * (w + 22), y, w, h, c[1], c[0])).join("") : `<text class="t-s" x="${x + 48}" y="${y + h / 2 + 4}">null</text>`}`;

export default {
  id: "m05-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m02-l4", "m03-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A hash map finds a key without looking at every entry. It turns the key into a number, uses the number to pick one of many buckets, and searches only that bucket. Java's <code>HashMap</code> keeps the buckets short by doubling its table when it is three-quarters full, and it turns a bucket that grows very long into a small tree. All of this works only if equal keys always produce the same number.</p>`,
  analogy: {
    text: `<p>A station parcel office with numbered pigeonholes. The clerk works out a pigeonhole from the parcel's booking number, puts the parcel there, and later looks only in that hole. Parcels that land in the same hole are stacked, and the clerk reads each label in that stack. When the office gets crowded, it doubles the number of pigeonholes and re-sorts the parcels by one more digit of their numbers.</p>`,
    limit: `<p>The clerk reads labels by eye. A <code>HashMap</code> relies on two methods you write, <code>hashCode</code> and <code>equals</code>: if they disagree about which keys are the same, it searches the wrong hole and reports that the parcel is not there.</p>`
  },
  how: `<p><b>From key to bucket.</b> A <code>HashMap</code> keeps its entries in an array called the table; each slot is a bucket. For a key it computes <code>h = key.hashCode()</code>, then the <b>spread hash</b> <code>h ^ (h &gt;&gt;&gt; 16)</code>, then the index <code>(n − 1) &amp; hash</code>, where n is the table length. n is always a power of two, so n − 1 is all ones in binary and the AND keeps the low bits of the hash: the same as <code>hash mod n</code> for a non-negative hash, in one instruction, and never negative. The spread step folds the high 16 bits into the low 16, because the mask only sees low bits; without it, keys that differ only in their high bits would always share a bucket. <code>Integer.hashCode()</code> is the value itself. <code>String.hashCode()</code> is s[0]·31<sup>len−1</sup> + … + s[len − 1] in <code>int</code> arithmetic, computed once and then cached inside the string.</p>
<table>
<thead><tr><th>key</th><th><code>hashCode()</code></th><th>spread hash</th><th>bucket of 4</th><th>bucket of 8</th></tr></thead>
<tbody>
<tr><td>"PUN"</td><td>79593</td><td>79592</td><td>0</td><td>0</td></tr>
<tr><td>"AGR"</td><td>64748</td><td>64748</td><td>0</td><td>4</td></tr>
<tr><td>"SUR"</td><td>82480</td><td>82481</td><td>1</td><td>1</td></tr>
<tr><td>"AHM"</td><td>64774</td><td>64774</td><td>2</td><td>6</td></tr>
</tbody>
</table>
<p><b>Collisions and chains.</b> Two keys collide when they get the same index, as "PUN" and "AGR" do in a table of 4. With <b>separate chaining</b>, each bucket holds a singly linked chain of nodes (hash, key, value, next). <code>put</code> walks the chain: a node with the same hash whose key <code>equals</code> the new key gets the new value; otherwise a new node is added (<code>java.util.HashMap</code> appends it at the tail). <code>get</code> walks the same chain. The stored hash is compared first because it is cheap and almost always differs between different keys; <code>equals</code> runs only when the hashes match.</p>
<p><b>The hashCode and equals contract.</b> The documentation of <code>Object</code> requires <code>equals</code> to be reflexive, symmetric, transitive and consistent, and <code>x.equals(null)</code> to be false. <code>hashCode</code> must return the same number on every call as long as the fields used by <code>equals</code> do not change, and <b>equal objects must have equal hash codes</b>. Unequal objects may share a hash code; that is a collision, legal but slower. Break the rule and <code>get</code> searches a different bucket from the one the key was stored in. <code>String</code>, the boxed types and records keep the contract. Arrays do not override either method, so they compare by identity, and an <code>int[]</code> or <code>char[]</code> is useless as a key.</p>
<p><b>Load factor and resizing.</b> The load factor is size / n. <code>HashMap</code>'s default is 0.75: the threshold is <code>(int) (n × 0.75f)</code>, and when <code>++size &gt; threshold</code> the table doubles. A <code>new HashMap&lt;&gt;()</code> has no table until the first <code>put</code>, which creates 16 buckets with threshold 12, so the 13th key doubles it to 32. <code>new HashMap&lt;&gt;(100)</code> rounds 100 up to 128 buckets, whose threshold is 96, so the 97th key still triggers a resize; <code>HashMap.newHashMap(100)</code> (Java 19 and later) sizes the table for 100 keys and starts with 256. A resize splits each chain by one bit, <code>hash &amp; oldCap</code>: each node either stays at index j or moves to j + oldCap, the chain keeps its order, and no <code>hashCode</code> is called again. Because the table doubles, the total work of all resizes over n puts is O(n): O(1) amortised per put.</p>
<p><b>Why long bins become trees, and when.</b> With well-spread hash codes and a load factor of at most 0.75, chains are tiny. The <code>HashMap</code> source notes that under random hash codes the bucket sizes follow a Poisson distribution with a mean of about 0.5, so a chain of 8 has a probability of about 6 in 100 million. A long chain therefore means poor or hostile hash codes. Since Java 8 (JEP 180), when a <code>put</code> adds a node to a chain that already has 8 nodes (<code>TREEIFY_THRESHOLD</code>), <code>treeifyBin</code> runs. If the table has fewer than 64 buckets (<code>MIN_TREEIFY_CAPACITY</code>), it resizes instead, because a bigger table usually splits the chain. Otherwise the chain becomes a red-black tree of <code>TreeNode</code>s, ordered by hash and then by <code>compareTo</code> when the keys are of the same <code>Comparable</code> class. When a resize splits a tree bin, a half with 6 nodes or fewer (<code>UNTREEIFY_THRESHOLD</code>) becomes a chain again, and removals do the same once the tree is too small. A <code>TreeNode</code> is about twice the size of a plain node, which is why only long bins are converted.</p>
<p><b>Best, expected and worst cases.</b> With well-spread hash codes each operation costs O(1) expected. In the worst case every key lands in one bucket: as a chain that is O(n) per operation. A tree bin brings it down to O(log n), but only if the colliding keys have <i>different</i> hash values or are <code>Comparable</code>. Keys with the same hash and no order cannot be steered left or right, so a lookup may search the whole tree, and it is O(n) again.</p>
<p><b>Anti-hash inputs.</b> On judges with hacking, such as Codeforces, other contestants may submit inputs built against a known hash function so that every key lands in one bucket. Java's spread function is public, so <code>Integer</code> keys can be chosen to collide in the final table; tree bins then keep each operation at O(log n), slower but safe. Composite keys that are not <code>Comparable</code>, such as a record of two ints, have no such protection, and records hash in a predictable way: in JDK 21, <code>Cell(r, c)</code> hashes to 31r + c, so <code>Cell(0, 31)</code> and <code>Cell(1, 0)</code> collide, and the million cells of a 1000 × 1000 grid share only 31 969 hash codes. Defences: encode the key as one <code>int</code> or <code>long</code> (<code>r * cols + c</code>), sort instead of hashing, or use a <code>TreeMap</code> for a guaranteed O(log n).</p>
<p><b>When a counting array beats a map.</b> If the keys are small non-negative integers in a known range (letters <code>'a'</code> to <code>'z'</code>, values up to about 10⁶), <code>int[] count = new int[range]</code> gives O(1) in the worst case, with no hashing, no boxing and 4 bytes per counter. Measured with JDK 21, a <code>HashMap&lt;Integer, Integer&gt;</code> costs about 57 bytes per entry when the values are small (cached) and about 74 when they exceed 127. Use a map when the range is large or sparse (coach numbers up to 10⁹, as in Busiest Coach) or the keys are not integers.</p>`,
  diagrams: [
    {
      id: "chains-and-resize", title: "Four stations in 4 buckets, then in 8 after the table doubles",
      alt: "Left: a table of 4 buckets with threshold 3 after three puts. Bucket 0 holds a chain AGR=Agra then PUN=Pune, because both spread hashes end in binary 00; bucket 1 holds SUR=Surat; buckets 2 and 3 are null. Putting AHM makes the size 4, more than 3, so the table doubles. Right: 8 buckets with threshold 6. Bucket 0 holds PUN=Pune, which stayed because hash & 4 is 0 for it; bucket 1 holds SUR=Surat; bucket 4 holds AGR=Agra, which moved because hash & 4 is 4 for it; bucket 6 holds AHM=Ahmedabad; the other buckets are null.",
      svg: `<svg viewBox="0 0 640 262" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="10" y="18">4 buckets, threshold 3</text>
${[[0, [["AGR=Agra", "c-hl"], ["PUN=Pune", "c-hl"]]], [1, [["SUR=Surat", "c-box"]]], [2, []], [3, []]].map(([i, ch], r) => bucketRow(10, 30 + r * 34, 26, i, ch, 104)).join("")}
<text class="t-s" x="10" y="186">put("AHM"): size 4 &gt; 3,</text>
<text class="t-s" x="10" y="202">so the table doubles</text>
<path class="ar" d="M 150 194 L 316 194"/>
<text class="t t-b" x="330" y="18">8 buckets, threshold 6</text>
${[[0, [["PUN=Pune", "c-box"]]], [1, [["SUR=Surat", "c-box"]]], [2, []], [3, []], [4, [["AGR=Agra", "c-hl"]]], [5, []], [6, [["AHM=Ahmedabad", "c-alt"]]], [7, []]].map(([i, ch], r) => bucketRow(330, 30 + r * 28, 22, i, ch, 116)).join("")}
<text class="t-s" x="506" y="45">stayed: hash &amp; 4 = 0</text>
<text class="t-s" x="506" y="157">moved: hash &amp; 4 = 4</text>
<text class="t-s" x="506" y="213">the new key</text>
</svg>`
    },
    {
      id: "treeify-or-resize", title: "What happens when a chain gets long",
      alt: "A flow chart. A put adds a node to a chain that already has 8 nodes. If the table has fewer than 64 buckets, HashMap resizes: the table doubles and the chain may split. Otherwise it treeifies the bucket: a red-black tree ordered by hash, then by compareTo. A resize that splits a tree bin turns a half with 6 or fewer nodes back into a chain.",
      svg: `<svg viewBox="0 0 620 250" xmlns="http://www.w3.org/2000/svg">
<rect class="c-box" x="130" y="8" width="360" height="38" rx="8"/><text class="t" x="310" y="32" text-anchor="middle">put adds a node to a chain that already has 8</text>
<path class="ar" d="M 310 48 L 310 74"/>
<rect class="c-alt" x="190" y="78" width="240" height="38" rx="8"/><text class="t t-b" x="310" y="102" text-anchor="middle">table.length &lt; 64 ?</text>
<path class="ar" d="M 220 118 L 150 150"/><text class="t-s" x="160" y="130">yes</text>
<path class="ar" d="M 400 118 L 470 150"/><text class="t-s" x="448" y="130">no</text>
<rect class="c-box" x="10" y="154" width="280" height="50" rx="8"/><text class="t" x="150" y="175" text-anchor="middle">resize(): double the table</text><text class="t-s" x="150" y="194" text-anchor="middle">a bigger table often splits the chain</text>
<rect class="c-hl" x="330" y="154" width="280" height="50" rx="8"/><text class="t" x="470" y="175" text-anchor="middle">treeify: a red-black tree</text><text class="t-s" x="470" y="194" text-anchor="middle">ordered by hash, then by compareTo</text>
<text class="t-s" x="310" y="236" text-anchor="middle">Splitting a tree bin in a resize turns a half with 6 or fewer nodes back into a chain.</text>
</svg>`
    },
    {
      id: "integer-cache", title: "What == compares on boxed Integers",
      alt: "Left: Integer a = 127 and Integer b = 127 both refer to one shared object in IntegerCache.cache, so a == b is true. Right: Integer c = 128 and Integer d = 128 refer to two different Integer objects, each holding 128, so c == d is false while c.equals(d) is true.",
      svg: `<svg viewBox="0 0 620 176" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="20" y="20">Integer a = 127, b = 127;</text>
<rect class="c-mute" x="20" y="44" width="56" height="30" rx="5"/><text class="t" x="48" y="64" text-anchor="middle">a</text>
<rect class="c-mute" x="20" y="100" width="56" height="30" rx="5"/><text class="t" x="48" y="120" text-anchor="middle">b</text>
<path class="ar" d="M 78 59 L 146 80"/><path class="ar" d="M 78 115 L 146 96"/>
<rect class="c-hl" x="150" y="64" width="156" height="48" rx="6"/><text class="t" x="228" y="85" text-anchor="middle">Integer 127</text><text class="t-s" x="228" y="102" text-anchor="middle">shared, from the cache</text>
<text class="t-s" x="20" y="162">a == b is true: one object</text>
<text class="t t-b" x="330" y="20">Integer c = 128, d = 128;</text>
<rect class="c-mute" x="330" y="44" width="56" height="30" rx="5"/><text class="t" x="358" y="64" text-anchor="middle">c</text>
<rect class="c-mute" x="330" y="100" width="56" height="30" rx="5"/><text class="t" x="358" y="120" text-anchor="middle">d</text>
<path class="ar" d="M 388 59 L 456 59"/><path class="ar" d="M 388 115 L 456 115"/>
<rect class="c-alt" x="460" y="42" width="130" height="34" rx="6"/><text class="t" x="525" y="64" text-anchor="middle">Integer 128</text>
<rect class="c-alt" x="460" y="98" width="130" height="34" rx="6"/><text class="t" x="525" y="120" text-anchor="middle">Integer 128</text>
<text class="t-s" x="330" y="162">c == d is false: two objects; c.equals(d) is true</text>
</svg>`
    }
  ],
  example: {
    title: "A chained map built by hand, and java.util.HashMap observed from outside",
    tabs: [
      { label: "ChainedMap.java", file: "practice/examples/m05-l2/ChainedMap.java",
        output: "size 3, 4 buckets | 0: AGR=Agra -> PUN=Pune | 1: SUR=Surat\nsize 4, 8 buckets | 0: PUN=Pune | 1: SUR=Surat | 4: AGR=Agra | 6: AHM=Ahmedabad\nget(AGR) = Agra, get(DEL) = null\nsize 4, 8 buckets | 0: PUN=Pune | 1: SUR=Surat Junction | 4: AGR=Agra | 6: AHM=Ahmedabad\n" },
      { label: "Collisions.java", file: "practice/examples/m05-l2/Collisions.java",
        output: "1000 keys in a java.util.HashMap, then 1000 lookups:\ndistinct hash codes            1000 found, 1.0 equals calls per get\none hash code, Comparable      1000 found, 10.4 equals calls per get\none hash code, not Comparable  1000 found, 501.5 equals calls per get\n" },
      { label: "LoadFactor.java", file: "practice/examples/m05-l2/LoadFactor.java",
        output: "12 keys: [17, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]\n13 keys: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 17]\nnew HashMap<>(100), 96 keys: starts with 129\nnew HashMap<>(100), 97 keys: starts with 1\nHashMap.newHashMap(100), 2 keys: starts with 1\n" }
    ],
    note: `<p>Run each with <code>java --source 21 ChainedMap.java</code> (and so on). <b>ChainedMap</b> is a working map with <code>put</code>, <code>get</code> and doubling; removing a key is left for your first problem. Unlike <code>java.util.HashMap</code>, it puts a new node at the <i>front</i> of its chain, which is simpler and just as correct. <b>Collisions</b> counts <code>equals</code> calls inside the real <code>HashMap</code>: with one shared hash code and <code>Comparable</code> keys the tree bin needs about 10 per lookup; without an order it is about n / 2, a linear search. With 10 000 keys the same program gives 13.9 and 5001.5. <b>LoadFactor</b> uses iteration order, which follows the buckets, to show exactly when the table grows; never rely on that order in real code.</p>`
  },
  tryIt: [
    { type: "predict",
      q: `<p>What does this print?</p><pre><code>Integer a = 127, b = 127;
Integer c = 128, d = 128;
System.out.println((a == b) + " " + (c == d));</code></pre>`,
      answer: "true false", accept: ["true false", "true, false", "true  false"],
      explain: `<p>Autoboxing calls <code>Integer.valueOf</code>, which returns the shared objects of <code>IntegerCache</code> for −128 to 127 and a new <code>Integer</code> otherwise. So <code>a</code> and <code>b</code> are one object and <code>c</code> and <code>d</code> are two, and <code>==</code> compares objects, not values. The same trap hides in <code>map.get(x) == map.get(y)</code>: two stations with 1000 passengers each give <code>false</code>, while <code>equals</code> and unboxing give <code>true</code>. Step through more values in the <a href="#/dev/widgets?e=hashmap/integer-cache&amp;input={values:[127,128,-128,-129,1000]}">Integer cache visualiser</a>.</p>` },
    { type: "predict",
      q: `<p>You create <code>new HashMap&lt;&gt;(100)</code> and put 100 different keys into it. During which <code>put</code> (1st, 2nd, …) does its table grow for the first time? Type the number.</p>`,
      answer: "97", accept: ["97", "97th", "the 97th"],
      explain: `<p>The requested capacity is rounded up to a power of two, 128, and the threshold is <code>(int) (128 × 0.75f) = 96</code>. The 97th key makes size 97 &gt; 96, so the table doubles to 256. <code>LoadFactor.java</code> shows it: with 96 keys, 129 still shares bucket 1 with 1, and with 97 it does not. To hold 100 keys without a resize, use <code>HashMap.newHashMap(100)</code>, which starts with 256 buckets.</p>` },
    { type: "choose",
      q: `<p><code>Station</code> overrides <code>equals</code> (two stations are equal when their codes are equal) but not <code>hashCode</code>. You call <code>set.add(new Station("PUN"))</code> twice on an empty <code>HashSet</code>. What happens?</p>`,
      options: [
        { t: "The set has size 1, because equals says the two stations are the same", ok: false, why: "HashSet looks at the hash code first. The two objects keep Object's identity hash codes, which are unrelated, so they go to different buckets and equals is never even called." },
        { t: "The set has size 2, and contains(new Station(\"PUN\")) is false", ok: true, why: "Equal objects must have equal hash codes. Without hashCode the second station looks like a new key, and a third, equal object searches yet another bucket. BrokenKeys.java prints exactly this." },
        { t: "The second add throws an IllegalStateException", ok: false, why: "Nothing checks the contract at run time; the set simply gives wrong answers, which is why the bug is easy to miss." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m05-l2/StationHashes.java", run: true, output: "PUN 79593 79592 0 0\nAGR 64748 64748 0 4\nSUR 82480 82481 1 1\nAHM 64774 64774 2 6\n65537 without spread: 1, with spread: 0\n\"Aa\" and \"BB\": 2112 2112\n" },
    { file: "practice/examples/m05-l2/BoxedCounts.java", run: true, output: "true false\n== on the boxes:    false\nequals:             true\nunboxed to int:     true\n" },
    { file: "practice/examples/m05-l2/BrokenKeys.java", run: true, output: "equals without hashCode: size 2, contains false\nequals(Station) overload: size 2, contains false\nmutated key: size 1, contains(s) false, contains(3, 12) false\nrecord key: size 1, contains true\n" },
    { file: "practice/examples/m05-l2/CellHash.java", run: true, output: "Cell(0, 31): 31, Cell(1, 0): 31\n1000000 cells: 31969 record hash codes, 1000000 id hash codes\n" },
    { file: "practice/examples/m05-l2/MemoryPerEntry.java", run: false },
    { file: "practice/examples/m05-l2/CountTiming.java", run: false }
  ],
  mistakes: [
    { mistake: `<p>Overriding <code>equals</code> but not <code>hashCode</code>, or writing <code>equals(Station other)</code>, which overloads <code>equals(Object)</code> instead of overriding it.</p>`,
      fix: `<p>Override both, with <code>@Override</code> so the compiler catches a wrong signature, and build them from the same fields. Or use a record. In <code>BrokenKeys.java</code> both broken versions give a set of size 2 that cannot find its own station.</p>` },
    { mistake: `<p>Changing a key's fields while it is stored in a map or set.</p>`,
      fix: `<p>The entry stays in the bucket of the old hash. In <code>BrokenKeys.java</code> the set still has size 1, yet <code>contains</code> is false for the changed seat <i>and</i> for an equal copy of the original. Make keys immutable: final fields, or a record.</p>` },
    { mistake: `<p>Comparing boxed counts with <code>==</code>, for example <code>map.get(a) == map.get(b)</code>.</p>`,
      fix: `<p>It works up to 127 and fails from 128, because only −128 to 127 are cached. Use <code>equals</code>, <code>Objects.equals</code>, or unbox to <code>int</code> first.</p>` },
    { mistake: `<p>Using an array as a key: a <code>char[]</code> of sorted letters, or an <code>int[]</code> point.</p>`,
      fix: `<p>Arrays keep <code>Object</code>'s identity <code>equals</code> and <code>hashCode</code>, so two arrays with the same contents are two different keys. Use a <code>String</code>, a record, or a single <code>long</code> built from the values.</p>` },
    { mistake: `<p>Relying on the order in which a <code>HashMap</code> lists its keys, for example to break ties.</p>`,
      fix: `<p>The order follows the buckets and changes when the table grows: <code>LoadFactor.java</code> lists 17 before 1 with 12 keys and after 12 with 13. Use <code>LinkedHashMap</code> for insertion order, <code>TreeMap</code> for sorted order, or put the tie rule in the comparison.</p>` }
  ],
  production: `<p>Hash maps are the default in-memory index of almost every Java service: a cache from booking id to booking, a set of request ids already processed, the routing table from a URL path to its handler. For shared maps, <code>ConcurrentHashMap</code> uses the same table of bins: in the JDK 21 source, the first node of an empty bin is inserted with a compare-and-set, other updates lock the bin's first node, and long bins become trees with the same thresholds (8 and 64).</p>
<p>Two production lessons come straight from this lesson's internals. First, <b>hostile keys</b>: in 2011 researchers showed that web servers on many platforms, Java among them, could be slowed to a crawl by request parameters crafted to collide in their hash tables. Java first added an alternative hash for <code>String</code> keys and then, in Java 8, replaced it with tree bins (JEP 180), which help any <code>Comparable</code> key; limits on the number of parameters per request remain a server setting worth knowing. Second, <b>memory</b>: at roughly 57 bytes per entry, a cache of 10 million <code>Integer</code> pairs costs over half a gigabyte, so large services pre-size maps with <code>HashMap.newHashMap(n)</code>, encode composite keys as <code>long</code>s, or use primitive-keyed maps from libraries such as fastutil or Eclipse Collections. Other systems make other trade-offs: Redis grows its hash tables by rehashing a few buckets at a time, so that no single command pays for a whole resize. In Rail Saathi, the PNR-to-booking lookup on every page view is exactly this structure.</p>`,
  deeper: `<p><b>Open addressing.</b> Instead of chains, store entries in the table itself and, on a collision, probe the next slot (linear probing). It is compact and cache-friendly, but deletion needs "deleted" markers so that later searches do not stop at the gap, and performance falls sharply as the table fills. In the JDK, <code>IdentityHashMap</code> is a linear-probe table; <code>HashMap</code> uses chains and tree bins.</p>
<p><b>Powers of two against primes.</b> The legacy <code>Hashtable</code> starts with 11 buckets and computes <code>(hash &amp; 0x7FFFFFFF) % tab.length</code>. A prime length mixes poor hash codes better; a power of two allows the mask, the one-bit split on resize and, with the spread step, good enough mixing. JEP 180 left <code>Hashtable</code> without tree bins.</p>
<p><b>Why 31?</b> It is an odd prime, so multiplying by it loses no information modulo 2<sup>32</sup>, and <code>31 * h</code> equals <code>(h &lt;&lt; 5) − h</code>. Short strings still collide: "Aa" and "BB" both hash to 2112, and because the hash is built block by block, all strings of one length made from those two blocks, such as "AaBB", "BBAa" and "AaAa", share one hash code as well.</p>
<p><b>Tree bins in detail.</b> Within a tree bin, nodes are ordered by hash, then by <code>compareTo</code> when both keys are of the same class C that implements <code>Comparable&lt;C&gt;</code> (checked by reflection in <code>comparableClassFor</code>). Ties on insertion are broken by class name and <code>System.identityHashCode</code>, only to keep the tree consistent; a lookup cannot use that order, so it searches both subtrees. That is the 501.5 in <code>Collisions.java</code>.</p>
<p><b>The cache's upper bound can move.</b> In the JDK 21 source, <code>IntegerCache.low</code> is fixed at −128, but the upper bound is 127 only by default: the JVM option <code>-XX:AutoBoxCacheMax=&lt;n&gt;</code> raises it. Run with <code>java -XX:AutoBoxCacheMax=1000 --source 21 BoxedCounts.java</code>, the same program prints <code>true true</code> and the two stations with 1000 passengers compare equal with <code>==</code>. A boxed <code>==</code> can therefore pass on one machine and fail on another, which is one more reason never to use it.</p>
<p><b>Randomised hashing.</b> A hash table that picks a random multiplier per run (universal hashing) defeats inputs prepared in advance. <code>java.util.HashMap</code> does not randomise; if you need it on a judge, mix a random seed into a <code>long</code> key yourself before storing it.</p>`,
  interview: {
    answer: `<p>"A HashMap is an array of buckets. For a key it takes hashCode, XORs the high 16 bits into the low 16, and masks with the table length minus one; the length is a power of two, so that's the hash mod n without a division. Each bucket holds a chain of nodes. put walks the chain, compares the stored hash and then equals, and either updates the value or adds a node, so every key is in exactly one node in its own bucket. When size passes 0.75 of the table length the table doubles, and each chain splits by one bit, so the resizes cost O(1) amortised per put. With a reasonable hash that gives O(1) expected for get and put. The worst case is every key in one bucket: O(n) as a list. Since Java 8, a chain that would pass 8 nodes becomes a red-black tree once the table has at least 64 buckets, which brings it to O(log n) if the keys differ in hash or are Comparable. All of this relies on the contract: equal keys must have equal hash codes, and a key mustn't change while it's in the map."</p>`,
    followups: [
      { q: "What happens when two different keys have the same hashCode?", a: "They land in the same bucket, and equals tells them apart, so the map is still correct, only slower. Many such keys make a long chain; when a put adds a 9th node to a chain, the bucket is treeified if the table has 64 or more buckets (otherwise the table resizes). If the keys are not Comparable, a lookup in that tree may still search every node." },
      { q: "Why does HashMap resize at 0.75 and not when it is full?", a: "It is a time-for-space trade-off. At 0.75 the average bucket holds about half a node, and right after a resize the table has only about 2.7 buckets per key. Waiting until 1.0 makes collisions more frequent; resizing at 0.5 would double the memory for a small gain." }
    ]
  },
  recall: {
    line: "index = (n − 1) & (h ^ (h >>> 16)); equal keys must have equal hash codes; the table doubles when size > 0.75 n (the 13th key of a default map); a chain is treeified when a put would give it a 9th node and the table has at least 64 buckets, otherwise the table resizes; O(1) expected, O(n) worst as a chain, O(log n) in a tree bin when keys differ in hash or are Comparable.",
    cards: [
      { front: "Which cues in a question point to hashing internals rather than a hash-map pattern?", back: "Build a map or set without the library (Design HashMap), explain what get and put cost and when they degrade, or use keys of your own class." },
      { front: "Invariant of a chained hash table?", back: "Every key is in exactly one node, in bucket hash(key) & (n − 1); size ≤ 0.75 n after every put." },
      { front: "When does java.util.HashMap resize, and when does it treeify a bucket?", back: "Resize when ++size > threshold = (int)(n × 0.75): the 13th key of a default map. Treeify when a put adds a node to a chain that already has 8 nodes and the table has at least 64 buckets; with fewer, it resizes instead." },
      { front: "HashMap costs: expected, worst as a chain, worst as a tree bin?", back: "O(1) expected; O(n) when all keys share a bucket as a chain; O(log n) in a tree bin if the colliding keys differ in hash or are Comparable, but still O(n) for equal hashes without an order." },
      { front: "Integer a = 128, b = 128; what is a == b, and why?", back: "false: autoboxing caches only −128 to 127, so == compares two different objects. Use equals or unbox." }
    ]
  },
  references: [
    { title: "Java SE 21 API: HashMap (load factor, capacity, iteration order)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashMap.html" },
    { title: "Java SE 21 API: Object.hashCode and Object.equals (the contract)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Object.html#hashCode()" },
    { title: "JEP 180: Handle Frequent HashMap Collisions with Balanced Trees", url: "https://openjdk.org/jeps/180" }
  ],
  quick: [
    { type: "single", q: "A HashMap has 16 buckets. Which bucket does the Integer key 65537 go to? (Integer.hashCode() is the value itself.)",
      options: [
        { t: "0", ok: true, why: "The spread hash is 65537 ^ (65537 >>> 16) = 65537 ^ 1 = 65536, and 65536 & 15 = 0." },
        { t: "1", ok: false, why: "That is 65537 & 15, the bucket without the spread step. HashMap XORs the high 16 bits into the low 16 first." },
        { t: "65537 % 16 = 1, because the index is the hash modulo the length", ok: false, why: "The mask equals a modulo only when applied to the spread hash, and the spread changes the low bits here." }
      ] },
    { type: "short", q: "A default new HashMap<>() receives 13 different keys. How many buckets does its table have after the 13th put?",
      answers: ["32", "32 buckets"],
      why: "The first put creates 16 buckets with threshold 12; the 13th key makes size 13 > 12, so the table doubles to 32." },
    { type: "multi", q: "With tree bins (Java 8 and later), which sets of colliding keys can still make a HashMap lookup take time proportional to the number of keys in the bucket?",
      options: [
        { t: "Objects of your own class that is not Comparable and whose hashCode returns the same number for all of them", ok: true, why: "The tree is ordered by hash, then by compareTo; with equal hashes and no order a lookup must search both subtrees: about n / 2 equals calls per get." },
        { t: "Records Cell(r, c) chosen so that 31r + c is the same for every key", ok: true, why: "Records are not Comparable unless you declare it, so equal hash codes leave the tree no way to steer the search." },
        { t: "Integer keys chosen so that they all fall into one bucket", ok: false, why: "Their hash values differ, and Integer is Comparable anyway, so the tree bin gives O(log n)." },
        { t: "String keys such as \"AaAa\", \"AaBB\" and \"BBAa\", which share one hashCode", ok: false, why: "String is Comparable, so the tree bin orders them with compareTo: O(log n) comparisons, each costing O(length)." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Design a hash map / hash set\" or \"without using any built-in hash table library\"",
      "Keys are objects of your own class, records or pairs, so hashCode and equals decide correctness",
      "The interviewer asks what get or put costs, why it can degrade, or what the load factor does",
      "Counts or ids are boxed (Integer, Long) and compared, or used as map keys"
    ],
    not: [
      "Not when keys are small dense integers (letters, values up to about 10⁶): a counting array is faster and smaller",
      "Not when you need sorted order, the nearest key, or a guaranteed O(log n): TreeMap (M15)",
      "Not when a judge's hackers can target composite keys: encode the key as one long, or sort instead"
    ]
  },
  idea: "Turn each key into a bucket index with its hash code, so a lookup compares against the few keys in one bucket, and keep buckets short by doubling the table once it is three-quarters full.",
  invariant: "// every key is in exactly one node, in bucket hash(key) & (table.length - 1); size <= 0.75 * table.length",
  correctness: `<p><b>Why get finds the key.</b> Suppose the invariant holds: every key is in exactly one node, in the bucket its hash selects for the current table length. By the contract, a key equal to a stored one has the same hash code, so it selects the same bucket. Walking that one chain and comparing hash, then <code>equals</code>, therefore finds the stored node exactly when the key is present.</p>
<p><b>put keeps the invariant.</b> If the chain already holds an equal key, only that node's value changes, so the key still has exactly one node. Otherwise the key is in no bucket at all (it could only be in this one), and one new node is added to this chain. <code>size</code> grows by one, and the resize restores <code>size &lt;= 0.75 n</code>.</p>
<p><b>resize keeps the invariant.</b> Every node of the old table is visited once and relinked into the bucket that its stored hash selects for the new length; nothing is created or lost, so each key is still in exactly one node. <code>java.util.HashMap</code> can split by one bit because (2n − 1) &amp; hash = ((n − 1) &amp; hash) + (hash &amp; n): a node in bucket j goes to j when bit n of its hash is 0 and to j + n when it is 1.</p>
<p><b>What breaks it.</b> Equal keys with different hash codes (the contract broken), a key changed after it was stored (its node sits in the bucket of its old hash), or a resize that relinks with the old length: each leaves a key in a bucket where <code>get</code> does not look.</p>`,
  cost: `<p><b>Hashing.</b> O(1) for <code>Integer</code> (the value) and other boxes; O(L) for a <code>String</code> of length L on the first call, then O(1), because the result is cached in the string. A new <code>String</code> built for each lookup pays the O(L) again.</p>
<p><b>get and put.</b> One index computation, then a walk along one chain. With n keys in m buckets the load factor α = n / m stays at most 0.75, and with well-spread hash codes the expected chain length is O(1 + α), so O(1) expected. Each node visited costs an <code>int</code> comparison, plus an <code>equals</code> call only when the hashes match.</p>
<p><b>Resizes.</b> A resize moves every node once, so it costs O(size). In a default map the resizes happen at sizes 13, 25, 49, 97, …, each about twice the one before, so all of them together move fewer than 2n nodes for n puts: O(n) in total and O(1) amortised per put, the same aggregate argument as for a growing <code>ArrayList</code>.</p>
<p><b>Worst cases.</b> All keys in one chain: O(n) per operation. In a tree bin: O(log n) when the colliding keys have different hashes or are <code>Comparable</code>, still O(n) otherwise. <code>Collisions.java</code> measures it: for 1000 colliding keys, about 10 <code>equals</code> calls per lookup with <code>Comparable</code> keys and 501.5 without; with 10 000 keys, 13.9 and 5001.5.</p>
<p><b>Space.</b> One node per key plus the table. While keys are only added and the table has grown past its first 16 buckets, its length stays between 4/3 and 8/3 of the number of keys; it never shrinks when keys are removed. Measured with JDK 21 (<code>MemoryPerEntry.java</code>, compressed references on): about 57 bytes per entry for <code>HashMap&lt;Integer, Integer&gt;</code> with small values, about 74 with values above 127, about 54 for <code>HashSet&lt;Integer&gt;</code>, against 4 bytes per counter in an <code>int[]</code>. In runs of <code>CountTiming.java</code> on the machine that built this course, counting 10⁷ letters took about 7 to 23 ms with <code>int[26]</code> and 100 to 140 ms with <code>HashMap.merge</code>.</p>`,
  template: {
    file: "practice/templates/m05-l2.java",
    varies: `<p>What varies: the <b>key</b> and its <code>hashCode</code> and <code>equals</code> (a record, a <code>String</code>, or one <code>long</code> built from the fields); the <b>load factor</b> and the starting capacity; <b>chaining</b> or open addressing; whether you need <b>remove</b> (it must unlink a node from its chain, so think about the first node of a chain); and whether a <b>counting array</b> or a <code>TreeMap</code> is the better tool.</p>`
  },
  trace: {
    widget: "hashmap", engine: "put-get",
    input: { keys: [3, 7, 11, 2], capacity: 4 },
    intro: `<p>This is a step-by-step model of <code>java.util.HashMap.put</code> and <code>get</code> from the JDK 21 source, starting with 4 buckets (threshold 3). Keys 3, 7 and 11 all end in binary <code>11</code>, so they share bucket 3. Before each step, predict the bucket, whether <code>put</code> appends to a chain, and whether the table grows. In the resize, predict which keys stay at index 3 and which move to 3 + 4 = 7.</p>`,
    second: {
      input: { keys: ["Aa", "BB", 65537, 1], capacity: 16 },
      columns: ["key", "hash", "index"],
      intro: `<p>Now fill the table by hand for a second input with 16 buckets: two <code>String</code> keys and two <code>Integer</code> keys, then the final <code>get</code>. Work out <code>"Aa".hashCode()</code> and <code>"BB".hashCode()</code> yourself (s[0]·31 + s[1], with 'A' = 65, 'B' = 66, 'a' = 97), then the spread hash and the bucket. Then check your table.</p>`
    }
  },
  completion: {
    type: "parsons",
    title: "Put the chained map's put method in order and indent it",
    lines: [
      { code: "int h = hash(key), i = h & (table.length - 1);", indent: 0 },
      { code: "for (Node<K, V> n = table[i]; n != null; n = n.next) {", indent: 0 },
      { code: "if (n.hash == h && n.key.equals(key)) {", indent: 1 },
      { code: "n.value = value;", indent: 2 },
      { code: "return;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 },
      { code: "table[i] = new Node<>(h, key, value, table[i]);", indent: 0 },
      { code: "if (++size > table.length * 3 / 4) resize();", indent: 0 }
    ],
    distractors: [
      { code: "if (n.key == key) {", indent: 1, defect: "collection-trap", why: "== compares references: an equal String built elsewhere, or a boxed Integer above 127, is not found, so put adds a second node for the same key." },
      { code: "table[i] = new Node<>(h, key, value, null);", indent: 0, defect: "invariant", why: "The new node drops the rest of the chain, so every key that shared bucket i disappears from the map." },
      { code: "int h = hash(key), i = h % table.length;", indent: 0, defect: "modulo", why: "% keeps the sign of h, so a negative hash gives a negative index and an ArrayIndexOutOfBoundsException; the mask is never negative." }
    ]
  },
  ladder: {
    warmup: ["P0705"],
    core: ["P0706", "P1207"],
    stretch: ["P0380", "P0146"],
    disguised: ["RS02"],
    deeper: [
      { title: "CSES 1621 Distinct Numbers", url: "https://cses.fi/problemset/task/1621" },
      { title: "CSES 1640 Sum of Two Values", url: "https://cses.fi/problemset/task/1640" },
      { title: "Codeforces blog: Blowing up unordered_map, and how to stop getting hacked on it", url: "https://codeforces.com/blog/entry/62393" }
    ]
  },
  bugs: [{ ref: "P1207#w1" }, { ref: "P0049#w1" }, { ref: "P1496#w3" }, { ref: "P0706#w3" }],
  whatIf: [
    { q: "What if the input is hostile, as on a judge with hacks, and the keys are pairs?", a: "Composite keys such as a record of two ints hash predictably and are not Comparable, so crafted collisions can make every operation O(n). Encode the pair as one long (r * cols + c), mix in a random seed, sort the data instead, or use a TreeMap for a guaranteed O(log n)." },
    { q: "What if the keys are small and dense, say letters or values below 10⁶?", a: "Use int[] count = new int[range]: O(1) in the worst case, no hashing, no boxing, 4 bytes per counter instead of about 57 bytes per map entry. Offset negative values (count[x + 1000]) and check that the range really fits in memory." },
    { q: "What if several threads update the map at once?", a: "HashMap is not thread-safe: concurrent puts can lose entries or corrupt a resize. Use ConcurrentHashMap, which has the same bins and tree bins but inserts into an empty bin with a compare-and-set and locks only one bin for other updates." },
    { q: "What if you need the keys in sorted order, or the nearest key below a value?", a: "A hash map scatters keys on purpose. Use a TreeMap: O(log n) guaranteed for every operation, sorted iteration, and floorKey, ceilingKey and headMap (M15)." }
  ],
  contrast: {
    pattern: "ordered-map",
    text: `<p><b>HashMap or TreeMap?</b> Both map keys to values. A <code>HashMap</code> gives O(1) expected per operation, needs a good <code>hashCode</code> and <code>equals</code>, and lists its keys in no useful order. A <code>TreeMap</code> needs <code>compareTo</code> (or a comparator), costs O(log n) in the worst case, keeps the keys sorted and answers "the next key above x" and range questions. Cue: plain lookups, counts and "seen before" mean a hash map; "sorted", "smallest key at least x", "in a range" or a guaranteed worst case mean a tree map.</p>`
  }
};
