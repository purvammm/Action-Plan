// Lesson 27.2 · Iterators and streams. Outputs recorded with Java 21.0.13 from the files in
// practice/examples/m27-l2/. JDK facts checked against the JDK 21 source: Iterator.remove's default
// throws UnsupportedOperationException; ArrayList iterators are fail-fast "on a best-effort basis";
// CopyOnWriteArrayList iterators are snapshots without remove; ConcurrentHashMap (class comment and
// putVal): retrievals do not lock, the first node of an empty bin is inserted with a CAS and other
// updates lock the bin's first node, iterators are weakly consistent, nulls are rejected,
// computeIfAbsent and merge are atomic, and size() is only an estimate under concurrent updates.
const box = (x, y, label, cls = "c-box", w = 180, h = 34) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/><text class="t" x="${x + w / 2}" y="${y + h / 2 + 5}" text-anchor="middle">${label}</text>`;

// Diagram 1: the two states of a lookahead buffer.
const bufferSvg = `<svg viewBox="0 0 600 248" xmlns="http://www.w3.org/2000/svg">
${box(20, 70, "nothing buffered", "c-box", 200, 44)}${box(380, 70, "buffered: ahead = x", "c-hl", 200, 44)}
<path class="ar" d="M 222 82 L 376 82"/><text class="t-s" x="300" y="54" text-anchor="middle">hasNext() reads the source until</text><text class="t-s" x="300" y="70" text-anchor="middle">an item passes the test</text>
<path class="ar" d="M 376 104 L 224 104"/><text class="t-s" x="300" y="126" text-anchor="middle">next() hands x over and forgets it</text>
<path class="ar" d="M 530 68 C 560 20 600 60 580 70"/><text class="t-s" x="590" y="22" text-anchor="end">hasNext() again: reads nothing</text>
<path class="ar" d="M 70 116 C 40 170 0 140 22 112"/><text class="t-s" x="20" y="170">source empty: hasNext() is false</text>
<text class="t-s" x="20" y="198">Each source item is read once. next() calls hasNext() first, so it works even</text>
<text class="t-s" x="20" y="216">when the caller never asked. A boolean flag, not ahead == null, records whether</text>
<text class="t-s" x="20" y="234">something is buffered, because the source may hold nulls.</text>
</svg>`;

// Diagram 2: the stack of iterators of a nested-list iterator.
const nestedSvg = `<svg viewBox="0 0 600 252" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="10" y="20">groups = [[12951, []], [], 22209, [[19019, 12925]]], while next() returns 19019</text>
${box(10, 40, "[19019, 12925]: read 1 of 2", "c-hl", 300)}${box(10, 84, "[[19019, 12925]]: read 1 of 1", "c-box", 300)}
${box(10, 128, "outer list: read 4 of 4", "c-box", 300)}
<text class="t-s" x="320" y="62">top: the innermost list</text><text class="t-s" x="320" y="106">the list that contains it</text><text class="t-s" x="320" y="150">bottom: the whole input</text>
<text class="t-s" x="10" y="188">One iterator per list we are inside, innermost on top. advance() pops finished</text>
<text class="t-s" x="10" y="206">iterators, pushes a new one for each nested list and stops at the first integer.</text>
<text class="t-s" x="10" y="224">Empty lists such as [] are pushed and popped without producing anything,</text>
<text class="t-s" x="10" y="242">so hasNext() stays honest.</text>
</svg>`;

export default {
  id: "m27-l2",
  minutes: 60,
  label: "High priority",
  prereqs: ["m27-l1", "m15-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>An iterator hands out a sequence one element at a time, when asked, instead of building the whole sequence first. Designing one means choosing the smallest state that can produce the next element, doing the searching inside <code>hasNext()</code>, and remembering what it found so that asking twice skips nothing. Data streams that arrive while questions are being asked use the same idea: keep a small summary and update it per element. And when an interviewer asks you to make such a class safe for several threads, there is a short, honest answer.</p>`,
  analogy: {
    text: `<p>A station announcer reads departures off a printer roll. She cannot see the next line without pulling the paper out, and pulled paper cannot go back in. So when a colleague asks "what is next?", she pulls one line, answers, and pins it on the board until it is really announced. When the roll holds lines she must skip (cancelled trains), she pulls until she finds one worth pinning. The pinned line is the iterator's buffer.</p>`,
    limit: `<p>The board could hold many pinned lines, while a lookahead iterator keeps exactly one; and a nested-list iterator is more like an announcer working through rolls inside rolls, keeping a finger in each one, which is the stack of iterators in the second diagram.</p>`
  },
  how: `<p><b>The iterator contract.</b> Java's <code>Iterator&lt;T&gt;</code> has <code>hasNext()</code> and <code>next()</code>, and an optional <code>remove()</code> whose default implementation throws <code>UnsupportedOperationException</code> (JDK 21 source). <code>hasNext()</code> is true exactly when <code>next()</code> will return an element, and calling it any number of times must not change what <code>next()</code> returns. <code>next()</code> returns the next element, or throws <code>NoSuchElementException</code> when there is none, and it must work even if the caller never called <code>hasNext()</code>. Anything <code>Iterable</code> works in a for-each loop. The iterators of <code>ArrayList</code> and <code>HashMap</code> are fail-fast: changing the collection during iteration, except through the iterator, makes them throw <code>ConcurrentModificationException</code>, but only "on a best-effort basis", as the documentation says. <code>RemoveWhileIterating.java</code> shows both sides: removing the middle of three trains inside a for-each throws nothing and silently skips the last train, while removing the first throws.</p>
<p><b>The lookahead buffer.</b> Many iterator problems are one pattern: an iterator wraps another and must sometimes read ahead, to skip items, to peek, or to look into nested lists. Keep two fields, the item read ahead and a <code>boolean</code> that says whether one is buffered. <code>hasNext()</code> reads from the source only while nothing is buffered; <code>next()</code> calls <code>hasNext()</code>, hands the buffered item over and clears the flag (first diagram). The invariant: the flag is true exactly when the buffer holds the next item to return, and the source has produced exactly the items already returned, the ones skipped, and the buffered one. Use a flag rather than <code>ahead == null</code>, because a source may contain <code>null</code>. <code>DepartureStream.java</code> filters cancelled trains this way and counts the source reads: two calls of <code>hasNext()</code> read one item, and each <code>next()</code> reads only what it needs.</p>
<p><b>The peeking iterator (the warm-up, LeetCode 284).</b> <code>peek()</code> is a lookahead with no filter: it must show the next element without consuming it, through a plain <code>Iterator</code> that cannot show anything without consuming. Before you code it, decide for each of <code>peek</code>, <code>next</code> and <code>hasNext</code> what it must check first.</p>
<p><b>The nested list iterator (LeetCode 341).</b> A list whose items are integers or further lists must come out as a flat sequence of integers, lazily. Keep a stack of iterators, one per list you are inside, innermost on top (second diagram). A private <code>advance()</code> loops while no integer is pending: pop the top iterator if it is finished; otherwise take its next item, and either keep it (an integer) or push an iterator over it (a list). <code>hasNext()</code> calls <code>advance()</code> and reports whether an integer is pending, which is what makes it honest for inputs such as <code>[[], [[]]]</code>, which contain no integer at all. Flattening everything into a list in the constructor is simpler and correct, but costs O(total) time and memory before the first <code>next()</code> and cannot handle a huge or endless input; say so if you choose it.</p>
<p><b>The BST iterator, revisited (LeetCode 173).</b> Lesson 15.2's iterator keeps the left spine of the part of the tree not yet returned on a stack, so the top is always the next key. As an iterator design it shows the general trade: a recursive traversal keeps its state on the call stack and cannot pause between elements, so an iterator must keep that stack itself. Memory O(h), <code>next()</code> O(1) amortised, and <code>peek()</code> is free: it is <code>stack.peek()</code>.</p>
<p><b>Streams.</b> A data stream delivers elements one at a time with queries in between, and the design rule is the same as for iterators: a small summary with an invariant, updated per element. The kth largest so far is a min-heap of size k (703); the running median is two heaps (295); the average of the last k is an <code>ArrayDeque</code> plus a running sum; the product of the last k is lesson 27.1's prefix list. Java's <code>java.util.stream</code> is related but different: a pipeline such as <code>list.stream().filter(...).map(...)</code> does nothing until a terminal operation such as <code>toList()</code> or <code>findFirst()</code> pulls elements through it, one at a time, much like nested iterators.</p>
<p><b>"Make it thread-safe": the short answer.</b> Start from the invariants: any operation that reads or changes more than one field, or reads then writes, must happen as one step. Then choose the simplest tool that does that.</p>
<ul>
<li><b><code>synchronized</code> on every public method.</b> One lock per object; correct and easy to review; threads take turns, so throughput is one call at a time. For an LRU or LFU cache this is the honest first answer, because even <code>get</code> changes the order.</li>
<li><b><code>ConcurrentHashMap</code></b> when the state is a map. In the JDK 21 source, reads do not lock, inserting into an empty bin is a single compare-and-set, and other updates lock only the first node of one bin, so threads working on different keys rarely wait. Use its atomic compound operations, <code>putIfAbsent</code>, <code>computeIfAbsent</code> and <code>merge</code>, never a <code>get</code> followed by a <code>put</code>. It rejects <code>null</code> keys and values, its iterators are weakly consistent (they never throw <code>ConcurrentModificationException</code> and may or may not show concurrent changes), and its documentation says <code>size()</code> under concurrent updates is useful for monitoring, not for program control.</li>
<li><b>Explicit locks</b> from <code>java.util.concurrent.locks</code>: <code>ReentrantLock</code> when you need <code>tryLock</code> with a timeout or fairness, and <code>ReentrantReadWriteLock</code> when reads are frequent and truly read-only, which rules out an LRU cache whose reads reorder it.</li>
</ul>
<p>Two remarks complete the answer. An iterator is meant for one thread, and <code>hasNext()</code> followed by <code>next()</code> is itself a check-then-act, so a shared consumer needs one atomic <code>poll()</code> instead. And for real depth, the Java memory model, thread pools and testing concurrent code, point to the Spring Boot course, which covers concurrency properly. <code>CheckThenAct.java</code> forces the classic race: two passengers both see seat 12 free on a plain <code>HashMap</code>, both are told they booked it, and the seat ends up with the one who wrote last; with a <code>synchronized</code> method or <code>putIfAbsent</code>, exactly one of eight passengers succeeds.</p>`,
  diagrams: [
    { id: "lookahead", title: "A lookahead buffer has two states",
      alt: "Two states: nothing buffered, and buffered with ahead = x. hasNext() moves from nothing buffered to buffered by reading the source until an item passes the test; calling hasNext() again in the buffered state reads nothing. next() hands x over and returns to nothing buffered. When the source is empty and nothing is buffered, hasNext() is false. Each source item is read once; next() calls hasNext() first, so it works even when the caller never asked; a boolean flag, not ahead == null, records the state because the source may hold nulls.",
      svg: bufferSvg },
    { id: "nested-stack", title: "A nested-list iterator keeps one iterator per level",
      alt: "The input groups = [[12951, []], [], 22209, [[19019, 12925]]] at the moment next() returns 19019. The stack holds three iterators: on top the iterator over [19019, 12925], the innermost list, which has read 1 of its 2 items; below it the iterator over [[19019, 12925]], the list that contains it, which has read 1 of 1; at the bottom the outer list, which has read 4 of its 4 items. advance() pops finished iterators, pushes a new one for each nested list and stops at the first integer, so empty lists are pushed and popped without producing anything and hasNext() stays honest.",
      svg: nestedSvg }
  ],
  example: {
    title: "A departure feed that skips cancelled trains, and a race on seat 12",
    tabs: [
      { label: "DepartureStream.java", file: "practice/examples/m27-l2/DepartureStream.java",
        output: "hasNext: true true, source reads 1\nnext: 12951, source reads 1\nnext: 22209, source reads 3\nnext: 19019, source reads 5\nhasNext: false, source reads 5\nnext after the end: NoSuchElementException\nflattened: [12951, 22209, 19019, 12925]\nonly empty lists, hasNext: false\n" },
      { label: "CheckThenAct.java", file: "practice/examples/m27-l2/CheckThenAct.java",
        output: "[Ravi: booked seat 12, Asha: booked seat 12], but seat 12 belongs to Asha\nsuccessful bookings: synchronized 1, putIfAbsent 1\nmerge: 400000, LongAdder: 400000\nConcurrentHashMap.put(13, null): NullPointerException\n" }
    ],
    note: `<p>Run them with <code>java --source 21 DepartureStream.java</code> and <code>java --source 21 CheckThenAct.java</code>. Rail Saathi's departure feed lists five trains, two of them cancelled; the filtering iterator reads the feed only as far as each answer needs, and asking <code>hasNext()</code> twice reads nothing new. The flattening iterator walks platform groups that contain sub-groups and empty groups. In <code>CheckThenAct</code> two latches force the bad interleaving on every run (Asha checks, Ravi checks and books, Asha books), so the output is the same each time; the fixed versions are run with eight threads, and only the count of successful bookings is printed, because which thread wins varies. The counters show that atomic <code>merge</code> and <code>LongAdder</code> updates from four threads lose nothing.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>What does the first <code>println</code> print, and does anything throw?</p><pre><code>List&lt;String&gt; trains = new ArrayList&lt;&gt;(List.of("12951", "12009", "22209"));
for (String t : trains) if (t.equals("12009")) trains.remove(t);
System.out.println(trains);</code></pre>`,
      answer: "[12951, 22209]", accept: ["[12951, 22209]", "12951, 22209", "[12951,22209]", "[12951, 22209] and nothing throws"],
      explain: `<p>Removing 12009 shrinks the list to two elements while the iterator's cursor stands at 2, so <code>hasNext()</code> (cursor != size) is false and the loop ends without calling <code>next()</code>, the method that checks for changes. It prints [12951, 22209], no exception, and 22209 was never visited. Removing 12951 instead throws <code>ConcurrentModificationException</code> at the next <code>next()</code>. <code>RemoveWhileIterating.java</code> prints both, then the safe way, <code>removeIf</code>.</p>` },
    { type: "choose", q: `<p>The nested list iterator must skip empty lists such as <code>[]</code> and <code>[[]]</code>. Where should that work happen?</p>`,
      options: [
        { t: "In hasNext(), which advances until an integer is ready or nothing is left", ok: true, why: "Then hasNext() is true exactly when next() can return an integer, even for inputs made only of empty lists, and next() can rely on it." },
        { t: "In next(), which skips empty lists before returning", ok: false, why: "hasNext() would still answer true while only empty lists remain, and next() would then have nothing to return (P0341#w1)." },
        { t: "In the constructor, by removing every empty list first", ok: false, why: "The input may be read-only, and removing empty lists recursively costs a full pass over the input before the first element, which the lazy design avoids." },
        { t: "Nowhere: empty lists produce nothing anyway", ok: false, why: "They produce nothing, but hasNext() must know that: [[], [[]]] contains no integer although no list is used up yet." }
      ] },
    { type: "write", q: `<p>The interviewer asks: "Your LRU cache works. How would you make it thread-safe?" Write the answer you would give in four or five sentences.</p>`,
      answer: `<p>"The cache keeps two structures that must agree, the map and the list, and even get changes the list, so every public method has to run as one atomic step. The simplest correct answer is to make get and put synchronized, or to hold one ReentrantLock in both; a read-write lock doesn't help, because reads also write the order. That gives one call at a time, which is fine for a small cache. If it became a bottleneck, I'd split the keys by hash into several independently locked caches and accept an approximate global LRU order, or use a library cache such as Caffeine. A ConcurrentHashMap alone isn't enough here, because the order lives outside the map; the details of the memory model and thread pools are a topic for the Spring Boot course."</p>`,
      explain: `<p>Check your answer for four things: the shared state and the invariant that spans it (map and list agree); why reads are writes here (get reorders); one concrete, correct tool (<code>synchronized</code> or one lock), with its cost; and one way to scale, with its trade-off. An answer that only says "use ConcurrentHashMap" misses that the list is shared state too.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m27-l2/RemoveWhileIterating.java", run: true, output: "[12951, 22209]\nConcurrentModificationException\n[12009, 22209]\n" }
  ],
  mistakes: [
    { mistake: `<p>A <code>hasNext()</code> that reads further every time it is called.</p>`,
      fix: `<p>Calling it twice then skips elements: on <code>[[1, 2], 3]</code>, with <code>hasNext()</code> called twice before each <code>next()</code>, P0341#w2 returns only [2]. Read ahead only while nothing is buffered, so repeated calls change nothing.</p>` },
    { mistake: `<p>A <code>hasNext()</code> that says true because some list is not used up yet.</p>`,
      fix: `<p>Unfinished lists may contain only empty lists, so there may be nothing to return (P0341#w1 throws <code>NoSuchElementException</code> on <code>[[]]</code>). Answer true only when an element is actually ready.</p>` },
    { mistake: `<p>Forgetting to clear the buffer in <code>next()</code>, or letting <code>peek()</code> consume the element.</p>`,
      fix: `<p>A stale buffer returns the same element twice (P0284#w3), and a consuming peek loses it (P0284#w1). Write the invariant first ("the flag is true exactly when the buffer holds the next element") and check each method against it.</p>` },
    { mistake: `<p>Removing from a collection inside a for-each loop over it.</p>`,
      fix: `<p>It throws <code>ConcurrentModificationException</code>, or, worse, silently skips elements: removing the second of three trains ends the loop early with no exception (<code>RemoveWhileIterating.java</code>). Use <code>Iterator.remove()</code>, <code>removeIf</code>, or collect what to remove first.</p>` },
    { mistake: `<p>Calling a class thread-safe because it uses <code>ConcurrentHashMap</code>, while it does a <code>get</code>, then a <code>put</code>.</p>`,
      fix: `<p>Each call is atomic, the pair is not: two threads can both see "absent" and both write, as the forced race in <code>CheckThenAct.java</code> shows for seat 12. Use <code>putIfAbsent</code>, <code>computeIfAbsent</code> or <code>merge</code>, or hold one lock around the whole sequence.</p>` }
  ],
  production: `<p>Iterators and cursors are how systems move data that does not fit in memory. A JDBC <code>ResultSet</code> is a cursor: <code>next()</code> moves to the next row, and drivers fetch rows from the database in batches, with the batch size suggested by <code>setFetchSize</code>. <code>BufferedReader.lines()</code> and <code>Files.lines</code> return lazily filled streams, so a pipeline over a 10 GB log reads it once, line by line. A Kafka consumer polls a partition in batches, and the offset it commits is exactly an iterator's position that survives a restart. Cursor-based pagination in web APIs hands the client an opaque "next page" token, which is a serialised iterator state, so that pages stay correct while rows are inserted.</p>
<p>Concurrent collections each pick an iterator contract you should be able to name. <code>ArrayList</code> and <code>HashMap</code> iterators are fail-fast on a best-effort basis; <code>ConcurrentHashMap</code>'s are weakly consistent; <code>CopyOnWriteArrayList</code>'s are snapshots of the array as it was when the iterator was created, and do not support <code>remove</code> (JDK 21 documentation), which suits read-mostly lists such as event listeners. In Rail Saathi, the departure-board service streams the day's timetable through a filtering iterator instead of loading it, and its booking path claims seats with one <code>putIfAbsent</code>, because a check followed by a write is exactly the double booking that the race in this lesson produced.</p>`,
  deeper: `<p><b>Spliterators.</b> Behind every <code>Collection.stream()</code> is a <code>Spliterator</code>: <code>tryAdvance</code> is a combined <code>hasNext</code> and <code>next</code> (it hands the element to a consumer and returns whether there was one, which removes the check-then-act), and <code>trySplit</code> splits off part of the remaining elements so that a parallel stream can process the parts on several threads. Characteristics such as <code>SIZED</code>, <code>ORDERED</code> and <code>SORTED</code> tell the stream library what it may assume.</p>
<p><b>Generators and state machines.</b> Python's <code>yield</code> turns a recursive traversal into an iterator automatically by suspending the function between elements. Java has no generators, so an iterator over a recursive structure stores the paused state explicitly, as the stack of iterators does. The rewrite is always the same: every local variable that would survive across a <code>yield</code> becomes a field or a stack entry.</p>
<p><b>Why the forced race is deterministic, and races usually are not.</b> In <code>CheckThenAct.java</code> each latch hand-off creates a happens-before edge, so the two threads' reads and writes of the <code>HashMap</code> are ordered and the outcome is the same every run. Real races have no such order, which is why they appear only sometimes, under load, and why "it passed my test" proves little. The Java memory model defines these edges (locks, <code>volatile</code>, thread start and join, the <code>java.util.concurrent</code> classes); the Spring Boot course treats it properly.</p>
<p><b>Lock striping and read-mostly designs.</b> Between "one lock" and "lock-free" sit several designs: many locks each guarding part of the keys (striping, the idea behind the original Java 5 <code>ConcurrentHashMap</code>), immutable snapshots replaced in one reference write (copy-on-write), and <code>StampedLock</code>'s optimistic reads, which validate afterwards that no write happened. Each trades simplicity for throughput, and each should be measured before it is chosen.</p>`,
  interview: {
    answer: `<p>"For the nested list iterator I'd keep it lazy instead of flattening everything in the constructor. The state is a stack of iterators, one for each list I'm currently inside, with the innermost on top, plus one pending integer. All the searching happens in a private advance method: while nothing is pending and the stack isn't empty, I look at the top iterator; if it's finished I pop it, otherwise I take its next item, and if that's an integer it becomes pending, and if it's a list I push an iterator over it. hasNext calls advance and returns whether an integer is pending, and next calls hasNext, hands the pending integer over and clears it. The invariant is that between calls, either pending holds the next integer, or it's null and the remaining integers are exactly what the iterators on the stack haven't reached yet. That makes hasNext safe to call any number of times and honest on inputs made only of empty lists. Every list is pushed and popped once, so next is O(1) amortised, and memory is O(depth) for the stack, against O(total) for flattening up front."</p>`,
    followups: [
      { q: "How would you make this iterator safe for several threads?", a: "An iterator is meant for one thread, and hasNext followed by next is a check-then-act that another thread can slip between. I'd offer one synchronized method that does both, say poll(), returning the next integer or null, or put the integers into a BlockingQueue filled by one producer. For depth on concurrency I'd point to the memory model and executor material in the Spring Boot course." },
      { q: "Why not flatten everything in the constructor?", a: "It's simpler and correct, but it costs O(total) time and memory before the first element, reads input the caller may never need, and can't handle a huge or endless input. If the input is small and laziness wasn't asked for, I'd mention that and flatten." }
    ]
  },
  recall: {
    line: "Do the searching in hasNext(), buffer what it finds behind a boolean flag, let next() call hasNext() and clear the buffer; nested lists need a stack of iterators; thread safety starts from the invariants.",
    cards: [
      { front: "Which cues point to a lazy iterator design?", back: "\"Implement next() and hasNext()\", \"peek without consuming\", flatten, merge or filter on the fly, or a stream that may be huge or endless." },
      { front: "Invariant of a lookahead buffer?", back: "buffered is true exactly when ahead holds the next element to return; the source has produced the returned elements, the skipped ones, and ahead if buffered. hasNext() reads only while nothing is buffered." },
      { front: "Cost of the nested list iterator?", back: "O(1) amortised per next(), because every list is pushed and popped once; O(depth) memory for the stack of iterators." },
      { front: "\"Make it thread-safe\": the short answer?", back: "Find the shared state and the invariants that span fields; synchronized (one lock) on every method that touches them; ConcurrentHashMap with atomic putIfAbsent, computeIfAbsent and merge for map state; ReentrantLock or read-write locks when needed; point to the Spring Boot course for depth." },
      { front: "Java trap: removing from an ArrayList inside a for-each loop?", back: "Fail-fast is only best-effort: usually ConcurrentModificationException, but removing the second-to-last element ends the loop silently and skips the last one. Use Iterator.remove or removeIf." }
    ]
  },
  references: [
    { title: "Java SE 21 API: java.util.Iterator", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Iterator.html" },
    { title: "Java SE 21 API: java.util.concurrent.ConcurrentHashMap", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ConcurrentHashMap.html" },
    { title: "The Java Tutorials: Concurrency (synchronized methods, locks, concurrent collections)", url: "https://docs.oracle.com/javase/tutorial/essential/concurrency/" }
  ],
  quick: [
    { type: "single", q: "What must an Iterator's next() do when no element is left?",
      options: [
        { t: "Throw NoSuchElementException", ok: true, why: "That is the documented contract; returning a special value would be indistinguishable from a real element." },
        { t: "Return null", ok: false, why: "null may be a real element of the sequence, and the contract says to throw." },
        { t: "Return the last element again", ok: false, why: "Callers would loop for ever; the contract says to throw." },
        { t: "Call hasNext() and return false", ok: false, why: "next() returns an element, not a boolean." }
      ] },
    { type: "short", q: "The BST iterator walks a tree with n nodes and height h. How much memory does its stack use at most, in big-O?",
      answers: ["O(h)", "h", "O(height)"], why: "The stack holds one left spine of the unvisited part at a time, never more than h nodes, whatever n is." },
    { type: "single", q: "Which statement about ConcurrentHashMap in JDK 21 is true?",
      options: [
        { t: "Its iterators never throw ConcurrentModificationException", ok: true, why: "They are weakly consistent: they reflect the map at some point at or after their creation and may or may not show later changes." },
        { t: "It accepts null values", ok: false, why: "Unlike HashMap, it rejects null keys and values (CheckThenAct.java gets a NullPointerException)." },
        { t: "get() locks the bin it reads", ok: false, why: "Retrievals do not lock; only updates lock, and only the first node of one bin." },
        { t: "size() is exact while other threads are updating it", ok: false, why: "Its documentation says aggregate status methods are useful for monitoring under concurrent updates, not for program control." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Implement an iterator\" with next() and hasNext(), or \"peek()\" without consuming",
      "Flatten, merge, filter or skip elements of another iterator on the fly",
      "Input that may be huge or endless, so it cannot be materialised first",
      "A stream of values with queries in between: kth largest so far, running median, last-k aggregates",
      "\"How would you make this thread-safe?\" after any design question"
    ],
    not: [
      "Not when the whole input is small, given up front and laziness is not asked: flattening into a list is fine if you state the O(n) memory",
      "Not when the caller needs random access by index: build a list",
      "Not when the question is about throughput at scale or distributed state: give the short answer, then it belongs to the System Design and Spring Boot courses"
    ]
  },
  idea: "Keep the smallest state that can produce the next element on demand, do the searching in hasNext(), and buffer what it finds so that hasNext() is idempotent and next() is a hand-over.",
  invariant: "// buffered == true exactly when ahead holds the next element to return; the source has produced the returned elements, the skipped ones, and ahead if buffered",
  correctness: `<p><b>The lookahead buffer</b> (invariant over calls). <i>Initially:</i> nothing is buffered and the source has produced nothing. <i>hasNext():</i> while nothing is buffered, it reads source items; each rejected one is skipped and each accepted one is buffered, so the invariant holds after every read; it stops when something is buffered or the source is empty. So it returns true exactly when an accepted item exists, and calling it again reads nothing. <i>next():</i> after its own call to <code>hasNext()</code>, either nothing is left (it throws, as the contract requires) or the buffered item is the next accepted item, which it returns while clearing the flag, restoring the invariant. By induction the returned items are exactly the accepted source items, in source order, each once.</p>
<p><b>The nested list iterator.</b> Invariant: between calls, either <code>pending</code> holds the next integer of the flattened order, or it is null and the remaining integers are, in order, those not yet reached by the iterators on the stack, read from the top down. <code>advance()</code> keeps it: popping a finished iterator removes nothing unread; pushing an iterator over a nested list puts its contents before the rest of its parent, which is where they belong in the flattened order; taking an integer makes it pending. Each step consumes one item or one finished iterator, so <code>advance()</code> ends, either with an integer pending or with an empty stack, in which case no integer remains.</p>
<p><b>The BST iterator</b> (lesson 15.2). The stack holds the left spine of the unvisited part, so its top is the smallest unvisited key; popping it and pushing the left spine of its right subtree restores the invariant, because the next key is the leftmost node of that subtree, or else the next node on the stack.</p>
<p><b>Thread safety.</b> If every method that touches the shared fields holds the same lock for its whole body, the methods' bodies never interleave, so the single-threaded argument above still applies: each call starts with the invariants true and ends with them restored, and no other thread can see the state in between.</p>`,
  cost: `<p><b>Lookahead filter:</b> every source item is read and tested exactly once over the whole iteration, so O(1) amortised per <code>next()</code> plus the cost of the test, and O(1) memory. A single <code>hasNext()</code> may read many rejected items, which is why the bound is amortised. <b>Nested list iterator:</b> each integer is taken once and each list is pushed and popped once, so the whole iteration is O(integers + lists), O(1) amortised per <code>next()</code>; memory is O(depth) for the <code>ArrayDeque</code> of iterators (each push and pop O(1)). Flattening in the constructor is O(total) time and memory up front. <b>BST iterator:</b> O(1) amortised <code>next()</code>, O(h) memory. <b>Stream summaries:</b> a min-heap of size k costs O(log k) per element (703), two heaps O(log n) per element and O(1) per median (295), a deque and a running sum O(1) per element. <b>Thread safety:</b> an uncontended <code>synchronized</code> call adds little; under contention threads wait, so throughput is one call at a time. <code>ConcurrentHashMap</code> operations on different bins proceed in parallel, while <code>computeIfAbsent</code> and <code>merge</code> lock their bin for the duration of the function, so keep those functions short.</p>`,
  template: {
    file: "practice/templates/m27-l2.java",
    varies: `<p>What varies between problems: <b>what is read ahead</b> (one element for a peek, the next accepted element for a filter, a pending integer found through nested lists), <b>the state that replaces recursion</b> (a stack of iterators, a stack of tree nodes), <b>when hasNext() must search</b> (empty lists, rejected items), <b>the stream summary</b> (a heap, two heaps, a deque with a running sum, prefix products), and <b>the concurrency answer</b> (one lock, a concurrent map with atomic updates, or a single atomic poll for a shared iterator).</p>`
  },
  trace: {
    widget: "tree", engine: "bst-iterator",
    input: { tree: [12, 6, 18, 3, 9, 15, 21, null, 4, 7] },
    intro: `<p>The BST iterator as an iterator design: its whole state is the stack. Before each step, predict which key is pushed or popped and how many nodes are on the stack after each <code>next()</code>. Watch the calls that pop 3 and 6: each pushes a short left spine of a right subtree before returning. At every moment, what would <code>peek()</code> return without changing anything?</p>`,
    second: { input: { tree: [5, 2, 8, 1, 4, 7, 9, null, null, 3] }, columns: ["returns", "stack"],
      intro: `<p>Now a second tree, without the visualiser. Fill one row per call to <code>next()</code>: the key it returns and the stack right after the call, top first, written as keys such as <code>[3, 4, 5]</code>. When is the stack largest, and how does that compare with the height of the tree?</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill in the lookahead filter iterator",
    code: "public boolean hasNext() {\n    while (![[1]] && source.hasNext()) {\n        T x = source.next();\n        if (keep.test(x)) { ahead = x; buffered = [[2]]; }\n    }\n    return buffered;\n}\n\npublic T next() {\n    if (![[3]]) throw new NoSuchElementException();\n    buffered = [[4]];\n    return ahead;\n}",
    blanks: [
      { answer: "buffered", options: ["buffered", "source.hasNext()", "(ahead == null)"], why: "Read ahead only while nothing is buffered; otherwise a second hasNext() call would skip the buffered item. ahead == null breaks when the source contains null." },
      { answer: "true", options: ["true", "false", "keep.test(x)"], why: "An accepted item is now buffered. (keep.test(x) is true at this point anyway, but writing true states the invariant.)" },
      { answer: "hasNext()", options: ["hasNext()", "buffered", "source.hasNext()"], why: "next() must work even if the caller never called hasNext(); calling it fills the buffer when needed. Testing buffered alone throws on a fresh iterator; testing the source misses a buffered last item." },
      { answer: "false", options: ["false", "true", "!buffered"], why: "The buffered item is handed over, so nothing is buffered any more; leaving the flag set returns the same item twice (P0284#w3's shape)." }
    ]
  },
  ladder: {
    warmup: ["P0703"],
    core: ["P0341", "P0173"],
    stretch: ["P0295"],
    disguised: ["P0901"],
    deeper: [
      { title: "AtCoder ABC 217 E Sorting Queries (a queue and a heap kept in step)", url: "https://atcoder.jp/contests/abc217/tasks/abc217_e" },
      { title: "CSES 1076 Sliding Window Median (a stream summary with two ordered halves)", url: "https://cses.fi/problemset/task/1076" },
      { title: "CSES 1077 Sliding Window Cost", url: "https://cses.fi/problemset/task/1077" }
    ]
  },
  bugs: [{ ref: "P0284#w1" }, { ref: "P0284#w3" }, { ref: "P0341#w1" }, { ref: "P0341#w2" }],
  whatIf: [
    { q: "What if the nested input is a generator of unknown, possibly endless size?", a: "Only the lazy design works: the constructor must not read anything, and each next() reads only as far as the next integer. Memory stays O(depth), while flattening would never finish." },
    { q: "What if the iterator must support remove()?", a: "Remember the last element returned and whether remove() has been called since; remove() then deletes that element from the source (or throws IllegalStateException if it was already removed or next() was never called). With a lookahead buffer, the source has moved past the last returned element, so remove() needs its own handle on it." },
    { q: "What if several threads share one iterator?", a: "hasNext() followed by next() is a check-then-act, so two threads can both see true and one gets NoSuchElementException. Offer one atomic operation, such as a synchronized poll() that returns the next element or null, or hand elements out through a BlockingQueue." },
    { q: "What if the underlying collection can change during the iteration?", a: "Choose and document the semantics: fail-fast (detect and throw ConcurrentModificationException, like ArrayList), a snapshot (copy on write, like CopyOnWriteArrayList), or weakly consistent (show some changes and never throw, like ConcurrentHashMap)." }
  ],
  contrast: {
    pattern: "stack",
    text: `<p><b>An iterator with a stack, or a stack traversal?</b> A nested-list or tree iterator keeps a stack, so it looks like an ordinary stack problem, and the stack holds the same things a recursive or stack-based traversal would. The difference is when the work happens: a traversal runs to the end in one call, while an iterator spreads the same work across calls, doing only what the next element needs and pausing in between, with its invariant true at every pause. The cue is the interface: "implement next() and hasNext()" or "produce the elements on demand" means an iterator; "return the list of all elements" means a traversal, recursive or with an explicit stack.</p>`
  }
};
