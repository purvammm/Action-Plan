// Lesson 10.2 · Reversal. Outputs recorded with Java 21.0.13 from the files in
// practice/examples/m10-l2/.
const node = (x, y, label, cls = "c-box", w = 56) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="34" rx="6"/><text class="t" x="${x + w / 2}" y="${y + 22}" text-anchor="middle">${label}</text>`;
const link = (x1, y1, x2, y2, cls = "ar") => `<path class="${cls}" d="M ${x1} ${y1} L ${x2} ${y2}"/>`;
const tag = (x, y, label) => `<text class="t-s" x="${x}" y="${y}" text-anchor="middle">${label}</text>${link(x, y + 5, x, y + 15)}`;

export default {
  id: "m10-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m10-l1", "m04-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>To reverse a linked list you walk along it once and turn every arrow around as you pass it. Before you turn an arrow you save where it pointed, because that saved reference is the only way back to the rest of the list. The same few lines also reverse just a piece of a list, or every block of k nodes, as long as you reconnect the two ends of each piece afterwards.</p>`,
  analogy: {
    text: `<p>A dead-end siding. A shunting engine pushes coaches into the siding one at a time, and when it pulls them out again the last coach in is the first out, so the block comes back reversed. Reversing a list works the same way: each coach you take from the front of the untouched train goes onto the front of the reversed block.</p>`,
    limit: `<p>A siding needs room for the whole block, while the pointer version needs no extra space at all: it reuses the coaches' own couplings and holds just three references at any moment.</p>`
  },
  how: `<p><b>The three-pointer loop.</b> Keep <code>prev</code> (the head of the part already reversed, <code>null</code> at the start) and <code>curr</code> (the head of the part not touched yet, <code>head</code> at the start). Each iteration runs four lines, always in this order: <code>ListNode next = curr.next;</code> saves the rest; <code>curr.next = prev;</code> turns one link around; <code>prev = curr;</code> grows the reversed part; <code>curr = next;</code> shrinks the rest. When <code>curr</code> is <code>null</code>, every link has been turned and <code>prev</code> is the old last node, the new head. The first diagram shows the state halfway: two separate lists, with no link between them. That is the invariant.</p>
<p><b>Why the order is fixed.</b> The second line overwrites <code>curr.next</code>, the only reference to the rest of the list, so the first line must have saved it. The last two lines must move <code>prev</code> before <code>curr</code>, because <code>prev = curr</code> needs the old value of <code>curr</code>. Returning <code>curr</code> instead of <code>prev</code> returns <code>null</code>.</p>
<p><b>Recursive reversal.</b> Trust the recursion, as in lesson 4.2: <code>reverseRecursive(head.next)</code> reverses everything after <code>head</code> and returns its new head. The node <code>head.next</code> was the first node of that rest, so it is now its last node, and <code>head</code> still points at it (third diagram). <code>head.next.next = head</code> hangs <code>head</code> after it, and <code>head.next = null</code> makes <code>head</code> the end. Only the outermost call really needs that last line, because every inner call's <code>head.next</code> is overwritten by its caller; without it, the old first node and the second point at each other and the list never ends. The cost is one stack frame per node: with the default thread stack on JDK 21 here, 10 000 nodes reversed fine and 100 000 threw <code>StackOverflowError</code> (<code>DeepRecursion.java</code>).</p>
<p><b>Reversing a piece.</b> To reverse <code>count</code> nodes that follow a node <code>before</code>, remember <code>first = before.next</code>, run the loop <code>count</code> times starting from <code>curr = first</code>, then reconnect both ends (second diagram): <code>before.next = prev</code> (the piece's new first node) and <code>first.next = curr</code> (the old first node is now the piece's last, and <code>curr</code> is the first node after the piece). For "reverse positions left to right" (LeetCode 92), walk <code>left − 1</code> steps from a dummy to find <code>before</code>, so that a piece starting at the head needs no special case.</p>
<p><b>Groups of k.</b> Reversing every block of k nodes (LeetCode 25) repeats the piece reversal: before each block, probe k nodes ahead to check that a full block exists; if not, leave the short tail as it is. After each block, the block's new last node (the old <code>first</code>) is the <code>before</code> of the next block. Every node is probed once and reversed once, so the whole run is O(n).</p>
<p><b>Rotating a list.</b> Rotating right by k (LeetCode 61) moves the last k nodes to the front. Count the length n and find the last node, reduce <code>k %= n</code> (k can be far larger than n), walk to the new last node, n − k − 1 steps from the head, then cut after it and hang the old front after the old last node. It is a cut and a reconnect, like a piece reversal without the reversal.</p>`,
  diagrams: [
    {
      id: "reversal-invariant", title: "Halfway through: two separate lists",
      alt: "The list 1, 2, 3, 4 after two iterations of the loop. On the left the reversed part: 2 points to 1 and 1 points to null, with prev on 2. On the right the untouched rest: 3 points to 4 and 4 points to null, with curr on 3. No arrow joins the two parts. The next iteration saves next = 4, points 3 at 2, then moves prev onto 3 and curr onto 4.",
      svg: `<svg viewBox="0 0 600 200" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="10" y="92">null</text>${link(70, 87, 42, 87)}${node(70, 70, "1", "c-hl")}${link(180, 87, 132, 87)}${node(180, 70, "2", "c-hl")}
${tag(208, 46, "prev")}${tag(358, 46, "curr")}
${node(330, 70, "3")}${link(386, 87, 434, 87)}${node(440, 70, "4")}${link(496, 87, 534, 87)}<text class="t-s" x="540" y="92">null</text>
${link(70, 116, 236, 116, "ln")}${link(330, 116, 496, 116, "ln")}
<text class="t-s" x="153" y="134" text-anchor="middle">reversed part, headed by prev</text>
<text class="t-s" x="413" y="134" text-anchor="middle">untouched rest, headed by curr</text>
<text class="t-s" x="10" y="168">No arrow joins the parts. Next: save next = 4, point 3 at 2,</text>
<text class="t-s" x="10" y="186">then prev = 3 and curr = 4. After the last node, prev is the new head.</text>
</svg>`
    },
    {
      id: "piece-reconnect", title: "Reversing a piece, then reconnecting both ends",
      alt: "Top row, before: 1, 2, 3, 4, 5, then null, with before on 1 and first on 2; the piece 2, 3, 4 is highlighted. Bottom row, after running the loop three times and reconnecting: 1, 4, 3, 2, 5, then null. The arrow from 1 to 4 is labelled before.next = prev, and the arrow from 2 to 5 is labelled first.next = curr. prev is on 4, curr on 5, and first, the old first node of the piece, is now its last node.",
      svg: `<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="10" y="20">before</text>
${tag(78, 38, "before")}${tag(178, 38, "first")}
${node(50, 58, "1")}${link(106, 75, 144, 75)}${node(150, 58, "2", "c-hl")}${link(206, 75, 244, 75)}${node(250, 58, "3", "c-hl")}${link(306, 75, 344, 75)}${node(350, 58, "4", "c-hl")}${link(406, 75, 444, 75)}${node(450, 58, "5")}${link(506, 75, 534, 75)}<text class="t-s" x="540" y="80">null</text>
<text class="t t-b" x="10" y="132">after the loop (count = 3) and the two reconnections</text>
${tag(78, 150, "before")}${tag(178, 150, "prev")}${tag(378, 150, "first")}${tag(478, 150, "curr")}
${node(50, 170, "1")}${link(106, 187, 144, 187)}${node(150, 170, "4", "c-hl")}${link(206, 187, 244, 187)}${node(250, 170, "3", "c-hl")}${link(306, 187, 344, 187)}${node(350, 170, "2", "c-hl")}${link(406, 187, 444, 187)}${node(450, 170, "5")}${link(506, 187, 534, 187)}<text class="t-s" x="540" y="192">null</text>
<text class="t-s" x="125" y="226" text-anchor="middle">before.next = prev</text>
<text class="t-s" x="425" y="226" text-anchor="middle">first.next = curr</text>
</svg>`
    },
    {
      id: "recursive-reversal", title: "What the recursive call hands back",
      alt: "Top row: after newHead = reverseRecursive(head.next) on the list 1, 2, 3, 4. The rest is already reversed: 4 points to 3, 3 to 2, and 2 to null, with newHead on 4. The node 1, labelled head, still points up to 2, which is head.next. Bottom row: after head.next.next = head and head.next = null, the list is 4, 3, 2, 1, then null.",
      svg: `<svg viewBox="0 0 600 260" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="10" y="20">after newHead = reverseRecursive(head.next)</text>
${tag(118, 38, "newHead")}${tag(338, 38, "head.next")}
${node(90, 58, "4")}${link(146, 75, 194, 75)}${node(200, 58, "3")}${link(256, 75, 304, 75)}${node(310, 58, "2")}${link(366, 75, 404, 75)}<text class="t-s" x="410" y="80">null</text>
${node(310, 130, "1", "c-alt")}${link(338, 130, 338, 98)}
<text class="t-s" x="378" y="152">head (still points at 2)</text>
<text class="t t-b" x="10" y="200">after head.next.next = head; head.next = null;</text>
${node(90, 214, "4")}${link(146, 231, 194, 231)}${node(200, 214, "3")}${link(256, 231, 304, 231)}${node(310, 214, "2")}${link(366, 231, 414, 231)}${node(420, 214, "1", "c-alt")}${link(476, 231, 504, 231)}<text class="t-s" x="510" y="236">null</text>
</svg>`
    }
  ],
  example: {
    title: "The return run, and shunting in blocks",
    tabs: [
      { label: "ReturnJourney.java", file: "practice/examples/m10-l2/ReturnJourney.java",
        output: "outward: Mumbai > Kalyan > Nashik > Bhusawal > Akola > Nagpur\n  prev = Mumbai                                               curr = Kalyan > Nashik > Bhusawal > Akola > Nagpur\n  prev = Kalyan > Mumbai                                      curr = Nashik > Bhusawal > Akola > Nagpur\n  prev = Nashik > Kalyan > Mumbai                             curr = Bhusawal > Akola > Nagpur\n  prev = Bhusawal > Nashik > Kalyan > Mumbai                  curr = Akola > Nagpur\n  prev = Akola > Bhusawal > Nashik > Kalyan > Mumbai          curr = Nagpur\n  prev = Nagpur > Akola > Bhusawal > Nashik > Kalyan > Mumbai curr = null\nreturn:  Nagpur > Akola > Bhusawal > Nashik > Kalyan > Mumbai\nMumbai was the head; now its next is null\nreversed again, recursively: Mumbai > Kalyan > Nashik > Bhusawal > Akola > Nagpur\n" },
      { label: "SidingShunt.java", file: "practice/examples/m10-l2/SidingShunt.java",
        output: "rake:              [1, 2, 3, 4, 5, 6, 7, 8]\nblocks of 3:       [3, 2, 1, 6, 5, 4, 7, 8]\nblocks of 4:       [4, 3, 2, 1, 8, 7, 6, 5]\nblocks of 9:       [1, 2, 3, 4, 5, 6, 7, 8]\nroster:            [11, 12, 13, 14, 15]\nrotate right by 2: [14, 15, 11, 12, 13]\nrotate right by 7: [14, 15, 11, 12, 13]\n" }
    ],
    note: `<p>Run them with <code>java --source 21 ReturnJourney.java</code> and <code>java --source 21 SidingShunt.java</code>. The lines printed inside the loop are the invariant: after every iteration, <code>prev</code> is the reversed part and <code>curr</code> the untouched rest, and together they always hold all six stations. No node is created: the return run reuses the outward run's nodes, which is why Mumbai, the old head, ends up pointing at <code>null</code>. In <code>SidingShunt</code>, blocks of 3 leave the short block 7, 8 as it is, and a block size larger than the rake changes nothing. Rotating by 7 equals rotating by 2 because 7 mod 5 = 2.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The reversal loop runs on 1, 2, 3, 4 and is stopped after exactly two full iterations. What are <code>prev</code> and <code>curr</code>, each written as the list that starts at it? Answer as <code>prev curr</code>, for example <code>[1] [2, 3, 4]</code>.</p>`,
      answer: "[2, 1] [3, 4]", accept: ["[2, 1] [3, 4]", "[2,1] [3,4]", "2 1 3 4", "[2, 1], [3, 4]", "prev = [2, 1], curr = [3, 4]"],
      explain: `<p>Each iteration moves one node from the front of the rest to the front of the reversed part: after one, <code>prev</code> = [1] and <code>curr</code> = [2, 3, 4]; after two, <code>prev</code> = [2, 1] and <code>curr</code> = [3, 4]. Node 2 now points at 1, and nothing points from the reversed part into the rest. <code>TwoSteps.java</code> prints <code>prev = [2, 1], curr = [3, 4]</code>.</p>` },
    { type: "choose", q: `<p>The recursive reversal is written without its last line, <code>head.next = null;</code>. What happens on 1, 2, 3, 4?</p>`,
      options: [
        { t: "The old head 1 still points at 2 while 2 points back at 1, so the result loops: 4, 3, 2, 1, 2, 1, …", ok: true, why: "Every inner call's head.next is overwritten by its caller, but nobody overwrites the outermost head's link. RecursionLink.java prints [4, 3, 2, 1, 2, 1, 2, 1, ...] when printing is capped at eight values." },
        { t: "It still works, because every caller overwrites head.next anyway", ok: false, why: "True for every call except the outermost one: no caller fixes the original head's next, and that link closes a loop." },
        { t: "It throws NullPointerException on the last node", ok: false, why: "The base case returns before head.next.next is touched; the bug is a loop, not an exception." },
        { t: "The list is reversed except for the last node", ok: false, why: "Every link is turned; one extra old link survives, which makes the result cyclic." }
      ] },
    { type: "fixbug", q: `<p>This rotation closes the list into a ring and then finds the new head, but printing its result never ends: rotating 1, 2, 3, 4, 5 right by 2 prints 4, 5, 1, 2, 3, 4, 5, 1, … Which line is missing just before <code>return newHead;</code>?</p>`,
      code: "k %= n;\nlast.next = head;                         // close the ring\nListNode newTail = head;\nfor (int i = 0; i < n - k - 1; i++) newTail = newTail.next;\nListNode newHead = newTail.next;\nreturn newHead;",
      answer: "newTail.next = null;",
      accept: ["newTail.next = null;", "newTail.next = null", "newTail.next=null;"],
      explain: `<p>Closing the ring made every node reachable from every other, so the ring must be cut again after the new last node. <code>RingCut.java</code> prints <code>buggy: [4, 5, 1, 2, 3, 4, 5, 1, ...]</code> and <code>fixed: [4, 5, 1, 2, 3]</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m10-l2/TwoSteps.java", run: true, output: "prev = [2, 1], curr = [3, 4]\n" },
    { file: "practice/examples/m10-l2/RecursionLink.java", run: true, output: "with head.next = null:    [4, 3, 2, 1]\nwithout head.next = null: [4, 3, 2, 1, 2, 1, 2, 1, ...]\n" },
    { file: "practice/examples/m10-l2/RingCut.java", run: true, output: "buggy: [4, 5, 1, 2, 3, 4, 5, 1, ...]\nfixed: [4, 5, 1, 2, 3]\n" },
    { file: "practice/examples/m10-l2/DeepRecursion.java", run: false }
  ],
  mistakes: [
    { mistake: `<p>Turning the link before saving it: <code>curr.next = prev;</code> and then <code>curr = curr.next;</code>.</p>`, fix: `<p>After the turn, <code>curr.next</code> points backwards, so the loop walks into the reversed part and the rest of the list is lost. Save <code>next = curr.next</code> first (P0206#w1).</p>` },
    { mistake: `<p>Returning <code>curr</code> at the end.</p>`, fix: `<p>The loop ends when <code>curr</code> is <code>null</code>; the new head is <code>prev</code>. A one-node list returns <code>null</code> with this bug (P0206#w2).</p>` },
    { mistake: `<p>Leaving out <code>head.next = null</code> in the recursive version.</p>`, fix: `<p>The old head keeps pointing at the second node, which now points back at it: a two-node loop at the end of the result (P0206#w3).</p>` },
    { mistake: `<p>Reversing a piece and forgetting to reconnect its far end.</p>`, fix: `<p>After the loop, the piece's new last node (the old <code>first</code>) points at <code>null</code>, so every node after the piece is lost. Write both reconnections, <code>before.next = prev</code> and <code>first.next = curr</code> (P0092#w2).</p>` },
    { mistake: `<p>Walking k steps to rotate a list without reducing <code>k %= n</code>.</p>`, fix: `<p>k can be up to 2·10⁹ in LeetCode 61, so the walk takes seconds, and a formula such as n − k − 1 goes negative. Count n first, then rotate by <code>k % n</code>, and return early when it is 0.</p>` }
  ],
  production: `<p>In-place reversal shows up where items are collected in last-in, first-out order and must be handed on in arrival order. The Linux kernel's lock-free <code>llist</code> lets producers push nodes onto the front of a singly linked list; a consumer takes the whole chain at once and calls <code>llist_reverse_order</code> to turn it back into arrival order, which is exactly the three-pointer loop. Undo histories and browser-style back and forward lists use the same push-and-reverse thinking. Most application code never reverses a list by hand: <code>Collections.reverse</code> swaps elements of a <code>List</code> in O(n), a <code>Deque</code> can be read from either end with <code>descendingIterator</code>, and Java 21's sequenced collections add a <code>reversed()</code> view that copies nothing.</p>
<p>Two engineering points carry over from the lesson. Prefer the iterative version in production code: Java does not remove tail calls, and the recursive version failed at 100 000 nodes here. And reversal destroys the original order, so if other code still holds the list, reverse a copy or reverse it back afterwards. In Rail Saathi, the return run of a train is the outward route reversed, and a shunting plan that moves coaches through a dead-end siding reverses them block by block.</p>`,
  deeper: `<p><b>Head insertion.</b> LeetCode 92 can also be solved with one loop that never builds a separate reversed piece: keep <code>before</code> and <code>tail = before.next</code> fixed, and right − left times move the node after <code>tail</code> to just after <code>before</code>. Each move is three assignments, and the piece grows reversed at the front.</p>
<p><b>Doubly linked lists.</b> Reversing one means swapping <code>prev</code> and <code>next</code> in every node and returning the old tail. Often you need no reversal at all, because you can walk the <code>prev</code> links; <code>java.util.LinkedList</code>'s <code>descendingIterator</code> does exactly that.</p>
<p><b>Immutable lists.</b> In functional languages lists are immutable, so <code>reverse</code> builds a new list in O(n) time and space by pushing each element onto the front of an accumulator. It is the same algorithm with new nodes instead of turned links, and the tail-recursive form <code>rev(rest, acc)</code> runs in constant stack only in languages that remove tail calls.</p>
<p><b>Faster than O(n) per operation.</b> If a program must reverse many ranges of a long sequence, each reversal costing O(length) is too slow. An implicit treap or a splay tree stores the sequence with a lazy "reversed" flag on subtrees and reverses any range in O(log n) expected or amortised time: CSES Substring Reversals is the standard exercise.</p>`,
  interview: {
    answer: `<p>"I'd reverse it in place with three pointers. prev starts at null and curr at the head. In each step I save curr.next in next, point curr.next back at prev, then move prev to curr and curr to next. The invariant is that prev heads the part I've already reversed and curr heads the part I haven't touched, and there's no link between the two, so nothing is ever lost. When curr is null every link has been turned and prev is the new head. That's O(n) time and O(1) extra space, and no new nodes. I could write it recursively too: reverse the rest, then hang the head after head.next and set head.next to null; it's correct by induction, but it uses O(n) stack, so for long lists I'd use the loop. If the question were a sublist or groups of k, I'd run the same loop for that many nodes from a dummy and then reconnect both ends of the piece. I'd test an empty list, one node and two nodes."</p>`,
    followups: [
      { q: "How do you reverse only positions left to right?", a: "Put a dummy in front, walk left − 1 steps to the node before the piece, remember the piece's first node, run the loop right − left + 1 times, then set before.next = prev and first.next = curr. One pass, O(1) space, and left = 1 needs no special case thanks to the dummy." },
      { q: "When would the recursive version fail?", a: "On long lists: every node adds a stack frame, and Java doesn't remove tail calls. With the default stack, 100 000 nodes overflowed in my test, while 10 000 worked; the iterative loop has no such limit." }
    ]
  },
  recall: {
    line: "Save next, turn curr.next to prev, move prev, move curr; return prev. For a piece: loop count times, then before.next = prev and first.next = curr.",
    cards: [
      { front: "Which cues point to in-place reversal of a linked list?", back: "'Reverse' all or part of a list (a range, every k nodes), or O(1)-space tasks that compare or weave the two halves: palindrome check, reorder from both ends." },
      { front: "Invariant of the three-pointer reversal?", back: "prev heads the reversed part (nodes passed, now pointing backwards), curr heads the untouched rest, and no link joins them; together they hold every node." },
      { front: "Cost of iterative and recursive reversal?", back: "Both O(n) time. Iterative O(1) extra space; recursive O(n) stack frames (100 000 nodes overflowed the default stack in a JDK 21 test)." },
      { front: "After reversing a piece that starts at first = before.next, which two links reconnect it?", back: "before.next = prev (the piece's new first node) and first.next = curr (the first node after the piece)." },
      { front: "Java trap in the recursive reversal?", back: "Forgetting head.next = null leaves the old head and the second node pointing at each other: the result loops." }
    ]
  },
  references: [
    { title: "Java SE 21 API: Collections.reverse", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Collections.html#reverse(java.util.List)" },
    { title: "Java SE 21 API: SequencedCollection.reversed", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/SequencedCollection.html#reversed()" }
  ],
  quick: [
    { type: "order", q: "Put the four lines of one iteration of the reversal loop in order.",
      items: ["ListNode next = curr.next;", "curr.next = prev;", "prev = curr;", "curr = next;"],
      why: "Save the rest before overwriting curr.next, turn the link, then move prev before curr, because prev = curr needs curr's old value." },
    { type: "short", q: "The reversal loop has ended because curr is null. Which variable holds the new head?",
      answers: ["prev"], why: "prev is the last node the loop turned around, the old tail; curr is null." },
    { type: "single", q: "You reverse the piece after before, where first = before.next, by running the loop count times. Which line reconnects the piece's far end to the rest of the list?",
      options: [
        { t: "first.next = curr;", ok: true, why: "first is now the piece's last node, and curr is the first node after the piece." },
        { t: "before.next = curr;", ok: false, why: "That would skip the whole piece; before must point at prev, the piece's new first node." },
        { t: "prev.next = curr;", ok: false, why: "prev is the piece's new first node; its next already points into the piece." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Reverse\" a list, a range of positions, or every block of k nodes, in place",
      "An O(1)-space task that compares or weaves the two halves of a list: palindrome check, reorder from both ends",
      "Digits or items stored in the opposite order to the one you must process (add numbers stored most significant digit first)",
      "Rotate, cut or splice a stretch of a list and reconnect its ends"
    ],
    not: [
      "Not when you only need to read the list backwards and must not change it: push onto an ArrayDeque, recurse, or walk prev links in a doubly linked list",
      "Not for arrays: swap values from both ends with two pointers (lesson 6.2)",
      "Not when other code still uses the list's order: reverse a copy, or reverse back afterwards"
    ]
  },
  idea: "Walk the list once and turn each link around as you pass it, holding the rest of the list in a saved reference so that nothing is ever unreachable.",
  invariant: "// prev heads the reversed part (nodes already passed, now pointing backwards); curr heads the untouched rest; no link joins the two",
  correctness: `<p><b>Iterative reversal</b> (loop invariant). Claim: before each iteration, <code>prev</code> is the head of the reversed list of the nodes already passed, <code>curr</code> is the head of the untouched rest in its original order, and no link joins the two. <i>Initialisation:</i> <code>prev = null</code> is the empty reversed list and <code>curr = head</code> is the whole list. <i>Maintenance:</i> <code>next = curr.next</code> keeps the rest after <code>curr</code> reachable; <code>curr.next = prev</code> makes <code>curr</code> the new front of the reversed part; <code>prev = curr</code> and <code>curr = next</code> restore the claim with one node moved from the rest to the reversed part, and the only link that changed now points from <code>curr</code> into the reversed part. <i>Termination:</i> each iteration moves one node, so after n iterations <code>curr</code> is <code>null</code>, the reversed part holds every node, and <code>prev</code> is its head.</p>
<p><b>Recursive reversal</b> (induction on the length). Lists of length 0 or 1 are their own reversal. For length n ≥ 2, assume the call reverses the rest (length n − 1) and returns its head. Before the call, <code>head.next</code> was the first node of the rest, so afterwards it is the rest's last node, pointing at <code>null</code>. <code>head.next.next = head</code> appends <code>head</code>, and <code>head.next = null</code> ends the list there, giving the reversal of all n nodes.</p>
<p><b>A piece.</b> Running the loop <code>count</code> times from <code>first</code> reverses exactly that piece (the same invariant, stopped early), leaves <code>prev</code> on its new first node and <code>curr</code> on the node after it. The two reconnections restore one chain: before → reversed piece → rest.</p>`,
  cost: `<p><b>Iterative:</b> n iterations of four assignments: O(n) time, O(1) extra space, no allocation. <b>Recursive:</b> O(n) time and O(n) stack frames; Java has no tail-call elimination, and on JDK 21 with the default stack 100 000 nodes overflowed (<code>DeepRecursion.java</code>). <b>A piece of length m after a walk of left − 1 steps:</b> O(left + m). <b>Groups of k:</b> each node is passed once by the probe and once by the reversal: O(n) time, O(1) space, whatever k is. <b>Rotation:</b> one pass to count and find the last node, then at most n more steps: O(n), with <code>k %= n</code> so that a huge k adds nothing. The alternative with a stack (push every node onto an <code>ArrayDeque</code>, pop to relink) is O(n) time but O(n) extra space, each <code>push</code> and <code>pop</code> being amortised O(1).</p>`,
  template: {
    file: "practice/templates/m10-l2.java",
    varies: `<p>What varies: where the reversed piece starts (the head, after a walk of left − 1 steps from a dummy, every k nodes, the second half), how many nodes it holds (all, right − left + 1, k), whether a short piece is reversed or left alone, and what happens next (return it, reconnect it, compare it with the first half, or weave it in).</p>`
  },
  trace: {
    widget: "linked-list", engine: "reverse",
    input: { list: [3, 6, 9, 12] },
    intro: `<p>Predict each step before it happens: which node <code>next</code> saves, where <code>curr</code>'s arrow points after it is turned, and where <code>curr</code> moves. Watch the two braces: after every iteration the reversed part and the untouched rest are separate lists that together hold every node.</p>`,
    second: { input: { list: [7, 3, 9] }, columns: ["prev", "curr"],
      intro: `<p>Now fill the table for a second input without the visualiser. Write <code>prev</code> and <code>curr</code> as the lists that start at them, for example <code>[5, 1]</code>, or <code>null</code>. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put reverseAfter in order and indent it: reverse count nodes after before, then reconnect",
    lines: [
      { code: "static ListNode reverseAfter(ListNode before, int count) {", indent: 0 },
      { code: "ListNode first = before.next, prev = null, curr = first;", indent: 1 },
      { code: "for (int i = 0; i < count; i++) {", indent: 1 },
      { code: "ListNode next = curr.next;", indent: 2 },
      { code: "curr.next = prev;", indent: 2 },
      { code: "prev = curr;", indent: 2 },
      { code: "curr = next;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "before.next = prev;", indent: 1 },
      { code: "first.next = curr;", indent: 1 },
      { code: "return first;", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "for (int i = 0; i <= count; i++) {", indent: 1, defect: "off-by-one", why: "That runs the loop count + 1 times: it reverses one node too many, and at the end of the list it reads curr.next on null." },
      { code: "first.next = prev;", indent: 1, defect: "invariant", why: "prev is the piece's new first node, so the piece's last node would point back into the piece: a loop, and the rest of the list is lost." },
      { code: "return prev;", indent: 1, defect: "contract", why: "The caller needs the piece's new last node as the before of the next block; prev is its first node, so the next block would start inside this one." }
    ]
  },
  ladder: {
    warmup: ["P0206"],
    core: ["P0092", "P0024", "P0061"],
    stretch: ["P0025"],
    disguised: ["P0234"],
    deeper: [
      { title: "CSES 2073 Substring Reversals", url: "https://cses.fi/problemset/task/2073" },
      { title: "CSES 2072 Cut and Paste", url: "https://cses.fi/problemset/task/2072" }
    ]
  },
  bugs: [{ ref: "P0206#w1" }, { ref: "P0206#w2" }, { ref: "P0206#w3" }, { ref: "P0092#w2" }],
  whatIf: [
    { q: "What if the list had 10⁶ nodes and you wrote the recursive version?", a: "It needs 10⁶ stack frames and throws StackOverflowError with the default stack (100 000 already failed in DeepRecursion.java). The iterative loop does the same work in O(1) space." },
    { q: "What if you must print the list in reverse but may not change it?", a: "Push the nodes onto an ArrayDeque and pop them, or recurse and print on the way back: O(n) extra space either way. Reversing, printing and reversing back is O(1) space but changes the list for a while, which breaks other readers." },
    { q: "What if the list is doubly linked?", a: "Swap prev and next in every node and return the old tail, or skip the reversal and walk the prev links from the tail." },
    { q: "What if the last block in groups of k must be reversed even when it is short?", a: "Drop the probe that checks for k nodes and reverse min(k, remaining) nodes; you still need the count to stop at the end of the list." }
  ],
  contrast: {
    pattern: "stack",
    text: `<p><b>In-place reversal or a stack?</b> Both give you the nodes in reverse order. A stack (an <code>ArrayDeque&lt;ListNode&gt;</code>, or the call stack in a recursion) is simple and leaves the links alone while you read, but costs O(n) extra space. The three-pointer loop costs O(1) space but rewrites every link. The cue is in the contract: "O(1) extra space" or "reverse the list" means the loop; "process in reverse order" with the list left intact, or a list you cannot modify, means a stack.</p>`
  }
};
