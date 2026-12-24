// Lesson 11.1 · Building them: stacks, queues and deques on arrays, ArrayDeque, and a queue from
// two stacks. Timings were recorded with Java 21.0.13 (default G1 collector, 8 cores) on runs of
// practice/examples/m11-l1/DequeTiming.java.
const RING = [105, 106, null, null, null, null, 103, 104];
const ringCell = (v, i) => `<rect class="${v == null ? "c-mute" : "c-hl"}" x="${28 + i * 70}" y="58" width="62" height="40" rx="6"/><text class="t" x="${59 + i * 70}" y="84" text-anchor="middle">${v == null ? "free" : v}</text><text class="t-s" x="${59 + i * 70}" y="116" text-anchor="middle">${i}</text>`;
const stackBox = (x, y, v, cls) => `<rect class="${cls}" x="${x}" y="${y}" width="96" height="34" rx="6"/><text class="t" x="${x + 48}" y="${y + 22}" text-anchor="middle">${v}</text>`;

export default {
  id: "m11-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m10-l1", "m03-l4", "m02-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A stack hands back the item that went in last; a queue hands back the item that went in first; a deque lets you add and remove at both ends. All three fit in one array if you move a couple of index numbers instead of moving the items, so every operation is a few steps, whatever the size. Java's <code>ArrayDeque</code> is exactly that array, which is why it is the class to use for all three.</p>`,
  analogy: {
    text: `<p>Think of the tracks at a Rail Saathi yard. A dead-end siding is a stack: the coach that went in last is the first one that can come out. A through platform is a queue: trains enter at one end and leave at the other, in arrival order. A track open at both ends, where the shunting engine can attach or detach coaches at either end, is a deque.</p>`,
    limit: `<p>On a real track the coaches have to move; in the array nothing moves at all. Only the numbers that say where the front and the back are change, which is what makes each operation O(1).</p>`
  },
  how: `<p><b>A stack on an array.</b> Keep an array <code>a</code> and a count <code>size</code>. The invariant is that <code>a[0..size)</code> holds the items from the bottom to the top. Push writes <code>a[size++] = x</code>, pop returns <code>a[--size]</code>, and peek reads <code>a[size − 1]</code>. When the array is full, copy it into one twice as long; lesson 3.4 showed that doubling makes each push O(1) amortised.</p>
<p><b>A queue on an array: the circular buffer.</b> A queue removes at the front and adds at the back. If the front index only ever moves right, the slots it leaves behind are wasted and the array runs out although few items are waiting. The fix is to let both ends wrap around: keep <code>head</code>, the index of the front item, and <code>size</code>. The items, front to back, are <code>a[head]</code>, <code>a[(head + 1) % cap]</code>, …, and the next item joins at <code>(head + size) % cap</code>, where <code>cap = a.length</code>. Removing the front is <code>head = (head + 1) % cap</code>. The count matters: with only a head and a tail index, "empty" and "full" both look like <code>head == tail</code>. Either keep <code>size</code>, as here, or always leave one slot free, as <code>ArrayDeque</code> does.</p>
<p><b>A deque: both ends.</b> Adding at the front moves head one step back: <code>head = (head − 1 + cap) % cap</code>. The <code>+ cap</code> is not decoration. Java's <code>%</code> keeps the sign of its left operand, so <code>(0 − 1) % 8</code> is −1 and the next array access throws. Removing at the back is <code>size−−</code> and reading the slot <code>(head + size) % cap</code>.</p>
<p><b>Growing a ring.</b> When <code>size == cap</code>, allocate a bigger array and copy the items <i>in queue order</i>: <code>b[i] = a[(head + i) % cap]</code>, then <code>head = 0</code>. <code>Arrays.copyOf</code> alone would keep the wrapped part at the start of the new array, after the free space instead of after the last item. The worked example prints the raw array so you can watch the wrap appear and then disappear when the buffer grows.</p>
<p><b>Fixed capacity: circular queue designs (622, 641).</b> Design Circular Queue and Design Circular Deque fix the capacity in the constructor. Nothing grows: <code>enQueue</code> returns false when <code>size == k</code>, <code>Front</code> is <code>a[head]</code>, <code>Rear</code> is <code>a[(head + size − 1) % k]</code>, and both return −1 on an empty queue. The invariant and the index arithmetic are exactly the ones above.</p>
<p><b>ArrayDeque in JDK 21.</b> The source keeps one <code>Object[] elements</code> and two indices: <code>head</code>, the front item, and <code>tail</code>, the slot where the next item at the back will go. A comment states the invariant: every cell that holds no item is <code>null</code>, and there is always at least one <code>null</code> slot, at <code>tail</code>. That is why nulls are forbidden (<code>addFirst(null)</code> throws <code>NullPointerException</code>): a <code>null</code> read at <code>head</code> can only mean "empty", so <code>poll</code> returns <code>null</code> without checking a size. The indices wrap with small helpers, <code>inc</code> (<code>if (++i &gt;= modulus) i = 0</code>) and <code>dec</code> (<code>if (−−i &lt; 0) i = modulus − 1</code>), so there is no <code>%</code> and no sign trap. The default constructor allocates 17 slots for 16 items, and <code>grow</code> doubles the array (plus 2) while it has fewer than 64 slots and adds 50% after that; it never shrinks. Its stack methods work at the head: <code>push</code> is <code>addFirst</code>, <code>pop</code> is <code>removeFirst</code>, <code>peek</code> is <code>peekFirst</code>. Its queue methods add at the tail and remove at the head: <code>offer</code> is <code>offerLast</code>, <code>poll</code> is <code>pollFirst</code>. On an empty deque <code>pop</code>, <code>remove</code> and <code>element</code> throw <code>NoSuchElementException</code>, while <code>poll</code> and <code>peek</code> return <code>null</code>.</p>
<p><b>Why not Stack or LinkedList.</b> <code>Stack</code> extends <code>Vector</code>, an array that doubles, so it is a stack on an array too. But its <code>pop</code> and <code>peek</code> are <code>synchronized</code>, <code>push</code> calls the <code>synchronized</code> <code>addElement</code>, and it inherits <code>get(i)</code>, <code>add(i, x)</code> and <code>remove(i)</code>, which let any caller reach into the middle of a "stack". It also iterates and prints from the bottom (lesson 2.4: <code>[1, 2, 3]</code> where <code>ArrayDeque</code> shows <code>[3, 2, 1]</code>). Its own Javadoc says the <code>Deque</code> interface and its implementations "should be used in preference to this class". <code>LinkedList</code> allocates a <code>Node</code> object with three fields (<code>item</code>, <code>next</code>, <code>prev</code>) for every item, accepts <code>null</code> (so a <code>null</code> from <code>poll</code> is ambiguous), and as a <code>List</code> offers <code>get(i)</code> in O(n).</p>
<p><b>Measured.</b> The JDK 21 Javadoc says <code>ArrayDeque</code> is "likely to be faster than Stack when used as a stack, and faster than LinkedList when used as a queue". <code>DequeTiming.java</code> checks that with 2 million boxed values on Java 21.0.13 (three runs; the times are the best of five rounds):</p>
<ul>
<li><b>Memory:</b> about 5.3 bytes per item for <code>ArrayDeque</code> (one 4-byte reference per slot plus growth room) and 24.0 for <code>LinkedList</code> (one 24-byte node per item). The <code>Integer</code> objects come on top for both.</li>
<li><b>A queue that items pass through</b> (2 million offers and polls, about 1 000 waiting, the shape of a BFS): 7.4 to 7.6 ms for <code>ArrayDeque</code> and 10.3 to 22.3 ms for <code>LinkedList</code>, which creates a node for every offer and leaves it as garbage after every poll. An <code>int[]</code> ring took 5.4 to 5.6 ms.</li>
<li><b>Iterating</b> over 2 million stored items: 3.4 to 3.6 ms against 9.8 to 11.1 ms.</li>
<li><b>A deep stack</b> (2 million pushes, then 2 million pops) is the surprise: 33 to 34 ms for <code>ArrayDeque</code>, 28 to 35 ms for <code>Stack</code>, 14 to 15 ms for <code>LinkedList</code>, and 4 to 7 ms for an <code>int[]</code>. With <code>-XX:+UseParallelGC</code> the three classes took 11 to 15 ms each ("Go deeper" explains why). And with a small heap, <code>-Xmx256m</code> as in a small container, the order flipped back: <code>LinkedList</code> took 62 to 72 ms against 26 to 27 ms for <code>ArrayDeque</code>, because two million live nodes keep the garbage collector busy.</li>
</ul>
<p>So the folklore "ArrayDeque is always faster" is not what the run shows. What it does show is this. <code>ArrayDeque</code> needs a quarter of the memory of <code>LinkedList</code>, and that memory turns into time as soon as the heap is tight. It is faster as a queue and to iterate. <code>Stack</code>'s locks bring nothing in a single thread, although the JIT makes them cheap. And a primitive <code>int[]</code> wins by a wide margin whenever the items are ints. Choose <code>ArrayDeque</code> for the memory, the clean end-only API and the null rule, and an <code>int[]</code> stack or ring when speed really matters.</p>
<p><b>A queue from two stacks (232).</b> Keep two stacks, <code>in</code> and <code>out</code>. Every push goes onto <code>in</code>. For pop or peek, if <code>out</code> is empty, pop every item from <code>in</code> and push it onto <code>out</code>; that reverses them, so the oldest item ends on top of <code>out</code>. The invariant: the queue, front to back, is <code>out</code> from top to bottom followed by <code>in</code> from bottom to top. Refilling only when <code>out</code> is empty keeps it true; pouring onto a non-empty <code>out</code> would put newer items on top of older ones. <code>empty()</code> must look at both stacks.</p>
<p><b>Its amortised cost.</b> One pop can move n items, so the worst case of a single call is O(n). Over a whole run, each item is pushed onto <code>in</code> once, moved at most once (a pop and a push) and popped from <code>out</code> at most once: at most 4 stack operations per item, so n calls cost O(n) in total and O(1) amortised each. The potential method of lesson 3.4 gives the same bound: let Φ = 2 × (items in <code>in</code>). A push costs 1 + 2 = 3; a pop without a refill costs 1; a pop that moves m items costs (2m + 1) − 2m = 1. Φ starts at 0 and never goes negative, so n calls cost at most 3n stack operations.</p>`,
  diagrams: [
    {
      id: "ring-buffer", title: "A queue that wraps around the end of the array",
      alt: "An array of capacity 8 with slots 0 to 7. Slots 6, 7, 0 and 1 hold 103, 104, 105 and 106; slots 2 to 5 are free. head is 6 and size is 4, so the queue, front to back, is a[6], a[7], a[0], a[1], that is 103, 104, 105, 106. The next item at the back goes to slot (6 + 4) % 8 = 2, and an item added at the front would go to slot (6 − 1 + 8) % 8 = 5.",
      svg: `<svg viewBox="0 0 600 220" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="28" y="24">capacity 8 · head = 6 · size = 4</text>
<text class="t t-b" x="${59 + 6 * 70}" y="46" text-anchor="middle">head</text>
<text class="t t-b" x="${59 + 2 * 70}" y="46" text-anchor="middle">next back</text>
<g>${RING.map(ringCell).join("")}</g>
<text class="t" x="28" y="150">front to back: a[6], a[7], a[0], a[1] = 103, 104, 105, 106</text>
<text class="t-s" x="28" y="178">addLast writes a[(head + size) % 8] = a[2]</text>
<text class="t-s" x="28" y="200">addFirst writes a[(head − 1 + 8) % 8] = a[5]; pollFirst reads a[6], then head = 7</text>
</svg>`
    },
    {
      id: "two-stacks", title: "A queue made of two stacks",
      alt: "Two stacks drawn upright. out holds 22 on top. in holds 23 at the bottom and 24 on top. The queue, front to back, is out from top to bottom and then in from bottom to top: 22, 23, 24. A push goes on top of in; a pop takes the top of out; only when out is empty are all of in's items moved across, which reverses them.",
      svg: `<svg viewBox="0 0 560 190" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="128" y="24" text-anchor="middle">out</text>
<text class="t t-b" x="368" y="24" text-anchor="middle">in</text>
${stackBox(80, 84, "22", "c-hl")}
<text class="t-s" x="188" y="106">top of out: the front</text>
${stackBox(320, 50, "24", "c-box")}
${stackBox(320, 84, "23", "c-box")}
<text class="t-s" x="428" y="72">top of in: the back</text>
<path class="ln" d="M 70 124 L 186 124"/><path class="ln" d="M 310 124 L 426 124"/>
<text class="t" x="20" y="156">queue, front to back: 22 (out, top down), then 23, 24 (in, bottom up)</text>
<text class="t-s" x="20" y="178">push: onto in · pop: off out · refill only when out is empty</text>
</svg>`
    }
  ],
  example: {
    title: "One circular buffer as a queue, a stack and a deque",
    tabs: [
      { label: "RingBuffer.java", file: "practice/examples/m11-l1/RingBuffer.java",
        output: "Ticket window as a queue (addLast, pollFirst):\n  101-103 join   [101, 102, 103, _] head=0 size=3\n  serve 101, 102   [_, _, 103, _] head=2 size=1\n  104-106 join   [105, 106, 103, 104] head=2 size=4\n  107-108 join   [103, 104, 105, 106, 107, 108, _, _] head=0 size=6\n  served in order: 103 104 105 106 107 108\nSiding as a stack (addLast, pollLast):\n  coaches 7, 3, 9 enter   [7, 3, 9, _] head=0 size=3\n  they leave: 9 3 7\nA deque (addFirst for a passenger sent to the front):\n  301, 302 join, 300 to the front   [301, 302, _, 300] head=3 size=3\n  front to back: 300 301 302\nArrayDeque: queue [101, 102, 103, 104, 105, 106, 107, 108], poll 101; stack [9, 3, 7], pop 9\n" }
    ],
    note: `<p>Run it with <code>java --source 21 RingBuffer.java</code>. Read the third line of the queue: 105 and 106 went to slots 0 and 1 although they are the last two items, because the back wrapped around; head is still 2. The next add finds the buffer full, so <code>grow</code> copies the items in queue order into 8 slots and head becomes 0. In the deque part, adding 300 at the front of a buffer whose head is 0 moves head to slot 3, the end of the array. The last line shows <code>ArrayDeque</code> printing its stack top first, because <code>push</code> adds at the head.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>An empty <code>ArrayDeque&lt;Integer&gt; d</code> runs <code>d.push(1); d.push(2); d.offer(3);</code>. What do <code>d.poll()</code> and then <code>d.pop()</code> return? Write both numbers.</p>`,
      answer: "2 1", accept: ["2 1", "2, 1", "2 then 1"],
      explain: `<p><code>push</code> adds at the front and <code>offer</code> at the back, so the deque is <code>[2, 1, 3]</code>. <code>poll</code> and <code>pop</code> both remove from the front: first 2, then 1, leaving <code>[3]</code>. <code>MixedEnds.java</code> prints <code>poll() 2, then pop() 1, left [3]</code>. Mixing <code>push</code> and <code>offer</code> on one deque is how a BFS silently turns into something else: decide which end each operation uses and stick to one pair.</p>` },
    { type: "choose", q: `<p>A BFS over the Rail Saathi network will put up to 10⁶ station ids through a queue. Which choice is best?</p>`,
      options: [
        { t: "ArrayDeque<Integer> with offer and poll", ok: true, why: "One growing array, O(1) amortised at both ends, about 5 bytes per waiting item plus the Integer, and no node garbage per offer." },
        { t: "LinkedList<Integer> with offer and poll", ok: false, why: "Correct, but every offer allocates a 24-byte node; in the measured queue workload it was slower and used about four times the memory per item." },
        { t: "ArrayList<Integer> with add and remove(0)", ok: false, why: "remove(0) shifts every remaining item left, O(n) per poll, so the BFS becomes O(n²)." },
        { t: "Stack<Integer> with push and pop", ok: false, why: "A stack hands back the newest item, so the search would go deep first and the distances would be wrong." }
      ] },
    { type: "fixbug", q: `<p>This <code>addFirst</code> of a ring buffer throws <code>ArrayIndexOutOfBoundsException: Index -1 out of bounds for length 4</code> the first time it runs on an empty buffer (head = 0). Fix the line that moves head.</p>`,
      code: "void addFirst(int x) {\n    if (size == a.length) grow();\n    head = (head - 1) % a.length;\n    a[head] = x;\n    size++;\n}",
      answer: "head = (head - 1 + a.length) % a.length;",
      accept: ["head = (head - 1 + a.length) % a.length;", "head = (head - 1 + a.length) % a.length", "head = Math.floorMod(head - 1, a.length);", "head = Math.floorMod(head - 1, a.length)"],
      explain: `<p>In Java, <code>-1 % 4</code> is −1, because <code>%</code> keeps the sign of the left operand. Adding the length first keeps the value in range: <code>(0 − 1 + 4) % 4 = 3</code>, the last slot. <code>Math.floorMod(head − 1, a.length)</code> also works. <code>ModTrap.java</code> prints <code>-1 % 4 = -1, Math.floorMod(-1, 4) = 3</code>, the buggy exception message and <code>fixed addFirst wrote slot 3</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m11-l1/MixedEnds.java", run: true, output: "after push 1, push 2, offer 3: [2, 1, 3]\npoll() 2, then pop() 1, left [3]\n" },
    { file: "practice/examples/m11-l1/ModTrap.java", run: true, output: "-1 % 4 = -1, Math.floorMod(-1, 4) = 3, (0 - 1 + 4) % 4 = 3\nbuggy addFirst: Index -1 out of bounds for length 4\nfixed addFirst wrote slot 3\n" },
    { file: "practice/examples/m11-l1/DequeTiming.java", run: false }
  ],
  mistakes: [
    { mistake: `<p>Using <code>Stack</code> because the problem says "stack", or <code>LinkedList</code> because the problem says "queue".</p>`,
      fix: `<p>Use <code>ArrayDeque</code> for both: <code>push</code>, <code>pop</code> and <code>peek</code> for a stack, <code>offer</code>, <code>poll</code> and <code>peek</code> for a queue. Remember that it prints and iterates a stack top first, while <code>Stack</code> goes bottom first, so code that iterates must change too.</p>` },
    { mistake: `<p>Mixing <code>push</code> and <code>offer</code> on one <code>ArrayDeque</code>, for example pushing neighbours in a BFS and polling them.</p>`,
      fix: `<p><code>push</code> adds at the front, <code>offer</code> at the back, and both <code>poll</code> and <code>pop</code> remove at the front. push with poll is a stack; offer with poll is a queue. Pick the pair from the order you need and use only that pair.</p>` },
    { mistake: `<p>Telling empty from full with <code>head == tail</code> in a ring that uses every slot.</p>`,
      fix: `<p>Both states have head equal to tail. Keep a <code>size</code> counter (full is <code>size == cap</code>), or keep one slot always free, as <code>ArrayDeque</code> does.</p>` },
    { mistake: `<p>Growing a wrapped ring with <code>Arrays.copyOf</code> and keeping head where it was.</p>`,
      fix: `<p>The wrapped part stays at the start of the new array, separated from the rest by free slots, so the order breaks. Copy the items in queue order, <code>b[i] = a[(head + i) % cap]</code>, and set head to 0.</p>` },
    { mistake: `<p>In the two-stack queue, moving items from <code>in</code> to <code>out</code> on every pop, or while <code>out</code> still holds items.</p>`,
      fix: `<p>Moving onto a non-empty <code>out</code> puts newer items above older ones (P0232#w1), and moving everything back and forth on every call makes each pop O(n) (P0232#w3). Refill only when <code>out</code> is empty.</p>` }
  ],
  production: `<p>Ring buffers are everywhere that data flows from a producer to a consumer at different speeds. <code>ArrayBlockingQueue</code>, a common work queue for Java's <code>ThreadPoolExecutor</code>, is a circular array whose put and take indices wrap to 0 at the end, guarded by a lock. The LMAX Disruptor, a Java library for passing messages between threads, is built around a pre-allocated ring buffer, and network cards and operating-system kernels pass packets through descriptor rings for the same reason: no allocation per item and no data movement. Logs that keep only the last N entries, such as the Linux kernel's message buffer, overwrite the oldest slot when the ring is full, which is the fixed-capacity design of 622.</p>
<p>Deques appear in schedulers: the JDK's <code>ForkJoinPool</code>, behind parallel streams, gives each worker thread a work-stealing deque (its source cites the circular deque of Chase and Lev); the owner pushes and pops tasks at one end, and idle threads steal from the other. Undo and redo in an editor are two stacks, and so are a browser's back and forward buttons (Design Browser History, 1472). The queue from two stacks is how functional languages build immutable queues: Scala's <code>immutable.Queue</code> keeps an "in" list and an "out" list and reverses one into the other when the out list is empty. For the Rail Saathi booking service, a fixed ring of the last 10 000 booking events per counter gives a constant-memory audit trail, and an <code>ArrayDeque</code> is the queue of waiting requests.</p>`,
  deeper: `<p><b>Why the deep-stack timing favoured LinkedList.</b> With the default G1 collector, every reference stored into a large array that lives outside the young generation goes through extra bookkeeping in the write barrier, and the 2-million-slot array of <code>ArrayDeque</code> or <code>Stack</code> is such an array. <code>LinkedList</code> stores its references in freshly allocated young nodes, which the barrier filters out cheaply. The run with <code>java -XX:+UseParallelGC --source 21 DequeTiming.java</code>, whose barrier is simpler, supports this: <code>ArrayDeque</code> took 15.0 to 15.4 ms, <code>Stack</code> 11.0 to 11.1 ms and <code>LinkedList</code> 14.5 to 14.8 ms, while the queue and iteration cases kept their order (6.9 to 7.4 ms against 12.9 to 13.1 ms, and 4.0 to 4.1 ms against 12.4 to 12.6 ms). With <code>java -Xmx256m --source 21 DequeTiming.java</code> the deep-stack case cost <code>LinkedList</code> 62 to 72 ms and <code>ArrayDeque</code> 26 to 27 ms: once the heap is small, the collector has to copy or mark millions of live 24-byte nodes, while the array version keeps one large array. The lesson for interviews and for work is the same: measure the workload you have, and say which collector, heap and shape you measured.</p>
<p><b>Power-of-two capacities.</b> JDK 8's <code>ArrayDeque</code> kept the capacity a power of two and wrapped indices with a mask, <code>(head − 1) &amp; (cap − 1)</code>, which is never negative. The JDK 21 version allows any capacity, wraps with the <code>inc</code> and <code>dec</code> helpers, and grows by 50% once it is large. The LMAX Disruptor still requires a power-of-two ring size, for the cheap mask.</p>
<p><b>Worst-case O(1) with stacks only.</b> The two-stack queue is O(1) amortised but O(n) for the unlucky pop. Hood and Melville (1981) showed how to spread the reversal over the following operations so that every call is O(1) in the worst case; Okasaki's book on purely functional data structures explains these "real-time" queues. In practice a pre-sized ring buffer gives worst-case O(1) with far less code.</p>
<p><b>Thread safety.</b> <code>ArrayDeque</code> is not thread-safe. For a queue shared between threads use <code>ArrayBlockingQueue</code> (bounded, one lock), <code>LinkedBlockingQueue</code>, or the lock-free <code>ConcurrentLinkedQueue</code> and <code>ConcurrentLinkedDeque</code>; never wrap a <code>Stack</code> and hope its locks are enough, because a check-then-act sequence such as "if not empty, pop" still races.</p>`,
  interview: {
    answer: `<p>"I'd keep two stacks, in and out. Push always goes onto in. For pop or peek, if out is empty I move everything from in to out, which reverses it, so the oldest item ends up on top of out, and then I use out's top. The invariant is that the queue, front to back, is out from top to bottom followed by in from bottom to top. That's why I only refill when out is empty: pouring onto a non-empty out would put newer items above older ones. And empty has to check both stacks. A single pop can cost O(n) when it triggers a refill, but every item is pushed onto in once, moved once and popped once, so n operations cost at most about 4n stack operations, O(1) amortised per call. In Java I'd use ArrayDeque for both stacks, not Stack, which is a synchronised Vector with index methods, and not LinkedList, which allocates a node per item. If the interviewer needed a worst-case O(1) pop, I'd drop the two stacks and use a circular buffer with a head index and a size."</p>`,
    followups: [
      { q: "In a fixed-capacity circular queue, how do you tell full from empty?", a: "With head and tail alone both look like head == tail. I keep a size counter: empty is size == 0, full is size == capacity, the rear is (head + size − 1) % capacity. The other option is to leave one slot unused, as ArrayDeque does." },
      { q: "Why is the two-stack queue amortised O(1) if one pop can move every item?", a: "Each item is moved from in to out at most once in its life, so all refills together move at most n items. With the potential 2 × |in|, a push costs 3 and every pop costs 1 amortised, so n calls cost at most 3n stack operations." }
    ]
  },
  recall: {
    line: "Move indices, not items: a stack is a[0..size); a ring keeps head and size and wraps with % cap (add cap before % when going backwards); two stacks make a queue, refilled only when out is empty.",
    cards: [
      { front: "Which statement cues point to building a queue, stack or deque yourself?", back: "A design question with restricted tools (only stacks, only queues), a fixed capacity (circular queue), or O(1) at both ends." },
      { front: "Invariant of a ring-buffer deque with head and size?", back: "The items, front to back, are a[head], a[(head + 1) % cap], …, a[(head + size − 1) % cap]; size tells full (size == cap) from empty (size == 0)." },
      { front: "Cost of the queue built from two stacks?", back: "O(1) amortised per call: each item is pushed, moved and popped at most once (4 stack operations). One pop can be O(n). Potential 2 × |in|: push 3, pop 1." },
      { front: "Java trap when a ring's head moves backwards?", back: "(head − 1) % cap is −1 when head is 0, because % keeps the sign. Write (head − 1 + cap) % cap or Math.floorMod(head − 1, cap)." },
      { front: "Why ArrayDeque rather than Stack or LinkedList?", back: "One array: about 5 bytes per item against LinkedList's 24, faster queues and iteration, no nulls, only end operations. Stack is a synchronised Vector with index methods that iterates bottom first." }
    ]
  },
  references: [
    { title: "Java SE 21 API: ArrayDeque", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayDeque.html" },
    { title: "Java SE 21 API: Stack (see the note recommending Deque)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Stack.html" },
    { title: "OpenJDK 21 source: ArrayDeque.java", url: "https://github.com/openjdk/jdk21u/blob/master/src/java.base/share/classes/java/util/ArrayDeque.java" }
  ],
  quick: [
    { type: "single", q: "A ring buffer has capacity 8, head = 5 and size = 4. At which index does addLast write the next item?",
      options: [
        { t: "1", ok: true, why: "(head + size) % 8 = 9 % 8 = 1: the items sit in slots 5, 6, 7 and 0, so the back has wrapped." },
        { t: "9", ok: false, why: "That is head + size without the wrap; slot 9 does not exist in an array of 8." },
        { t: "4", ok: false, why: "Slot 4 is just before head, where addFirst would write." }
      ] },
    { type: "short", q: "In the two-stack queue, when is it safe to move items from in to out? (Answer in a few words.)",
      answers: ["when out is empty", "only when out is empty", "out is empty", "if out is empty", "when out is empty only"], why: "Moving onto a non-empty out would put newer items above older ones, so the next pop would return the wrong item." },
    { type: "single", q: "What does ArrayDeque.poll() return on an empty deque, and why can that never be confused with a stored item?",
      options: [
        { t: "null; ArrayDeque refuses null items, so null can only mean empty", ok: true, why: "addFirst and addLast throw NullPointerException for null, and the source keeps every free cell null." },
        { t: "It throws NoSuchElementException", ok: false, why: "That is pop, remove and element. poll and peek return null instead." },
        { t: "0, the default value of the array", ok: false, why: "The array holds references, not ints; an empty cell is null." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Implement a queue using stacks\", \"a stack using queues\", or any design that limits which operations you may use",
      "A buffer of fixed capacity that rejects or overwrites when full (circular queue or deque)",
      "Items added or removed at both ends in O(1): a deque",
      "\"O(1) amortised per operation\" as a follow-up, which asks for an aggregate or potential argument"
    ],
    not: [
      "Not when the next item is the smallest or largest rather than the oldest or newest: that is a priority queue (M12)",
      "Not when items must be removed from the middle by key: a hash map with a doubly linked list (LRU cache, 10.5)",
      "Not when the main operation is reading by index: an ArrayList"
    ]
  },
  idea: "Keep the items in one array and move indices, not items: one index for a stack, a head and a size that wrap around the end of the array for a queue or a deque.",
  invariant: "// items front to back: a[head], a[(head + 1) % cap], ..., a[(head + size - 1) % cap]; 0 <= size <= cap",
  correctness: `<p><b>The ring buffer</b> (an invariant on the state, checked for every operation). <i>Initialisation:</i> size = 0, so the item list is empty. <i>Maintenance:</i> <code>addLast</code> writes slot <code>(head + size) % cap</code>, the slot just after the last item, which is free because size &lt; cap (a full buffer grows first), and then increments size, so the list gains x at the back. <code>addFirst</code> moves head one slot back, which is free for the same reason, and writes x there. <code>pollFirst</code> returns <code>a[head]</code>, the front by the invariant, and moves head forward. <code>pollLast</code> decrements size and returns the slot that was last. <code>grow</code> copies the items in list order to positions 0 to size − 1 and sets head to 0, which describes the same list. So after every operation the invariant holds, and every result is the item the contract asks for.</p>
<p><b>The two-stack queue.</b> Claim: the queue, front to back, is <code>out</code> from top to bottom followed by <code>in</code> from bottom to top. <i>Initialisation:</i> both stacks are empty, and so is the queue. <i>Maintenance:</i> a push puts x on top of <code>in</code>, the very end of the list, so the queue gains x at the back. If <code>out</code> is not empty, its top is the front, so pop and peek are right. If <code>out</code> is empty, the queue is <code>in</code> from bottom to top; popping <code>in</code> top first and pushing each item onto <code>out</code> leaves <code>in</code>'s bottom item on top of <code>out</code>, so <code>out</code> from top to bottom is the old <code>in</code> from bottom to top: the same queue, and its top is the front. <i>Termination:</i> every call returns the item the queue order says, so the structure behaves as a queue.</p>`,
  cost: `<p><b>Array stack and ring buffer.</b> Each operation without growth does a constant number of array reads, writes and <code>%</code> operations: O(1). Growth copies size items; with doubling the copies over n insertions add up to less than 2n, so each insertion is O(1) amortised (the aggregate argument of lesson 3.4). Space: 4 bytes per slot for an <code>int[]</code>, and up to half the slots can be free right after a growth.</p>
<p><b>Java's classes.</b> <code>ArrayDeque</code>: <code>push</code>, <code>pop</code>, <code>offer</code>, <code>poll</code>, <code>peek</code> and the <code>First</code>/<code>Last</code> methods are O(1) amortised; <code>contains</code> and <code>remove(Object)</code> are O(n). It grows by doubling plus 2 below 64 slots and by 50% above, and never shrinks. Measured with 2 million items: about 5.3 bytes per item, plus 16 bytes for each <code>Integer</code> outside the cached range −128 to 127. <code>LinkedList</code>: O(1) at both ends but a 24-byte node per item (24.0 bytes measured). <code>Stack</code>: O(1) amortised, the same array idea, with <code>synchronized</code> methods.</p>
<p><b>Queue from two stacks.</b> Per item: one push onto <code>in</code>, at most one move (a pop and a push), at most one pop from <code>out</code>: at most 4 stack operations. n calls therefore cost O(n), O(1) amortised per call, with an O(n) worst case for the one pop that refills. Space: O(n) for the items, split between the two stacks.</p>`,
  template: {
    file: "practice/templates/m11-l1.java",
    varies: `<p>What varies between problems: the <b>capacity</b> (growing, as here, or fixed, where <code>addLast</code> returns false when <code>size == k</code> as in 622 and 641); the <b>item type</b> (<code>int[]</code> for speed, or <code>Object[]</code> with generics); which <b>ends</b> you need (one for a stack, both for a deque); and what an empty <code>poll</code> does (throw, return −1 as LeetCode's designs ask, or return <code>null</code>). The index arithmetic does not vary: <code>(head + size) % cap</code> for the back, <code>(head − 1 + cap) % cap</code> for a new front.</p>`
  },
  trace: {
    widget: "stack", engine: "two-stack-queue",
    input: { ops: ["push 21", "push 22", "pop", "push 23", "push 24", "pop", "peek", "pop", "pop", "empty"] },
    intro: `<p>Four passengers' tokens go through a queue built from two stacks. Before each step, predict where the token goes, which value moves next during a refill, and what <code>pop</code> or <code>peek</code> returns. Watch the counters: no token is ever moved from <code>in</code> to <code>out</code> twice.</p>`,
    second: { input: { ops: ["push 5", "push 6", "push 7", "pop", "push 8", "pop", "pop", "pop"] }, columns: ["in", "out"],
      intro: `<p>Now trace a second sequence without the visualiser. Write one row after every step (each push, each single move from <code>in</code> to <code>out</code>, each pop), listing both stacks top first, as <code>ArrayDeque</code> prints them. The first row, after <code>push 5</code>, is in = [5], out = [].</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in the ring-buffer deque",
    code: "void addLast(int x) {\n    if (size == a.length) grow();\n    a[[[1]]] = x;\n    size++;\n}\n\nvoid addFirst(int x) {\n    if (size == a.length) grow();\n    head = [[2]];\n    a[head] = x;\n    size++;\n}\n\nint pollFirst() {\n    int x = a[head];\n    head = [[3]];\n    size--;\n    return x;\n}\n\nprivate void grow() {\n    int[] b = new int[2 * a.length];\n    for (int i = 0; i < size; i++) b[i] = a[[[4]]];\n    a = b;\n    head = 0;\n}",
    blanks: [
      { answer: "(head + size) % a.length", options: ["(head + size) % a.length", "head + size", "(head + size + 1) % a.length"], why: "The next back slot is just after the last item, at head + size, wrapped by the length. Without % the index runs off the end once the buffer has wrapped; + 1 leaves a gap." },
      { answer: "(head - 1 + a.length) % a.length", options: ["(head - 1 + a.length) % a.length", "(head - 1) % a.length", "head - 1"], why: "At head = 0 the new front is the last slot. (head − 1) % length is −1 in Java, and head − 1 has no wrap at all." },
      { answer: "(head + 1) % a.length", options: ["(head + 1) % a.length", "head + 1", "(head - 1 + a.length) % a.length"], why: "The new front is the next slot, wrapping to 0 after the last one. head + 1 runs off the end; moving backwards would return the wrong item next time." },
      { answer: "(head + i) % a.length", options: ["(head + i) % a.length", "i", "head + i"], why: "Copy in queue order, starting at head and wrapping, so the new array holds the items front to back from index 0. Copying a[i] keeps the wrapped part in the wrong place." }
    ]
  },
  ladder: {
    warmup: ["P0225"],
    core: ["P0232", "P0622"],
    stretch: ["P0641"],
    disguised: ["P1472"],
    deeper: [
      { title: "AtCoder ABC 158 D String Formation (a deque and a reversal flag)", url: "https://atcoder.jp/contests/abc158/tasks/abc158_d" },
      { title: "AtCoder ABC 237 D LR insertion (build the answer from both ends)", url: "https://atcoder.jp/contests/abc237/tasks/abc237_d" }
    ]
  },
  bugs: [{ ref: "P0232#w1" }, { ref: "P0232#w2" }, { ref: "P0232#w3" }],
  whatIf: [
    { q: "What if every operation must be O(1) in the worst case, not amortised?", a: "The two-stack queue fails: one pop can reverse n items. Use a circular buffer, pre-sized so that it never grows, or a real-time queue that spreads the reversal over later operations (Hood and Melville)." },
    { q: "What if several threads push and pop at the same time?", a: "ArrayDeque and the ring above race. Use ArrayBlockingQueue (a ring with a lock, bounded), LinkedBlockingQueue or ConcurrentLinkedDeque; a Stack's per-method locks do not make check-then-act sequences safe." },
    { q: "What if the queue must keep only the last k items and overwrite the oldest?", a: "Use a fixed ring of k slots: when size == k, write at head and advance head instead of growing. Memory stays O(k) whatever the stream length." },
    { q: "What if you also need the minimum of the items in the queue in O(1)?", a: "Build the queue from two stacks that each store (value, minimum so far); the queue's minimum is the smaller of the two tops. Each operation stays O(1) amortised (lesson 11.2 builds the min stack; 11.5 gives a deque alternative)." }
  ],
  contrast: {
    pattern: "heap",
    text: `<p><b>Queue or priority queue?</b> Both have "queue" in the name, and both offer and poll. A queue hands back the <i>oldest</i> item, so its order is fixed at insertion and each operation is O(1). A priority queue hands back the <i>smallest</i> by a comparator, whatever the arrival order, at O(log n) per operation. Cue: "in the order they arrived", "first come, first served", or level by level means a queue (<code>ArrayDeque</code>); "the cheapest", "the earliest deadline" or "the most urgent next" means a <code>PriorityQueue</code> (M12).</p>`
  }
};
