export default {
  id: "RS10",
  source: "Rail Saathi original",
  site: "original",
  title: "Waitlist Confirmation Order",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["heap", "simulation", "sorting"],
  module: "m12",

  statement: `<p>Rail Saathi keeps a waitlist for a sold-out train. A passenger joins the waitlist at the minute they book. Whenever a confirmed passenger cancels, one seat is freed and goes at once to the best passenger on the waitlist at that minute: senior citizens first, then the earliest booking, then the smallest passenger id. If nobody is waiting, the seat is released to general sale and is not kept for later bookings.</p>
<p><b>Input.</b> An array <code>passengers</code> with <code>passengers[i] = [id, isSenior, bookingTime]</code>, where <code>isSenior</code> is 1 for a senior citizen and 0 otherwise, and an array <code>cancellations</code>, where each entry is a minute at which one seat is freed. Neither array is sorted. Several seats can be freed in the same minute; they are handed out one at a time. A passenger who books in minute t is on the waitlist for a seat freed in minute t.</p>
<p><b>Output.</b> The ids of the passengers who get a seat, in the order the seats are handed out. Passengers who never get a seat do not appear; the result can be empty.</p>
<p><b>Constraints.</b> 1 ≤ <code>passengers.length</code> ≤ 10⁵ · 1 ≤ <code>id</code> ≤ 10⁹, all ids distinct · <code>isSenior</code> is 0 or 1 · 0 ≤ <code>bookingTime</code> ≤ 10⁹ · 1 ≤ <code>cancellations.length</code> ≤ 10⁵ · 0 ≤ <code>cancellations[j]</code> ≤ 10⁹.</p>
<p><b>Method.</b> <code>public int[] confirmationOrder(int[][] passengers, int[] cancellations)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "passengers = [[101, 0, 1], [102, 1, 3], [103, 0, 2]], cancellations = [4, 2, 6]", output: "[101, 102, 103]", explain: `<p>In time order the seats are freed at minutes 2, 4 and 6. At minute 2, passengers 101 and 103 are waiting, neither is a senior, and 101 booked earlier. At minute 4, the senior 102 has joined and goes first. At minute 6 only 103 is left.</p>` },
    { input: "passengers = [[5, 1, 10]], cancellations = [3, 12]", output: "[5]", explain: `<p>At minute 3 nobody has booked yet, so that seat is released to general sale. At minute 12 passenger 5 is waiting and gets the second seat.</p>` },
    { input: "passengers = [[30, 1, 0], [10, 1, 0], [20, 1, 0]], cancellations = [1, 1]", output: "[10, 20]", explain: `<p>Two seats are freed in minute 1. All three passengers are seniors who booked in minute 0, so the smaller id decides: 10 gets the first seat and 20 the second.</p>` }
  ],

  contract: `<p>Seats are freed at the given minutes. Process them in time order; each seat goes to the best passenger who has booked by that minute and has no seat yet, where seniors beat non-seniors, then the earlier booking wins, then the smaller id. A seat freed while nobody waits is lost. Return the confirmed ids in the order the seats were assigned.</p>`,
  clarify: [
    { q: "What happens to a seat freed when nobody is waiting?", a: "It is released to general sale. It is not saved for a passenger who books later." },
    { q: "If a passenger books in the same minute a seat is freed, do they compete for it?", a: "Yes. Booking in minute t puts them on the waitlist for a seat freed in minute t." },
    { q: "Several seats freed in the same minute: who gets them?", a: "They are handed out one at a time, each to the best passenger still waiting, so their order follows the priority rules." },
    { q: "Are the inputs sorted?", a: "No, neither array is sorted. Sort copies of both by time; the passengers' ids, not their positions, go into the answer." }
  ],
  constraints: `<p>1 ≤ <code>passengers.length</code> ≤ 10⁵ · 1 ≤ <code>id</code> ≤ 10⁹, distinct · <code>isSenior</code> ∈ {0, 1} · 0 ≤ <code>bookingTime</code> ≤ 10⁹ · 1 ≤ <code>cancellations.length</code> ≤ 10⁵ · 0 ≤ <code>cancellations[j]</code> ≤ 10⁹</p>`,
  target: `<p>With n and m up to 10⁵, scanning every waiting passenger for every seat costs up to n · m = 10¹⁰ steps, far too slow. Sorting both arrays costs O(n log n + m log m), and then each passenger enters a heap once and leaves at most once, O(log n) each, so the whole method is O((n + m) log(n + m)), a few million steps. All values fit in an int and no sums are formed.</p>`,
  handExample: {
    input: "passengers = [[8, 0, 2], [6, 1, 9], [7, 0, 2]], cancellations = [9, 1, 3]",
    answer: "[7, 6]",
    accept: ["[7, 6]", "7, 6", "7 6"],
    explain: `<p>Seats are freed at minutes 1, 3 and 9. At minute 1 nobody has booked, so that seat is released. At minute 3, passengers 8 and 7 are waiting, both non-seniors who booked in minute 2, so the smaller id, 7, gets the seat. At minute 9 the senior 6 books in the same minute and beats 8. Passenger 8 never gets a seat.</p>`
  },
  six: {
    contract: "Seats freed at given minutes go one by one to the best passenger waiting at that minute (senior, then earlier booking, then smaller id); a seat with nobody waiting is released; return the confirmed ids in order.",
    constraints: "n, m ≤ 10⁵ with times and ids up to 10⁹: O((n + m) log(n + m)); every value fits in an int.",
    example: "[[8, 0, 2], [6, 1, 9], [7, 0, 2]], seats [9, 1, 3] → minute 1 released, minute 3 → 7, minute 9 → 6, so [7, 6].",
    brute: "For each seat in time order, scan all passengers for the best one who has booked and has no seat: O(n · m) time, O(n) space.",
    bottleneck: "The scan looks at every waiting passenger again for each seat. Passengers join in booking order and leave as the best one, which is exactly what a heap supports in O(log n).",
    invariant: "When the seat freed in minute t is handed out, the heap holds exactly the passengers who booked in minute t or earlier and have no seat yet, ordered senior first, then by booking time, then by id."
  },
  hints: {
    h1: `<p>Process the story in time order. What are the events, and which passengers are "on the waitlist" at the moment a seat is freed?</p>`,
    h2: `<p>Sort the seats by minute and the passengers by booking time. Before handing out a seat freed in minute t, move every passenger with <code>bookingTime ≤ t</code> into a heap ordered by the three priority rules.</p>`,
    idea: `<p>A pointer walks the sorted passengers, and a <code>PriorityQueue&lt;int[]&gt;</code> uses <code>comparingInt(p -&gt; p[1]).reversed().thenComparingInt(p -&gt; p[2]).thenComparingInt(p -&gt; p[0])</code>. For each seat in time order: admit everyone who has booked by then; if the heap is not empty, poll and record the id; otherwise the seat is released.</p>`
  },
  steps: [
    { label: "Sort copies of both inputs", html: `<p>Clone and sort the passengers with <code>Comparator.comparingInt(p -&gt; p[2])</code> and the seat minutes with <code>Arrays.sort</code>. Each passenger row carries its id, so nothing is lost by sorting.</p>` },
    { label: "Encode the priority", html: `<p><code>Comparator.comparingInt((int[] p) -&gt; p[1]).reversed()</code> puts seniors (1) before others (0); <code>.thenComparingInt(p -&gt; p[2])</code> prefers the earlier booking, and <code>.thenComparingInt(p -&gt; p[0])</code> the smaller id. <code>reversed()</code> reverses the whole comparator built so far, so it must come right after the first key. Ids are distinct, so the order is total and the winner is always unique.</p>` },
    { label: "Admit everyone who has booked", html: `<p>For a seat freed in minute t, offer passengers from the sorted array while their booking time is at most t. The pointer never moves back, because seats are processed in time order.</p>` },
    { label: "Hand out or release the seat", html: `<p>If the heap is not empty, poll it and record the id. If it is empty, nobody is waiting and the seat is released; do not count it as a spare seat for later.</p>` },
    { label: "Return the confirmed ids", html: `<p>At most min(n, m) passengers get a seat. Fill an array of that size and return <code>Arrays.copyOf(confirmed, count)</code>.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> When the seat freed in minute t is handed out, the heap holds exactly the passengers who booked in minute t or earlier and have no seat, and <code>confirmed[0..count)</code> lists the seats handed out so far, in order.</p>
<p><b>Initialisation.</b> Before the first seat nothing is admitted and nothing is confirmed. The admission loop then offers exactly the passengers with booking time at most the first seat's minute, because in the sorted array they form a prefix.</p>
<p><b>Maintenance.</b> The comparator is a total order (seniority, then booking time, then the distinct id) that matches the rules, so the heap's root is the passenger the rules choose, and <code>poll</code> removes them from the waiting set as they get the seat. If the heap is empty, no passenger has booked by then without a seat, so the rules release the seat, and the code records nothing. The next seat's minute t′ is at least t. The passengers who booked by t′ but are not admitted yet are the next ones in the sorted array, so the admission loop offers exactly them and the invariant holds again. Seats in the same minute are handled one at a time, each taking the best passenger left, as the rules say.</p>
<p><b>Termination.</b> Every seat is processed once, in time order, so the recorded ids are the confirmations in the order the seats were handed out.</p>`,
  complexity: `<p><b>Time.</b> Cloning is O(n + m). Sorting the passenger rows with a comparator is O(n log n) and sorting the <code>int</code> minutes is O(m log m). Each passenger is offered once and polled at most once, O(log n) each, and the pointer moves n steps in total. So the total is O((n + m) log(n + m)).</p>
<p><b>Space.</b> O(n + m): the sorted copies (the passenger copy shares the row arrays, so it holds only references), the heap of at most n references and the answer.</p>`,
  traceNote: `<p>Each row is one freed seat, in time order: who joined the waitlist since the previous seat, the waitlist in priority order, and who gets the seat. Look at the two seats freed in minute 2: they are handed out one at a time, the senior first.</p>`,
  wrong: [
    {
      id: "w1", label: "Everyone on the waitlist from the start", defect: "contract",
      find: "            while (next < byBooking.length && byBooking[next][2] <= time) waiting.offer(byBooking[next++]);",
      replace: "            while (next < byBooking.length) waiting.offer(byBooking[next++]);          // booking times ignored",
      why: `<p>This admits every passenger at the first seat, so a passenger can receive a seat that was freed before they booked. With passengers [1, non-senior, minute 5] and [2, senior, minute 10] and one seat freed at minute 6, only passenger 1 is waiting, but this version gives the seat to the senior 2. The waiting set depends on time, which is why the passengers are sorted and admitted with a pointer.</p>`,
      test: { a: [[[1, 0, 5], [2, 1, 10]], [6]], e: [1] }
    },
    {
      id: "w2", label: "Leaving out a booking in the seat's minute", defect: "off-by-one",
      find: "byBooking[next][2] <= time",
      replace: "byBooking[next][2] < time",
      why: `<p>The rules say a passenger who books in minute t is waiting for a seat freed in minute t. With a strict comparison that passenger is admitted only for later seats, so a seat can be released even though someone is waiting. For passenger 7 booking in minute 3 and a seat freed in minute 3, the answer is [7], but this version returns [].</p>`,
      test: { a: [[[7, 0, 3]], [3]], e: [7] }
    },
    {
      id: "w3", label: "reversed() at the end of the comparator chain", defect: "collection-trap",
      find: "        Comparator<int[]> priority = Comparator.comparingInt((int[] p) -> p[1]).reversed()\n                .thenComparingInt(p -> p[2])\n                .thenComparingInt(p -> p[0]);",
      replace: "        Comparator<int[]> priority = Comparator.comparingInt((int[] p) -> p[1])\n                .thenComparingInt(p -> p[2])\n                .thenComparingInt(p -> p[0]).reversed();       // reverses all three keys",
      why: `<p><code>reversed()</code> reverses the entire comparator it is called on. At the end of the chain it still puts seniors first, but it also makes the <i>later</i> booking and the <i>larger</i> id win. For two non-seniors who booked in minutes 1 and 2, the seat should go to the earlier booking, passenger 1; this version picks passenger 2. Call <code>reversed()</code> right after the key it should reverse, or write that key as <code>(a, b) -&gt; Integer.compare(b[1], a[1])</code>.</p>`,
      test: { a: [[[1, 0, 1], [2, 0, 2]], [5]], e: [1] },
      stress: true
    },
    {
      id: "w4", label: "Scanning every passenger for each seat", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int[] confirmationOrder(int[][] passengers, int[] cancellations) {\n        int[] seats = cancellations.clone();\n        Arrays.sort(seats);\n        boolean[] done = new boolean[passengers.length];\n        List<Integer> out = new ArrayList<>();\n        for (int time : seats) {\n            int best = -1;\n            for (int i = 0; i < passengers.length; i++) {        // O(n) per seat\n                int[] p = passengers[i];\n                if (done[i] || p[2] > time) continue;\n                if (best == -1 || p[1] > passengers[best][1]\n                        || (p[1] == passengers[best][1] && (p[2] < passengers[best][2]\n                        || (p[2] == passengers[best][2] && p[0] < passengers[best][0])))) best = i;\n            }\n            if (best >= 0) { done[best] = true; out.add(passengers[best][0]); }\n        }\n        int[] result = new int[out.size()];\n        for (int i = 0; i < result.length; i++) result[i] = out.get(i);\n        return result;\n    }\n}\n",
      why: `<p>The rules applied literally: correct, but every seat scans all n passengers, O(n · m). When 10⁵ passengers have booked by minute 0 and 10⁵ seats follow, that is about 10¹⁰ steps and it runs out of time. The heap replaces each scan with one O(log n) poll.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Single-Threaded CPU (LeetCode 1834):</b> the same event loop, but the resource frees itself: the next "seat" appears when the current task ends, so the clock comes from the processing times instead of a list of cancellations.</p>`,
    `<p><b>Passengers leaving the waitlist:</b> if a waitlisted passenger can withdraw, <code>PriorityQueue.remove(Object)</code> costs O(n). Use lazy deletion instead: keep the withdrawn ids in a <code>HashSet</code> and discard such passengers when they reach the top of the heap.</p>`,
    `<p><b>Berth preferences:</b> if each passenger wants a lower, middle or upper berth and each cancellation frees a particular berth type, keep one heap per berth type and admit each passenger into the heap of their preference.</p>`,
    `<p><b>A live system:</b> if bookings and cancellations arrive as a stream in time order, nothing needs sorting: admit each booking into the heap as it arrives and poll at each cancellation. The heap and the comparator stay the same.</p>`
  ],
  explain: `<p>"I first pinned down the rules: seats are handed out in time order, a passenger who books in the same minute counts as waiting, several seats in one minute go out one by one, and a seat with nobody waiting is lost. So it's an event simulation. I sort a copy of the passengers by booking time and the seat minutes, and walk both with a pointer. The waiting passengers go in a heap whose comparator is the rule: seniors first, then earlier booking, then smaller id. In Java I write comparingInt on the senior flag, reversed right after it, then the two tie-breaks, because reversed at the end of the chain would reverse all three keys. For each seat I admit everyone who has booked by then, and poll the best one if the heap isn't empty. The invariant is that at each seat the heap holds exactly the passengers who've booked by then and have no seat yet. Sorting and the heap make it O of n plus m log of n plus m, with linear space. I'd test a seat before anyone books, a booking in the seat's minute, and two seats in the same minute with a tie."</p>`,
  followups: [
    { q: "How would you let a waitlisted passenger withdraw before getting a seat?", a: "Removing an arbitrary element from a PriorityQueue is O(n), so use lazy deletion: put the passenger's id in a HashSet of withdrawn ids, and when a withdrawn passenger reaches the top of the heap, poll and skip them. Each passenger is still polled at most once, so the cost stays O((n + m) log n)." },
    { q: "What if an unused seat were kept for the next passenger who books?", a: "Then bookings become events too. Merge the two sorted lists by time (with a rule for equal minutes), keep a count of spare seats, and confirm a newly booked passenger at once when a spare seat exists. The heap is only needed while seats are scarce." }
  ],
  insight: {
    trigger: "Resources free up at given times and each goes to the best candidate waiting at that moment, while candidates arrive over time.",
    technique: "Sort both event lists by time, admit candidates with a pointer, and pick the winner from a heap whose comparator is the full tie rule.",
    invariant: "When a seat is handed out in minute t, the heap holds exactly the passengers who booked by t and have no seat yet.",
    trap: "Admitting everyone at the start, using < where the rules say \"in the same minute counts\", and calling reversed() at the end of a comparator chain, which reverses every key."
  },
  related: ["P1834", "P0621", "P0502", "P0871"]
};
