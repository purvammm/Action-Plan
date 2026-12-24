// Lesson 18.5 · BFS over states. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m18-l5/.
const ROOM = { 0: [40, 70], 1: [130, 70], 2: [220, 70], 3: [130, 150], 4: [220, 150] };
const room = i => `<circle class="c-box" cx="${ROOM[i][0]}" cy="${ROOM[i][1]}" r="18"/><text class="t t-b" x="${ROOM[i][0]}" y="${ROOM[i][1] + 5}" text-anchor="middle">${i}</text>`;
const ST = (x, y, id, label, cls) => `<rect class="${cls}" x="${x - 30}" y="${y - 18}" width="60" height="36" rx="8"/><text class="t" x="${x}" y="${y - 1}" text-anchor="middle">${id}</text><text class="t-s" x="${x}" y="${y + 13}" text-anchor="middle">${label}</text>`;

export default {
  id: "m18-l5",
  minutes: 60,
  label: "High priority",
  prereqs: ["m18-l3", "m02-l2", "m02-l5"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Sometimes "where am I?" does not describe your situation. You may be holding a key, have one obstacle removal left, or have used two of your three trains. Two visits to the same place with different things in your pocket are different situations, with different futures. So the search runs over states, a place plus that extra information, and it remembers which states it has seen, not which places.</p>`,
  analogy: {
    text: `<p>A Rail Saathi passenger who needs a permit for a restricted line. Arriving at Bandel without the permit and arriving at Bandel with it are two different situations: only the second lets her continue past Burdwan. A ticket inspector who wrote down only "she has been to Bandel" would send her away the second time, and she would never reach Durgapur.</p>`,
    limit: `<p>The passenger carries one permit, but a state can carry much more, a set of six keys or a remaining budget of a thousand, and the number of states is the number of places times the number of possible extras, which can be far too many to search.</p>`
  },
  how: `<p><b>A state is a place plus what you carry.</b> Put into the state exactly the information that changes which moves are allowed next, or whether you have arrived, and nothing else. Then the problem is an ordinary BFS on the graph whose vertices are states and whose edges are single moves (first diagram). Before coding, multiply the dimensions and compare the product with the constraints (lesson 3.2):</p>
<table>
<thead><tr><th>Problem</th><th>State</th><th>Number of states</th></tr></thead>
<tbody>
<tr><td>Word Ladder (127)</td><td>a word in the list</td><td>N ≤ 5 000</td></tr>
<tr><td>Open the Lock (752)</td><td>a combination of four wheels</td><td>10⁴</td></tr>
<tr><td>Shortest Path to Get All Keys (864)</td><td>(cell, set of keys held)</td><td>R·C·2<sup>K</sup> ≤ 30·30·64 = 57 600</td></tr>
<tr><td>Obstacles Elimination (1293)</td><td>(cell, removals left)</td><td>R·C·(k + 1), fewer with dominance</td></tr>
<tr><td>Cheapest Flights Within K Stops (787)</td><td>(city, flights used)</td><td>n·(k + 2) ≤ 100·101</td></tr>
</tbody>
</table>
<p><b>Why the visited set must include the extra information.</b> Two states with the same place but different extras have different futures: with the key, a door opens; with a removal left, a wall can be crossed; with a flight left, the journey can continue. Marking by place alone merges them, and whichever arrives first blocks the other, even when the second is the only one that can finish. <code>PermitRoutes.java</code> shows it: marking stations, the search reaches Bandel and Burdwan without the permit, collects the permit at Naihati, and then finds Bandel already marked, so Durgapur is "unreachable"; marking (station, permit) states, it returns to Bandel and Burdwan with the permit and arrives in 5 trains. The same bug with costs is a Dijkstra search that finalises each city once (P0787#w2): the cheapest arrival may have used up all the allowed flights, and the dearer arrival with flights left is thrown away.</p>
<p><b>Implicit neighbours.</b> States are usually generated, not stored. A word's neighbours are its L × 25 one-letter changes, each looked up in a <code>HashSet</code> of allowed words; comparing the word with every word in the list instead costs N per word, and N² overall (P0127#w1). <code>OneLetter.java</code> counts both on 5 000 four-letter words: 12 497 500 pairwise comparisons against 500 000 lookups, and both find the same 44 926 edges. A <code>List</code> makes each lookup a scan of up to N words (P0127#w2). Mark a state when it is generated, as in every BFS, or a state waiting in the queue is generated again by every state of its layer (P0127#w3). And count what the question counts: Word Ladder asks for the number of <i>words</i> in the sequence, one more than the number of changes (P0127#w4).</p>
<p><b>Encoding states.</b> For array marks, pack a state into one <code>int</code>: a cell and a mask of K keys become <code>(cell &lt;&lt; K) | mask</code>, that is <code>cell * 2^K + mask</code>; multiplying by K instead of 2<sup>K</sup> makes different states share an id (the fix-the-bug task). A <code>boolean[rows][cols][1 &lt;&lt; K]</code> says the same thing more readably. A <code>record State(int r, int c, int mask)</code> in a <code>HashSet</code> is the clearest of all and works when the dimensions are not small integers, at the cost of an object and a hash per state (lesson 2.5).</p>
<p><b>A limit on the number of moves, with costs.</b> "Cheapest with at most k stops" is a state space with a "flights used" dimension. Process it one flight at a time: round r keeps, for every city, the cheapest cost using at most r flights, computed only from round r − 1 (second diagram). Reading the previous round from a copy is what keeps the rounds apart; updating in place lets one round chain several flights, and in <code>ChangeLimit.java</code> round 1 alone chains three trains (P0787#w1). This is the Bellman–Ford algorithm stopped after k + 1 rounds, which M20 studies in full.</p>
<p><b>Dominance.</b> When the extra information is a budget that is better when larger (removals left, fuel), you need not keep every (cell, budget) pair: remember the best budget with which each cell has been reached, and skip any later arrival that is not better. Because BFS reaches cells in order of moves, a later arrival with no more budget can never do better. In Shortest Path in a Grid with Obstacles Elimination (1293) a cell is queued again only when it is reached with strictly more removals left, so the search usually explores far fewer than the R·C·(k + 1) states of the full product.</p>`,
  diagrams: [
    {
      id: "two-layers", title: "One room, two states: the key splits the graph into two layers",
      alt: "Left: five rooms with corridors 0–1, 1–2, 1–3 and a locked door 2–4; the key lies in room 3. Right: the state graph of the visualiser trace. The top layer holds the states without the key, 0, 1 and 2, the rooms you can enter without it. The bottom layer holds the states with the key, 5 to 9, which is room number plus 5. The only edge from the top layer to the bottom one is 1 to 8: walking from room 1 into room 3 picks up the key. With the key, room 1 is state 6, a new state although room 1 was visited before, and only from the key layer does the door 2 to 4 open, as the edge 7 to 9.",
      svg: `<svg viewBox="0 0 640 316" xmlns="http://www.w3.org/2000/svg">
<path class="ln" d="M 40 70 L 220 70"/><path class="ln" d="M 130 70 L 130 150"/><path class="ln-dash" d="M 220 70 L 220 150"/>
${[0, 1, 2, 3, 4].map(room).join("")}
<text class="t-s" x="100" y="196">key in room 3</text><text class="t-s" x="236" y="114">locked</text>
<text class="t-s" x="40" y="230">a vertex of the search is</text><text class="t-s" x="40" y="248">(room, holding the key?)</text>
<text class="t-s" x="40" y="266">id = room + 5 × key</text>
<text class="t t-b" x="300" y="30">no key</text>
${ST(360, 70, 0, "room 0", "c-box")}${ST(450, 70, 1, "room 1", "c-box")}${ST(540, 70, 2, "room 2", "c-box")}
<path class="ln" d="M 390 70 L 420 70"/><path class="ln" d="M 480 70 L 510 70"/>
<text class="t t-b" x="300" y="150">key</text>
${ST(360, 200, 5, "room 0", "c-hl")}${ST(450, 200, 6, "room 1", "c-hl")}${ST(540, 200, 7, "room 2", "c-hl")}${ST(450, 268, 8, "room 3", "c-hl")}${ST(600, 268, 9, "room 4", "c-alt")}
<path class="ln" d="M 390 200 L 420 200"/><path class="ln" d="M 480 200 L 510 200"/><path class="ln" d="M 450 218 L 450 250"/><path class="ln" d="M 560 218 L 590 250"/>
<path class="ar" d="M 470 88 C 520 130 500 220 480 255"/>
<text class="t-s" x="20" y="306">The curved arrow 1 to 8, walking into room 3, is the only move between layers.</text>
</svg>`
    },
    {
      id: "rounds", title: "At most two trains: one round per train, each built from the previous round",
      alt: "Four stations: Chennai, Katpadi, Jolarpettai and Bengaluru, with fares Chennai to Katpadi 100, Chennai to Jolarpettai 500, Katpadi to Jolarpettai 100 and Jolarpettai to Bengaluru 100. A table of rounds: after round 0, Chennai 0 and the rest unreachable; after round 1, with at most one train, Chennai 0, Katpadi 100, Jolarpettai 500, Bengaluru unreachable; after round 2, with at most two trains, Chennai 0, Katpadi 100, Jolarpettai 200, Bengaluru 600, because Bengaluru is priced from Jolarpettai's round-1 fare of 500. The cheaper 300 route needs three trains.",
      svg: `<svg viewBox="0 0 620 230" xmlns="http://www.w3.org/2000/svg">
<rect class="c-box" x="20" y="20" width="110" height="34" rx="8"/><text class="t" x="75" y="42" text-anchor="middle">Chennai</text>
<rect class="c-box" x="190" y="20" width="110" height="34" rx="8"/><text class="t" x="245" y="42" text-anchor="middle">Katpadi</text>
<rect class="c-box" x="360" y="20" width="120" height="34" rx="8"/><text class="t" x="420" y="42" text-anchor="middle">Jolarpettai</text>
<rect class="c-box" x="510" y="20" width="100" height="34" rx="8"/><text class="t" x="560" y="42" text-anchor="middle">Bengaluru</text>
<path class="ar" d="M 130 37 L 188 37"/><text class="t-s" x="159" y="72" text-anchor="middle">100</text>
<path class="ar" d="M 300 37 L 358 37"/><text class="t-s" x="329" y="72" text-anchor="middle">100</text>
<path class="ar" d="M 480 37 L 508 37"/><text class="t-s" x="494" y="72" text-anchor="middle">100</text>
<path class="ar-muted" d="M 75 56 C 150 100 330 100 418 58"/><text class="t-s" x="246" y="104" text-anchor="middle">500</text>
<text class="t t-b" x="20" y="140">round</text><text class="t t-b" x="110" y="140">Chennai</text><text class="t t-b" x="220" y="140">Katpadi</text><text class="t t-b" x="330" y="140">Jolarpettai</text><text class="t t-b" x="470" y="140">Bengaluru</text>
<text class="t" x="20" y="166">0</text><text class="t" x="110" y="166">0</text><text class="t" x="220" y="166">-</text><text class="t" x="330" y="166">-</text><text class="t" x="470" y="166">-</text>
<text class="t" x="20" y="190">1</text><text class="t" x="110" y="190">0</text><text class="t" x="220" y="190">100</text><text class="t" x="330" y="190">500</text><text class="t" x="470" y="190">-</text>
<text class="t" x="20" y="214">2</text><text class="t" x="110" y="214">0</text><text class="t" x="220" y="214">100</text><text class="t" x="330" y="214">200</text><text class="t t-b" x="470" y="214">600 (from 500)</text>
</svg>`
    }
  ],
  example: {
    title: "A permit that changes the route, a limit on trains, and the cost of finding neighbours",
    tabs: [
      { label: "PermitRoutes.java", file: "practice/examples/m18-l5/PermitRoutes.java",
        output: "visited per station: Durgapur dist = -1\nvisited per state:   5 trains, Howrah -> Bandel -> Naihati+ -> Bandel+ -> Burdwan+ -> Durgapur+\n(+ = holding the permit; 8 of 10 states polled)\n" },
      { label: "ChangeLimit.java", file: "practice/examples/m18-l5/ChangeLimit.java",
        output: "at most 2 trains, one done flag per station: -1\nat most 2 trains, rounds with a copy:        [0, 100, 200, 600] -> Bengaluru 600\nat most 2 trains, rounds in place:           [0, 100, 200, 300] (round 1 alone chained three trains)\nany number of trains:                        [0, 100, 200, 300] -> Bengaluru 300\n" },
      { label: "OneLetter.java", file: "practice/examples/m18-l5/OneLetter.java",
        output: "5000 words of 4 letters\nevery pair:        12497500 comparisons, 44926 edges\none-letter changes: 500000 lookups, 44926 edges (each found from both ends)\n" }
    ],
    note: `<p>Run them with <code>java --source 21 PermitRoutes.java</code>, <code>java --source 21 ChangeLimit.java</code> and <code>java --source 21 OneLetter.java</code>. In the first, a state is <code>station + 5 × permit</code>, so every station exists twice; the route visits Bandel twice, once in each state, which a per-station mark forbids. Two of the ten states never appear: nobody stands at Naihati without the permit, because arriving there issues it, and Durgapur without it is behind the restricted line. In the second, the search with one flag per station finalises Jolarpettai at ₹200 after two trains and cannot go on, while the rounds keep Jolarpettai's one-train fare of ₹500 in round 1 and price Bengaluru from it in round 2. The in-place version gets ₹300, which needs three trains. The third program finds the edges of a word graph twice: the counts are what make Word Ladder's neighbour search fast or slow.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>A 20 × 20 grid holds 3 different keys, and the state of a search is (cell, set of keys held). How many states can there be at most?</p>`,
      answer: "3200", accept: ["3200", "3 200", "3,200", "20*20*8", "400*8"],
      explain: `<p>400 cells times 2³ = 8 possible key sets: 3 200 states, each with at most 4 moves, so a BFS does at most about 12 800 neighbour checks. With 6 keys it would be 400 × 64 = 25 600 states, still small; with 20 keys, 400 × 2²⁰ ≈ 4·10⁸, too many for a plain BFS.</p>` },
    { type: "choose", q: `<p>Fewest moves from the top-left to the bottom-right of a grid where you may remove at most k obstacles. What must the visited structure record?</p>`,
      options: [
        { t: "For each cell, the largest number of removals left with which it has been reached (or a mark per (cell, removals left))", ok: true, why: "Removals left change what you can do next, so they belong to the state; keeping only the best budget per cell is safe because BFS reaches cells in order of moves." },
        { t: "One visited flag per cell", ok: false, why: "The first arrival may have spent its removals, and a later arrival with removals left, the only one that can cross the next wall, would be skipped." },
        { t: "The whole path taken so far", ok: false, why: "Correct but the number of paths is exponential; the future depends only on the cell and the removals left." },
        { t: "Nothing: the BFS layers already prevent repeats", ok: false, why: "Without marks, states are generated again and again from every neighbour; the queue grows exponentially." }
      ] },
    { type: "fixbug", q: `<p>A search over (cell, mask of K keys held) stores its marks in <code>boolean[] seen = new boolean[cells &lt;&lt; K]</code> and computes the index below. With 4 cells and K = 3 keys, the 32 states get only 17 different indices. Fix the line.</p>`,
      code: "int id = cell * K + mask;",
      answer: "int id = (cell << K) | mask;",
      accept: ["int id = (cell << K) | mask;", "int id = cell * (1 << K) + mask;", "(cell << K) | mask", "cell * (1 << K) + mask", "int id = (cell << K) + mask;"],
      explain: `<p>The mask takes 2<sup>K</sup> values, 0 to 7 here, so each cell needs 2<sup>K</sup> consecutive indices: <code>cell * 2^K + mask</code>, which is <code>(cell &lt;&lt; K) | mask</code>. With <code>cell * K</code>, cell 1 with mask 0 and cell 0 with mask 3 both become 3, so marking one state marks another. <code>EncodeBug.java</code> prints <code>32 states; cell * K + mask gives 17 ids, cell * 2^K + mask gives 32</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m18-l5/EncodeBug.java", run: true, output: "32 states; cell * K + mask gives 17 ids, cell * 2^K + mask gives 32\n" }
  ],
  mistakes: [
    { mistake: `<p>Marking positions instead of states.</p>`,
      fix: `<p>The first arrival at a place blocks every later arrival, including the one with the key, the permit or the flight that is needed to finish: Durgapur becomes unreachable in <code>PermitRoutes.java</code>, and Cheapest Flights returns −1 instead of 6 (P0787#w2). Index the marks by the whole state.</p>` },
    { mistake: `<p>Marking a state when it is polled instead of when it is generated.</p>`,
      fix: `<p>A state waiting in the queue is generated again by every state of its layer, and each copy generates its own neighbours again: about 10⁷ queue entries on a 1 024-word Word Ladder input (P0127#w3). Mark, or remove from the unused set, at the moment of generation.</p>` },
    { mistake: `<p>Looking candidate states up in a <code>List</code>, or comparing a state with every other state to find its neighbours.</p>`,
      fix: `<p><code>List.contains</code> and <code>remove(Object)</code> scan the list, so each lookup costs N (P0127#w2), and pairwise comparison costs N² in all (P0127#w1). Generate the small moves of a state and look them up in a <code>HashSet</code>: 500 000 lookups instead of 12 497 500 comparisons in <code>OneLetter.java</code>.</p>` },
    { mistake: `<p>Counting the moves when the problem counts the states on the path, or the other way round.</p>`,
      fix: `<p>Word Ladder counts words, so a sequence with k changes has length k + 1 (P0127#w4); Cheapest Flights counts stops, so k stops allow k + 1 flights (P0787#w3). Write the conversion as a comment before the loop.</p>` },
    { mistake: `<p>Putting more into the state than the future depends on.</p>`,
      fix: `<p>The path so far, the time of day when it does not matter, or keys that are never needed multiply the number of states for nothing. Ask of every component: does it change which moves are allowed or whether I have arrived? If not, drop it.</p>` }
  ],
  production: `<p>Searching over states rather than places is how real planners handle constraints. Public-transport journey planners limit transfers by working in rounds: the RAPTOR algorithm computes, in round k, the earliest arrival at every stop using at most k trips, which is this lesson's (place, trips used) state, and OpenTripPlanner 2, an open-source trip planner, uses a multi-criteria range-RAPTOR for its transit search. Vehicle and robot planners search over (position, heading) or (position, charge left), because a car facing north and a car facing south at the same junction have different next moves. Explicit-state model checkers verify a protocol by exploring every reachable combination of its variables, and exploring breadth-first means the first violation found comes with a shortest sequence of steps that leads to it. In Rail Saathi, "fewest changes" is a search over (station, current line), because staying on a line is free and changing is not, and "cheapest fare with at most two changes" is the rounds of this lesson; the M20 practice problems build on both.</p>`,
  deeper: `<p><b>Bidirectional search for Word Ladder.</b> Search from both the begin word and the end word, always expanding the smaller frontier, and stop when a generated word is in the other frontier. With b neighbours per word and an answer of d steps, that explores about 2·b<sup>d/2</sup> words instead of b<sup>d</sup>.</p>
<p><b>Too many keys.</b> When K grows to 15 or 20, R·C·2<sup>K</sup> is too large. Usually only a few cells matter: the start and the keys. Run one BFS from each of them to get the distances between them, then solve a travelling-salesman-style bitmask DP over (set of keys, current key) with O(2<sup>K</sup>·K²) work (M23).</p>
<p><b>Costs on moves.</b> If moves have different positive costs, replace the queue with a priority queue: Dijkstra over states, with one best cost per state, O(S log S + M log S) for S states and M moves (M20). If the costs are only 0 and 1, a deque suffices (0-1 BFS). The state design does not change; only the order of processing does.</p>
<p><b>Heuristic search.</b> A* adds to each state's cost a lower bound on the remaining cost (for grids, the Manhattan distance to the goal) and processes states in order of the sum. With a lower bound that never overestimates, the first time the goal is polled its cost is optimal, and far fewer states are expanded. Puzzle solvers (the 8-puzzle, 773 Sliding Puzzle) use it.</p>
<p><b>When the extra information is time.</b> Timetables and traffic lights make a move available only at certain times. If the pattern repeats every P minutes, the state (place, time mod P) is finite and BFS or Dijkstra over it works; if waiting is allowed, add a "wait one minute" move.</p>`,
  interview: {
    answer: `<p>"My first question is what the search has to remember besides the position. Here, picking up a key changes which doors I can pass, so two visits to the same cell with different keys are different situations. I'd make the state the cell plus a bitmask of keys held, and the answer is a BFS over those states, since every move costs one. With a 30 by 30 grid and at most six keys that's 900 times 64, about 57 600 states, which is small. I'd mark visits per state, a boolean array indexed by cell times 64 plus mask, because marking only the cell would block the second visit with the key, which is often the only one that can finish. From each state I try four moves; a wall is skipped, a door is skipped unless its key's bit is set, and stepping on a key sets its bit. I mark the new state when I generate it and stop when the mask holds every key. The invariant is the usual BFS one: states leave the queue in order of moves, so the first time I see a full mask, that's the fewest moves. Time and space are O(rows times cols times 2 to the K)."</p>`,
    followups: [
      { q: "What would you do if there were 20 keys?", a: "2 to the 20 masks times the cells is too many states. I'd BFS from the start and from each key to get the distances between them, then run a bitmask DP over (keys collected, last key), which is about 2 to the 20 times 400 steps, and only over the cells that matter." },
      { q: "How do you know which information belongs in the state?", a: "I ask of each piece whether it changes the moves allowed next or whether I've arrived. Keys, remaining budget and moves used do; the path taken so far usually doesn't, and including it would make the state space exponential." }
    ]
  },
  recall: {
    line: "State = place + whatever changes the next moves (keys, budget, moves used); BFS over states, marked per state when generated; multiply the dimensions first; with costs and a move limit, rounds that read a copy.",
    cards: [
      { front: "Which cue points to BFS over expanded states?", back: "Fewest moves where something carried along the path changes what you may do next: keys and doors, k obstacle removals, at most k stops, a permit, a direction you face, time modulo a period." },
      { front: "Invariant of BFS over states?", back: "The queue holds states in nondecreasing number of moves; a state (place plus extras) is marked when first generated, so its first distance is the fewest moves to that exact state." },
      { front: "Cost of BFS over (cell, keys) on an R × C grid with K keys?", back: "O(R·C·2^K) states with 4 moves each, so O(R·C·2^K) time and space; 30·30·64 = 57 600 states for K = 6." },
      { front: "Java pitfall when encoding states as ints?", back: "Multiply the cell by 2^K, not K: (cell << K) | mask. Use a HashSet<String> (not a List) for allowed words, and a record as a key only when the dimensions are not small ints." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Breadth-first search (shortest paths and state spaces)", url: "https://cp-algorithms.com/graph/breadth-first-search.html" },
    { title: "Java SE 21 API: HashSet", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashSet.html" },
    { title: "OpenTripPlanner: OTP1 and OTP2 compared (range-RAPTOR transit search)", url: "https://docs.opentripplanner.org/en/latest/Version-Comparison/" }
  ],
  quick: [
    { type: "single", q: "Two arrivals at the same cell: one holds keys {a}, the other holds {a, b}. What should a BFS over states do with the second?",
      options: [
        { t: "Treat it as a new state and queue it if (cell, {a, b}) has not been seen", ok: true, why: "With key b, doors open that {a} cannot open, so its future is different; the mark is per (cell, mask)." },
        { t: "Skip it, because the cell has been visited", ok: false, why: "That is marking by position: the arrival that can open door B is thrown away." },
        { t: "Replace the first state in the queue with it", ok: false, why: "Both states are valid and may lead to different goals; BFS keeps both." }
      ] },
    { type: "short", q: "With 10 cities and at most k = 3 stops, how many (city, flights used) states are there, counting flights used from 0 to k + 1?",
      answers: ["50", "fifty", "10*5", "10 x 5"], why: "k stops allow k + 1 = 4 flights, so flights used runs from 0 to 4: 5 values for each of 10 cities, 50 states." },
    { type: "match", q: "Match each problem with the extra information its state needs.",
      pairs: [
        ["Shortest Path to Get All Keys (864)", "a bitmask of keys held"],
        ["Obstacles Elimination (1293)", "removals left"],
        ["Cheapest Flights Within K Stops (787)", "flights used"],
        ["Word Ladder (127)", "nothing: the word is the state"]
      ],
      why: "Each extra changes which moves are allowed next; Word Ladder's moves depend only on the current word, so its state is the word alone." }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Fewest moves where you collect or carry something that changes the allowed moves: keys, a permit, a pass",
      "\"At most k\" stops, removals, changes or wildcards along the path",
      "Each move changes a configuration slightly (a word, a lock, a puzzle board) and some configurations are forbidden",
      "The same place can be worth visiting twice because something about you has changed"
    ],
    not: [
      "Not when the moves depend only on the position: plain BFS (lesson 18.3); extra state only multiplies the work",
      "Not when moves have different costs: Dijkstra over states (M20), or 0-1 BFS for costs 0 and 1",
      "Not when the extra information has 2^20 or more values: compress to the important cells and use bitmask DP (M23)"
    ]
  },
  idea: "Make the search vertex a place plus exactly the extra information that changes the next moves, and run BFS over those states with a visited mark per state.",
  invariant: "// states leave the queue in nondecreasing moves; a state (place + extras) is marked when first generated",
  correctness: `<p><b>BFS over states is BFS on a graph.</b> Define the state graph: one vertex per state (place, extras), and an edge s → t when one move takes you from situation s to situation t (picking up a key, spending a removal, using a flight). A sequence of moves in the puzzle is exactly a path in this graph, and its number of moves is the path's length. So the fewest moves to reach a goal is the shortest distance in the state graph to any goal state, and lesson 18.3's proof applies unchanged: the queue stays sorted, each state's first distance is final, and the first goal state polled is a nearest one.</p>
<p><b>Why marks must be per state.</b> The proof needs every vertex of the state graph to be discovered; a mark per place merges the vertices (p, x) and (p, y). Suppose (p, x) is discovered first and (p, y) is the only state from which a goal can be reached. Marking p then discards (p, y), so the search can report no path although one exists: <code>PermitRoutes.java</code> and P0787#w2 are concrete cases.</p>
<p><b>Dominance.</b> If budget b ≥ b' at the same place means every move sequence possible from (p, b') is also possible from (p, b), then a state reached later (no fewer moves, in BFS order) with no larger budget can be discarded: any solution through it can be replayed from the earlier state with at most the same number of moves.</p>
<p><b>Rounds for "at most k moves" with costs</b> (induction on rounds). After round r, <code>cost[v]</code> is the cheapest cost to v using at most r edges: true for r = 0; round r + 1 reads only round r's array, so each new value is round r's cost of some u plus one edge u → v, a route of at most r + 1 edges, and the cheapest such route ends with some edge u → v whose prefix is priced in round r. Updating in place breaks the "reads only round r" step.</p>`,
  cost: `<p><b>States and moves.</b> With S states and at most m moves out of each, BFS is O(S·m) time and O(S) space for the marks and the queue. Keys: S = R·C·2<sup>K</sup>, m = 4, so 57 600 states and about 2.3·10⁵ move checks for 30 × 30 and K = 6; a <code>boolean[]</code> of S entries is 57 KB. Word Ladder: S = N words, and each word generates L × 25 candidates, each built in O(L) and hashed in O(L) by <code>HashSet.contains</code>, so O(N·25·L²) ≈ 5 000 × 25 × 100 = 1.25·10⁷ character operations for L = 10, against O(N²·L) = 2.5·10⁸ for pairwise comparison. <b>Rounds:</b> k + 1 rounds, each copying an array of n in O(n) and scanning E edges in O(E): O(k·(n + E)). <b>Encodings:</b> an <code>int</code> id and a <code>boolean[]</code> cost a few bytes per state; a <code>record</code> in a <code>HashSet</code> costs an object (about 24 bytes) plus a map entry (about 32 bytes more) and a hash per lookup, still O(1) expected.</p>`,
  template: {
    file: "practice/templates/m18-l5.java",
    varies: `<p>What varies: <b>the extras in the state</b> (a key mask, a budget, moves used, a direction, time mod P), <b>how states are encoded</b> (an <code>int</code> id, a multi-dimensional <code>boolean</code> array, a <code>record</code> in a <code>HashSet</code>), <b>how moves are generated</b> (four grid steps, one-letter changes, wheel turns, flights), <b>the goal test</b>, and whether <b>dominance</b> lets you keep one best value per place. With costs and a move limit, the queue becomes rounds over a copied array.</p>`
  },
  trace: {
    widget: "graph", engine: "bfs",
    input: { n: 10, edges: [[0, 1], [1, 0], [1, 2], [2, 1], [1, 8], [8, 6], [6, 5], [5, 6], [6, 7], [7, 6], [6, 8], [7, 9], [9, 7]], directed: true, source: 0 },
    intro: `<p>This is the state graph of the first diagram, so every vertex is a state: vertex = room + 5 × key, where key is 1 once you hold the key from room 3. Vertices 0 to 4 are rooms 0 to 4 without the key, 5 to 9 the same rooms with it; the edges are directed because a key, once picked up, is kept. Vertex 3 never appears (entering room 3 gives you the key) and vertex 4 is behind the locked door. Run BFS from 0 and predict every step. The moment to watch: when state 8 (room 3, with the key) looks at state 6 (room 1, with the key). Room 1 was visited long ago, as state 1; is state 6 new? The answer at the end, dist[9], is the fewest moves to stand in room 4.</p>`,
    second: { input: { n: 8, edges: [[0, 1], [1, 0], [0, 6], [6, 4], [4, 6], [4, 5], [5, 4], [5, 7], [7, 5]], directed: true, source: 0 }, columns: ["u", "queue", "dist"],
      intro: `<p>A second state graph, for four stations: vertex = station + 4 × permit. The permit is issued at station 2, so arriving there leads to state 6, and the line from station 1 to station 3 is open only with the permit (5 → 7). Run BFS from 0 by hand, each vertex trying its edges in the order listed. Write a row each time a vertex is polled and each time it discovers a new state: the vertex u, the queue front first, and <code>dist</code> (−1 for undiscovered). Then read off the fewest trains to reach station 3.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks: one move of the keys-and-doors search",
    code: "int masks = [[1]];\nboolean[][][] seen = new boolean[rows][cols][masks];\n// ... inside the loop, for the state s = {r, c, mask, moves} and one direction d:\nint nr = s[0] + d[0], nc = s[1] + d[1], mask = s[2];\nif (nr < 0 || nr >= rows || nc < 0 || nc >= cols || grid[nr].charAt(nc) == '#') continue;\nchar ch = grid[nr].charAt(nc);\nif (ch >= 'A' && ch <= 'F' && [[2]]) continue;\nif (ch >= 'a' && ch <= 'f') mask = [[3]];\nif ([[4]]) continue;\nseen[nr][nc][mask] = true;\nqueue.offer(new int[]{nr, nc, mask, s[3] + 1});",
    blanks: [
      { answer: "1 << keys", options: ["1 << keys", "keys", "keys + 1"], why: "A mask of K keys takes 2^K values, 0 to 2^K − 1. With only K or K + 1 slots, masks such as 0b111 are out of range." },
      { answer: "(mask & (1 << (ch - 'A'))) == 0", options: ["(mask & (1 << (ch - 'A'))) == 0", "(mask & (1 << (ch - 'A'))) != 0", "mask == 0"], why: "A door blocks you exactly when its key's bit is not set. != 0 blocks the doors you can open, and mask == 0 lets any key open every door." },
      { answer: "mask | (1 << (ch - 'a'))", options: ["mask | (1 << (ch - 'a'))", "mask + (1 << (ch - 'a'))", "1 << (ch - 'a')"], why: "OR sets the bit whether or not it was already set. Adding 1 << i to a mask that already has bit i carries into the next bit, and replacing the mask forgets the keys already held." },
      { answer: "seen[nr][nc][mask]", options: ["seen[nr][nc][mask]", "seen[nr][nc][s[2]]", "seen[nr][nc][0]"], why: "The new state includes the mask after any pickup; checking the old mask, or ignoring the mask, is marking by position again." }
    ]
  },
  ladder: {
    warmup: ["P0752"],
    core: ["P0127", "P0787"],
    stretch: ["P0864"],
    disguised: ["P1293"],
    deeper: [
      { title: "CSES 1195 Flight Discount (the state includes whether the coupon is used)", url: "https://cses.fi/problemset/task/1195" },
      { title: "CSES 1690 Hamiltonian Flights (state = set of cities visited plus the current city)", url: "https://cses.fi/problemset/task/1690" }
    ]
  },
  bugs: [{ ref: "P0787#w2" }, { ref: "P0127#w3" }, { ref: "P0127#w2" }, { ref: "P0127#w4" }],
  whatIf: [
    { q: "What if k is at least n − 1 in Cheapest Flights?", a: "A cheapest route never needs to repeat a city when prices are positive, so it uses at most n − 1 flights and the limit no longer binds: plain Dijkstra over cities, O(E log V), gives the answer." },
    { q: "What if there are 20 keys instead of 6?", a: "R·C·2^20 states is about 10⁹ for a 30 × 30 grid. BFS from the start and from each key to get the distances between them, then a bitmask DP over (keys held, last key): O(2^K·K²) on top of K + 1 searches." },
    { q: "What if moves cost different amounts, for example a door that takes 3 minutes to open?", a: "The state design stays; the queue becomes a PriorityQueue keyed by total cost (Dijkstra over states, M20). With costs 0 and 1 only, a deque (0-1 BFS) keeps the search linear in states and moves." },
    { q: "What if the begin and end words are fixed but there are 10⁵ queries for different end words?", a: "Run one BFS from the begin word over the whole word graph and store every word's distance; each query is then a lookup. The search itself does not change." }
  ],
  contrast: {
    pattern: "graph-traversal",
    text: `<p><b>Plain BFS or BFS over states?</b> Ask whether two visits to the same place can have different futures. If the allowed moves depend only on where you are (a maze, a word list, a lock), the place is the state and a plain BFS with one mark per place is right; adding extras only multiplies the work. If something you carry changes the moves (keys, a permit, removals left, stops used, the direction you face), the place is not enough, and marking by place silently discards the situations that can finish. Cue: "collect", "at most k", "you may … once", "with a permit" means states; "fewest moves" alone means plain BFS.</p>`
  }
};
