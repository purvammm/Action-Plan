// Module 27 · Data-structure design problems: module-level content. The lessons live in m27-l1.js and
// m27-l2.js next to this file; the practice session m27-p1 (P0460, then RS30) is defined in the
// outline. Lab outputs were recorded with Java 21.0.13 on the harness file the build writes to
// labs/m27/P0460/ (P0460.java; design problems have no stress harness) and on labs/m27/StressLFU.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P0460.java
DSA Mastery in Java · P0460 LFU Cache · suite s1xf8qv2
Java 21.0.13.1 · 14 tests

FAIL  #1   visible      3.8 ms  the least used key is evicted
      input:    ["LFUCache","put","put","get","put","get","get","get"]
                [[2],[1,10],[2,20],[1],[3,30],[1],[2],[3]]
      expected: [null,null,null,10,null,10,-1,30]
      actual:   [null,null,null,-1,null,-1,-1,-1]
FAIL  #2   visible      0.2 ms  a tie on count goes to the least recently used
      input:    ["LFUCache","put","put","put","get","get","get"]
                [[2],[1,1],[2,2],[3,3],[1],[2],[3]]
      expected: [null,null,null,null,-1,2,3]
      actual:   [null,null,null,null,-1,-1,-1]
...
FAIL  #13  perf        78.9 ms  200 000 random calls, capacity 10^4, keys in [0, 10^5]
FAIL  #14  perf        15.2 ms  capacity 10^4 and 200 000 puts of new keys: every put after the first 10^4 evicts

14 of 14 tests did not pass.
Paste this line into the course page:
RESULT P0460 s1xf8qv2 0/14 00000000000000 1i0wh1u`;
const GOOD_RUN = `$ java --source 21 P0460.java
DSA Mastery in Java · P0460 LFU Cache · suite s1xf8qv2
Java 21.0.13.1 · 14 tests

PASS  #1   visible      4.8 ms  the least used key is evicted
PASS  #2   visible      0.2 ms  a tie on count goes to the least recently used
PASS  #3   visible      0.1 ms  capacity 1: a new key always evicts
PASS  #4   hidden       0.2 ms  a new key brings the minimum count back to 1
PASS  #5   hidden       0.1 ms  the minimum count moves up when its last key is used
PASS  #6   hidden       0.1 ms  an update counts as a use
PASS  #7   hidden       0.1 ms  a miss changes nothing
PASS  #8   hidden       0.1 ms  key 0 with value 0
PASS  #9   hidden       0.1 ms  updating a key in a full cache evicts nothing
PASS  #10  hidden       0.1 ms  the least recent key, not the smallest key
PASS  #11  hidden       0.2 ms  three keys with different counts
PASS  #12  hidden       0.1 ms  evictions alternate between count 1 and count 2
PASS  #13  perf       170.1 ms  200 000 random calls, capacity 10^4, keys in [0, 10^5]
PASS  #14  perf        96.5 ms  capacity 10^4 and 200 000 puts of new keys: every put after the first 10^4 evicts

All tests passed.
Paste this line into the course page:
RESULT P0460 s1xf8qv2 14/14 11111111111111 1irdmbg`;
const STRESS_PASS = `$ java --source 21 StressLFU.java
Stress test LFUCache · seed 460 · 3000 random sequences
No difference found in 3000 random sequences.
STRESS PASS LFUCache 3000 seed 460`;
const STRESS_STUB = `$ java --source 21 StressLFU.java
Stress test LFUCache · seed 460 · 3000 random sequences

Mismatch on sequence 1, shrunk from 7 to 2 operations:
  ops:        ["LFUCache","put","get"]
  args:       [[2],[3,35],[3]]
  model:      [null,null,35]
  your class: [null,null,-1]
STRESS FAIL LFUCache sequence 1 seed 460`;
const STRESS_PLANTED = `$ java --source 21 StressLFU.java
Stress test LFUCache · seed 460 · 3000 random sequences

Mismatch on sequence 4, shrunk from 9 to 3 operations:
  ops:        ["LFUCache","put","put","put"]
  args:       [[1],[1,46],[1,90],[2,9]]
  model:      [null,null,null,null]
  your class: [null,null,null,threw NullPointerException]
STRESS FAIL LFUCache sequence 4 seed 460

$ java --source 21 P0460.java
...
FAIL  #3   visible      0.5 ms  capacity 1: a new key always evicts
      input:    ["LFUCache","put","get","put","get","get"]
                [[1],[1,1],[1],[2,2],[1],[2]]
      expected: [null,null,1,null,-1,2]
      threw NullPointerException: Cannot invoke "java.util.LinkedHashSet.removeFirst()" because "<local3>" is null at LFUCache.put (line 653)
...
5 of 14 tests did not pass.
Paste this line into the course page:
RESULT P0460 s1xf8qv2 9/14 11010110110011 166arv9`;

export default {
  id: "m27",

  intro: `<p>Design questions ask for a class rather than a function: a cache, a history, a versioned array, an iterator, a board of departures. They test whether you can combine two or three structures so that every operation is fast and, above all, keep those structures in step across thousands of calls. In Indian product-company interviews a design question often sits between the DSA rounds and the machine-coding round, and it rewards a method more than a trick: say what each field means, say what every operation preserves, and test the class against a slow model.</p>
<p>The module builds on hash maps (module 5), the LRU cache with a map and a doubly linked list (lesson 10.5), heaps (module 12), ordered sets (module 15) and the BST iterator (lesson 15.2). Lesson 27.1 turns the method into a checklist and applies it to the snapshot array, the product of the last k numbers, a hash map and hash set from scratch, browser history and the LFU cache's fields and invariants. Lesson 27.2 designs iterators and stream summaries with a lookahead buffer, revisits the BST iterator, and gives the short, honest answer to "make it thread-safe" (<code>synchronized</code>, <code>ConcurrentHashMap</code> and locks), leaving the depth of concurrency to the Spring Boot course.</p>
<p><b>The practice session.</b> After the lessons, practice session 1 runs two designs under interview conditions: <a href="#/problem/P0460">LFU Cache</a> (LeetCode 460), every operation in O(1), and <a href="#/problem/RS30">Departure Board</a>, a Rail Saathi original in which a map and an ordered set must change together on every delay and departure. The lab takes the first of these through the harness and then tests it the way design code should be tested: thousands of random operation sequences against a slow, obviously correct model, with a failing case shrunk to a few operations.</p>`,

  objectives: [
    "Answer a design question with the method: operations and costs, one structure per fast operation, a one-line meaning for every field, the invariants that tie them, and a check that every operation restores them.",
    "Build a snapshot array with versioned histories, the product of the last k numbers with prefix products and resets, and a chained hash map or set that rehashes correctly, each with a checkRep() method.",
    "Write lazy iterators with a lookahead buffer, a stack of iterators for nested lists and a stack of nodes for a BST, keeping hasNext() idempotent and next() within the Iterator contract.",
    "Test a design with a random operation sequence against a slow model, and read a shrunk failing case back to the invariant it broke.",
    "Give the short answer to \"make it thread-safe\": the shared state and invariants, synchronized or one lock, ConcurrentHashMap with atomic compound operations, and why a check-then-act on separate calls still races."
  ],

  quiz: [
    { type: "single", q: "An interviewer asks you to design a class. What should you do first?",
      options: [
        { t: "List the operations and the time each must take", ok: true, why: "The required costs pick the structures; without them you cannot tell whether a TreeMap, a list or a hash map fits." },
        { t: "Start writing the constructor", ok: false, why: "Fields chosen before the operations are known usually miss one operation's needs and get patched later." },
        { t: "Pick the fastest structure you know, a HashMap", ok: false, why: "A HashMap answers lookups by key; it cannot give order, recency or a random pick on its own." },
        { t: "Write the tests for the hardest edge case", ok: false, why: "Tests matter, but you need the contract and the design to know what the edge cases are." }
      ] },
    { type: "multi", q: "Which of these are invariants of the LRU cache built from a HashMap and a doubly linked list?",
      options: [
        { t: "The map and the list hold exactly the same keys", ok: true, why: "Evicting from the list but not the map is the classic LRU bug (P0146#w1)." },
        { t: "The list runs from the most recently used key to the least recently used", ok: true, why: "That is what makes tail.prev the right key to evict." },
        { t: "The number of keys never exceeds the capacity", ok: true, why: "put of a new key into a full cache evicts first, so the size stays at most the capacity." },
        { t: "The list is sorted by key", ok: false, why: "It is ordered by recency of use; keys can appear in any numeric order." },
        { t: "Every cached value is distinct", ok: false, why: "Different keys may hold equal values; nothing in the design depends on it." }
      ] },
    { type: "short", q: "A snapshot array runs set(0, 5), snap(), set(0, 6), snap(), set(0, 7). What does get(0, 1) return?",
      answers: ["6", "six"], why: "snap() returned 0, then 1. Index 0 was 6 when snapshot 1 was taken; the 7 belongs to version 2, which has not been snapped." },
    { type: "single", q: "Why does a snapshot array store (version, value) pairs per index instead of copying the array at every snap()?",
      options: [
        { t: "A copy costs O(n) time and memory per snapshot; pairs cost O(1) per set, and get pays only a binary search", ok: true, why: "SeatSnapshots.java stored 9 541 pairs where the copies held 201 350 cells." },
        { t: "Copies would give wrong answers", ok: false, why: "Copies are correct, and the lesson uses them as the slow model; they are just too expensive." },
        { t: "Java cannot copy int arrays quickly", ok: false, why: "clone() and Arrays.copyOf are fast, but O(n) per snapshot is still O(n · snapshots) overall." },
        { t: "So that get runs in O(1)", ok: false, why: "get becomes O(log v); the saving is in snap() and in memory." }
      ] },
    { type: "order", q: "Put the steps of the design method in order.",
      items: [
        "List the operations and the cost each must have",
        "Choose one structure for each operation that must be fast",
        "Write one line per field saying what it means, and the invariants that tie the fields together",
        "Check that every operation restores every invariant, then write the method bodies",
        "Write checkRep() and run random operations against a slow model"
      ],
      why: "Costs pick structures, structures give fields, fields need meanings and invariants, and only then can each operation be checked; testing confirms what the argument claims." },
    { type: "match", q: "Match each structure with the operation it makes fast in a design.",
      pairs: [
        ["HashMap from key to node", "find an entry by key in O(1)"],
        ["Doubly linked list with sentinels", "move or remove a known node in O(1)"],
        ["TreeSet of (minute, id) records", "list the k earliest trains in O(k + log n)"],
        ["ArrayList plus a map from value to index", "pick a uniformly random element in O(1)"]
      ],
      why: "Each structure answers one question fast; a design combines them and keeps them in step, which is what the invariants are for." },
    { type: "single", q: "A hand-written hash map doubles its table but rehashes every key with the old capacity. What goes wrong?",
      options: [
        { t: "Lookups compute buckets with the new capacity, so they miss keys left where the old capacity put them", ok: true, why: "The invariant 'every key is in the bucket its hash selects for the current capacity' breaks (P0706#w3 loses key 8)." },
        { t: "Nothing: the keys are all still in the table", ok: false, why: "They are stored, but get looks in a different bucket and returns -1." },
        { t: "The table never grows", ok: false, why: "It does grow; the keys are just in the wrong places." },
        { t: "It throws ArrayIndexOutOfBoundsException", ok: false, why: "Old-capacity indexes are smaller than the new capacity, so every index is valid; the failure is silent." }
      ] },
    { type: "single", q: "Why must an iterator's hasNext() buffer what it reads ahead?",
      options: [
        { t: "So that calling it twice in a row reads nothing new and next() still returns the element it found", ok: true, why: "The contract lets callers call hasNext() any number of times; without a buffer, each call would consume an element." },
        { t: "So that next() can skip the check", ok: false, why: "next() must still work without hasNext(), so it calls hasNext() itself." },
        { t: "Because Java iterators can go backwards", ok: false, why: "Iterator has no way back, which is exactly why a read-ahead element must be kept." },
        { t: "To make the iterator thread-safe", ok: false, why: "A buffer does nothing for threads; hasNext() followed by next() still races." }
      ] },
    { type: "multi", q: "For which inputs must the nested list iterator's hasNext() return false at once?",
      options: [
        { t: "[]", ok: true, why: "No items at all." },
        { t: "[[]]", ok: true, why: "One empty list: no integer to return, although the outer list is not used up (P0341#w1)." },
        { t: "[[], [[]]]", ok: true, why: "Only empty lists, nested two deep." },
        { t: "[[0]]", ok: false, why: "0 is an integer; hasNext() must be true and next() return 0." }
      ] },
    { type: "short", q: "The BST iterator walks a tree of 10^5 keys and height 17. At most how many nodes are on its stack at any time?",
      answers: ["17", "seventeen", "18"], why: "The stack holds one left spine of the unvisited part, never more than the height in nodes (17 here, or 18 if the height counts nodes), whatever the number of keys." },
    { type: "multi", q: "Which of these are single atomic operations on a ConcurrentHashMap in JDK 21?",
      options: [
        { t: "putIfAbsent(k, v)", ok: true, why: "It checks and inserts in one call; only one of several threads can succeed (CheckThenAct.java: 1 of 8)." },
        { t: "merge(k, 1, Integer::sum)", ok: true, why: "The whole read-modify-write runs atomically for that key; 400 000 updates from four threads gave exactly 400 000." },
        { t: "computeIfAbsent(k, f)", ok: true, why: "The documentation says the entire method invocation is performed atomically and f runs at most once." },
        { t: "if (!map.containsKey(k)) map.put(k, v);", ok: false, why: "Two calls, each atomic on its own; another thread can insert between them." }
      ] },
    { type: "single", q: "Why is a ReentrantReadWriteLock, with get() under the read lock, wrong for an LRU cache?",
      options: [
        { t: "get() moves the key to the front of the list, so it writes, and two readers would change the list at the same time", ok: true, why: "A read lock lets many threads in together; that is safe only for operations that change nothing." },
        { t: "Read-write locks are slower than synchronized", ok: false, why: "Speed is not the issue; correctness is." },
        { t: "get() never needs a lock", ok: false, why: "get() reorders the shared list, so it needs exclusive access." },
        { t: "It is correct", ok: false, why: "It allows concurrent writes to the linked list, which can corrupt the prev and next pointers." }
      ] },
    { type: "single", q: "On the Departure Board, delay(id, minutes) must update a HashMap from id to minute and a TreeSet of (minute, id) records. Which order is right?",
      options: [
        { t: "Remove the record with the old minute from the TreeSet, then store the new minute in both", ok: true, why: "The record to remove is identified by the old minute; overwrite the map first and the old record can no longer be found (RS30#w1 leaves it behind)." },
        { t: "Store the new minute in the map, then remove (newMinute, id) from the TreeSet", ok: false, why: "That record does not exist yet; the stale (oldMinute, id) record stays on the board." },
        { t: "Only update the map: the TreeSet reads minutes from the map", ok: false, why: "A TreeSet orders the records it holds; it never looks at the map again." },
        { t: "Rebuild the TreeSet from the map", ok: false, why: "Correct but O(n log n) per delay, too slow at the problem's sizes." }
      ] }
  ],

  lab: {
    title: "LFU Cache end to end, then stress-test a design against a slow model",
    problem: "P0460",
    files: ["labs/m27/StressLFU.java"],
    goal: `<p>Run the course harness for <a href="#/problem/P0460">LFU Cache</a> (LeetCode 460, the practice session) from the empty stub to a verified RESULT line. Design problems have no stress harness in this course, so the investigation builds the habit lesson 27.1 asked for: <code>StressLFU.java</code> runs 3 000 random operation sequences against <code>ModelLFU</code>, a slow version that does exactly what the contract says, and shrinks any mismatch to the shortest failing sequence. Then plant the classic LFU bug, a minimum count that does not move up, and watch the model find it in three operations. Do this lab after the practice session, with your own solution.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>P0460.java</code> with the button on this page and <code>StressLFU.java</code> from the starter files into one empty folder. The download contains your saved draft of P0460 if you have one, otherwise the empty stub; the stub version is also in the repository under <code>labs/m27/P0460/</code>, and <code>StressLFU.java</code> is in <code>labs/m27/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, before any code of yours is in it:</p><pre><code class="language-bash">java --source 21 P0460.java</code></pre><p>All 14 tests fail: the stub's <code>get</code> always returns −1. Read how a design test is written: one list of operation names and one list of argument lists, as on LeetCode.</p>`,
      `<p>Before running your code, write down the expected outputs of the three visible tests. Test 1 (capacity 2): after <code>put(1, 10)</code>, <code>put(2, 20)</code> and <code>get(1)</code> (10), key 1 has been used twice and key 2 once, so <code>put(3, 30)</code> evicts 2: then 10, −1 and 30. Test 2 (capacity 2): keys 1, 2 and 3 are each used once, so the tie goes to the least recent, key 1: −1, 2, 3. Test 3 (capacity 1): every new key evicts the old one: 1, then −1 and 2.</p>`,
      `<p>Replace the stub's <code>class LFUCache</code> with your solution from the practice session (keep the class name, the constructor and both methods, and paste only the class: the harness already imports <code>java.util.*</code>). Run the harness, compare with the expected output, and paste the RESULT line into the "Run it locally" box on the P0460 page:</p><pre><code class="language-bash">java --source 21 P0460.java</code></pre>`,
      `<p>Investigation, prediction first. Open <code>StressLFU.java</code> and read <code>ModelLFU</code>: it stores a value, a use count and a last-use time per key, and on eviction scans every key for the smallest count, ties to the oldest last use. Why is that obviously correct, and why is it too slow for the harness's performance tests? Run the stress test once on its own stub to see what a mismatch report looks like, then paste your <code>LFUCache</code> class over the stub at the end of the file (delete the stub) and run it again. If your solution passed the harness, predict whether 3 000 random sequences will find anything.</p><pre><code class="language-bash">java --source 21 StressLFU.java
java --source 21 StressLFU.java 7 500</code></pre>`,
      `<p>Plant the classic bug. Keep a copy of your solution, then change the method that moves a key from count f to f + 1 so that it no longer raises <code>minCount</code> when the key was the last one with the minimum count (in the course's solution, delete <code>if (minCount == f) minCount = f + 1;</code>). Run the stress test and the harness, and trace the shrunk sequence by hand against your invariants: which field is wrong after which call?</p><pre><code class="language-bash">java --source 21 StressLFU.java
java --source 21 P0460.java</code></pre>`,
      `<p>Restore your solution. Then write two sentences in your notes: which invariant of lesson 27.1 the planted bug broke, and why the harness's fixed tests found it only because someone had thought of test 5 ("the minimum count moves up when its last key is used"), while the random test found it without being told.</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution:</p>
${term(GOOD_RUN)}
<p>Step 5, the stress test on its own stub, then with a correct solution pasted in:</p>
${term(STRESS_STUB)}
${term(STRESS_PASS)}
<p>Step 6, the course's solution with the minimum count left behind (the harness output is cut):</p>
${term(STRESS_PLANTED)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P0460 s1xf8qv2 14/14 11111111111111 1irdmbg</code>; pasting it on the P0460 page records the attempt as passed locally. <code>StressLFU.java</code> with a correct class must print <code>STRESS PASS LFUCache 3000 seed 460</code>, and with seed 7 and 500 sequences <code>STRESS PASS LFUCache 500 seed 7</code>. With the planted bug it must report a mismatch; for the course's solution it is sequence 4, shrunk to three operations on a cache of capacity 1: <code>put(1, 46)</code> gives key 1 count 1; <code>put(1, 90)</code> is an update, so key 1 moves to count 2 and the set for count 1 becomes empty and is removed, but <code>minCount</code> stays 1; <code>put(2, 9)</code> must evict, looks up the set for count 1, finds none and throws. Your sequence may differ if your solution does, but it must point at the same invariant: <code>minCount</code> is the smallest count present.</p>`,
    fixes: [
      { problem: "P0460.java:622: error: class, interface, enum, or record expected, pointing at an import line, then error: compilation failed", fix: "You pasted import lines in the middle of the file, after other classes. Paste only class LFUCache; the harness already imports java.util.*." },
      { problem: "StressLFU.java:184: error: duplicate class: LFUCache (the line number depends on your class), then error: compilation failed", fix: "You pasted your class but left the stub at the end of the file, so LFUCache is declared twice. Delete the stub (the class under the 'Paste your LFUCache class' line) and keep yours." },
      { problem: "Tests 13 and 14 report TLE (stopped after 2000 ms) and the RESULT line reads RESULT P0460 s1xf8qv2 12/14 11111111111100 1hdcgcm", fix: "Your eviction scans every key for the smallest count, O(capacity) per put: with capacity 10^4 and 200 000 calls that is billions of steps. Keep the keys grouped by count, each group in recency order, plus minCount, so the victim is found in O(1)." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep <code>StressLFU.java</code>: replacing <code>ModelLFU</code> and the operation generator turns it into a stress test for any design, such as the Departure Board.</p>`,
    reflection: "The random test found the planted bug in three operations without being told what to look for. For the Departure Board, what would your slow model be, which operations would the generator produce, and which invariant do you expect it to catch first?"
  },

  summary: `<p><b>Designing with invariants (27.1).</b> Operations and costs → one structure per fast operation → one line of meaning per field → invariants → every operation restores them → <code>checkRep()</code> and a random test against a slow model. LRU: map keys = list keys, list in recency order, size ≤ capacity. Snapshot array: <code>snapId</code> plus per-index (version, value) pairs with strictly increasing versions; overwrite within a version, <code>snap()</code> returns <code>snapId++</code>, <code>get</code> = last pair with version ≤ s; O(1), O(1), O(log v); memory O(n + sets). Last-k product: prefix products since the latest 0, reset on 0, k past the 0 gives 0. Hash map or set: look before adding, rehash with the new capacity. LFU: value, count, keys by count in recency order, <code>minCount</code>; a new key sets it to 1, using the last key of the minimum count raises it. <code>assert</code> needs <code>-ea</code>; throw <code>AssertionError</code> yourself.</p>
<p><b>Iterators and streams (27.2).</b> The contract: <code>hasNext()</code> idempotent, <code>next()</code> throws <code>NoSuchElementException</code> and works without <code>hasNext()</code>, <code>remove()</code> optional. Lookahead buffer: a flag plus the item read ahead; search in <code>hasNext()</code>, hand over and clear in <code>next()</code>. Nested lists: a stack of iterators, <code>advance()</code> until an integer is pending; O(1) amortised, O(depth). BST iterator: the left spine, O(h), free <code>peek()</code>. Streams: a summary per element (heap of k, two heaps, deque and sum). Fail-fast iterators are best-effort; removing in a for-each can skip silently. Thread safety: shared state and invariants first; <code>synchronized</code> or one lock; <code>ConcurrentHashMap</code> with <code>putIfAbsent</code>, <code>computeIfAbsent</code>, <code>merge</code> (no nulls, weakly consistent iterators, size an estimate); no read lock for reads that write; the Spring Boot course for depth.</p>
<p><b>Practice and lab.</b> LFU Cache, then the Departure Board (a map and a TreeSet changed together, the old record removed first). The lab ran LFU through the harness and through 3 000 random sequences against a slow model, which shrank the planted minimum-count bug to three operations.</p>`,

  cheatsheet: `<p><b>Choosing the design</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Structures</th><th>Invariant</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Evict the least recently used, O(1)</td><td>HashMap of nodes + doubly linked list</td><td>Same keys; list in recency order</td><td>O(1)</td></tr>
<tr><td>Evict the least frequently used, ties by recency</td><td>value, count, count → LinkedHashSet, minCount</td><td>minCount = smallest count present</td><td>O(1)</td></tr>
<tr><td>Snapshots, versions, values at a past time</td><td>Per-key list of (version, value) + binary search</td><td>Versions strictly increasing</td><td>O(1) set, O(log v) get</td></tr>
<tr><td>Product or sum of the last k</td><td>Prefix list (reset on 0 for products)</td><td>prefix[i] = first i since the last reset</td><td>O(1)</td></tr>
<tr><td>Back and forward through a history</td><td>List with a cursor and a logical end</td><td>Pages after the end are unreachable</td><td>O(1)</td></tr>
<tr><td>Hash map or set from scratch</td><td>Bucket table + size</td><td>Key in bucket(hash, current capacity), once</td><td>O(1) expected</td></tr>
<tr><td>A map plus an ordering that changes</td><td>HashMap + TreeSet of records</td><td>Same items; remove the old record first</td><td>O(log n)</td></tr>
<tr><td>next(), hasNext(), peek(), on demand</td><td>Lookahead buffer, stack of iterators or nodes</td><td>Flag true iff buffer holds the next item</td><td>O(1) amortised</td></tr>
<tr><td>"Make it thread-safe"</td><td>synchronized / one lock; ConcurrentHashMap atomics</td><td>Multi-field updates are one step</td><td>one call at a time, or per-bin</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// snapshot array
void set(int i, int v) { var h = history.get(i); if (!h.isEmpty() &amp;&amp; h.getLast()[0] == snapId) h.getLast()[1] = v; else h.add(new int[]{snapId, v}); }
int snap() { return snapId++; }
int get(int i, int s) { /* last pair with version &lt;= s, else 0: binary search */ }

// lookahead iterator
public boolean hasNext() { while (!buffered &amp;&amp; src.hasNext()) { T x = src.next(); if (keep.test(x)) { ahead = x; buffered = true; } } return buffered; }
public T next() { if (!hasNext()) throw new NoSuchElementException(); buffered = false; return ahead; }

// nested lists
while (pending == null &amp;&amp; !stack.isEmpty()) { var top = stack.peek(); if (!top.hasNext()) { stack.pop(); continue; } Object x = top.next(); if (x instanceof Integer v) pending = v; else stack.push(((List&lt;?&gt;) x).iterator()); }

// thread-safe in one line each
synchronized int get(int key) { ... }                 // one lock for every method
seats.putIfAbsent(seat, who) == null                 // check and act together
counts.merge(station, 1, Integer::sum);              // atomic read-modify-write</code></pre>
<p><b>Traps</b></p>
<ul>
<li>Every operation that touches two structures must update both, in an order that can still find the old entry.</li>
<li>Look a key up before adding it; rehash with the new capacity; clamp cursors to the logical end, not the list size.</li>
<li>Overwrite within a version; never copy the whole state per snapshot.</li>
<li><code>assert</code> is off without <code>-ea</code>; <code>list.remove(int)</code> removes by index.</li>
<li><code>hasNext()</code> must not consume; <code>next()</code> must clear the buffer; empty nested lists must not make <code>hasNext()</code> true.</li>
<li>No removal inside a for-each; fail-fast is best-effort.</li>
<li><code>ConcurrentHashMap</code>: no nulls, no get-then-put, <code>size()</code> only an estimate under updates.</li>
</ul>`,

  references: [
    { title: "MIT 6.005, Reading 13: Abstraction Functions and Rep Invariants", url: "https://web.mit.edu/6.005/www/fa15/classes/13-abstraction-functions-rep-invariants/" },
    { title: "Java SE 21 API: package java.util.concurrent (concurrent collections, locks, atomics)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/package-summary.html" },
    { title: "The Java Tutorials: The Collection Interface (iterators and traversal)", url: "https://docs.oracle.com/javase/tutorial/collections/interfaces/collection.html" },
    { title: "Shah, Mitra and Matani, An O(1) algorithm for implementing the LFU cache eviction scheme (arXiv 2110.11602)", url: "https://arxiv.org/abs/2110.11602" }
  ]
};
