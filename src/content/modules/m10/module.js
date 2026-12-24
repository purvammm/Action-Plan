// Module 10 · Linked lists: module-level content. The lessons live in m10-l1.js … m10-l5.js next
// to this file. Lab outputs were recorded with Java 21.0.13 on the harness files the build writes
// to labs/m10/RS08/ (RS08.java and StressRS08.java) and on labs/m10/PlantedCycle.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 RS08.java
DSA Mastery in Java · RS08 AC Coaches First · suite s0o0dt92
Java 21.0.13.1 · 18 tests

FAIL  #1   visible      0.9 ms  mixed coaches
      input:    head = [3,-1,5,-2,7]
      expected: [3,5,7,-1,-2]
      actual:   [3,-1,5,-2,7]
FAIL  #2   visible      0.1 ms  the only AC coach is at the rear
      input:    head = [-4,-8,6]
      expected: [6,-4,-8]
      actual:   [-4,-8,6]
PASS  #3   visible      0.1 ms  an empty train
PASS  #4   visible      0.0 ms  no AC coaches
PASS  #5   visible      0.0 ms  already in order
...
FAIL  #17  perf        71.5 ms  2·10⁵ coaches alternating non-AC and AC
FAIL  #18  perf        53.2 ms  2·10⁵ coaches with random codes

11 of 18 tests did not pass.
Paste this line into the course page:
RESULT RS08 s0o0dt92 7/18 001111101000001000 1t6c2wu`;

const GOOD_RUN = `$ java --source 21 RS08.java
DSA Mastery in Java · RS08 AC Coaches First · suite s0o0dt92
Java 21.0.13.1 · 18 tests

PASS  #1   visible      1.1 ms  mixed coaches
PASS  #2   visible      0.1 ms  the only AC coach is at the rear
PASS  #3   visible      0.1 ms  an empty train
PASS  #4   visible      0.0 ms  no AC coaches
PASS  #5   visible      0.1 ms  already in order
PASS  #6   hidden       0.1 ms  one AC coach
PASS  #7   hidden       0.0 ms  one non-AC coach
PASS  #8   hidden       0.0 ms  two coaches in the wrong order
PASS  #9   hidden       0.1 ms  only AC coaches
PASS  #10  hidden       0.0 ms  repeated codes
PASS  #11  hidden       0.0 ms  the extreme codes
PASS  #12  hidden       0.0 ms  AC coaches in the middle and at the end
PASS  #13  hidden       0.0 ms  alternating, starting with non-AC
PASS  #14  hidden       0.0 ms  AC coaches only at both ends
PASS  #15  hidden       0.0 ms  two coaches already in order
PASS  #16  hidden       0.0 ms  the two groups swap places
PASS  #17  perf        71.9 ms  2·10⁵ coaches alternating non-AC and AC
PASS  #18  perf        51.8 ms  2·10⁵ coaches with random codes

All tests passed.
Paste this line into the course page:
RESULT RS08 s0o0dt92 18/18 111111111111111111 0x7rht9

$ java --source 21 StressRS08.java 8 400
Stress test RS08 · seed 8 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS RS08 400 seed 8`;

const PLANTED_RUN = `$ java --source 21 RS08.java
DSA Mastery in Java · RS08 AC Coaches First · suite s0o0dt92
Java 21.0.13.1 · 18 tests

FAIL  #1   visible      0.9 ms  mixed coaches
      input:    head = [3,-1,5,-2,7]
      expected: [3,5,7,-1,-2]
      actual:   "the train loops back on itself: some coach's next still points at an earlier coach"
...
PASS  #10  hidden       0.0 ms  repeated codes
PASS  #11  hidden       0.0 ms  the extreme codes
...
9 of 18 tests did not pass.
Paste this line into the course page:
RESULT RS08 s0o0dt92 9/18 001111101110001000 0c2rah8

$ java --source 21 StressRS08.java 8 400
Stress test RS08 · seed 8 · 400 random inputs

Mismatch on trial 49:
  input:        head = [-3,3]
  brute force:  [3,-3]
  your answer:  "the train loops back on itself: some coach's next still points at an earlier coach"
Reproduce it with:  java --source 21 StressRS08.java 8 49
STRESS FAIL RS08 trial 49 seed 8`;

const RULE_RUN = `$ java --source 21 PlantedCycle.java
trains tried: 2047, the planted version loops on 1013
your rule disagrees on 1013 trains; the first: [-1, 2]: the planted version loops, your rule said it would not
planted version on [3, -1, 5, -2, 7]: the loop starts at coach 7, mu = 2, lambda = 3`;

export default {
  id: "m10",

  intro: `<p>Linked lists test whether you can hold a changing structure in your head. The code is short, but every line rewires something, and one assignment in the wrong order loses half the list or turns it into a loop. This module trains the habit that prevents that: draw the nodes and arrows first, number the links that change, and state the invariant that says which part is finished. It builds on references and aliasing from lesson 1.2, trusting the recursion from 4.2, same-direction pointers from 6.2, merge sort from 7.1 and hashing from 5.2. You learn what <code>node.next = …</code> changes in memory and why a dummy head removes the special cases (lesson 10.1); the three-pointer reversal, its recursive form, and reversing a piece or every block of k (10.2); fast and slow pointers for the middle, the nth node from the end and Floyd's cycle detection, with the proof of where the cycle starts that extends your own lesson from the 90-day guide (10.3); merging, splitting and sorting lists, and the palindrome, reorder and intersection problems they unlock (10.4); and designs that join a hash map to a doubly linked list, above all the LRU cache, with Java's <code>LinkedHashMap</code> shortcut checked against the JDK 21 source (10.5).</p>
<p>Two practice sessions follow: <a href="#/problem/P0092">Reverse Linked List II</a> after lesson 10.3, on the full time ladder with a drawing before any code, and a final session with <a href="#/problem/P0023">Merge k Sorted Lists</a>, a bridge to the heaps of M12, and <a href="#/problem/RS08">AC Coaches First</a>, an original Rail Saathi problem. The lab runs AC Coaches First end to end on your machine, which matters more than usual because an original problem has no online judge: the local harness is the only check. Then it plants a bug that makes the train loop back on itself, and you use Floyd's algorithm to find exactly which trains expose it.</p>`,

  objectives: [
    "Predict the effect of every assignment in linked-list code by drawing boxes and arrows first, tell moving a reference from changing a link, and use a dummy head so that the head needs no special case.",
    "Write from a blank editor, in Java 21, the three-pointer reversal and its invariant, the recursive reversal, and the reversal of a piece or of every block of k with both ends reconnected.",
    "Use fast and slow pointers for the middle node (either middle), the nth node from the end and cycle detection, and prove that phase 2 of Floyd's algorithm stops on the first node of the cycle.",
    "Merge two sorted lists behind a dummy, split a list after its first middle, sort a list with merge sort in O(n log n) time and O(log n) stack, and combine split, reverse and merge for palindrome, reorder and intersection problems.",
    "Build an LRU cache from a HashMap and a doubly linked list with sentinels in O(1) per operation, explain LinkedHashMap's access order and removeEldestEntry, and copy a list with random pointers in two ways.",
    "Derive the time and space of each technique, including recursion depth, and justify choosing your own nodes over ArrayList, ArrayDeque or java.util.LinkedList."
  ],

  quiz: [
    { type: "single", q: "head refers to 4 → 8 → 15, and p refers to the node holding 8. Which line changes the list that head refers to?",
      options: [
        { t: "p.next = null;", ok: true, why: "It assigns to a field of the node holding 8, so 15 is cut off for every reader, head included." },
        { t: "p = p.next;", ok: false, why: "It moves the variable p onto 15; no node changes." },
        { t: "p = null;", ok: false, why: "It empties the variable p; the node holding 8 stays in the list." },
        { t: "ListNode q = p;", ok: false, why: "It makes a second variable refer to the same node; nothing in the list changes." }
      ] },
    { type: "order", q: "Put the four assignments that insert x after p in a doubly linked list with sentinels in a safe order.",
      items: ["x.prev = p;", "x.next = p.next;", "p.next.prev = x;", "p.next = x;"],
      why: "x's own links only read p and p.next, so they go first; p.next.prev = x still needs the old p.next, so it comes before p.next = x." },
    { type: "short", q: "Reversing 1, 2, 3, 4, 5, 6, 7, 8 in groups of 3, leaving a short last block as it is, gives which list?",
      answers: ["[3, 2, 1, 6, 5, 4, 7, 8]", "3, 2, 1, 6, 5, 4, 7, 8", "[3,2,1,6,5,4,7,8]", "3 2 1 6 5 4 7 8"],
      why: "Two full blocks are reversed in place and reconnected; 7, 8 is shorter than 3 and stays. SidingShunt.java in lesson 10.2 prints exactly this." },
    { type: "single", q: "The recursive reversal reverseRecursive(head.next); head.next.next = head; is written without head.next = null. What does it return for 1, 2, 3, 4?",
      options: [
        { t: "A list that loops: 4, 3, 2, 1, 2, 1, …", ok: true, why: "Every inner call's head.next is overwritten by its caller, but nobody fixes the original head, which still points at 2 while 2 points back at it." },
        { t: "4, 3, 2, 1, correctly", ok: false, why: "Only the outermost missing assignment matters, but it does matter: it leaves a two-node loop at the end." },
        { t: "It throws StackOverflowError for four nodes", ok: false, why: "Four frames are nothing; the problem is the leftover link, not the depth." }
      ] },
    { type: "single", q: "A list has μ = 4 nodes before its cycle and λ = 3 nodes in it. After how many moves does phase 1 of Floyd's algorithm meet?",
      options: [
        { t: "6", ok: true, why: "k is the smallest positive multiple of λ that is at least μ: 3 is too small, 6 works. CycleProof.java checks this rule on every list of up to 12 nodes." },
        { t: "4", ok: false, why: "After 4 moves slow has only just entered the cycle, and fast is one node past it." },
        { t: "3", ok: false, why: "After 3 moves slow has not even reached the cycle, and the pointers cannot meet outside it." },
        { t: "7", ok: false, why: "7 = μ + λ is an upper bound in general, but here a multiple of 3 comes earlier." }
      ] },
    { type: "multi", q: "Which statements about Floyd's algorithm are true?",
      options: [
        { t: "It compares nodes with ==, because different nodes can hold equal values", ok: true, why: "7, 7, 7 without a cycle would be reported as cyclic by a value comparison." },
        { t: "Phase 2 must compare p and slow before moving them", ok: true, why: "When the cycle starts at the head the meeting point is already the answer." },
        { t: "The meeting point of phase 1 is the first node of the cycle", ok: false, why: "It is k − μ nodes past the start; phase 2 is needed to find the start." },
        { t: "It uses O(1) extra space and does not modify the list", ok: true, why: "Three references; no marks on the nodes." },
        { t: "fast could move three nodes per step and phase 2 would still work", ok: false, why: "Phase 2 needs k to be a multiple of λ, which only speed 2 guarantees; SpeedThree.java shows phase 2 never stopping with speed 3." }
      ] },
    { type: "match", q: "Match each task with the fast-and-slow technique that solves it.",
      pairs: [
        ["The middle node (the second of two middles)", "slow +1 and fast +2, both from the head"],
        ["The split point for merge sort", "the same loop with fast starting at head.next"],
        ["The nth node from the end in one pass", "lead n nodes ahead of trail, both from a dummy"],
        ["The first node of a cycle", "after the meeting, p from the head and slow one step at a time"]
      ],
      why: "Two speeds measure halves, a fixed gap measures distance from the end, and Floyd's second phase uses the fact that the meeting came after a multiple of λ moves." },
    { type: "single", q: "Why must merge sort on a linked list split after the first middle (fast = head.next) rather than the second?",
      options: [
        { t: "With the second middle, a two-node list splits into itself and an empty list, so the recursion never shrinks", ok: true, why: "SplitPoint.java in lesson 10.4 shows [1, 2] | [] and a StackOverflowError." },
        { t: "The first middle makes the merge stable", ok: false, why: "Stability comes from taking the left list on ties (<=), not from the split point." },
        { t: "It saves one comparison per level", ok: false, why: "The difference is termination, not a constant factor." }
      ] },
    { type: "short", q: "The merge loop takes from the first list when first.val <= second.val. Which property of the merge does the <= (instead of <) give?",
      answers: ["stability", "stable", "it is stable", "the merge is stable", "stable merge"],
      why: "On a tie the node from the first list goes first, so equal keys keep their original order; merge sort built on it is stable, as BookingSort.java shows with equal departure times." },
    { type: "single", q: "Two lists share their last c nodes after a and b nodes of their own. Each pointer walks its list, then switches to the other list's head. Why do they meet on the first shared node?",
      options: [
        { t: "Both walk a + c + 1 + b steps, counting the step onto null, before reaching it", ok: true, why: "The switch makes the two walks the same length, so they arrive together; if nothing is shared, both reach null together." },
        { t: "The shorter list is walked twice", ok: false, why: "Each list is walked once by each pointer; it is the total length that matches." },
        { t: "They compare values until they match", ok: false, why: "They compare nodes; equal values in different nodes do not count." }
      ] },
    { type: "order", q: "Put the steps of reordering 1, 2, …, n into 1, n, 2, n − 1, … in O(1) space in order.",
      items: ["Find the first middle with slow and fast pointers", "Cut the list after it", "Reverse the second half", "Weave the reversed half into the first, one node at a time"],
      why: "The second half must be read from its end, which the in-place reversal provides; weaving then alternates the two halves, saving both next references before each relink." },
    { type: "multi", q: "Which statements about new LinkedHashMap<>(16, 0.75f, true) are true in Java 21?",
      options: [
        { t: "get on an existing key moves it to the most recently used end", ok: true, why: "true selects access order, and get is a documented access." },
        { t: "removeEldestEntry is called after put inserts a new key", ok: true, why: "HashMap.putVal runs the insertion hook only when it adds a mapping; an update returns earlier." },
        { t: "containsKey counts as an access", ok: false, why: "The documentation lists the accesses and says no other methods generate them." },
        { t: "Iteration starts with the most recently used key", ok: false, why: "It starts with the least recently accessed key, the eldest." },
        { t: "Calling get while iterating over keySet() throws ConcurrentModificationException", ok: true, why: "In access order get is a structural change; GetWhileIterating.java shows the exception." }
      ] },
    { type: "short", q: "Which protected method of LinkedHashMap do you override so that the map evicts its eldest entry when it grows past a capacity?",
      answers: ["removeEldestEntry", "removeEldestEntry()", "removeEldestEntry(Map.Entry eldest)", "protected boolean removeEldestEntry(Map.Entry<K,V> eldest)"],
      why: "It returns false by default; returning size() > capacity evicts the least recently used entry after each insert of a new key." },
    { type: "single", q: "Copy List with Random Pointer by weaving: after inserting every copy right after its original, where is the copy of a node x?",
      options: [
        { t: "x.next", ok: true, why: "That is the point of weaving: no map is needed, and x.next.random = x.random.next sets every random pointer." },
        { t: "x.random", ok: false, why: "x.random is an original node chosen by the input; its copy is x.random.next." },
        { t: "x.next.next", ok: false, why: "That is the next original node." }
      ] },
    { type: "single", q: "In SeatCache.java the cache of capacity 3 holds 303, 202, 101 (most recent first). Then get(101) runs, then put(404, 25). Which key is evicted?",
      options: [
        { t: "202", ok: true, why: "get(101) makes the order 101, 303, 202, so 202 is the least recently used when 404 arrives; the run's next get(202) returns −1." },
        { t: "101", ok: false, why: "101 was just read, so it is the most recently used key." },
        { t: "303", ok: false, why: "303 was written after 202, so it is more recent." }
      ] }
  ],

  lab: {
    title: "AC Coaches First end to end, then hunt a planted loop",
    problem: "RS08",
    files: ["labs/m10/PlantedCycle.java"],
    goal: `<p>Run the course harness for <a href="#/problem/RS08">AC Coaches First</a> (RS08, the original problem of practice session 2) from the empty stub to a verified RESULT line and a passing stress test. RS08 has no online judge, so this harness is the only way to check it. Then investigate a planted bug: a solution that forgets to end the non-AC group with <code>null</code>, so the train can loop back on itself. Predict on which trains the loop appears, test your prediction on every train of up to 10 coaches with Floyd's algorithm from lesson 10.3, and connect the answer to the idea of a separating test. Do this lab after practice session 2, with your own solution.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>RS08.java</code> and <code>StressRS08.java</code> with the buttons on the RS08 page, and <code>PlantedCycle.java</code> from the starter files, into one empty folder. The downloads contain your saved draft of RS08 if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m10/RS08/</code>, and <code>PlantedCycle.java</code> is in <code>labs/m10/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, before any code of yours is in it:</p><pre><code class="language-bash">java --source 21 RS08.java</code></pre><p>11 of the 18 tests fail, but 7 pass, because the stub returns the train unchanged, which is the right answer whenever the train is already in order. A test that the stub passes cannot tell a correct solution from an empty one.</p>`,
      `<p>Draw before coding. For the five visible tests, write the expected answer by hand from a drawing with two dummy heads: <code>[3, -1, 5, -2, 7]</code> gives <code>[3, 5, 7, -1, -2]</code>; <code>[-4, -8, 6]</code> gives <code>[6, -4, -8]</code>; <code>[]</code> gives <code>[]</code>; <code>[-1, -2, -3]</code> stays; <code>[2, 9, -5]</code> stays.</p>`,
      `<p>Replace the stub's <code>class Solution</code> in both files with your solution from practice session 2 (keep the class name and <code>public ListNode acCoachesFirst(ListNode head)</code>). Run both commands and compare with the expected output, then paste the RESULT line into the "Run it locally" box on the RS08 page:</p><pre><code class="language-bash">java --source 21 RS08.java
java --source 21 StressRS08.java 8 400</code></pre>`,
      `<p>Plant the bug. In both files, replace the body of your method with the body of <code>planted</code> from <code>PlantedCycle.java</code>: a correct two-dummy solution without the line <code>nonAcTail.next = null</code>. Before running, predict which of the 18 tests now fail. Then run both commands from step 4 again. The harness reports the loop instead of hanging, because a check on the returned list notices a coach it has already seen.</p>`,
      `<p>Investigation, prediction first. Open <code>PlantedCycle.java</code> and write your rule in <code>predictLoop</code>: given the coach codes, return <code>true</code> if you think the planted version returns a train that loops. Run it:</p><pre><code class="language-bash">java --source 21 PlantedCycle.java</code></pre><p>It tries all 2 047 trains of 0 to 10 coaches (every pattern of AC and non-AC), detects a loop in each result with Floyd's two phases, and prints the first train where your rule is wrong. Refine the rule until it disagrees on 0 trains. The last line uses phase 2 to find where the loop starts on <code>[3, -1, 5, -2, 7]</code>: trace that train by hand and check μ and λ.</p>`,
      `<p>Put your own solution back into <code>RS08.java</code> and <code>StressRS08.java</code> and rerun step 4, so that your files end in the correct state.</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines, the counts and the trial numbers must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution:</p>
${term(GOOD_RUN)}
<p>Step 5, the planted bug (cut to the first failure and the passing tests 10 and 11):</p>
${term(PLANTED_RUN)}
<p>Step 6, with <code>predictLoop</code> still returning <code>false</code>:</p>
${term(RULE_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT RS08 s0o0dt92 18/18 111111111111111111 0x7rht9</code>, and the stress test with <code>STRESS PASS RS08 400 seed 8</code>; pasting the RESULT line on the RS08 page records the attempt as passed locally. The planted run must end with <code>RESULT RS08 s0o0dt92 9/18 001111101110001000 0c2rah8</code> and the stress test must stop at trial 49 on <code>[-3,3]</code>. The rule that disagrees on 0 trains is: the train contains at least one non-AC coach and its last coach is AC. The last non-AC coach keeps its old <code>next</code>, which is <code>null</code> only when it was the last coach; otherwise it points at an AC coach that is already in the front group, and the train loops. That is why tests 10 and 11 pass: both trains end with a non-AC coach. The last line must report the loop starting at coach 7 with μ = 2 and λ = 3: 3 → 5 → 7 → −1 → −2 → back to 7.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it, and check again with java -version." },
      { problem: "Every test fails with threw NoSuchMethodException: No method acCoachesFirst taking 1 arguments in class Solution, and the RESULT line reads 0/18.", fix: "The harness calls the method by its exact name and signature. Keep class Solution and public ListNode acCoachesFirst(ListNode head), and do not rename the class or add parameters." },
      { problem: "Tests fail with actual: \"a new node appeared: relink the original coaches instead of creating nodes\", and the RESULT line reads 1/18 (only the empty train passes).", fix: "Your solution copies the codes into new ListNode objects. The contract asks for the original nodes to be relinked in O(1) extra space: append each existing node to the tail of its group behind two dummy heads, end the non-AC group with null, and join the groups." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep the folder: <code>PlantedCycle.java</code> is a small template for checking a hypothesis about a bug against every small input, and its <code>loopStart</code> method is a reusable loop check for any list your code returns.</p>`,
    reflection: "The stub passed 7 of the 18 tests and the planted bug 9. Which of those tests could never separate a correct solution from the planted one, what do the separating tests have in common, and which item of your edge-case checklist would have made you write such a test before running anything?"
  },

  summary: `<p><b>Nodes and references (10.1).</b> A list changes only when a node's <code>next</code> (or <code>prev</code>) is assigned; <code>p = p.next</code> and <code>p = null</code> change nothing. Draw the arrows first and number the ones that change. Insert after p: <code>x.next = p.next; p.next = x;</code>. Remove after p: <code>p.next = p.next.next;</code>. A dummy head gives the head a predecessor; return <code>dummy.next</code>. Doubly linked with sentinels: insert is four assignments, remove two, no <code>null</code> checks. Compare nodes with <code>==</code>.</p>
<p><b>Reversal (10.2).</b> Save next, turn <code>curr.next = prev</code>, move prev, move curr; return prev. Invariant: prev heads the reversed part, curr the untouched rest, nothing joins them. Recursive: reverse the rest, <code>head.next.next = head; head.next = null;</code>, O(n) stack. A piece: loop count times from <code>first = before.next</code>, then <code>before.next = prev; first.next = curr;</code>. Groups of k: probe k nodes first. Rotation: <code>k %= n</code>, cut, reconnect.</p>
<p><b>Fast and slow (10.3).</b> slow +1, fast +2, test <code>fast != null &amp;&amp; fast.next != null</code>. Middle: fast from head gives the second middle, from head.next the first. nth from the end: a gap of n from a dummy, stop when <code>lead.next == null</code>. Floyd: inside the cycle the gap shrinks by one per move, so they meet; after k moves k is a multiple of λ (the smallest positive one at least μ), so p from the head and slow from the meeting point meet at the start after μ moves. O(n) time, O(1) space.</p>
<p><b>Merging, splitting, sorting (10.4).</b> Merge behind a dummy and a tail, <code>&lt;=</code> for stability, one link for the leftover. Split after the first middle and cut. Merge sort: O(n log n), O(log n) stack. Palindrome and reorder: split, reverse the second half, compare or weave (restore after comparing). Intersection: switch heads; both walk a + b + c + 1. Adding digits: loop while a list or the carry remains.</p>
<p><b>Designs (10.5).</b> LRU = <code>HashMap&lt;key, node&gt;</code> + doubly linked list with sentinels, nodes store keys; get moves to the front; put looks up first, then updates or evicts <code>tail.prev</code> from both and inserts. <code>LinkedHashMap(16, 0.75f, true)</code> + <code>removeEldestEntry</code> returning <code>size() &gt; capacity</code>. Random pointers: a map from original to copy, or weave copies in (copy of x is <code>x.next</code>) and unweave.</p>`,

  cheatsheet: `<p><b>Choosing the technique</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Technique</th><th>Invariant</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Remove or insert nodes; the head may change</td><td>Dummy head, prev looks at prev.next</td><td>dummy.next .. prev is final; prev.next is next to examine</td><td>O(n), O(1)</td></tr>
<tr><td>Reverse all, a range, or every k nodes</td><td>Three pointers; reconnect both ends of a piece</td><td>prev = reversed part, curr = untouched rest</td><td>O(n), O(1)</td></tr>
<tr><td>Middle, or split in halves</td><td>slow +1, fast +2</td><td>after k moves: slow #k, fast #2k</td><td>O(n), O(1)</td></tr>
<tr><td>nth from the end, one pass</td><td>Gap of n from a dummy</td><td>lead is n ahead of trail</td><td>O(n), O(1)</td></tr>
<tr><td>Cycle, or where it starts</td><td>Floyd, two phases</td><td>gap shrinks by 1; k is a multiple of λ</td><td>O(n), O(1)</td></tr>
<tr><td>Two sorted lists</td><td>Merge behind a dummy</td><td>dummy.next .. tail sorted, ≤ all waiting</td><td>O(m + n), O(1)</td></tr>
<tr><td>Sort a list</td><td>Merge sort, first-middle split</td><td>both halves non-empty</td><td>O(n log n), O(log n) stack</td></tr>
<tr><td>Palindrome or reorder in O(1) space</td><td>Split, reverse second half, compare or weave</td><td>halves independent after the cut</td><td>O(n), O(1)</td></tr>
<tr><td>O(1) get and put, evict least recent</td><td>HashMap + doubly linked list with sentinels</td><td>same keys in both; list in order of use</td><td>O(1) average, O(capacity)</td></tr>
<tr><td>Copy with random pointers</td><td>Map original → copy, or weave</td><td>one copy per node; copies point only at copies</td><td>O(n); O(n) or O(1) extra</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// dummy head, edit while walking
ListNode dummy = new ListNode(0, head), prev = dummy;
while (prev.next != null) { if (drop(prev.next)) prev.next = prev.next.next; else prev = prev.next; }
return dummy.next;

// reversal
ListNode prev = null, curr = head;
while (curr != null) { ListNode next = curr.next; curr.next = prev; prev = curr; curr = next; }
return prev;

// Floyd: first node of the cycle, or null
ListNode slow = head, fast = head;
while (fast != null &amp;&amp; fast.next != null) {
    slow = slow.next; fast = fast.next.next;
    if (slow == fast) { ListNode p = head; while (p != slow) { p = p.next; slow = slow.next; } return p; }
}
return null;

// merge two sorted lists
ListNode dummy = new ListNode(), tail = dummy;
while (a != null &amp;&amp; b != null) { if (a.val &lt;= b.val) { tail.next = a; a = a.next; } else { tail.next = b; b = b.next; } tail = tail.next; }
tail.next = (a != null) ? a : b;
return dummy.next;

// LRU in Java: the shortcut
class Lru&lt;K, V&gt; extends LinkedHashMap&lt;K, V&gt; {
    private final int capacity;
    Lru(int capacity) { super(16, 0.75f, true); this.capacity = capacity; }
    @Override protected boolean removeEldestEntry(Map.Entry&lt;K, V&gt; eldest) { return size() &gt; capacity; }
}</code></pre>
<p><b>Traps</b></p>
<ul>
<li>Save <code>next</code> before overwriting <code>curr.next</code>; assign the arrows that only read first.</li>
<li>Return <code>dummy.next</code>, never <code>head</code>, after the head may have changed; never return the dummy itself.</li>
<li>End every rebuilt list with <code>null</code>, or it may loop (RS08); cut after splitting.</li>
<li><code>fast != null</code> before <code>fast.next != null</code>; compare nodes with <code>==</code>, not values.</li>
<li>Phase 2 compares before moving (μ may be 0); the meeting point is not the answer.</li>
<li>Merge sort splits after the <i>first</i> middle (<code>fast = head.next</code>).</li>
<li>Recursion over a list is O(n) stack: 100 000 nodes overflowed the default stack in a JDK 21 test.</li>
<li>LRU: look up before checking "full"; evict from the list <i>and</i> the map; a get and an update are uses; <code>size() &gt; capacity</code>.</li>
</ul>
<p><b>Java costs</b></p>
<table>
<thead><tr><th>Operation</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Own nodes: insert or remove next to a held node</td><td>O(1)</td></tr>
<tr><td><code>LinkedList.get(i)</code>, <code>add(i, x)</code>, <code>remove(i)</code></td><td>O(min(i, n − i)): walks from the nearer end</td></tr>
<tr><td><code>LinkedList.sort</code> (inherited <code>List.sort</code>)</td><td>copies to an array, TimSort, writes back: O(n log n), O(n) extra</td></tr>
<tr><td><code>LinkedHashMap</code> get and put</td><td>O(1) average; access order moves the entry</td></tr>
<tr><td>Memory per <code>ListNode</code></td><td>about 24 bytes per value (JDK 21, measured), against 4 in an <code>int[]</code></td></tr>
</tbody>
</table>`,

  references: [
    { title: "Java SE 21 API: LinkedHashMap", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/LinkedHashMap.html" },
    { title: "Java SE 21 API: LinkedList", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/LinkedList.html" },
    { title: "CP-Algorithms: Floyd's linked list cycle finding algorithm", url: "https://cp-algorithms.com/others/tortoise_and_hare.html" },
    { title: "Laaksonen, Competitive Programmer's Handbook (chapter 3 merge sort; chapter 16 cycle detection)", url: "https://cses.fi/book/book.pdf" }
  ]
};
