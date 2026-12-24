export default {
  id: "RS30",
  source: "Rail Saathi original",
  site: "original",
  title: "Departure Board",
  difficulty: "Medium",
  tier: 1,
  minutes: 35,
  patterns: ["design", "ordered-map"],
  module: "m27",

  statement: `<p>Every Rail Saathi station has a screen that lists the next trains to leave. Trains are put on the board when they are scheduled, pushed back when a delay is reported, and taken off when they leave. Design the class behind the screen.</p>
<p><b>Operations.</b></p>
<ul>
<li><code>DepartureBoard()</code> creates an empty board.</li>
<li><code>void addTrain(int id, int minute)</code> puts train <code>id</code> on the board, leaving at <code>minute</code>. If that train is already on the board, its departure minute becomes <code>minute</code>; a train never appears twice.</li>
<li><code>int delay(int id, int minutes)</code>: if train <code>id</code> is on the board, its departure minute grows by <code>minutes</code> and the new minute is returned. Otherwise nothing changes and <code>−1</code> is returned.</li>
<li><code>boolean depart(int id)</code>: if train <code>id</code> is on the board, remove it and return <code>true</code>; otherwise return <code>false</code>.</li>
<li><code>List&lt;Integer&gt; nextK(int k)</code> returns the ids of the k trains on the board that leave first, earliest first. Trains leaving at the same minute are listed by increasing id. If fewer than k trains are on the board, all of them are returned. The board does not change.</li>
</ul>
<p><b>Constraints.</b> 1 ≤ <code>id</code> ≤ 10⁹ · 0 ≤ <code>minute</code> ≤ 10⁶ · 1 ≤ <code>minutes</code> ≤ 1000 · 1 ≤ <code>k</code> ≤ 20 · at most 10⁵ calls in total.</p>
<p><b>Class.</b> <code>class DepartureBoard</code> with the constructor and the four methods above. A test lists the calls and the value each one returns (<code>null</code> for the constructor and for <code>addTrain</code>).</p>`,
  examples: [
    { input: "DepartureBoard(), addTrain(12951, 600), addTrain(12009, 615), addTrain(22209, 600), nextK(2), delay(12951, 20), nextK(3)", output: "[null, null, null, null, [12951, 22209], 620, [22209, 12009, 12951]]", explain: `<p>Trains 12951 and 22209 both leave at minute 600, so the smaller id comes first and 12009 (615) is third. The 20-minute delay moves 12951 to minute 620, behind 12009.</p>` },
    { input: "DepartureBoard(), addTrain(5, 100), depart(5), depart(5), nextK(1), addTrain(5, 90), addTrain(5, 80), delay(7, 10), nextK(5)", output: "[null, null, true, false, [], null, null, -1, [5]]", explain: `<p>The second <code>depart(5)</code> finds nothing and returns false, and the empty board gives an empty list. Adding train 5 twice leaves it on the board once, at minute 80. Train 7 was never added, so its delay returns −1 and adds nothing.</p>` },
    { input: "DepartureBoard(), addTrain(1, 10), addTrain(2, 20), addTrain(3, 30), delay(1, 15), delay(1, 5), nextK(3)", output: "[null, null, null, null, 25, 30, [2, 1, 3]]", explain: `<p>Two delays take train 1 from minute 10 to 25 and then to 30, where it ties with train 3; the smaller id, 1, is listed first.</p>` }
  ],

  contract: `<p>A board of pending trains, each with a unique id and a departure minute. <code>addTrain</code> adds a train or replaces its minute; <code>delay</code> adds minutes to a train on the board and returns its new minute, or returns −1 for a train that is not there; <code>depart</code> removes a train and says whether it was there; <code>nextK(k)</code> lists up to k ids ordered by departure minute, ties by smaller id, without changing the board.</p>`,
  clarify: [
    { q: "What if addTrain is called for a train that is already on the board?", a: "Its minute is replaced, earlier or later. The board must never list the same train twice, so the old entry has to go." },
    { q: "Does delay on an unknown train add it?", a: "No. It returns −1 and changes nothing. Only addTrain puts a train on the board." },
    { q: "Which train comes first when two leave at the same minute?", a: "The one with the smaller id. That makes the order total: no two trains are ever tied." },
    { q: "Can a departure minute overflow an int after many delays?", a: "No. The largest possible minute is 10⁶ + 10⁵ × 1000 = 1.01·10⁸, far below 2³¹ − 1." },
    { q: "Does nextK take trains off the board?", a: "No. It only reads; depart is the only call that removes a train." }
  ],
  constraints: `<p>1 ≤ <code>id</code> ≤ 10⁹ · 0 ≤ <code>minute</code> ≤ 10⁶ · 1 ≤ <code>minutes</code> ≤ 1000 · 1 ≤ <code>k</code> ≤ 20 · at most 10⁵ calls</p>`,
  target: `<p>Up to 10⁵ calls with up to about 5·10⁴ trains on the board. Sorting the board for every <code>nextK</code> costs O(n log n) per call, about 5·10⁴ × 16 comparisons, and 5·10⁴ such calls make roughly 4·10¹⁰: far too slow. Ids go up to 10⁹, so an array indexed by id is out. The target is O(log n) per update and O(log n + k) per <code>nextK</code>: a <code>HashMap</code> answers "when does train id leave?" and a <code>TreeSet</code> keeps the trains in board order.</p>`,
  handExample: {
    input: "DepartureBoard(), addTrain(4, 300), addTrain(2, 310), addTrain(9, 300), delay(4, 10), nextK(3). What does nextK(3) return?",
    answer: "9, 2, 4",
    accept: ["9, 2, 4", "[9, 2, 4]", "9 2 4"],
    explain: `<p>The delay moves train 4 from minute 300 to 310. Train 9 now leaves first, at 300. Trains 2 and 4 both leave at 310, so the smaller id, 2, comes before 4.</p>`
  },
  six: {
    contract: "Keep pending trains with unique ids; addTrain adds or replaces a minute, delay adds minutes (−1 if absent), depart removes (true or false), nextK lists up to k ids by (minute, id) without changing anything.",
    constraints: "10⁵ calls, ids up to 10⁹, k ≤ 20: O(log n) per update and O(log n + k) per nextK; no array indexed by id.",
    example: "12951@600, 12009@615, 22209@600 → nextK(2) = [12951, 22209]; delay(12951, 20) → 620; nextK(3) = [22209, 12009, 12951].",
    brute: "A HashMap from id to minute, and nextK sorts every train by (minute, id): O(n log n) per nextK.",
    bottleneck: "Re-sorting the whole board for every nextK. Keep the trains permanently sorted in a TreeSet of (minute, id) pairs, and use the map to find a train's pair when it changes.",
    invariant: "minuteOf has id → m exactly when the pair (m, id) is in byTime, which is ordered by minute and then id. It breaks if a delay rewrites the map before removing the old pair, if depart forgets the set, or if the comparator ignores the id."
  },
  hints: {
    h1: `<p>Two questions arrive: "when does train <code>id</code> leave?" and "which trains leave first?". Which Java structure answers each one quickly, and what must happen to both when a train is delayed?</p>`,
    h2: `<p>A <code>HashMap&lt;Integer, Integer&gt;</code> from id to minute, and a <code>TreeSet</code> of (minute, id) pairs ordered by minute and then id. Every call that changes a train must change both, and the pair to remove is the one with the train's <i>old</i> minute.</p>`,
    idea: `<p>Use <code>record Slot(int minute, int id)</code> and a <code>TreeSet&lt;Slot&gt;</code> with <code>Comparator.comparingInt(Slot::minute).thenComparingInt(Slot::id)</code>. <code>addTrain</code>: <code>put</code> returns the old minute; if there was one, remove the old slot; add the new slot. <code>delay</code>: read the old minute, remove the old slot, add the new one, then update the map. <code>depart</code>: remove from both. <code>nextK</code>: iterate the set from the start and stop after k ids.</p>`
  },
  steps: [
    { label: "Choose the two structures", html: `<p><code>minuteOf</code>, a <code>HashMap</code> from id to minute, finds a train's current minute in O(1). <code>byTime</code>, a <code>TreeSet&lt;Slot&gt;</code> ordered by minute and then id, keeps the board in display order. The comparator must include the id: a <code>TreeSet</code> treats two elements that compare as 0 as the same element.</p>` },
    { label: "Add or replace a train", html: `<p><code>Integer old = minuteOf.put(id, minute)</code> stores the new minute and returns the old one, or <code>null</code>. If there was an old minute, remove <code>new Slot(old, id)</code> from the set; then add <code>new Slot(minute, id)</code>.</p>` },
    { label: "Delay: remove the old pair before writing the new minute", html: `<p>Read <code>old</code> from the map; if it is <code>null</code>, return −1. Otherwise remove <code>new Slot(old, id)</code>, add <code>new Slot(old + minutes, id)</code>, store the new minute in the map and return it. Removing after the map has changed would look for the wrong pair and remove nothing.</p>` },
    { label: "Depart: remove from both", html: `<p><code>minuteOf.remove(id)</code> returns the old minute or <code>null</code>. If it was <code>null</code>, return false; otherwise remove <code>new Slot(old, id)</code> from the set and return true.</p>` },
    { label: "List the next k", html: `<p>Walk <code>byTime</code> with a for-each loop, which visits the slots in comparator order, add each id and stop as soon as k ids are collected.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Between calls: (1) <code>minuteOf</code> maps <code>id</code> to <code>m</code> exactly when <code>Slot(m, id)</code> is in <code>byTime</code>, so the two structures hold the same trains with the same minutes; (2) <code>byTime</code> is ordered by minute and then by id. Part (2) is the <code>TreeSet</code>'s own guarantee for its comparator. Because ids are unique, two different trains never compare as 0, so no train is ever dropped as a "duplicate".</p>
<p><b>Initialisation.</b> Both structures are empty.</p>
<p><b>Maintenance.</b> <i>addTrain.</i> If the train was absent, one new entry goes into each structure. If it was present with minute <code>old</code>, then by (1) <code>Slot(old, id)</code> is in the set; it is removed and <code>Slot(minute, id)</code> added, matching the new map entry. <i>delay.</i> An absent train changes nothing and returns −1, as required. Otherwise the slot under the old minute, which by (1) is present, is removed before the map changes, and the slot and the map entry for the new minute are written together. <i>depart.</i> The map entry and, by (1), its slot are removed together. <i>nextK</i> changes nothing.</p>
<p><b>Conclusion.</b> By (1) the set contains exactly the trains on the board with their current minutes, and by (2) iterating it visits them earliest first with ties by smaller id. The first k visited are exactly the ids the contract asks for.</p>`,
  complexity: `<p><b>Time.</b> <code>HashMap</code> <code>get</code>, <code>put</code> and <code>remove</code> are O(1) on average. <code>TreeSet</code> is a red-black tree, so <code>add</code> and <code>remove</code> are O(log n) for n trains on the board. Each of <code>addTrain</code>, <code>delay</code> and <code>depart</code> therefore costs O(log n). <code>nextK</code> starts an iterator, which descends to the smallest element in O(log n), and each further step is amortised O(1), so it costs O(log n + k). With n ≤ 10⁵ and k ≤ 20 that is a few dozen steps per call, about 4·10⁶ steps for 10⁵ calls.</p>
<p><b>Space.</b> O(n): one map entry, one tree node and one <code>Slot</code> object per train, roughly 100 bytes per train in total.</p>`,
  traceNote: `<p>Each row shows both structures after the call. They always describe the same trains: after <code>delay(12951, 20)</code> the pair <code>600:12951</code> is gone and <code>620:12951</code> is in its place, and after <code>addTrain(12009, 590)</code> the train moves to the front instead of appearing twice.</p>`,
  wrong: [
    {
      id: "w1", label: "Writing the new minute before removing the old pair", defect: "update-order",
      find: "        byTime.remove(new Slot(old, id));                       // remove the pair under its old minute first\n        byTime.add(new Slot(updated, id));\n        minuteOf.put(id, updated);\n",
      replace: "        minuteOf.put(id, updated);\n        byTime.remove(new Slot(minuteOf.get(id), id));         // reads the minute it has just changed\n        byTime.add(new Slot(updated, id));\n",
      why: `<p>The pair to remove is keyed by the <i>old</i> minute. Once the map holds the new minute, <code>new Slot(minuteOf.get(id), id)</code> describes a pair that is not in the set, so <code>remove</code> quietly returns false and the old pair stays. Train 12951 is then on the board twice, at 600 and at 630, and <code>nextK(2)</code> returns <code>[12951, 12009]</code> instead of <code>[12009, 12951]</code>. Part (1) of the invariant breaks in the middle of the method.</p>`,
      test: { ops: ["DepartureBoard", "addTrain", "addTrain", "delay", "nextK"], a: [[], [12951, 600], [12009, 610], [12951, 30], [2]], e: [null, null, null, 630, [12009, 12951]] }
    },
    {
      id: "w2", label: "Departing from the map only", defect: "state-leak",
      find: "        byTime.remove(new Slot(old, id));\n        return true;",
      replace: "        return true;",
      why: `<p>The map forgets the train, but its pair stays in the set, so the screen keeps showing a train that has left. After <code>addTrain(1, 5)</code> and <code>depart(1)</code>, <code>nextK(1)</code> returns <code>[1]</code> instead of an empty list. Every change must be made to both structures.</p>`,
      test: { ops: ["DepartureBoard", "addTrain", "depart", "nextK"], a: [[], [1, 5], [1], [1]], e: [null, null, true, []] }
    },
    {
      id: "w3", label: "A comparator on the minute alone", defect: "collection-trap",
      find: "Comparator.comparingInt(Slot::minute).thenComparingInt(Slot::id)",
      replace: "Comparator.comparingInt(Slot::minute)",
      why: `<p>A <code>TreeSet</code> decides equality with its comparator, not with <code>equals</code>. If only minutes are compared, two trains at the same minute count as the same element, so the second <code>add</code> is silently refused. After <code>addTrain(7, 100)</code> and <code>addTrain(3, 100)</code>, <code>nextK(2)</code> returns only <code>[7]</code>. Worse, removing <code>Slot(100, 3)</code> would remove train 7's pair. The tie-break on id makes the order total, so distinct trains never compare as equal.</p>`,
      test: { ops: ["DepartureBoard", "addTrain", "addTrain", "nextK"], a: [[], [7, 100], [3, 100], [2]], e: [null, null, null, [3, 7]] }
    },
    {
      id: "w4", label: "Sorting the whole board on every nextK", defect: "too-slow",
      code: "import java.util.*;\n\nclass DepartureBoard {\n    private final Map<Integer, Integer> minuteOf = new HashMap<>();\n\n    public DepartureBoard() {\n    }\n\n    public void addTrain(int id, int minute) {\n        minuteOf.put(id, minute);\n    }\n\n    public int delay(int id, int minutes) {\n        Integer old = minuteOf.get(id);\n        if (old == null) return -1;\n        minuteOf.put(id, old + minutes);\n        return old + minutes;\n    }\n\n    public boolean depart(int id) {\n        return minuteOf.remove(id) != null;\n    }\n\n    public List<Integer> nextK(int k) {\n        List<Integer> ids = new ArrayList<>(minuteOf.keySet());       // O(n log n) on every call\n        ids.sort(Comparator.comparingInt((Integer id) -> minuteOf.get(id)).thenComparingInt(id -> id));\n        return new ArrayList<>(ids.subList(0, Math.min(k, ids.size())));\n    }\n}\n",
      why: `<p>With one map, every update is O(1) and the answers are right, which makes this a tempting first version. But each <code>nextK</code> copies and sorts every train on the board: with 5·10⁴ trains and 5·10⁴ calls of <code>nextK(20)</code>, that is about 4·10¹⁰ comparisons. Keeping the order permanently in a <code>TreeSet</code> moves the cost into the updates, O(log n) each, and makes <code>nextK</code> read only k elements.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>A <code>TreeMap&lt;Integer, TreeSet&lt;Integer&gt;&gt;</code> from minute to ids.</b> The same order, grouped by minute. A delay moves an id from one bucket to another and must delete a bucket when it becomes empty; <code>nextK</code> walks the buckets in key order.</p>`,
    `<p><b>A <code>PriorityQueue</code> with lazy deletion.</b> Push (minute, id) on every add and delay, and when an entry reaches the top, skip it if it no longer matches <code>minuteOf</code>. It works, but <code>nextK</code> must pop up to k live entries and push them back, O(k log n), and stale entries pile up when delays are frequent.</p>`,
    `<p><b>A time window.</b> To show the trains leaving between minutes 600 and 660, ask the set for <code>byTime.subSet(new Slot(600, 0), true, new Slot(660, Integer.MAX_VALUE), true)</code>: a view of exactly those trains, in order, found in O(log n).</p>`,
    `<p><b>The same pattern elsewhere.</b> Design a Number Container System (LeetCode 2349), Design a Food Rating System (LeetCode 2353) and Stock Price Fluctuation (LeetCode 2034) all pair a <code>HashMap</code> with an ordered structure and must update both on every change. Nearest Free Seat (RS13) uses the ordered set's <code>floor</code> and <code>ceiling</code> instead of its order.</p>`
  ],
  explain: `<p>"There are two questions: when does a given train leave, and which trains leave first. A HashMap from id to minute answers the first in O(1), and ids go up to a billion, so an array is out. For the second I keep a TreeSet of minute-and-id pairs, as a record, ordered by minute and then by id. The id in the comparator matters: a TreeSet treats elements that compare as zero as duplicates, so without it a second train at the same minute would vanish. The invariant is that the map and the set always describe the same trains with the same minutes. So addTrain uses the old minute that put returns to remove the old pair before adding the new one; delay removes the pair under the old minute before updating the map; depart removes from both. nextK just iterates the set from the start and stops after k ids. Updates are O(log n), nextK is O(log n plus k), space is O(n). I'd test a tie at the same minute, a delay that reorders the board, adding a train twice, and delaying a train that isn't there."</p>`,
  followups: [
    { q: "How would you show only the trains leaving in the next hour?", a: "Ask the TreeSet for a range view: byTime.subSet(new Slot(now, 0), true, new Slot(now + 60, Integer.MAX_VALUE), true). It finds the start in O(log n) and then walks only the trains in the window, in board order." },
    { q: "Many screens read the board while the control room updates it. What changes?", a: "The two structures must change together, so guard every method with one lock (synchronized), or use a ReadWriteLock so that many nextK calls can run at once while updates take the write lock. Swapping in ConcurrentHashMap and ConcurrentSkipListSet makes each structure safe on its own, but not the pair: a reader could still see a train in one and not in the other." }
  ],
  insight: {
    trigger: "Look things up by id, list them in order of a value that changes, and update that value often.",
    technique: "A HashMap from id to value plus a TreeSet of (value, id) records with a comparator that breaks ties by id; every change updates both.",
    invariant: "The map has id → v exactly when (v, id) is in the set.",
    trap: "Writing the new value before removing the old pair, changing only one structure, and a comparator without the tie-break, which makes the TreeSet drop trains."
  },
  related: ["RS13", "P0295", "P0981", "P0146"]
};
