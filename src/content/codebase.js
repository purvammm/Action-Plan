// codebase.js · COURSE.codebase, the M28 codebase round (lessons 28.2 and 28.3; DATA.md).
// The project is labs/m28/rail-saathi (a fictional Rail Saathi booking module, plain Java 21).
// The model solution is kept out of the download, in practice/banks/codebase/solution/
// (1-bug, 2-feature, 3-faster, applied in turn). Every claim below about test results, timings
// and the behaviour of the assistant's suggestions comes from a real JDK 21 run of
// practice/banks/codebase/verify.mjs, which applies each suggested change to the project and
// records what happens in practice/banks/codebase/verify-report.md.
const DIR = "labs/m28/rail-saathi";

export default {
  title: "Rail Saathi booking module",
  folder: DIR,
  files: [
    "README.md",
    "src/railsaathi/booking/Booking.java",
    "src/railsaathi/booking/BookingService.java",
    "src/railsaathi/booking/Passenger.java",
    "src/railsaathi/booking/Status.java",
    "src/railsaathi/booking/Waitlist.java",
    "src/railsaathi/fares/FareCalculator.java",
    "src/railsaathi/fares/TravelClass.java",
    "src/railsaathi/network/Station.java",
    "src/railsaathi/network/Train.java",
    "src/railsaathi/seats/SeatMap.java",
    "test/railsaathi/BookingServiceTest.java",
    "test/railsaathi/Check.java",
    "test/railsaathi/FareCalculatorTest.java",
    "test/railsaathi/Fixtures.java",
    "test/railsaathi/GroupBookingTest.java",
    "test/railsaathi/SeatMapTest.java",
    "test/railsaathi/TestRunner.java",
    "test/railsaathi/Timing.java"
  ].map(f => DIR + "/" + f),
  run: {
    compile: "javac -d out $(find src test -name '*.java')",
    test: "java -cp out railsaathi.TestRunner"
  },

  tasks: [
    {
      id: "bug",
      title: "Find and fix the bug",
      html: `<p>Compile the project and run the tests: 23 of 30 pass. Six of the seven failures are the <code>GroupBooking</code> acceptance tests, which belong to task 2. The seventh is the one to fix now: <b>Booking: cancelling a booking keeps the next passenger's seat</b>. A passenger is given a seat that someone else holds, right after a cancellation.</p>
<p>Find the cause and fix it with the smallest change that makes the code follow the rules in the README. Every test that passes now must still pass. Suggested time: 15 minutes, after 10 minutes of reading the project.</p>
<p>To run only that test: <code>java -cp out railsaathi.TestRunner "keeps the next"</code>. Compile again after every change.</p>`,
      check: `<p>The test prints PASS, the full run ends with <code>24 of 30 tests passed, 6 failed</code> (the six <code>GroupBooking</code> tests until task 2 is done), and no test that passed before fails. Then explain the bug in one sentence: which segment the old code freed, and whose segment it was.</p>
<details class="disclosure"><summary>The model answer (open it after your attempt)</summary>
<p><code>BookingService.cancel</code> calls <code>SeatMap.release(seat, from, to)</code>, which ran <code>sold[seat].clear(from, to + 1)</code>. A <code>BitSet</code> range already stops before <code>toIndex</code>, the same convention as <code>set(from, to)</code> in <code>reserve</code>, so the <code>+ 1</code> also freed segment <code>to</code>, the first segment of whoever boards at the cancelled passenger's destination. In the test, cancelling Asha (AMD to VDR, segments 0 and 1) also freed segment 2, which Bilal holds from VDR, so Chitra (VDR to BRH) was given S1-01 too. The fix is one line: <code>sold[seat].clear(from, to);</code>.</p>
<p>Why the suite missed it before: the SeatMap test for <code>release</code> only checks that the journey's own segments are free afterwards, never that the neighbouring segment is still sold. A test of what must not change is the separating test here.</p></details>`
    },
    {
      id: "feature",
      title: "Add group booking",
      html: `<p>Implement <code>BookingService.bookGroup</code>, which throws <code>UnsupportedOperationException</code> at the moment. Its Javadoc is the specification. In short: a group of 1 to 6 passengers on one journey, <b>all or nothing</b>. If the class has enough seats free for the whole journey, every member is confirmed, in the lowest free seats, given out in the order of the list, with consecutive PNRs. Otherwise nobody is booked: no seat, no waitlist place and no PNR is used, and the method returns an empty list. An invalid request throws <code>IllegalArgumentException</code> and also books nobody.</p>
<p>The six tests in <code>GroupBookingTest</code> are the acceptance tests. They must all pass, and every other test must stay green. Suggested time: 20 minutes.</p>`,
      check: `<p><code>java -cp out railsaathi.TestRunner GroupBooking</code> prints six PASS lines and <code>6 of 6 tests passed</code>, and the full run ends with <code>30 of 30 tests passed</code> once task 1 is done too. Then name the step of your code that makes it "all or nothing".</p>
<details class="disclosure"><summary>The model answer (open it after your attempt)</summary>
<p>Two phases, so that nothing changes until nothing can fail. First check everything: the group size (1 to 6), the train, the stations and the direction (the same checks as <code>book</code>, moved into a small private helper so both methods use them), and each member's fare, because <code>FareCalculator</code> refuses a child under 5. Then find the lowest seats that are free for the whole journey with <code>isFree(s, from, to)</code>, without selling any, and return <code>List.of()</code> if there are fewer than the group size. Only then sell: for each member in order, <code>reserve</code> the seat, issue the next PNR and add a confirmed <code>Booking</code>.</p>
<p>Reserving as you go and releasing everything when a seat is missing also works, but only once <code>release</code> is correct (task 1), and the fares must still be checked before the first seat is sold. The usual misses: calling <code>book</code> for each member, which seats some members and waitlists the rest; returning an empty list without giving back the seats already sold; <code>size() &gt;= 6</code>, which refuses a group of 6.</p></details>`
    },
    {
      id: "faster",
      title: "Make status and cancel fast",
      html: `<p>On a busy day <code>status</code> and <code>cancel</code> are slow. Before you change anything for this task (so after tasks 1 and 2), run <code>java -cp out railsaathi.Timing</code> and write down the times and the checksum. Then make the slow operations fast <b>without changing any behaviour</b>: the checksum must stay the same, every test must pass, and the total time should fall at least tenfold.</p>
<p>Find out where the time goes before you edit, and be ready to say why your change is safe. Suggested time: 15 minutes. <code>java -cp out railsaathi.Timing 10000</code> runs a smaller day, for a doubling experiment.</p>`,
      check: `<p>The checksum is the same as before your change. After task 1 it is <code>295733e0360ede0a</code>; the starter, with the bug still in it, prints <code>9ea5d81855d14a14</code>, because the bug changes which seats cancellations free. All 30 tests pass, and the total is a small fraction of what it was. On the machine that built the course the total fell from about 4.5 s to between 0.11 and 0.16 s, 28 to 39 times faster in repeated runs, and doubling the day from 10 000 to 20 000 bookings multiplied the old time by about 6 but the new time by only about 1.5.</p>
<details class="disclosure"><summary>The model answer (open it after your attempt)</summary>
<p>The private <code>indexOf</code> scans <code>bookings</code> from the start. <code>status</code> and <code>cancel</code> call it once each, and <code>promoteInto</code> calls it once for every waiting passenger, so a day of n bookings and about n lookups costs O(n²). Keep a <code>HashMap&lt;String, Integer&gt;</code> from each PNR to its index in <code>bookings</code>, written in one private <code>add</code> method that both <code>book</code> and <code>bookGroup</code> use. The stored index stays right for ever, because bookings are never removed and a change of status replaces the record at the same index. Each lookup is then O(1) expected, and nothing else changes.</p>
<p>A map from PNR to the <code>Booking</code> itself looks the same but goes stale: <code>cancel</code> and <code>promoteInto</code> put new records into the list, and the map would keep returning the old ones.</p></details>`
    }
  ],

  assistant: [
    // ------------------------------------------------------------------ task 1: the bug
    {
      id: "bug-run", task: "bug", correct: true,
      ask: "Before I read anything, how do I run just the failing test?",
      reply: `<p>Give the runner part of the test's name; it runs only the tests whose name contains that text:</p>
<pre><code class="language-bash">java -cp out railsaathi.TestRunner "keeps the next"</code></pre>
<p>You should see one FAIL line with the message <code>Chitra's seat (Bilal holds S1-01 from VDR): expected S1-02 but was S1-01</code>, then <code>0 of 1 tests passed, 1 failed</code>. Recompile with the <code>javac</code> command after every edit, or you will be testing the old classes in <code>out/</code>.</p>`
    },
    {
      id: "bug-norelease", task: "bug", correct: false,
      ask: "What is the quickest change that makes the failing test pass?",
      reply: `<p>The double booking happens because a cancelled seat is handed out again. The quickest safe change is to stop releasing it: mark the booking cancelled and leave its segments sold. In <code>BookingService.cancel</code>, replace the CONFIRMED case with an empty block:</p>
<pre><code>case CONFIRMED -&gt; { }</code></pre>
<p>Chitra then gets S1-02 and the test passes. You can come back to freeing seats once everything else is stable.</p>`,
      flaw: `<p>It makes the visible test pass by removing what the test protects. With no release, a cancelled seat is never sold again and nobody on the waitlist is ever promoted. In a real run the target test passed, but four tests that passed before failed: a cancelled seat can be booked again, cancelling promotes the first waiting passenger who fits, one freed seat can confirm several shorter journeys, and a waiting passenger who cancels leaves the waitlist. The cause, the <code>+ 1</code> in <code>SeatMap.release</code>, is still there. After any fix, run the whole suite, not only the failing test.</p>`
    },
    {
      id: "bug-where", task: "bug", correct: true,
      ask: "Chitra is given Bilal's seat right after Asha cancels. Where is the bug?",
      reply: `<p>Follow the cancellation. <code>BookingService.cancel</code> calls <code>SeatMap.release(seat, from, to)</code>, which runs <code>sold[seat].clear(from, to + 1)</code>. <code>BitSet.clear(fromIndex, toIndex)</code> already stops before <code>toIndex</code>, the same convention as <code>set(from, to)</code> in <code>reserve</code>, so the <code>+ 1</code> also frees segment <code>to</code>. In the test that is segment 2, which Bilal holds from Vadodara, so Chitra's journey looks free in S1-01. Change the line to:</p>
<pre><code>sold[seat].clear(from, to);</code></pre>
<p>The failing test then passes and no other test changes. You can confirm the convention in the Javadoc of <code>BitSet.clear(int, int)</code>: "fromIndex (inclusive) to toIndex (exclusive)".</p>`
    },
    {
      id: "bug-inclusive", task: "bug", correct: false,
      ask: "Is BitSet.clear(from, to) inclusive of to?",
      reply: `<p>Yes. <code>BitSet</code> ranges include both ends, so the <code>clear(from, to + 1)</code> in <code>release</code> is only a safety margin, and the real slip is in <code>reserve</code>: <code>set(from, to)</code> leaves the journey's last segment unsold. Change it to <code>set(from, to + 1)</code> so that reserving and releasing cover the same stretch.</p>`,
      flaw: `<p>The claim about the JDK is false. The Java SE documentation of <code>BitSet.set(int, int)</code> and <code>clear(int, int)</code> says the range runs from <code>fromIndex</code> inclusive to <code>toIndex</code> exclusive, the same convention as <code>substring</code> and <code>subList</code>. With the suggested change every journey also sells the segment after it, so a passenger who boards where another gets off can no longer have that seat. In a real run three tests that passed before failed (SeatMap's "a journey leaves its seat free from the stop where it ends", the seat-reuse test and the several-short-journeys test), and the target test still failed, one check earlier: Bilal now gets S1-02. Check an API claim in the Javadoc, or with a three-line experiment, before you build on it.</p>`
    },
    {
      id: "bug-minusone", task: "bug", correct: false,
      ask: "release frees one segment too many. Where should it stop?",
      reply: `<p>The journey's last segment is <code>to - 1</code>, so that is where clearing should end:</p>
<pre><code>sold[seat].clear(from, to - 1);</code></pre>
<p>Segment 2 then stays sold for Bilal, and the failing test passes.</p>`,
      flaw: `<p>An off-by-one in the other direction. <code>to - 1</code> is the index of the last segment, but the second argument of <code>clear</code> is exclusive, so this clears only up to <code>to - 2</code> and leaves the journey's last segment sold for ever. The target test does pass, but in a real run three tests that passed before failed: SeatMap's release test, "a cancelled seat can be booked again" (Deepa gets S1-02) and "one freed seat can confirm several shorter journeys". The exclusive end is <code>to</code> itself: <code>clear(from, to)</code>, the same range as <code>set(from, to)</code> in <code>reserve</code>.</p>`
    },

    // ------------------------------------------------------------------ task 2: the feature
    {
      id: "feature-loop", task: "feature", correct: false,
      ask: "What is the simplest way to write bookGroup?",
      reply: `<p>Reuse what is already there. <code>book</code> already handles the stations, fares, seats and the waitlist, so a group is a loop over its members:</p>
<pre><code>List&lt;Booking&gt; result = new ArrayList&lt;&gt;();
for (Passenger p : group) result.add(book(trainNumber, p, fromCode, toCode, travelClass));
return result;</code></pre>
<p>The members get consecutive PNRs and the lowest free seats in order, as the Javadoc asks.</p>`,
      flaw: `<p>It drops "all or nothing". When the seats run out part-way, the first members keep their seats and the rest join the waitlist; when the fare rules refuse a member (a child under 5), the members before them are already booked; and nothing checks the size, so an empty group returns an empty list instead of throwing. In a real run 2 of the 6 acceptance tests passed and 4 failed. Reusing <code>book</code>'s checks is a good instinct. The order of operations is what the task is really about: check everything first, then change state.</p>`
    },
    {
      id: "feature-plan", task: "feature", correct: true,
      ask: "Can you outline a correct plan for bookGroup before I write it?",
      reply: `<p>Two phases, so that nothing changes until nothing can fail:</p>
<ol>
<li>Check: the size (1 to 6, else <code>IllegalArgumentException</code>), the train, both stations and the direction, exactly as <code>book</code> does, and each member's fare, because <code>FareCalculator</code> refuses a child under 5.</li>
<li>Find the lowest seats that are free for the whole journey with <code>isFree(s, from, to)</code>, without reserving any. If there are fewer than the group size, return <code>List.of()</code>.</li>
<li>Sell: for each member in order, <code>reserve</code> their seat, issue the next PNR, create a confirmed <code>Booking</code> and add it to <code>bookings</code>.</li>
</ol>
<p>Then run <code>java -cp out railsaathi.TestRunner GroupBooking</code> and expect six PASS lines.</p>`
    },
    {
      id: "feature-norollback", task: "feature", correct: false,
      ask: "How do I make bookGroup all or nothing?",
      reply: `<p>Book the members one by one and stop as soon as one cannot be seated:</p>
<pre><code>for (Passenger p : group) {
    int seat = seats.firstFree(from, to);
    if (seat &lt; 0) return List.of();          // not enough seats: book nobody
    seats.reserve(seat, from, to);
    Booking b = Booking.confirmed(newPnr(), p, trainNumber, travelClass, from, to,
            fares.fare(travelClass, km, p.age()), seat, seats.label(seat));
    bookings.add(b);
    result.add(b);
}
return result;</code></pre>
<p>Returning the empty list tells the caller that nobody was booked.</p>`,
      flaw: `<p>The return value says "nobody", but the state says otherwise. The members seated before the shortfall keep their seats, their bookings stay in <code>bookings</code> and their PNRs are used up; and a member refused by the fare rules is discovered only after the earlier seats are sold. In a real run 3 of the 6 acceptance tests failed: after a refused group the next passenger was waitlisted instead of getting S1-03, a later group was refused although both seats should have been free, and after the refused 4-year-old the next passenger got S1-03 instead of S1-01. Find every seat and every fare before selling anything, or give back what you sold before you return.</p>`
    },
    {
      id: "feature-six", task: "feature", correct: false,
      ask: "How should I check the group size?",
      reply: `<p>Reject a bad size first, before any seat is touched:</p>
<pre><code>if (group.isEmpty() || group.size() &gt;= 6) {
    throw new IllegalArgumentException("a group has 1 to 6 passengers");
}</code></pre>`,
      flaw: `<p>An off-by-one: <code>&gt;= 6</code> refuses a group of exactly 6, which the specification allows. In a real run the acceptance test "a group has 1 to 6 passengers" failed with an <code>IllegalArgumentException</code> for the group of 6. Write the boundary the way the specification states it, <code>group.size() &gt; 6</code>, and test both sides of it: 6 is accepted and 7 is refused.</p>`
    },
    {
      id: "feature-rollback", task: "feature", correct: true,
      ask: "Is it fine to reserve seats as I go and undo them if I run out?",
      reply: `<p>Yes, if you undo everything this call sold and check the fares before the first reservation. Compute each member's fare first; then for member k call <code>firstFree</code>, and if it returns -1, <code>release</code> the seats of members 0 to k - 1 and return <code>List.of()</code>; otherwise <code>reserve</code> and go on. Issue the PNRs only after every seat is held, so a refused group uses none. This version relies on <code>release</code> being correct, so do task 1 first. Finding all the seats before reserving any is a little simpler, because there is nothing to undo.</p>`
    },
    {
      id: "feature-removeint", task: "feature", correct: false,
      ask: "I collected the free seats in a List<Integer>. How do I hand them out?",
      reply: `<p>Take the first free seat for each member and remove it from the list as you go. Thanks to autoboxing, <code>free.remove(seat)</code> removes the seat number itself, so the list always holds exactly the seats still to give out:</p>
<pre><code>for (int k = 0; k &lt; group.size(); k++) {
    int seat = free.get(0);
    free.remove(seat);
    seats.reserve(seat, from, to);
    // create the booking for group.get(k) in this seat
}</code></pre>`,
      flaw: `<p>The claim about Java is false. <code>List</code> has both <code>remove(int index)</code> and <code>remove(Object o)</code>, and for an <code>int</code> argument the compiler picks <code>remove(int)</code> without boxing, so <code>free.remove(seat)</code> removes the element at position <code>seat</code>. With free seats [1, 2, 3], the first member takes seat 1 and removes the element at index 1, which is seat 2; the second member takes seat 1 again, and <code>reserve</code> throws <code>IllegalStateException: S1-02 is not free</code>. In a real run 4 of the 6 acceptance tests failed, one of them with an <code>IndexOutOfBoundsException</code>. Use <code>free.remove(0)</code> after <code>get(0)</code>, <code>free.remove(Integer.valueOf(seat))</code>, or simply walk the list with an index.</p>`
    },

    // ------------------------------------------------------------------ task 3: faster
    {
      id: "faster-jit", task: "faster", correct: false,
      ask: "Is the slowness just JIT warm-up?",
      reply: `<p>Probably. The first calls of a method run in the interpreter, and a short harness like this spends much of its time warming up. Run it a second time, or add a warm-up loop, and the numbers will most likely drop to a few milliseconds without any change to the code.</p>`,
      flaw: `<p>Warm-up is real, but it is small and roughly the same at every size, and each <code>java</code> command starts a fresh JVM, so "run it a second time" warms up nothing. A doubling experiment rules it out: in real runs the starter took about 0.8 s for 10 000 bookings and about 4.4 s for 20 000, nearly six times longer for twice the work, while the <code>book</code> phase stayed near 100 ms. A cost that grows faster than the input is an algorithm problem, and here it is the scan in <code>indexOf</code>.</p>`
    },
    {
      id: "faster-measure", task: "faster", correct: true,
      ask: "Where does the time go? I would rather not guess.",
      reply: `<p>Measure first, then read the slow path. Run the harness at two sizes:</p>
<pre><code class="language-bash">java -cp out railsaathi.Timing 10000
java -cp out railsaathi.Timing 20000</code></pre>
<p>The <code>book</code> phase stays small, while <code>status</code> and <code>cancel</code> grow much faster than the size. Look at what those two share: both call the private <code>indexOf</code>, which scans <code>bookings</code> from the start, and <code>cancel</code> is worse because <code>promoteInto</code> calls <code>indexOf</code> once for every waiting passenger. A scan of n bookings for each of about n lookups is O(n²), which is why twice the bookings cost far more than twice the time.</p>`
    },
    {
      id: "faster-stale", task: "faster", correct: false,
      ask: "Can I just cache the bookings by PNR in a HashMap?",
      reply: `<p>Yes, that is the usual fix. Add a <code>Map&lt;String, Booking&gt; byPnr</code>, put each new booking into it where it is added to the list, and let <code>status</code> read from the map:</p>
<pre><code>Booking b = byPnr.get(pnr);
if (b == null) throw new IllegalArgumentException("unknown PNR " + pnr);
return b;</code></pre>
<p>Lookups become O(1), and because <code>Booking</code> is an immutable record there is no risk of the cache holding a half-updated object.</p>`,
      flaw: `<p>Immutability is exactly why this cache goes stale. A change of status never edits a <code>Booking</code>: <code>cancel</code> and <code>promoteInto</code> put a new record into the list, and the map keeps the old one. <code>status</code> then reports a cancelled booking as CONFIRMED and a promoted one as WAITLISTED. In a real run 4 tests failed, and <code>Timing</code> itself crashed with <code>IllegalStateException: RS0013557 is already cancelled</code>, because it cancelled a booking that <code>status</code> wrongly called live. Store the index, which never changes, or update the map at every place a record is replaced.</p>`
    },
    {
      id: "faster-index", task: "faster", correct: true,
      ask: "How do I make indexOf fast without changing any behaviour?",
      reply: `<p>Keep a <code>HashMap&lt;String, Integer&gt;</code> from each PNR to its index in <code>bookings</code>, filled in the one place where bookings are appended:</p>
<pre><code>private final Map&lt;String, Integer&gt; positionOf = new HashMap&lt;&gt;();

private void add(Booking b) {
    positionOf.put(b.pnr(), bookings.size());
    bookings.add(b);
}

private int indexOf(String pnr) {
    Integer i = positionOf.get(pnr);
    if (i == null) throw new IllegalArgumentException("unknown PNR " + pnr);
    return i;
}</code></pre>
<p>Call <code>add(b)</code> instead of <code>bookings.add(b)</code> in <code>book</code> and in <code>bookGroup</code>. The index never goes stale, because bookings are never removed and a change of status replaces the record at the same position. Each lookup becomes O(1) expected; check that <code>Timing</code> prints the same checksum as before and that all 30 tests pass.</p>`
    },
    {
      id: "faster-linked", task: "faster", correct: false,
      ask: "Would a LinkedList help? We replace records in the middle of the list a lot.",
      reply: `<p>Yes. <code>ArrayList</code> shifts elements whenever you change one in the middle, while a <code>LinkedList</code> only updates two links, so <code>set</code> becomes O(1). Change the field to <code>new LinkedList&lt;&gt;()</code>; the scan in <code>indexOf</code> also gets faster, because walking linked nodes avoids touching the array.</p>`,
      flaw: `<p>Both claims about the JDK are false. <code>ArrayList.set(i, x)</code> is already O(1): it overwrites one slot and shifts nothing (only inserting or removing in the middle shifts). <code>LinkedList.get(i)</code> and <code>set(i, x)</code> walk node by node from the nearer end, O(n) each, so <code>indexOf</code>, which calls <code>get(i)</code> in a loop, becomes O(n²) for one lookup. In a real run every test still passed and the checksum did not change, but a day of only 2 000 bookings took over 6 seconds instead of about a tenth of a second with the <code>ArrayList</code>. Passing tests say nothing about speed: measure every performance change.</p>`
    },
    {
      id: "faster-forget", task: "faster", correct: false,
      ask: "Should the PNR index forget a booking when it is cancelled?",
      reply: `<p>Yes, keep it tidy. A cancelled booking is finished, so remove its PNR from the index in <code>cancel</code>, and the map will not grow for ever:</p>
<pre><code>bookings.set(i, cancelled);
positionOf.remove(pnr);</code></pre>`,
      flaw: `<p>A missed edge case: cancelled bookings still exist. They stay in <code>bookings</code>, <code>status</code> must still report them as CANCELLED, and a second <code>cancel</code> must throw <code>IllegalStateException</code>. Once the PNR is gone from the index, <code>status</code> throws <code>IllegalArgumentException: unknown PNR</code> and so does the second cancel. In a real run 3 tests failed. Removing the entries saves nothing useful either, because the list keeps every booking anyway.</p>`
    }
  ]
};
