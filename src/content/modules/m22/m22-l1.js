// Lesson 22.1 · The DP method. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m22-l1/.
const BEST = [0, 12, 22, 32, 38, 47, 60, 68, 76];
const CHOICE = ["", 1, 2, 1, 3, 1, 1, 2, 3];
const WALK = [0, 1, 4, 5, 8];
const cx = i => 84 + i * 58;                                             // centre of table cell i
const arc = (from, to, y, depth) => `<path class="ar" d="M ${cx(from)} ${y} Q ${(cx(from) + cx(to)) / 2} ${y - depth} ${cx(to) - 6} ${y - 2}"/>`;
// the recursion tree of plain(4): [label, x, y, parentIndex, repeated]
const TREE = [
  ["4", 210, 30, -1, false],
  ["3", 90, 90, 0, false], ["2", 240, 90, 0, true], ["1", 340, 90, 0, true],
  ["2", 40, 150, 1, false], ["1", 100, 150, 1, true], ["0", 150, 150, 1, true],
  ["1", 220, 150, 2, true], ["0", 270, 150, 2, true], ["0", 340, 150, 3, true],
  ["1", 20, 210, 4, false], ["0", 64, 210, 4, true], ["0", 100, 210, 5, true], ["0", 220, 210, 7, true],
  ["0", 20, 262, 10, false]
];

export default {
  id: "m22-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m17-l4", "m04-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Dynamic programming (DP) answers a big question by answering a family of smaller questions of the same shape, each exactly once, and keeping the answers in a table. You first say in words what one small answer means, then how it is built from smaller answers, which answers need no work, the order to compute them in, and where the final answer sits. It pays off when the best plan (or the number of plans) for a big case is made from the best plans for smaller cases, and the same smaller cases keep coming back.</p>`,
  analogy: {
    text: `<p>A booking clerk at the first station of a line keeps a ledger with the cheapest fare to every station further along. To fill in the next station she does not plan whole journeys again. She asks which ticket a traveller could have bought last, adds its price to the ledger entry for the station where that ticket starts, and writes down the smallest total. The entries she needs are always there already, because she fills the ledger in order along the line.</p>`,
    limit: `<p>The ledger works because journeys only move forwards; if moves could lead back to an earlier station there would be no order in which every entry's inputs are ready, and you would need a shortest-path algorithm such as Dijkstra (lesson 20.3) instead.</p>`
  },
  how: `<p><b>Where DP comes from.</b> In lesson 17.4 you rewrote a search as a function that returns one number and added a memo: that was already dynamic programming, top-down. It works when two things are true. <i>Optimal substructure:</i> a best plan for a big case is a best plan for a smaller case plus one more choice (for counting: the plans split into separate groups by their last choice). <i>Overlapping subproblems:</i> different branches of the search reach the same smaller case, so storing its answer saves real work. If the subproblems never repeat, as in merge sort, a memo is never hit, and plain divide and conquer is the right tool.</p>
<p><b>The five questions.</b> Answer them in words before you write code; the code is then a translation.</p>
<ol>
<li><b>The state in words.</b> Name the parameters and say exactly what the stored value means: "<code>best[i]</code> = the least total fare to travel from station 0 to station i". Use a full sentence with "the least", "the most", "the number of ways" or "whether", and an exact range. Then test it: if you knew this value, could you finish the problem without knowing how you got there? If the future also depends on something else (tickets left, the last item taken), that belongs in the state.</li>
<li><b>The transition.</b> Look at the <i>last decision</i>: the last ticket, the last coin, whether the last item is taken. Each possible last decision leaves a smaller state, and the answer combines them: <code>min</code> or <code>max</code> when you optimise, <code>+</code> when you count (the cases must not overlap and must cover every plan), OR when you only ask whether a plan exists.</li>
<li><b>The base cases.</b> The states with no decision left: <code>best[0] = 0</code> (no travel, no fare), <code>ways[0] = 1</code> (the empty plan is one plan). Decide also what a state that no plan reaches holds: a large <code>INF</code> for a minimum, a very negative value for a maximum, 0 for a count, false for a yes/no. Pick <code>INF</code> so that adding a cost to it cannot overflow: <code>Integer.MAX_VALUE / 2</code> or a <code>long</code>.</li>
<li><b>The evaluation order.</b> Every state must come after the states it reads. The states and their reads form a directed acyclic graph, exactly the DAGs of lesson 20.2, and any topological order works: i increasing when a state reads smaller indices, decreasing when it reads larger ones. A memoised recursion finds this order by itself; bottom-up, you choose it.</li>
<li><b>Where the answer is.</b> Often one cell, <code>best[n]</code>. Sometimes the best over all cells, when the state is "the best plan that <i>ends at</i> i" (lessons 22.3 and 22.5), or a combination of a few cells.</li>
</ol>
<p><b>The five answers for the worked example.</b> A Rail Saathi line has stations 0 to 8, and from each station you can buy a ticket for 1, 2 or 3 stops at a fare that depends on the station. State: <code>best[i]</code> = the least total fare from station 0 to station i. Transition: the last ticket of a plan that ends at i covers k stops and was bought at station i − k, so <code>best[i] = min over k of best[i − k] + fare[i − k][k − 1]</code>. Base case: <code>best[0] = 0</code>. Order: i from 1 to n, because every read is to the left. Answer: <code>best[n]</code>, here Rs 76 (first diagram).</p>
<p><b>Recursion, memo, table.</b> Written straight from the transition, the recursion recomputes the same stations again and again: <code>plain(5)</code> runs inside <code>plain(6)</code>, <code>plain(7)</code> and <code>plain(8)</code>, so 8 stations take 177 calls and 25 stations take 5 600 910 (second diagram). With a memo each station is computed once and every later call is a lookup: 22 calls, and 73 on 25 stations. The bottom-up table computes the same values in a loop. It has no call stack (a top-down recursion a few tens of thousands of calls deep throws <code>StackOverflowError</code> on Java's default stack; lesson 2.6 measured about 21 000 frames for a one-argument method), its order is written down, and that is what makes the next two steps possible.</p>
<p><b>Space reduction.</b> If a cell reads only the last few cells, keep only those. Here <code>best[i]</code> reads three cells, so three variables replace the array; when a row of a 2-D table reads only the row above (lesson 22.7), one or two rows replace the table. Shift the variables <i>after</i> computing the new value (<code>b3 = b2; b2 = b1; b1 = cur;</code>); in any other order a value is overwritten before it is read.</p>
<p><b>Reconstructing the choices.</b> The table holds values, not decisions. To report the plan, store the winning choice of every state (<code>choice[i]</code> = the stops on the last ticket) and walk back from the answer: 8 came from 5, 5 from 4, 4 from 1, 1 from 0. Without the stored choices you can recompute them by finding, at each state, a choice whose candidate equals the stored value. A space-reduced version keeps neither, so it can give the value but not the plan.</p>
<p><b>Prefix or suffix.</b> The same problem has a mirror state, <code>fromHere[i]</code> = the least fare from station i to the end, with <code>fromHere[n] = 0</code>, the order reversed and the answer in <code>fromHere[0]</code>. Both are correct; choose the one whose answer and base cases are simpler. Mixing them up is a silent bug: filling <code>fromHere</code> from left to right reads cells that are still 0 and returns Rs 12, the price of one ticket (the bug in Try it).</p>`,
  diagrams: [
    {
      id: "ticket-table", title: "The table for the ticket line: each cell reads the three cells before it",
      alt: "Two rows of cells for stations 0 to 8. The best row holds 0, 12, 22, 32, 38, 47, 60, 68 and 76; the choice row holds the stops on the last ticket of a best plan: blank, 1, 2, 1, 3, 1, 1, 2, 3. Arcs from cells 2, 3 and 4 into cell 5 show that best[5] = min(38 + 9, 32 + 19, 22 + 31) = 47. The cells 0, 1, 4, 5 and 8 are highlighted: walking back by the choices, 8 came from 5, 5 from 4, 4 from 1 and 1 from 0, which is the cheapest plan of Rs 76.",
      svg: `<svg viewBox="0 0 620 250" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="8" y="96">best</text>
<text class="t-s" x="8" y="152">choice</text>
<g>${BEST.map((v, i) => `<rect class="${WALK.includes(i) ? "c-hl" : "c-box"}" x="${cx(i) - 26}" y="74" width="52" height="34" rx="6"/><text class="t" x="${cx(i)}" y="96" text-anchor="middle">${v}</text><text class="t-s" x="${cx(i)}" y="128" text-anchor="middle">${i}</text>`).join("")}</g>
<g>${CHOICE.map((v, i) => `<rect class="c-mute" x="${cx(i) - 26}" y="134" width="52" height="28" rx="6"/><text class="t" x="${cx(i)}" y="153" text-anchor="middle">${v}</text>`).join("")}</g>
${arc(4, 5, 72, 26)}${arc(3, 5, 72, 46)}${arc(2, 5, 72, 66)}
<text class="t-s" x="${cx(2) - 26}" y="16">best[5] = min(38 + 9, 32 + 19, 22 + 31) = 47</text>
<text class="t t-b" x="8" y="196">walk back by choice: 8, then 5, 4, 1 and 0</text>
<text class="t-s" x="8" y="220">tickets 0 to 1 (Rs 12), 1 to 4 (Rs 26), 4 to 5 (Rs 9), 5 to 8 (Rs 29): Rs 76</text>
<text class="t-s" x="8" y="240">order: i from 1 to 8, because every arrow points to the right</text>
</svg>`
    },
    {
      id: "recursion-tree", title: "The plain recursion repeats whole subtrees; the memo computes each station once",
      alt: "The recursion tree of plain(4) on the ticket line: the root 4 calls 3, 2 and 1; 3 calls 2, 1 and 0; and so on down to 0, 15 calls in all. Only the first call for each station, 4, 3, 2, 1 and 0 along the left edge, does real work in the memoised version; the other ten calls, drawn muted, repeat a station whose answer is already known. Beside the tree: plain recursion makes 15 calls for 4 stations, 177 for 8 and 5 600 910 for 25; with the memo it makes 22 calls for 8 stations and 73 for 25.",
      svg: `<svg viewBox="0 0 620 300" xmlns="http://www.w3.org/2000/svg">
${TREE.filter(t => t[3] >= 0).map(t => `<path class="ln" d="M ${TREE[t[3]][1]} ${TREE[t[3]][2] + 16} L ${t[1]} ${t[2] - 16}"/>`).join("")}
${TREE.map(t => `<circle class="${t[4] ? "c-mute" : "c-hl"}" cx="${t[1]}" cy="${t[2]}" r="16"/><text class="t" x="${t[1]}" y="${t[2] + 5}" text-anchor="middle">${t[0]}</text>`).join("")}
<text class="t t-b" x="400" y="40">plain(4): 15 calls</text>
<text class="t-s" x="400" y="66">highlighted: first call for a station</text>
<text class="t-s" x="400" y="86">muted: a repeat, a lookup with a memo</text>
<text class="t-s" x="400" y="130">calls without the memo</text>
<text class="t-s" x="400" y="150">  8 stations: 177</text>
<text class="t-s" x="400" y="170">  25 stations: 5 600 910</text>
<text class="t-s" x="400" y="206">calls with the memo</text>
<text class="t-s" x="400" y="226">  8 stations: 22</text>
<text class="t-s" x="400" y="246">  25 stations: 73</text>
</svg>`
    }
  ],
  example: {
    title: "The ticket line: recursion, memo, table, plan and three variables",
    tabs: [
      { label: "TicketPlan.java", file: "practice/examples/m22-l1/TicketPlan.java",
        output: "Line 0..8, fares for tickets of 1, 2 and 3 stops from each station\nplain recursion: Rs 76 in 177 calls\nmemoised:        Rs 76 in 22 calls\ntable:           best = [0, 12, 22, 32, 38, 47, 60, 68, 76]\n                 choice = [0, 1, 2, 1, 3, 1, 1, 2, 3]\ntickets:         0 -> 1 (Rs 12), 1 -> 4 (Rs 26), 4 -> 5 (Rs 9), 5 -> 8 (Rs 29)\nthree variables: Rs 76\nLine 0..25: plain Rs 258 in 5600910 calls; memoised Rs 258 in 73 calls\n" }
    ],
    note: `<p>Run it with <code>java --source 21 TicketPlan.java</code>. All four methods answer the same five questions; only the evaluation strategy changes. The plain recursion's calls grow by a factor of about 1.84 per station (each call makes up to three more), so 25 stations already cost 5.6 million calls, while the memo makes one real computation per station plus a few lookups. <code>INF</code> is <code>Integer.MAX_VALUE / 2</code>, so <code>INF + fare</code> stays positive. <code>choice[3]</code> is 1 although a 2-stop ticket from station 1 also costs 32 in total: the strict <code>&lt;</code> keeps the first best choice, and either one gives a cheapest plan.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>On the ticket line, <code>best[4] = 38</code>, <code>best[5] = 47</code> and <code>best[6] = 60</code>. The fares are 12 for one stop from station 6, 21 for two stops from station 5 and 33 for three stops from station 4. What is <code>best[7]</code>?</p>`,
      answer: "68", accept: ["68", "Rs 68", "rs68"],
      explain: `<p>The three candidates are <code>best[6] + 12 = 72</code>, <code>best[5] + 21 = 68</code> and <code>best[4] + 33 = 71</code>, so <code>best[7] = 68</code> with a 2-stop last ticket, as the recorded table shows. The cheapest last ticket (12) does not give the cheapest plan: the transition compares whole totals, not single fares.</p>` },
    { type: "choose", q: `<p>Same line, new rule: a plan may use <b>at most two</b> 3-stop tickets. Which state lets the transition be written correctly?</p>`,
      options: [
        { t: "best[i] = the least fare to reach station i, with a global counter of 3-stop tickets used", ok: false, why: "Different plans to station i use different numbers of 3-stop tickets, and a single counter mixes them; the stored value would be wrong for some callers." },
        { t: "best[i][t] = the least fare to reach station i using exactly t three-stop tickets, t = 0, 1, 2", ok: true, why: "The future depends on how many 3-stop tickets are left, so that number belongs in the state; the answer is the minimum of best[n][0], best[n][1] and best[n][2]." },
        { t: "best[i] = the least fare to reach station i, and reject a plan when it reaches three 3-stop tickets", ok: false, why: "best[i] keeps only the cheapest plan, which may already have used two 3-stop tickets while a dearer plan with none could still finish legally." },
        { t: "best[S] = the least fare over the set S of stations visited so far", ok: false, why: "That is correct but the states are subsets, 2ⁿ of them; the count of 3-stop tickets is all the future needs." }
      ] },
    { type: "fixbug", q: `<p>This suffix version should return the least fare from station 0 to the end (Rs 76 on the 8-station line), but it returns Rs 12. <code>fromHere[i]</code> reads <code>fromHere[i + 1]</code>, <code>fromHere[i + 2]</code> and <code>fromHere[i + 3]</code>. Fix the loop header.</p>`,
      code: "int[] fromHere = new int[n + 1];          // fromHere[n] = 0, the base case\nfor (int i = 0; i < n; i++) {\n    int best = Integer.MAX_VALUE;\n    for (int k = 1; k <= 3 && i + k <= n; k++)\n        best = Math.min(best, fare[i][k - 1] + fromHere[i + k]);\n    fromHere[i] = best;\n}\nreturn fromHere[0];",
      answer: "for (int i = n - 1; i >= 0; i--) {",
      accept: ["for (int i = n - 1; i >= 0; i--) {", "for (int i = n - 1; i >= 0; i--)", "for(int i=n-1;i>=0;i--){", "for (int i = n-1; i >= 0; i--) {"],
      explain: `<p>Every read points to the right, so the cells to the right must be final first: the loop must run from <code>n − 1</code> down to 0. Running upwards, <code>fromHere[0]</code> is computed first and reads cells that are still Java's default 0, so it returns the price of the cheapest single ticket from station 0. <code>WrongOrder.java</code> prints <code>Rs 76</code> for the downward loop and <code>Rs 12</code> for the upward one.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m22-l1/WrongOrder.java", run: true, output: "i from n - 1 down to 0: Rs 76\ni from 0 up to n - 1:   Rs 12\n" }
  ],
  mistakes: [
    { mistake: `<p>Starting to code from a vague state such as "dp[i] is the answer for i".</p>`, fix: `<p>Write the full sentence first: what is stored, for which exact range, and whether it is a minimum, a maximum, a count or a yes/no. Most wrong transitions come from a state that was never said precisely, for example "up to i" against "ending exactly at i".</p>` },
    { mistake: `<p>Leaving out of the state something the future depends on.</p>`, fix: `<p>Ask: could two different histories that reach the same state need different answers from here? If a limit on tickets, the last item chosen or a remaining budget changes what is allowed later, add it as a parameter. A memo keyed by too little returns another history's answer (P0494#w1, lesson 17.4).</p>` },
    { mistake: `<p>Using <code>Integer.MAX_VALUE</code> as "impossible" and then adding a cost to it.</p>`, fix: `<p><code>Integer.MAX_VALUE + 1</code> wraps to <code>Integer.MIN_VALUE</code>, which then wins every minimum. Use <code>Integer.MAX_VALUE / 2</code>, a <code>long</code> table, or skip a candidate whose source is <code>INF</code>.</p>` },
    { mistake: `<p>A memo whose "not computed" marker is also a real answer.</p>`, fix: `<p>Counts can be 0 and costs can be 0, so an <code>int[]</code> memo that tests <code>memo[i] != 0</code> recomputes those states every time; the answer stays right but the running time can become exponential again. Fill the memo with −1, or use <code>Long[]</code> with <code>null</code>.</p>` },
    { mistake: `<p>Filling the table in an order that reads cells before they are final.</p>`, fix: `<p>Draw one cell and the arrows to the cells it reads; the loop must visit the tails of the arrows first. Java's zero-filled arrays hide this bug, because the early cells read 0 without any exception.</p>` }
  ],
  production: `<p>Dynamic programming runs inside tools you use every day. Text and code diff tools compute a longest common subsequence or an edit script between two files with DP over pairs of positions (lesson 23.1), and spelling suggestions rank words by edit distance. TeX breaks paragraphs into lines with the Knuth–Plass algorithm, a DP over possible break points that minimises the total badness of the paragraph rather than filling each line greedily. PostgreSQL's query planner searches join orders with dynamic programming over sets of tables and switches to a genetic search once a query joins more tables than its <code>geqo_threshold</code> setting, because the number of states grows exponentially. Speech and handwriting recognisers decode the most likely sequence with the Viterbi algorithm, a DP over time steps and hidden states, and bioinformatics aligns DNA and protein sequences with the Needleman–Wunsch and Smith–Waterman DPs. In the Rail Saathi capstone, the fare engine that combines ticket types into the cheapest plan for a journey is this lesson's table; its test suite compares the table against a brute force on short lines, exactly as you will do in the module lab.</p>`,
  deeper: `<p><b>Top-down or bottom-up?</b> A memoised recursion is quicker to write from the recurrence and computes only the states that are reachable from the question, which helps when most states are never needed. A bottom-up table avoids call overhead and stack limits, has an explicit order, and allows space reduction. In Java interviews, write whichever you can get right first; mention the other.</p>
<p><b>Pull or push.</b> The transition above <i>pulls</i>: <code>best[i]</code> reads the cells it depends on. The same DP can <i>push</i>: when <code>best[i]</code> is final, relax every cell it can reach, <code>best[i + k] = min(best[i + k], best[i] + fare[i][k − 1])</code>. Both visit states in the same order; pushing is natural when the moves are described as "from here you can go to", and it is exactly relaxation in a DAG shortest path (lesson 20.2).</p>
<p><b>DP as a path in a graph.</b> Make every state a vertex and every transition an edge weighted by its cost. Then a minimising DP is a shortest path from the base case to the answer in a DAG, a counting DP counts paths, and the evaluation order is a topological order. When the graph is not acyclic, DP has no order, and you fall back on Dijkstra or Bellman–Ford.</p>
<p><b>Huge n for counting.</b> The number of plans with tickets of 1, 2 or 3 stops satisfies <code>ways[i] = ways[i − 1] + ways[i − 2] + ways[i − 3]</code>, a linear recurrence. Raising its 3 × 3 companion matrix to the n-th power by repeated squaring (lesson 4.4's fast exponentiation) counts the plans for n = 10¹⁸ modulo 10⁹ + 7 in O(27 log n). Minimising DPs have a similar trick in the (min, +) algebra.</p>
<p><b>Why "dynamic programming".</b> Richard Bellman named the method in the 1950s; "programming" meant planning, as in a timetable, not writing code. His principle of optimality is the optimal-substructure property above: whatever the first decision, the remaining decisions must be optimal for the state it leads to.</p>`,
  interview: {
    answer: `<p>"Before coding I'd fix the DP in words. The state: best of i is the least total fare from station 0 to station i. The transition comes from the last ticket: if it covers k stops it was bought at i minus k, so best of i is the minimum over k of best of i minus k plus that fare. Base case: best of 0 is 0, and anything unreached starts at a large INF, half of Integer.MAX_VALUE so that adding a fare can't overflow. Every read goes to a smaller index, so I fill i from 1 to n, and the answer is best of n. Correctness is induction on i: any plan to i ends with some ticket, the rest of it is a plan to i minus k that costs at least best of i minus k, and the minimum is achieved. That's n states with three choices each, so O(n) time and O(n) space. Since each cell reads only the last three, I can keep three variables for O(1) space, but if you want the actual tickets I'd keep a choice array and walk back from n."</p>`,
    followups: [
      { q: "Why not memoised recursion?", a: "It's the same DP and the same O(n) time. I'd use it if many states were unreachable or the order were awkward to write; here the loop is simpler, needs no call stack, and allows the three-variable version." },
      { q: "What if the plan could use at most m tickets?", a: "The number of tickets used becomes part of the state: best[i][t] for t up to m, reading best[i − k][t − 1]. That is O(n · m) states with three transitions each." }
    ]
  },
  recall: {
    line: "DP = state in words, transition from the last decision, base cases and the 'impossible' value, an order where inputs come first, the answer's cell; then roll the table and walk back the choices.",
    cards: [
      { front: "Which cue says DP rather than backtracking or greedy?", back: "One number is asked (least, most, how many, whether), a greedy rule has no proof, and different choice sequences reach the same small state (an index, an amount), so subproblems repeat." },
      { front: "The five questions of the DP method, in order?", back: "What the state means in words; the transition (look at the last decision); the base cases (and the value for 'impossible'); the evaluation order (inputs before readers); where the answer is. Then space reduction and reconstruction." },
      { front: "Invariant of a bottom-up loop over i for a prefix state?", back: "When best[i] is computed, every cell it reads, best[0..i − 1], is final." },
      { front: "What does a DP cost?", back: "Time: the number of states times the work per transition. Space: the number of states, or only the slice the order still needs; top-down adds the recursion depth." },
      { front: "Two Java traps in DP tables?", back: "INF = Integer.MAX_VALUE overflows when a cost is added (use MAX_VALUE / 2 or long); a memo marker that is also a real answer (0 for counts) recomputes those states every time." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Introduction to Dynamic Programming", url: "https://cp-algorithms.com/dynamic_programming/intro-to-dp.html" },
    { title: "Jeff Erickson, Algorithms, chapter 3: Dynamic Programming (free PDF)", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/book/03-dynprog.pdf" },
    { title: "USACO Guide: Introduction to DP", url: "https://usaco.guide/gold/intro-dp" }
  ],
  quick: [
    { type: "single", q: "Which pair of properties makes dynamic programming the right tool?",
      options: [
        { t: "Optimal substructure and overlapping subproblems", ok: true, why: "The best answer is built from best answers to smaller cases, and those cases repeat, so storing them saves work." },
        { t: "Sorted input and a monotone predicate", ok: false, why: "That is the cue for binary search on the answer (M8)." },
        { t: "The greedy-choice property and an exchange argument", ok: false, why: "Those prove a greedy algorithm, which commits to one choice instead of trying them all." },
        { t: "Disjoint subproblems that are combined at the end", ok: false, why: "That is divide and conquer: a memo would never be hit." }
      ] },
    { type: "short", q: "best[i] reads best[i − 1], best[i − 2] and best[i − 3]. Must the loop over i run upwards or downwards?",
      answers: ["upwards", "up", "increasing", "ascending", "from 1 to n", "left to right", "upward"], why: "Every cell reads cells with smaller indices, so those must be final first: i increases." },
    { type: "single", q: "A memoised count uses an int[] memo and treats 0 as \"not computed\". Some states really have 0 ways. What happens?",
      options: [
        { t: "Those states are recomputed every time, so the answer is right but the running time can blow up again", ok: true, why: "The lookup never succeeds for a true 0, so every call for that state repeats its whole subtree." },
        { t: "The method returns a wrong count", ok: false, why: "Recomputing gives the same value each time; only the time suffers." },
        { t: "Java throws an exception when it reads the 0", ok: false, why: "Reading an int is always allowed; nothing marks the 0 as special." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"The least cost\", \"the most value\", \"how many ways\" or \"is it possible\", where every step is a choice that changes what is left",
      "A brute force tries every sequence of choices, and different sequences arrive at the same situation (the same index, the same amount left)",
      "That situation fits in one or two small integers, so all the states fit in an array",
      "n up to about 10⁴ to 10⁶ for one parameter, or a product of two parameters up to about 10⁷"
    ],
    not: [
      "Not when every solution must be listed: the output itself is exponential; backtracking (M17)",
      "Not when a greedy choice has a proof: greedy is simpler and faster (M21)",
      "Not when moves can lead back to earlier states: there is no evaluation order; Dijkstra or BFS over states (M20)",
      "Not when the future depends on the whole history, such as the cells already used: the state is the path and nothing repeats"
    ]
  },
  idea: "Describe a family of subproblems with a few integers, write each answer from the answers of smaller ones, and compute every subproblem exactly once, in an order in which its inputs are already final.",
  invariant: "// when best[i] is computed, best[0..i - 1] are final: best[j] is the least fare from station 0 to station j",
  correctness: `<p><b>Claim.</b> After the loop has processed i, <code>best[i]</code> equals OPT(i), the least total fare of any plan from station 0 to station i. Proof by induction in the evaluation order.</p>
<p><i>Base:</i> the only plan from station 0 to itself is the empty one, so OPT(0) = 0 = <code>best[0]</code>.</p>
<p><i>Step:</i> take i ≥ 1 and assume <code>best[j]</code> = OPT(j) for every j &lt; i; the order guarantees those cells are final. <b>No plan is cheaper than best[i]:</b> any plan to i ends with a ticket of some k stops bought at i − k, and the part before it is a plan to i − k, which costs at least OPT(i − k) = <code>best[i − k]</code>. So the plan costs at least <code>best[i − k] + fare[i − k][k − 1]</code>, which is at least the minimum the loop computes. <b>Some plan costs exactly best[i]:</b> for the k that wins the minimum, a cheapest plan to i − k followed by that ticket is a plan to i with that total. Both directions together give <code>best[i]</code> = OPT(i). This is optimal substructure: the prefix of an optimal plan is an optimal plan for its own end station, because a cheaper prefix would make the whole plan cheaper.</p>
<p><i>Termination:</i> the loop stops after i = n, so <code>best[n]</code> = OPT(n). <b>Reconstruction:</b> <code>choice[i]</code> is a k that achieves the minimum, so a cheapest plan to <code>i − choice[i]</code> plus that ticket is a cheapest plan to i; by the same induction, walking back from n produces a plan of total <code>best[n]</code>. For a counting DP the argument is the same with sums: the plans to i split by the length of their last ticket into groups that do not overlap, and each group has exactly <code>ways[i − k]</code> plans.</p>`,
  cost: `<p><b>Plain recursion:</b> T(i) = 1 + T(i − 1) + T(i − 2) + T(i − 3) calls, which grows like 1.84ⁱ: 177 calls for 8 stations, 5 600 910 for 25, so it is exponential.</p>
<p><b>Memoised recursion:</b> n + 1 states, each computed once with at most 3 transitions; every other call returns from the memo in O(1). Time O(3n) = O(n), memory O(n) for the memo plus a call stack n frames deep, which throws <code>StackOverflowError</code> once n reaches a few tens of thousands on Java's default stack (lesson 2.6 measured about 21 000 frames for a one-argument method).</p>
<p><b>Table:</b> n iterations of at most 3 candidates: O(n) time, O(n) memory for <code>best</code> and O(n) for <code>choice</code>. <b>Three variables:</b> the same O(n) time with O(1) memory, but no reconstruction.</p>
<p><b>In general:</b> time = number of states × work per transition; memory = number of states, or only the slice that the evaluation order still needs. Java costs: <code>new int[n + 1]</code> is O(n) and already zero-filled; <code>Arrays.fill</code> is O(n); a <code>HashMap</code> memo costs a hash and a boxed key per lookup and roughly 50 bytes per entry, so use an array whenever the state is a few small integers; <code>ArrayDeque.addFirst</code> during the walk back is O(1) amortised.</p>`,
  template: {
    file: "practice/templates/m22-l1.java",
    varies: `<p>What varies between problems: the <b>state</b> (a position, a prefix length, an amount, two indices) and its sentence; the set of <b>last decisions</b> (moves of 1 to K, take or skip, the last piece); the <b>combine</b> operation with its identity and sentinel (<code>min</code> with INF, <code>max</code> with a very negative value, <code>+</code> with 0, OR with false); and the <b>order</b> (increasing for prefix states, decreasing for suffix states). The memo marker (−1, or <code>null</code> in a <code>Long[]</code>) must be a value no answer can take.</p>`
  },
  trace: {
    widget: "dp", engine: "climb",
    input: { n: 5 },
    intro: `<p>Climbing Stairs (LeetCode 70), which you met as a recursion in lessons 4.2 and 17.4, now as a table: the number of ways to reach step i with moves of 1 or 2. The visualiser asks the five questions in order: first what a cell means, then the base cases, then every cell from the two before it, then where the answer is, and finally what the two-variable version keeps. Predict each value before it appears.</p>`,
    second: { input: { n: 6 }, columns: ["i", "ways"],
      intro: `<p>Now fill the table for n = 6 without the visualiser: one row per pass of the loop, with the whole <code>ways</code> array as Java holds it after that pass (cells not computed yet are still 0). Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the bottom-up ticket plan in order and indent it",
    lines: [
      { code: "int[] best = new int[n + 1];", indent: 0 },
      { code: "Arrays.fill(best, INF);", indent: 0 },
      { code: "best[0] = 0;", indent: 0 },
      { code: "for (int i = 1; i <= n; i++) {", indent: 0 },
      { code: "for (int k = 1; k <= 3 && k <= i; k++) {", indent: 1 },
      { code: "best[i] = Math.min(best[i], best[i - k] + fare[i - k][k - 1]);", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return best[n];", indent: 0 }
    ],
    distractors: [
      { code: "Arrays.fill(best, Integer.MAX_VALUE);", indent: 0, defect: "overflow", why: "Adding a fare to Integer.MAX_VALUE wraps to a large negative number, which then wins every minimum. INF must leave room: Integer.MAX_VALUE / 2." },
      { code: "for (int i = n; i >= 1; i--) {", indent: 0, defect: "update-order", why: "best[i] reads smaller indices, which a downward loop has not computed yet, so it reads INF and the answer is wrong." },
      { code: "best[i] = best[i - k] + fare[i - k][k - 1];", indent: 2, defect: "invariant", why: "Without the minimum, the last k tried overwrites the others, so best[i] is the cost of the 3-stop choice, not of the best one." }
    ]
  },
  ladder: {
    warmup: ["P0509"],
    core: ["P0746", "P0070"],
    stretch: ["ATDPB"],
    disguised: ["CSES1637"],
    deeper: [
      { title: "AtCoder ABC 129 C Typical Stairs (some steps are broken)", url: "https://atcoder.jp/contests/abc129/tasks/abc129_c" },
      { title: "Codeforces 189A Cut Ribbon (three piece lengths, the most pieces)", url: "https://codeforces.com/problemset/problem/189/A" },
      { title: "CSES 1746 Array Description (a state with two parameters)", url: "https://cses.fi/problemset/task/1746" }
    ]
  },
  bugs: [{ ref: "P0070#w2" }, { ref: "P0509#w2" }, { ref: "P0062#w2" }, { ref: "P0746#w4" }],
  whatIf: [
    { q: "What if a ticket could also take you one stop backwards?", a: "Then states can reach each other in a cycle, so no evaluation order exists. Treat stations as vertices and tickets as weighted edges and run Dijkstra (fares are non-negative), lesson 20.3." },
    { q: "What if a plan could use at most m tickets?", a: "The tickets used become a second parameter: best[i][t] = the least fare to reach i with exactly t tickets, reading best[i − k][t − 1]. The answer is the minimum over t ≤ m of best[n][t]; the cost is O(n · m · 3)." },
    { q: "What if you had to list every cheapest plan?", a: "Fill the table, then backtrack from n through every k whose candidate equals best[i]: the table prunes every branch that cannot be cheapest. The number of plans can be exponential, so count them first with a second DP if only the number is needed." },
    { q: "What if n were 10¹⁸ and you only had to count the plans with tickets of 1, 2 or 3 stops, modulo 10⁹ + 7?", a: "A table cannot hold 10¹⁸ cells. The count satisfies a linear recurrence, so raise its 3 × 3 matrix to the n-th power by repeated squaring in O(log n) (Go deeper)." }
  ],
  contrast: {
    pattern: "divide-conquer",
    text: `<p><b>DP or divide and conquer?</b> Both split a problem into smaller problems of the same kind. Divide and conquer splits into <i>disjoint</i> parts, like the two halves of merge sort, which never share work, so a memo would never be hit. DP is for subproblems that <i>overlap</i>. The cue is the recursion tree: if two different branches can call the function with the same arguments, as <code>plain(5)</code> appears under <code>plain(6)</code>, <code>plain(7)</code> and <code>plain(8)</code>, memoise or tabulate; if every call's arguments are new, plain recursion is already as fast as it gets.</p>`
  }
};
