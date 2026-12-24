// Lesson 11.3 · The monotonic stack: next and previous greater or smaller elements.
const C = [42, 38, 45, 45, 31, 50, 36, 44];
const cls = i => (i === 5 ? "c-alt" : i >= 2 && i <= 4 ? "c-hl" : i < 2 ? "c-mute" : "c-box");
const bar = (v, i) => `<rect class="${cls(i)}" x="${30 + i * 66}" y="${200 - v * 3}" width="50" height="${v * 3}" rx="4"/><text class="t" x="${55 + i * 66}" y="${192 - v * 3}" text-anchor="middle">${v}</text><text class="t-s" x="${55 + i * 66}" y="218" text-anchor="middle">${i}</text>`;

export default {
  id: "m11-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m11-l2", "m03-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>For every day, find the next day with more passengers. Looking ahead from every day separately is slow. Instead, walk through the days once and keep the days that are still waiting for an answer on a stack. When a busier day arrives, it is the answer for every quieter day waiting on top, so they leave the stack. Every day goes on the stack once and comes off at most once, so the whole walk is linear.</p>`,
  analogy: {
    text: `<p>Steel katoris (bowls) in a kitchen rack are stacked so that each bowl sits on a bigger or equal one. When a bigger bowl arrives, every smaller bowl on top has to come off before it can go down, and each bowl that comes off has just met the first bigger bowl that arrived after it. The pile is always sorted, largest at the bottom.</p>`,
    limit: `<p>Bowls come off because they physically do not fit; in the algorithm a value comes off because its question has been answered. The stack also holds positions (indices), not the values themselves, so the answer can be a value, a position or a distance.</p>`
  },
  how: `<p><b>The question.</b> For each index i, find the first index j &gt; i with <code>nums[j] &gt; nums[i]</code>, the <i>next greater element</i>, or report that none exists. Checking every later index for every i costs O(n²): on 10⁵ values that is about 5 · 10⁹ comparisons when the values fall steadily, because no scan stops early.</p>
<p><b>The idea.</b> Walk left to right. Keep on a stack the indices that have not met a greater value yet. When <code>nums[i]</code> arrives, every waiting index with a smaller value has just met its first greater value: <code>nums[i]</code>. Pop those, record their answers, then push i, which now waits for its own answer. Indices still on the stack at the end have no greater value to their right.</p>
<p><b>The invariant: the stack holds unresolved items in sorted order.</b> Before step i, the stack holds exactly the indices before i that have no greater value yet, the latest on top, and their values never increase from the bottom to the top. The order is forced: if a waiting index j sat below a waiting index k with <code>nums[j] &lt; nums[k]</code>, then k would be a greater value after j, and j would have been answered when k arrived. That sorted order is what makes the pops safe: the values that <code>nums[i]</code> beats are all on top, in one block, so popping until the top is not smaller finds every one of them and touches nothing else.</p>
<p><b>Why each index is pushed once and popped once.</b> The inner <code>while</code> loop can pop many indices in one step, so the loop looks quadratic. Count operations instead: each index is pushed exactly once, when the scan reaches it, and popped at most once, because a popped index never returns. So the whole scan does at most 2n stack operations: O(n) in total and O(1) amortised per index. In the worked example, 364 falling days followed by one record day cost 365 pushes and 364 pops, all of the pops in the last step.</p>
<p><b>Four directions, one loop.</b> Change the comparison and you change the question:</p>
<table>
<thead><tr><th>Question</th><th>Pop while</th><th>Answer recorded</th></tr></thead>
<tbody>
<tr><td>next greater</td><td><code>nums[top] &lt; nums[i]</code></td><td>for each popped index</td></tr>
<tr><td>next smaller</td><td><code>nums[top] &gt; nums[i]</code></td><td>for each popped index</td></tr>
<tr><td>previous greater</td><td><code>nums[top] &lt;= nums[i]</code></td><td>for i: the top after popping</td></tr>
<tr><td>previous smaller</td><td><code>nums[top] &gt;= nums[i]</code></td><td>for i: the top after popping</td></tr>
</tbody>
</table>
<p>Equal values decide <code>&lt;</code> against <code>&lt;=</code>. "Strictly greater" must not let an equal value answer a waiting index, so it pops only with <code>&lt;</code>; "greater or equal" pops with <code>&lt;=</code>. Write the word "strictly" down when you read the contract, because Daily Temperatures (739) means strictly warmer, and the wrong sign passes every test without repeated temperatures (P0739#w1).</p>
<p><b>What you record.</b> Keep indices on the stack, not values, because an index gives you both: the value is <code>nums[j]</code>, the position is j, and the distance is <code>i − j</code>. Next Greater Element I (496) wants values, looked up through a <code>HashMap</code> from value to its next greater value; 739 wants distances; many others want positions. And because a new <code>int[]</code> is all zeros, fill it with the "none" value (−1, or whatever the contract says) before the scan.</p>
<p><b>Circular arrays (503).</b> When the element after the last one is the first, walk i from 0 to 2n − 1, read <code>nums[i % n]</code>, and push only while i &lt; n. The second pass answers the indices still waiting at the end of the first, and still costs O(n).</p>`,
  diagrams: [
    {
      id: "sorted-stack", title: "The waiting indices are in sorted order, so a new value pops one block from the top",
      alt: "Bars for the daily counts 42, 38, 45, 45, 31, 50, 36, 44 at indices 0 to 7. Days 0 and 1 have already been answered by the 45 at index 2. Just before index 5, the stack holds, from the bottom, index 2 (45), index 3 (45) and index 4 (31): their values never increase upwards. The value 50 at index 5 is greater than all three, so it pops 4, 3 and 2 and records 50 as their answer, then index 5 waits on the stack.",
      svg: `<svg viewBox="0 0 580 270" xmlns="http://www.w3.org/2000/svg">
<g>${C.map(bar).join("")}</g>
<path class="ln" d="M 20 200 L 560 200"/>
<text class="t-s" x="20" y="242">answered: 0, 1 · waiting (bottom to top): 2 (45), 3 (45), 4 (31) · arriving: 5 (50)</text>
<text class="t" x="20" y="264">50 pops 4, then 3, then 2: one block from the top, each answered once</text>
</svg>`
    }
  ],
  example: {
    title: "Busier and quieter days at Bhopal",
    tabs: [
      { label: "BusierDay.java", file: "practice/examples/m11-l3/BusierDay.java",
        output: "counts           [42, 38, 45, 45, 31, 50, 36, 44]\nnext greater     [45, 45, 50, 50, 50, -1, 44, -1]\nprevious greater [-1, 0, -1, -1, 3, -1, 5, 5]  (indices)\nnext smaller     [38, 31, 31, 31, -1, 36, -1, -1]\ncircular greater [45, 45, 50, 50, 50, -1, 44, 45]\n365 days, falling then a record: 365 pushes, 364 pops\nall four agree with the slow versions on 2000 random arrays: true\n" }
    ],
    note: `<p>Run it with <code>java --source 21 BusierDay.java</code>. Look at the two 45s: the first one's next strictly greater value is 50, not the second 45, and the second one's previous strictly greater index is −1, because 45 is not greater than 45. The circular line differs from the plain one only at the last day, whose next greater value 45 comes after the wrap. The random check uses values 0 to 4 on purpose: ties are where a wrong comparison hides.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Write the next strictly greater value of every element of <code>[3, 8, 2, 5, 9, 1]</code>, with −1 where there is none, separated by spaces.</p>`,
      answer: "8 9 5 9 -1 -1", accept: ["8 9 5 9 -1 -1", "8, 9, 5, 9, -1, -1", "[8, 9, 5, 9, -1, -1]"],
      explain: `<p>8 answers the 3; 9 answers 8, then 5 (after 5 had answered the 2), so 9 pops two indices in one step; nothing after 9 or 1 is greater. <code>NextGreaterPredict.java</code> prints <code>[8, 9, 5, 9, -1, -1]</code>. The stack at the end holds the indices of 9 and 1, which keep −1.</p>` },
    { type: "choose", q: `<p>A scan pops while <code>nums[stack.peek()] OP nums[i]</code> and records <code>nums[i]</code> for each popped index. Which OP gives the next greater <i>or equal</i> element?</p>`,
      options: [
        { t: "<=", ok: true, why: "An equal value must also answer the waiting index, so it has to pop it." },
        { t: "<", ok: false, why: "That is the strictly greater version: an equal value waits on top instead of answering." },
        { t: ">=", ok: false, why: "That pops waiting values that are larger or equal: it computes the next smaller-or-equal element." },
        { t: ">", ok: false, why: "That is the next strictly smaller element." }
      ] },
    { type: "fixbug", q: `<p>This loop should give, for each index, the previous index with a <b>strictly</b> greater value (−1 if none). On <code>[4, 4, 2]</code> it returns <code>[-1, 0, 1]</code> instead of <code>[-1, -1, 1]</code>. Fix the loop condition.</p>`,
      code: "for (int i = 0; i < a.length; i++) {\n    while (!stack.isEmpty() && a[stack.peek()] < a[i]) stack.pop();\n    prev[i] = stack.isEmpty() ? -1 : stack.peek();\n    stack.push(i);\n}",
      answer: "while (!stack.isEmpty() && a[stack.peek()] <= a[i]) stack.pop();",
      accept: ["while (!stack.isEmpty() && a[stack.peek()] <= a[i]) stack.pop();", "a[stack.peek()] <= a[i]", "<="],
      explain: `<p>The top left after popping is the answer, so everything that is <i>not</i> strictly greater must go, equal values included. With <code>&lt;</code>, the first 4 survives and is reported as greater than the second 4. <code>PreviousGreaterBug.java</code> prints <code>buggy: [-1, 0, 1], fixed: [-1, -1, 1]</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m11-l3/NextGreaterPredict.java", run: true, output: "[8, 9, 5, 9, -1, -1]\n" },
    { file: "practice/examples/m11-l3/PreviousGreaterBug.java", run: true, output: "buggy: [-1, 0, 1], fixed: [-1, -1, 1]\n" }
  ],
  mistakes: [
    { mistake: `<p>Writing <code>if</code> instead of <code>while</code> around the pop.</p>`,
      fix: `<p>One arriving value can answer many waiting indices. With <code>if</code>, the 75 in <code>[71, 70, 75]</code> answers only the 70, and the 71 stays below a pushed 75, so the stack is no longer sorted (P0739#w2). Pop until the top is not beaten.</p>` },
    { mistake: `<p>Getting the comparison wrong for equal values.</p>`,
      fix: `<p>"Strictly greater" pops with <code>&lt;</code>; "greater or equal" pops with <code>&lt;=</code>; "previous strictly greater" pops with <code>&lt;=</code> and reads the top. Test with two equal values, such as <code>[65, 65]</code> (P0739#w1).</p>` },
    { mistake: `<p>Recording the wrong thing: the index i when the contract asks for the distance, or a value when it asks for a position.</p>`,
      fix: `<p>Keep indices on the stack, then write exactly what the contract asks: <code>nums[i]</code>, <code>i</code> or <code>i − j</code>. A test whose answer for day 0 is right hides the index-for-distance slip, because for j = 0 they agree (P0739#w3).</p>` },
    { mistake: `<p>Leaving the answers at Java's default 0 for indices that are never popped.</p>`,
      fix: `<p><code>new int[n]</code> holds zeros, and 0 can be a real answer (index 0, or a value of 0). Fill the array with the contract's "none" value first, or write it for every index left on the stack at the end.</p>` },
    { mistake: `<p>Believing that a <code>while</code> inside a <code>for</code> must be O(n²), and falling back to the double loop.</p>`,
      fix: `<p>Count what the inner loop does in total, not per step: it pops, and each index can be popped only once. Total work is at most 2n stack operations whatever the input.</p>` }
  ],
  production: `<p>The "nearest greater to the left or right" scan appears wherever an ordered sequence is summarised by its record values. Trading and analytics dashboards compute a price's span (how many days in a row it has been at least as high as today, Online Stock Span, 901) with exactly this stack, one update per tick. Line-of-sight checks along a terrain profile, such as which towers on a railway line can see each other, keep a stack of the tallest points seen so far. The same scan builds a Cartesian tree in O(n), the structure behind the classic reduction of range-minimum queries to lowest common ancestors. In Rail Saathi, "for each day, the next day with a bigger crowd" sizes the temporary staff roster, and "the next train on the timetable that arrives earlier than this one" detects overtaking, a problem you will meet in the module's practice.</p>`,
  deeper: `<p><b>Both neighbours in one scan.</b> When i pops j in the next-greater scan, i is j's next greater element, and the index left below j on the stack is j's previous greater-or-equal element. So one pass gives each popped index both of its boundaries, which is how lesson 11.4 finds the widest rectangle under each bar.</p>
<p><b>Right to left.</b> The same question can be answered scanning from the right: keep a stack of candidates, pop every candidate that is not greater than <code>nums[i]</code> (it is hidden behind <code>nums[i]</code> for everything further left), read the answer from the top, push i. Both directions cost O(n); choose the one in which the answer is ready when you need it.</p>
<p><b>Second greater element.</b> Next Greater Element IV (2454) asks for the second greater element to the right. Two monotonic stacks do it: an index moves from the first stack to the second when it meets its first greater value, and leaves the second when it meets the next one. Moving a block between the stacks without reversing its order needs a little care, but every index still moves a constant number of times.</p>
<p><b>The name.</b> In parallel algorithms the problem is called "all nearest smaller values" (ANSV); Berkman, Schieber and Vishkin showed in 1993 how to solve it in parallel with optimal total work. The sequential stack scan in this lesson is the classical O(n) solution.</p>`,
  interview: {
    answer: `<p>"For every day I need the first later day that is strictly warmer, and checking ahead from every day is O(n²) in the worst case, a steadily falling sequence. So I'd scan once with a stack of indices that haven't found a warmer day yet. When day i arrives, while the top's temperature is lower than today's, today is that day's answer: I pop it and record i minus its index. Then I push i. Days left on the stack at the end keep the default 0. The invariant is that the stack holds the unresolved days, latest on top, with temperatures that never increase from bottom to top, so everything today beats is in one block at the top. It's O(n) even with the loop inside a loop, because every index is pushed once and popped at most once: at most 2n stack operations. Space is O(n) for the stack, in the falling case. The comparison is strict, less than, because an equal temperature isn't warmer, so I'd test two equal days, a strictly falling array, a strictly rising one and a single day."</p>`,
    followups: [
      { q: "How would you handle a circular array, where the search wraps around to the start?", a: "Walk 2n steps reading nums[i % n] and push indices only during the first n steps; the second pass answers the indices still waiting. Still O(n) time and O(n) space." },
      { q: "Could you get each element's previous greater element from the same idea?", a: "Yes: pop every index whose value is not greater than nums[i], then the top, if any, is the previous strictly greater index of i, and push i. Or, in the next-greater scan, the index below a popped one is its previous greater-or-equal element." }
    ]
  },
  recall: {
    line: "Next greater: pop while nums[top] < nums[i] and answer the popped; push i. The stack holds unresolved indices with values never increasing upwards. Each index is pushed once and popped once: O(n).",
    cards: [
      { front: "Which statement cue points to a monotonic stack?", back: "\"The next (or previous) element that is greater, smaller, warmer or earlier\", for every index, with n up to about 10⁵, so O(n²) is too slow." },
      { front: "Invariant of the next-greater scan?", back: "The stack holds every index before i that has no greater value yet, latest on top, and their values never increase from the bottom to the top." },
      { front: "Why is the monotonic stack scan O(n) despite the inner while loop?", back: "Every index is pushed once and popped at most once: at most 2n stack operations in total, O(1) amortised per index." },
      { front: "Which comparison for 'next strictly greater' and which for 'previous strictly greater'?", back: "Next: pop while nums[top] < nums[i]. Previous: pop while nums[top] <= nums[i], then read the top. Test with equal values." },
      { front: "Java pitfall in the answer array?", back: "new int[n] starts at 0, which can look like a real answer. Fill it with −1 (or the contract's 'none') before the scan; store indices on the stack, not values." }
    ]
  },
  references: [
    { title: "USACO Guide: Stacks (nearest smaller element, monotonic stack)", url: "https://usaco.guide/gold/stacks" },
    { title: "Laaksonen, Competitive Programmer's Handbook, 8.2 Nearest smaller elements", url: "https://cses.fi/book/book.pdf" },
    { title: "CP-Algorithms: Minimum stack / minimum queue", url: "https://cp-algorithms.com/data_structures/stack_queue_modification.html" }
  ],
  quick: [
    { type: "single", q: "During a next-greater scan the stack (bottom to top) holds indices with values 9, 7, 7, 4. The value 7 arrives. How many indices does it pop for the strictly greater version?",
      options: [
        { t: "1", ok: true, why: "Only the 4 is smaller than 7. The two 7s are not strictly smaller, so the scan stops and pushes the new 7 on top." },
        { t: "3", ok: false, why: "That pops the equal 7s as well, which is the greater-or-equal version (<=)." },
        { t: "0", ok: false, why: "4 < 7, so the 4 has met its next greater value." }
      ] },
    { type: "short", q: "An array has n elements. At most how many stack operations (pushes plus pops) does the next-greater scan perform in total? (Write an expression in n.)",
      answers: ["2n", "2 * n", "2*n", "2 n"], why: "Each index is pushed exactly once and popped at most once." },
    { type: "single", q: "Daily Temperatures returns the number of days to wait. Which value does the scan record when day i pops day j?",
      options: [
        { t: "i − j", ok: true, why: "The contract asks for the wait, the distance from j to its first warmer day i." },
        { t: "i", ok: false, why: "That is the index of the warmer day, not the wait (P0739#w3)." },
        { t: "temperatures[i]", ok: false, why: "That is the warmer temperature itself, the answer to a different question (496-style)." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"For each element, the next (or previous) element that is greater / smaller / warmer / taller\"",
      "\"How many days until…\", \"the first later … that beats it\", \"the nearest … to the left\"",
      "n up to about 10⁵, so checking ahead from every index (O(n²)) is too slow",
      "A circular array with the same question (walk twice)"
    ],
    not: [
      "Not when the elements also expire because a window slides: a stack cannot drop its oldest item; use a monotonic deque (11.5)",
      "Not when you need how many later elements are greater, not the first one: a Fenwick tree or merge-sort counting (315, M24)",
      "Not for brackets or undo, where items are matched by recency, not by value: a plain stack (11.2)"
    ]
  },
  idea: "Walk once and keep the indices still waiting for an answer on a stack; each new value answers every waiting index it beats, and because the stack is sorted those are all on top.",
  invariant: "// stack: every index before i with no greater value yet, latest on top; values never increase from bottom to top",
  correctness: `<p><b>Loop invariant.</b> Before step i, the stack holds exactly the indices j &lt; i that have no index k with j &lt; k &lt; i and <code>nums[k] &gt; nums[j]</code>, ordered by index with the latest on top, and their values are non-increasing from the bottom to the top. Every index not on the stack has its correct answer recorded.</p>
<p><i>Initialisation:</i> before step 0 there are no earlier indices; the stack is empty, and nothing is recorded.</p>
<p><i>Maintenance:</i> at step i, an index j on the stack has its first greater value at i exactly when <code>nums[j] &lt; nums[i]</code>, because the invariant says no index between j and i beat it. By the sorted order, the stack indices with <code>nums[j] &lt; nums[i]</code> form a block at the top, so popping while the top is smaller removes exactly them, each with its correct answer. The indices left have values at least <code>nums[i]</code>, so pushing i keeps the order non-increasing, and i joins as the latest unresolved index.</p>
<p><i>Termination:</i> after step n − 1, every index not on the stack has been answered correctly, and every index on the stack has no greater value to its right, so its "none" answer is right too.</p>
<p><b>Previous greater.</b> In the version that pops while <code>nums[top] &lt;= nums[i]</code>, the popped indices are not greater than <code>nums[i]</code>, so they cannot be the previous greater element of i or of anything after i (i is closer and at least as large). The top that remains is the nearest index to the left with a strictly greater value.</p>`,
  cost: `<p><b>Time.</b> The for loop runs n times. Each index is pushed exactly once and popped at most once, so the inner while loop runs at most n times in total, not per step. With <code>ArrayDeque</code> each push, pop and peek is O(1) amortised, so the scan is O(n), O(1) amortised per index. One single step can still pop up to n − 1 indices (the record day after a falling year).</p>
<p><b>Space.</b> The answer array is O(n), and the stack holds up to n indices when the values never increase (every index waits until the end). <code>ArrayDeque&lt;Integer&gt;</code> boxes each index above 127 as a 16-byte <code>Integer</code> plus a 4-byte reference; an <code>int[]</code> stack with a size counter avoids that when n is large. The circular version walks 2n steps and pushes n times: still O(n). For 496, the <code>HashMap</code> from value to next greater value adds O(n) space and O(1) expected per lookup.</p>`,
  template: {
    file: "practice/templates/m11-l3.java",
    varies: `<p>What varies between problems: the <b>direction</b> (next or previous), the <b>comparison</b> (strict or not, greater or smaller; the table in the template), <b>what you record</b> (the index i, the value <code>nums[i]</code>, the distance <code>i − j</code>), the <b>"none" value</b> (−1, 0, n), and whether the array is <b>circular</b> (2n steps, push only in the first n). The skeleton, a while loop that pops then a push, does not vary.</p>`
  },
  trace: {
    widget: "stack", engine: "next-greater",
    input: { nums: [40, 35, 38, 50, 32, 45, 45, 30] },
    intro: `<p>Before each step, predict whether the top of the stack is popped or i is pushed. Watch the stack stay sorted, and watch what happens when the second 45 meets the first: equal is not greater. At the end, count how many indices never found a greater value.</p>`,
    second: { input: { nums: [6, 2, 4, 2, 7, 1, 3] }, columns: ["i", "j", "stack"],
      intro: `<p>Now trace <code>[6, 2, 4, 2, 7, 1, 3]</code> without the visualiser. Write one row for every pop: the index i doing the popping, the index j it pops (whose next greater value is <code>nums[i]</code>), and the stack after the pop, top first. Then list the indices left on the stack at the end.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in the next-greater scan",
    code: "int[] next = new int[n];\nArrays.fill(next, [[1]]);\nArrayDeque<Integer> stack = new ArrayDeque<>();\nfor (int i = 0; i < n; i++) {\n    [[2]] (!stack.isEmpty() && nums[stack.peek()] [[3]] nums[i]) {\n        int j = stack.pop();\n        next[j] = i;\n    }\n    stack.push([[4]]);\n}",
    blanks: [
      { answer: "-1", options: ["-1", "0", "n"], why: "Indices never popped have no greater element. Leaving 0 would claim that index 0 is their answer." },
      { answer: "while", options: ["while", "if"], why: "One value can answer several waiting indices; if pops at most one and breaks the sorted order (P0739#w2)." },
      { answer: "<", options: ["<", "<=", ">"], why: "Strictly greater: an equal value must not answer a waiting index. <= would treat equal as greater (P0739#w1); > computes the next smaller element." },
      { answer: "i", options: ["i", "nums[i]", "j"], why: "Push the index, so that later you can record a position, a value or a distance. Pushing nums[i] loses the position." }
    ]
  },
  ladder: {
    warmup: ["P0496"],
    core: ["P0739", "P0503"],
    stretch: ["P0316"],
    disguised: ["P0402"],
    deeper: [
      { title: "CSES 1645 Nearest Smaller Values", url: "https://cses.fi/problemset/task/1645" },
      { title: "AtCoder ABC 372 D Buildings (scan from the right)", url: "https://atcoder.jp/contests/abc372/tasks/abc372_d" }
    ]
  },
  bugs: [{ ref: "P0739#w1" }, { ref: "P0739#w2" }, { ref: "P0739#w3" }],
  whatIf: [
    { q: "What if the values arrive as a stream and each element's answer is needed as soon as it arrives?", a: "The previous-greater question can be answered online: pop what the new value beats and read the top (Online Stock Span, 901). The next-greater answer only exists once the greater value arrives, so it is answered later, when that value pops it." },
    { q: "What if the array is circular?", a: "Walk 2n steps reading nums[i % n] and push only in the first n steps (503). Still O(n)." },
    { q: "What if you need the second greater element to the right instead of the first?", a: "One stack is not enough. Use two: an index moves to the second stack when it meets its first greater value and is answered when it meets the next one (2454)." },
    { q: "What if you need the number of later elements that are greater, not the first one?", a: "The stack only finds the nearest. Counting all of them needs a Fenwick tree over the values or merge-sort counting, O(n log n) (315, M24)." }
  ],
  contrast: {
    pattern: "monotonic-deque",
    text: `<p><b>Monotonic stack or monotonic deque?</b> Both keep candidates in sorted order and drop the ones a new value beats. The difference is expiry. In a next-greater question an index waits as long as it takes, so items only leave from the top: a stack. In a sliding-window question, the oldest candidate also leaves when the window moves past it, which happens at the other end: a deque (11.5). Cue: "for each element, the next…" is a stack; "for each window of size k…" or "within the last k…" is a deque.</p>`
  }
};
