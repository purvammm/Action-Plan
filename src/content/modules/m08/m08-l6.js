// Lesson 8.6 · Ordered maps as built-in search. Outputs below come from Java 21 runs of the files in
// practice/examples/m08-l6/; the TreeMap details were checked against the JDK 21 source.
const KEYS = [[1, 450], [32, 480], [91, 520], [182, 505], [274, 560]];
const keyLine = KEYS.map(([d, f], i) => `<circle class="${d === 91 || d === 182 ? "c-hl" : "c-box"}" cx="${70 + i * 120}" cy="84" r="9"/><text class="t" x="${70 + i * 120}" y="62" text-anchor="middle">day ${d}</text><text class="t-s" x="${70 + i * 120}" y="112" text-anchor="middle">₹${f}</text>`).join("");
const NODES = [[21, 210, 40], [8, 110, 110], [42, 310, 110], [3, 60, 180], [15, 160, 180], [30, 260, 180], [57, 360, 180]];
const EDGES = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]];
const tree = EDGES.map(([a, b]) => `<line class="${(a === 0 && b === 2) || (a === 2 && b === 5) ? "ar" : "ln"}" x1="${NODES[a][1]}" y1="${NODES[a][2] + 20}" x2="${NODES[b][1]}" y2="${NODES[b][2] - 20}"/>`).join("") +
  NODES.map(([k, x, y]) => `<circle class="${k === 21 ? "c-alt" : k === 42 || k === 30 ? "c-hl" : "c-box"}" cx="${x}" cy="${y}" r="20"/><text class="t" x="${x}" y="${y + 5}" text-anchor="middle">${k}</text>`).join("");

export default {
  id: "m08-l6",
  minutes: 60,
  label: "High priority",
  prereqs: ["m08-l2", "m02-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Java's <code>TreeMap</code> and <code>TreeSet</code> keep their keys sorted inside a balanced tree and answer boundary questions directly: the largest key at most x, the smallest key at least x, and the strict versions below and above. Each answer costs O(log n), and unlike a sorted array the collection stays sorted while you add and remove keys. They are the built-in binary search for data that changes. For data that does not change, your own search over a sorted array is several times faster and much smaller.</p>`,
  analogy: {
    text: `<p>The fare register in a booking office lists every fare change for a route with the day it started. To quote the fare on any day, the clerk finds the last change on or before that day; to warn about the next increase, the first change after it. A good register lets new changes go straight into their place, so it never has to be rewritten.</p>`,
    limit: `<p>A paper register has a fixed order on its pages. A <code>TreeMap</code> also rebalances itself as entries arrive, so that every lookup stays short, and it pays for that with memory: each entry is a small object with several references, far bigger than one number in an array.</p>`
  },
  how: `<p><b>Four boundary questions.</b> For a key x, a <code>TreeMap</code> answers <code>floorKey(x)</code> (the largest key ≤ x), <code>ceilingKey(x)</code> (the smallest key ≥ x), <code>lowerKey(x)</code> (&lt; x) and <code>higherKey(x)</code> (&gt; x), and the same four as <code>…Entry</code> methods that return the key with its value. <code>TreeSet</code> has <code>floor</code>, <code>ceiling</code>, <code>lower</code> and <code>higher</code>. Each returns <code>null</code> when no key qualifies. They are the boundaries of lesson 8.2 on a structure that keeps itself sorted: ceiling is lowerBound, higher is upperBound, floor is upperBound − 1 and lower is lowerBound − 1 (the first diagram). <code>firstKey</code>, <code>lastKey</code> and the views <code>headMap</code>, <code>tailMap</code> and <code>subMap(a, true, b, true)</code> complete the set.</p>
<p><b>What happens inside.</b> The JDK 21 source describes <code>TreeMap</code> as a red-black tree with guaranteed log(n) cost for <code>containsKey</code>, <code>get</code>, <code>put</code> and <code>remove</code>. A floor query is one walk from the root: when the node's key is at most x it is a candidate and any better answer lies to its right, so go right; otherwise the answer lies to the left (the second diagram). A red-black tree's height is at most 2 log₂(n + 1), so the walk visits at most about 40 nodes for 10⁶ keys. Lesson 15.3 explains how such trees stay balanced; here you use them.</p>
<p><b>Versions over time (LeetCode 981).</b> "The value of a key as of time t" is a floor query on the times at which it was set. <code>FareHistory.java</code> keeps one route's fare changes as day → fare: <code>floorEntry(100)</code> is <code>91=520</code>, the fare in force on day 100; <code>floorEntry(91)</code> is the same entry, because floor includes equality; <code>floorEntry(0)</code> is <code>null</code>, before the first fare. LeetCode 981 needs one such history per key, so the outer structure is a <code>HashMap</code> from the key to its <code>TreeMap</code>, and a key that was never set has no history at all (P0981#w2).</p>
<p><b>Null and unboxing.</b> <code>Integer next = departs.ceiling(800)</code> is <code>null</code> when no departure is left, and <code>int next = departs.ceiling(800)</code> throws <code>NullPointerException</code>, because Java unboxes the <code>null</code> (the last line of <code>FareHistory.java</code>). Keep the result boxed and test it for <code>null</code> before using it.</p>
<p><b>Nearby values in a window (LeetCode 220).</b> "Are there two indices at most k apart whose values differ by at most t?" Keep the last k values in a <code>TreeSet</code>. For each new value x, the only candidate that matters is the smallest stored value ≥ x − t, which is <code>ceiling(x - t)</code>: if it exists and is ≤ x + t, the answer is yes. Then add x and remove the value that has just left the window. Do the arithmetic in <code>long</code>: with int values near −2³¹, x − t overflows, and <code>WindowOverflow.java</code> shows the int version answering false where the long version answers true. Each step is O(log k), so the scan is O(n log k), against O(n · k) for comparing every pair in the window.</p>
<p><b>When to write your own search instead.</b> A tree pays for its flexibility. On the course build machine (Intel Xeon Platinum 8488C, Java 21.0.13, 24 December 2026), <code>OwnSearch.java</code> built a structure over 10⁶ random keys and ran 10⁶ floor queries, three rounds per run. Across the recorded runs a sorted <code>int[]</code> with the 8.2 search took 70 to 155 ms to build, 160 to 250 ms for the queries and about 4 MB; a <code>TreeSet&lt;Integer&gt;</code> took 0.85 to 1.25 s to build, 0.9 to 1.2 s for the queries and about 56 MB. So use your own search when:</p>
<ul>
<li>the keys are loaded once, or only ever arrive in increasing order (as the timestamps of 981 do, so an <code>ArrayList</code> per key plus a binary search also works);</li>
<li>the question is not a key lookup at all, as in binary search on the answer (8.4) or a rotated array (8.3);</li>
<li>you need a <i>rank</i>, such as how many keys are below x. <code>headSet(x).size()</code> looks like O(1), but the JDK 21 source counts the view by iterating it, so it is O(k): in <code>RankCost.java</code>, 200 such counts on 10⁶ keys took 2.2 to 2.9 s, and 200 lower bounds on a sorted array took under 0.5 ms. For counts on changing data, use a Fenwick tree (M24).</li>
</ul>`,
  diagrams: [
    {
      id: "four-queries", title: "floor, ceiling, lower and higher around x = 100",
      alt: "The fare changes of one route on a line, not to scale: day 1 at ₹450, day 32 at ₹480, day 91 at ₹520, day 182 at ₹505 and day 274 at ₹560. A query point x = 100 lies between day 91 and day 182. floorKey(100) = 91, the largest key at most 100, and lowerKey(100) = 91 as well because 100 is not a key; ceilingKey(100) = 182 and higherKey(100) = 182. Below: floor means at most x, ceiling at least x, lower strictly less, higher strictly more, and each returns null when no key qualifies.",
      svg: `<svg viewBox="0 0 620 236" xmlns="http://www.w3.org/2000/svg">
<line class="ln" x1="40" y1="84" x2="600" y2="84"/>
<g>${keyLine}</g>
<rect class="c-alt" x="362" y="74" width="16" height="20" rx="3"/><text class="t t-b" x="370" y="40" text-anchor="middle">x = 100</text>
<path class="ar" d="M 360 140 L 322 140"/><text class="t-s" x="314" y="144" text-anchor="end">floorKey(100) = 91</text>
<path class="ar" d="M 380 140 L 418 140"/><text class="t-s" x="426" y="144">ceilingKey(100) = 182</text>
<text class="t-s" x="40" y="180">floor: at most x · ceiling: at least x · lower: below x · higher: above x (not to scale)</text>
<text class="t t-b" x="40" y="214">Each is one O(log n) walk, and each returns null when nothing qualifies.</text>
</svg>`
    },
    {
      id: "floor-walk", title: "A floor query walks one path from the root",
      alt: "A balanced search tree over the keys 3, 8, 15, 21, 30, 42 and 57, with 21 at the root, 8 and 42 below it, and 3, 15, 30 and 57 as leaves. The query floor(25) starts at 21: 25 is larger, so 21 becomes the candidate and the walk goes right to 42. 25 is smaller than 42, so it goes left to 30. 25 is smaller than 30 and 30 has no left child, so the walk stops. The answer is the last candidate, 21. The path has one node per level, so the cost is the height of the tree.",
      svg: `<svg viewBox="0 0 640 262" xmlns="http://www.w3.org/2000/svg">
<g>${tree}</g>
<text class="t-s" x="400" y="44">25 &gt; 21: candidate 21, go right</text>
<text class="t-s" x="400" y="114">25 &lt; 42: go left</text>
<text class="t-s" x="400" y="184">25 &lt; 30, no left child: stop</text>
<text class="t t-b" x="320" y="234" text-anchor="middle">floor(25) = 21, the last node where the walk went right.</text>
<text class="t-s" x="320" y="254" text-anchor="middle">One node per level: O(height) = O(log n) in a balanced tree.</text>
</svg>`
    }
  ],
  example: {
    title: "A fare history, the nearest departure, and nearby fares in a window",
    tabs: [
      { label: "FareHistory.java", file: "practice/examples/m08-l6/FareHistory.java",
        output: "changes: {1=450, 32=480, 91=520, 182=505, 274=560}\nfare on day 100: floorEntry(100) = 91=520\nfare on day 91:  floorEntry(91)  = 91=520\nbefore day 1:    floorEntry(0)   = null\nnext change after day 100: ceilingKey(100) = 182, higherKey(182) = 274, lowerKey(182) = 91\nno change after day 300: ceilingKey(300) = null\nchanges in days 30..200: subMap(30, true, 200, true) = {32=480, 91=520, 182=505}\naround 500: floor 465, ceiling 525\nafter 800: ceiling(800) = null\nint next = departs.ceiling(800) throws NullPointerException\n" },
      { label: "NearbyFares.java", file: "practice/examples/m08-l6/NearbyFares.java",
        output: "k = 3, t = 40: yes: booking 4 (640) and an earlier fare 610 | brute force: yes\nk = 2, t = 40: no | brute force: no\nk = 6, t = 5:  yes: booking 6 (455) and an earlier fare 450 | brute force: yes\n2000 random cases against the brute force: 0 mismatches\n" }
    ],
    note: `<p>Run them with <code>java --source 21 FareHistory.java</code> and <code>java --source 21 NearbyFares.java</code>. <code>FareHistory</code> asks every kind of boundary question of one route's fare changes and of a day's departures, including the ones that return <code>null</code>. <code>NearbyFares</code> keeps the last k fares in a <code>TreeSet&lt;Long&gt;</code> and asks one ceiling question per booking; with k = 2 the pair 610 and 640 is three bookings apart, too far, so the answer is no. A brute force agrees on 2 000 random cases. The timing comparisons quoted above come from <code>OwnSearch.java</code> and <code>RankCost.java</code>, which you can run yourself; your times will differ, the ratios should not.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>For the fare changes <code>{1=450, 32=480, 91=520, 182=505, 274=560}</code>, what does <code>fareFrom.floorEntry(181)</code> return?</p>`,
      answer: "91=520", accept: ["91=520", "91 = 520", "{91=520}", "91 520", "91, 520"],
      explain: `<p>The largest key at most 181 is 91, because 182 is one day too late, so the entry is <code>91=520</code>: the fare on day 181 is still ₹520. <code>Navigate.java</code> prints <code>floorEntry(181) = 91=520</code>.</p>` },
    { type: "choose", q: `<p>A <code>TreeSet&lt;Integer&gt;</code> holds a day's departure times. You need the first departure strictly after time t (a train leaving exactly at t has gone). Which call?</p>`,
      options: [
        { t: "departs.higher(t)", ok: true, why: "higher is the smallest element strictly greater than t; it returns null when nothing is left." },
        { t: "departs.ceiling(t)", ok: false, why: "ceiling includes t itself, so it returns the train that is leaving now: ceiling(345) is 345 in Navigate.java." },
        { t: "departs.floor(t)", ok: false, why: "floor looks backwards: the latest departure at or before t." }
      ] },
    { type: "fixbug", q: `<p>This should return the next departure strictly after t. On <code>[330, 345, 410]</code> with t = 345 it returns 345. Fix the line.</p>`,
      code: "static Integer nextAfter(TreeSet<Integer> departs, int t) {\n    return departs.ceiling(t);          // the line under test\n}",
      answer: "return departs.higher(t);",
      accept: ["return departs.higher(t);", "return departs.higher(t)", "departs.higher(t)", "return departs.ceiling(t + 1);", "return departs.ceiling(t + 1)"],
      explain: `<p>ceiling includes equality, higher does not. <code>Navigate.java</code> prints <code>ceiling(345) = 345, higher(345) = 410</code>. <code>ceiling(t + 1)</code> also works for int times, but it breaks at <code>Integer.MAX_VALUE</code> and says less about what you mean.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m08-l6/Navigate.java", run: true, output: "floorEntry(181) = 91=520\nceiling(345) = 345, higher(345) = 410\n" },
    { file: "practice/examples/m08-l6/WindowOverflow.java", run: true, output: "int arithmetic: false, long arithmetic: true\nwindow.remove(5) on a TreeSet<Long> throws ClassCastException\n" },
    { file: "practice/examples/m08-l6/OwnSearch.java", run: true },
    { file: "practice/examples/m08-l6/RankCost.java", run: true }
  ],
  mistakes: [
    { mistake: `<p>Unboxing a result that can be <code>null</code>: <code>int next = departs.ceiling(t);</code>.</p>`, fix: `<p>When no key qualifies the method returns <code>null</code>, and unboxing it throws <code>NullPointerException</code>. Keep an <code>Integer</code> (or the <code>Map.Entry</code>), test for <code>null</code>, and only then use the value.</p>` },
    { mistake: `<p>Using the strict method when the question includes equality, or the other way round: <code>lowerEntry(t)</code> for "at or before t".</p>`, fix: `<p>A value set exactly at time t is in force at t, so it is <code>floorEntry(t)</code> (P0981#w1 answers "" for a get at the very timestamp of its set). Say the comparison aloud, ≤ or &lt;, before choosing floor or lower, ceiling or higher.</p>` },
    { mistake: `<p>Calling a method on the history of a key that was never set.</p>`, fix: `<p><code>map.get(key)</code> returns <code>null</code> for an unknown key, and <code>null.floorEntry(t)</code> throws (P0981#w2). Check for <code>null</code>, or use <code>getOrDefault</code> with an empty map in read paths and <code>computeIfAbsent</code> in write paths.</p>` },
    { mistake: `<p>Counting keys below x with <code>headSet(x).size()</code> and expecting O(log n).</p>`, fix: `<p>The view's size is computed by walking it, O(k): 200 calls on 10⁶ keys took more than 2 s in <code>RankCost.java</code>. For counts on fixed data, use a sorted array and a lower bound; on changing data, a Fenwick tree over compressed keys (M24).</p>` },
    { mistake: `<p>Mixing <code>int</code> and <code>long</code> in a <code>TreeSet&lt;Long&gt;</code> window: <code>window.remove(nums[i - k])</code>.</p>`, fix: `<p>The int is boxed to an <code>Integer</code>, and the tree compares it with <code>Long</code> keys: <code>WindowOverflow.java</code> shows <code>remove(5)</code> throwing <code>ClassCastException</code>. Cast first: <code>window.remove((long) nums[i - k])</code>, and compute <code>x - t</code> in long.</p>` }
  ],
  production: `<p>Sorted maps with seek operations are everywhere that data is versioned or scanned by range. Log-structured storage engines such as RocksDB keep recent writes in a sorted in-memory table (a skip list by default) and expose iterators whose <code>Seek(key)</code> moves to the first key at or after the target and <code>SeekForPrev(key)</code> to the last key at or before it: ceiling and floor. Multi-version databases answer "the row as of this snapshot" by reading the newest version committed at or before the snapshot time, which is a floor query over versions. Schedulers and timer services keep pending events ordered by time and repeatedly ask for the first one at or after now. In Java, <code>ConcurrentSkipListMap</code> offers the same <code>floorEntry</code> and <code>ceilingEntry</code> calls for many threads at once, since <code>TreeMap</code> itself is not synchronised. In Rail Saathi, the fare history of a route, the next departure from a platform and, in module 15, the nearest free seat in a coach are all floor and ceiling queries on a structure that changes all day.</p>`,
  deeper: `<p><b>Memory.</b> Each <code>TreeMap</code> entry is an object holding a key, a value, three links (left, right, parent) and a colour, plus the boxed key itself, which is why <code>OwnSearch.java</code> measured about 56 MB for 10⁶ <code>Integer</code> keys against about 4 MB for an <code>int[]</code>. With many small entries the boxing and the pointers, not the O(log n), decide the cost.</p>
<p><b>Duplicates.</b> A <code>TreeSet</code> keeps each value once. For a multiset, use <code>TreeMap&lt;Integer, Integer&gt;</code> from value to count, decrementing and removing the key at zero (CSES 1091 Concert Tickets does exactly this with floor queries). In the window search of 220 the set never needs duplicates: a repeated value is within t of itself, so the search answers yes before it would add the copy.</p>
<p><b>Views are live.</b> <code>headMap</code>, <code>tailMap</code> and <code>subMap</code> return views backed by the map, not copies: later changes show through them, iterating a view of k entries costs O(log n + k), and its size is counted by iteration.</p>
<p><b>A linear-time alternative for 220.</b> Put each value into a bucket of width t + 1 (bucket <code>Math.floorDiv(x, t + 1)</code>): two values in the same bucket are close enough, and otherwise only the two neighbouring buckets can hold a match. With a <code>HashMap</code> of buckets over the window, that is O(n) expected time.</p>
<p><b>Rank queries in a tree.</b> An order-statistic tree stores subtree sizes in every node, so "how many keys are below x" and "the k-th key" are O(log n). The JDK has no such class; competitive programmers use a Fenwick tree over compressed values instead (M24).</p>`,
  interview: {
    answer: `<p>"For each key I need the value from the latest set at or before a timestamp, which is a floor query, so I'd keep a HashMap from the key to a TreeMap from timestamp to value. set does computeIfAbsent on the outer map and then put on the TreeMap. get looks up the key's TreeMap; if there is none, the key was never set and I return the empty string; otherwise floorEntry of the timestamp gives the entry with the largest timestamp at most t, or null if every set came later. The invariant is that each TreeMap holds exactly the sets of its key, sorted by time. TreeMap is a red-black tree, so put and floorEntry are O(log n) per call, plus hashing the key string, and the space is O(total sets). Since the problem promises that timestamps only increase, I could also append to an ArrayList per key and binary search it myself, which saves memory, but the TreeMap keeps working even if that promise were dropped. I'd test a get before any set, a get at exactly a set's timestamp, and a key that doesn't exist."</p>`,
    followups: [
      { q: "The timestamps only increase. Can you do better than a TreeMap?", a: "Yes: append each (timestamp, value) to a list per key, which stays sorted by construction, so set is O(1) amortised. get is an upper bound on the timestamps minus one, O(log n), with no boxed tree nodes; in my measurements a sorted int array answered floor queries four to seven times faster than a TreeSet of Integers and was over ten times smaller." },
      { q: "What do floorKey, ceilingKey, lowerKey and higherKey return, and what is the cost?", a: "The largest key ≤ x, the smallest ≥ x, the largest < x and the smallest > x, each null when no key qualifies. Each is one walk down a red-black tree, O(log n). The trap is unboxing a null result into an int." }
    ]
  },
  recall: {
    line: "TreeMap/TreeSet: floor ≤ x, ceiling ≥ x, lower < x, higher > x, each O(log n) and null when none; a version as of t is floorEntry(t). Static or appended-in-order data: a sorted array with your own search is faster and far smaller; headSet(x).size() is O(k).",
    cards: [
      { front: "Which cues point to a TreeMap or TreeSet with floor and ceiling queries?", back: "\"The value as of time t\", \"the nearest\", \"the next after\", \"the previous before\", values within t of each other in a window, with keys added or removed between queries." },
      { front: "What do floorKey, ceilingKey, lowerKey and higherKey return?", back: "The largest key ≤ x, the smallest ≥ x, the largest < x and the smallest > x; each returns null when no key qualifies." },
      { front: "What do TreeMap operations cost, and which one is a trap?", back: "put, get, remove, floor and ceiling are O(log n) (a red-black tree). headMap(x).size() or headSet(x).size() is O(k): the view is counted by iterating it." },
      { front: "Java trap: int next = departs.ceiling(t); ?", back: "When no element is ≥ t, ceiling returns null and unboxing it throws NullPointerException. Keep an Integer and test for null." },
      { front: "When should you write your own binary search instead of using a TreeMap?", back: "When the keys are loaded once or only arrive in increasing order: a sorted int[] took 160 to 250 ms for 10⁶ floor queries and about 4 MB, a TreeSet<Integer> 0.9 to 1.2 s and about 56 MB. Also for answer searches and rank queries." }
    ]
  },
  references: [
    { title: "Java SE 21 API: TreeMap", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/TreeMap.html" },
    { title: "Java SE 21 API: NavigableSet (floor, ceiling, lower, higher)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/NavigableSet.html" },
    { title: "Java SE 21 API: NavigableMap", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/NavigableMap.html" }
  ],
  quick: [
    { type: "single", q: "A TreeMap holds the keys 1, 32 and 91. What does floorKey(31) return?",
      options: [
        { t: "1", ok: true, why: "The largest key at most 31 is 1; 32 is too large." },
        { t: "32", ok: false, why: "That is ceilingKey(31), the smallest key at least 31." },
        { t: "null", ok: false, why: "floorKey returns null only when every key is larger than the argument, and 1 ≤ 31." }
      ] },
    { type: "single", q: "Which TreeSet call returns the smallest element strictly greater than x?",
      options: [
        { t: "higher(x)", ok: true, why: "higher is strict; ceiling would also return x itself when it is present." },
        { t: "ceiling(x)", ok: false, why: "ceiling returns the smallest element ≥ x, which is x when x is in the set." },
        { t: "lower(x)", ok: false, why: "lower returns the largest element strictly less than x." }
      ] },
    { type: "single", q: "10⁶ keys are loaded once and never change, and you must answer 10⁶ floor queries. What do you use?",
      options: [
        { t: "Sort them into an int[] once and run your own upper-bound search per query", ok: true, why: "O(n log n) once, then O(log n) per query with no boxing: 160 to 250 ms and about 4 MB in the recorded runs, against 0.9 to 1.2 s and about 56 MB for a TreeSet." },
        { t: "A TreeSet<Integer>, because floor is built in", ok: false, why: "Correct but slower and over ten times larger; the tree only pays off when keys change between queries." },
        { t: "A HashSet<Integer>, because lookups are O(1)", ok: false, why: "A hash set has no order, so it cannot answer floor queries at all." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"The value as of time t\", \"the latest version at or before\", \"the price in force on a day\"",
      "\"The nearest\", \"the next after\", \"the previous before\", with insertions or deletions between queries",
      "Two values within t of each other inside a sliding window of k positions (LeetCode 220)",
      "A collection that must stay sorted while keys arrive in any order"
    ],
    not: [
      "Not when the keys never change after loading: a sorted array with your own binary search is faster and much smaller",
      "Not for exact lookups only: a HashMap or HashSet is O(1) expected",
      "Not for counts or ranks (\"how many keys below x\", \"the k-th key\"): headSet(x).size() is O(k); use a sorted array or a Fenwick tree (M24)"
    ]
  },
  idea: "Keep the keys in a balanced search tree and ask it boundary questions directly: floor, ceiling, lower and higher are O(log n) searches that keep working while keys are added and removed.",
  invariant: "// history.floorEntry(t) is the entry with the largest key <= t: the value in force at time t (null before the first key)",
  correctness: `<p><b>The floor walk.</b> In a binary search tree every key in a node's left subtree is smaller than the node's key and every key in its right subtree is larger. Invariant of the walk: the answer is either the best candidate seen so far or a key in the current subtree. At a node with key ≤ x, the node beats every candidate seen so far (those were smaller ancestors) and only larger keys, which lie in its right subtree, could beat it, so record it and go right. At a node with key &gt; x, the node and its whole right subtree are too large, so go left. When the walk falls off the tree, the subtree is empty and the candidate is the answer, or there is none. The JDK's <code>getFloorEntry</code> implements the same walk, finding the candidate by climbing to the parent instead of storing it.</p>
<p><b>Versions (981).</b> Each key's tree holds exactly the (timestamp, value) pairs set for it. The value in force at time t comes from the latest set with timestamp ≤ t, which is by definition the entry with the largest key ≤ t: <code>floorEntry(t)</code>. If no such entry exists, no set happened by time t and the answer is "".</p>
<p><b>The window (220).</b> Invariant: before index i, the set holds exactly the values at indices i − k … i − 1. Any value y in the window with |x − y| ≤ t satisfies x − t ≤ y ≤ x + t, and the smallest stored value ≥ x − t is the best candidate for the upper limit: if it exceeds x + t, every stored value ≥ x − t does too, so no partner exists. Adding x and removing the value at index i − k restores the invariant for i + 1.</p>`,
  cost: `<p><b>TreeMap and TreeSet.</b> <code>put</code>, <code>get</code>, <code>remove</code>, <code>containsKey</code> and the four navigation methods each walk one root-to-leaf path. A red-black tree with n keys has height at most 2 log₂(n + 1), so each call is O(log n): at most about 40 node visits for 10⁶ keys. <code>firstKey</code> and <code>lastKey</code> are O(log n) too. Iterating a view of k entries is O(log n + k), and its <code>size()</code> is O(k).</p>
<p><b>LeetCode 981.</b> Each call hashes the key string, O(L) for length L, then does one O(log m) tree operation on that key's m versions. With up to 2·10⁵ calls that is about 2·10⁵ · (L + 18) basic steps. Space O(number of sets).</p>
<p><b>LeetCode 220.</b> Each index does one ceiling, one add and at most one remove on a set of at most k values: O(n log k) time and O(k) space, against O(n · k) for checking every pair in the window.</p>
<p><b>Your own search.</b> Sorting n ints once is O(n log n), and each query is O(log n) over contiguous memory with no boxing; measured: 70 to 155 ms to build and 160 to 250 ms for 10⁶ queries, against 0.85 to 1.25 s and 0.9 to 1.2 s for a <code>TreeSet&lt;Integer&gt;</code>, and about 4 MB against 56 MB. An <code>ArrayList</code> that only ever appends in sorted order costs O(1) amortised per append.</p>`,
  template: {
    file: "practice/templates/m08-l6.java",
    varies: `<p>What varies is <b>which boundary</b> you ask for (floor or lower for "at or before" against "before"; ceiling or higher for "at or after" against "after"), <b>what the map holds</b> (time to value for versions, value to count for a multiset, a set of the last k values for a window), and <b>what null means</b> in the problem ("", −1, "no train left"). When the data is fixed or arrives in order, replace the tree by a sorted array and <code>floorIndex</code>.</p>`
  },
  trace: {
    widget: "binary-search", engine: "lower-bound",
    input: { nums: [3, 8, 15, 21, 30, 42, 57], target: 26 },
    intro: `<p>A route's fare changed on days 3, 8, 15, 21, 30, 42 and 57. A <code>TreeMap</code> would answer "the fare on day 25" with <code>floorEntry(25)</code>; with your own search over the sorted days it is the slot just before the first day after 25, that is <code>lowerBound(26) - 1</code>. Trace <code>lowerBound</code> with target 26: predict mid and which bound moves, then name the day whose fare applies.</p>`,
    second: { input: { nums: [3, 8, 15, 21, 30, 42, 57], target: 3 }, columns: ["lo", "hi", "mid", "nums[mid]"],
      intro: `<p>Now the fare on day 2, without the visualiser: trace <code>lowerBound</code> with target 3, one row each time the loop picks mid. Then subtract one from the result: what does an index of −1 mean, and what does <code>floorEntry(2)</code> return in the <code>TreeMap</code> version?</p>` }
  },
  completion: {
    type: "parsons",
    title: "Build the window search for two nearby values (LeetCode 220)",
    lines: [
      { code: "TreeSet<Long> window = new TreeSet<>();", indent: 0 },
      { code: "for (int i = 0; i < nums.length; i++) {", indent: 0 },
      { code: "long x = nums[i];", indent: 1 },
      { code: "Long c = window.ceiling(x - t);", indent: 1 },
      { code: "if (c != null && c <= x + t) return true;", indent: 1 },
      { code: "window.add(x);", indent: 1 },
      { code: "if (i >= k) window.remove((long) nums[i - k]);", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return false;", indent: 0 }
    ],
    distractors: [
      { code: "long c = window.ceiling(x - t);", indent: 1, defect: "null-pointer", why: "When no stored value is ≥ x − t, ceiling returns null and unboxing it into a long throws NullPointerException." },
      { code: "Long c = window.floor(x - t);", indent: 1, defect: "wrong-technique", why: "floor(x − t) finds values at most x − t, which are already too far below x; the only candidate that matters is the smallest value at least x − t." },
      { code: "if (i >= k) window.remove(nums[i - k]);", indent: 1, defect: "collection-trap", why: "The int is boxed to an Integer and compared with Long keys: TreeSet.remove throws ClassCastException (WindowOverflow.java)." },
      { code: "if (i > k) window.remove((long) nums[i - k]);", indent: 1, defect: "off-by-one", why: "The window would keep k + 1 values, so pairs k + 1 indices apart would wrongly count." }
    ]
  },
  ladder: {
    warmup: ["P0744"],
    core: ["P0981", "P1146"],
    stretch: ["P0220", "P0352"],
    disguised: ["P0846"],
    deeper: [
      { title: "CSES 1091 Concert Tickets", url: "https://cses.fi/problemset/task/1091" },
      { title: "CSES 1163 Traffic Lights", url: "https://cses.fi/problemset/task/1163" }
    ]
  },
  bugs: [{ ref: "P0981#w1" }, { ref: "P0981#w2" }, { ref: "P0981#w3" }],
  whatIf: [
    { q: "What if the timestamps given to set could arrive in any order?", a: "The TreeMap version works unchanged, because put places each timestamp in order. A list-per-key version would need a sorted insert, O(n) per set, so the tree is now the right choice." },
    { q: "What if many threads call set and get at the same time?", a: "TreeMap is not synchronised. Use ConcurrentSkipListMap, which implements the same NavigableMap methods (floorEntry, ceilingEntry) with expected O(log n) cost and safe concurrent access, or guard the TreeMap with a lock." },
    { q: "What if you also need how many versions a key had before time t?", a: "headMap(t, true).size() walks the view, O(k). For fixed or appended data, keep the timestamps in a sorted list and use upperBound(t), O(log n); for data that changes, a Fenwick tree over compressed timestamps." },
    { q: "What if the keys are 10⁷ ints that never change?", a: "A TreeSet<Integer> would take on the order of 560 MB at the 56 bytes per key measured here; a sorted int[] takes 40 MB and answers the same floor and ceiling questions with your own search." }
  ],
  contrast: {
    pattern: "hashing",
    text: `<p><b>TreeMap or HashMap?</b> Both map keys to values. A <code>HashMap</code> answers exact lookups in O(1) expected but knows nothing about order. A <code>TreeMap</code> costs O(log n) per operation and answers order questions: the largest key at most x, the next key after x, every key in a range. The cue is a comparison in the question, such as "at or before", "nearest", "next" or "between": that needs the tree (or a sorted array). Only "is it there" and "what is stored for exactly this key" are hash-map questions. LeetCode 981 uses both: a hash map for the key, a tree for the time.</p>`
  }
};
