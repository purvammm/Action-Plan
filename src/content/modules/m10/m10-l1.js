// Lesson 10.1 · Nodes and references. Outputs recorded with Java 21.0.13 from the files in
// practice/examples/m10-l1/.
const node = (x, y, label, cls = "c-box", w = 60) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="34" rx="6"/><text class="t" x="${x + w / 2}" y="${y + 22}" text-anchor="middle">${label}</text>`;
const link = (x1, y1, x2, y2, cls = "ar") => `<path class="${cls}" d="M ${x1} ${y1} L ${x2} ${y2}"/>`;
const tag = (x, y, label) => `<text class="t-s" x="${x}" y="${y}" text-anchor="middle">${label}</text>${link(x, y + 5, x, y + 15)}`;

export default {
  id: "m10-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m01-l2", "m02-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A linked list is a chain of small objects called nodes. Each node holds a value and a reference to the next node, and the last node's reference is <code>null</code>. You change the chain only by changing those references, so before writing code you draw the boxes and arrows and decide which arrows move. A spare node placed in front of the first real node, called a dummy, means the first node never needs special treatment.</p>`,
  analogy: {
    text: `<p>A train of coaches. Each coach is coupled to the one behind it, and nobody keeps a numbered list of positions. To put a pantry car after coach B2 you couple the pantry car to the coach that follows B2 first, and only then couple B2 to the pantry car. Do it the other way round and the rest of the train is left standing on the platform, with nothing holding on to it. The engine works like a dummy node: it is always at the front, so even the first passenger coach has something coupled in front of it.</p>`,
    limit: `<p>A real coach can be coupled to only one coach and two trains never share a coach, but in Java any number of variables can refer to the same node, two lists can share their last nodes, and one careless assignment can couple a coach to one in front of it and turn the train into a loop.</p>`
  },
  how: `<p><b>Nodes and references.</b> LeetCode defines a singly linked list node as a class with two fields, <code>int val</code> and <code>ListNode next</code>, and three constructors: <code>ListNode()</code>, <code>ListNode(int val)</code> and <code>ListNode(int val, ListNode next)</code>. A list is "every node you reach from <code>head</code> by following <code>next</code> until <code>null</code>". As in lesson 1.2, the objects live on the heap, and variables such as <code>head</code>, <code>p</code> and <code>prev</code> live in the method's stack frame and hold either a reference to a node or <code>null</code>. No variable holds a node itself.</p>
<p><b>Two kinds of assignment.</b> <code>p = p.next</code> changes a variable: <code>p</code> now refers to a different node, and the list is exactly as it was. <code>p.next = q</code> changes an object: the node that <code>p</code> refers to now links somewhere else, and every variable that can reach that node sees the new link. The first diagram shows both. Most linked-list bugs come from mixing them up, for example writing <code>p = null</code> and expecting a node to disappear: that line only empties the variable.</p>
<p><b>Insert and remove next to a node you hold.</b> To insert a node <code>x</code> after <code>p</code>, write <code>x.next = p.next;</code> and then <code>p.next = x;</code>. The order matters: until <code>x.next</code> is set, <code>p.next</code> is the only reference to the rest of the list, and overwriting it first loses the rest. To remove the node after <code>p</code>, write <code>p.next = p.next.next;</code>. To remove a node you need the node <i>before</i> it, because that is the node whose field changes. The removed node is not freed by hand: once no reference reaches it, the garbage collector reclaims it. Both operations are O(1) once you hold <code>p</code>; reaching position i costs i steps.</p>
<p><b>Dummy (sentinel) heads.</b> The head has no node before it, so code that inserts or removes at the front needs its own case, and that case is where bugs live. A dummy node removes it: <code>ListNode dummy = new ListNode(0, head);</code> gives every real node a predecessor, so position 0 uses the same lines as every other position (second diagram). The method returns <code>dummy.next</code>, never <code>head</code>, because the old head may have been removed or may no longer be first. The same trick builds lists: keep <code>tail</code> on the last node and append with <code>tail.next = newNode; tail = tail.next;</code>, starting with <code>tail = dummy</code>.</p>
<p><b>Doubly linked lists.</b> A node with both <code>prev</code> and <code>next</code> can be removed given only itself, in O(1): <code>x.prev.next = x.next; x.next.prev = x.prev;</code>. Inserting <code>x</code> after <code>p</code> takes four assignments, <code>x</code>'s own two first, because they only read (third diagram). With a sentinel at each end, every real node has a <code>prev</code> and a <code>next</code>, so neither operation ever checks for <code>null</code>. The invariant to keep is that for every node x between the sentinels, <code>x.next.prev == x</code> and <code>x.prev.next == x</code>; printing the list forwards and backwards is a quick test of it. Java's own <code>java.util.LinkedList</code> is doubly linked, with <code>first</code> and <code>last</code> fields instead of sentinels, and its <code>get(i)</code> walks from whichever end is nearer (the <code>node(int)</code> method in the JDK 21 source).</p>
<p><b>Draw before you code.</b> Linked-list code is short and easy to get wrong in the order of its lines, so draw first:</p>
<ol>
<li>Draw three or four nodes, choosing the case that touches the head or the last node.</li>
<li>Write each variable's name above the node it refers to, with the dummy if you use one.</li>
<li>Draw the new arrows in another colour and number them in the order you will assign them, checking that every node you still need is held by some variable or some unchanged arrow at every step.</li>
<li>Write exactly one assignment per numbered arrow, then rerun the drawing on the empty list and on one node.</li>
</ol>
<p><b>Identity.</b> <code>a == b</code> on two nodes asks whether they are the same object; <code>a.val == b.val</code> compares the values they hold. <code>ListNode</code> does not override <code>equals</code> or <code>hashCode</code>, so a <code>HashSet&lt;ListNode&gt;</code> or a <code>HashMap&lt;ListNode, …&gt;</code> also works by identity, which lessons 10.3 and 10.5 rely on.</p>`,
  diagrams: [
    {
      id: "move-versus-change", title: "Moving a reference versus changing a link",
      alt: "Two rows. Top row, after p = p.next: head refers to a list 4, 8, 15, 16, then null, and p refers to the node holding 15. No node and no link has changed; only the variable p moved from 8 to 15. Bottom row, after p.next = null: the node holding 15 now points to null, so head's list is 4, 8, 15. The node holding 16 is drawn faded at the side: nothing refers to it, and the garbage collector will reclaim it.",
      svg: `<svg viewBox="0 0 600 300" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="12" y="22">p = p.next: only the variable p moves</text>
${tag(95, 46, "head")}${tag(315, 46, "p")}
${node(65, 66, "4")}${link(125, 83, 169, 83)}${node(175, 66, "8")}${link(235, 83, 279, 83)}${node(285, 66, "15")}${link(345, 83, 389, 83)}${node(395, 66, "16")}${link(455, 83, 489, 83)}
<text class="t-s" x="495" y="88">null</text>
<text class="t-s" x="12" y="126">p moved from 8 to 15; every node and every link is as it was.</text>
<text class="t t-b" x="12" y="166">p.next = null: the list changes for every reader</text>
${tag(95, 190, "head")}${tag(315, 190, "p")}
${node(65, 210, "4")}${link(125, 227, 169, 227)}${node(175, 210, "8")}${link(235, 227, 279, 227)}${node(285, 210, "15")}${link(345, 227, 379, 227)}
<text class="t-s" x="385" y="232">null</text>
${node(500, 210, "16", "c-mute")}
<text class="t-s" x="530" y="262" text-anchor="middle">unreachable</text>
<text class="t-s" x="12" y="288">head's list is now 4, 8, 15. Nothing refers to 16 any more.</text>
</svg>`
    },
    {
      id: "dummy-head", title: "A dummy node gives the head a predecessor",
      alt: "A dummy node holding 0 sits in front of the list 101, 102, 103, then null. prev refers to the dummy and head refers to 101. The assignment prev.next = prev.next.next makes the dummy point straight to 102, drawn as a curved arrow below the list; 101 is faded, and its own arrow to 102 is still there but nothing reaches 101 from the dummy. The method returns dummy.next, which is 102. head still refers to the removed node 101.",
      svg: `<svg viewBox="0 0 600 220" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="12" y="22">Removing the head with the same line as any other node</text>
${tag(95, 46, "dummy, prev")}${tag(205, 46, "head")}
${node(65, 66, "0", "c-alt")}${link(125, 83, 169, 83, "ln-dash")}${node(175, 66, "101", "c-mute")}${link(235, 83, 279, 83, "ar-muted")}${node(285, 66, "102")}${link(345, 83, 389, 83)}${node(395, 66, "103")}${link(455, 83, 489, 83)}
<text class="t-s" x="495" y="88">null</text>
<path class="ar" d="M 95 100 C 95 150, 315 150, 315 106"/>
<text class="t-s" x="205" y="160" text-anchor="middle">prev.next = prev.next.next</text>
<text class="t-s" x="12" y="190">The dummy now leads to 102, so return dummy.next. Returning head</text>
<text class="t-s" x="12" y="208">would hand back 101, the node that was just removed.</text>
</svg>`
    },
    {
      id: "doubly-insert", title: "Inserting into a doubly linked list: four links, in this order",
      alt: "A doubly linked list FRONT, A1, S1, REAR, where FRONT and REAR are sentinel nodes, drawn faded. Each neighbouring pair has a next arrow and a prev arrow. The old links between A1 and S1 are dashed. The new node B1 sits below, between them. Four numbered arrows show the order of the assignments for inserting B1 after A1: 1, x.prev = p, from B1 up to A1; 2, x.next = p.next, from B1 up to S1; 3, p.next.prev = x, from S1 down to B1; 4, p.next = x, from A1 down to B1. Steps 1 and 2 only read A1 and S1, so they can go first; step 3 reads p.next, so it must come before step 4 changes p.next; after step 4 the dashed links are gone.",
      svg: `<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg">
${node(10, 40, "FRONT", "c-mute", 80)}${node(170, 40, "A1")}${node(370, 40, "S1")}${node(510, 40, "REAR", "c-mute", 80)}
${link(90, 51, 164, 51)}${link(170, 64, 96, 64)}
${link(430, 51, 504, 51)}${link(510, 64, 436, 64)}
${link(230, 51, 370, 51, "ln-dash")}${link(370, 64, 230, 64, "ln-dash")}
<text class="t-s" x="300" y="34" text-anchor="middle">old links</text>
${node(270, 160, "B1", "c-hl")}
${link(278, 160, 214, 80)}<text class="t t-b" x="232" y="130">1</text>
${link(322, 160, 386, 80)}<text class="t t-b" x="360" y="130">2</text>
<path class="ar" d="M 418 74 C 418 140, 390 177, 336 177"/><text class="t t-b" x="424" y="150">3</text>
<path class="ar" d="M 182 74 C 182 140, 210 177, 264 177"/><text class="t t-b" x="168" y="150">4</text>
<text class="t-s" x="12" y="222">1 x.prev = p · 2 x.next = p.next · 3 p.next.prev = x · 4 p.next = x</text>
<text class="t-s" x="12" y="240">With p = A1 and x = B1. Step 3 reads p.next, so it must run before step 4 changes it.</text>
</svg>`
    }
  ],
  example: {
    title: "A train as a singly linked list, then a rake with two sentinels",
    tabs: [
      { label: "CoachChain.java", file: "practice/examples/m10-l1/CoachChain.java",
        output: "train            = [101, 102, 103, 104]\nwalker is on 103, train = [101, 102, 103, 104]\ninsert after 103 = [101, 102, 103, 900, 104]\nunlink after 103 = [101, 102, 103, 104]\nremove at 0      = [102, 103, 104]\ninsert 100 at 0  = [100, 102, 103, 104]\ninsert 105 at 4  = [100, 102, 103, 104, 105]\na == b: false, a.val == b.val: true\n" },
      { label: "Rake.java", file: "practice/examples/m10-l1/Rake.java",
        output: "built                  forwards: ENG A1 S1 GS      backwards: GS S1 A1 ENG      size 4\nB1 after A1            forwards: ENG A1 B1 S1 GS   backwards: GS S1 B1 A1 ENG   size 5\nENG detached           forwards: A1 B1 S1 GS       backwards: GS S1 B1 A1       size 4\nGS detached            forwards: A1 B1 S1          backwards: S1 B1 A1          size 3\nGS still points at S1 and REAR, but no coach points at GS\n" }
    ],
    note: `<p>Run them with <code>java --source 21 CoachChain.java</code> and <code>java --source 21 Rake.java</code>. In <code>CoachChain</code>, two moves of <code>walker</code> leave the train untouched, while one assignment to <code>walker.next</code> changes it for <code>train</code> too. <code>removeAt</code> and <code>insertAt</code> use the same loop at position 0 as anywhere else because they start from a dummy. In <code>Rake</code>, the backwards print agrees with the forwards print after every change, which is the doubly linked invariant at work, and detaching the first or the last coach needs no special case because the sentinels never leave. The last line shows that a removed node keeps its own links: what removes it is that no other node points at it.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Predict the printed list.</p><pre><code>ListNode head = new ListNode(4, new ListNode(8, new ListNode(15, new ListNode(16))));
ListNode p = head.next;
p = p.next;
p.next = null;
head.next.val = 42;
System.out.println(show(head));   // prints the values in order, like [1, 2]</code></pre>`,
      answer: "[4, 42, 15]", accept: ["[4, 42, 15]", "4, 42, 15", "[4,42,15]", "4 42 15"],
      explain: `<p><code>p</code> starts on 8 and moves to 15; neither line changes the list. <code>p.next = null</code> cuts the list after 15, so 16 is gone for everyone. <code>head.next.val = 42</code> changes the value inside the second node. <code>Alias.java</code> prints <code>[4, 42, 15]</code>.</p>` },
    { type: "choose", q: `<p>The list is 1, 2, 3, 4, <code>p</code> refers to the node holding 2, and <code>x</code> is a new node holding 9. Which pair of lines inserts <code>x</code> after <code>p</code>?</p>`,
      options: [
        { t: "x.next = p.next; then p.next = x;", ok: true, why: "x first takes over the reference to 3, so the rest is never lost; then p lets go of 3 and points at x. InsertOrder.java prints [1, 2, 9, 3, 4]." },
        { t: "p.next = x; then x.next = p.next;", ok: false, why: "The first line overwrites the only reference to 3. The second then reads p.next, which is x itself, so x points at itself: InsertOrder.java prints [1, 2, 9, 9, 9, 9, 9, 9, ...] and the nodes 3 and 4 are lost." },
        { t: "x = p.next; then p.next = x;", ok: false, why: "The first line throws away the new node and makes the variable x refer to 3; the second line then changes nothing. Assigning to a variable never adds a node." }
      ] },
    { type: "fixbug", q: `<p>This insert for a doubly linked list with sentinels leaves the list printing correctly forwards but wrongly backwards: after inserting B1 after A1 in A1, S1, the backwards walk prints <code>S1 A1</code>. Add the missing line.</p>`,
      code: "static void insertAfter(Coach p, Coach x) {\n    x.prev = p;\n    x.next = p.next;\n    p.next = x;\n}",
      answer: "x.next.prev = x;",
      accept: ["x.next.prev = x;", "x.next.prev = x", "x.next.prev=x;", "p.next.prev = x;", "p.next.prev = x"],
      explain: `<p>Four links change in a doubly linked insert, and this code sets three. S1's <code>prev</code> still points at A1, so the backwards walk jumps over B1. Add <code>x.next.prev = x;</code> anywhere after <code>x.next = p.next;</code>; if you write it as <code>p.next.prev = x;</code> it must come before <code>p.next = x;</code>, while <code>p.next</code> is still S1. <code>MissingLink.java</code> prints <code>buggy: forwards A1 B1 S1, backwards S1 A1</code> and <code>fixed: forwards A1 B1 S1, backwards S1 B1 A1</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m10-l1/Alias.java", run: true, output: "[4, 42, 15]\n" },
    { file: "practice/examples/m10-l1/InsertOrder.java", run: true, output: "x.next first: [1, 2, 9, 3, 4]\np.next first: [1, 2, 9, 9, 9, 9, 9, 9, ...]\n" },
    { file: "practice/examples/m10-l1/MissingLink.java", run: true, output: "buggy: forwards A1 B1 S1, backwards S1 A1\nfixed: forwards A1 B1 S1, backwards S1 B1 A1\n" },
    { file: "practice/examples/m10-l1/NodeMemory.java", run: false },
    { file: "practice/examples/m10-l1/Locality.java", run: false }
  ],
  mistakes: [
    { mistake: `<p>Returning <code>head</code> from a method that may have removed or moved the first node.</p>`, fix: `<p><code>head</code> still refers to the old first node, wherever it is now. Return <code>dummy.next</code>; with [7] and "remove every 7", returning <code>head</code> gives [7] instead of the empty list (P0203#w1).</p>` },
    { mistake: `<p>Writing <code>p = null</code> (or <code>node = node.next</code>) to delete a node.</p>`, fix: `<p>That only changes a local variable. A node leaves the list when its predecessor's <code>next</code> stops pointing at it, so walk with <code>prev</code> and write <code>prev.next = prev.next.next</code>.</p>` },
    { mistake: `<p>Overwriting the only reference to the rest of the list, as in <code>p.next = x;</code> before <code>x.next = p.next;</code>.</p>`, fix: `<p>Assign the arrows that only read first. In the drawing, check that after every numbered arrow each node you still need is held by a variable or by an arrow you have not changed yet.</p>` },
    { mistake: `<p>Rebuilding a list from existing nodes and forgetting to end it with <code>null</code>.</p>`, fix: `<p>The last node you append keeps its old <code>next</code>, which may point back into the list and make a loop. After appending the last node, set <code>tail.next = null</code> (RS08#w1 is exactly this bug).</p>` },
    { mistake: `<p>Using <code>java.util.LinkedList</code> for index access, or as a stack or queue.</p>`, fix: `<p><code>get(i)</code> walks up to n/2 nodes, so a loop over <code>get(i)</code> is O(n²). Use <code>ArrayList</code> for positions and <code>ArrayDeque</code> for stacks and queues; write your own nodes when you need O(1) splices.</p>` }
  ],
  production: `<p>Linked nodes run inside many structures you use every day. Java's <code>LinkedHashMap</code> threads <code>before</code> and <code>after</code> references through its hash-table entries to remember insertion or access order (lesson 10.5); <code>java.util.LinkedList</code> is a doubly linked list; the Linux kernel's <code>list.h</code> embeds a small <code>list_head</code> with <code>next</code> and <code>prev</code> inside structures and links them into circular lists whose head is a sentinel; memory allocators keep free blocks on linked free lists; schedulers and caches keep their queues as linked lists so that an item found through a map can be moved in O(1). In Rail Saathi, coaches attached and detached at known positions are such splices.</p>
<p>The price is memory and locality. Measured with JDK 21 here (<code>NodeMemory.java</code>, compressed references on), a list of 10⁶ <code>ListNode</code>s takes about 24 bytes per value against 4 for an <code>int[]</code>. Summing 2·10⁶ values (<code>Locality.java</code>) took about 0.8 ms from an <code>int[]</code> once the JIT had compiled the loop, about 7 ms along a list whose nodes were allocated in order, and about 285 ms along the same kind of list linked in shuffled order, because every step then jumps to an unpredictable address and waits for memory. That is why <code>ArrayList</code> and <code>ArrayDeque</code> are the defaults, and linked nodes are chosen for O(1) splicing at nodes you already hold, not for speed of traversal.</p>`,
  deeper: `<p><b>One sentinel, circular.</b> Instead of two sentinels you can use one node whose <code>next</code> is the first element and whose <code>prev</code> is the last, with an empty list being the sentinel pointing at itself. The kernel's <code>list_head</code> works this way. It saves one node and makes "insert at the back" the same code as "insert at the front".</p>
<p><b>Intrusive and external lists.</b> <code>ListNode</code> wraps a value: an external list. An intrusive list puts the <code>next</code> and <code>prev</code> fields inside the object itself, so one object can sit on a list without an extra allocation, and it can be removed in O(1) given only the object. <code>LinkedHashMap.Entry</code> is intrusive in this sense: the hash-table entry carries its own list links.</p>
<p><b>Garbage collection and leaks.</b> Java frees a node when nothing reaches it. A removed node that is still referenced from somewhere else, such as a map entry, a cache or an old iterator, stays alive together with everything it points to. In C or C++ the same unlink must be followed by an explicit free, and freeing too early leaves a dangling pointer.</p>
<p><b>Better locality.</b> An unrolled linked list stores a small array of values in each node, which cuts the number of jumps; a skip list adds express links over the list so that a search takes O(log n) expected steps, and Java's <code>ConcurrentSkipListMap</code> is one. Recursion over a list uses one stack frame per node, which lesson 10.2 measures.</p>`,
  interview: {
    answer: `<p>"For linked-list problems I draw first: three or four nodes, picking the case where the head changes. Then I put a dummy node in front of the head, so every real node has a predecessor and the head isn't a special case. I walk a pointer prev that only stands on nodes I've decided to keep, and I always look at prev.next: to remove it I write prev.next equals prev.next.next and leave prev where it is; to keep it I move prev forward. The invariant is that everything from dummy.next up to prev is done and correct, and prev.next is the first node I haven't looked at. At the end I return dummy.next, because the old head may be gone. Each node is examined once with O(1) pointer work, so it's O(n) time and O(1) extra space, with no new nodes. Before running anything I'd test the empty list, a single node, a change at the head, and two changes in a row."</p>`,
    followups: [
      { q: "Why not copy the values into an ArrayList, do the work there, and rebuild?", a: "It's correct and O(n), but it uses O(n) extra space, allocates new nodes, and the question usually asks for the original nodes to be relinked. Relinking in place is the same O(n) time with O(1) space." },
      { q: "What happens to a node you unlink?", a: "In Java nothing has to be done: once no reference reaches it, the garbage collector reclaims it. If some other structure still refers to it, it stays alive, and in C or C++ I would have to free it myself after unlinking." }
    ]
  },
  recall: {
    line: "A list changes only through assignments to next (or prev); draw and number the arrows first, put a dummy before the head, return dummy.next.",
    cards: [
      { front: "Which cue in a linked-list task points to a dummy head?", back: "The head may be removed, replaced or moved, or you build a new list by appending: a dummy gives every node a predecessor, and you return dummy.next." },
      { front: "Invariant of a dummy-head walk that edits the list?", back: "prev is the last node kept so far (the dummy at the start), everything from dummy.next to prev is final, and prev.next is the first node not examined yet." },
      { front: "Cost of inserting or removing next to a node you hold, and at position i?", back: "O(1) next to a held node (one or two assignments); O(i) at position i, because you must walk to the node before it." },
      { front: "Java trap: what does p = null do to the list p was walking?", back: "Nothing. It empties a local variable. A node leaves the list only when its predecessor's next stops pointing at it." },
      { front: "The four assignments that insert x after p in a doubly linked list, in a safe order?", back: "x.prev = p; x.next = p.next; p.next.prev = x; p.next = x; (x's own links first, because they only read)." }
    ]
  },
  references: [
    { title: "Java SE 21 API: java.util.LinkedList", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/LinkedList.html" },
    { title: "The Java Language Specification, Java SE 21: 4.3.1 Objects", url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-4.html#jls-4.3.1" }
  ],
  quick: [
    { type: "single", q: "head refers to the list 1, 2, 3. You run ListNode p = head; p = p.next; p = null;. What is head's list now?",
      options: [
        { t: "1, 2, 3", ok: true, why: "All three lines assign to the variable p; none assigns to a node's field, so the list is unchanged." },
        { t: "1, 3", ok: false, why: "Removing 2 would need head.next = head.next.next, an assignment to the node before 2." },
        { t: "1", ok: false, why: "Cutting after 1 would need head.next = null; p = null changes only p." }
      ] },
    { type: "short", q: "p refers to a node of a singly linked list. Which single assignment removes the node after it?",
      answers: ["p.next = p.next.next", "p.next = p.next.next;", "p.next=p.next.next"], why: "The node after p leaves the list when p's next skips over it; you need the node before the one you remove." },
    { type: "single", q: "A method uses ListNode dummy = new ListNode(0, head) and edits the list. Why does it return dummy.next instead of head?",
      options: [
        { t: "The first node may have been removed or moved, and head still refers to it", ok: true, why: "dummy.next is always the current first node; head is just the old one." },
        { t: "dummy.next is faster to reach than head", ok: false, why: "Both are one reference; the reason is correctness, not speed." },
        { t: "Returning head would return the dummy", ok: false, why: "head never refers to the dummy; it refers to the old first real node." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "The input is the head of a linked list and the task changes its structure: insert, delete, move or regroup nodes",
      "The head itself may be removed, replaced or moved, or a new list is built by appending nodes",
      "O(1) extra space is required, so copying the values into an array is not allowed",
      "You hold a reference to a node (from a map, say) and need O(1) insertion or removal next to it"
    ],
    not: [
      "Not when the task reads many positions: an array or ArrayList gives O(1) index access, a list O(i)",
      "Not for a plain stack or queue in Java: ArrayDeque is faster and lighter than LinkedList",
      "Not when the question is about a position counted from the end or the middle: that is fast and slow pointers (10.3)"
    ]
  },
  idea: "A list changes only when a node's next (or prev) field is assigned, so draw the arrows that must move, give the head a predecessor with a dummy node, and assign each arrow only after everything you still need is held by something else.",
  invariant: "// prev is the last node kept so far (the dummy at the start); prev.next is the first node not examined yet",
  correctness: `<p><b>Insert after p.</b> Before: p → r (r may be <code>null</code>). After <code>x.next = p.next</code>, both p and x point at r, so every node that was reachable is still reachable. After <code>p.next = x</code>, the order is p → x → r: exactly one node was added, in the right place, and no other link changed. In the opposite order, between the two lines nothing refers to r, so r and everything after it are lost.</p>
<p><b>Remove after p.</b> <code>p.next = p.next.next</code> changes one link: the nodes before p and after the removed node keep their order, and the removed node is no longer reachable from the head.</p>
<p><b>A dummy-head walk that edits the list</b> (loop invariant). Claim: at the top of the loop, the nodes from <code>dummy.next</code> to <code>prev</code> are the final result for the part already examined, and <code>prev.next</code> is the first node not examined yet, followed by the rest in their original order. <i>Initialisation:</i> <code>prev</code> is the dummy, nothing has been examined, and <code>dummy.next</code> is the original head. <i>Maintenance:</i> if <code>prev.next</code> must go, unlinking it leaves the finished part unchanged and makes the next unexamined node <code>prev.next</code>, so <code>prev</code> correctly stays; if it stays, moving <code>prev</code> onto it adds one finished node. <i>Termination:</i> every step removes a node or moves <code>prev</code> past one, so after at most n steps <code>prev.next</code> is <code>null</code>, and the list from <code>dummy.next</code> is the complete result. The head needed no special case, because the dummy was its predecessor.</p>`,
  cost: `<p><b>Operations.</b> Insert or remove next to a node you hold: O(1), one or two assignments (four or two in a doubly linked list). Reaching position i: i steps. Searching for a value: O(n). A dummy-head walk: each node is examined once with O(1) work, so O(n) time and O(1) extra space (one dummy node and a few references).</p>
<p><b>Memory.</b> Each <code>ListNode</code> is an object with a header, an <code>int</code> and a reference: about 24 bytes per value measured with JDK 21 (<code>NodeMemory.java</code>), against 4 bytes per value in an <code>int[]</code>. A doubly linked node adds one more reference.</p>
<p><b>Java collections.</b> <code>java.util.LinkedList</code>: <code>addFirst</code>, <code>addLast</code>, <code>removeFirst</code>, <code>removeLast</code> O(1); <code>get(i)</code>, <code>set(i, x)</code>, <code>add(i, x)</code> and <code>remove(i)</code> O(min(i, n − i)) because they walk from the nearer end; each element is boxed. <code>ArrayList.add(i, x)</code> and <code>remove(i)</code> shift the elements after i: O(n − i), but with fast memory copies. Recursion over a list costs one stack frame per node.</p>`,
  template: {
    file: "practice/templates/m10-l1.java",
    varies: `<p>What varies: how you reach the place to edit (k steps from the dummy for a position, a look at <code>prev.next.val</code> for a value, a <code>tail</code> pointer for appending); what happens to a node (dropped, inserted, or moved to another list behind its own dummy); and whether the list is singly linked (you need the node before) or doubly linked with sentinels (a node can remove itself).</p>`
  },
  trace: {
    widget: "linked-list", engine: "remove-nth",
    input: { list: [4, 5, 6], n: 3 },
    intro: `<p>This method removes the nth node from the end; lesson 10.3 explains why the gap of n works. Here watch two things. Most lines only move a reference: predict where <code>lead</code> lands after each <code>lead = lead.next</code>, and notice that the list does not change. Exactly one line changes a link: <code>trail.next = trail.next.next</code>. With n = 3 on three nodes the node removed is the head, so predict what the method returns and why the dummy makes that case ordinary.</p>`,
    second: { input: { list: [10, 20, 30, 40], n: 1 }, columns: ["lead", "trail"],
      intro: `<p>Now fill the table for a second input without the visualiser: the node index of <code>lead</code> and <code>trail</code> (or <code>dummy</code>) after each move. Then say which node is unlinked and what <code>dummy.next</code> is at the end.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Complete removeAt, which removes the node at position k (0 is the head)",
    code: "static ListNode removeAt(ListNode head, int k) {\n    ListNode dummy = new ListNode(0, [[1]]);\n    ListNode prev = [[2]];\n    for (int i = 0; i < [[3]]; i++) prev = prev.next;\n    prev.next = [[4]];\n    return [[5]];\n}",
    blanks: [
      { answer: "head", options: ["head", "null", "dummy"], why: "The dummy must point at the real list, or the walk starts on nothing." },
      { answer: "dummy", options: ["dummy", "head", "dummy.next"], why: "prev must stop on the node before position k; for k = 0 that is the dummy. Starting at head is the off-by-one that cannot remove the head." },
      { answer: "k", options: ["k", "k - 1", "k + 1"], why: "From the dummy, k steps reach the node before position k. k − 1 is what you would write if you started at head, and it breaks for k = 0." },
      { answer: "prev.next.next", options: ["prev.next.next", "prev.next", "null"], why: "Skip one node. prev.next changes nothing, and null cuts off the whole rest of the list." },
      { answer: "dummy.next", options: ["dummy.next", "head", "prev"], why: "When k = 0, head is the removed node; dummy.next is the current first node in every case." }
    ]
  },
  ladder: {
    warmup: ["P0083"],
    core: ["P0203", "P0082", "P0086"],
    stretch: ["P0707", "P0237"],
    disguised: ["RS08"],
    deeper: [
      { title: "AtCoder ABC 225 D Play Train", url: "https://atcoder.jp/contests/abc225/tasks/abc225_d" },
      { title: "AtCoder ABC 237 D LR insertion", url: "https://atcoder.jp/contests/abc237/tasks/abc237_d" },
      { title: "Codeforces 1154E Two Teams", url: "https://codeforces.com/problemset/problem/1154/E" }
    ]
  },
  bugs: [{ ref: "P0203#w1" }, { ref: "P0203#w2" }, { ref: "P0203#w3" }, { ref: "P0019#w1" }],
  whatIf: [
    { q: "What if the list were doubly linked?", a: "A node can then be removed given only itself, in O(1), because it knows its predecessor: x.prev.next = x.next; x.next.prev = x.prev. Inserting costs four assignments instead of two, and sentinels at both ends remove every null check." },
    { q: "What if you were given only the node to delete, not the head or its predecessor?", a: "You cannot change the predecessor's next, so copy the next node's value into this node and unlink the next node instead (LeetCode 237). It fails for the last node and breaks any outside reference to the node that really disappears." },
    { q: "What if the same edits ran on an array?", a: "Inserting or deleting in the middle shifts every later element: O(n) per edit. A list does each edit in O(1) once you hold the neighbour, but finding a position costs O(i), so lists win only when you already hold the node, as in an LRU cache." },
    { q: "What if the task said 'return a new list and leave the input unchanged'?", a: "Then build new nodes behind a dummy head with a tail pointer, copying the values you keep, instead of relinking: O(n) time and O(n) space for the copy, and the input's links are never assigned." }
  ],
  contrast: {
    pattern: "array-inplace",
    text: `<p><b>Linked-list surgery or in-place array work?</b> Both edit a sequence with O(1) extra space, but the cheap operations are opposite. In an array you overwrite values and keep a read and a write index (lesson 5.1); positions are O(1) and inserting in the middle costs a shift. In a list you never move values: you rewire links, which is O(1) next to a node you hold, while reaching position i costs i steps. The cue is the input type and the operation: a <code>ListNode head</code> with "remove", "insert" or "reorder" means rewiring; "the element at index i" many times means an array.</p>`
  }
};
