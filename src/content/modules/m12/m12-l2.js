// Lesson 12.2 · PriorityQueue in practice. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m12-l2/; PriorityQueue and ScheduledThreadPoolExecutor details were checked
// against the JDK 21 source (Corretto 21.0.13 src.zip).
const ENTRIES = [["595", "12139", true], ["610", "12951", false], ["600", "22691", false], ["640", "11057", false], ["625", "12139", false]];
const chain = (y, labels, tones) => labels.map((s, i) => `<rect class="${tones[i]}" x="${20 + i * 200}" y="${y}" width="186" height="34" rx="6"/><text class="t" x="${113 + i * 200}" y="${y + 22}" text-anchor="middle">${s}</text>`).join("");

export default {
  id: "m12-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m12-l1", "m07-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Java's <code>PriorityQueue</code> is the heap from lesson 12.1, ready to use. You tell it what "best" means with a comparator, and every <code>poll</code> hands you the best item left. It cannot find an item quickly or change one in place, so when an item's priority changes you add a fresh entry and throw the old one away when it reaches the front. Printing it, or looping over it, does not show the items in priority order.</p>`,
  analogy: {
    text: `<p>The arrivals clerk at Nagpur keeps paper slips on a spike, the earliest arrival on top. When a train's arrival time changes, she does not dig through the pile for its old slip: she writes a new slip and spikes it. Whenever the slip on top is out of date, she checks it against the latest message board, bins it and looks at the next one.</p>`,
    limit: `<p>The clerk can tell an old slip from a new one at a glance, but a program needs a separate record of each train's current time to recognise stale entries, and every stale slip keeps using memory until it reaches the top.</p>`
  },
  how: `<p><b>Saying what "best" means.</b> Without a comparator, <code>PriorityQueue</code> uses natural order (<code>Comparable</code>) and is a min-heap. For a max-heap use <code>new PriorityQueue&lt;&gt;(Comparator.reverseOrder())</code>. For objects, build the rule from keys: <code>Comparator.comparingInt(Eta::minute).thenComparing(Eta::train)</code> compares minutes first and train numbers only when the minutes are equal. Never write <code>(a, b) -&gt; b - a</code>: the subtraction overflows for values far apart, and <code>SubtractCompare.java</code> then polls 7, −2 000 000 000, 2 000 000 000 from a "max-heap". <code>Integer.compare(b, a)</code> or <code>reverseOrder()</code> is correct for every int. And remember that <code>reversed()</code> reverses <i>the whole comparator it is called on</i>: put it right after the key it should flip (diagram).</p>
<p><b>Ties are not first-come, first-served.</b> The documentation says only that the head is one of the least elements, with ties broken arbitrarily. In the JDK 21 code an element never moves past an equal one during sift-up or sift-down, so the order of equal items depends on the shape of the heap. Four requests with equal priority offered as a, b, c, d come out as a, d, c, b (<code>TieOrder.java</code>). If the order of equal items matters, make the comparator a <i>total order</i>: add the tie rule the problem states (the smaller index, the earlier booking), or a sequence number that counts arrivals. <code>ScheduledThreadPoolExecutor</code> does exactly this: its tasks compare by time, then by a sequence number, which is how it keeps its documented promise that tasks for the same time run in submission order.</p>
<p><b>Objects and records.</b> A record such as <code>record Eta(int minute, String train)</code> is a good heap element: its fields are final, and it comes with <code>equals</code>, <code>hashCode</code> and <code>toString</code>. <code>equals</code> matters because <code>contains</code> and <code>remove(Object)</code> find elements with <code>equals</code>, while the heap orders them with the comparator. For pairs of ints, <code>PriorityQueue&lt;int[]&gt;</code> with <code>Comparator.comparingInt(p -&gt; p[0])</code> avoids a class but has identity <code>equals</code>.</p>
<p><b>Never change a key while the element is inside.</b> The heap only repairs itself during <code>offer</code>, <code>poll</code> and <code>remove</code>. If you change a field that the comparator reads, nothing moves, and <code>poll</code> returns the wrong element: in <code>MutableKey.java</code> a train delayed from minute 600 to 700 is still polled first. The same happens when you change <code>p[0]</code> of an <code>int[]</code> that is in the heap.</p>
<p><b>Why there is no decrease-key, and what replaces it.</b> To change an element's priority in O(log n), a heap must know where the element sits in its array. <code>PriorityQueue</code> does not track positions, so the only built-in way is <code>remove(Object)</code> (a linear scan, O(n)) followed by <code>offer</code>. That is fine once, and far too slow for 10⁵ updates. <b>Lazy deletion</b> replaces it: keep a map from each key to its current priority; to change a priority, offer a <i>new</i> entry and update the map; to delete, remove the key from the map. Old entries stay in the heap as <i>stale</i> entries. Before each <code>peek</code> or <code>poll</code>, pop entries from the top while they disagree with the map. The trade-off is memory: the heap holds one entry per offer, not per live key. If stale entries pile up, <code>removeIf</code> drops them all in one O(n) pass, because it compacts the array and heapifies once. The other replacement is an <i>indexed</i> heap that stores each element's position and updates it on every swap; you write it yourself (Go deeper).</p>
<p><b>Iteration order.</b> <code>toString</code>, the for-each loop, <code>stream()</code>, <code>toArray()</code> and <code>new ArrayList&lt;&gt;(pq)</code> all walk the internal array: the heap layout of lesson 12.1, not priority order. <code>PrintTrap.java</code> prints <code>[1, 2, 4, 5, 3]</code> for the values 1 to 5. To see the items in order, poll a copy (<code>new PriorityQueue&lt;&gt;(pq)</code> keeps the comparator and copies the array in O(n)) or sort a copy with the same comparator. A related trap: <code>new PriorityQueue&lt;&gt;(list)</code> always uses natural order, because no constructor takes a collection and a comparator together; write <code>new PriorityQueue&lt;&gt;(cmp)</code> and then <code>addAll(list)</code>.</p>
<p><b>Small API facts.</b> <code>peek()</code> and <code>poll()</code> return <code>null</code> on an empty queue, which throws a <code>NullPointerException</code> when you unbox it into an <code>int</code>; <code>element()</code> and <code>remove()</code> throw <code>NoSuchElementException</code> instead. <code>offer(null)</code> throws. <code>PriorityQueue</code> is not thread-safe; <code>PriorityBlockingQueue</code> is the locked version.</p>`,
  diagrams: [
    {
      id: "lazy-deletion", title: "Lazy deletion: a changed priority is a new entry; stale entries are skipped at the top",
      alt: "The control room's heap array after five offers holds the entries 595 12139, 610 12951, 600 22691, 640 11057 and 625 12139. The first, at the root, is stale: the live map says train 12139 now arrives at minute 625, because a delay added a new entry instead of changing the old one. The live map is 11057 = 640, 12139 = 625, 12951 = 610, 22691 = 600. On the next poll, 595 12139 is on top but does not match the map, so it is popped and thrown away; the new top, 600 22691, matches the map and is returned.",
      svg: `<svg viewBox="0 0 620 250" xmlns="http://www.w3.org/2000/svg">
<g>${ENTRIES.map(([p, t, stale], i) => `<rect class="${stale ? "c-mute" : i === 2 ? "c-hl" : "c-box"}" x="${8 + i * 122}" y="34" width="114" height="40" rx="6"/><text class="t" x="${65 + i * 122}" y="59" text-anchor="middle">${p} · ${t}</text><text class="t-s" x="${65 + i * 122}" y="92" text-anchor="middle">[${i}]${stale ? " stale" : ""}</text>`).join("")}</g>
<text class="t-s" x="8" y="22">heap array (minute · train), as PriorityQueue stores it</text>
<text class="t" x="8" y="130">live = {11057=640, 12139=625, 12951=610, 22691=600}</text>
<text class="t-s" x="8" y="170">poll: 595 · 12139 is on top, but live says 12139 = 625, so it is stale: pop it, throw it away.</text>
<text class="t-s" x="8" y="194">The new top, 600 · 22691, matches live: return it and remove 22691 from live.</text>
<text class="t-s" x="8" y="218">A delay never edits an entry: it offers 625 · 12139 and updates the map, O(log n) + O(1).</text>
</svg>`
    },
    {
      id: "reversed-scope", title: "reversed() flips everything built before it",
      alt: "Two comparator chains for a waitlist. In the first, reversed() is applied to the senior key alone, then the booking time and the id are added as ascending tie-breaks: seniors first, then the earlier booking, then the smaller id. In the second, the three keys are chained first and reversed() is called at the end, so it flips all three: seniors still come first, but now the later booking and the larger id win.",
      svg: `<svg viewBox="0 0 620 230" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="20" y="22">comparingInt(senior).reversed() · thenComparingInt(time) · thenComparingInt(id)</text>
${chain(32, ["senior, reversed", "then time, ascending", "then id, ascending"], ["c-hl", "c-box", "c-box"])}
<text class="t t-b" x="20" y="92">seniors first, then the earlier booking, then the smaller id</text>
<text class="t-s" x="20" y="130">comparingInt(senior) · thenComparingInt(time) · thenComparingInt(id) · reversed()</text>
<rect class="c-alt" x="10" y="138" width="604" height="50" rx="8"/>
${chain(146, ["senior", "then time", "then id"], ["c-box", "c-box", "c-box"])}
<text class="t t-b" x="20" y="212">reversed() covers all three: the later booking and the larger id now win</text>
</svg>`
    }
  ],
  example: {
    title: "Arrivals at Nagpur with changing delays, ties, and the printing trap",
    tabs: [
      { label: "ControlRoom.java", file: "practice/examples/m12-l2/ControlRoom.java",
        output: "next: 22691 at minute 600 · skipped 1 stale · 3 entries, 3 live\nnext: 12951 at minute 615 · skipped 1 stale · 2 entries, 1 live\nnext: 12139 at minute 625 · skipped 0 stale · 1 entry, 0 live\nnext: none · skipped 1 stale · 0 entries, 0 live\n" },
      { label: "TieOrder.java", file: "practice/examples/m12-l2/TieOrder.java",
        output: "priority only:       a d c b\npriority, then seq:  a b c d\n" },
      { label: "PrintTrap.java", file: "practice/examples/m12-l2/PrintTrap.java",
        output: "println(pq):        [1, 2, 4, 5, 3]\nfor-each:           1 2 4 5 3\nstream().toList():  [1, 2, 4, 5, 3]\nsorted copy:        [1, 2, 3, 4, 5]\npoll a copy:        1 2 3 4 5 (pq still holds 5)\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 ControlRoom.java</code>. <b>ControlRoom</b> reads a log of reports. A delay for 12139 offers a new entry for minute 625 and leaves the old 595 entry in the heap, so the first <code>next</code> skips one stale entry before returning 22691. The cancellation of 11057 only removes it from the map; the last <code>next</code> finds its 640 entry, sees that it is stale, and reports that nothing is left. Notice "2 entries, 1 live" after the second <code>next</code>: the heap is bigger than the set of live trains, which is the memory that lazy deletion trades for speed. <b>TieOrder</b> shows that equal priorities come out scrambled and that a sequence number restores arrival order. <b>PrintTrap</b> shows four ways to look at a queue: the first three show the internal array, the last two show priority order.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The values 6, 2, 8, 1, 9 and 3 are offered, in that order, to an empty <code>PriorityQueue&lt;Integer&gt;</code>. What does a for-each loop over it print, with one space between values?</p>`,
      answer: "1 2 3 6 9 8", accept: ["1 2 3 6 9 8", "1, 2, 3, 6, 9, 8", "[1, 2, 3, 6, 9, 8]"],
      explain: `<p>The loop walks the internal array, so trace the offers. After 6, 2 and 8: <code>[2, 6, 8]</code>. 1 lands at index 3 and climbs past 6 and 2: <code>[1, 2, 8, 6]</code>. 9 stays at index 4 under 2. 3 lands at index 5 under 8, swaps with it, and stops under 1: <code>[1, 2, 3, 6, 9, 8]</code>. <code>IterPredict.java</code> prints <code>1 2 3 6 9 8</code>: it happens to start in order, which is exactly why this trap survives small tests.</p>` },
    { type: "fixbug", q: `<p>A max-heap of account balances (in paise) polls 7, then −2 000 000 000, then 2 000 000 000. Fix the constructor.</p>`,
      code: "PriorityQueue<Integer> pq = new PriorityQueue<>((a, b) -> b - a);",
      answer: "PriorityQueue<Integer> pq = new PriorityQueue<>((a, b) -> Integer.compare(b, a));",
      accept: ["PriorityQueue<Integer> pq = new PriorityQueue<>((a, b) -> Integer.compare(b, a));", "PriorityQueue<Integer> pq = new PriorityQueue<>(Comparator.reverseOrder());", "PriorityQueue<Integer> pq = new PriorityQueue<>(Collections.reverseOrder());", "new PriorityQueue<>(Comparator.reverseOrder())", "(a, b) -> Integer.compare(b, a)"],
      explain: `<p>For b = −2 000 000 000 and a = 2 000 000 000, <code>b - a</code> is −4·10⁹, which wraps around to +294 967 296, so the comparator claims the wrong order and the heap places values wrongly. <code>Integer.compare(b, a)</code> never subtracts, and <code>Comparator.reverseOrder()</code> says "max-heap" directly. <code>SubtractCompare.java</code> prints <code>[7, -2000000000, 2000000000]</code> for the subtraction and <code>[2000000000, 7, -2000000000]</code> for <code>Integer.compare</code>.</p>` },
    { type: "choose", q: `<p>Rail Saathi's control room tracks 10⁵ trains in a <code>PriorityQueue</code> ordered by expected arrival, and receives 10⁵ delay reports during the day. Each report changes one train's expected arrival. What should a report do?</p>`,
      options: [
        { t: "Offer a new entry with the new time, record the time in a HashMap, and skip entries that disagree with the map when they reach the top", ok: true, why: "Each report costs O(log n) for the offer and O(1) for the map, and each stale entry is popped at most once: about 2·10⁵ heap operations in all." },
        { t: "Find the train's entry with remove(Object), then offer the updated entry", ok: false, why: "Correct, but remove(Object) scans the array: up to 10⁵ steps per report, about 10¹⁰ in all." },
        { t: "Change the minute field of the train's object, which is already in the heap", ok: false, why: "The heap is not told, so nothing moves; poll can return a train that is no longer the earliest (MutableKey.java)." },
        { t: "Call the queue's decrease-key method with the new time", ok: false, why: "PriorityQueue has no such method: it does not track where each element sits in its array." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m12-l2/IterPredict.java", run: true, output: "1 2 3 6 9 8\n" },
    { file: "practice/examples/m12-l2/SubtractCompare.java", run: true, output: "b - a:               [7, -2000000000, 2000000000]\nInteger.compare(b, a): [2000000000, 7, -2000000000]\n" },
    { file: "practice/examples/m12-l2/MutableKey.java", run: true, output: "poll after the change: 12951@700 (expected 12139@610)\nremove, change, offer: 12627@660\n" },
    { file: "practice/examples/m12-l2/TiePredict.java", run: true, output: "a e d c b\n" }
  ],
  mistakes: [
    { mistake: `<p>Printing the queue, or looping over it, to check the order during debugging, and concluding the heap is broken (or correct).</p>`,
      fix: `<p>Those show the internal array. Poll a copy, <code>new PriorityQueue&lt;&gt;(pq)</code>, or sort a copy with <code>pq.comparator()</code> (which is <code>null</code> for natural order, so pass <code>Comparator.naturalOrder()</code> then).</p>` },
    { mistake: `<p>Expecting equal priorities to come out in arrival order, for example tasks with the same processing time.</p>`,
      fix: `<p><code>TieOrder.java</code> polls a, d, c, b. Put the problem's tie rule into the comparator (<code>.thenComparingInt(Task::index)</code>), or add a sequence number. Single-Threaded CPU fails exactly this way without the index tie-break (P1834#w1).</p>` },
    { mistake: `<p>Updating an element's priority by changing its field (or <code>p[1]</code> of an <code>int[]</code>) while it is in the heap.</p>`,
      fix: `<p>The heap is not told and nothing moves. Use lazy deletion, or <code>remove</code>, change, <code>offer</code> when updates are rare. Records with final fields make the mistake impossible for their own fields.</p>` },
    { mistake: `<p>Ending a comparator chain with <code>reversed()</code> to put one key in descending order.</p>`,
      fix: `<p><code>reversed()</code> flips every key before it. Reverse the one key alone, <code>comparingInt((int[] p) -&gt; p[1]).reversed()</code>, before adding tie-breaks, or write that key as <code>(a, b) -&gt; Integer.compare(b[1], a[1])</code>. This is RS10#w3.</p>` },
    { mistake: `<p>Writing <code>new PriorityQueue&lt;&gt;(list)</code> and expecting a max-heap or a custom order.</p>`,
      fix: `<p>The collection constructor always uses natural order for a list (it keeps the comparator only of a <code>SortedSet</code> or another <code>PriorityQueue</code>). Create the queue with the comparator first, then <code>addAll(list)</code>.</p>` }
  ],
  production: `<p>Lazy deletion is how real schedulers cancel work. <code>java.util.concurrent.ScheduledThreadPoolExecutor</code> keeps its delayed tasks in a heap; its documentation says that by default a cancelled task is not removed from the queue until its delay has passed, which is lazy deletion, and <code>setRemoveOnCancelPolicy(true)</code> removes it at once. The source shows how that removal stays cheap: each task stores its own index in the heap array (<code>heapIndex</code>), updated on every sift, so removal is O(log n) instead of an O(n) search, an indexed heap. The same class breaks ties between equal times with a sequence number, so tasks for the same moment run in submission order. The Go runtime does the same for timers: a stopped timer may sit in another processor's heap, so it is only marked as a "zombie" and removed later. In routing, Dijkstra's algorithm with a binary heap pushes a new entry whenever it finds a shorter path and skips entries whose distance is out of date (M20); the Rail Saathi journey planner works that way. The trade-off to state at work: lazy deletion is simple and fast per operation, but memory grows with the number of updates, so long-running services either purge stale entries in bulk or use an indexed heap.</p>`,
  deeper: `<p><b>An indexed heap.</b> Keep the heap in an array of keys plus a map (or an array) <code>pos</code> from key to index. Every swap updates <code>pos</code> for both keys. Then <code>decreaseKey(k, p)</code> sets the priority and sifts up from <code>pos[k]</code>, and <code>remove(k)</code> moves the last element into <code>pos[k]</code> and sifts it down or up, both O(log n) with no stale entries. Sedgewick and Wayne call this an index priority queue. It is more code to get right, which is why interviews and contests prefer lazy deletion.</p>
<p><b>The amortised cost of lazy deletion.</b> Count offers: n inserts plus u updates make N = n + u entries. Each entry is offered once and popped at most once, either as a live answer or as a stale entry, so all heap work over the whole run is O(N log N), however the skips are spread among the polls. A single <code>poll</code> can still skip many entries; the bound is per run, not per call.</p>
<p><b>Purging.</b> If stale entries can outnumber live keys by a large factor, purge when <code>heap.size() &gt; 2 * live.size()</code>: <code>heap.removeIf(e -&gt; !isLive(e))</code> runs in O(heap size) because the JDK compacts the array and heapifies once. The heap then never holds more than about twice the live keys, and the purges cost O(1) amortised per offer.</p>
<p><b>Comparator consistent with equals.</b> The heap orders with <code>compare</code> but <code>contains</code> and <code>remove(Object)</code> use <code>equals</code>. If two different records compare as 0, the heap may return either one first; if a record's <code>equals</code> ignores a field the comparator uses, <code>remove</code> can delete a different element than you meant. Make the comparator a total order on everything <code>equals</code> looks at.</p>
<p><b>Bucket queues.</b> When priorities are small integers that only grow, such as distances in a graph with edge weights 0 to 9, an array of <code>ArrayDeque</code>s indexed by priority with a moving pointer gives O(1) per operation (Dial's algorithm; 0-1 BFS in M20 is the case of two buckets).</p>`,
  interview: {
    answer: `<p>"I'd use a PriorityQueue with a comparator that encodes the whole rule, including the tie-break, so the order is total and the output is deterministic; the queue alone breaks ties arbitrarily, it is not first-in, first-out. For records I'd write Comparator.comparingInt on the main key, then thenComparing on the tie-break, and I never subtract in a comparator because it overflows. The catch here is that priorities change, and PriorityQueue has no decrease-key: it doesn't know where an element sits, so remove of an object is a linear scan. So I'd use lazy deletion: a HashMap from each key to its current priority. An update offers a new entry and updates the map; a delete just removes the key from the map. Before every peek or poll I pop entries from the top while they disagree with the map. The invariant is that each live key has exactly one live entry, the one matching the map, and everything else is stale. Each entry is pushed once and popped at most once, so the whole run is O(N log N) for N pushes, with O(N) memory for the stale entries. If memory became a problem I'd purge with removeIf, or write an indexed heap. And I'd never print the queue to check the order, because iteration shows the internal array."</p>`,
    followups: [
      { q: "Why can't PriorityQueue offer decrease-key?", a: "Decrease-key needs the element's position in the array, so that it can sift up from there in O(log n). PriorityQueue doesn't store positions, so it must first find the element with a linear scan; remove(Object) plus offer is therefore O(n). An indexed heap stores positions and updates them on every swap." },
      { q: "When would you use a TreeSet instead?", a: "When I need more than the minimum: the maximum too, the next item after a given one, ordered iteration, or frequent deletes of arbitrary items. A TreeSet with a total-order comparator does all of those in O(log n), at the cost of more memory per element and slower constant factors than an array heap." }
    ]
  },
  recall: {
    line: "PriorityQueue = min-heap; comparator = the whole rule with tie-breaks (never subtract; reversed() flips all before it); no decrease-key: offer a new entry, keep current priorities in a map, skip stale tops; iteration shows the array, not the order.",
    cards: [
      { front: "Which cue points to lazy deletion?", back: "Priorities of items already in a priority queue change or items get cancelled, and there are many such updates: delays, shorter paths found (Dijkstra), withdrawals from a waitlist." },
      { front: "Invariant of lazy deletion?", back: "Every live key has exactly one live entry in the heap, the one whose priority equals live.get(key); all other entries are stale and are popped and ignored when they reach the top." },
      { front: "What does lazy deletion cost?", back: "N offers (inserts + updates) give N entries; each is offered once and popped at most once, so O(N log N) for the whole run and O(1) expected per map call; memory O(N), not O(live keys)." },
      { front: "Java trap: what do println(pq) and for (x : pq) show?", back: "The internal heap array, not priority order. Poll a copy (new PriorityQueue<>(pq)) or sort a copy with the same comparator." },
      { front: "Java trap: equal priorities in a PriorityQueue come out in which order?", back: "No guaranteed order (a, b, c, d were polled as a, d, c, b). Add the tie rule or a sequence number to the comparator." }
    ]
  },
  references: [
    { title: "Java SE 21 API: java.util.PriorityQueue", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/PriorityQueue.html" },
    { title: "Java SE 21 API: java.util.Comparator (comparingInt, thenComparing, reversed)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Comparator.html" },
    { title: "Java SE 21 API: ScheduledThreadPoolExecutor (cancelled tasks and setRemoveOnCancelPolicy)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ScheduledThreadPoolExecutor.html" }
  ],
  quick: [
    { type: "short", q: "Five records with the same priority are offered in the order a, b, c, d, e to a PriorityQueue that compares only the priority. In which order does poll return them? (letters separated by spaces)",
      answers: ["a e d c b", "a, e, d, c, b", "aedcb"], why: "Equal elements never move, so the array is a, b, c, d, e. Each poll moves the last element to the root, where it stays because it is not bigger than its children: a, then e, d, c, b. TiePredict.java prints a e d c b." },
    { type: "single", q: "What does remove(Object) cost on a PriorityQueue of n elements, and why?",
      options: [
        { t: "O(n): it scans the array with equals to find the element, then removes it in O(log n)", ok: true, why: "A heap cannot search, so the scan dominates; removeAt itself is O(log n)." },
        { t: "O(log n), like poll", ok: false, why: "Only removing the head is O(log n); an arbitrary element must be found first." },
        { t: "O(1), because it only marks the element as deleted", ok: false, why: "That is lazy deletion, which you build yourself; PriorityQueue really removes the element." }
      ] },
    { type: "multi", q: "Which of these show the elements of a PriorityQueue in priority order?",
      options: [
        { t: "Polling a copy made with new PriorityQueue<>(pq) until it is empty", ok: true, why: "The copy keeps the comparator, and each poll returns the next element in order." },
        { t: "Sorting new ArrayList<>(pq) with the queue's comparator", ok: true, why: "The list starts in array order, but sorting puts it in priority order." },
        { t: "System.out.println(pq)", ok: false, why: "toString walks the internal array: [1, 2, 4, 5, 3] for the values 1 to 5 in PrintTrap.java." },
        { t: "pq.stream().toList()", ok: false, why: "The stream also walks the internal array; it is not ordered." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Items must be processed by a rule with tie-breaks: \"the shortest task, and on a tie the smaller index\", \"seniors first, then earlier booking\"",
      "Priorities of waiting items change after they are queued: delays, cancellations, a shorter path found",
      "Items must be withdrawn from a priority queue before they reach the front",
      "The answer depends on the order of equal priorities, so the comparator must be a total order"
    ],
    not: [
      "Not when you need ordered iteration, the next item after a value, or both ends: a TreeSet or TreeMap with a total order (M15)",
      "Not when priorities are a few small integers: an array of queues (bucket queue) is O(1) per operation",
      "Not when nothing changes after insertion and all items are known: sort once"
    ]
  },
  idea: "Put the whole priority rule, ties included, into one comparator, and replace the missing decrease-key by offering a new entry and skipping stale entries when they reach the top.",
  invariant: "// lazy deletion: each live key has exactly one live entry, the one whose priority equals live.get(key); every other entry is stale and is skipped at the top",
  correctness: `<p><b>A total order gives a unique answer.</b> If the comparator orders every pair of distinct elements, the minimum is unique, so <code>poll</code> returns the same element whatever the heap's shape; with ties left open, the heap's shape decides (<code>TieOrder.java</code>).</p>
<p><b>Lazy deletion</b> (invariant: for every key in <code>live</code>, the heap holds exactly one entry with that key and priority <code>live.get(key)</code>; every other entry is stale). <i>Initialisation:</i> both are empty. <i>Maintenance:</i> an insert or update offers (key, p) and sets <code>live[key] = p</code>, so the new entry is the live one and any older entry for that key stops matching: it becomes stale. A delete removes the key from <code>live</code>, so its entry becomes stale. A poll pops entries while the top does not match <code>live</code>; those are stale by definition, so no live entry is lost. The first matching top is live, and by heap order it is at most every entry in the heap, in particular every live entry: it is the true minimum of the live keys. Removing its key from <code>live</code> after returning it keeps the invariant. <i>Termination:</i> the poll loop ends because each pop shrinks the heap; it returns <code>null</code> exactly when no live entry is left.</p>
<p><b>Why "matches the map" must compare the priority.</b> Checking only that the key is still in <code>live</code> is not enough: after an update, the old entry's key is still live, and the check would return the old, wrong priority. Compare both key and priority, or keep a version number per key.</p>`,
  cost: `<p><b>PriorityQueue calls:</b> <code>offer</code>, <code>poll</code> O(log m) for m entries in the heap; <code>peek</code>, <code>size</code>, <code>isEmpty</code> O(1); <code>remove(Object)</code>, <code>contains</code> O(m); <code>new PriorityQueue&lt;&gt;(pq)</code> O(m); <code>removeIf</code> O(m) plus the predicate. Each comparison through <code>comparingInt(...).thenComparing(...)</code> is one or two lambda calls, a constant factor. <b>Lazy deletion:</b> with n inserts, u updates and p polls, the heap receives N = n + u entries, so m ≤ N and each heap operation is O(log N). Every entry is popped at most once, so all skips together cost O(N log N). The <code>HashMap</code> calls are O(1) expected each. Total O((N + p) log N) time and O(N) space: the stale entries are the price. <b>The alternative</b>, <code>remove(Object)</code> plus <code>offer</code> per update, costs O(u · n): about 10¹⁰ steps for 10⁵ updates on 10⁵ trains. <b>Memory per entry:</b> each heap entry is one small object plus a slot in the array, and each <code>HashMap</code> entry (a node, a boxed value) costs a few dozen bytes more, so stale entries are cheap one by one but add up over millions of updates.</p>`,
  template: {
    file: "practice/templates/m12-l2.java",
    varies: `<p>What varies between problems: the <b>comparator</b> (the main key, then exactly the tie rules the statement gives, or a sequence number for arrival order), the <b>element</b> (a record, an <code>int[]</code> pair, an index into arrays), and what makes an entry <b>stale</b> (a priority that no longer matches the map, a removed key, a version number, or in Dijkstra a distance larger than the best known). The lazy-deletion skeleton itself does not change: offer, never update; check the top before using it.</p>`
  },
  trace: {
    widget: "heap", engine: "lazy-deletion",
    input: { ops: ["add 610 12951", "add 595 12139", "add 600 22691", "add 625 12139", "poll", "add 615 12951", "remove 12139", "poll", "poll"] },
    intro: `<p>The control room again, with train numbers as names and arrival minutes as priorities. Predict each step before it runs: an <code>add</code> for a train that already has an entry offers a second entry and makes the old one stale; <code>remove</code> only forgets the name; <code>poll</code> pops stale entries from the top until a live one appears, or the heap runs out.</p>`,
    second: { input: { ops: ["add 40 b", "add 10 a", "add 30 c", "add 20 b", "poll", "remove c", "poll", "poll"] }, columns: ["op", "stale", "polled"],
      intro: `<p>Now trace a second log by hand. Write one row per step: the op, the stale entries left in the heap afterwards (as priority and name, for example <code>[40 b]</code>), and the names polled so far. A <code>poll</code> that skips stale entries gets one row per skipped entry. Ties are broken by name, so the order is total.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the lazy poll in order and indent it",
    lines: [
      { code: "while (!heap.isEmpty()) {", indent: 0 },
      { code: "Entry top = heap.poll();", indent: 1 },
      { code: "Integer current = live.get(top.key());", indent: 1 },
      { code: "if (current == null || current != top.priority()) continue;", indent: 1 },
      { code: "live.remove(top.key());", indent: 1 },
      { code: "return top;", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return null;", indent: 0 }
    ],
    distractors: [
      { code: "if (!live.containsKey(top.key())) continue;", indent: 1, defect: "invariant", why: "After an update the key is still live, so its old entry passes this check and is returned with an out-of-date priority. The entry is live only if its priority matches the map." },
      { code: "live.put(top.key(), top.priority());", indent: 1, defect: "state-leak", why: "This makes a stale entry live again and overwrites the current priority, so a later update or delete is lost." },
      { code: "if (current == top.priority()) continue;", indent: 1, defect: "invariant", why: "The test is inverted: it skips the live entries and returns stale ones." }
    ]
  },
  ladder: {
    warmup: ["P0347"],
    core: ["P1834", "RS10"],
    stretch: ["P0743"],
    disguised: ["P0218"],
    deeper: [
      { title: "CSES 1671 Shortest Routes I (Dijkstra: skip stale entries)", url: "https://cses.fi/problemset/task/1671" },
      { title: "AtCoder ABC 212 D Querying Multiset (a heap plus a global offset)", url: "https://atcoder.jp/contests/abc212/tasks/abc212_d" }
    ]
  },
  bugs: [{ ref: "P1834#w1" }, { ref: "P1834#w2" }, { ref: "RS10#w3" }],
  whatIf: [
    { q: "What if a priority can only decrease, as in Dijkstra's algorithm?", a: "Lazy deletion still works: push the new, smaller distance and skip any entry whose distance is larger than the best known when it surfaces. An indexed heap with a real decrease-key avoids the extra entries, but rarely pays off in Java." },
    { q: "What if nine out of ten entries become stale?", a: "The heap grows ten times larger than the live set and each operation pays log of that. Purge when the heap holds more than twice the live keys: removeIf with the staleness test compacts and heapifies in O(n), which is O(1) amortised per offer." },
    { q: "What if you also need the item after a given one, or the largest item, at any time?", a: "A heap only answers the minimum. Use a TreeSet with a total-order comparator (ceiling, higher, last in O(log n)), or a TreeMap from priority to a queue of items." },
    { q: "What if priorities are integers from 0 to 100 and only ever increase?", a: "A bucket queue: 101 ArrayDeques and a pointer to the smallest non-empty bucket. Each operation is O(1) amortised, because the pointer never moves back." }
  ],
  contrast: {
    pattern: "ordered-map",
    text: `<p><b>PriorityQueue or TreeSet/TreeMap?</b> Both give the smallest item in O(log n). A <code>PriorityQueue</code> answers only that question, but on a plain array, with less memory and faster in practice; changes in the middle need lazy deletion. A <code>TreeSet</code> (a red-black tree) also finds and deletes any item, reads both ends, and answers "the next item after x" in O(log n), but it rejects items that compare as equal, so its comparator must be a total order. Cue: if the statement only ever takes the best item, use a heap; if it also asks about arbitrary items, both ends or neighbours of a value, use an ordered set (M15).</p>`
  }
};
