// Lesson 23.3 · Interval DP. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m23-l3/. The trace uses the dp/interval engine (the two-player game of 486 and
// 877). The first problem, Minimum Score Triangulation (1039), is prepared by the "which decision
// splits the piece into independent parts" question; its recurrence is left to the learner.

// The game table for the sweet boxes 2, 9, 1, 1 of EndGame.java, computed here for the diagram.
const V = [2, 9, 1, 1];
const LEAD = (() => {
  const n = V.length, d = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) d[i][i] = V[i];
  for (let len = 2; len <= n; len++) for (let i = 0; i + len - 1 < n; i++) { const j = i + len - 1; d[i][j] = Math.max(V[i] - d[i + 1][j], V[j] - d[i][j - 1]); }
  return d;
})();
const GW = 56, GH = 38, GX = 96, GY = 60;
const gameSvg = () => {
  let s = "";
  V.forEach((v, j) => { s += `<text class="t t-b" x="${GX + j * GW + GW / 2}" y="${GY - 24}" text-anchor="middle">${v}</text><text class="t-s" x="${GX + j * GW + GW / 2}" y="${GY - 8}" text-anchor="middle">j=${j}</text>`; });
  V.forEach((v, i) => { s += `<text class="t-s" x="${GX - 12}" y="${GY + i * GH + 24}" text-anchor="end">i=${i}</text>`; });
  for (let i = 0; i < V.length; i++) for (let j = 0; j < V.length; j++) {
    const cls = i > j ? "c-mute" : (i === 0 && j === 3) ? "c-hl" : ((i === 1 && j === 3) || (i === 0 && j === 2)) ? "c-alt" : "c-box";
    s += `<rect class="${cls}" x="${GX + j * GW + 2}" y="${GY + i * GH + 2}" width="${GW - 4}" height="${GH - 4}" rx="5"/>`;
    if (i <= j) s += `<text class="t" x="${GX + j * GW + GW / 2}" y="${GY + i * GH + 25}" text-anchor="middle">${String(LEAD[i][j]).replace("-", "−")}</text>`;
  }
  s += `<path class="ar" d="M ${GX + 3 * GW + GW / 2} ${GY + 1 * GH + 4} L ${GX + 3 * GW + GW / 2} ${GY + 0 * GH + GH - 2}"/>`;
  s += `<path class="ar" d="M ${GX + 2 * GW + GW - 4} ${GY + GH / 2} L ${GX + 3 * GW + 4} ${GY + GH / 2}"/>`;
  return s;
};

export default {
  id: "m23-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m23-l2", "m21-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Interval DP solves a problem about a row by solving it for every contiguous piece of the row, from short pieces to long ones. For each piece you make one decision that splits it into smaller pieces, which are already solved. The art is choosing which decision to ask about: it must leave pieces that no longer affect each other. The same table also plays two-player games, because what is left of a row after any number of turns is always one piece.</p>`,
  analogy: {
    text: `<p>Coupling coaches in a railway yard. Groups of coaches stand in a row, and a shunter can only couple two neighbouring groups at a time. Instead of asking "which coupling first?", ask "which coupling is last?". The last coupling joins a left train and a right train that were each built on their own, so the plan for the whole row is the best plan for some left part, the best plan for the right part, and one final coupling.</p>`,
    limit: `<p>A real shunter works on the whole yard at once and can reorder groups on other tracks; here the row never changes order and only neighbours can be joined, which is what makes "a left part and a right part" a complete description of every plan.</p>`
  },
  how: `<p><b>The state is a piece.</b> For a row of n items, <code>dp[i][j]</code> is the best answer for the items i..j alone (or, with open ends, for the items strictly between i and j). There are about n²/2 pieces. A piece is solved by trying every split point k and combining two shorter pieces with the cost of the decision at k. Shorter pieces must be finished first, so the loops run over the length of the piece, then its start, then k: O(n³) time for split-point problems.</p>
<p><b>Merging neighbours: decide the last merge.</b> In the yard of the analogy (and AtCoder DP Contest N, Slimes), coupling two neighbouring groups costs their total number of coaches. The last coupling of a stretch i..j joins some left part i..k and right part k + 1..j, and it costs the coaches of the whole stretch, whatever k is. So <code>best[i][j] = min over k of best[i][k] + best[k + 1][j]</code>, plus the sum of i..j, which prefix sums give in O(1). Coupling the lightest pair first is not safe: for 4, 2, 3, 3 it spends 25 minutes where 24 are possible (<code>MergeYard.java</code>).</p>
<p><b>Burst balloons (312): why the last balloon is the right question.</b> Bursting a balloon earns its number times the numbers of its current neighbours. If you decide which balloon bursts <i>first</i>, its two neighbours become adjacent, so every later burst on the left may use a balloon from the right as a neighbour: the two sides are not separate problems any more, and the state would have to remember which balloons are still standing, 2ⁿ sets. Decide instead which balloon k bursts <i>last</i> between two balloons l and r that are still standing (put a wall of value 1 at each end of the row). Until k bursts, it stands between the two sides, so every burst on its left has neighbours in l..k and every burst on its right has neighbours in k..r: two independent pieces, <code>dp[l][k]</code> and <code>dp[k][r]</code>. When k finally bursts, everything else between l and r is gone, so its neighbours are exactly l and r, and it earns <code>a[l] · a[k] · a[r]</code>, a value the piece's ends fix. <code>dp[l][r] = max over l &lt; k &lt; r of dp[l][k] + a[l]·a[k]·a[r] + dp[k][r]</code>, with <code>dp[l][l + 1] = 0</code>, filled by increasing r − l; the answer is <code>dp[0][n + 1]</code>.</p>
<p><b>The general test for a good decision.</b> Ask two questions about the decision you put in the state. Does it split the piece into parts that cannot affect each other afterwards? Is its own cost known from the piece's ends alone? The last balloon passes both; the first balloon fails the first. Your first problem, the triangulation of a polygon (1039), is a ring, not a row: look for the one triangle that every triangulation must contain on a fixed side, and ask what it leaves behind.</p>
<p><b>Sometimes the first decision is the right one.</b> Cutting a stick (1547): a cut costs the current length of the piece it cuts. For the piece between two cut positions, the first cut inside it costs exactly the piece's length, known from its ends, and it leaves two pieces that are cut independently. So the positions are 0, the sorted cuts and the stick's length, and the state is a piece between two positions. Balloons' costs depend on the neighbours at the moment of the burst, which the last choice fixes; the stick's cost depends on the piece at the moment of the cut, which the first choice fixes.</p>
<p><b>Games on what is left (486, 877).</b> Two players take turns, each taking a number from either end of the row, both playing as well as possible. After any number of turns, what is left is a piece i..j and it is someone's turn, and the past does not matter. Store one number per piece: <code>lead[i][j]</code>, the most the player to move can finish ahead of the other on that piece. Taking <code>v[i]</code> gains <code>v[i]</code> and hands the piece i + 1..j to the opponent, who then leads by <code>lead[i + 1][j]</code>, so <code>lead[i][j] = max(v[i] − lead[i + 1][j], v[j] − lead[i][j − 1])</code>, with <code>lead[i][i] = v[i]</code>. One table serves both players, because it describes whoever moves next. The first player wins, counting a tie as a win in 486, when <code>lead[0][n − 1] ≥ 0</code>. Taking the bigger end is not safe: on 2, 9, 1, 1 it loses by 7, while taking the 1 first wins by 7 (<code>EndGame.java</code>). In Stone Game (877) the number of piles is even and the total is odd, and the first player can always take every even-indexed pile or every odd-indexed pile, whichever set is larger, so the answer is always true; the table confirms it.</p>`,
  diagrams: [
    {
      id: "first-or-last", title: "Burst first, or burst last?",
      alt: "Two rows of balloons between a left wall l and a right wall r, both of value 1. Top row, burst k first: k disappears, its neighbours b and c become adjacent, and from then on bursts on the left side can have neighbours on the right side, so the two sides are tangled and cannot be solved separately. Bottom row, burst k last: k stays standing between the two sides until the end, so every burst left of k sees neighbours in l..k only and every burst right of k sees neighbours in k..r only. The two sides are independent pieces dp[l][k] and dp[k][r], and when k finally bursts its neighbours are exactly l and r, so it earns a[l] times a[k] times a[r].",
      svg: `<svg viewBox="0 0 640 270" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="16" y="26">Burst k first: the sides get tangled</text>
${["l", "a", "b", "k", "c", "d", "r"].map((x, i) => `<rect class="${x === "k" ? "c-alt" : (x === "l" || x === "r") ? "c-mute" : "c-box"}" x="${40 + i * 74}" y="40" width="60" height="40" rx="20"/><text class="t" x="${70 + i * 74}" y="65" text-anchor="middle">${x}</text>`).join("")}
<path class="ln-dash" d="M 218 84 Q 292 128 366 84"/>
<text class="t-s" x="190" y="124">b and c become neighbours: left and right now interact</text>
<text class="t t-b" x="16" y="160">Burst k last: two independent pieces</text>
${["l", "a", "b", "k", "c", "d", "r"].map((x, i) => `<rect class="${x === "k" ? "c-hl" : (x === "l" || x === "r") ? "c-mute" : "c-box"}" x="${40 + i * 74}" y="174" width="60" height="40" rx="20"/><text class="t" x="${70 + i * 74}" y="199" text-anchor="middle">${x}</text>`).join("")}
<path class="ln" d="M 40 222 L 248 222"/><text class="t-s" x="80" y="240">dp[l][k]: neighbours in l..k</text>
<path class="ln" d="M 262 222 L 470 222"/><text class="t-s" x="300" y="240">dp[k][r]: neighbours in k..r</text>
<text class="t-s" x="40" y="262">k bursts last, between l and r: it earns a[l] · a[k] · a[r]</text>
</svg>`
    },
    {
      id: "game-table", title: "The game table for the boxes 2, 9, 1, 1",
      alt: "An interval table for the values 2, 9, 1, 1, one cell per piece i..j with i ≤ j. The diagonal holds the values themselves: 2, 9, 1, 1. Pieces of length 2: lead[0][1] = 7, lead[1][2] = 8, lead[2][3] = 0. Length 3: lead[0][2] = −6, lead[1][3] = 9. The whole row: lead[0][3] = 7. Arrows show that lead[0][3] reads lead[1][3] (if the first player takes the 2 on the left, the opponent then leads by 9, so 2 − 9 = −7) and lead[0][2] (if the first player takes the 1 on the right, the opponent leads by −6, so 1 + 6 = 7). The maximum is 7: take the 1 first.",
      svg: `<svg viewBox="0 0 640 230" xmlns="http://www.w3.org/2000/svg">
${gameSvg()}
<text class="t t-b" x="350" y="64">lead[0][3] = max(</text>
<text class="t-s" x="350" y="86">2 − lead[1][3] = 2 − 9 = −7,</text>
<text class="t-s" x="350" y="104">1 − lead[0][2] = 1 + 6 = 7) = 7</text>
<text class="t-s" x="350" y="132">shaded: the two pieces it reads</text>
<text class="t-s" x="350" y="156">taking the bigger end (2) loses by 7;</text>
<text class="t-s" x="350" y="174">taking the 1 first wins by 7</text>
<text class="t-s" x="350" y="202">fill by length: the diagonal, then 2, 3, 4</text>
</svg>`
    }
  ],
  example: {
    title: "Coupling coaches with the last coupling as the split, and a game played from the table",
    tabs: [
      { label: "MergeYard.java", file: "practice/examples/m23-l3/MergeYard.java",
        output: "[4, 2, 3, 3]: 24 minutes, ((4 + 2) + (3 + 3)); lightest pair first: 25\n[10, 20, 30, 40]: 190 minutes, (((10 + 20) + 30) + 40); lightest pair first: 190\n[5, 1, 1, 5, 2]: 30 minutes, ((5 + (1 + 1)) + (5 + 2)); lightest pair first: 30\n" },
      { label: "EndGame.java", file: "practice/examples/m23-l3/EndGame.java",
        output: "first player's best lead: 7\noptimal play: [first 1, second 2, first 9, second 1], totals 10 and 3\nboth greedy: totals 3 and 10\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 File.java</code>. <code>MergeYard</code> stores the best split of every stretch in <code>split[i][j]</code> and rebuilds the brackets from it, the interval version of a walk back. The lightest-pair rule happens to be right on two of the three yards and wrong on the first, which is why a few tests cannot prove a greedy rule. <code>EndGame</code> replays optimal play from the table: at each turn the mover takes the end with the larger <code>v − lead(rest)</code>.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Balloons 2, 4, 3 (with walls of value 1 at both ends). What is the most coins you can collect?</p>`,
      answer: "33", accept: ["33"],
      explain: `<p>Burst the 4 first (2 · 4 · 3 = 24), then the 2 (1 · 2 · 3 = 6), then the 3 (1 · 3 · 1 = 3): 33. In last-balloon terms, the 3 bursts last between the walls (1 · 3 · 1), after the piece "2, 4" between the left wall and the 3 earned 30. Trying the other five orders gives at most 32. <code>Balloons.java</code> prints <code>table 33, every order 33</code>.</p>` },
    { type: "choose", q: `<p>Why does "the first balloon to burst between l and r" make a bad state for Burst Balloons?</p>`,
      options: [
        { t: "After it bursts, its two neighbours become adjacent, so the left and right sides can affect each other and are no longer separate pieces", ok: true, why: "A piece is only a subproblem if what happens inside it does not depend on the outside; the first burst breaks that, the last burst keeps it." },
        { t: "There are too many choices for the first balloon", ok: false, why: "There are exactly as many choices for the first balloon as for the last: r − l − 1." },
        { t: "The first balloon earns nothing", ok: false, why: "It earns the product of itself and its current neighbours, like any other." },
        { t: "It makes the table O(n⁴)", ok: false, why: "The problem is not speed but correctness: the pieces it creates are not independent, and a table built on them keeps using burst balloons as neighbours (P0312#w1 answers 12 instead of 9 for [2, 3])." }
      ] },
    { type: "fixbug", q: `<p>This yard-coupling table returns 12 for the groups 4, 2, 3, 3, which is only the cost of the last coupling; the right answer is 24. Fix the line that is wrong.</p>`,
      code: "for (int len = 2; len <= n; len++)\n    for (int i = 0; i + len - 1 < n; i++) {\n        int j = i + len - 1;\n        best[i][j] = 0;\n        for (int k = i; k < j; k++) best[i][j] = Math.min(best[i][j], best[i][k] + best[k + 1][j]);\n        best[i][j] += pre[j + 1] - pre[i];\n    }",
      answer: "best[i][j] = Long.MAX_VALUE;",
      accept: ["best[i][j] = Long.MAX_VALUE;", "best[i][j] = Long.MAX_VALUE", "Long.MAX_VALUE"],
      explain: `<p>A running minimum must start above every real candidate. Starting at 0, <code>Math.min</code> never moves, so every piece costs only its own last coupling. <code>RunningMin.java</code> prints 12 and 24. (Long.MAX_VALUE is safe here because it is replaced before anything is added to it.)</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m23-l3/Balloons.java", run: true, output: "table 33, every order 33\n" },
    { file: "practice/examples/m23-l3/RunningMin.java", run: true, output: "started at 0: 12, started at Long.MAX_VALUE: 24\n" }
  ],
  mistakes: [
    { mistake: `<p>Choosing the first balloon to burst as the split.</p>`, fix: `<p>Its neighbours become adjacent, so the sides interact, and a table that ignores this pays the later bursts with neighbours that are already gone: for [2, 3] it claims 12 where 9 is the most (P0312#w1). Ask which decision keeps the parts independent and has a cost fixed by the piece's ends: the last burst.</p>` },
    { mistake: `<p>Forgetting the walls of value 1, or the sentinel positions 0 and the stick length.</p>`, fix: `<p>Without walls, a single balloon has no neighbours to multiply by (P0312#w3 answers 0 for [5]). Pad the row first and let the open interval (0, n + 1) mean "everything".</p>` },
    { mistake: `<p>Filling pieces row by row from the top, as in a two-string table.</p>`, fix: `<p>A piece reads shorter pieces that start later, so filling i upwards reads empty cells (P1039#w2). Loop over the length first, or run i downwards.</p>` },
    { mistake: `<p>Starting a running minimum at 0.</p>`, fix: `<p>The minimum never moves and every piece costs only its last step (P1039#w3 for triangulation, <code>RunningMin.java</code> for the yard). Start at <code>Long.MAX_VALUE</code> or at the first candidate.</p>` },
    { mistake: `<p>In a game, adding the opponent's lead instead of subtracting it, or simulating two greedy players.</p>`, fix: `<p>After your move the opponent moves on the rest, and their lead counts against you: <code>v[i] − lead[i + 1][j]</code> (P0486#w2). Two greedy players can both play badly; on 1, 3, 1, 0 they make the first player lose a game it can win (P0486#w1).</p>` }
  ],
  production: `<p>Interval DP is the textbook way to choose an order of combining things in a row. Database query optimisers face the same question when they join tables: the System R optimiser and its descendants in PostgreSQL and other databases use dynamic programming over subsets of the tables to choose a join order, and when the order is fixed and only the bracketing is free, the problem is exactly the split-point DP of this lesson (the matrix-chain problem, for multiplying a chain of matrices with the fewest scalar multiplications). General parsers, used for natural language and for grammars that ordinary compiler parsers cannot handle, run the CYK algorithm, an interval DP over pieces of the input that parses with any context-free grammar in Chomsky normal form in O(n³). RNA secondary-structure prediction (Nussinov's algorithm and the energy models built on it) is an interval DP over pieces of a molecule, with the same "pair the ends or split" shape as the palindrome table. Game DP is how engines solve small games exactly; for large games they search a limited depth with heuristics instead. In Rail Saathi, the yard-coupling plan is computed with this table; at the sizes of real yards, a few hundred groups, O(n³) is a few million steps, about 20 ms, as the 300-balloon performance test of Burst Balloons shows.</p>`,
  deeper: `<p><b>Knuth's optimisation.</b> For costs that satisfy the quadrangle inequality, which merging neighbours with a sum cost does, the best split point moves monotonically: <code>opt[i][j − 1] ≤ opt[i][j] ≤ opt[i + 1][j]</code>. Trying only that range makes the total work O(n²) instead of O(n³), because the ranges telescope along each diagonal. Lesson 23.7 lists it among the DP optimisations.</p>
<p><b>Faster than DP for merging.</b> The merge problem with sum costs is the optimal alphabetic tree problem; the Hu–Tucker and Garsia–Wachs algorithms solve it in O(n log n), far beyond interview scope, but a good answer when an interviewer asks whether O(n³) is the best possible.</p>
<p><b>Circular rows.</b> A ring of n items (merging slimes in a circle, the polygon of 1039) can be cut at every position: double the array to length 2n and run the interval DP once; every window of length n is one way to cut the ring, still O(n³).</p>
<p><b>Games beyond the ends.</b> If a move can take any remaining item, the state is the set of items left, a bitmask (lesson 23.5); if each move takes 1 to 3 items from one end, the state shrinks to a suffix and the table is 1-D. The idea of storing "the best lead of the player to move" works for every zero-sum game with perfect information, and it is the negamax form of minimax search.</p>
<p><b>Reconstruction.</b> Store the best k for each piece, as <code>MergeYard</code> does, and rebuild the plan recursively from <code>split[0][n − 1]</code>. For games, replay from the table: the mover takes the end with the larger <code>v − lead(rest)</code>.</p>`,
  interview: {
    answer: `<p>"Bursting a balloon changes its neighbours, so if I decide which balloon bursts first, the two sides start touching and I can't solve them separately. So I flip it: add a balloon of value 1 at each end, and let dp[l][r] be the most coins from bursting everything strictly between l and r while l and r are still there. I ask which balloon k bursts last in that range. Until then k separates the two sides, so they're independent: dp[l][k] and dp[k][r]. And when k bursts last, its neighbours are exactly l and r, so it earns a[l] times a[k] times a[r]. dp[l][r] is the max over k of those three terms, with zero when l and r are adjacent. Shorter ranges have to be ready first, so I loop over the width, then l, then k, and the answer is dp[0][n + 1]. That's O(n³) time, about 4.5 million steps for 300 balloons, and O(n²) memory. I'd test one balloon, two balloons, where bursting the smaller first is right, zeros, and a descending row where bursting the smallest first isn't optimal."</p>`,
    followups: [
      { q: "How would you print the burst order?", a: "Store the best k for every (l, r). The last balloon of the whole row is k = best[0][n + 1]; recursively list the order for (l, k) and (k, r) first, in either order since they're independent, then k." },
      { q: "Why is Stone Game always a win for the first player?", a: "With an even number of piles, the first player can force taking every even-indexed pile or every odd-indexed pile; one of those sets has more stones because the total is odd. The DP gives the same answer; the parity argument just skips it." }
    ]
  },
  recall: {
    line: "dp over contiguous pieces, shortest first; split at the decision that leaves independent parts with a cost fixed by the ends (last balloon, last merge, first cut); games store the mover's best lead.",
    cards: [
      { front: "Which cues point to interval DP?", back: "A row where neighbours combine or get removed and the order matters (merge, burst, cut, triangulate); n up to a few hundred; or two players taking from the ends." },
      { front: "Burst Balloons: state and transition?", back: "With walls a[0] = a[n + 1] = 1: dp[l][r] = max over l < k < r of dp[l][k] + a[l]·a[k]·a[r] + dp[k][r], k bursting LAST between l and r; dp[l][l + 1] = 0; answer dp[0][n + 1]." },
      { front: "Game on a row, both players optimal: the recurrence?", back: "lead[i][j] = max(v[i] − lead[i + 1][j], v[j] − lead[i][j − 1]), lead[i][i] = v[i]; first player wins ties iff lead[0][n − 1] ≥ 0." },
      { front: "Cost of split-point interval DP and of the game table?", back: "Split point: n²/2 pieces × up to n splits = O(n³) (about 4.5 · 10⁶ for n = 300), O(n²) memory. Game: O(n²) time and memory." },
      { front: "Java traps in interval DP?", back: "Loop over the length first; start a running min at Long.MAX_VALUE (never 0); long for products and sums; pad the row with walls or sentinel positions before indexing." }
    ]
  },
  references: [
    { title: "AtCoder Educational DP Contest N: Slimes", url: "https://atcoder.jp/contests/dp/tasks/dp_n" },
    { title: "CP-Algorithms: Knuth's optimisation (interval DP in O(n²))", url: "https://cp-algorithms.com/dynamic_programming/knuth-optimization.html" },
    { title: "USACO Guide: Range DP", url: "https://usaco.guide/gold/dp-ranges" }
  ],
  quick: [
    { type: "single", q: "In Burst Balloons, k is the last balloon to burst strictly between l and r. Who are its neighbours when it bursts?",
      options: [
        { t: "l and r", ok: true, why: "Everything else between l and r is already gone, and l and r are still standing by the definition of the piece." },
        { t: "k − 1 and k + 1", ok: false, why: "Those are its original neighbours; they have burst by the time k bursts last." },
        { t: "The two largest balloons left", ok: false, why: "Neighbours are the nearest standing balloons, not the largest." },
        { t: "The walls at both ends of the whole row", ok: false, why: "Only when l and r are the walls; for an inner piece they are the balloons l and r." }
      ] },
    { type: "short", q: "Game on a row: lead[1][3] = 9 and lead[0][2] = −6 for the values 2, 9, 1, 1. What is lead[0][3]? (a number)",
      answers: ["7"], why: "max(2 − 9, 1 − (−6)) = max(−7, 7) = 7: taking the 1 on the right leaves the opponent a piece on which they lead by −6." },
    { type: "single", q: "Cutting a stick (each cut costs the current length of its piece). Which decision should the state ask about for the piece between two cut positions?",
      options: [
        { t: "The first cut inside the piece", ok: true, why: "Its cost is the piece's length, fixed by the two ends, and it leaves two pieces that are cut independently." },
        { t: "The last cut inside the piece", ok: false, why: "The last cut's cost depends on the tiny piece it cuts, which earlier cuts decided; it is not fixed by the ends." },
        { t: "The shortest piece first", ok: false, why: "That is a greedy rule, not a state; it is not safe here." },
        { t: "The cut closest to the middle", ok: false, why: "Also a greedy rule; the DP must try every cut inside the piece." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "A row (or ring) where neighbours are merged, removed, burst or cut, and the order of the steps changes the total",
      "\"Triangulate\", \"bracket\", \"parenthesise\", \"split into parts\" with a cost per split",
      "Two players take from either end of a row, and both play optimally",
      "n up to a few hundred (O(n³)) or a few thousand for a game (O(n²))"
    ],
    not: [
      "Not when items may be taken from anywhere, not just the ends: the state is the set of items left, a bitmask (lesson 23.5)",
      "Not when only one end ever changes: the state is a prefix or suffix and the DP is 1-D",
      "Not when a greedy rule has a proof (Huffman merging of any two items, not only neighbours, uses a heap: M12)",
      "Not when n is 10⁵: O(n³) is far too slow; look for a structure or an optimisation (Knuth, lesson 23.7)"
    ]
  },
  idea: "Solve every contiguous piece from short to long, splitting each piece at the one decision that leaves parts that cannot affect each other and whose own cost the piece's ends determine.",
  invariant: "// when the pieces of length len are computed, every shorter piece already holds its best value",
  correctness: `<p><b>Burst balloons, by induction on r − l.</b> For r = l + 1 nothing lies between, and 0 is right. For a wider piece, take any burst order of the balloons strictly between l and r, and let k be the last of them. Every earlier burst on the left of k has both neighbours in l..k (k blocks the right side), and every earlier burst on the right has both neighbours in k..r, so the order splits into an order for (l, k) and an order for (k, r), interleaved in a way that changes nothing; k then earns <code>a[l]·a[k]·a[r]</code>. So the order's total is at most <code>dp[l][k] + a[l]·a[k]·a[r] + dp[k][r]</code> by the induction hypothesis, and that value is reached by bursting optimally on both sides and k last. Taking the maximum over k covers every order.</p>
<p><b>Merging neighbours.</b> Every merge plan of i..j ends with one merge joining i..k and k + 1..j, which were built separately and whose plans are independent, and the last merge costs the sum of i..j regardless of k. Replacing either side's plan with a cheaper one makes the whole cheaper (cut and paste), so the optimum combines optimal sides.</p>
<p><b>Games (induction on the length).</b> A piece of one item gives the mover that item. For a longer piece, the mover chooses an end; the opponent then faces a shorter piece on which, by the hypothesis, they can force a lead of exactly <code>lead</code> of that piece and no more. The mover's lead is the taken value minus that, so the mover's best lead is the better of the two ends. Because the game is zero-sum, one number per piece describes both players.</p>`,
  cost: `<p><b>Split-point DPs.</b> n(n − 1)/2 pieces, each trying up to n split points with O(1) work: O(n³) time. For Burst Balloons with n = 300 that is the number of triples l &lt; k &lt; r among 302 positions, C(302, 3) = 4 545 100, and the reference solution's performance test with 300 balloons ran in about 20 ms. Memory is the table, O(n²): 302 × 302 ints, about 365 KB. Prefix sums make a piece's total O(1), so the merge DP stays O(n³) and not O(n⁴).</p>
<p><b>Games.</b> n(n + 1)/2 pieces with O(1) work each: O(n²) time and memory; for n = 3 000, about 4.5 · 10⁶ cells, which needs <code>long</code> values when items reach 10⁹ (a <code>long[3000][3000]</code> is about 72 MB, so keep one row per length, or use the 1-D form of the table).</p>
<p><b>Against brute force.</b> Trying every burst order is n! orders (P0312#w4), and the plain recursion over (l, r) without a table repeats pieces exponentially often (P1039#w4).</p>`,
  template: {
    file: "practice/templates/m23-l3.java",
    varies: `<p>What varies between problems: whether pieces are <b>closed</b> (i..j, merging) or <b>open</b> (l, r with sentinels, bursting and cutting); which decision is the <b>split</b> (the last merge, the last burst, the first cut, the triangle on a fixed side); the <b>cost of that decision</b> (a prefix-sum total, a product of the ends, the piece's length); max or min; and for games, the value stored (the mover's lead) and the win test.</p>`
  },
  trace: {
    widget: "dp", engine: "interval",
    input: { values: [3, 9, 1, 2] },
    intro: `<p>Two players take turns taking a number from either end of 3, 9, 1, 2. Before each cell, predict the best lead of the player to move on that piece: the better of "take the left end, minus the opponent's lead on the rest" and "take the right end, minus theirs". Watch the piece 3, 9, 1: the mover's best lead there is negative. Then compare the final answer with what "take the bigger end" would do on the whole row.</p>`,
    second: { input: { values: [4, 1, 3] }, columns: ["len", "i", "j", "dp"],
      intro: `<p>Now fill the table for 4, 1, 3 by hand: one row per piece of length 2 or more, in the order the loops visit them, with the whole table after each cell (the diagonal holds the values themselves from the start). Then say who wins and which end the first player takes.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in the last-balloon table",
    code: "int[] a = new int[n + 2];\na[0] = a[n + 1] = [[1]];\nfor (int i = 0; i < n; i++) a[i + 1] = nums[i];\nint[][] dp = new int[n + 2][n + 2];\nfor (int w = 2; w <= n + 1; w++)\n    for (int l = 0; l + w <= n + 1; l++) {\n        int r = [[2]];\n        for (int k = [[3]]; k < r; k++)\n            dp[l][r] = Math.max(dp[l][r], dp[l][k] + [[4]] + dp[k][r]);\n    }\nreturn dp[0][n + 1];",
    blanks: [
      { answer: "1", options: ["1", "0", "nums[0]"], why: "A missing neighbour counts as 1, so the walls are 1; with 0 every burst next to a wall earns nothing (P0312#w3)." },
      { answer: "l + w", options: ["l + w", "l + w - 1", "w"], why: "w is the distance from l to r; the piece is the open interval (l, r), so r = l + w." },
      { answer: "l + 1", options: ["l + 1", "l", "0"], why: "k ranges over the balloons strictly between l and r; k = l would make l burst while it must stay standing." },
      { answer: "a[l] * a[k] * a[r]", options: ["a[l] * a[k] * a[r]", "a[k - 1] * a[k] * a[k + 1]", "a[k]"], why: "k bursts last, so its neighbours are l and r; its original neighbours k − 1 and k + 1 are already gone (that is the first-burst mistake, P0312#w1)." }
    ]
  },
  ladder: {
    warmup: ["P0486", "P0877"],
    core: ["P1039", "P0312"],
    stretch: ["P1547"],
    disguised: ["ATDPN"],
    deeper: [
      { title: "Codeforces 607B Zuma (remove palindromic pieces in the fewest seconds)", url: "https://codeforces.com/problemset/problem/607/B" },
      { title: "Codeforces 1114D Flood Fill (an interval DP over runs of colours)", url: "https://codeforces.com/problemset/problem/1114/D" },
      { title: "CSES 1744 Rectangle Cutting (the first-cut idea in two dimensions)", url: "https://cses.fi/problemset/task/1744" }
    ]
  },
  bugs: [{ ref: "P0312#w1" }, { ref: "P1039#w2" }, { ref: "P1039#w3" }, { ref: "P0486#w2" }],
  whatIf: [
    { q: "What if the balloons formed a ring, so the first and last were neighbours?", a: "Cut the ring at every position: double the array and run the interval DP over windows of length n, or fix which balloon bursts last overall, which then has itself as both neighbours. Still O(n³)." },
    { q: "What if, in the game, a move could take 1 to 3 numbers but only from the left end?", a: "Only a suffix is ever left, so the state is the start index i: lead[i] = max over k = 1..3 of (sum of the next k) − lead[i + k]. O(n), no interval table." },
    { q: "What if a move could take any remaining number, not just an end?", a: "What is left is an arbitrary set, so the state becomes a bitmask of the remaining items (lesson 23.5), O(2ⁿ · n), only for n up to about 20." },
    { q: "What if n were 5 000 for the merging problem?", a: "O(n³) is about 2 · 10¹⁰ steps. The sum cost satisfies the quadrangle inequality, so Knuth's optimisation (opt[i][j − 1] ≤ opt[i][j] ≤ opt[i + 1][j]) brings it to O(n²), 2.5 · 10⁷." }
  ],
  contrast: {
    pattern: "greedy",
    text: `<p><b>Greedy or interval DP?</b> When neighbours combine, a local rule such as "merge the lightest pair", "burst the smallest balloon" or "take the bigger end" is tempting and often right, which makes it dangerous: <code>MergeYard</code> shows the lightest-pair rule right on two yards and wrong on the third, and P0312#w2 and P0486#w1 are the same trap. The cue for interval DP is that a step changes who is next to whom, so its effect depends on steps that come later. Huffman coding is the greedy cousin that works: there any two items may be merged, not only neighbours, and an exchange argument proves "merge the two smallest" (M12). With the neighbour restriction, use the table, or prove the rule first (lesson 21.1).</p>`
  }
};
