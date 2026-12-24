export default {
  id: "P0729",
  source: "LeetCode 729",
  site: "leetcode",
  num: 729,
  title: "My Calendar I",
  url: "https://leetcode.com/problems/my-calendar-i/",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["ordered-map", "intervals", "design"],
  module: "m13",

  contract: `<p>Design a class <code>MyCalendar</code> with a no-argument constructor and a method <code>book(startTime, endTime)</code>. A booking is the half-open interval [startTime, endTime): it includes its start and excludes its end. If the new booking would share any moment with a booking already accepted, refuse it and return <code>false</code>; otherwise accept it, store it, and return <code>true</code>.</p>`,
  clarify: [
    { q: "Do [10, 20) and [20, 30) conflict?", a: "No. The end is excluded, so one booking may start exactly when another ends." },
    { q: "Is a refused booking stored?", a: "No. A refused booking changes nothing, and later bookings are only compared with accepted ones." },
    { q: "Do bookings arrive in time order?", a: "No, in any order. A booking can land before, between or after the existing ones." },
    { q: "How many calls, and how large are the times?", a: "At most 1000 calls, with 0 ≤ start < end ≤ 10⁹." }
  ],
  constraints: `<p>0 ≤ <code>startTime</code> &lt; <code>endTime</code> ≤ 10⁹ · at most 1000 calls to <code>book</code></p>`,
  target: `<p>With at most 1000 calls, comparing each new booking with every accepted one costs at most about 5·10⁵ comparisons in total, which is fast. The ordered-map version checks only two neighbours, O(log n) per call. It is the design that still works for 10⁵ calls, and the same floor and ceiling lookups appear in My Calendar II, Range Module and Data Stream as Disjoint Intervals.</p>`,
  handExample: {
    input: "book(5, 10), book(12, 15), book(9, 12), book(10, 12). What do the four calls return?",
    answer: "true, true, false, true",
    accept: ["true, true, false, true", "true true false true", "[true, true, false, true]"],
    explain: `<p>[5, 10) and [12, 15) do not meet. [9, 12) overlaps [5, 10) at 9, so it is refused. [10, 12) starts exactly where [5, 10) ends and ends exactly where [12, 15) starts, so it fits.</p>`
  },
  six: {
    contract: "Accept a half-open booking [start, end) only if it overlaps no accepted booking, and return whether it was accepted.",
    constraints: "At most 1000 calls, times up to 10⁹: a scan per call passes; a TreeMap makes each call O(log n).",
    example: "book(5, 10) → true, book(12, 15) → true, book(9, 12) → false, book(10, 12) → true.",
    brute: "Keep the accepted bookings in a list and compare the new one with each: O(n) per call, O(n²) over all calls.",
    bottleneck: "Accepted bookings never overlap, so sorted by start they are also sorted by end. A new booking can only conflict with the booking that starts just before it or the one that starts just after it.",
    invariant: "The TreeMap maps each accepted start to its end and the accepted bookings never overlap. The new [s, e) is free exactly when floorEntry(s) ends by s and ceilingEntry(s) starts at or after e."
  },
  hints: {
    h1: `<p>Two half-open intervals [a, b) and [c, d) overlap exactly when a &lt; d and c &lt; b. Do you really need to compare a new booking with all accepted ones?</p>`,
    h2: `<p>Keep the accepted bookings sorted by start. They never overlap each other, so which two of them are the only ones that could conflict with a new booking that starts at s?</p>`,
    idea: `<p>Use a <code>TreeMap&lt;Integer, Integer&gt;</code> from start to end. <code>floorEntry(s)</code>, the latest booking starting at or before s, must end at or before s; <code>ceilingEntry(s)</code>, the earliest booking starting at or after s, must start at or after e. If both hold, <code>put(s, e)</code> and return true.</p>`
  },
  steps: [
    { label: "Fix the overlap rule", html: `<p>Bookings are half-open, so [a, b) and [c, d) overlap exactly when <code>a &lt; d &amp;&amp; c &lt; b</code>. Touching bookings, where b = c, do not overlap.</p>` },
    { label: "Store accepted bookings by start", html: `<p>A <code>TreeMap&lt;Integer, Integer&gt;</code> keeps the starts sorted and maps each to its end. Because accepted bookings never overlap, no two share a start, so a map (not a multimap) is enough.</p>` },
    { label: "Look at the two neighbours", html: `<p><code>floorEntry(start)</code> returns the entry with the greatest key at or below <code>start</code>, or <code>null</code>; <code>ceilingEntry(start)</code> returns the entry with the smallest key at or above it, or <code>null</code>. The booking is free when the floor entry ends at or before <code>start</code> and the ceiling entry starts at or after <code>end</code>. Check for <code>null</code> before reading an entry.</p>` },
    { label: "Book or refuse", html: `<p>Only a free booking is stored with <code>put(start, end)</code>. A refused booking leaves the map unchanged, which keeps the invariant that stored bookings never overlap.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> The map holds exactly the accepted bookings, keyed by start, and no two of them overlap.</p>
<p><b>Only the neighbours can conflict.</b> Suppose an accepted booking [a, b) overlaps the new [s, e), so a &lt; e and s &lt; b.</p>
<ul>
<li>If a ≤ s, the floor entry [a′, b′) has a ≤ a′ ≤ s. If a &lt; a′, the two accepted bookings do not overlap, so b ≤ a′ ≤ s, contradicting s &lt; b. So a′ = a: the floor entry is [a, b) itself, and it ends after s, so the code refuses.</li>
<li>If a &gt; s, the ceiling entry [a″, b″) has s ≤ a″ ≤ a &lt; e, so it starts before e and the code refuses.</li>
</ul>
<p><b>The neighbours are checked correctly.</b> If the floor entry ends after s, it contains s; if the ceiling entry starts before e, it starts inside [s, e) (its start is at least s). Either one is a real overlap. So <code>book</code> refuses exactly when some accepted booking overlaps, and accepts otherwise.</p>
<p><b>Maintenance.</b> A refusal changes nothing; an acceptance adds a booking that overlaps none of the stored ones, so the invariant holds after every call.</p>`,
  complexity: `<p><b>Time.</b> <code>TreeMap</code> is a red-black tree, so <code>floorEntry</code>, <code>ceilingEntry</code> and <code>put</code> each take O(log n) for n accepted bookings. Each call is O(log n), so 1000 calls take about 30 000 node visits.</p>
<p><b>Space.</b> O(n): one tree node per accepted booking, holding a boxed key and value plus three references and a colour bit, roughly 40 to 50 bytes each.</p>`,
  traceNote: `<p>Each row shows the two neighbours that <code>book</code> inspects: the floor entry (latest start at or before the new start) and the ceiling entry (earliest start at or after it). A booking is refused exactly when the floor entry ends after the new start or the ceiling entry starts before the new end.</p>`,
  wrong: [
    {
      id: "w1", label: "Checking only the earlier neighbour", defect: "invariant",
      find: "        boolean free = (before == null || before.getValue() <= startTime)       // it ends by our start\n                && (after == null || after.getKey() >= endTime);                // it starts at or after our end",
      replace: "        boolean free = before == null || before.getValue() <= startTime;       // only the earlier booking is checked",
      why: `<p>The floor entry catches bookings that start at or before the new start and run into it. A booking that starts <i>inside</i> the new one is the ceiling entry, and this version never looks at it. After [10, 20), the booking [5, 15) has no floor entry at all, so it is accepted although it overlaps [10, 20) from 10 to 15.</p>`,
      test: { ops: ["MyCalendar", "book", "book"], a: [[], [10, 20], [5, 15]], e: [null, true, false] }
    },
    {
      id: "w2", label: "Treating touching bookings as overlapping", defect: "off-by-one",
      find: "before.getValue() <= startTime",
      replace: "before.getValue() < startTime",
      why: `<p>The end of a booking is excluded, so a booking that ends at 20 and one that starts at 20 share no moment. With a strict comparison, [20, 30) is refused after [10, 20). Write the overlap rule for half-open intervals first and derive both comparisons from it.</p>`,
      test: { ops: ["MyCalendar", "book", "book"], a: [[], [10, 20], [20, 30]], e: [null, true, true] }
    },
    {
      id: "w3", label: "lowerEntry and higherEntry instead of floor and ceiling", defect: "collection-trap",
      find: "        Map.Entry<Integer, Integer> before = calendar.floorEntry(startTime);    // latest start <= startTime\n        Map.Entry<Integer, Integer> after = calendar.ceilingEntry(startTime);   // earliest start >= startTime",
      replace: "        Map.Entry<Integer, Integer> before = calendar.lowerEntry(startTime);    // latest start < startTime\n        Map.Entry<Integer, Integer> after = calendar.higherEntry(startTime);    // earliest start > startTime",
      why: `<p><code>lowerEntry</code> and <code>higherEntry</code> are strict: they skip a key equal to the argument. A booking that starts at exactly the same time as an accepted one is then seen by neither check. After [10, 20), the booking [10, 15) finds no neighbours and is accepted. At least one of the two lookups must include equal keys; <code>floorEntry</code> and <code>ceilingEntry</code> do.</p>`,
      test: { ops: ["MyCalendar", "book", "book"], a: [[], [10, 20], [10, 15]], e: [null, true, false] }
    }
  ],
  variations: [
    `<p><b>My Calendar II (LeetCode 731):</b> double bookings are allowed, triple bookings are not. Keep the accepted bookings and, separately, their pairwise overlaps; a new booking is refused if it overlaps any stored overlap. With at most 1000 calls, O(n) per call is fine.</p>`,
    `<p><b>My Calendar III (LeetCode 732):</b> after each booking, report the largest number of bookings that overlap at one moment. A <code>TreeMap</code> of +1 at each start and −1 at each end, swept in key order, gives the answer in O(n) per call: the event sweep from lesson 13.3 inside an ordered map.</p>`,
    `<p><b>Data Stream as Disjoint Intervals (LeetCode 352):</b> numbers arrive one by one and you report the merged intervals. The same <code>floorEntry</code>/<code>ceilingEntry</code> lookups find the neighbours a new number joins.</p>`,
    `<p><b>Range Module (LeetCode 715):</b> add, remove and query half-open ranges. Keep disjoint ranges in a <code>TreeMap</code>; adding merges with every range it touches, and removing may split one range into two.</p>`
  ],
  explain: `<p>"Bookings are half-open, so one can start exactly when another ends. Comparing with every accepted booking works for a thousand calls, but there's a better structure. Accepted bookings never overlap, so if I keep them in a TreeMap from start to end, they're sorted by start and by end at the same time. Then only two of them can conflict with a new booking at s to e: the floor entry, the latest one starting at or before s, which conflicts if it ends after s; and the ceiling entry, the earliest one starting at or after s, which conflicts if it starts before e. If neither conflicts, I put the booking in the map and return true; otherwise I return false and change nothing. Each call is O(log n) and the map is O(n). I'd test touching bookings on both sides, a booking with the same start as an existing one, and one that covers an existing booking completely."</p>`,
  followups: [
    { q: "How would you support cancelling a booking?", a: "calendar.remove(start) in O(log n). Removing a booking can never create an overlap, so the invariant still holds." },
    { q: "How would you find the earliest free slot of length L at or after time t?", a: "Start from floorEntry(t) and walk forward with higherEntry, checking each gap between the end of one booking and the start of the next until one is at least L long. That is O(k log n) for k bookings passed; if this query is frequent, keep the free gaps in a second ordered structure as well." }
  ],
  insight: {
    trigger: "Accept or reject intervals one at a time against a set of intervals that never overlap.",
    technique: "A TreeMap from start to end; check floorEntry and ceilingEntry of the new start.",
    invariant: "Accepted bookings never overlap, so only the two neighbours of the new start can conflict.",
    trap: "Checking only one neighbour, treating touching half-open intervals as overlapping, and strict lowerEntry/higherEntry, which miss a booking with the same start."
  },
  related: ["P0731", "P0352", "P0057", "P0056", "P0981"]
};
