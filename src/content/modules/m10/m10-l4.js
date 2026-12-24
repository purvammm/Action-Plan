// Lesson 10.4 · Merging, splitting and sorting. Outputs recorded with Java 21.0.13 from the files
// in practice/examples/m10-l4/.
const node = (x, y, label, cls = "c-box", w = 52) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="34" rx="6"/><text class="t" x="${x + w / 2}" y="${y + 22}" text-anchor="middle">${label}</text>`;
const link = (x1, y1, x2, y2, cls = "ar") => `<path class="${cls}" d="M ${x1} ${y1} L ${x2} ${y2}"/>`;
const tag = (x, y, label) => `<text class="t-s" x="${x}" y="${y}" text-anchor="middle">${label}</text>${link(x, y + 5, x, y + 15)}`;
const run = (x, y, w, text, cls = "c-box") => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="30" rx="6"/><text class="t" x="${x + w / 2}" y="${y + 20}" text-anchor="middle">${text}</text>`;

export default {
  id: "m10-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m10-l3", "m07-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Many list problems are built from three small moves. Merge two sorted lists into one by always taking the smaller of the two front nodes. Split a list in two at its middle. Walk two lists side by side. Sorting a list is split, sort both halves, merge; checking a palindrome or reordering a list is split, reverse the second half, then walk both halves together.</p>`,
  analogy: {
    text: `<p>Two booking counters each hand you a stack of tickets already sorted by departure time. To make one sorted pile you look only at the top ticket of each stack and always take the earlier one. You never need to look further down, because everything below a top ticket departs later.</p>`,
    limit: `<p>With paper stacks you can see both tops at once and split a stack by eye, but a linked list only shows its first node: finding the middle costs a walk with two pointers, and the merge must relink nodes in an order that never loses the rest of either list.</p>`
  },
  how: `<p><b>Merging two sorted lists.</b> Keep a dummy node and a <code>tail</code> pointer on the last node of the merged list. While both lists have nodes, link the smaller front node after <code>tail</code>, advance that list, and move <code>tail</code> onto the node just linked. When one list runs out, the other is already sorted and every one of its nodes is at least as large as everything merged, so one link attaches all of it: <code>tail.next = (a != null) ? a : b</code>. Return <code>dummy.next</code>. No node is created or copied; the first diagram shows the state halfway. Taking from the first list on a tie (<code>&lt;=</code>) keeps equal values in their original order, which makes the merge <i>stable</i>.</p>
<p><b>Splitting at the middle.</b> Find the first middle with <code>slow = head</code> and <code>fast = head.next</code> (lesson 10.3), take <code>second = slow.next</code>, and cut with <code>slow.next = null</code>. The cut matters: without it the "first half" still runs on into the second. The first middle matters for sorting: with <code>fast = head</code>, the list 1, 2 splits into [1, 2] and [], and merge sort calls itself on [1, 2] for ever (<code>SplitPoint.java</code> ends in <code>StackOverflowError</code>).</p>
<p><b>Merge sort on a list (LeetCode 148).</b> A list of zero or one node is sorted. Otherwise split it, sort both halves recursively and merge them (second diagram). Each level of the recursion walks and merges all n nodes once, and there are about log₂ n levels, so the time is O(n log n); the extra space is the recursion stack, O(log n), and no array. Merge sort suits lists because it only ever reads lists from the front; quicksort's partition also works on a list, but a list cannot pick a middle or random pivot cheaply, and a fixed first-node pivot is O(n²) on sorted input. <code>BookingSort.java</code> sorts 100 000 Rail Saathi bookings this way and gets the same order as Java's stable <code>List.sort</code>.</p>
<p><b>Reordering and palindromes (LeetCode 143, 234).</b> Both start the same way: split after the first middle and reverse the second half (lesson 10.2). To reorder 1, 2, …, n into 1, n, 2, n − 1, …, weave the reversed half into the first one node at a time, saving both <code>next</code> references before relinking. To test a palindrome, walk the first half and the reversed second half together and compare values; then reverse the second half back and reattach it, so the caller's list is unchanged. Both are O(n) time and O(1) extra space.</p>
<p><b>Intersections (LeetCode 160).</b> Two lists may share their last c nodes, after a nodes of their own on one side and b on the other (third diagram). Walk a pointer along each list, and when a pointer passes the end, send it to the other list's head. Each pointer then walks a + c + 1 + b steps, counting the step onto <code>null</code>, before it reaches the first shared node, so they arrive there together; if nothing is shared, both reach <code>null</code> together and the loop ends with <code>null</code>.</p>
<p><b>Adding numbers digit by digit (LeetCode 2).</b> When digits are stored with the least significant first, walk both lists and a carry together, appending each digit of the sum behind a dummy. Keep going while either list <i>or the carry</i> remains: 99 + 1 is [9, 9] + [1] = [0, 0, 1] (<code>AddDigits.java</code>). Here new nodes are created, because the sum is a new number. If the digits are stored most significant first, reverse both lists first, or push the digits onto two <code>ArrayDeque</code> stacks.</p>`,
  diagrams: [
    {
      id: "merge-halfway", title: "Merging behind a dummy, halfway through",
      alt: "Merging list1 = 1, 4, 6 with list2 = 2, 5, 9. The merged part on the top row is dummy, 1, 2, with tail on 2. Below, list1 now starts at 4 (4, 6, null) and list2 at 5 (5, 9, null). The node 2 still has its old link to 5, drawn dashed. The next comparison is 4 against 5: 4 is smaller, so tail.next becomes 4, drawn as a highlighted arrow, and then list1 moves on to 6 and tail onto 4.",
      svg: `<svg viewBox="0 0 600 270" xmlns="http://www.w3.org/2000/svg">
${tag(45, 30, "dummy")}${tag(226, 30, "tail")}
${node(10, 50, "0", "c-alt", 70)}${link(80, 67, 104, 67)}${node(110, 50, "1", "c-hl")}${link(162, 67, 194, 67)}${node(200, 50, "2", "c-hl")}
<text class="t-s" x="300" y="72">merged so far: dummy.next .. tail</text>
<text class="t-s" x="10" y="152">list1</text>${node(330, 130, "4")}${link(382, 147, 414, 147)}${node(420, 130, "6")}${link(472, 147, 500, 147)}<text class="t-s" x="506" y="152">null</text>
<text class="t-s" x="10" y="212">list2</text>${node(330, 190, "5")}${link(382, 207, 414, 207)}${node(420, 190, "9")}${link(472, 207, 500, 207)}<text class="t-s" x="506" y="212">null</text>
<path class="ar" d="M 240 84 C 250 120, 290 147, 324 147"/>
<path class="ln-dash" d="M 226 84 C 226 160, 280 207, 330 207"/>
<text class="t-s" x="160" y="124" text-anchor="middle">next: tail.next = 4</text>
<text class="t-s" x="190" y="232" text-anchor="middle">old link of 2, overwritten later</text>
<text class="t-s" x="10" y="258">4 is smaller than 5, so 4 is linked after tail; then list1 = 6 and tail = 4.</text>
</svg>`
    },
    {
      id: "merge-sort-list", title: "Merge sort on a list: split at the first middle, sort, merge",
      alt: "The list 5, 2, 4, 1 is split after its first middle into 5, 2 and 4, 1, and each of those into single nodes 5, 2, 4 and 1. Single nodes are sorted. Merging pairs gives 2, 5 and 1, 4, and merging those gives 1, 2, 4, 5. There are two levels of splitting and two of merging, and each level touches all four nodes once.",
      svg: `<svg viewBox="0 0 600 300" xmlns="http://www.w3.org/2000/svg">
${run(200, 10, 200, "5, 2, 4, 1")}
${link(260, 42, 180, 66)}${link(340, 42, 420, 66)}
${run(100, 70, 140, "5, 2")}${run(360, 70, 140, "4, 1")}
${link(140, 102, 110, 126)}${link(200, 102, 230, 126)}${link(400, 102, 370, 126)}${link(460, 102, 490, 126)}
${run(70, 130, 70, "5", "c-mute")}${run(200, 130, 70, "2", "c-mute")}${run(330, 130, 70, "4", "c-mute")}${run(460, 130, 70, "1", "c-mute")}
${link(110, 162, 150, 186)}${link(230, 162, 190, 186)}${link(370, 162, 410, 186)}${link(490, 162, 450, 186)}
${run(100, 190, 140, "2, 5", "c-hl")}${run(360, 190, 140, "1, 4", "c-hl")}
${link(180, 222, 260, 246)}${link(420, 222, 340, 246)}
${run(200, 250, 200, "1, 2, 4, 5", "c-hl")}
<text class="t-s" x="10" y="90">split</text><text class="t-s" x="10" y="150">sorted</text><text class="t-s" x="10" y="210">merge</text><text class="t-s" x="10" y="270">merge</text>
</svg>`
    },
    {
      id: "shared-tail", title: "Two routes that share their last stations",
      alt: "Route A is 10, 20, then the shared part 30, 40, then null; route B is 15, then the same shared nodes 30 and 40. So a = 2, b = 1 and c = 2. Pointer a walks 10, 20, 30, 40, null, then switches to B: 15, 30. Pointer b walks 15, 30, 40, null, then switches to A: 10, 20, 30. After a + c + 1 + b = 6 steps both stand on 30, the first shared node.",
      svg: `<svg viewBox="0 0 600 230" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="10" y="52">route A</text>${node(80, 30, "10")}${link(132, 47, 164, 47)}${node(170, 30, "20")}${link(222, 47, 264, 88)}
${node(270, 80, "30", "c-hl")}${link(322, 97, 354, 97)}${node(360, 80, "40", "c-hl")}${link(412, 97, 444, 97)}<text class="t-s" x="450" y="102">null</text>
<text class="t-s" x="10" y="152">route B</text>${node(170, 130, "15")}${link(222, 147, 264, 106)}
<text class="t-s" x="320" y="140" text-anchor="middle">shared: c = 2</text>
<text class="t-s" x="10" y="186">a walks 10, 20, 30, 40, null, then 15, 30</text>
<text class="t-s" x="10" y="204">b walks 15, 30, 40, null, then 10, 20, 30</text>
<text class="t-s" x="10" y="222">Both reach 30 after a + c + 1 + b = 2 + 2 + 1 + 1 = 6 steps.</text>
</svg>`
    }
  ],
  example: {
    title: "Sorting bookings, and two checks on a route",
    tabs: [
      { label: "BookingSort.java", file: "practice/examples/m10-l4/BookingSort.java",
        output: "before: 18:50 PNR101  06:05 PNR102  18:50 PNR103  09:00 PNR104  06:05 PNR105  21:30 PNR106  09:00 PNR107  06:05 PNR108\nafter:  06:05 PNR102  06:05 PNR105  06:05 PNR108  09:00 PNR104  09:00 PNR107  18:50 PNR101  18:50 PNR103  21:30 PNR106\ncomparisons: 17\nn = 100000: same order as List.sort: true, comparisons 1536232 (n log2 n is about 1660964)\n" },
      { label: "RouteChecks.java", file: "practice/examples/m10-l4/RouteChecks.java",
        output: "[4, 7, 9, 7, 4] reads the same both ways: true; afterwards [4, 7, 9, 7, 4]\n[4, 7, 9, 9, 4] reads the same both ways: false; afterwards [4, 7, 9, 9, 4]\n[3, 8, 8, 3] reads the same both ways: true\nannouncement order for 8 coaches: [1, 8, 2, 7, 3, 6, 4, 5]\nannouncement order for 5 coaches: [1, 5, 2, 4, 3]\n" }
    ],
    note: `<p>Run them with <code>java --source 21 BookingSort.java</code> and <code>java --source 21 RouteChecks.java</code>. In <code>BookingSort</code>, the three 06:05 bookings come out in PNR order (102, 105, 108), because the merge takes from the left half on a tie: the sort is stable. On 100 000 random bookings it agrees node for node with <code>List.sort</code>, which is stable too, and needs 1 536 232 comparisons, below n log₂ n. In <code>RouteChecks</code>, both checks split after the first middle and reverse the second half; the palindrome check puts the list back, as the "afterwards" column shows, and the announcement order weaves the halves together.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>A split uses <code>slow = head</code> and <code>fast = head</code> (instead of <code>fast = head.next</code>), then cuts after <code>slow</code>. What are the two halves of the list 1, 2? Answer as <code>first | second</code>, for example <code>[1] | [2]</code>.</p>`,
      answer: "[1, 2] | []", accept: ["[1, 2] | []", "[1,2] | []", "[1, 2] []", "1, 2 | empty", "[1, 2] | null"],
      explain: `<p><code>fast</code> can take one move (from 1 to past 2), so <code>slow</code> ends on 2, the second node, and the cut after it leaves [1, 2] and an empty second half. Merge sort would then sort [1, 2] again, and again: <code>SplitPoint.java</code> prints <code>fast = head, n = 2: [1, 2] | []</code> and <code>fast = head, merge sort of [2, 1]: StackOverflowError</code>, while <code>fast = head.next</code> splits 1, 2 into [1] and [2].</p>` },
    { type: "choose", q: `<p>Two lists of bookings, each sorted by departure minute, are merged. Both start with a 09:00 booking: PNR101 in the first list and PNR201 in the second, and the first list holds the earlier bookings. Which test makes PNR101 come first, so that the merge is stable?</p>`,
      options: [
        { t: "Take from the first list when first.minute <= second.minute", ok: true, why: "On a tie <= takes the first list's node, so equal keys keep the order of the lists. TieOrder.java prints PNR101 PNR201 PNR102 PNR202." },
        { t: "Take from the first list when first.minute < second.minute", ok: false, why: "On a tie < takes the second list's node: TieOrder.java prints PNR201 PNR101 PNR102 PNR202. The result is still sorted, but merge sort built on it would no longer be stable." },
        { t: "Either: a tie cannot change the result", ok: false, why: "For plain ints it cannot, but for records with equal keys and different data the order of equal keys is exactly what stability is about." }
      ] },
    { type: "fixbug", q: `<p>This intersection finder works when the two routes share a tail, but on two separate routes it never stops. Fix the line for <code>a</code> (the line for <code>b</code> has the same bug).</p>`,
      code: "ListNode a = headA, b = headB;\nwhile (a != b) {\n    a = (a.next == null) ? headB : a.next;\n    b = (b.next == null) ? headA : b.next;\n}\nreturn a;",
      answer: "a = (a == null) ? headB : a.next;",
      accept: ["a = (a == null) ? headB : a.next;", "a = (a == null) ? headB : a.next", "a = a == null ? headB : a.next;", "a=(a==null)?headB:a.next;"],
      explain: `<p>Switching when <code>a.next == null</code> skips the step onto <code>null</code>, so neither pointer is ever <code>null</code> and two separate routes never give <code>a == b</code>. Counting <code>null</code> as a step makes both pointers walk a + b + c + 1 steps and reach <code>null</code> together when nothing is shared. <code>JunctionBug.java</code> prints <code>buggy: shared tail gives 30, separate routes give no answer after 100 steps</code> and <code>fixed: shared tail gives 30, separate routes give null</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m10-l4/SplitPoint.java", run: true, output: "fast = head.next, n = 4: [1, 2] | [3, 4]\nfast = head.next, n = 2: [1] | [2]\nfast = head.next, merge sort of [2, 1]: [1, 2]\nfast = head, n = 4: [1, 2, 3] | [4]\nfast = head, n = 2: [1, 2] | []\nfast = head, merge sort of [2, 1]: StackOverflowError\n" },
    { file: "practice/examples/m10-l4/TieOrder.java", run: true, output: "<= : PNR101 PNR201 PNR102 PNR202\n<  : PNR201 PNR101 PNR102 PNR202\n" },
    { file: "practice/examples/m10-l4/JunctionBug.java", run: true, output: "buggy: shared tail gives 30, separate routes give no answer after 100 steps\nfixed: shared tail gives 30, separate routes give null\n" },
    { file: "practice/examples/m10-l4/AddDigits.java", run: true, output: "without the carry test: [0, 0]\nwith the carry test:    [0, 0, 1]\n" }
  ],
  mistakes: [
    { mistake: `<p>Ending the merge loop and forgetting the nodes that are left over.</p>`, fix: `<p>When one list runs out the other may still hold nodes. One link attaches them all: <code>tail.next = (a != null) ? a : b</code>. Merging [] with [1] returns [] with this bug (P0021#w1).</p>` },
    { mistake: `<p>Returning <code>dummy</code> instead of <code>dummy.next</code>.</p>`, fix: `<p>The dummy is a helper in front of the result, not part of it; returning it adds a 0 at the front, and two empty lists give [0] instead of [] (P0021#w3).</p>` },
    { mistake: `<p>Splitting at the second middle (<code>fast = head</code>) in merge sort.</p>`, fix: `<p>A two-node list then splits into itself and an empty list, and the recursion never shrinks: <code>StackOverflowError</code>. Start <code>fast</code> at <code>head.next</code> so that every split makes both halves non-empty.</p>` },
    { mistake: `<p>Finding the middle but not cutting the list there.</p>`, fix: `<p>Without <code>slow.next = null</code>, the first half still leads into the second, so the merge sees the second half twice and the result can loop. Cut, then recurse.</p>` },
    { mistake: `<p>Stopping the digit-by-digit addition when both lists end.</p>`, fix: `<p>A carry may be left: 99 + 1 gives [0, 0] instead of [0, 0, 1]. Loop while <code>a != null || b != null || carry != 0</code> (<code>AddDigits.java</code>).</p>` }
  ],
  production: `<p>Merging sorted runs is one of the most used operations in data systems. Databases sort data larger than memory with an external merge sort: sort chunks that fit in memory, write each as a sorted run, then merge the runs; a merge join walks two inputs sorted on the join key side by side, exactly like the merge loop. Log-structured storage engines such as LevelDB and RocksDB write sorted files and later merge them in compaction. Inside the JDK, sorting objects with <code>Arrays.sort</code> or <code>List.sort</code> uses TimSort, a stable, adaptive merge sort; and a <code>java.util.LinkedList</code> does not merge-sort its nodes in place: <code>LinkedList</code> inherits <code>List</code>'s default <code>sort</code>, which copies the elements into an array, sorts it and writes them back (JDK 21 source).</p>
<p>So hand-written list sorting is rare in application code, and the reasons to know it are the ones interviews test: the merge invariant, the cut at the first middle, and stability. In Rail Saathi, merging two departure boards that are each in time order is a linear merge, and sorting the day's bookings by departure while keeping booking order for equal times is a stable sort.</p>`,
  deeper: `<p><b>Bottom-up merge sort in O(1) extra space.</b> The follow-up to LeetCode 148 asks for constant space, and recursion uses O(log n) stack. Instead, merge runs of length 1, then 2, then 4, and so on: in each pass, cut off two runs of the current length from the front of the rest, merge them, and append the result behind a dummy. log₂ n passes of O(n) each give O(n log n) time with a few references of extra space.</p>
<p><b>k lists.</b> Merging k sorted lists one after another costs O(kN) for N nodes in total, because the growing result is walked again each time (P0023#w1). A min-heap of the k front nodes takes the smallest in O(log k), O(N log k) in total; merging the lists in pairs, round after round, gives the same bound. This module's second practice session uses Merge k Sorted Lists as a bridge to heaps in M12.</p>
<p><b>Counting inversions.</b> An inversion is a pair i &lt; j with a[i] &gt; a[j]. While merging, each time the right half's front is taken before the left half's remaining nodes, it forms an inversion with every one of them, so merge sort counts all inversions in O(n log n). AtCoder ABC 190 F builds on this count.</p>
<p><b>Why not quicksort?</b> Partitioning a list around a pivot is easy (two dummies, as in Partition List), but a list cannot reach a random or middle pivot in O(1), and a first-node pivot is O(n²) on sorted input. Merge sort's worst case is O(n log n) and it is stable, which is why it is the standard choice for lists.</p>`,
  interview: {
    answer: `<p>"To merge two sorted lists I keep a dummy node and a tail pointer. While both lists have nodes, I link the smaller front node after tail, advance that list and move tail on; on a tie I take from the first list so the merge is stable. The invariant is that dummy.next through tail is the sorted merge of everything taken so far, and every taken node is no bigger than anything still waiting. When one list runs out, the rest of the other is already sorted and at least as large, so one link attaches it, and I return dummy.next. That's O(m + n) time and O(1) extra space, and no new nodes. To sort a whole list I use merge sort: find the first middle with slow and fast pointers, with fast starting one node ahead so two nodes split one and one, cut there, sort both halves and merge them. That's O(n log n) time and O(log n) stack, and bottom-up merging would make the space constant. I'd test empty lists, one empty and one not, equal values, and lists of length one and two."</p>`,
    followups: [
      { q: "How would you merge k sorted lists?", a: "Put the front node of every non-empty list into a min-heap ordered with Comparator.comparingInt on the value, then repeatedly poll the smallest, link it after tail and offer its next. That's O(N log k) for N nodes; merging one list at a time would be O(kN)." },
      { q: "Can you check whether a list is a palindrome in O(1) space?", a: "Yes: split after the first middle, reverse the second half, walk both halves comparing values, then reverse the second half back and reattach it so the caller's list is unchanged. O(n) time, O(1) space." }
    ]
  },
  recall: {
    line: "Merge: dummy + tail, take the smaller front with <=, attach the leftover in one link, return dummy.next. Sort: cut after the first middle (fast = head.next), sort both halves, merge.",
    cards: [
      { front: "Which cues point to merging, splitting or merge sort on a list?", back: "Two sorted lists to combine; 'sort a linked list'; compare or weave the two halves (palindrome, reorder); lists that may share a tail; numbers stored as digit lists." },
      { front: "Invariant of merging two sorted lists behind a dummy?", back: "dummy.next .. tail is the sorted merge of the nodes taken so far, and every taken node is <= every node still waiting in either list." },
      { front: "Time and space of merge sort on a linked list?", back: "O(n log n) time (log n levels, each walking and merging n nodes); O(log n) recursion stack, or O(1) extra space bottom-up; no arrays." },
      { front: "Why must the split for merge sort start fast at head.next?", back: "With fast = head a two-node list splits into itself and an empty list, so the recursion never shrinks and ends in StackOverflowError." },
      { front: "Java fact: how does LinkedList.sort sort?", back: "It inherits List's default sort: copy the elements into an array, sort it with TimSort (a stable merge sort), and write them back: O(n log n) time, O(n) extra space." }
    ]
  },
  references: [
    { title: "Java SE 21 API: List.sort (default implementation and stability)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/List.html#sort(java.util.Comparator)" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 3 (merge sort)", url: "https://cses.fi/book/book.pdf" }
  ],
  quick: [
    { type: "single", q: "The merge loop ends because list1 is null while list2 still holds 7 → 9. What should the code do?",
      options: [
        { t: "tail.next = list2, one link for all the rest", ok: true, why: "list2 is sorted and every node in it is at least as large as everything merged, so it can be attached as a whole." },
        { t: "Loop over list2 and link its nodes one by one", ok: false, why: "Correct but unnecessary: the rest is already linked in order." },
        { t: "Nothing: the loop has taken every node it needs", ok: false, why: "That drops 7 and 9 (P0021#w1)." }
      ] },
    { type: "short", q: "In merge sort on a list, which single assignment cuts the list after the first middle node slow?",
      answers: ["slow.next = null", "slow.next = null;", "slow.next=null"], why: "Save second = slow.next first, then cut, so that the first half ends at slow and the halves are independent lists." },
    { type: "order", q: "Put the steps of an O(1)-space palindrome check on a linked list in order.",
      items: ["Find the first middle with slow and fast pointers", "Cut the list after it", "Reverse the second half", "Compare the two halves node by node", "Reverse the second half back and reattach it"],
      why: "The comparison needs the second half read backwards, which the reversal gives without extra memory; the last step restores the caller's list." }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Two sorted lists to combine into one sorted list, relinking the nodes",
      "\"Sort a linked list\" in O(n log n) time with O(1) or O(log n) extra space",
      "Compare or weave the first and second halves of a list: palindrome, reorder L0, Ln, L1, Ln−1, …",
      "Two lists that may share their last nodes, or numbers stored as digit lists to add"
    ],
    not: [
      "Not for k lists merged one at a time: that is O(kN); use a heap of fronts or pairwise merging (P0023, M12)",
      "Not when the data is in an array and stability is not needed: Arrays.sort on ints is simpler and faster",
      "Not when the input may not be changed even temporarily: copy the values into an array or a stack instead of reversing a half"
    ]
  },
  idea: "Build list algorithms from three tools: merge two sorted lists by repeatedly linking the smaller front node behind a dummy, cut a list after its first middle, and walk two lists in step.",
  invariant: "// dummy.next .. tail is the sorted merge of the nodes taken so far, and every taken node is <= every node still waiting",
  correctness: `<p><b>The merge</b> (loop invariant). Claim: at the top of the loop, <code>dummy.next .. tail</code> is the sorted merge of the nodes taken so far, every taken node is ≤ every node still in either list, and both lists are still sorted. <i>Initialisation:</i> nothing is taken, the merged part is empty, and the inputs are sorted by the contract. <i>Maintenance:</i> the smaller front node is ≤ its own successors (its list is sorted) and ≤ the other list's front, hence ≤ every waiting node; linking it after <code>tail</code> keeps the merged part sorted, because by the invariant it is ≥ every taken node. <i>Termination:</i> each iteration takes one node, so the loop ends after at most m + n iterations with one list empty. The other is sorted and all its nodes are ≥ every taken node, so attaching it completes a sorted list of all m + n nodes. With <code>&lt;=</code>, an equal value from the first list is taken before the second list's, so equal keys keep their order: the merge is stable.</p>
<p><b>Merge sort</b> (strong induction on n). Lists of 0 or 1 node are sorted. For n ≥ 2, the first-middle split gives halves of ⌈n/2⌉ and ⌊n/2⌋ nodes, both at least 1 and both smaller than n, so by induction the recursive calls return them sorted, and the merge of two sorted lists is sorted. The split must make both halves smaller: with the second middle, n = 2 gives halves of 2 and 0, and the induction (and the program) never terminates.</p>
<p><b>Intersection.</b> Let list A have a nodes before the shared part, list B have b, and let c ≥ 0 nodes be shared. A pointer that walks A, steps onto <code>null</code>, then walks B reaches B's first shared node after a + c + 1 + b steps; the other pointer reaches the same node after b + c + 1 + a steps, the same number. Before that step they never stand on the same node, and are never both <code>null</code>: at every step they are either in different lists' own parts, or in the same list's own part at different positions, or in the shared part at distances from its start that differ by |a − b|. The one exception is a = b, where they reach the first shared node (or <code>null</code>, when c = 0) together after a steps, which is also the right answer. If c = 0 and a ≠ b, both are <code>null</code> after a + b + 1 steps, and the loop returns <code>null</code>.</p>`,
  cost: `<p><b>Merge:</b> at most m + n iterations of O(1) work: O(m + n) time, O(1) extra space (one dummy node), no allocation. <b>Split:</b> about n/2 moves. <b>Merge sort:</b> the recursion has ⌈log₂ n⌉ levels; on each level the splits walk and the merges relink every node once, so O(n log n) time. Measured in <code>BookingSort.java</code>, 100 000 bookings took 1 536 232 comparisons, below n log₂ n ≈ 1 660 964. The stack holds O(log n) frames, about 17 for 10⁵ nodes; the bottom-up version needs O(1). <b>Reorder and palindrome:</b> split, reverse and one walk: O(n) time, O(1) space. <b>Intersection:</b> at most a + b + c + 1 steps per pointer, O(1) space. <b>Adding digit lists:</b> O(max(m, n)) time, plus one new node per digit of the sum.</p>
<p><b>Java's own:</b> <code>List.sort</code> on a <code>LinkedList</code> copies the n elements into an array (O(n) extra space), runs TimSort, O(n log n) worst case and fewer comparisons on partly sorted input, and writes the elements back through a list iterator.</p>`,
  template: {
    file: "practice/templates/m10-l4.java",
    varies: `<p>What varies: the comparison (by value, by a record's key with <code>Integer.compare</code>, ties to the first list for stability); what is combined (two lists, two halves, k lists through a heap); what you do after the split (sort recursively, reverse and compare, reverse and weave); and whether new nodes are allowed (adding numbers creates them, merging and sorting relink).</p>`
  },
  trace: {
    widget: "linked-list", engine: "merge",
    input: { a: [2, 5, 9], b: [3, 5, 6] },
    intro: `<p>Predict each step: which list's head is taken, where <code>tail</code> moves, and what the merged part holds. There is a tie at 5: predict which 5 comes first. At the end, predict what the last link attaches and which node is returned.</p>`,
    second: { input: { a: [1, 8], b: [2, 3, 9] }, columns: ["list1", "list2", "merged"],
      intro: `<p>Now fill the table for a second input without the visualiser: after each node is taken, write what is left of <code>list1</code> and <code>list2</code> (as lists, or <code>null</code>) and the merged part so far. The last row is the attachment of the leftover.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put merge sort on a linked list in order and indent it",
    lines: [
      { code: "static ListNode sortList(ListNode head) {", indent: 0 },
      { code: "if (head == null || head.next == null) return head;", indent: 1 },
      { code: "ListNode slow = head, fast = head.next;", indent: 1 },
      { code: "while (fast != null && fast.next != null) {", indent: 1 },
      { code: "slow = slow.next;", indent: 2 },
      { code: "fast = fast.next.next;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "ListNode second = slow.next;", indent: 1 },
      { code: "slow.next = null;", indent: 1 },
      { code: "return merge(sortList(head), sortList(second));", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "ListNode slow = head, fast = head;", indent: 1, defect: "recursion", why: "That finds the second middle: a two-node list splits into itself and an empty list, and the recursion never ends (StackOverflowError in SplitPoint.java)." },
      { code: "if (head == null) return head;", indent: 1, defect: "recursion", why: "Without the one-node base case, a single node splits into itself and nothing for ever; one node is already sorted." },
      { code: "return merge(head, second);", indent: 1, defect: "wrong-technique", why: "Merging needs two sorted lists; the halves must be sorted recursively first, or the result is not sorted." }
    ]
  },
  ladder: {
    warmup: ["P0021", "P0160"],
    core: ["P0148", "P0143", "P0234", "P0002"],
    stretch: ["P0023"],
    disguised: ["P0328"],
    deeper: [
      { title: "CSES 1084 Apartments (two sorted sequences walked in step)", url: "https://cses.fi/problemset/task/1084" },
      { title: "AtCoder ABC 190 F Shift and Inversions", url: "https://atcoder.jp/contests/abc190/tasks/abc190_f" }
    ]
  },
  bugs: [{ ref: "P0021#w1" }, { ref: "P0021#w3" }, { ref: "RS08#w1" }, { ref: "P0023#w1" }],
  whatIf: [
    { q: "What if there were k sorted lists instead of two?", a: "Merging them one at a time walks the growing result again for every list: O(kN), too slow for k = 10⁴ (P0023#w1). A min-heap of the k fronts, or pairwise merging, gives O(N log k)." },
    { q: "What if the sort must use O(1) extra space?", a: "Recursion uses O(log n) stack. Merge bottom-up instead: runs of length 1, 2, 4, … merged pass by pass behind a dummy, O(n log n) time and O(1) space." },
    { q: "What if the list is too large to fit in memory?", a: "Use an external merge sort: sort chunks that fit, write each as a sorted run on disk, then merge the runs with a heap of their fronts, reading each run sequentially." },
    { q: "What if the palindrome check may not change the list at all, even for a moment?", a: "Then you cannot reverse a half in place. Copy the values into an int[] or push the first half onto an ArrayDeque and compare: O(n) time and O(n) space." }
  ],
  contrast: {
    pattern: "heap",
    text: `<p><b>Linear merge or a heap of fronts?</b> Both combine sorted sequences. With two lists, one comparison per node and a dummy head give O(m + n) with no extra structure. With k lists, comparing all k fronts at every step costs O(k) per node, so a <code>PriorityQueue</code> of the fronts (M12) brings each step down to O(log k). The cue is simply how many sorted inputs there are: two means a merge loop, "k lists" or "k sorted arrays" means a heap or pairwise merging.</p>`
  }
};
