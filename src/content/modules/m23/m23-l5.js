// Lesson 23.5 · Bitmask DP. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m23-l5/. The trace uses the dp/bitmask-paths engine (Held–Karp). The first
// problem, Shortest Path Visiting All Nodes (847), is prepared by "what must the state remember?";
// its search over states is left to the learner (lesson 18.5 has the tool).

const BITS = [1, 0, 1, 1];   // mask 13 = 1101, written with city 3 on the left
const bitsSvg = () => BITS.map((b, k) => {
  const city = 3 - k, x = 60 + k * 70;
  return `<rect class="${b ? "c-hl" : "c-box"}" x="${x}" y="50" width="56" height="44" rx="6"/><text class="t t-b" x="${x + 28}" y="78" text-anchor="middle">${b}</text><text class="t-s" x="${x + 28}" y="114" text-anchor="middle">city ${city}</text><text class="t-s" x="${x + 28}" y="132" text-anchor="middle">2^${city} = ${1 << city}</text>`;
}).join("");

export default {
  id: "m23-l5",
  minutes: 60,
  label: "High priority",
  prereqs: ["m02-l2", "m18-l5"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>When a problem has to remember which of a few items have already been used, store that set as the bits of one <code>int</code>: bit c is 1 when item c is in the set. A DP indexed by these numbers, usually with one more piece of information such as where you are standing, solves "visit every place once" and "cover every requirement" problems for up to about 20 items, where trying every order would take longer than the age of the universe.</p>`,
  analogy: {
    text: `<p>A ticket inspector carries a punch card with one hole position per station, and a punched hole means "visited today". To plan the rest of the day, the inspector needs only the card and the station they are standing at; the order in which the earlier holes were punched no longer matters. Two inspectors with the same card at the same station face exactly the same rest of the day, so only the one who got there cheaper is worth remembering.</p>`,
    limit: `<p>A paper card can have as many hole positions as you like, but the DP keeps an entry for every possible card, 2<sup>n</sup> of them, so it only works when n is small: about 20 stations, not 200.</p>`
  },
  how: `<p><b>Subsets as integers.</b> Number the items 0 to n − 1. A set is an int whose bit c is 1 exactly when item c is in the set, so the 2<sup>n</sup> subsets are the numbers 0 to <code>(1 &lt;&lt; n) − 1</code>. The operations you need: test <code>(mask &amp; (1 &lt;&lt; c)) != 0</code>, add <code>mask | (1 &lt;&lt; c)</code>, remove <code>mask &amp; ~(1 &lt;&lt; c)</code>, count <code>Integer.bitCount(mask)</code>, lowest item <code>Integer.numberOfTrailingZeros(mask)</code>. Every non-empty submask of a mask comes from <code>for (s = mask; s &gt; 0; s = (s − 1) &amp; mask)</code>, largest first, and running that loop for every mask costs 3<sup>n</sup> steps in total, because each item is in neither set, in the mask only, or in both. A superset is always a larger number than its proper subsets, so a loop over masks in increasing order meets every subset before its supersets.</p>
<p><b>Java's operator precedence bites here.</b> <code>&lt;&lt;</code> binds more loosely than <code>-</code>, so <code>1 &lt;&lt; n - 1</code> is <code>1 &lt;&lt; (n − 1)</code>, which is 8 for n = 4, not the full mask 15 (<code>MaskBasics.java</code>). And <code>==</code> binds more tightly than <code>&amp;</code>, so <code>mask &amp; (1 &lt;&lt; c) == 0</code> does not even compile: javac reports "bad operand types for binary operator '&amp;'". Write the brackets every time.</p>
<p><b>Why a set is the right state: Held–Karp.</b> An inspector leaves the depot, city 0, visits every other city exactly once and returns; minimise the total time. Trying every order costs (n − 1)! routes. But two partial routes that have visited the same set of cities and stand at the same city have the same future, so only the cheaper one matters. Let <code>dp[mask][last]</code> be the cheapest route from city 0 that has visited exactly the cities in mask and ends at last. Start with <code>dp[1][0] = 0</code>. From each reached state, extend to every city not in mask: <code>dp[mask | 1 &lt;&lt; next][next] = min(…, dp[mask][last] + cost[last][next])</code>. Close the tour from the full mask: <code>min over last of dp[full][last] + cost[last][0]</code>. Every extension goes to a larger mask, so increasing masks is a valid order. That is 2<sup>n</sup> · n states, each extended in up to n ways: O(2<sup>n</sup> · n²). For 10 cities, 10 240 states against 362 880 orders (<code>InspectionTour.java</code>); for 16 cities, about 1.7 · 10⁷ steps against 1.3 · 10¹² orders.</p>
<p><b>Your first problem: what must the state remember?</b> In Shortest Path Visiting All Nodes (847) a walk may revisit nodes and edges and may start anywhere. Revisiting means that "which node am I at" cannot decide whether a move is useful; the state must also say which nodes have been seen. Write the state in words first, then decide which search finds the fewest moves over those states. Lesson 18.5 has the tool, and the mistakes below show the two traps.</p>
<p><b>Masks over requirements, not over people.</b> The smallest sufficient team (1125) has up to 16 required skills and up to 60 people. A mask over people would have 2<sup>60</sup> values; a mask over skills has 65 536. So let <code>best[mask]</code> be the smallest team whose combined skills are exactly mask, push every person from every reached mask, <code>best[mask | skills[p]] = min(…, best[mask] + 1)</code>, and remember who was added to rebuild the team. Taking the person with the most new skills first is not safe: <code>CrewSkills.java</code> picks Asha, who covers four skills, and then needs two more people, while Bilal and Chitra alone cover all six. Choose the mask over whichever side is small, and read that from the constraints.</p>
<p><b>Memory.</b> <code>new int[1 &lt;&lt; n][n]</code> for n = 20 holds 2<sup>20</sup> · 20 ≈ 2.1 · 10⁷ ints, about 84 MB before the per-row array headers; a flat <code>int[(1 &lt;&lt; n) * n]</code> indexed by <code>mask * n + last</code> avoids the headers. Check the constraint first: n ≤ 12, 16 or 20 is the cue, and 2<sup>n</sup> · n must fit.</p>`,
  diagrams: [
    {
      id: "mask13", title: "A set of cities as the bits of an int: mask 13",
      alt: "Four boxes for cities 3, 2, 1 and 0, written from left to right as the binary number 1101, which is 13. City 3 (worth 8) is 1, city 2 (worth 4) is 1, city 1 (worth 2) is 0 and city 0 (worth 1) is 1, so mask 13 is the set {0, 2, 3}: 8 + 4 + 1 = 13. Testing city 1: 13 and 2 is 0, so city 1 is not in the set. Adding city 1: 13 or 2 = 15, the full set for four cities.",
      svg: `<svg viewBox="0 0 640 220" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="60" y="34">mask = 13 = binary 1101</text>
${bitsSvg()}
<text class="t t-b" x="360" y="62">holds cities {0, 2, 3}</text>
<text class="t-s" x="360" y="86">8 + 4 + 1 = 13</text>
<text class="t-s" x="360" y="110">(13 &amp; (1 &lt;&lt; 1)) != 0 is false:</text>
<text class="t-s" x="360" y="128">city 1 is not in the set</text>
<text class="t-s" x="360" y="152">13 | (1 &lt;&lt; 1) = 15: all four cities</text>
<text class="t-s" x="60" y="182">bit c stands for city c; city 0 is the rightmost bit</text>
<text class="t-s" x="60" y="204">a superset is always a larger number than its subsets</text>
</svg>`
    },
    {
      id: "same-state", title: "Two orders, one state: only the cheaper survives",
      alt: "Two partial routes from the depot, city 0. Route A goes 0 to 1 to 2 to 3 and costs 9; route B goes 0 to 2 to 1 to 3 and costs 6. Both have visited the set {0, 1, 2, 3} and stand at city 3, so they are the same state, dp[15][3]. Whatever the rest of the tour is, it costs the same after either route, so the DP keeps only 6 and forgets the order. This is why 2 to the n times n states replace the (n − 1)! orders.",
      svg: `<svg viewBox="0 0 640 230" xmlns="http://www.w3.org/2000/svg">
<rect class="c-box" x="20" y="40" width="250" height="46" rx="8"/><text class="t" x="145" y="62" text-anchor="middle">A: order 0, 1, 2, 3</text><text class="t-s" x="145" y="78" text-anchor="middle">cost 9</text>
<rect class="c-box" x="20" y="140" width="250" height="46" rx="8"/><text class="t" x="145" y="162" text-anchor="middle">B: order 0, 2, 1, 3</text><text class="t-s" x="145" y="178" text-anchor="middle">cost 6</text>
<rect class="c-hl" x="370" y="86" width="220" height="56" rx="8"/><text class="t t-b" x="480" y="110" text-anchor="middle">dp[15][3] = 6</text><text class="t-s" x="480" y="130" text-anchor="middle">visited {0, 1, 2, 3}, at 3</text>
<path class="ar-muted" d="M 272 64 L 366 104"/><path class="ar" d="M 272 162 L 366 126"/>
<text class="t-s" x="20" y="214">same set, same city: the same future, so only the cheaper past is kept</text>
</svg>`
    }
  ],
  example: {
    title: "An inspection tour with Held–Karp, and the smallest crew over masks of skills",
    tabs: [
      { label: "InspectionTour.java", file: "practice/examples/m23-l5/InspectionTour.java",
        output: "Ahmedabad depot -> Nadiad -> Viramgam -> Mehsana -> Gandhinagar -> Ahmedabad depot: 295 minutes\n10 stations: Held-Karp 198, every order 198 (10240 states against 9! = 362880 orders)\n" },
      { label: "CrewSkills.java", file: "practice/examples/m23-l5/CrewSkills.java",
        output: "smallest crew: [Bilal, Chitra]\nmost new skills first: [Asha, Bilal, Chitra]\n" }
    ],
    note: `<p>Run each file with <code>java --source 21 File.java</code>. <code>InspectionTour</code> keeps a <code>from</code> table next to <code>dp</code> and walks back from the best last station, removing one bit at a time with <code>mask ^= 1 &lt;&lt; v</code>; the same tour read backwards costs the same, and the DP happens to print it in this direction. On 10 random stations it agrees with trying all 9! orders. "Not reached" is <code>Integer.MAX_VALUE / 2</code>, so adding a travel time to it cannot overflow. <code>CrewSkills</code> runs over the 2⁶ = 64 masks of skills, never over sets of people.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Which cities does <code>mask = 13</code> hold? (City c is bit c, city 0 the lowest bit.)</p>`,
      answer: "{0, 2, 3}", accept: ["{0, 2, 3}", "0, 2, 3", "0 2 3", "[0, 2, 3]", "0,2,3", "{0,2,3}"],
      explain: `<p>13 = 8 + 4 + 1 = binary 1101: bits 3, 2 and 0 are set, bit 1 is not. <code>MaskBasics.java</code> prints <code>mask 13 = 1101 holds cities [0, 2, 3]</code>, its submasks 13, 12, 9, 8, 5, 4, 1, and <code>13 &amp; ~(1 &lt;&lt; 2)</code> = 9, the set without city 2.</p>` },
    { type: "fixbug", q: `<p>This Held–Karp never finds a tour for 4 cities: it closes the tour from <code>dp[full][last]</code>, and every one of those cells is still "not reached". Fix the line.</p>`,
      code: "int n = cost.length;\nint full = 1 << n - 1;\nint[][] dp = new int[1 << n][n];",
      answer: "int full = (1 << n) - 1;",
      accept: ["int full = (1 << n) - 1;", "int full = (1 << n) - 1", "full = (1 << n) - 1;", "(1 << n) - 1"],
      explain: `<p><code>-</code> binds more tightly than <code>&lt;&lt;</code>, so the line computes <code>1 &lt;&lt; (n − 1)</code> = 8, the set {3}, which never contains city 0 and is never reached. The full set of 4 cities is 15 = binary 1111 = <code>(1 &lt;&lt; n) − 1</code>. <code>MaskBasics.java</code> prints <code>1 &lt;&lt; n - 1 = 8, (1 &lt;&lt; n) - 1 = 15 for n = 4</code>. (P0847#w3 makes the neighbouring mistake, <code>1 &lt;&lt; n</code>.)</p>` },
    { type: "choose", q: `<p>The smallest sufficient team: up to 16 required skills, up to 60 people. What should the mask in the DP stand for?</p>`,
      options: [
        { t: "The set of skills covered so far", ok: true, why: "2¹⁶ = 65 536 masks, each extended by 60 people: about 4 · 10⁶ steps." },
        { t: "The set of people chosen so far", ok: false, why: "2⁶⁰ masks: far too many to store or visit." },
        { t: "The set of people not chosen yet", ok: false, why: "The same 2⁶⁰ problem, seen from the other side." },
        { t: "No mask: sort people by how many skills they have and take the best first", ok: false, why: "That greedy fails: CrewSkills.java takes Asha first and needs three people where two are enough." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m23-l5/MaskBasics.java", run: true, output: "mask 13 = 1101 holds cities [0, 2, 3]\n1 << n - 1 = 8, (1 << n) - 1 = 15 for n = 4\nsubmasks of 13: [13, 12, 9, 8, 5, 4, 1]\nbitCount(13) = 3, lowest city = 0, 13 without city 2 = 9\n" }
  ],
  mistakes: [
    { mistake: `<p>Marking nodes as visited in a search where the same node may be passed many times.</p>`, fix: `<p>A node reached once with few nodes seen blocks every later arrival that has seen more: on a star whose answer is 4, P0847#w1 finds no walk at all and returns −1. Mark the <i>state</i>, the pair (node, set seen), as visited.</p>` },
    { mistake: `<p>Starting from one fixed node when the walk may start anywhere.</p>`, fix: `<p>Put every possible start in the initial states: (i, 1 &lt;&lt; i) for every i (P0847#w2 starts at the centre of a three-node star and answers 3, while the walk from a leaf needs 2).</p>` },
    { mistake: `<p>Writing the full mask as <code>1 &lt;&lt; n</code> or <code>1 &lt;&lt; n - 1</code>.</p>`, fix: `<p>The full set of n items is <code>(1 &lt;&lt; n) − 1</code>, all n bits set. <code>1 &lt;&lt; n</code> is one bit past the end (P0847#w3: a single node never matches), and <code>1 &lt;&lt; n - 1</code> is <code>1 &lt;&lt; (n − 1)</code>.</p>` },
    { mistake: `<p>Extending states that were never reached, or adding a cost to <code>Integer.MAX_VALUE</code>.</p>`, fix: `<p><code>Integer.MAX_VALUE + 5</code> wraps to a large negative number, which then wins every minimum. Skip unreached states (as the visualiser's method does), or use <code>Integer.MAX_VALUE / 2</code> as "not reached".</p>` },
    { mistake: `<p>Putting the large side of the problem in the mask.</p>`, fix: `<p>With 16 skills and 60 people, a mask over people has 2⁶⁰ values. Read the constraints: the mask goes over the side that is at most about 20.</p>` }
  ],
  production: `<p>Bit sets are everywhere in production code. Java's <code>EnumSet</code> is documented as a bit vector internally, which is why it is the recommended way to store a set of enum flags; Unix file permissions are nine bits; feature flags and access rights are often packed the same way. Search engines and analytics databases go further with compressed bitmaps, such as Roaring bitmaps in Lucene, Apache Druid and Spark, and relational databases offer bitmap indexes, where "rows that match both conditions" is a bitwise AND of two bitmaps. Exact subset DP is used where the set is genuinely small: planning a delivery or inspection round with a dozen stops exactly, or choosing the best combination of a few options. For large routing problems, solvers such as Concorde or Google's OR-Tools use branch and bound, integer programming and local-search heuristics instead, because 2<sup>n</sup> states stop fitting somewhere around n = 25. For a Rail Saathi inspector covering 10 to 15 stations a day, Held–Karp needs at most about 7 · 10⁶ steps (2¹⁵ · 15²), so the exact best round comes back at once.</p>`,
  deeper: `<p><b>Counting paths: Hamiltonian Flights (CSES 1690).</b> Count the routes from city 1 to city n that use every city exactly once, with n ≤ 20, modulo 10⁹ + 7. The state is the same as Held–Karp, with counts: <code>ways[mask][v]</code> = routes from city 1 through exactly mask that end at v, adding <code>ways[mask][v]</code> into <code>ways[mask | 1 &lt;&lt; u][u]</code> for every flight v → u. That is about 2²⁰ · 20 · 20 ≈ 4 · 10⁸ steps, so it needs tight Java: a flat array, only masks that contain city 1, never extending from city n before the mask is full, and adjacency lists instead of a matrix scan. The template's <code>countPaths</code> shows the transitions.</p>
<p><b>Subsets of subsets.</b> When a state is built from any submask (split the items into groups, AtCoder DP Contest U), loop over submasks; the total over all masks is 3<sup>n</sup>, about 3.5 · 10⁹ for n = 20, too slow, but 1.4 · 10⁷ for n = 15. Sum over subsets (SOS) DP computes, for every mask, a sum over all its submasks in O(2<sup>n</sup> · n) by adding one bit dimension at a time.</p>
<p><b>Assignment with the count of set bits.</b> To match n people to n jobs (AtCoder DP Contest O), process people in order and let the mask be the jobs already taken; the person to place next is <code>Integer.bitCount(mask)</code>, so the state needs no second index: O(2<sup>n</sup> · n).</p>
<p><b>Profiles.</b> Tiling a grid with dominoes (CSES 2181) keeps a bitmask of which cells of the next column are already covered, a "broken profile", and walks the grid cell by cell.</p>
<p><b>Beyond 20.</b> Meet in the middle splits n = 40 items into two halves of 2²⁰ subsets each and combines them with sorting or hashing (M26). For TSP beyond about 25 cities, exact methods switch to branch and cut, and practical systems use heuristics such as 2-opt and Lin–Kernighan.</p>`,
  interview: {
    answer: `<p>"There are at most 16 cities, and the question is about visiting every one exactly once, so trying all orders is 15 factorial, too many. The key observation is that once I've visited a set of cities and I'm standing at one of them, the order I visited them in doesn't affect the rest of the tour. So my state is dp[mask][last]: the cheapest route from city 0 that has visited exactly the cities in mask and ends at last, with the set stored as the bits of an int. I start with dp[1][0] = 0. Every reached state extends to each city not in the mask, adding that bit and the travel cost, keeping the minimum. Extensions always go to a bigger number, so I loop over masks in increasing order. At the end I close the tour from the full mask back to city 0. That's 2 to the n times n states, each extended n ways, so O(2^n · n²), about 17 million steps for 16 cities, and 2^n · n memory. To print the route I keep the predecessor of each state and walk back. I'd test two cities, an asymmetric matrix, and compare with brute force over all orders for n up to 8."</p>`,
    followups: [
      { q: "What if the inspector does not need to return to the depot?", a: "Skip the closing step and take the minimum of dp[full][last] over every last. If the start is free too, start from every (1 << i, i) with cost 0." },
      { q: "What if n were 40?", a: "2^40 states is impossible. If the question splits into two independent halves, meet in the middle with 2^20 each; for a real 40-city tour, branch and bound or a heuristic, and I'd say the exact DP stops around 20 to 25." }
    ]
  },
  recall: {
    line: "A set of up to ~20 items is an int; dp over (mask, extra) replaces n! orders with 2ⁿ sets; masks grow, so loop in increasing order; full = (1 << n) − 1.",
    cards: [
      { front: "Which constraint cue points to bitmask DP?", back: "n ≤ 12, 16 or 20 together with \"visit every … once\", \"use each exactly once\", \"cover all requirements\" or \"assign each\": the future depends on which items are used, not their order." },
      { front: "Held–Karp state, transition and order?", back: "dp[mask][last] = cheapest route from 0 through exactly mask ending at last; dp[1][0] = 0; push to dp[mask | 1 << next][next]; masks in increasing order; answer min dp[full][last] + cost[last][0]." },
      { front: "Cost of Held–Karp?", back: "2ⁿ · n states × n extensions = O(2ⁿ · n²) time, O(2ⁿ · n) memory: 1.7 · 10⁷ steps for n = 16; about 84 MB of ints for n = 20." },
      { front: "Java precedence traps with masks?", back: "1 << n - 1 is 1 << (n − 1); mask & (1 << c) == 0 does not compile (== binds tighter than &). Write (1 << n) - 1 and (mask & (1 << c)) != 0." },
      { front: "How do you visit every submask of mask, and what does it cost over all masks?", back: "for (s = mask; s > 0; s = (s − 1) & mask), largest first; 3ⁿ steps in total over all masks." }
    ]
  },
  references: [
    { title: "USACO Guide: Bitmask DP", url: "https://usaco.guide/gold/dp-bitmasks" },
    { title: "CP-Algorithms: Submask enumeration", url: "https://cp-algorithms.com/algebra/all-submasks.html" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 10: Bit manipulation (DP over subsets)", url: "https://cses.fi/book/book.pdf" }
  ],
  quick: [
    { type: "single", q: "How many states does dp[mask][last] have for n = 16 cities?",
      options: [
        { t: "1 048 576 (2¹⁶ · 16)", ok: true, why: "65 536 masks times 16 possible last cities." },
        { t: "65 536", ok: false, why: "That counts the masks only; each mask has one state per last city." },
        { t: "15! ≈ 1.3 · 10¹²", ok: false, why: "That is the number of orders the DP avoids." },
        { t: "256 (16²)", ok: false, why: "The set of visited cities is part of the state, so the count is exponential in n." }
      ] },
    { type: "short", q: "Write the Java expression that is true when city c is in mask.",
      answers: ["(mask & (1 << c)) != 0", "((mask >> c) & 1) == 1", "(mask >> c & 1) == 1", "((mask >> c) & 1) != 0", "(mask & 1 << c) != 0"], why: "Shift a 1 to bit c and AND it with the mask; the brackets around the AND are required because != binds more tightly than &." },
    { type: "single", q: "Why may the Held–Karp loop visit masks in increasing numeric order?",
      options: [
        { t: "Every transition adds a bit, and a superset is always a larger number than its proper subsets", ok: true, why: "So every state a mask depends on has a smaller mask and is already final." },
        { t: "Because the costs are non-negative", ok: false, why: "The order argument is about the masks, not the costs; negative costs would not change it." },
        { t: "Because the cities are numbered from 0", ok: false, why: "Numbering does not matter; any bit assignment works." },
        { t: "It may not: the loop must go from the full mask down", ok: false, why: "That would read states before they are computed; the push transitions go to larger masks." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "A tiny n (≤ 12, 16 or 20) with \"visit every … exactly once\", \"use each item once\" or \"cover all of them\"",
      "The rest of the problem depends on which items are already used, not on the order they were used in",
      "Assign n ≤ 20 people to n jobs, or split n ≤ 15 items into groups",
      "A shortest walk that must collect keys or visit all nodes: the state is (position, set collected)"
    ],
    not: [
      "Not when n is 30 or more: 2ⁿ states do not fit (meet in the middle up to about 40, M26)",
      "Not when the order matters only through neighbours in a row: interval DP (lesson 23.3)",
      "Not when items are interchangeable and only how many are used matters: knapsack over counts (lesson 22.4)",
      "Not when an exchange argument proves a greedy assignment (sort both sides, lesson 21.1)"
    ]
  },
  idea: "Store the set of items already used as the bits of an int, so that a DP over (set, a little extra) replaces the n! orders with 2ⁿ sets.",
  invariant: "// when mask is reached in increasing order, every state of mask is final: each comes from a proper subset, which is a smaller number",
  correctness: `<p><b>Optimal substructure.</b> Take a cheapest route from city 0 through exactly mask that ends at last, with last ≠ 0. Removing its final step leaves a route through <code>mask − {last}</code> that ends at some p. That shorter route must itself be a cheapest one to (mask − {last}, p): otherwise replacing it with a cheaper one would make the whole route cheaper (cut and paste). So <code>dp[mask][last] = min over p of dp[mask − {last}][p] + cost[p][last]</code>, which is exactly what the pushes compute, one push for each (p, last) pair.</p>
<p><b>Induction on the number of cities in mask.</b> The base is <code>dp[1][0] = 0</code>. If every state with k cities is final, then each state with k + 1 cities has received a push from every possible predecessor, all of which have k cities, so it is final too. Increasing numeric order processes masks after all their proper subsets, so every push comes from a final state.</p>
<p><b>The answer.</b> A tour is a route through all cities followed by the trip back to 0, so the best tour is the minimum of <code>dp[full][last] + cost[last][0]</code>. For covering problems the argument is the same with "the last person added" in place of "the last city".</p>`,
  cost: `<p><b>Held–Karp.</b> 2<sup>n</sup> · n states, each pushed to at most n − 1 next cities with O(1) work: O(2<sup>n</sup> · n²) time. For n = 16, 2¹⁶ · 16 · 16 ≈ 1.7 · 10⁷ updates, well under a second; for n = 20, about 4.2 · 10⁸, which needs a tight loop. Memory O(2<sup>n</sup> · n): 2²⁰ · 20 ints ≈ 84 MB, plus 2²⁰ row headers if you use <code>int[][]</code>. Brute force is (n − 1)! orders: 362 880 for 10 cities, 1.3 · 10¹² for 16.</p>
<p><b>Covering.</b> 2<sup>m</sup> masks of requirements times p people: 2¹⁶ · 60 ≈ 3.9 · 10⁶. <b>Visiting all nodes</b> (847): 2¹² · 12 = 49 152 states, each with at most 11 edges. Bit operations, <code>Integer.bitCount</code> and <code>numberOfTrailingZeros</code> are O(1); no collection is needed, and none should be, because boxing 10⁷ states would cost far more than the DP itself.</p>`,
  template: {
    file: "practice/templates/m23-l5.java",
    varies: `<p>What varies between problems: what the <b>mask</b> stands for (cities visited, skills covered, jobs taken, keys held), the <b>extra state</b> next to it (the last city, nothing, the count of bits), the <b>start</b> (one state or every single-item mask), the <b>combine</b> (min for costs, + modulo a prime for counts), and where the <b>answer</b> is (the full mask, closed back to the start or not).</p>`
  },
  trace: {
    widget: "dp", engine: "bitmask-paths",
    input: { cost: [[0, 4, 1, 3], [4, 0, 2, 1], [1, 2, 0, 5], [3, 1, 5, 0]] },
    intro: `<p>Four Rail Saathi stations, with travel times in hours: the inspector starts at station 0, visits stations 1, 2 and 3 once each and returns. Before each step, predict the value written into <code>dp[mask][next]</code>: the route's cost so far plus one more trip, kept only if it beats what the cell already holds. Watch the full mask, 15: two different orders reach it at station 3, and the table remembers only the cheaper one.</p>`,
    second: { input: { cost: [[0, 3, 8], [2, 0, 4], [9, 5, 0]] }, columns: ["mask", "last", "next"],
      intro: `<p>Now three stations with one-way times (cost[a][b] need not equal cost[b][a]). Without the visualiser, list every extension in the order the loops make it: the mask, the last station and the next station, skipping states that were never reached. Then, on paper, compute dp[7][1] and dp[7][2] and close the tour; the cheapest round trip costs 15, going 0 → 2 → 1 → 0.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks in Held–Karp",
    code: "int n = cost.length, full = [[1]];\nint[][] dp = new int[1 << n][n];\nfor (int[] row : dp) Arrays.fill(row, INF);\ndp[1][0] = 0;\nfor (int mask = 1; mask <= full; mask++)\n    for (int last = 0; last < n; last++) {\n        if (dp[mask][last] >= INF) continue;\n        for (int next = 0; next < n; next++) {\n            if ([[2]]) continue;\n            int nm = [[3]];\n            dp[nm][next] = Math.min(dp[nm][next], dp[mask][last] + cost[last][next]);\n        }\n    }\nint best = INF;\nfor (int last = 1; last < n; last++) best = Math.min(best, [[4]]);",
    blanks: [
      { answer: "(1 << n) - 1", options: ["(1 << n) - 1", "1 << n - 1", "1 << n"], why: "All n bits set. 1 << n - 1 is 1 << (n − 1), one city only, and 1 << n is one bit too many (P0847#w3)." },
      { answer: "(mask & (1 << next)) != 0", options: ["(mask & (1 << next)) != 0", "(mask & (1 << next)) == 0", "mask & (1 << next) != 0"], why: "Skip cities already in the set. Without the brackets, != binds first and the line does not compile; with == 0 the loop would skip exactly the cities it should visit." },
      { answer: "mask | (1 << next)", options: ["mask | (1 << next)", "mask + next", "mask ^ next"], why: "Adding city next sets its bit; adding the index or XOR-ing it mixes up numbers and sets." },
      { answer: "dp[full][last] + cost[last][0]", options: ["dp[full][last] + cost[last][0]", "dp[full][last]", "dp[full - 1][last] + cost[last][0]"], why: "A tour must visit every city and then return to city 0; leaving out the return answers a different question (an open path)." }
    ]
  },
  ladder: {
    warmup: ["P0847"],
    core: ["P1125", "CSES1690"],
    stretch: ["ATDPO", "ATDPU"],
    disguised: ["P0698"],
    deeper: [
      { title: "CSES 1653 Elevator Rides (the state is a pair: rides used and the weight in the last ride)", url: "https://cses.fi/problemset/task/1653" },
      { title: "CSES 2181 Counting Tilings (a bitmask profile across a grid)", url: "https://cses.fi/problemset/task/2181" },
      { title: "Codeforces 580D Kefa and Dishes (Held–Karp with a bonus for each ordered pair)", url: "https://codeforces.com/problemset/problem/580/D" }
    ]
  },
  bugs: [{ ref: "P0847#w1" }, { ref: "P0847#w2" }, { ref: "P0847#w3" }],
  whatIf: [
    { q: "What if n were 40 instead of 16?", a: "2⁴⁰ states cannot be stored or visited. If the problem splits into two halves that combine simply (subset sums), meet in the middle with 2²⁰ per half; for tours, an exact DP is out of reach and you would use branch and bound or a heuristic." },
    { q: "What if the walk could revisit cities and every road took 1 hour?", a: "Revisits mean the state graph has cycles, and unit costs mean a BFS over (city, mask) states from every start finds the fewest moves, as in lesson 18.5; with different road times, Dijkstra over the same states." },
    { q: "What if the question counted the tours instead of finding the cheapest?", a: "The same states with + instead of min, modulo the prime the statement gives: ways[mask | 1 << u][u] += ways[mask][v]." },
    { q: "What if some cities had to be visited before others?", a: "Precompute for each city the mask of cities that must come first, and allow next only when (mask & before[next]) == before[next]; the states and the cost stay the same." }
  ],
  contrast: {
    pattern: "backtracking",
    text: `<p><b>Backtracking or bitmask DP?</b> Both look at subsets or orders of a small set. Backtracking (M17) explores choices one by one and is the right tool when you must list every solution, or when strong pruning keeps the tree small. Bitmask DP is right when you need only the best value or the count and many different orders lead to the same situation: then it merges them into one state, (set used, where you are), and turns n! orders into 2ⁿ · n states. The cue is a question that asks for a minimum, maximum or count over orders or assignments, with n around 20; if it asks to print all arrangements, backtrack.</p>`
  }
};
