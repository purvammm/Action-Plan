// Lesson 22.4 · Knapsack. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m22-l4/.
const ROWS = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 30, 30, 30, 30, 30, 30],
  [0, 0, 0, 30, 50, 50, 50, 80, 80],
  [0, 0, 15, 30, 50, 50, 65, 80, 80],
  [0, 0, 15, 30, 50, 60, 65, 80, 90]
];
const HEADS = ["none", "3/30", "4/50", "2/15", "5/60"];
const WALK = [[4, 8], [3, 3], [2, 3], [1, 3], [0, 0]];
const gx = c => 112 + c * 54, gy = r => 46 + r * 34 + (r === 4 ? 18 : 0);   // a wider gap above the last row for the take arrow
const onWalk = (r, c) => WALK.some(([a, b]) => a === r && b === c);
const DOWN = [0, 0, 15, 15, 15, 15, 15, 15], UP = [0, 0, 15, 15, 30, 30, 45, 45];
const lx = c => 140 + c * 58;

export default {
  id: "m22-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m22-l2", "m17-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A knapsack problem picks items, each with a size (a weight, a price, a length) and a worth, under a limit on the total size. The DP keeps one number for every possible total size: the best worth (or the number of ways, or whether it is possible) using the items seen so far. Each item is processed once and is either taken or not. If an item may be taken again and again, the same loop simply runs in the other direction. And when the sizes are huge but the worths are small, you swap their roles and keep, for every possible worth, the least size.</p>`,
  analogy: {
    text: `<p>A parcel clerk loading a Rail Saathi van keeps a sheet with one line for every amount of van space, from empty to full. Each line holds the most valuable load that fits in that much space using the parcels she has looked at so far. For each new parcel she goes through the sheet once: on the line for c units of space, the new best is either the old line (leave the parcel) or the parcel's value plus the old line for c minus its weight (load it).</p>`,
    limit: `<p>The sheet has one line per unit of space, so it only works when the space is a small whole number; measured in grams up to a billion, the sheet would need a billion lines, and the clerk must index her sheet by value instead (Knapsack 2).</p>`
  },
  how: `<p><b>0/1 knapsack: the state.</b> Items 0 to n − 1 have weights <code>w[i]</code> and values <code>v[i]</code>; the capacity is W; each item is taken at most once. State: <code>dp[i][c]</code> = the most value from the first i items with total weight at most c. Transition: the last of those items is either left out, giving <code>dp[i − 1][c]</code>, or taken, if it fits, giving <code>v[i − 1] + dp[i − 1][c − w[i − 1]]</code>. Base cases: row 0, with no items, is 0 everywhere. Order: rows from top to bottom, because row i reads only row i − 1. Answer: <code>dp[n][W]</code>. The first diagram shows the table for four parcels and a van of capacity 8: the corner is 90, from parcels 0 and 3. To name the items, walk up from the corner: a cell that differs from the cell above means that row's item was taken, so subtract its weight and continue in the row above.</p>
<p><b>One row, and why the direction matters.</b> Row i reads only row i − 1, so one array can hold both if you update it in place: <code>best[c] = max(best[c], v + best[c − w])</code>. The question is which <code>best[c − w]</code> you read. Running c <i>downwards</i>, from W to w, the cell <code>c − w</code> lies to the left of c and has not been updated for this item yet, so it still holds row i − 1: the item is used at most once. Running c <i>upwards</i>, <code>c − w</code> was just updated for this item, so it may already contain it, and the item can be taken again: that is the <b>unbounded knapsack</b>. The separating test is one parcel of weight 2 and value 15 in a van of capacity 7: downwards gives 15, upwards gives 45, three copies (second diagram). On the worked example's parcels the upward loop answers 100 instead of 90, by loading the 4/50 parcel twice. So "downwards" is not a detail: it is the difference between two different problems.</p>
<p><b>Unbounded knapsack.</b> When every item may be used any number of times (Coin Change 322, any coin as often as you like), the loop runs upwards on purpose, and the state no longer needs the item index at all: <code>dp[a]</code> = the fewest coins with total exactly a, <code>dp[a] = min(dp[a], dp[a − c] + 1)</code>, base <code>dp[0] = 0</code> and "impossible" as a sentinel such as <code>amount + 1</code> or <code>Integer.MAX_VALUE / 2</code>. Greedy "largest coin first" fails here for coins {1, 3, 4} at 6, as lesson 21.1 showed.</p>
<p><b>The same loop answers different questions.</b> Only the combine operation and the base case change:</p>
<ul>
<li><b>Feasibility</b> (Partition Equal Subset Sum 416: can a subset reach half the total?): <code>boolean[] can</code>, <code>can[0] = true</code>, <code>can[s] |= can[s − x]</code>, s downwards. An odd total can never be split, so check that first.</li>
<li><b>Counting subsets</b> (Target Sum 494: choosing + or − for every number is choosing the subset that gets +, so count the subsets with sum (total + target) / 2): <code>ways[0] = 1</code>, <code>ways[s] += ways[s − x]</code>, s downwards.</li>
<li><b>Optimising</b>: <code>max</code> of values, or <code>min</code> of counts, with 0 or a sentinel as the base.</li>
<li><b>Two capacities</b> (Ones and Zeroes 474: each string costs some zeros and some ones): <code>dp[i][j]</code> over both budgets, both loops downwards.</li>
</ul>
<p><b>Counting combinations or sequences: the loop nesting.</b> With unlimited tokens there is a second decision, which loop goes outside. With the <i>tokens</i> outside and the amounts inside, every multiset of tokens is built in one fixed token order, so each combination is counted once. With the <i>amounts</i> outside and the tokens inside, the last token can be any token at every amount, so every order is counted separately. Tokens {1, 2} for a fare of 3 give 2 combinations ({1, 1, 1} and {1, 2}) but 3 sequences (1 + 1 + 1, 1 + 2 and 2 + 1). Read the statement for which one it wants: "combinations" in Combination Sum IV (377) actually counts sequences, while CSES 1635 and 1636 ask for one each.</p>
<p><b>Knapsack 2: when the capacity is huge, index by value.</b> AtCoder's Knapsack 1 (ATDPD) allows W ≤ 10⁵, so the table above has N × W ≤ 10⁷ cells. Knapsack 2 (ATDPE) asks the same question with W ≤ 10⁹ but values ≤ 10³: a weight-indexed row would need 10⁹ cells, 8 GB of <code>long</code>s. The total value, though, is at most 100 × 1000 = 10⁵. So swap the roles: <code>minWeight[s]</code> = the least total weight of a subset worth exactly s, with <code>minWeight[0] = 0</code> and every other cell "none", the same 0/1 loop downwards over s with <code>min</code>, and the answer is the largest s with <code>minWeight[s] ≤ W</code>. Check every s: <code>minWeight</code> is not monotone, because many exact values are impossible (ATDPE#w3). The rule to remember: index the table by whichever quantity is small; the constraints tell you which.</p>`,
  diagrams: [
    {
      id: "knapsack-table", title: "The 0/1 table for four parcels: skip or take, then walk back",
      alt: "A table with rows 0 to 4 (no parcels, then parcels 3/30, 4/50, 2/15 and 5/60 as weight/value) and columns 0 to 8 for the capacity. Last row: 0, 0, 15, 30, 50, 60, 65, 80, 90. The corner cell dp[4][8] = 90 is the larger of skip, dp[3][8] = 80, and take, 60 + dp[3][3] = 90. Walking back: 90 differs from the 80 above, so parcel 3 is taken and the walk moves to row 3, column 3; 30 equals the cell above in rows 3 and 2; in row 1 the 30 differs from the 0 above, so parcel 0 is taken. Parcels 0 and 3 give 90.",
      svg: `<svg viewBox="0 0 620 290" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="8" y="30">i \\ c</text>
${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(c => `<text class="t-s" x="${gx(c) + 24}" y="30" text-anchor="middle">${c}</text>`).join("")}
${ROWS.map((row, r) => `<text class="t-s" x="8" y="${gy(r) + 18}">${r}: ${HEADS[r]}</text>` + row.map((x, c) => `<rect class="${r === 4 && c === 8 ? "c-hl" : onWalk(r, c) ? "c-alt" : "c-box"}" x="${gx(c)}" y="${gy(r)}" width="48" height="28" rx="4"/><text class="t" x="${gx(c) + 24}" y="${gy(r) + 19}" text-anchor="middle">${x}</text>`).join("")).join("")}
<path class="ar" d="M ${gx(8) + 30} ${gy(3) + 29} L ${gx(8) + 30} ${gy(4) - 3}"/>
<path class="ar" d="M ${gx(3) + 24} ${gy(3) + 29} Q ${gx(6)} ${gy(3) + 44} ${gx(8) + 12} ${gy(4) - 3}"/>
<text class="t-s" x="${gx(0)}" y="${gy(3) + 44}">take reads dp[3][3]: 60 + 30</text>
<text class="t-s" x="${gx(0)}" y="${gy(4) + 50}">dp[4][8] = max(skip 80, take 60 + 30) = 90</text>
<text class="t-s" x="${gx(0)}" y="${gy(4) + 70}">walk back: (4, 8), (3, 3), (2, 3), (1, 3), (0, 0): parcels 3 and 0 are taken</text>
</svg>`
    },
    {
      id: "loop-direction", title: "One row, one parcel of weight 2 and value 15: the direction decides how often it is used",
      alt: "Two rows of eight cells for capacities 0 to 7, both after processing one parcel of weight 2 and value 15. Downwards, from capacity 7 to 2, every cell reads a cell that was not yet updated, so the row becomes 0, 0, 15, 15, 15, 15, 15, 15: the parcel is used once. Upwards, from capacity 2 to 7, cell 4 reads cell 2, which already holds the parcel, so the row becomes 0, 0, 15, 15, 30, 30, 45, 45: the parcel is used up to three times.",
      svg: `<svg viewBox="0 0 640 230" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="8" y="44">downwards</text><text class="t-s" x="8" y="62">c = 7 … 2</text>
${DOWN.map((x, c) => `<rect class="${c >= 2 ? "c-hl" : "c-box"}" x="${lx(c)}" y="28" width="50" height="30" rx="5"/><text class="t" x="${lx(c) + 25}" y="48" text-anchor="middle">${x}</text>`).join("")}
<text class="t-s" x="${lx(0)}" y="82">each cell reads an old cell: the parcel once</text>
<text class="t t-b" x="8" y="150">upwards</text><text class="t-s" x="8" y="168">c = 2 … 7</text>
${UP.map((x, c) => `<rect class="${c >= 4 ? "c-alt" : c >= 2 ? "c-hl" : "c-box"}" x="${lx(c)}" y="134" width="50" height="30" rx="5"/><text class="t" x="${lx(c) + 25}" y="154" text-anchor="middle">${x}</text>`).join("")}
<path class="ar" d="M ${lx(2) + 25} 132 Q ${lx(3) + 25} 106 ${lx(4) + 20} 132"/>
<path class="ar" d="M ${lx(4) + 25} 132 Q ${lx(5) + 25} 106 ${lx(6) + 20} 132"/>
${[0, 1, 2, 3, 4, 5, 6, 7].map(c => `<text class="t-s" x="${lx(c) + 25}" y="186" text-anchor="middle">${c}</text>`).join("")}
<text class="t-s" x="${lx(0)}" y="212">cell 4 reads cell 2, already updated: the parcel again (unbounded)</text>
</svg>`
    }
  ],
  example: {
    title: "Loading a parcel van: the table, one row both ways, counting, and an index by value",
    tabs: [
      { label: "ParcelVan.java", file: "practice/examples/m22-l4/ParcelVan.java",
        output: "parcels (weight/value): 3/30, 4/50, 2/15, 5/60; van capacity 8\n0/1 table, last row: [0, 0, 15, 30, 50, 60, 65, 80, 90]\nloaded parcels [0, 3], value 90\none row, capacity downwards: 90\none row, capacity upwards:   100\ntokens {1, 2}, fare 3: 2 combinations, 3 sequences\ntokens {2, 5, 10}, fare 20: 6 combinations, 33 sequences\nweights in grams, capacity 800000000: a weight table needs 800000001 cells, the value table 156\nbest value, indexed by value: 90\n" }
    ],
    note: `<p>Run it with <code>java --source 21 ParcelVan.java</code>. The walk back reads the full table, which the one-row version no longer has. The only difference between the two one-row runs is the direction of the capacity loop, and upwards the 4/50 parcel goes in twice. The two counts differ only in which loop is outside. The last two lines are the Knapsack 2 move: with the same parcels weighed in grams, a table indexed by weight would need 800 000 001 cells, while a table indexed by value needs 156 (the total value plus one), and it finds the same 90.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Tokens worth 1, 2 and 5, each usable any number of times, and a fare of 5. With the tokens in the outer loop and the amounts in the inner loop, what does <code>ways[5]</code> count, and what is it?</p>`,
      answer: "4", accept: ["4", "four"],
      explain: `<p>Tokens outside count each multiset once: {5}, {2, 2, 1}, {2, 1, 1, 1} and {1, 1, 1, 1, 1}, so 4 combinations. With the amounts outside, every order counts, and the answer is 9. <code>LoopOrder.java</code> prints <code>tokens {1, 2, 5}, fare 5: 4 combinations, 9 sequences</code>.</p>` },
    { type: "choose", q: `<p>You must decide whether a subset of <code>nums</code> sums to exactly half the total, each number used at most once, with one <code>boolean[] can</code>. Which inner loop is right?</p>`,
      options: [
        { t: "for (int s = half; s >= x; s--) if (can[s - x]) can[s] = true;", ok: true, why: "Downwards, can[s − x] still describes the numbers before x, so x is used at most once." },
        { t: "for (int s = x; s <= half; s++) if (can[s - x]) can[s] = true;", ok: false, why: "Upwards, can[s − x] may already use x, so x is counted twice: [1, 3] wrongly reaches 2 = 1 + 1 (P0416#w1)." },
        { t: "Either direction, because a boolean cannot overflow", ok: false, why: "The direction decides how often an item is used, whatever the type of the table." },
        { t: "for (int s = 0; s <= half; s++) if (s >= x && can[s - x]) can[s] = true;", ok: false, why: "That is the upward loop with an extra test, so it reuses x as well." }
      ] },
    { type: "write", q: `<p>Knapsack 2: N ≤ 100 items, capacity W ≤ 10⁹, weights up to W and values up to 1000. Write the five answers of the DP method for it (state, transition, base cases, order, answer), in words.</p>`,
      answer: `<p><b>State:</b> <code>minWeight[s]</code> = the least total weight of a subset of the items seen so far whose values add up to exactly s, for s from 0 to the total value (at most 10⁵). <b>Transition:</b> for each item (w, v), <code>minWeight[s] = min(minWeight[s], minWeight[s − v] + w)</code>. <b>Base cases:</b> <code>minWeight[0] = 0</code>; every other cell "none", a sentinel such as <code>Long.MAX_VALUE / 2</code>. <b>Order:</b> items one by one, and s downwards inside, so each item is used once. <b>Answer:</b> the largest s with <code>minWeight[s] ≤ W</code>, checking every s.</p>`,
      explain: `<p>Self-check: your state is indexed by value, not by weight; your sentinel cannot overflow when a weight is added; weights are <code>long</code> (100 weights of 10⁹ reach 10¹¹); and your answer scans all values, because <code>minWeight</code> is not monotone (ATDPE#w3). The module lab runs this on the judge-style package.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m22-l4/LoopOrder.java", run: true, output: "tokens {1, 2, 5}, fare 5: 4 combinations, 9 sequences\none parcel 2/15, capacity 7: downwards 15, upwards 45\n" }
  ],
  mistakes: [
    { mistake: `<p>Running the capacity upwards in a 0/1 knapsack with one row.</p>`, fix: `<p>Upwards, <code>best[c − w]</code> already contains the current item, so it can be taken twice. Run c from W down to w. The smallest test that catches it is one item and a capacity of twice its weight (P0416#w1, ATDPD#w2).</p>` },
    { mistake: `<p>Choosing the table by habit instead of by the constraints.</p>`, fix: `<p>Write down the product of the two candidate dimensions before you code: N × W for a weight index, N × (total value) for a value index. With W = 10⁹ the weight table is hopeless, however fast the loop (ATDPE#w1); the fix is a different state, not a faster language.</p>` },
    { mistake: `<p>Putting the wrong loop outside when counting with unlimited items.</p>`, fix: `<p>Items outside count combinations; amounts outside count sequences. Decide which the statement wants, then test with tokens {1, 2} and amount 3: 2 combinations, 3 sequences.</p>` },
    { mistake: `<p>Using <code>int</code> for sums of values or weights.</p>`, fix: `<p>Knapsack 1 has values up to 10⁹ and 100 items, so the best value can reach 10¹¹ (ATDPD#w1); Knapsack 2's weights do the same. Use <code>long[]</code> and a sentinel of <code>Long.MAX_VALUE / 2</code>.</p>` },
    { mistake: `<p>Forgetting the cheap checks before the table.</p>`, fix: `<p>An odd total cannot be split into two equal halves (P0416#w3), a target with the wrong parity has no sign assignment (P0494#w4), and a target above the total is impossible. One line each, and they avoid wrong answers and wasted work.</p>` }
  ],
  production: `<p>Knapsack problems sit inside many planning tools. In the cutting-stock problem, where a paper or steel mill cuts standard rolls into ordered widths with as little waste as possible, the classic Gilmore–Gomory column-generation method solves a knapsack at every step to find the next good cutting pattern. Capital budgeting (which projects to fund within a budget) and choosing which tests or checks fit in a time budget are 0/1 knapsacks, usually solved exactly when the budget is a small number and approximately otherwise. History has a warning too: the Merkle–Hellman cryptosystem of 1978 based its security on subset sum and was broken by Shamir in 1982, because its special instances turned out to be easy. In the Rail Saathi capstone, the parcel office fills each van with the most valuable parcels under its weight limit with this lesson's one-row loop; weights are recorded in kilograms, so the table has at most a few thousand cells, and the code checks that bound before choosing the weight index over the value index.</p>`,
  deeper: `<p><b>Pseudo-polynomial time.</b> O(N · W) looks polynomial, but W is a number, and writing it down takes only about log W digits, so the running time is exponential in the size of the input. The general problem is NP-hard; the DP is fast only because the constraints keep W (or the total value) small. Scaling the values down and rounding gives an approximation scheme that is within any factor 1 − ε of the optimum in time polynomial in N and 1/ε.</p>
<p><b>Bounded knapsack.</b> If item i may be taken up to k times, split it into items of 1, 2, 4, … copies plus a remainder, so that every count up to k is a sum of distinct pieces, and run the 0/1 loop: O(W · Σ log kᵢ). A monotone-deque trick over the residues of c modulo w gets O(N · W).</p>
<p><b>Meet in the middle.</b> When both W and the values are huge but N ≤ 40, list all subsets of each half (2²⁰ each), sort one side by weight with a running maximum of value, and binary-search the best partner for every subset of the other side: O(2^(N/2) · N).</p>
<p><b>Bitsets.</b> Subset-sum feasibility is a shift: <code>can |= can &lt;&lt; x</code> for each number. With <code>java.util.BitSet</code> or a <code>long[]</code> you process 64 sums per operation, about 64 times faster than the boolean loop, which matters when the sums reach 10⁶ or more.</p>`,
  interview: {
    answer: `<p>"This is a 0/1 knapsack, each item at most once. My state is best of c, the most value using the items processed so far with total weight at most c. For each item I go through the capacities from W down to the item's weight and set best of c to the max of best of c, which skips the item, and the item's value plus best of c minus its weight, which takes it. The downward direction is the important part: best of c minus w hasn't been updated for this item yet, so it's still the previous row and the item is used once. If I ran upwards I'd be solving the unbounded version, where items repeat, which is what coin change wants. Base case: everything 0 before any item; the answer is best of W. That's O(N · W) time and O(W) space, and it's correct by induction over the items, because every subset either contains the current item or doesn't. Before coding I'd check the constraints: if W were around 10⁹ but the values were small, I'd index by value instead and store the least weight for each exact value."</p>`,
    followups: [
      { q: "How do you return the chosen items?", a: "Keep the full table dp[i][c]. Walk from dp[n][W] up the rows: if a cell differs from the one above, that row's item was taken, so subtract its weight. The one-row version can't do this without extra bookkeeping." },
      { q: "How do you count the ways instead of maximising?", a: "Same loops with + instead of max and ways[0] = 1. For unlimited items, the loop nesting matters: items outside counts combinations, amounts outside counts ordered sequences." }
    ]
  },
  recall: {
    line: "Knapsack: one cell per capacity; 0/1 = capacity downwards, unbounded = upwards; items outside count combinations, amounts outside count sequences; huge W and small values: index by value, minWeight[s].",
    cards: [
      { front: "Which cues point to a knapsack DP?", back: "Choose items with a size and a worth under a total limit (or an exact target sum), the limit is a small integer (up to about 10⁵), and greedy by ratio has a counterexample." },
      { front: "Why must the one-row 0/1 knapsack loop run downwards?", back: "best[c − w] must still be the previous row (without the current item). Upwards it may already include the item, which turns 0/1 into unbounded." },
      { front: "Combinations or sequences with unlimited items: which loop goes outside?", back: "Items outside, amounts inside: each multiset once (combinations). Amounts outside, items inside: every order (sequences). Tokens {1, 2}, amount 3: 2 against 3." },
      { front: "Knapsack 2 (W ≤ 10⁹, values ≤ 10³, N ≤ 100): which state, and what does it cost?", back: "minWeight[s] = the least weight worth exactly s, s up to 10⁵; O(N · Σv) = 10⁷ steps; answer = the largest s with minWeight[s] ≤ W, checking every s." },
      { front: "Java pitfall in knapsack tables?", back: "Sums of values or weights overflow int (100 × 10⁹); use long[] and a sentinel such as Long.MAX_VALUE / 2 so that adding a weight cannot wrap." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Knapsack Problem", url: "https://cp-algorithms.com/dynamic_programming/knapsack.html" },
    { title: "USACO Guide: Knapsack DP", url: "https://usaco.guide/gold/knapsack" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 7 (coin problem and knapsack)", url: "https://cses.fi/book/book.pdf" }
  ],
  quick: [
    { type: "single", q: "In the one-row 0/1 knapsack, why does the capacity loop run from W down to w?",
      options: [
        { t: "So that best[c − w] still holds the previous row, and each item is used at most once", ok: true, why: "The cell to the left has not been updated for this item yet when c runs downwards." },
        { t: "It is faster, because large capacities are filled first", ok: false, why: "Both directions do the same number of steps; the direction changes the answer, not the time." },
        { t: "So that the item can be taken as often as it fits", ok: false, why: "That is the upward loop, the unbounded knapsack." }
      ] },
    { type: "short", q: "Tokens {1, 2}, each usable any number of times. How many ordered sequences of tokens add up to 3?",
      answers: ["3", "three"], why: "1 + 1 + 1, 1 + 2 and 2 + 1. As combinations (order ignored) there are only 2." },
    { type: "single", q: "N ≤ 100, W ≤ 10⁹, each value ≤ 1000, each item at most once. Which table do you build?",
      options: [
        { t: "minWeight[s], the least weight for each exact total value s up to 10⁵", ok: true, why: "The total value is small, so index by value; O(N · 10⁵) steps." },
        { t: "best[c], the best value for each capacity c up to 10⁹", ok: false, why: "10⁹ cells of long is 8 GB, and the loop would take about 10¹¹ steps." },
        { t: "A greedy by value per weight", ok: false, why: "Whole items break the ratio greedy: capacity 6, one item 4/44 and two items 3/30 give 44 instead of 60." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Choose a subset of items, each with a size (weight, price, length) and a worth, under a limit on the total size, or with an exact target sum",
      "\"Can the set be split into two equal halves\", \"how many ways to make the amount\", \"the fewest coins\", \"assign + or − to each number\"",
      "The limit, or the total worth, is a small integer, up to about 10⁵, so a table of that size fits",
      "Greedy by worth per unit of size has a counterexample because items cannot be split"
    ],
    not: [
      "Not when items can be split into fractions: greedy by value per weight (fractional knapsack, lesson 21.1)",
      "Not when both the limit and the worths are huge but N ≤ 40: meet in the middle",
      "Not when every subset must be listed: backtracking (M17)",
      "Not when the order of the chosen items matters through their values (each must beat the previous): LIS, lesson 22.5"
    ]
  },
  idea: "Keep one cell per possible total size with the best worth (or count, or feasibility) using the items so far, apply each item once with the capacity running downwards, or upwards when items may repeat; when sizes are huge and worths small, index by worth instead.",
  invariant: "// after item i: best[c] = the most value from items 0..i with total weight <= c (the loop runs c downwards, so best[c - w[i]] is still the row without item i)",
  correctness: `<p><b>The table</b> (induction on i). <i>Claim:</i> <code>dp[i][c]</code> is the most value of a subset of the first i items with total weight at most c. <i>Base:</i> with no items only the empty subset exists, value 0. <i>Step:</i> a feasible subset S of the first i items either leaves out item i − 1, so it is a feasible subset of the first i − 1 items and is worth at most <code>dp[i − 1][c]</code>, or contains it, so S without it weighs at most <code>c − w[i − 1]</code> and is worth at most <code>dp[i − 1][c − w[i − 1]]</code>. Both bounds are achieved by extending an optimal smaller subset, so the maximum of the two is the optimum. <i>Termination:</i> <code>dp[n][W]</code> answers the question.</p>
<p><b>The one-row loop</b> (an invariant inside one item's pass). Before cell c is processed for item i, the cells with index greater than c already hold row i and the cells with index at most c still hold row i − 1. <i>Initialisation:</i> at c = W nothing of row i is written yet. <i>Maintenance:</i> cell c reads itself and <code>c − w</code> ≤ c, both still row i − 1, so it computes the row-i value exactly as the table would. <i>Termination:</i> after c = w the whole array is row i (cells below w keep the skip value, which is row i). Running upwards breaks the invariant on purpose: cell c − w is already row i, which may contain item i, so the item can repeat; that computes the unbounded recurrence <code>dp[i][c] = max(dp[i − 1][c], v + dp[i][c − w])</code>.</p>
<p><b>Combinations against sequences.</b> With the items outside, after processing items 0..t the array counts multisets that use only those items, and the next item extends each multiset by copies of itself, so every multiset is built exactly once, in item order. With the amounts outside, <code>ways[s]</code> sums over the last token of a sequence, and two orders of the same tokens have different last tokens or different prefixes, so both are counted.</p>`,
  cost: `<p><b>0/1 or unbounded with one row:</b> N items × (W + 1) capacities, O(1) each: O(N · W) time and O(W) memory; Knapsack 1 is 100 × 10⁵ = 10⁷ steps. The full table for reconstruction costs O(N · W) memory: 10⁷ <code>long</code>s are 80 MB, so keep it only when the items must be named. <b>By value:</b> O(N · V) with V the total value, 100 × 10⁵ = 10⁷ steps and 10⁵ + 1 <code>long</code>s, about 0.8 MB, whatever W is. <b>Counting:</b> the same loops; counts can grow exponentially, so use <code>long</code> or a modulus. <b>Two capacities:</b> O(N · A · B). Java: <code>new long[W + 1]</code> is O(W) and zero-filled; <code>Arrays.fill</code> with the sentinel is another O(W); no collections are needed, which keeps the constant small. A weight table of 10⁹ <code>long</code>s would need 8 GB, beyond AtCoder's 1024 MiB.</p>`,
  template: {
    file: "practice/templates/m22-l4.java",
    varies: `<p>What varies: what an item <b>costs</b> (one weight, two budgets, a number of zeros and ones) and what it <b>earns</b> (a value, 1 for counting coins, nothing for feasibility); the <b>combine</b> (max, min, +, OR) with its base (<code>best[0..W] = 0</code> for "at most", <code>ways[0] = 1</code> or <code>can[0] = true</code> for "exactly"); the <b>direction</b> (downwards for once, upwards for repeats); the <b>nesting</b> when counting with repeats; and the <b>index</b> (capacity or value), chosen by the constraints.</p>`
  },
  trace: {
    widget: "dp", engine: "knapsack",
    input: { weights: [3, 4, 2], values: [30, 50, 15], capacity: 6 },
    intro: `<p>Three of the worked example's parcels and a van of capacity 6. Predict every cell of <code>dp[i][w]</code>: the row above (skip) or the parcel's value plus the row above at <code>w</code> minus its weight (take). Then walk back from the corner to name the parcels, and finally say which row the one-row version ends with. Watch the last cell: is it parcel 1 with parcel 2, or something else?</p>`,
    second: { input: { weights: [2, 3], values: [3, 4], capacity: 5 }, columns: ["i", "w", "skip", "take"],
      intro: `<p>Fill the table for two items without the visualiser: one row for every cell where the item fits, with the skip value (the cell above) and the take value (the item's value plus the cell above, its weight to the left). Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the 0/1 count of subsets with a given sum in order and indent it",
    lines: [
      { code: "long[] ways = new long[target + 1];", indent: 0 },
      { code: "ways[0] = 1;", indent: 0 },
      { code: "for (int x : nums) {", indent: 0 },
      { code: "for (int s = target; s >= x; s--) {", indent: 1 },
      { code: "ways[s] += ways[s - x];", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return ways[target];", indent: 0 }
    ],
    distractors: [
      { code: "for (int s = x; s <= target; s++) {", indent: 1, defect: "update-order", why: "Upwards, ways[s − x] already counts subsets that use x, so x is used more than once." },
      { code: "ways[0] = 0;", indent: 0, defect: "edge-case", why: "The empty subset has sum 0 and counts once; with 0 every count stays 0." },
      { code: "ways[s] = ways[s - x];", indent: 2, defect: "invariant", why: "Assignment forgets the subsets without x; the count must add the two cases." }
    ]
  },
  ladder: {
    warmup: ["CSES1158"],
    core: ["P0416", "P0322", "ATDPD"],
    stretch: ["ATDPE", "P0474", "P0494"],
    disguised: ["P0377"],
    deeper: [
      { title: "CSES 1634 Minimizing Coins", url: "https://cses.fi/problemset/task/1634" },
      { title: "CSES 1745 Money Sums (every reachable sum)", url: "https://cses.fi/problemset/task/1745" },
      { title: "CSES 1093 Two Sets II (counting equal halves, modulo 10⁹ + 7)", url: "https://cses.fi/problemset/task/1093" }
    ]
  },
  bugs: [{ ref: "P0416#w1" }, { ref: "P0322#w2" }, { ref: "ATDPD#w1" }, { ref: "ATDPE#w1" }],
  whatIf: [
    { q: "What if each item could be taken up to k times?", a: "Bounded knapsack: split each item into pieces of 1, 2, 4, … copies plus a remainder and run the 0/1 loop on the pieces, O(W · Σ log k), since every count up to k is a sum of distinct pieces." },
    { q: "What if the capacity were 10⁹ but the values small?", a: "Index by value: minWeight[s] for every exact value s, the same downward loop with min, and the answer is the largest s whose least weight fits (Knapsack 2)." },
    { q: "What if both the capacity and the values were huge, with N ≤ 40?", a: "No table fits. Split the items into two halves, list all 2²⁰ subsets of each, sort one half by weight with a running maximum of value, and binary-search the best partner for each subset of the other: meet in the middle." },
    { q: "What if items could be cut into fractions?", a: "Then greedy is optimal: sort by value per unit of weight and fill, cutting the last item (fractional knapsack, lesson 21.1). The DP is only needed for whole items." }
  ],
  contrast: {
    pattern: "greedy",
    text: `<p><b>Knapsack or greedy by ratio?</b> If items can be cut, taking the best value per kilogram first is optimal. With whole items it fails: in a van of capacity 6 with one parcel 4/44 and two parcels 3/30, the ratio greedy loads the 4/44 parcel (11 per unit) and then nothing fits, 44 in all, while the two 3/30 parcels give 60. The cue for DP is "whole items, a capacity, a worth", and the cue for greedy is "fractions allowed" or an exchange argument you can actually write.</p>`
  }
};
