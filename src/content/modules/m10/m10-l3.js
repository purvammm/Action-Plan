// Lesson 10.3 · Fast and slow pointers. Builds on lesson 3 of the learner's 90-day guide ("From
// 'is there a circle?' to 'where does the cycle start?'", Days 18–19), reusing its list and its
// prediction-first steps. Outputs recorded with Java 21.0.13 from practice/examples/m10-l3/.
const node = (x, y, label, cls = "c-box", w = 72) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="34" rx="6"/><text class="t" x="${x + w / 2}" y="${y + 22}" text-anchor="middle">${label}</text>`;
const link = (x1, y1, x2, y2, cls = "ar") => `<path class="${cls}" d="M ${x1} ${y1} L ${x2} ${y2}"/>`;
const tag = (x, y, label) => `<text class="t-s" x="${x}" y="${y}" text-anchor="middle">${label}</text>${link(x, y + 5, x, y + 15)}`;

export default {
  id: "m10-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m10-l1", "m06-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Two references walk along the same list. Either one moves twice as fast as the other, or both move at the same speed with a fixed distance between them. Because you know exactly how far apart they are, the slow one tells you where the middle is, which node is n places from the end, or whether the list loops back on itself and where the loop begins. Nothing is changed and no extra memory is used.</p>`,
  analogy: {
    text: `<p>Two runners on a track that starts with a straight approach and then becomes a loop. If one runs twice as fast, he can only catch the slower runner from behind if the track loops: on a plain straight he just reaches the end first. And when a straight track ends, the slower runner is exactly halfway.</p>`,
    limit: `<p>Real runners move continuously and could pass each other between two checks. The pointers move in whole nodes, and that is why they cannot pass without meeting: inside the loop the gap between them shrinks by exactly one node per move.</p>`
  },
  how: `<p><b>Two speeds: the middle.</b> Start <code>slow</code> and <code>fast</code> at the head; each move, <code>slow</code> advances one node and <code>fast</code> two, while <code>fast != null &amp;&amp; fast.next != null</code>. After k moves <code>slow</code> is on node #k and <code>fast</code> on #2k, so when <code>fast</code> cannot take two more steps, <code>slow</code> is halfway. Where <code>fast</code> starts decides which middle you get when the length is even:</p>
<table>
<thead><tr><th>Start</th><th>1, 2, 3, 4, 5</th><th>1, 2, 3, 4, 5, 6</th><th>1, 2</th><th>Used for</th></tr></thead>
<tbody>
<tr><td><code>fast = head</code></td><td>3</td><td>4 (second middle)</td><td>2</td><td>LeetCode 876</td></tr>
<tr><td><code>fast = head.next</code></td><td>3</td><td>3 (first middle)</td><td>1</td><td>splitting for merge sort (lesson 10.4)</td></tr>
</tbody>
</table>
<p>The values come from <code>MiddleTwoWays.java</code>. The order of the loop test matters: <code>fast != null</code> must come first, because <code>&amp;&amp;</code> only evaluates <code>fast.next</code> when <code>fast</code> is not <code>null</code>.</p>
<p><b>One speed, a fixed gap: the nth node from the end.</b> Move <code>lead</code> n nodes ahead of <code>trail</code>, then move both one node at a time until <code>lead</code> is on the last node (second diagram). The gap never changes, so <code>trail</code> is then n nodes behind the last node, which is exactly the node before the nth from the end. Starting both at a dummy lets you remove the head (n = length) with the same line, <code>trail.next = trail.next.next</code>, which you traced in lesson 10.1.</p>
<p><b>Cycles: your own lesson, one step further.</b> Lesson 3 of your 90-day guide used four nodes, A, B, C and D, all holding 7, with D pointing back to B. You predicted the positions (B, C), (C, B), (D, D) after three moves, saw why the loop must test <code>fast</code> before <code>fast.next</code>, why <code>slow == fast</code> compares nodes and not values, and why a pointer restarted at A meets the other one at B, where the cycle starts. The trace below runs that same list, so you can check your old predictions; this lesson then makes the argument exact and general.</p>
<p><b>Phase 1 always meets inside the cycle.</b> Call μ the number of nodes before the cycle and λ the number of nodes in it. If there is no cycle, <code>fast</code> reaches <code>null</code>. If there is one, the pointers cannot meet on the straight part, where <code>fast</code> is ahead and different positions are different nodes. Once <code>slow</code> enters the cycle, measure the gap from <code>fast</code> forwards to <code>slow</code>: each move <code>fast</code> closes two nodes and <code>slow</code> opens one, so the gap shrinks by exactly one. A whole number that drops by one each move must reach zero; it cannot jump over it. So they meet within λ moves of <code>slow</code> entering.</p>
<p><b>Where they meet: k is a multiple of λ.</b> Say they meet after k moves. <code>slow</code> has walked k nodes and <code>fast</code> 2k, and they stand on the same node of the cycle, so <code>fast</code>'s extra k nodes are whole laps: k is a multiple of λ. Together with the bound above, k is the smallest positive multiple of λ that is at least μ. In the first diagram μ = 2 and λ = 4, so they meet after k = 4 moves.</p>
<p><b>Phase 2 lands on the start.</b> At the meeting, <code>slow</code> is k − μ nodes past the cycle's first node. After μ more moves it is k nodes past it, a whole number of laps, so it is back on the first node. A pointer <code>p</code> started at the head reaches the first node after exactly the same μ moves, and it cannot meet <code>slow</code> earlier, because until then <code>p</code> is on the straight part and <code>slow</code> never leaves the cycle. So moving <code>p</code> and <code>slow</code> one node at a time until <code>p == slow</code> stops on the start. Your guide wrote the same idea with d, the distance from the start to the meeting point: μ + d is a multiple of λ. Compare before moving: when μ = 0 the meeting point is the head itself, and the answer is found after zero moves. <code>CycleProof.java</code> checks every one of these claims on all 78 lists of up to 12 nodes that have a cycle, and the 13 that do not.</p>
<p><b>Why speed 2.</b> With any faster speed the pointers still meet, but the argument for phase 2 needs k to be a multiple of λ, and only speed 2 guarantees that. On 1, 2, 3 with 3 pointing back to 2, speed 3 meets after one move and phase 2 then never stops (<code>SpeedThree.java</code>).</p>
<p><b>Identity, not value.</b> Compare nodes with <code>==</code>. A list such as 7, 7, 7 without a cycle makes <code>slow.val == fast.val</code> true at once. The same goes for the memory-hungry alternative, a <code>HashSet&lt;ListNode&gt;</code> of visited nodes, which works because <code>ListNode</code> keeps <code>Object</code>'s identity-based <code>equals</code> and <code>hashCode</code>; a set of values gives false alarms.</p>`,
  diagrams: [
    {
      id: "mu-lambda", title: "μ nodes before the cycle, λ nodes in it",
      alt: "A Rail Saathi service: Yard, then Kurla, then a ring of four stations, Dadar, Parel, Worli and Bandra, with Bandra leading back to Dadar. The two stations before the ring are marked mu = 2, and the ring is marked lambda = 4. Dadar, the first station of the ring, is highlighted as the start. Worli is marked as the meeting point: phase 1 meets there after k = 4 moves, when slow has walked 4 nodes and fast 8, one lap more. In phase 2, slow walks Worli, Bandra, Dadar and p walks Yard, Kurla, Dadar: two moves each, and they meet at Dadar.",
      svg: `<svg viewBox="0 0 600 310" xmlns="http://www.w3.org/2000/svg">
${node(10, 120, "Yard")}${link(82, 137, 114, 137)}${node(120, 120, "Kurla")}${link(192, 137, 234, 137)}
${node(240, 120, "Dadar", "c-hl")}${node(370, 36, "Parel")}${node(500, 120, "Worli", "c-alt", 80)}${node(370, 204, "Bandra")}
${link(312, 126, 368, 72)}${link(442, 64, 504, 118)}${link(506, 156, 446, 206)}${link(370, 214, 314, 158)}
<text class="t t-b" x="406" y="142" text-anchor="middle">λ = 4</text>
${link(10, 170, 192, 170, "ln")}<text class="t t-b" x="101" y="190" text-anchor="middle">μ = 2</text>
<text class="t-s" x="276" y="172" text-anchor="middle">start</text>
<text class="t-s" x="540" y="172" text-anchor="middle">meeting point</text>
<text class="t-s" x="10" y="270">Phase 1: they meet at Worli after k = 4 moves: slow walked 4 nodes, fast 8, one lap more.</text>
<text class="t-s" x="10" y="290">Phase 2: Worli, Bandra, Dadar and Yard, Kurla, Dadar: μ = 2 moves each, to the start.</text>
</svg>`
    },
    {
      id: "fixed-gap", title: "A gap of n nodes finds the nth node from the end",
      alt: "A dummy node, then the list 1, 2, 3, 4, 5, then null, with n = 2. trail is on the node holding 3 and lead on the node holding 5, the last node; a brace marks the gap of 2 nodes between them. The node holding 4, the 2nd from the end, is highlighted: trail.next = trail.next.next removes it.",
      svg: `<svg viewBox="0 0 600 190" xmlns="http://www.w3.org/2000/svg">
${tag(316, 40, "trail")}${tag(516, 40, "lead")}
${node(10, 60, "dummy", "c-alt", 70)}${link(80, 77, 104, 77)}${node(110, 60, "1", "c-box", 52)}${link(162, 77, 184, 77)}${node(190, 60, "2", "c-box", 52)}${link(242, 77, 284, 77)}${node(290, 60, "3", "c-box", 52)}${link(342, 77, 384, 77)}${node(390, 60, "4", "c-hl", 52)}${link(442, 77, 484, 77)}${node(490, 60, "5", "c-box", 52)}${link(542, 77, 562, 77)}<text class="t-s" x="566" y="82">null</text>
${link(316, 110, 516, 110, "ln")}<text class="t-s" x="416" y="128" text-anchor="middle">lead is n = 2 nodes ahead of trail</text>
<text class="t-s" x="10" y="160">lead stops on the last node, so trail is just before the 2nd node from the end;</text>
<text class="t-s" x="10" y="178">trail.next = trail.next.next removes it, and the dummy covers n = length.</text>
</svg>`
    }
  ],
  example: {
    title: "A ring service, a plain line, and the proof checked on every small list",
    tabs: [
      { label: "RingRoute.java", file: "practice/examples/m10-l3/RingRoute.java",
        output: "ring service: Yard > Kurla > Dadar > Parel > Worli > Bandra > back to Dadar\nphase 1: slow and fast meet at Worli after k = 4 moves\nphase 2: p and slow meet at Dadar after 2 moves, so mu = 2\nring length lambda = 4; k = 4 is a multiple of lambda: true\nline: Thane > Mulund > Bhandup > Vikhroli > Ghatkopar > Kurla\nmiddle (fast starts at head):      Vikhroli\nmiddle (fast starts at head.next): Bhandup\n2nd stop from the end: Ghatkopar\n" },
      { label: "CycleProof.java", file: "practice/examples/m10-l3/CycleProof.java",
        output: "lists with a cycle: 78, without: 13, claims that failed: 0\nmost moves in phase 1 and phase 2 together, for n <= 12: 22\n" }
    ],
    note: `<p>Run them with <code>java --source 21 RingRoute.java</code> and <code>java --source 21 CycleProof.java</code>. <code>RingRoute</code> is the first diagram in code: phase 1 meets at Worli after 4 moves, phase 2 finds Dadar after μ = 2 more, and walking once round from Dadar counts λ = 4. On the plain line of six stations, the two starting positions of <code>fast</code> give the two middles. <code>CycleProof</code> builds every list of 0 to 12 nodes, all holding 7, with every possible cycle start or none, and checks that phase 1 meets after the smallest positive multiple of λ that is at least μ, that phase 2 stops on the start after exactly μ moves, and that a list without a cycle never meets. The most moves needed for both phases was 22 for 12 nodes, under 2n.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Eight nodes, #0 to #7, and the last one links back to #3, so μ = 3 and λ = 5. After how many moves of phase 1 do <code>slow</code> and <code>fast</code> meet, and how many moves does phase 2 take? Answer with two numbers, for example <code>4 2</code>.</p>`,
      answer: "5 3", accept: ["5 3", "5, 3", "5 and 3", "k = 5, 3"],
      explain: `<p>k is the smallest positive multiple of λ = 5 that is at least μ = 3, so k = 5: <code>slow</code> is on #5 and <code>fast</code> has walked 10 nodes, one lap more, to #5 as well. Phase 2 takes μ = 3 moves and stops on #3. <code>MeetCount.java</code> prints <code>phase 1: met after 5 moves on #5</code> and <code>phase 2: 3 moves, entry #3</code>.</p>` },
    { type: "predict", q: `<p>On the list 1, 2, 3, 4, 5, 6, the middle loop runs once with <code>fast = head</code> and once with <code>fast = head.next</code>. Which value does <code>slow</code> end on each time? Answer with two numbers, for example <code>2 5</code>.</p>`,
      answer: "4 3", accept: ["4 3", "4, 3", "4 and 3"],
      explain: `<p>With <code>fast = head</code>, <code>fast</code> goes #0, #2, #4 and then past the end to <code>null</code>, so <code>slow</code> makes three moves and stops on #3, which holds 4: the second middle. With <code>fast = head.next</code>, <code>fast</code> goes #1, #3, #5; #5 is the last node, so the loop stops after two moves with <code>slow</code> on #2, which holds 3: the first middle. <code>MiddleTwoWays.java</code> prints <code>n = 6: fast = head gives 4, fast = head.next gives 3</code>.</p>` },
    { type: "choose", q: `<p>Both pointers are inside the cycle. Why can <code>fast</code> never jump over <code>slow</code> without landing on it?</p>`,
      options: [
        { t: "The gap from fast forwards to slow shrinks by exactly one node per move, so it must pass through zero", ok: true, why: "fast closes two nodes and slow opens one each move; a whole number that drops by one each move reaches zero." },
        { t: "fast visits every node of the cycle on every lap", ok: false, why: "fast skips every other node, so on an even cycle it may never visit some nodes; the argument is about the gap, not about visits." },
        { t: "Because the cycle length is always odd", ok: false, why: "The cycle can have any length; the gap argument works for every λ." },
        { t: "It can jump over slow, but then they meet one lap later", ok: false, why: "It cannot jump over it at all with speeds 1 and 2; that is the whole point of the gap argument." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m10-l3/MeetCount.java", run: true, output: "phase 1: met after 5 moves on #5\nphase 2: 3 moves, entry #3\n" },
    { file: "practice/examples/m10-l3/MiddleTwoWays.java", run: true, output: "n = 6: fast = head gives 4, fast = head.next gives 3\nn = 5: fast = head gives 3, fast = head.next gives 3\nn = 2: fast = head gives 2, fast = head.next gives 1\n" },
    { file: "practice/examples/m10-l3/SpeedThree.java", run: true, output: "speed 2: met after k = 2 moves; phase 2 stops on 2 after 1 moves\nspeed 3: met after k = 1 moves; phase 2 has not stopped after 1000 moves\n" }
  ],
  mistakes: [
    { mistake: `<p>Testing <code>fast.next != null &amp;&amp; fast != null</code>, in that order.</p>`, fix: `<p>On a list of even length without a cycle, <code>fast</code> becomes <code>null</code> and <code>fast.next</code> throws <code>NullPointerException</code>. Test <code>fast</code> first; <code>&amp;&amp;</code> then skips the second test (P0141#w1).</p>` },
    { mistake: `<p>Comparing values: <code>slow.val == fast.val</code>, or a <code>HashSet&lt;Integer&gt;</code> of values.</p>`, fix: `<p>Different nodes can hold the same value: 7, 7, 7 without a cycle is reported as cyclic. Compare references with <code>==</code>, or store the nodes themselves (P0141#w2).</p>` },
    { mistake: `<p>Returning the meeting point as the start of the cycle.</p>`, fix: `<p>The meeting point is k − μ nodes past the start, which is the start only by luck. Run phase 2 from the head (P0142#w1).</p>` },
    { mistake: `<p>Moving <code>p</code> and <code>slow</code> before the first comparison in phase 2 (a <code>do</code>-<code>while</code>).</p>`, fix: `<p>When the cycle starts at the head (μ = 0), the meeting point is already the answer, and moving first walks past it. Use <code>while (p != slow)</code> (P0142#w2).</p>` },
    { mistake: `<p>For the nth node from the end, walking until <code>lead == null</code> instead of <code>lead.next == null</code>, or starting both pointers at the head.</p>`, fix: `<p>Both put <code>trail</code> one node off: on the target itself instead of before it, or with no node before the head. Start both at a dummy and stop when <code>lead.next == null</code> (P0019#w3, P0019#w1).</p>` }
  ],
  production: `<p>Floyd's method finds cycles in any sequence where each value determines the next, not only in lists. Pollard's rho algorithm for factoring integers iterates x → x² + c mod n and uses this cycle detection (or Brent's variant) to find a repeat without storing the sequence, and the "rho" is the shape of the first diagram. Testing random number generators uses the same idea to measure the period of a generator. Linked structures in production also get corrupted: a bug that relinks a node to an earlier one makes every later walk spin for ever, and the cheap guard is a cycle check, or simply a cap on the walk. This course's own harness does the second kind of check when it prints a list your method returns: it records each node in an <code>IdentityHashMap</code> and prints <code>"&lt;cycle&gt;"</code> when a node repeats, instead of hanging.</p>
<p>The gap and middle techniques are what make one-pass algorithms on streams possible: "the last k items" of a singly linked log, or the split point of a list for merge sort (lesson 10.4) without counting first. In Rail Saathi, a misconfigured "next stop" table that sends a train round a loop instead of to its terminus is exactly a list with a cycle, and the first station of the loop is where the configuration went wrong.</p>`,
  deeper: `<p><b>Brent's algorithm.</b> Instead of one pointer at double speed, keep a pointer still and move the other up to a power-of-two number of steps, moving the still one up whenever the limit doubles. It makes fewer calls to the "next" function, which matters when computing the next value is expensive (as in Pollard's rho), and it finds λ directly.</p>
<p><b>Functional graphs.</b> A function from a finite set to itself, i → f(i), is a graph where every node has exactly one outgoing edge. Every walk ends in a cycle, and each component is one cycle with trees hanging into it. Linked lists are the special case with in-degree at most one. Find the Duplicate Number (LeetCode 287) reads the array as i → nums[i]; the duplicate value has two incoming edges, so it is where the cycle starts. CSES Planets Cycles asks for the cycle length reached from every node.</p>
<p><b>Other speeds.</b> Speeds a and b still meet if both start at the head, because the gap after k moves is (b − a)·k nodes and some k makes it a whole number of laps. But phase 2 relies on k being a multiple of λ, which only b − a = 1 guarantees; with speeds 1 and 3 phase 2 can loop for ever (<code>SpeedThree.java</code>).</p>
<p><b>Bounds.</b> Phase 1 takes at most μ + λ − 1 moves when μ &gt; 0, and exactly λ when μ = 0; phase 2 takes μ. With n = μ + λ nodes the total stays below 2n, which matches the 22 moves <code>CycleProof.java</code> found as the maximum for n = 12.</p>`,
  interview: {
    answer: `<p>"I'd use Floyd's algorithm, so I need no extra memory. slow and fast start at the head; each step slow moves one node and fast two, and I check fast and fast.next for null first, because reaching null proves there's no cycle. If there is a cycle, once slow is in it the gap from fast forwards to slow shrinks by exactly one per step, so they must meet within one lap. I compare the nodes with double equals, not their values. To find where the cycle starts: when they meet after k steps, fast has walked k more nodes than slow, all in the cycle, so k is a multiple of the cycle length. slow is k minus mu nodes past the start, where mu is the length of the part before the cycle, so mu more steps bring it back to the start. So I put a second pointer at the head and move both one step at a time until they meet; that node is the answer, and if the cycle starts at the head they meet straight away. Both phases are O(n) time and O(1) space. I'd test an empty list, one node with and without a self-loop, a cycle through the head, and equal values without a cycle."</p>`,
    followups: [
      { q: "How would you find the length of the cycle?", a: "From the meeting point, keep one pointer still and walk the other round, counting steps until it comes back: that count is λ. It costs at most λ more steps and no memory." },
      { q: "Why not just use a HashSet of visited nodes?", a: "It's correct and simpler: the first node seen twice is the start. But it stores up to n references, so O(n) extra space, and it only works with identity-based equality, which ListNode has. Floyd gives the same answer in O(1) space, and that is usually what the question is testing." }
    ]
  },
  recall: {
    line: "slow +1, fast +2, test fast before fast.next, compare nodes with ==; at the meeting k is a multiple of λ, so restart p at the head and walk both until p == slow.",
    cards: [
      { front: "Which cues point to fast and slow pointers?", back: "A cycle in a list or in a 'next' function with O(1) memory; the middle of a list in one pass; the nth node from the end in one pass." },
      { front: "Why does phase 2 of Floyd's algorithm stop on the first node of the cycle?", back: "At the meeting after k moves, k is a multiple of λ and slow is k − μ past the start; μ more moves put it k past the start (whole laps), and p from the head also needs μ moves." },
      { front: "Invariant inside the cycle during phase 1?", back: "The gap from fast forwards to slow shrinks by exactly one node per move, so it reaches zero within λ moves: they cannot pass without meeting." },
      { front: "Time and space of Floyd's algorithm, both phases?", back: "Phase 1 at most μ + λ moves, phase 2 exactly μ: O(n) time and O(1) extra space, with no changes to the list." },
      { front: "Java trap in the loop test while (fast.next != null && fast != null)?", back: "fast.next is read before fast is checked: NullPointerException when fast is null. Write fast != null && fast.next != null." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Floyd's linked list cycle finding algorithm", url: "https://cp-algorithms.com/others/tortoise_and_hare.html" },
    { title: "CP-Algorithms: Integer factorization (Pollard's rho with Floyd's and Brent's cycle detection)", url: "https://cp-algorithms.com/algebra/factorization.html" }
  ],
  quick: [
    { type: "single", q: "slow and fast meet after k moves in a list whose cycle has λ nodes. What do you know about k?",
      options: [
        { t: "k is a multiple of λ", ok: true, why: "fast walked k more nodes than slow, all inside the cycle, and both stand on the same node, so the extra k nodes are whole laps." },
        { t: "k equals μ, the length of the part before the cycle", ok: false, why: "That holds only by coincidence; phase 2, not phase 1, takes μ moves." },
        { t: "k equals λ", ok: false, why: "k is the smallest positive multiple of λ that is at least μ, which can be 2λ, 3λ and so on when μ is long." }
      ] },
    { type: "short", q: "To get the FIRST middle of an even-length list (the split point for merge sort), where does fast start: head or head.next?",
      answers: ["head.next", "fast = head.next"], why: "Starting fast one node ahead makes the loop stop one move earlier on even lengths: 1, 2, 3, 4, 5, 6 gives 3 instead of 4, and 1, 2 gives 1." },
    { type: "single", q: "In phase 2, why must the loop compare p and slow before moving them?",
      options: [
        { t: "When the cycle starts at the head, the meeting point is already the answer", ok: true, why: "With μ = 0, k is a multiple of λ, so slow is back on the head; moving first would walk past it." },
        { t: "Comparing first avoids a NullPointerException", ok: false, why: "Inside a cycle no pointer can be null; the problem is the μ = 0 case." },
        { t: "It makes the loop faster", ok: false, why: "The difference is correctness, not speed." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Detect a cycle, or find where it starts, in a linked list or in any sequence defined by a 'next' function, with O(1) extra memory",
      "Find the middle node, or split a list into halves, in one pass without counting first",
      "Find the nth node from the end in one pass",
      "An array of n + 1 values in 1..n, or a number process that may repeat (Find the Duplicate Number, Happy Number), with no extra memory and no changes allowed"
    ],
    not: [
      "Not when O(n) memory is fine and simplicity matters most: a HashSet<ListNode> of visited nodes finds the start directly",
      "Not for arrays with random access: the middle is lo + (hi - lo) / 2 and the nth from the end is index length - n",
      "Not for general graphs where a node has several outgoing edges: detect cycles with DFS colours (M18)"
    ]
  },
  idea: "Two references walk the same list at different speeds or with a fixed gap, so the distance between them is known; that distance reveals the middle, a node counted from the end, or a cycle and its first node.",
  invariant: "// after k moves slow has walked k nodes and fast 2k; inside the cycle the gap from fast forwards to slow shrinks by one per move",
  correctness: `<p><b>No cycle.</b> <code>fast</code> moves two nodes per step and the loop stops as soon as <code>fast</code> or <code>fast.next</code> is <code>null</code>, so it ends after about n/2 moves. The pointers never meet: after k ≥ 1 moves <code>fast</code> is on #2k and <code>slow</code> on #k, different positions on a path, hence different nodes.</p>
<p><b>Phase 1 meets.</b> The pointers cannot meet on the μ nodes before the cycle, by the same argument. After μ moves <code>slow</code> enters the cycle and <code>fast</code> is already in it. Let g be the number of nodes from <code>fast</code> forwards to <code>slow</code>, 0 ≤ g &lt; λ. Each move changes g by −2 + 1 = −1 (modulo λ), so after at most λ − 1 more moves g = 0 and they stand on the same node (when μ = 0 they start together and meet after exactly λ moves).</p>
<p><b>k is a multiple of λ.</b> At the meeting after k moves, <code>slow</code> is (k − μ) mod λ and <code>fast</code> (2k − μ) mod λ nodes past the cycle's first node. They are equal, so k ≡ 0 (mod λ). With the bound above, k is the smallest positive multiple of λ that is at least μ.</p>
<p><b>Phase 2 returns the first node of the cycle.</b> After j more moves, <code>p</code> is on node #j of the straight part (for j ≤ μ) and <code>slow</code> is (k − μ + j) mod λ nodes past the start. At j = μ, <code>p</code> reaches the start and <code>slow</code> is k mod λ = 0 nodes past it: the same node. For j &lt; μ they differ, because <code>p</code> is outside the cycle and <code>slow</code> inside. So the loop <code>while (p != slow)</code> stops exactly when j = μ, on the start; for μ = 0 it stops before any move. <code>CycleProof.java</code> confirms all of this on every list of up to 12 nodes.</p>
<p><b>Middle and gap.</b> For the middle, the invariant "after k moves slow is on #k and fast on #2k" and the stopping rule give slow = #⌊n/2⌋ when fast starts at the head. For the gap, "lead is exactly n nodes ahead of trail" holds after the first loop and is kept by moving both; when <code>lead.next == null</code>, <code>lead</code> is the last node, so <code>trail</code> is n + 1 nodes from the end, counting itself: just before the target.</p>`,
  cost: `<p><b>Floyd.</b> Phase 1 makes at most μ + λ moves and phase 2 exactly μ, each move a few reference reads: O(n) time, where n = μ + λ, and O(1) extra space: three references and no changes to the nodes. The largest total for n ≤ 12 was 22 moves (<code>CycleProof.java</code>). <b>Middle:</b> ⌊n/2⌋ moves, O(1) space. <b>nth from the end:</b> <code>lead</code> walks the whole list once and <code>trail</code> part of it: O(L) time, O(1) space, one pass.</p>
<p><b>The alternative.</b> A <code>HashSet&lt;ListNode&gt;</code> of visited nodes is O(n) expected time, with one <code>add</code> per node (O(1) expected, using the identity hash code), but it stores up to n references plus a hash-table node each, tens of bytes per list node. Marking nodes by changing their values or links is O(1) space but breaks the "do not modify the list" contract (P0142#w4).</p>`,
  template: {
    file: "practice/templates/m10-l3.java",
    varies: `<p>What varies: the speeds (1 and 2 for the middle and for cycles, equal speeds with a gap of n for counting from the end); where <code>fast</code> starts (head for the second middle, head.next for the first); what you return (true or false, the meeting point, the first node of the cycle, its length, the node before a target); and what "next" means (<code>node.next</code>, <code>nums[i]</code>, the next value of a number process).</p>`
  },
  trace: {
    widget: "linked-list", engine: "floyd",
    input: { list: [7, 7, 7, 7], pos: 1 },
    intro: `<p>This is the list from lesson 3 of your 90-day guide: A, B, C and D, all holding 7, with D pointing back to B. Here they are #0 to #3, so μ = 1 and λ = 3. Predict where <code>fast</code> lands after each move, as you did there, and check your old answers (B, C), (C, B), (D, D). Then predict how many phase-2 moves follow before <code>p</code> and <code>slow</code> stand on the same node, and read the proof the visualiser shows with the real distances.</p>`,
    second: { input: { list: [3, 1, 4, 1, 5, 9, 2, 6], pos: 2 }, columns: ["slow", "fast"],
      intro: `<p>Now fill the table for a second input without the visualiser: eight nodes, and the last one links back to #2, so μ = 2 and λ = 6. Write the index of <code>slow</code> and <code>fast</code> after each move of phase 1, then the index of <code>slow</code> during phase 2. Before you start, use k = the smallest positive multiple of λ that is at least μ to predict where phase 1 ends.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Complete Floyd's two phases: return the first node of the cycle, or null",
    code: "ListNode slow = head, fast = head;\nwhile (fast != null && [[1]]) {\n    slow = slow.next;\n    fast = [[2]];\n    if ([[3]]) {\n        ListNode p = [[4]];\n        while (p != slow) {\n            p = p.next;\n            slow = [[5]];\n        }\n        return p;\n    }\n}\nreturn null;",
    blanks: [
      { answer: "fast.next != null", options: ["fast.next != null", "slow != null", "fast.next.next != null"], why: "fast is about to read fast.next.next, so fast and fast.next must both exist. Testing fast.next.next throws when fast.next is null." },
      { answer: "fast.next.next", options: ["fast.next.next", "fast.next", "slow.next.next"], why: "fast moves two nodes per step; with one node per step it never gains on slow." },
      { answer: "slow == fast", options: ["slow == fast", "slow.val == fast.val", "slow.next == fast"], why: "Compare the node objects. Equal values can sit in different nodes, as in 7, 7, 7 without a cycle." },
      { answer: "head", options: ["head", "fast", "slow.next"], why: "p must walk the μ nodes before the cycle; starting anywhere else loses that count." },
      { answer: "slow.next", options: ["slow.next", "slow.next.next", "p.next"], why: "In phase 2 both pointers move one node at a time; that is what makes their distances to the start equal." }
    ]
  },
  ladder: {
    warmup: ["P0876"],
    core: ["P0141", "P0142", "P0019"],
    stretch: ["P1721", "P0287"],
    disguised: ["P0202"],
    deeper: [
      { title: "CSES 1751 Planets Cycles", url: "https://cses.fi/problemset/task/1751" },
      { title: "CSES 1750 Planets Queries I", url: "https://cses.fi/problemset/task/1750" }
    ]
  },
  bugs: [{ ref: "P0141#w1" }, { ref: "P0141#w2" }, { ref: "P0142#w1" }, { ref: "P0142#w2" }],
  whatIf: [
    { q: "What if O(n) extra memory were allowed?", a: "Walk once and add each node to a HashSet<ListNode>; the first node whose add returns false is the start of the cycle. Simpler to write and argue, but it stores up to n references." },
    { q: "What if the 'list' is an array where each value is the index of the next element?", a: "Run the same two phases on i → nums[i] instead of node.next. In Find the Duplicate Number the start of the cycle is the duplicate value, found in O(n) time and O(1) space without changing the array." },
    { q: "What if fast moved three nodes per step?", a: "The pointers still meet, but not necessarily after a multiple of λ moves, so phase 2 can fail: on 1, 2, 3 with 3 linking back to 2, phase 2 never stops (SpeedThree.java). Keep speed 2." },
    { q: "What if you also need the length of the cycle?", a: "From the meeting point, walk one pointer round until it returns, counting: that is λ, at most λ more steps. With μ from phase 2, the number of distinct nodes is μ + λ." }
  ],
  contrast: {
    pattern: "hashing",
    text: `<p><b>Floyd or a set of visited nodes?</b> Both detect a cycle in O(n) time. A <code>HashSet&lt;ListNode&gt;</code> finds the start directly (the first node seen twice) and is the right first answer when memory is no concern; Floyd uses O(1) space and never touches the nodes. The cue is the memory requirement and the contract: "O(1) extra space" or "do not modify the list" points to Floyd. Either way, compare nodes, not values: a set of <code>Integer</code> values reports a cycle in 7, 7, 7.</p>`
  }
};
