// Lesson 5.3 · Hash-map patterns: complement lookup and "query before insert" (1), frequency maps,
// grouping by a signature (49), "seen before" sets, the O(n) longest consecutive sequence (128,
// practice session 5.p1), and saying exactly what the map holds after each step. Outputs come
// from the files in practice/examples/m05-l3/ (run with JDK 21).
const cell = (x, y, w, h, cls, text, sub) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/><text class="t" x="${x + w / 2}" y="${y + h / 2 + 5}" text-anchor="middle">${text}</text>${sub == null ? "" : `<text class="t-s" x="${x + w / 2}" y="${y + h + 16}" text-anchor="middle">${sub}</text>`}`;

export default {
  id: "m05-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m05-l2", "m01-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Many array problems become one pass once you remember what you have already seen. A hash map answers "have I met this before, and where, and how often?" in constant time, so each element asks one question instead of scanning everything before it. The skill is choosing what to store: the right key, the right value, and whether to ask before or after storing the current element.</p>`,
  analogy: {
    text: `<p>A ticket checker on a crowded platform with a notebook. For each passenger who arrives, she first looks in the notebook for the companion that passenger is waiting for, and only then writes the new passenger's name down. Looking first means nobody is ever matched with themselves, and every pair is found when its second member arrives.</p>`,
    limit: `<p>A notebook takes longer to search as it fills up; a hash map does not, as long as its keys hash well. And the checker can recognise "the same passenger" by face, while a map only knows what its keys' <code>equals</code> says.</p>`
  },
  how: `<p><b>Say what the map holds.</b> Every hash-map pattern comes with one sentence you should be able to say before you write code: "before index i, the map holds … of <code>nums[0..i)</code>". The lookup then asks exactly the question that the current element needs answered. Most bugs are a map that holds something slightly different from that sentence: one element too many (inserted before the lookup), presence where counts were needed, or a key that merges things that should stay apart.</p>
<p><b>Complement lookup, query before insert.</b> For a pair with <code>nums[i] + nums[j] == target</code>, the partner of <code>nums[j]</code> is the value <code>target − nums[j]</code>. Scan j from left to right with a map from value to index. At each j, look the partner up among the earlier elements, then insert <code>nums[j]</code>. Querying first means an element never pairs with itself (a single 3 must not make 3 + 3 = 6), and every pair i &lt; j is found when the scan reaches j. The same shape answers "difference k" (look up x − k and x + k) and "sum divisible by 60" (look up <code>(60 − x % 60) % 60</code>).</p>
<p><b>Frequency maps.</b> <code>count.merge(x, 1, Integer::sum)</code> inserts 1 or adds 1 in one call, and <code>getOrDefault(x, 0)</code> reads a missing key as 0. To count pairs instead of finding one, add <code>count[target − x]</code> and then increment <code>count[x]</code>: each pair i &lt; j is counted once, at j. The total can reach n(n − 1)/2, about 5·10⁹ for n = 10⁵, so it needs a <code>long</code>. When the keys are small and dense, such as 26 letters, an <code>int[]</code> does the same job faster (lesson 5.2).</p>
<p><b>Grouping by a signature.</b> To collect items that count as "the same" under some rule, compute a key that is equal <i>exactly</i> when two items belong together, and call <code>groups.computeIfAbsent(key, k -&gt; new ArrayList&lt;&gt;()).add(item)</code>. Exact means both directions: two items of one group must get the same key, and two items of different groups must not. Exact keys are a normalised form (trimmed, lower-case), a record of the fields that matter, or a canonical form of something unordered (the smaller station first for a route that ignores direction; contents in a fixed order; counts written with separators). Inexact keys are a classic bug: a sum (97 + 100 = 98 + 99), text joined without a separator ("A" + "BC" = "AB" + "C"), or an array, which compares by identity.</p>
<p><b>"Seen before" sets.</b> When only presence matters, a <code>HashSet</code> is enough. <code>seen.add(x)</code> returns <code>false</code> if x was already there, so one call is both the query and the insert. Sets catch duplicates, repeated states in a sequence (a cycle) and revisited positions on a path. A set also answers questions about values <i>near</i> a value, wherever they sit in the array: "is x − 1 present?" is one <code>contains</code> call. The practice session after this lesson, Longest Consecutive Sequence, needs exactly that, plus an argument that the total work stays O(n): if every value walked along its run, one run of n values would be walked about n²/2 times.</p>
<table>
<thead><tr><th>Question</th><th>Structure</th><th>Key</th><th>Value</th></tr></thead>
<tbody>
<tr><td>Is there a pair with sum k? Which?</td><td><code>HashMap</code></td><td>the value</td><td>an index</td></tr>
<tr><td>How many pairs …?</td><td><code>HashMap</code></td><td>the value</td><td>a count (total in a <code>long</code>)</td></tr>
<tr><td>How often? Most frequent?</td><td><code>HashMap</code> or <code>int[]</code></td><td>the value</td><td>a count</td></tr>
<tr><td>Group the ones that match</td><td><code>HashMap</code></td><td>an exact signature</td><td>a list of items</td></tr>
<tr><td>Seen before?</td><td><code>HashSet</code></td><td>the value or state</td><td>(none)</td></tr>
</tbody>
</table>`,
  diagrams: [
    {
      id: "query-before-insert", title: "At index i, the map holds exactly the earlier elements",
      alt: "The array 5, 1, 4, 4, 8 with target 8, at index 3. Indices 0 to 2 are highlighted as already in the map, which holds 5 at 0, 1 at 1 and 4 at 2. Index 3 holds 4; its partner is 8 minus 4, which is 4, and the lookup finds it at index 2, so the answer is 2 and 3. Index 4 has not been seen. At index 2 the same lookup for 4 had found nothing, because 4 itself was inserted only after its own lookup.",
      svg: `<svg viewBox="0 0 600 214" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="155" y="20" text-anchor="middle">in the map: {5=0, 1=1, 4=2}</text>
<path class="ln" d="M 40 28 L 270 28"/>
<text class="t-s" x="315" y="20" text-anchor="middle">current</text>
<text class="t-s" x="395" y="20" text-anchor="middle">not seen yet</text>
<g>${[5, 1, 4, 4, 8].map((v, i) => cell(40 + i * 80, 36, 70, 40, i < 3 ? "c-hl" : i === 3 ? "c-alt" : "c-box", v, "i = " + i)).join("")}</g>
<path class="ar" d="M 315 100 C 300 142, 252 142, 238 104"/>
<text class="t t-b" x="300" y="170" text-anchor="middle">need = 8 − 4 = 4: found at index 2, answer [2, 3]</text>
<text class="t-s" x="300" y="200" text-anchor="middle">At i = 2 the lookup for 4 found nothing: the 4 is inserted only after its own lookup.</text>
</svg>`
    }
  ],
  example: {
    title: "Fares, station names and gate scans on Rail Saathi",
    tabs: [
      { label: "FareVoucher.java", file: "practice/examples/m05-l3/FareVoucher.java",
        output: "first pair for 600: [0, 3]\npairs that make 600: 2\nfirst pair for 1200: [-1, -1]\n" },
      { label: "GroupByStation.java", file: "practice/examples/m05-l3/GroupByStation.java",
        output: "pune <- [\"Pune\", \" pune\", \"PUNE\"]\nsurat <- [\"SURAT \", \"surat\", \"Surat\"]\nvadodara <- [\"Vadodara\"]\nbusiest: pune (3)\n" },
      { label: "SeenBefore.java", file: "practice/examples/m05-l3/SeenBefore.java",
        output: "first reuse: 8801234999\n4 has a neighbour 3: true, 9 has a neighbour 10: false\n" }
    ],
    note: `<p>Run each with <code>java --source 21 FareVoucher.java</code> (and so on). In <b>FareVoucher</b>, the 300 at index 1 does not pair with itself for 600, because it is looked up before it is inserted. The first pair found is 450 + 150 at indices 0 and 3; the count also finds the two 300s at indices 1 and 4, so it reports 2. The voucher 1200 has no pair. In <b>GroupByStation</b>, the signature trims and lower-cases what the agents typed; Pune and Surat tie on 3 entries and the tie rule in the comparison picks the alphabetically smaller name. The <code>TreeMap</code> is there only so that the printout has a fixed order. In <b>SeenBefore</b>, <code>add</code> returns <code>false</code> for the second scan of ticket 8801234999, which is the first ticket seen twice, even though ticket 8801234567 was scanned earlier.</p>`
  },
  tryIt: [
    { type: "predict",
      q: `<p>This method counts pairs i &lt; j with <code>nums[i] + nums[j] == target</code>:</p><pre><code>for (int x : nums) {
    pairs += count.getOrDefault(target - x, 0);
    count.merge(x, 1, Integer::sum);
}</code></pre><p>What does it return for <code>nums = [3, 3, 3]</code> and <code>target = 6</code>?</p>`,
      answer: "3", accept: ["3"],
      explain: `<p>Before the first 3 the map is empty (+0); before the second it holds one 3 (+1); before the third it holds two (+2): 3 pairs, which is C(3, 2). With the two lines swapped, each 3 also finds itself: 1 + 2 + 3 = 6, which is what <code>PairCount.java</code> prints for the insert-first version.</p>` },
    { type: "choose",
      q: `<p>You want to group journeys by route, ignoring direction, so that A→BC and BC→A share a group. Station codes have 1 to 4 letters, and a journey may start and end at the same station. Which key is exact?</p>`,
      options: [
        { t: "The two codes joined as text, from + to", ok: false, why: "A→BC gives \"ABC\" and BC→A gives \"BCA\", so a route and its reverse are split, while AB→C also gives \"ABC\" and is merged with A→BC. RouteKey.java prints {ABC=[0, 2], BCA=[1], ...}." },
        { t: "Set.of(from, to)", ok: false, why: "It ignores direction, but a loop journey such as SML→SML has a repeated element, and Set.of throws IllegalArgumentException: duplicate element: SML." },
        { t: "A record Route(a, b) built with the smaller code first", ok: true, why: "Two journeys get equal records exactly when they connect the same two stations, loops included, and the record supplies equals and hashCode." }
      ] },
    { type: "fixbug",
      q: `<p>This frequency count throws a <code>NullPointerException</code> on the first boarding. Fix the line inside the loop.</p>`,
      code: "Map<String, Integer> count = new HashMap<>();\nfor (String s : boardings) {\n    count.put(s, count.get(s) + 1);\n}",
      answer: "count.merge(s, 1, Integer::sum);",
      accept: ["count.merge(s, 1, Integer::sum);", "count.merge(s, 1, Integer::sum)", "count.put(s, count.getOrDefault(s, 0) + 1);", "count.put(s, count.getOrDefault(s, 0) + 1)"],
      explain: `<p>The first <code>get(s)</code> returns <code>null</code>, and <code>null + 1</code> must unbox it: <i>Cannot invoke "java.lang.Integer.intValue()" because the return value of "java.util.Map.get(Object)" is null</i>. <code>merge(s, 1, Integer::sum)</code> stores 1 for a new key and adds 1 otherwise; <code>getOrDefault(s, 0) + 1</code> also works.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m05-l3/PairCount.java", run: true, output: "query, then insert: 3\ninsert, then query: 6\nTwo Sum, insert first, [-2, -2], -4: [0, 0]\n" },
    { file: "practice/examples/m05-l3/ToMapDuplicate.java", run: true, output: "toMap without a merge function: IllegalStateException\nwith Integer::sum: PUN=2 SUR=1\ngroupingBy + counting: PUN=2 SUR=1\n" },
    { file: "practice/examples/m05-l3/RouteKey.java", run: true, output: "joined text: {ABC=[0, 2], BCA=[1], SMLSML=[3]}\nSet.of: duplicate element: SML\nrecord: {Route[a=A, b=BC]=[0, 1], Route[a=AB, b=C]=[2], Route[a=SML, b=SML]=[3]}\n" },
    { file: "practice/examples/m05-l3/MergeNpe.java", run: true, output: "put(s, get(s) + 1): Cannot invoke \"java.lang.Integer.intValue()\" because the return value of \"java.util.Map.get(Object)\" is null\nmerge: PUN=2 SUR=1\n" }
  ],
  mistakes: [
    { mistake: `<p>Inserting the current element before looking up its partner.</p>`,
      fix: `<p>Then the map holds <code>nums[0..i]</code> instead of <code>nums[0..i)</code>, and an element can pair with itself: Two Sum returns <code>[0, 0]</code> for <code>[-2, -2]</code> with target −4, and the pair count for <code>[3, 3, 3]</code> becomes 6 instead of 3. Look up first, then insert.</p>` },
    { mistake: `<p>Using a <code>HashSet</code> when duplicates matter.</p>`,
      fix: `<p>A set remembers that a value is there, not how many copies there are. When each copy can be used once, or each copy makes its own pair, keep counts in a <code>HashMap&lt;Integer, Integer&gt;</code>.</p>` },
    { mistake: `<p>Counting with <code>count.put(x, count.get(x) + 1)</code>.</p>`,
      fix: `<p>The first <code>get</code> returns <code>null</code> and unboxing it throws <code>NullPointerException</code>. Use <code>merge(x, 1, Integer::sum)</code> or <code>getOrDefault(x, 0) + 1</code>.</p>` },
    { mistake: `<p>A grouping key that is not exact: a sum of character codes, or two fields joined into one string without a separator.</p>`,
      fix: `<p>Such keys merge items that differ ("ad" and "bc" have the same sum; "A" + "BC" equals "AB" + "C"). Check both directions: same group, same key; different group, different key. Prefer a record, a canonical form, or a separator that cannot occur in the data.</p>` },
    { mistake: `<p>Keeping a pair count in an <code>int</code>.</p>`,
      fix: `<p>n equal values make n(n − 1)/2 pairs: 4 999 950 000 for n = 10⁵, more than 2³¹ − 1. The code compiles even when the method returns <code>long</code>, because the <code>int</code> is widened only on return, after it has wrapped round. Declare the counter <code>long</code>.</p>` }
  ],
  production: `<p>These patterns run at scale in places you already know from SQL. <code>GROUP BY</code> is grouping by a signature, and databases often execute it with a hash table: PostgreSQL's query plans show it as a <i>HashAggregate</i> node. A hash join is complement lookup at scale: the database builds a hash table on the join key of the smaller table, then probes it with each row of the larger one (<i>Hash Join</i> in PostgreSQL plans), which is the Two Sum loop with "equal key" in place of "target − x".</p>
<p>"Seen before" sets are how services stay idempotent: a request id or message id that has already been processed is skipped, so a retried payment or a duplicated queue message does not act twice. In production the set usually lives in a shared store with an expiry time, because it cannot grow for ever. Frequency maps power log analysis and dashboards (requests per endpoint, errors per code), and in Java they are often written as <code>Collectors.groupingBy(key, Collectors.counting())</code>. In Rail Saathi: duplicate-booking checks, bookings grouped by route, and matching return journeys, the last of which is practice session 5.p3.</p>`,
  deeper: `<p><b>Streams.</b> <code>Collectors.groupingBy(signature)</code> builds the same <code>Map&lt;K, List&lt;T&gt;&gt;</code> as the loop with <code>computeIfAbsent</code>, and <code>Collectors.toMap</code> throws <code>IllegalStateException</code> on a duplicate key unless you pass a merge function. In interviews the explicit loop is easier to trace and to explain.</p>
<p><b>Pairs of pairs.</b> 4Sum II (LeetCode 454) stores every sum of one element from A and one from B in a count map (n² entries), then looks up the negated sums of C and D: O(n²) instead of O(n⁴). This is meet in the middle with a hash map (M26).</p>
<p><b>Remainders as keys.</b> Two durations sum to a multiple of 60 exactly when their remainders add to 0 or 60. Keying by <code>x % 60</code> leaves only 60 possible keys, so an <code>int[60]</code> replaces the map (LeetCode 1010), and with negative numbers <code>Math.floorMod</code> replaces <code>%</code>.</p>
<p><b>When memory is the limit.</b> A map holds one entry per distinct key. When that is too many (billions of ids in a stream), systems switch to approximate structures: a Bloom filter answers "seen before?" with no false negatives and a tunable rate of false positives, and a Count-Min sketch estimates frequencies. They trade exactness for memory, which interviews rarely ask you to code but sometimes ask you to name.</p>`,
  interview: {
    answer: `<p>"The brute force checks every pair, which is O(n²) for n up to 10⁵, so I'll trade memory for time with a hash map. I scan once from left to right. Before index i, the map holds every value in nums from 0 up to i minus one, each with its index. For nums[i], the partner it needs is target minus nums[i], so I look that up first: if it's there, I have the pair. Only then do I insert nums[i]. Looking up before inserting means an element can't pair with itself, and any pair i, j is found exactly when I reach j. Each step is one expected O(1) get and one put, so it's O(n) expected time and O(n) space. If the question asked how many pairs, the value would be a count instead of an index, and I'd keep the total in a long, because n equal values make n squared over two pairs. I'd test a value that is exactly half the target, duplicates, negatives and no answer."</p>`,
    followups: [
      { q: "What if the array were sorted?", a: "Then two pointers from both ends find a pair in O(n) time with O(1) extra space: if the sum is too small, move the left pointer right; if too large, move the right one left (M6). The hash map is still O(n) but uses O(n) memory." },
      { q: "How would you return every pair of indices, not just one?", a: "Make the value a list of the earlier indices of each value, and at j report j with every index in the list for target − nums[j]. The output itself can be Θ(n²) pairs, so no method can beat that in the worst case." }
    ]
  },
  recall: {
    line: "Say what the map holds before each lookup; query, then insert; counts when duplicates matter, a set when only presence matters; a grouping key must be equal exactly when items belong together; pair totals go in a long.",
    cards: [
      { front: "Which statement cues point to a hash-map pattern?", back: "A pair (or count of pairs) hitting a target in an unsorted array, \"how often\", \"most frequent\", \"group the ones that match\", \"seen before\" or \"first repeated\", with n up to about 10⁶ and an O(n) target." },
      { front: "Invariant of complement lookup (Two Sum)?", back: "Before index i, seen maps every value of nums[0..i) to an index. Look up target − nums[i] first, then insert nums[i]." },
      { front: "Cost of a one-pass hash-map scan?", back: "n iterations with O(1) expected get and put each: O(n) expected time and O(n) space. A String key also costs O(length) to hash each time a new string is built." },
      { front: "Java pitfall in a frequency map?", back: "map.put(x, map.get(x) + 1) throws NullPointerException for a new x (unboxing null). Use map.merge(x, 1, Integer::sum) or getOrDefault(x, 0) + 1." },
      { front: "What makes a grouping key correct?", back: "It is equal exactly when two items belong together: a normalised or canonical form, or a record of the fields. Not a sum, not text joined without a separator, not an array." }
    ]
  },
  references: [
    { title: "Java SE 21 API: Map.computeIfAbsent", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Map.html#computeIfAbsent(K,java.util.function.Function)" },
    { title: "Java SE 21 API: HashSet.add (returns false when the element is present)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashSet.html#add(E)" },
    { title: "Java SE 21 API: Collectors.groupingBy", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/stream/Collectors.html#groupingBy(java.util.function.Function)" }
  ],
  quick: [
    { type: "single", q: "Two Sum with a map: at index i you look up target − nums[i], then insert nums[i]. What does the map hold at the moment of the lookup?",
      options: [
        { t: "The values of nums[0..i), each with an index", ok: true, why: "Everything before i and nothing else, so a found partner is a different, earlier element." },
        { t: "The values of nums[0..i], including nums[i] itself", ok: false, why: "That is the insert-first bug: a value equal to target / 2 would pair with itself." },
        { t: "Every value of the array, inserted in a first pass", ok: false, why: "A two-pass version works only if it checks that the partner's index differs from i; the one-pass version needs no such check." }
      ] },
    { type: "short", q: "Which single Map call adds 1 to the count of x, storing 1 if x is not yet a key? (Write the call for a map named count.)",
      answers: ["count.merge(x, 1, Integer::sum)", "count.merge(x, 1, Integer::sum);", "merge(x, 1, Integer::sum)"],
      why: "merge stores the given value for a new key and otherwise combines the old and new values with the function, here Integer::sum." },
    { type: "single", q: "You need the number of pairs i < j with nums[i] == nums[j], for n up to 10⁵. Which method is correct?",
      options: [
        { t: "A HashSet of the values seen so far: add 1 to the answer whenever a value is already in the set", ok: false, why: "It counts one pair per repeated element, not one per earlier copy: [7, 7, 7] has 3 pairs, but it returns 2." },
        { t: "A HashMap of counts: add count[x] to a long total, then increment count[x]", ok: true, why: "The k-th copy of a value pairs with the k − 1 earlier copies, and the long holds up to n(n − 1)/2." },
        { t: "Sort, then count equal neighbours", ok: false, why: "Equal neighbours count only adjacent pairs: a run of three equal values has 3 pairs but 2 neighbour pairs. Counting each run as c(c − 1)/2 after sorting would work, in O(n log n)." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Find a pair, or count pairs, whose sum, difference or combination hits a target in an unsorted array",
      "\"How many times\", \"most frequent\", \"first unique\", \"first repeated\"",
      "Group items that are \"the same\" under a rule: same letters, same route, same normalised name",
      "\"Have I seen this before?\": duplicates, repeated states, revisited positions",
      "n up to 10⁵–10⁶, so the target is O(n) and an O(n²) pair check is too slow"
    ],
    not: [
      "Not when the array is sorted and O(1) extra space is wanted: two pointers (M6)",
      "Not when the keys are small dense integers: a counting array (lesson 5.2)",
      "Not for contiguous subarray sums: a prefix sum together with the map (lesson 5.4)",
      "Not for \"the nearest larger value\" or range questions: a TreeMap (M15)"
    ]
  },
  idea: "Remember what you have already seen in a hash map, keyed by exactly what a later element will ask about, so each question costs one O(1) lookup instead of a scan.",
  invariant: "// before index i: seen maps each value of nums[0..i) to its index (or count); look up first, then insert nums[i]",
  correctness: `<p><b>Complement lookup</b> (loop invariant: before index j, <code>seen</code> maps each value of <code>nums[0..j)</code> to an index where it occurs). <i>Initialisation:</i> before index 0 the map is empty, and so is <code>nums[0..0)</code>. <i>Maintenance:</i> if <code>seen.get(target − nums[j])</code> returns i, then i &lt; j and <code>nums[i] + nums[j] = target</code>, a valid pair. Otherwise no earlier element is a partner of <code>nums[j]</code>, and inserting <code>nums[j]</code> restores the invariant for j + 1. <i>Termination:</i> take any valid pair i &lt; j with the smallest j. At step j the map contains <code>nums[i]</code>, so the lookup succeeds; and since no pair ends earlier, nothing was returned before. If the loop ends, no pair exists.</p>
<p><b>Counting pairs.</b> At step j, <code>count[target − nums[j]]</code> equals the number of i &lt; j with <code>nums[i] = target − nums[j]</code>, which is the number of valid pairs whose larger index is j. Adding it before incrementing <code>count[nums[j]]</code> counts every pair exactly once, at its second element.</p>
<p><b>Grouping.</b> After k items the lists partition those items by key, in input order (each item is appended to exactly one list). The lists are the required groups if and only if the key is exact: <code>key(a) = key(b)</code> exactly when a and b belong together.</p>`,
  cost: `<p><b>Time.</b> n iterations, each with one expected O(1) <code>get</code> (or <code>getOrDefault</code>) and one <code>put</code> (or <code>merge</code>): O(n) expected. <code>computeIfAbsent</code> is also one expected O(1) lookup, plus the cost of creating the list the first time a key appears. The key's own cost counts too: an <code>Integer</code> hashes in O(1); a <code>String</code> of length L built for each item costs O(L) to create and O(L) to hash, so grouping n words of length k costs at least O(n·k) before any lookup.</p>
<p><b>Space.</b> One entry per distinct key: O(n) in the worst case, at roughly 55–75 bytes per entry with boxed keys and values (lesson 5.2). A set of n values is O(n) as well.</p>
<p><b>Against the alternatives.</b> Checking every pair is O(n²): about 5·10⁹ checks for n = 10⁵. Sorting first is O(n log n) but loses the original indices unless you sort an array of indices. <code>List.contains</code> inside the loop looks like one pass but is O(n) per call, O(n²) in total.</p>`,
  template: {
    file: "practice/templates/m05-l3.java",
    varies: `<p>What varies: the <b>key</b> (the value itself, the complement <code>target − x</code>, a remainder, a signature, a state); the <b>value</b> (an index for "which", a count for "how many", a list for "group", nothing for "seen"); the <b>order</b> of the lookup and the insert (look up first whenever an element must not match itself); and the <b>type of the total</b> (<code>long</code> for pair counts).</p>`
  },
  trace: {
    widget: "array", engine: "two-sum-map",
    input: { nums: [5, 1, 4, 4, 8], target: 8 },
    intro: `<p>Two Sum again, now with the map on screen. Before each step, predict the partner value <code>need</code>, whether the lookup finds it, and what the map holds afterwards. Watch index 2: its own value 4 is the partner it needs, but it is not in the map yet.</p>`,
    second: {
      input: { nums: [2, 5, 5, 11], target: 10 },
      columns: ["i", "need", "seen"],
      intro: `<p>Now trace a second input by hand, without the visualiser. Index by index, write the map when <code>need</code> is computed and again after the insert; when the lookup succeeds there is no insert, so that index has one row. Then check your table.</p>`
    }
  },
  completion: {
    type: "parsons",
    title: "Put the pair-counting scan in order and indent it",
    lines: [
      { code: "Map<Integer, Integer> count = new HashMap<>();", indent: 0 },
      { code: "long pairs = 0;", indent: 0 },
      { code: "for (int x : nums) {", indent: 0 },
      { code: "pairs += count.getOrDefault(target - x, 0);", indent: 1 },
      { code: "count.merge(x, 1, Integer::sum);", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return pairs;", indent: 0 }
    ],
    distractors: [
      { code: "int pairs = 0;", indent: 0, defect: "overflow", why: "n equal values make n(n − 1)/2 pairs, 4 999 950 000 for n = 10⁵, which wraps round in an int." },
      { code: "count.put(x, 1);", indent: 1, defect: "collection-trap", why: "put overwrites the count with 1, so a value seen three times counts as one and later pairs are lost." },
      { code: "Set<Integer> count = new HashSet<>();", indent: 0, defect: "edge-case", why: "A set forgets how many copies it has seen, so duplicates (the edge case this question is about) are undercounted." }
    ]
  },
  ladder: {
    warmup: ["P1512"],
    core: ["P0049", "P0128", "P0219"],
    stretch: ["P0454", "P0532"],
    disguised: ["RS04"],
    deeper: [
      { title: "CSES 1640 Sum of Two Values", url: "https://cses.fi/problemset/task/1640" },
      { title: "CSES 1641 Sum of Three Values", url: "https://cses.fi/problemset/task/1641" },
      { title: "CSES 1642 Sum of Four Values", url: "https://cses.fi/problemset/task/1642" }
    ]
  },
  bugs: [{ ref: "P0001#w1" }, { ref: "P1679#w2" }, { ref: "RS01#w2" }, { ref: "P0217#w1" }],
  whatIf: [
    { q: "What if the array is sorted?", a: "Two pointers from both ends find a pair in O(n) time with O(1) extra space (M6). The map still works but spends O(n) memory for nothing." },
    { q: "What if the values arrive as a stream that is too large to keep?", a: "A map keeps one entry per distinct value, so memory grows with the number of distinct values, not with the stream. If even that is too much, use an approximate structure: a Bloom filter for \"seen before\" (possible false positives) or a Count-Min sketch for frequencies." },
    { q: "What if you must count subarrays with sum k instead of pairs?", a: "A subarray is a difference of two prefix sums, so run the same counting loop over prefix sums: look up sum − k, then insert sum, with the empty prefix seeded (lesson 5.4)." },
    { q: "What if you need the closest pair sum to the target rather than an exact one?", a: "A hash map only answers exact questions. Sort and use two pointers, or keep the seen values in a TreeSet and ask for floor and ceiling of target − x (O(n log n))." }
  ],
  contrast: {
    pattern: "sorting",
    text: `<p><b>Hash or sort?</b> Sorting puts equal and nearby values next to each other: O(n log n) time, little extra memory, and it also answers "closest" and "in order" questions, but it loses the original positions unless you sort indices. A hash map answers "is exactly this value present, and where?" in O(1) expected per question and keeps the original indices, at the price of O(n) memory and no order. Cue: "return the indices", "count exact matches" or an O(n) target means a map; "closest", "sorted output", "k-th" or O(1) extra space means sort (M7) or two pointers (M6).</p>`
  }
};
