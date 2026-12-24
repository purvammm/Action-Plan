export default {
  id: "RS13",
  source: "Rail Saathi original",
  site: "original",
  title: "Nearest Free Seat",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["ordered-map", "design"],
  module: "m15",

  statement: `<p>Rail Saathi's seat picker shows a coach as one row of seats numbered 1 to n. A passenger taps the seat they would like, and if it is taken, the app offers the free seat closest to it. Design the class behind the picker.</p>
<p><b>Operations.</b></p>
<ul>
<li><code>SeatMap(int n)</code> creates a coach with seats 1 to n, all free.</li>
<li><code>boolean book(int s)</code>: if seat s is free, book it and return <code>true</code>; if it is already booked, change nothing and return <code>false</code>.</li>
<li><code>boolean cancel(int s)</code>: if seat s is booked, free it and return <code>true</code>; if it is already free, change nothing and return <code>false</code>.</li>
<li><code>int nearestFree(int s)</code>: return the free seat f with the smallest distance |f − s|, so s itself when it is free. If two free seats are equally close, return the smaller seat number. If no seat is free, return −1. This call books nothing.</li>
</ul>
<p><b>Constraints.</b> 1 ≤ n ≤ 10⁵ · 1 ≤ s ≤ n in every call · at most 10⁵ calls to <code>book</code>, <code>cancel</code> and <code>nearestFree</code> in total.</p>
<p><b>Class.</b> <code>class SeatMap</code> with the constructor and the three methods above. A test lists the calls and the value each one returns (<code>null</code> for the constructor).</p>`,
  examples: [
    { input: "SeatMap(5), book(3), nearestFree(3), book(2), nearestFree(3), book(3)", output: "[null, true, 2, true, 4, false]", explain: `<p>Seat 3 is booked, so seats 2 and 4 are both one seat away, and the tie goes to the smaller number, 2. Once seat 2 is booked as well, seat 4 (one away) beats seat 1 (two away). Booking seat 3 a second time fails, because it is taken.</p>` },
    { input: "SeatMap(3), book(1), book(2), book(3), nearestFree(2), cancel(3), nearestFree(1), cancel(3)", output: "[null, true, true, true, -1, true, 3, false]", explain: `<p>With all three seats booked there is nothing to offer, so the query returns −1. After seat 3 is cancelled it is the only free seat, so it is also the nearest one to seat 1. Cancelling it again fails, because it is already free.</p>` },
    { input: "SeatMap(4), nearestFree(2), book(1), nearestFree(2)", output: "[null, 2, true, 2]", explain: `<p>A free seat is at distance 0 from itself, so asking for a free seat returns that seat. Booking a different seat does not change the answer.</p>` }
  ],

  contract: `<p>A coach has seats 1 to n, all free at first. <code>book(s)</code> books a free seat and returns <code>true</code>, or returns <code>false</code> and changes nothing if s is already booked. <code>cancel(s)</code> frees a booked seat and returns <code>true</code>, or returns <code>false</code> if s is already free. <code>nearestFree(s)</code> returns the free seat closest to s (s itself if it is free); a tie between a seat below s and a seat above it goes to the smaller number; if no seat is free it returns −1. Queries do not book anything.</p>`,
  clarify: [
    { q: "Does nearestFree book the seat it returns?", a: "No. It only answers. The app books the seat with a separate book call once the passenger accepts it." },
    { q: "What if the seat asked for is free?", a: "Then it is the answer: its distance from itself is 0." },
    { q: "How is a tie broken?", a: "If the closest free seats are one below s and one above it at the same distance, return the smaller seat number." },
    { q: "What do book on a booked seat and cancel on a free seat do?", a: "Nothing, and they return false. A repeated tap or a second cancellation is then harmless, and the caller can tell that it changed nothing." },
    { q: "How large can a coach get?", a: "Up to 10⁵ seats and 10⁵ calls here, so all seats fit in memory, but a scan over the seats on every query is too slow." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · 1 ≤ <code>s</code> ≤ n in every call · at most 10⁵ calls to <code>book</code>, <code>cancel</code> and <code>nearestFree</code> in total</p>`,
  target: `<p>With 10⁵ calls, each call may cost about O(log n). A scan outward from s over a <code>boolean[]</code> is O(1) per booking but O(n) per query when a long run of seats is booked: 5·10⁴ queries inside a booked block of 5·10⁴ seats make more than 10⁹ checks. An ordered set of the free seats answers each query with two O(log n) lookups, about 17 levels of a balanced tree for 10⁵ seats.</p>`,
  handExample: {
    input: "SeatMap(8), then book(4), book(5), book(6). What do nearestFree(5) and nearestFree(6) return?",
    answer: "3, 7",
    accept: ["3, 7", "3 7", "[3, 7]", "3 and 7"],
    explain: `<p>The free seats are 1, 2, 3, 7 and 8. From seat 5, the closest free seats are 3 (two below) and 7 (two above): a tie, so the answer is the smaller one, 3. From seat 6, seat 3 is three away and seat 7 is one away, so the answer is 7.</p>`
  },
  six: {
    contract: "Seats 1..n, all free at first; book and cancel return whether they changed anything; nearestFree(s) returns the closest free seat (s itself if free), ties to the smaller number, −1 if none, and books nothing.",
    constraints: "n and the number of calls up to 10⁵: O(log n) per call; an outward scan is O(n) per query.",
    example: "n = 8 with seats 4, 5, 6 booked: nearestFree(5) → 3 (a tie with 7), nearestFree(6) → 7.",
    brute: "A boolean per seat; a query checks s, s − 1, s + 1, s − 2, s + 2, … until it finds a free seat: O(1) per booking, O(n) per query.",
    bottleneck: "The scan walks over booked seats one at a time. Only two seats can be the answer, the largest free seat at or below s and the smallest free seat at or above it, and an ordered set finds both directly.",
    invariant: "The TreeSet holds exactly the free seats, and the answer is floor(s) or ceiling(s), whichever is closer. It breaks with lower and higher (which skip s itself), with a strict comparison in the tie, or when a null from floor or ceiling is unboxed."
  },
  hints: {
    h1: `<p>When seat s is taken, the answer is either the first free seat to its left or the first free seat to its right. Which Java structure finds those two without walking over the booked seats in between?</p>`,
    h2: `<p>Keep the free seats in a <code>TreeSet&lt;Integer&gt;</code>: booking removes a seat and cancelling adds it back. For a query, <code>floor(s)</code> is the largest free seat ≤ s and <code>ceiling(s)</code> the smallest free seat ≥ s. Either one may be <code>null</code>.</p>`,
    idea: `<p><code>book</code> returns <code>free.remove(s)</code> and <code>cancel</code> returns <code>free.add(s)</code>. <code>nearestFree</code> keeps <code>below = free.floor(s)</code> and <code>above = free.ceiling(s)</code> as <code>Integer</code>: if both are <code>null</code> return −1, if one is <code>null</code> return the other, and otherwise return <code>below</code> when <code>s − below ≤ above − s</code>, else <code>above</code>.</p>`
  },
  steps: [
    { label: "Store the free seats in order", html: `<p>Put every seat from 1 to n into a <code>TreeSet&lt;Integer&gt;</code>, a red-black tree that keeps its elements sorted. Storing the free seats, rather than the booked ones, makes the query a lookup of neighbours instead of a search for gaps.</p>` },
    { label: "Book and cancel with the set's own answers", html: `<p><code>remove(s)</code> returns <code>true</code> exactly when s was in the set, which is "s was free and is now booked". <code>add(s)</code> returns <code>true</code> exactly when s was missing, which is "s was booked and is now free". Both match the contract, including the do-nothing cases.</p>` },
    { label: "Find the two candidates", html: `<p><code>free.floor(s)</code> is the largest free seat ≤ s, and <code>free.ceiling(s)</code> the smallest free seat ≥ s. Both return s itself when s is free. Any other free seat lies further out on one side, so it cannot be closer than the candidate on that side.</p>` },
    { label: "Handle a missing side, then break the tie", html: `<p>Keep the two results as <code>Integer</code> and test for <code>null</code> before any arithmetic, because unboxing <code>null</code> throws. With both present, compare <code>s − below</code> with <code>above − s</code> using <code>&lt;=</code>, so a tie returns <code>below</code>, the smaller seat.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Between calls, <code>free</code> holds exactly the seats in 1..n that are not booked.</p>
<p><b>Initialisation and maintenance.</b> The constructor adds every seat, and all seats start free. <code>book(s)</code> removes s if it is present; that is the booking, and <code>true</code> is returned exactly then; if s was already booked, the set is unchanged and the call returns <code>false</code>. <code>cancel(s)</code> is the mirror image with <code>add</code>. <code>nearestFree</code> changes nothing. So the invariant holds after every call, and book and cancel return what the contract asks.</p>
<p><b>The answer is one of the two candidates.</b> Let f be the correct answer and suppose f ≤ s. Then a free seat at or below s exists, so b = floor(s) is not <code>null</code>, and f ≤ b ≤ s because b is the largest such seat. So b is at distance s − b ≤ s − f. If b were strictly closer, f would not be the closest seat; so the distances are equal and b = f. The case f ≥ s gives f = ceiling(s) in the same way.</p>
<p><b>The right candidate is chosen.</b> If both sides are <code>null</code>, no seat is free and −1 is right. If one side is <code>null</code>, the other is the only candidate. If both exist, the closer one is the answer; when the distances are equal, either both are s itself, or below &lt; s &lt; above and the tie rule asks for below, which is what <code>&lt;=</code> returns.</p>`,
  complexity: `<p><b>Time:</b> <code>TreeSet</code> is backed by a <code>TreeMap</code>, a red-black tree whose height is at most about 2 log₂ n. <code>add</code>, <code>remove</code>, <code>floor</code> and <code>ceiling</code> each walk one root-to-leaf path, O(log n), so every call is O(log n). The constructor makes n insertions, O(n log n). For n = 10⁵ and q = 10⁵ calls that is a few million node visits in total.</p>
<p><b>Space:</b> O(n): one tree entry per free seat (a key, a value, three links and a colour, roughly 40 bytes) plus the boxed <code>Integer</code> key (16 bytes; Java caches only the values −128 to 127). That is a few megabytes for 10⁵ seats, against 10⁵ bytes for a <code>boolean[]</code>.</p>`,
  traceNote: `<p>Each row shows the free seats after the call. In the first query seat 3 is booked, so <code>floor(3)</code> = 2 and <code>ceiling(3)</code> = 4 are both one seat away, and the tie goes to 2. After seat 2 is booked, <code>floor(3)</code> drops to 1 while <code>ceiling(3)</code> stays 4, so 4 wins. After <code>cancel(3)</code>, both lookups return 3 itself.</p>`,
  wrong: [
    {
      id: "w1", label: "Unboxing floor(s) straight into an int", defect: "null-pointer",
      find: "        Integer below = free.floor(s);             // the closest free seat at or below s, or null",
      replace: "        int below = free.floor(s);                 // unboxed at once: a null here throws",
      why: `<p><code>floor</code> returns <code>null</code> when no free seat lies at or below s, and assigning <code>null</code> to an <code>int</code> unboxes it, which throws a <code>NullPointerException</code>. With 2 seats and seat 1 booked, <code>nearestFree(1)</code> should return 2 but crashes instead. The same happens with <code>ceiling</code> at the top of the coach. Keep both results as <code>Integer</code> until the <code>null</code> checks are done.</p>`,
      test: { ops: ["SeatMap", "book", "nearestFree"], a: [[2], [1], [1]], e: [null, true, 2] }
    },
    {
      id: "w2", label: "lower and higher instead of floor and ceiling", defect: "off-by-one",
      find: "        Integer below = free.floor(s);             // the closest free seat at or below s, or null\n        Integer above = free.ceiling(s);           // the closest free seat at or above s, or null",
      replace: "        Integer below = free.lower(s);             // strictly below s\n        Integer above = free.higher(s);            // strictly above s",
      why: `<p><code>lower</code> and <code>higher</code> are the strict versions: they never return s itself. When the seat asked for is free, they skip it and return a neighbour. On a coach of 3 free seats, <code>nearestFree(2)</code> should return 2, but this version compares 1 and 3, finds a tie and returns 1. The candidates must include s, so the lookups must be inclusive.</p>`,
      test: { ops: ["SeatMap", "nearestFree"], a: [[3], [2]], e: [null, 2] }
    },
    {
      id: "w3", label: "A strict comparison in the tie", defect: "contract",
      find: "        return s - below <= above - s ? below : above;           // a tie goes to the smaller seat",
      replace: "        return s - below < above - s ? below : above;            // a tie goes to the larger seat",
      why: `<p>When the two candidates are equally far away, <code>&lt;</code> is false, so the larger seat wins, against the contract. With 3 seats and seat 2 booked, <code>nearestFree(2)</code> must return 1, the smaller of 1 and 3, but this version returns 3. Tie rules are part of the contract; write the comparison so that equality picks the side the contract names.</p>`,
      test: { ops: ["SeatMap", "book", "nearestFree"], a: [[3], [2], [2]], e: [null, true, 1] }
    },
    {
      id: "w4", label: "Scanning outward from s, seat by seat", defect: "too-slow",
      code: "import java.util.*;\n\nclass SeatMap {\n    private final int n;\n    private final Set<Integer> booked = new HashSet<>();\n\n    public SeatMap(int n) {\n        this.n = n;\n    }\n\n    public boolean book(int s) {\n        return booked.add(s);\n    }\n\n    public boolean cancel(int s) {\n        return booked.remove(s);\n    }\n\n    public int nearestFree(int s) {\n        for (int d = 0; s - d >= 1 || s + d <= n; d++) {   // distance d, the smaller seat first\n            if (s - d >= 1 && !booked.contains(s - d)) return s - d;\n            if (s + d <= n && !booked.contains(s + d)) return s + d;\n        }\n        return -1;\n    }\n}\n",
      why: `<p>This is correct, and fast while bookings are sparse, but a query costs one set lookup for every booked seat it passes. In the performance test, 5·10⁴ queries start in the middle of a booked block of 5·10⁴ seats, each at least 2·10⁴ seats from the nearest free one: more than 2·10⁹ boxed <code>HashSet</code> lookups in total. The ordered set jumps straight to the two candidates.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Book the nearest seat in one call:</b> <code>assign(s)</code> finds the nearest free seat as above and removes it from the set: the same two lookups plus one <code>remove</code>, still O(log n).</p>`,
    `<p><b>Always the lowest free seat:</b> Seat Reservation Manager (LeetCode 1845) hands out the smallest free seat, so <code>TreeSet.pollFirst()</code> or a min-heap is enough; with no target seat, there is no floor or ceiling to compare.</p>`,
    `<p><b>As far as possible from everyone:</b> Exam Room (LeetCode 855) seats each newcomer in the middle of the widest gap. The set then holds the occupied seats, and a second ordered set of gaps, sorted by length, finds the widest one in O(log n).</p>`,
    `<p><b>The same neighbour argument elsewhere:</b> My Calendar I checks only the bookings just before and just after a new start, and Contains Duplicate III checks only <code>floor</code> and <code>ceiling</code> of each value in a sliding window. A <code>java.util.BitSet</code> of booked seats with <code>previousClearBit</code> and <code>nextClearBit</code> answers this problem too, using one bit per seat, but it scans 64 seats per word, O(n/64) per query in the worst case.</p>`
  ],
  explain: `<p>"First I pinned down the contract: book and cancel return whether they changed anything, nearestFree only answers, a free seat returns itself, a tie goes to the smaller number, and minus one means the coach is full. Scanning outward from s is O(n) per query when a long block is booked, so I keep the free seats in a TreeSet. Booking is free.remove of s and cancelling is free.add of s, and both already return whether the set changed. For a query, the answer has to be the largest free seat at or below s or the smallest one at or above it, because any other free seat is further out on its side. floor and ceiling give exactly those two, and both include s itself. Either can be null, so I keep them as Integer and check before doing arithmetic. With both present I compare the distances with less-than-or-equal, so a tie goes to the smaller seat. Every call is O(log n) on the red-black tree, building it is O(n log n), and memory is one tree node per free seat. I'd test a full coach, asking for a free seat, nothing free on one side, and a tie."</p>`,
  followups: [
    { q: "What if a train had 10⁹ seats with only a few thousand bookings?", a: "Store the booked seats instead, as a TreeMap of booked runs [start, end], merging neighbours when a seat is booked and splitting a run when one is cancelled. If s is in no run, the answer is s; otherwise the candidates are start − 1 and end + 1 of its run, when they lie inside 1..n. Each operation is O(log k) for k runs." },
    { q: "Many passengers book at the same moment. What changes?", a: "book must check and remove in one atomic step, which TreeSet.remove does inside one lock (for example synchronized methods); ConcurrentSkipListSet offers floor, ceiling and an atomic remove without a global lock. A nearestFree followed by book can still lose a race, so the caller must check book's result and ask again if it is false." }
  ],
  insight: {
    trigger: "The closest available item to a target, in a set that keeps changing: the nearest free seat or slot, the closest value above or below.",
    technique: "Keep the available items in a TreeSet and compare floor(target) with ceiling(target).",
    invariant: "The set holds exactly the available items, and the answer is floor(s) or ceiling(s), whichever is closer.",
    trap: "Unboxing a null from floor or ceiling; lower and higher instead of floor and ceiling; a tie rule that picks the larger seat; scanning outward one seat at a time."
  },
  related: ["P0729", "P0220", "P0352", "P0981"]
};
