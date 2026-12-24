// Lesson 17.4 · From search to memoisation: repeated states, the memo table, and the bridge to DP.
// The diagram is the call tree of count(0) on the line 0..6 of the worked example (RouteTickets.java):
// legs 0→1, 0→2, 1→2, 1→3, 2→3, 2→4, 3→5, 3→6, 4→6, 5→6.
const T = [
  // [id, station, x, depth, parent, repeat]
  ["r", 0, 336, 0, null, 0],
  ["a", 1, 196, 1, "r", 0], ["b", 2, 121, 2, "a", 0], ["c", 3, 72, 3, "b", 0], ["d", 5, 40, 4, "c", 0], ["e", 6, 40, 5, "d", 0],
  ["f", 6, 105, 4, "c", 0], ["g", 4, 170, 3, "b", 0], ["h", 6, 170, 4, "g", 0],
  ["i", 3, 272, 2, "a", 1], ["j", 5, 240, 3, "i", 2], ["k", 6, 240, 4, "j", 2], ["l", 6, 305, 3, "i", 2],
  ["m", 2, 476, 1, "r", 1], ["n", 3, 422, 2, "m", 2], ["o", 5, 390, 3, "n", 2], ["p", 6, 390, 4, "o", 2],
  ["q", 6, 455, 3, "n", 2], ["s", 4, 530, 2, "m", 2], ["t", 6, 530, 3, "s", 2]
];
const Y = d => 34 + d * 50;
const byId = Object.fromEntries(T.map(n => [n[0], n]));
const memoSvg = `<svg viewBox="0 0 640 366" xmlns="http://www.w3.org/2000/svg">
${T.filter(n => n[4]).map(([, , x, d, p, rep]) => { const P = byId[p]; return `<line class="${rep ? "ln-dash" : "ln"}" x1="${P[2]}" y1="${Y(P[3]) + 14}" x2="${x}" y2="${Y(d) - 14}"/>`; }).join("")}
${T.map(([, s, x, d, , rep]) => `<rect class="${rep === 1 ? "c-alt" : rep === 2 ? "c-mute" : "c-box"}" x="${x - 21}" y="${Y(d) - 14}" width="42" height="28" rx="7"/><text class="t" x="${x}" y="${Y(d) + 5}" text-anchor="middle">${s}</text>`).join("")}
<text class="t-s" x="${byId.i[2] + 26}" y="${Y(2) - 18}">memo hit</text>
<text class="t-s" x="${byId.m[2] + 26}" y="${Y(1) - 18}">memo hit</text>
<text class="t-s" x="90" y="${Y(5) + 5}">Dashed: never called once the memo is on.</text>
<text class="t-s" x="320" y="318" text-anchor="middle">Without the memo: 20 calls, one per node. Station 3 is reached from 1 and from 2, station 2 from 0 and 1.</text>
<text class="t-s" x="320" y="336" text-anchor="middle">With the memo the two shaded calls read their answers from the table: 2 trips from station 3,</text>
<text class="t-s" x="320" y="354" text-anchor="middle">3 trips from station 2. The 9 dashed calls vanish, and the search makes 11 calls.</text>
</svg>`;

export default {
  id: "m17-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m17-l2", "m04-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Some searches answer the same smaller question many times, because different choices lead to the same situation. If a call's answer depends only on a few numbers, such as where you are and how much is left, store the answer under those numbers the first time and look it up every time after that. The search then costs as much as the number of different situations instead of the number of paths through them, and that is how backtracking turns into dynamic programming.</p>`,
  analogy: {
    text: `<p>A booking clerk is asked how many ticket plans there are from Nagpur to the terminus. She works it out once and chalks the number on a board at Nagpur. The next passenger who reaches Nagpur by a different route reads the board instead of working it out again.</p>`,
    limit: `<p>The board is right only because the plans from Nagpur do not depend on how the passenger got there; if they did, for example because each passenger has a fixed number of tickets left, the board would need one number per tickets-left value, or it would give wrong answers.</p>`
  },
  how: `<p><b>Lists cannot be shortened, numbers can.</b> A search that must list every answer has to reach every leaf, because the leaves are the output. Questions about one number are different: how many answers, the smallest cost, the longest one, whether any exists. Write the search as a function that returns that number. A count is the sum over the choices, <code>count(s) = Σ count(next)</code>; a best value is the minimum or maximum over them; a yes/no is true if any choice gives true.</p>
<p><b>Spotting repeated states.</b> Write down what a call needs to know to answer for the rest of the problem: its <i>state</i>. In the worked example a passenger travels from station 0 to station n with tickets for listed legs, and the number of ways to finish from a station does not depend on the stations visited before it, so the state is the station alone. The test: list the parameters, drop the path, and ask whether two routes that arrive with the same parameters could still need different answers. If they cannot, and different routes do arrive at the same parameters, the tree repeats whole subtrees. Drawing the first levels shows it: station 3 is reached from station 1 and from station 2 (diagram).</p>
<p><b>Adding the memo.</b> Keep a table indexed by the state. A call handles its base case, then looks in the table: if the answer is there, it returns it at once; otherwise it computes the answer through its recursive calls, stores it and returns it. The "not computed yet" marker must never be a real answer: use −1 for counts, which can be 0, or <code>null</code> in a <code>Long[]</code>. Use an array when the state is one or two small integers, adding an offset to a value that can be negative, and a <code>HashMap</code> with a packed <code>long</code> key or a <code>record</code> key when the states are sparse or large.</p>
<p><b>What it costs.</b> Every state is computed once, and every later call for it returns in O(1), so the time is the number of states times the choices per state. For the line 0 to 30 with tickets of 1, 2 or 3 stops, the plain search makes 117 897 840 calls to count 53 798 080 trips; the memoised one makes 88. The space is the table plus the call stack, which is as deep as the longest chain of states.</p>
<p><b>The key must hold everything the future depends on.</b> Add a rule that a trip may use at most k tickets, and the number of ways from a station now depends on the tickets left. A memo keyed by the station alone stores the answer computed for one budget and hands it to a call with another: the worked example returns 1 instead of 3. The key must be (station, tickets left). The same slip with an index and a running sum, a memo keyed by the index alone, is the first bug below and the commonest memo bug in interviews.</p>
<p><b>When a memo cannot help.</b> If every answer must be listed, the output is exponential and a table of lists saves nothing. If the answer depends on the whole path, as in word search, where the cells already used decide which moves remain, then two calls with the same cell and letter index can need different answers, and a memo on (cell, index) is wrong (try it below); with the used cells in the key, almost no state repeats. And if the states are too many to store, such as sums up to 10⁹, the table does not fit: Go deeper shows meet in the middle for that case.</p>
<p><b>The bridge to DP.</b> A memoised search is top-down dynamic programming. Filling the same table in an order in which every state's dependencies are already filled, here from the last station backwards, is bottom-up DP (M22): the same values and the same running time, with no recursion. Module 22 starts from exactly this step: the state in words, the transition, the base case, the order and where the answer is.</p>`,
  diagrams: [
    {
      id: "memo-tree", title: "The call tree of count(0): repeated states, and what the memo removes",
      alt: "The call tree of count(0) on the line with stations 0 to 6, where each node is labelled with its station. The root, station 0, calls stations 1 and 2. Station 1 calls 2 and 3; that station 2 calls 3 and 4; station 3 calls 5 and 6; station 5 and station 4 each call 6, and every 6 is a base case with one trip. Station 3 appears a second time as a child of station 1, and station 2 a second time as a child of station 0. Those two second occurrences are shaded and labelled memo hit, and everything below them is dashed, labelled never called with the memo. Without the memo the tree has 20 calls, one per node. With the memo the two shaded calls read their answers, 2 trips from station 3 and 3 trips from station 2, the 9 dashed calls disappear, and the search makes 11 calls.",
      svg: memoSvg
    }
  ],
  example: {
    title: "Counting ticket plans on a Rail Saathi line",
    tabs: [
      { label: "RouteTickets.java", file: "practice/examples/m17-l4/RouteTickets.java",
        output: "Line 0..6: 8 trips, 20 calls to list them\n  [0, 1, 2, 3, 5, 6]\n  [0, 1, 2, 3, 6]\n  [0, 1, 2, 4, 6]\n  [0, 1, 3, 5, 6]\n  [0, 1, 3, 6]\n  [0, 2, 3, 5, 6]\n  [0, 2, 3, 6]\n  [0, 2, 4, 6]\ncount: 8 in 20 calls; with the memo: 8 in 11 calls\nLine 0..30 with tickets of 1, 2 or 3 stops: 53798080 ways in 117897840 calls; with the memo in 88 calls\nLine 0..6 with at most 3 tickets: plain 3, memo keyed by station 1, memo keyed by (station, tickets left) 3\n" },
      { label: "ComputeIfAbsent.java", file: "practice/examples/m17-l4/ComputeIfAbsent.java",
        output: "computeIfAbsent: java.util.ConcurrentModificationException\nget, then put:   1346269\n" }
    ],
    note: `<p>Run them with <code>java --source 21 RouteTickets.java</code> and <code>java --source 21 ComputeIfAbsent.java</code>. <code>list</code> is the backtracking search of lesson 17.1; <code>count</code> returns a number instead of building trips, and <code>countMemo</code> adds the table. On the long line the plain count makes about 2.2 calls per trip and the memo makes one call per ticket in the fare table plus one. The last line shows the missing-field bug: the memo keyed by the station alone answers 1, because the first value it stores for a station was computed with fewer tickets left. The second tab is a Java trap: a recursive mapping function inside <code>HashMap.computeIfAbsent</code> changes the map during the call, and the JDK throws <code>ConcurrentModificationException</code>.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Without running anything: the memoised <code>countMemo</code> counts the trips on the line 0 to 30, where station s sells tickets to s + 1, s + 2 and s + 3 (when those stations exist). How many calls does it make in total, the first call included?</p>`,
      answer: "88", accept: ["88", "88 calls"],
      explain: `<p>Each of the stations 0 to 29 is computed once, and a computed station makes one call per ticket it sells: three each for stations 0 to 27, two for station 28 and one for station 29, so 84 + 2 + 1 = 87 calls below the root, plus the root: 88, as <code>RouteTickets.java</code> prints. Every other call is a memo hit or the base case, and both cost O(1).</p>` },
    { type: "choose", q: `<p>A word search calls <code>walk(r, c, k)</code>: can the path continue from cell (r, c) to spell <code>word[k..]</code>? A colleague memoises it with the key (r, c, k). What happens?</p>`,
      options: [
        { t: "It can return false for a word that is there: the answer also depends on which cells the current path has used, and the key leaves that out", ok: true, why: "On the board [[B, A, B], [B, A, A]] the word ABAB exists, but the memo stores a failure found while (0, 1) was in use and replays it later: MemoWordSearch.java prints true for the plain search and false with the memo." },
        { t: "It is correct and much faster, because (r, c, k) is everything the call receives", ok: false, why: "The call also reads the marks on the board, hidden state that the parameters do not show. A memo is only correct if the answer depends on the key alone." },
        { t: "It is correct, but only if the key is a String such as \"r,c,k\"", ok: false, why: "The type of the key changes nothing; the problem is what the key leaves out." }
      ] },
    { type: "fixbug", q: `<p>This memo should count the trips with at most <code>left</code> tickets, but on the line 0..6 with 3 tickets it returns 1 instead of 3. Rewrite the lookup line so that the memo is keyed by the whole state (assume <code>memo</code> is now a <code>long[][]</code> filled with −1, and fix the store line the same way).</p>`,
      code: "static long atMost(int s, int left, long[] memo) {\n    if (s == n) return 1;\n    if (left == 0) return 0;\n    if (memo[s] != -1) return memo[s];\n    long ways = 0;\n    for (int t : legsFrom.get(s)) ways += atMost(t, left - 1, memo);\n    return memo[s] = ways;\n}",
      answer: "if (memo[s][left] != -1) return memo[s][left];",
      accept: ["if (memo[s][left] != -1) return memo[s][left];", "if(memo[s][left]!=-1)return memo[s][left];", "if (memo[s][left] != -1) return memo[s][left]"],
      explain: `<p>The number of ways from s depends on s <i>and</i> on the tickets left, so both index the table: <code>long[n + 1][k + 1]</code>, looked up as <code>memo[s][left]</code> and stored with <code>return memo[s][left] = ways;</code>. <code>RouteTickets.java</code> prints <code>plain 3, memo keyed by station 1, memo keyed by (station, tickets left) 3</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m17-l4/MemoWordSearch.java", run: true, output: "board [[B, A, B], [B, A, A]], word ABAB\n  plain search:            true\n  memo keyed by (r, c, k): false\n" },
    { file: "practice/examples/m17-l4/CoachBalance.java", run: true, output: "excess(B): coaches 4, left 0, right 0, moves 0, returns 3\nexcess(D): coaches 1, left 0, right 0, moves 0, returns 0\nexcess(E): coaches 0, left 0, right 0, moves 0, returns -1\nexcess(C): coaches 0, left 0, right -1, moves 1, returns -2\nexcess(A): coaches 0, left 3, right -2, moves 6, returns 0\nfewestMoves(A) = 6\n" }
  ],
  mistakes: [
    { mistake: `<p>Keying the memo by part of the state, such as the index without the running sum or the station without the tickets left.</p>`, fix: `<p>Before writing the table, list everything the rest of the computation reads. Two calls that agree on the key but differ in a missing field receive each other's answers (P0494#w1; the at-most-k line of the worked example).</p>` },
    { mistake: `<p>Using 0 as "not computed" in a memo of counts.</p>`, fix: `<p>0 is a real count, so every state with no ways is recomputed every time: the answers stay right but the memo stops working exactly where most states are. Fill the table with −1, or use <code>Long[]</code> with <code>null</code>.</p>` },
    { mistake: `<p>Indexing an array memo by a value that can be negative, such as a running sum of + and − choices.</p>`, fix: `<p><code>memo[i][sum]</code> throws <code>ArrayIndexOutOfBoundsException</code> as soon as sum &lt; 0. Shift by the largest possible magnitude, <code>memo[i][sum + total]</code> with <code>2 · total + 1</code> columns, or use a <code>HashMap</code> (P0494#w2).</p>` },
    { mistake: `<p>Writing the memo as <code>map.computeIfAbsent(key, k -&gt; f(...))</code> where <code>f</code> recurses.</p>`, fix: `<p>The recursive calls insert into the map while <code>computeIfAbsent</code> is running, and <code>HashMap</code> throws <code>ConcurrentModificationException</code> (second tab of the example). Look up with <code>get</code>, compute, then <code>put</code>.</p>` },
    { mistake: `<p>Memoising a search that must list all its answers, or one whose calls depend on the path, such as word search.</p>`, fix: `<p>A list of answers cannot be shorter than the answers, and a path-dependent call has no small state to key by. Memoise only when the question asks for a number or a yes/no and the call's answer depends on its key alone.</p>` }
  ],
  production: `<p>Memoisation is caching with a key that captures everything the result depends on, and production caches fail in exactly the way the at-most-k bug does. An HTTP cache keys a response by its URL, and the <code>Vary</code> response header names the request headers that must join the key; leave out one that matters, such as <code>Accept-Language</code>, and one user is served another user's page. Build tools such as Gradle and Bazel reuse a task's output only when a hash of all its declared inputs matches, so an undeclared input produces stale builds. Inside Java services a memo of a pure function is usually a <code>ConcurrentHashMap</code> or a library cache such as Caffeine, with a size limit so that it cannot grow without bound. In Rail Saathi, the fare engine can memoise "the cheapest fare from this station with these passes left", but only if the key also holds the travel date and anything else the fare rules read.</p>`,
  deeper: `<p><b>Meet in the middle.</b> When n is about 40 and the values are too large for a table of sums, split the items into two halves of 20. List all 2²⁰ ≈ 10⁶ subset sums of each half with the take-or-skip search, sort one list, and for each sum s of the other half look for target − s by binary search, or walk both sorted lists with two pointers. That is O(2<sup>n/2</sup> · n) instead of O(2ⁿ): about 2·10⁶ sums and 10⁶ searches instead of 2⁴⁰ ≈ 1.1·10¹² subsets. Closest Subsequence Sum (1755) and CSES 1628 are the standard exercises, and the same split counts subsets with a sum at most X.</p>
<p><b>A set as the state.</b> A permutation search remembers which items are used. When only that set matters, not its order, for example to count the ways of assigning n crews to n trains from a table of allowed pairs, memoise on the set as a bitmask: 2ⁿ states, each trying n items, O(n · 2ⁿ) instead of n!. For n = 20 that is about 2·10⁷ steps against 2.4·10¹⁸ orderings. This is bitmask DP (M23; AtCoder DP Contest O is this exact count).</p>
<p><b>Top-down or bottom-up.</b> The memoised search computes only the states that are reachable from the start, which helps when most of the table is never needed. The bottom-up table (M22) has no recursion limit and no per-call overhead, and it can often keep only the last row or two. Both compute each needed state once, so their running times are of the same order.</p>
<p><b>Cycles.</b> If a state can lead back to itself, for example a walk that may return to a station, memoised recursion never finishes, or reads an entry that is still being computed. Such questions are shortest-path or reachability problems on a graph with cycles (M18 and M20), not memoised searches.</p>`,
  interview: {
    answer: `<p>"My first version is a backtracking search: from the current station I try every ticket that starts there and count the trips that reach the last station, which is exponential in the length of the line. Then I ask what a call really needs to know. Only the current station matters, not the stations visited before it, so every branch that reaches the same station returns the same count. That means I can memoise: a long array indexed by station, filled with minus one, looked up before recursing and filled after. The invariant is that every filled entry holds the exact count for its station, which holds because the answer depends on the station alone. If the problem added a limit of k tickets, the tickets left would have to join the key, because the answer then depends on them as well. The cost becomes states times choices: each station is solved once and tries its own tickets, so it's O(stations plus tickets) instead of exponential, with O(n) space for the table and the stack. If the line were long enough to overflow the stack, I'd fill the same table bottom-up from the last station."</p>`,
    followups: [
      { q: "How do you know your memo key is complete?", a: "I list every value the rest of the computation reads, parameters and fields alike, and check that each one is in the key or is the same for every call. A quick test is a small input where the plain search and the memoised one must agree; a missing field usually shows up there at once." },
      { q: "When would you not memoise a backtracking solution?", a: "When I have to return every answer, because the output is already exponential, or when the answer depends on the whole path, like the used cells in word search, so there's no small state to key by. And if the state space is huge, like sums up to a billion, I'd look for meet in the middle or a different formulation instead." }
    ]
  },
  recall: {
    line: "Memoise when the question is a number or a yes/no, each call depends only on a small state, and states repeat. The key holds everything the future reads. Cost = states × choices. Bottom-up DP fills the same table in dependency order.",
    cards: [
      { front: "When can a backtracking search be memoised?", back: "When the question asks for a number or a yes/no, each call's answer depends only on a small state (not on the path), and the same states are reached by different branches." },
      { front: "What must a memo key contain?", back: "Everything the rest of the computation depends on: the index and the remaining sum, the station and the tickets left. A missing field hands one state's answer to another." },
      { front: "What does a memoised search cost?", back: "Distinct states × choices per state in time; the table plus a call stack as deep as the longest chain of states in space." },
      { front: "Java trap: HashMap.computeIfAbsent with a recursive mapping function?", back: "It throws ConcurrentModificationException, because the recursion inserts into the map during the call. Use get, compute, then put." },
      { front: "Which value marks \"not computed\" in a memo of counts?", back: "−1 (Arrays.fill(memo, −1)), or null in a Long[]; never 0, which is a real count." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Introduction to Dynamic Programming (from recursion to memoisation)", url: "https://cp-algorithms.com/dynamic_programming/intro-to-dp.html" },
    { title: "USACO Guide: Meet In The Middle", url: "https://usaco.guide/gold/meet-in-the-middle" },
    { title: "Java SE 21 API: HashMap.computeIfAbsent", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashMap.html#computeIfAbsent(K,java.util.function.Function)" }
  ],
  quick: [
    { type: "single", q: "A memoised search has states (i, left) with i from 0 to 30 and left from 0 to 500, and each state tries 2 choices. About how much work does it do?",
      options: [
        { t: "About 31 · 501 · 2 ≈ 31 000 steps: states times choices", ok: true, why: "Each of the 15 531 states is computed once, with two calls each; memo hits cost O(1)." },
        { t: "About 2³¹ steps, because each of the 31 indexes has two choices", ok: false, why: "That is the plain search; the memo stops every repeated state from being explored again." },
        { t: "About 31 + 501 steps", ok: false, why: "The states are pairs, so their number is the product, not the sum." }
      ] },
    { type: "short", q: "A memo of counts is a long[] filled before the first call. Which value should it be filled with to mean \"not computed\"?",
      answers: ["-1", "−1", "minus one"], why: "A count can be 0, so 0 cannot mean \"not computed\"; −1 never occurs as a count." },
    { type: "single", q: "Which of these questions can a memo not speed up?",
      options: [
        { t: "List every subset whose sum is the target", ok: true, why: "The output itself can be exponential, so every answer must still be built; a memo saves nothing on the list." },
        { t: "Count the subsets whose sum is the target", ok: false, why: "The count from (index, remaining) is the same whatever came before, so states repeat and the memo applies." },
        { t: "Decide whether some subset has the target sum", ok: false, why: "A yes/no per state (index, remaining) is memoisable in the same way." },
        { t: "Find the fewest items whose sum is the target", ok: false, why: "The best value per state is memoisable: the minimum over the choices." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "The question asks for a number (how many ways, the fewest, the most) or a yes/no, not the list of answers",
      "A backtracking search whose calls depend only on a few small numbers, such as an index and a remaining sum",
      "Drawing the first levels of the call tree shows the same arguments in different branches",
      "n is too large for 2ⁿ (say 40–100), but the extra parameter is small (sums up to about 10⁴)"
    ],
    not: [
      "Not when every answer must be listed: the output is already exponential",
      "Not when a call depends on the whole path, such as the used cells in word search, unless the set is small enough to be a bitmask key",
      "Not when the states are too many to store, such as sums up to 10⁹: split into halves (meet in the middle) or reformulate"
    ]
  },
  idea: "Rewrite the search so that each call returns its answer for a small state, store that answer the first time the state is solved, and reuse it whenever the state comes back.",
  invariant: "// memo[state] is either \"not computed\" or the exact answer for state, and that answer depends on nothing but state",
  correctness: `<p><b>The function is well defined.</b> Write the search as f(state) = combine of f(next) over the choices, with base cases for terminal states. If f(state) depends only on its arguments, which is what "the state holds everything the future depends on" means, then f is a function of the state alone, and every call with the same state must return the same value, whichever route reached it.</p>
<p><b>The memo returns exactly f</b> (induction in the order in which calls finish). Invariant: every filled entry <code>memo[s]</code> equals f(s). At the start nothing is filled. A call for s either returns <code>memo[s]</code>, which equals f(s) by the invariant, or combines its children's results; each child finishes first and returns f(child) by the induction hypothesis, so the value stored is f(s) and the invariant holds again. The calls terminate because every choice moves to a later station, a later index or a smaller remainder, so no state can lead back to itself.</p>
<p><b>Counting is a sum over the first choice.</b> The trips from s split by their first ticket: a trip that starts with the ticket to t is a trip from t with that ticket in front. So ways(s) = Σ ways(t) over the stations t one ticket away, and each trip is counted exactly once, in the term of its first ticket.</p>
<p><b>Why a missing field breaks it.</b> If the answer also depends on a value v that is not in the key, two calls with the same key but different v have different true answers, and whichever finishes first is stored and handed to the other. The invariant <code>memo[s] = f(s)</code> no longer holds, which is exactly the at-most-k bug of the worked example.</p>`,
  cost: `<p><b>States times choices.</b> Every state is computed once, and its computation makes one call per choice; every other call is a memo hit or a base case, O(1). So the time is the number of distinct states times the choices per state. The line 0 to 30: 30 computed states with at most 3 choices each, 88 calls in total. A state (index i ≤ n, remaining r ≤ R) with two choices: O(n · R) time, against O(2ⁿ) for the plain search.</p>
<p><b>Java costs.</b> An array memo costs one read and one write per state, 8 bytes per state for <code>long</code>: <code>long[31][501]</code> is 15 531 states, about 124 KB. A <code>HashMap&lt;Long, Long&gt;</code> memo is O(1) expected per lookup, but it boxes the key and the value, adds a node object per entry and computes a hash per lookup, so use it when the states are sparse, negative or not small integers. <code>Arrays.fill(memo, -1)</code> is O(size) once.</p>
<p><b>Space and depth.</b> The table holds one entry per state. The call stack is as deep as the longest chain of states, n + 1 for the line, and a chain of 10⁵ calls can overflow Java's default thread stack; the bottom-up table of M22 needs no stack.</p>`,
  template: {
    file: "practice/templates/m17-l4.java",
    varies: `<p>What varies between problems: <b>the state</b> (an index, an index and a remainder, a station and a budget, a bitmask of used items), <b>the table</b> (an array for small integers, an array with an offset for negative values, a <code>HashMap</code> with a packed <code>long</code> key for sparse states), <b>the combine step</b> (sum for counts, min or max for best values, OR for yes/no), and <b>the base cases</b> (reaching the end, running out of budget, an exact remainder of 0).</p>`
  },
  trace: {
    widget: "recursion", engine: "climb",
    input: { n: 5, memo: true },
    intro: `<p>This is the Climbing Stairs recursion of lesson 4.2, <code>ways(i) = ways(i - 1) + ways(i - 2)</code>, now with the memo on from the start. Before each step, predict whether the call ends in a base case, in the memo, or by adding its two children's answers, and which slot of <code>memo</code> is written when. Notice the order in which the slots fill, 3, then 4, then 5: the same order a bottom-up loop would use.</p>`,
    second: { input: { n: 6, memo: true }, columns: ["memo", "returns"],
      intro: `<p>Now fill the table for <code>climbStairs(6)</code> with the memo on, on paper: one row each time a call returns, with the memo array at that moment and the value returned (write the array as <code>[0, 0, 0, 3, 0, 0, 0]</code>). You should find two returns that come straight from the memo.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Complete the memoised count of trips",
    code: "// memo has one slot per station, filled with -1 before the first call\nstatic long trips(int s, long[] memo) {\n    if (s == n) return [[1]];\n    if (memo[s] != [[2]]) return memo[s];\n    long ways = 0;\n    for (int t : legsFrom.get(s)) ways += trips(t, memo);\n    [[3]];\n    return ways;\n}",
    blanks: [
      { answer: "1", options: ["1", "0", "s"], why: "Standing at the last station is one complete trip: the empty rest of the journey. Returning 0 makes every count 0." },
      { answer: "-1", options: ["-1", "0", "null"], why: "The table was filled with -1, and a count can be 0, so 0 cannot mean \"not computed\"; a long can never be null." },
      { answer: "memo[s] = ways", options: ["memo[s] = ways", "memo[s] += ways", "memo[t] = ways"], why: "Store this state's answer before returning. += adds to the -1 marker, and memo[t] files the answer under the wrong state." }
    ]
  },
  ladder: {
    warmup: ["P0070"],
    core: ["P0494", "P0139"],
    stretch: ["P0416", "P1755"],
    disguised: ["P0091"],
    deeper: [
      { title: "CSES 1628 Meet in the Middle", url: "https://cses.fi/problemset/task/1628" },
      { title: "CSES 1653 Elevator Rides", url: "https://cses.fi/problemset/task/1653" },
      { title: "AtCoder Educational DP Contest O: Matching", url: "https://atcoder.jp/contests/dp/tasks/dp_o" }
    ]
  },
  bugs: [{ ref: "P0494#w1" }, { ref: "P0494#w2" }, { ref: "P0494#w4" }],
  whatIf: [
    { q: "What if every assignment of + and − that hits the target must be listed, not counted?", a: "The output can be exponential, so the memo cannot shorten it. Use plain backtracking and accept O(n · 2ⁿ), the size of the answer." },
    { q: "What if n is 40 and the values go up to 10⁹?", a: "The states (index, sum) are far too many to store. Split the items into two halves of 20, list the 2²⁰ sums of each, sort one list and match the other with binary search or two pointers: O(2^(n/2) · n), meet in the middle." },
    { q: "What if the line has 10⁶ stations?", a: "The memoised recursion would go 10⁶ calls deep and overflow the stack. Fill the same table bottom-up from the last station backwards (M22): the same O(states × choices), no recursion." },
    { q: "What if trips may go back to an earlier station?", a: "A state can then lead back to itself, the recursion never finishes, and the count of walks can be infinite. Bound the walk, for example with the tickets left in the state, or treat it as a graph problem (M18, M20)." }
  ],
  contrast: {
    pattern: "dp-1d",
    text: `<p><b>Backtracking or DP?</b> Ask two questions. Does the answer list things, or is it one number or a yes/no? And does a partial answer's future depend only on a small state, or on the whole path? "Return all combinations" or "find a path that uses each cell once" stays backtracking: the output or the state is the path itself. "How many ways", "the fewest", "is it possible", with a state such as (index, remaining) whose values repeat across branches, is DP: memoise the search, or fill the table bottom-up. Target Sum (494) sits exactly on the line, a two-choice search whose state turns out to be small.</p>`
  }
};
