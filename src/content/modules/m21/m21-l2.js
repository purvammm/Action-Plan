// Lesson 21.2 · Classic greedy problems. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m21-l2/.
const CX = i => 40 + i * 76;                                             // cells of the levels diagram
const LEVEL = [0, 1, 2, 2, 2, 2, 3];
const LCLS = ["c-box", "c-hl", "c-alt", "c-hl"];
const lcell = (i, v) => `<rect class="${LCLS[LEVEL[i]]}" x="${CX(i)}" y="70" width="56" height="36" rx="6"/><text class="t" x="${CX(i) + 28}" y="93" text-anchor="middle">${v}</text><text class="t-s" x="${CX(i) + 28}" y="124" text-anchor="middle">${i}</text><text class="t-s" x="${CX(i) + 28}" y="146" text-anchor="middle">level ${LEVEL[i]}</text>`;
const KX = i => 132 + i * 64;                                            // columns of the candy diagram
const krow = (y, label, vals, cls) => `<text class="t-s" x="8" y="${y + 21}">${label}</text>` + vals.map((v, i) => `<rect class="${typeof cls === "function" ? cls(i) : cls}" x="${KX(i)}" y="${y}" width="54" height="30" rx="5"/><text class="t" x="${KX(i) + 27}" y="${y + 20}" text-anchor="middle">${v}</text>`).join("");

export default {
  id: "m21-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m21-l1", "m18-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A handful of greedy problems come up again and again in interviews. Each has a short rule and a short reason: keep the farthest point you can reach, cut a block as soon as everything in it is finished, sort people by how much one choice saves over the other, satisfy the left neighbours in one pass and the right neighbours in another. Learn every rule together with its reason, because the reason is what carries over to the next problem.</p>`,
  analogy: {
    text: `<p>A relay on a straight track where each runner can carry the baton up to a certain distance. To know whether the baton can reach the finish, you do not plan every handover; you keep track of the farthest point that any runner already reached can carry it. As long as the next runner stands inside that point, the farthest point can only move forward.</p>`,
    limit: `<p>A real relay has fixed handover zones and one runner at a time; in Jump Game every index within reach can be a handover point, which is exactly why one number, the farthest reach, is enough.</p>`
  },
  how: `<p><b>Jump Game: keep the farthest reach.</b> From index i you may land anywhere from i + 1 to i + nums[i]. Keep one number, <code>reach</code>, the farthest index known to be reachable. Scan i = 0, 1, 2, … as long as i ≤ reach, and extend <code>reach</code> to i + nums[i]. Every index up to <code>reach</code> is reachable, because the reach was extended from a reachable index and every landing in between is allowed. If the scan passes <code>reach</code>, nothing further can ever be reached. The tempting rule, always take the longest jump, commits to one landing and can land on a zero that a shorter jump avoids: on [2, 2, 0, 0] it gets stuck at index 2.</p>
<p><b>Jump Game II: levels.</b> For the fewest jumps, think of a BFS on a line (lesson 18.3). The indices reachable in at most k jumps form a prefix 0..end, and the next level ends at the largest i + nums[i] over that prefix. One pass with three variables (<code>jumps</code>, <code>end</code>, <code>reach</code>) closes a level each time i arrives at <code>end</code> (first diagram). This is "greedy stays ahead": after k jumps, no route gets past the greedy's <code>end</code>. Picking a landing by its value instead of by its reach fails: on [3, 3, 1, 2, 0, 0] the biggest value in range is at index 1, but index 3 reaches farther.</p>
<p><b>Gas Station.</b> The cues are a circular route, a running total that must never go negative, and a start to choose. A brute force drives a lap from every station, O(n²). The practice session asks you for the proof, so here is only the question that leads to it: when a run that starts at station s first runs dry at station i, what does that tell you about every station between s and i as a start? The module lab then puts three tempting rules on trial against a brute force.</p>
<p><b>Partition Labels: cut as soon as you may.</b> Record the last position of every letter. Scan while keeping <code>end</code>, the largest last position of any letter in the current block. When the scan reaches <code>end</code>, every letter of the block is finished, so cut. A cut before <code>end</code> would separate two copies of a letter; a cut at <code>end</code> is allowed; and cutting at the first allowed point leaves the most room for later cuts, so the number of blocks is the largest possible (<code>RakeSplit.java</code>).</p>
<p><b>Assign Cookies: the smallest cookie that fits the least greedy child.</b> Sort both arrays and walk them with two pointers. Exchange: in any best assignment, give the least greedy child the smallest cookie that satisfies it; whoever held that cookie takes the child's old cookie, which is at least as large and so still fits, or none if the child had none. The count does not drop, and what remains is the same problem with one child and one cookie fewer.</p>
<p><b>Two City Scheduling: sort by the difference.</b> For each person, a − b is the extra cost of city A over city B. Sort by a − b and send the first half to A. Exchange: if person p with difference d_p flies to A while person q with a smaller difference d_q flies to B, swapping them changes the total by d_q − d_p &lt; 0, so a best plan has no such pair. In <code>CrewCities.java</code> the difference order costs ₹15 100, the best of all 20 splits, while "the three cheapest Mumbai fares go to Mumbai" costs ₹17 300.</p>
<p><b>Candy: two passes.</b> Every child gets at least one candy and more than any lower-rated neighbour. A left-to-right pass gives each child the length of the strictly rising run that ends at it; a right-to-left pass does the same from the right, keeping the larger of the two values. Each pass computes a lower bound that every valid hand-out must meet, because a rising run of length k forces at least 1, 2, …, k candies along it; the larger of the two bounds satisfies both neighbour rules, so the total is the minimum (second diagram). One pass from the left cannot see a falling run that starts later: for ratings [2, 1] it gives 1 and 1.</p>
<p><b>Queue Reconstruction by Height: tallest first.</b> Each person is (h, k): exactly k people of height at least h stand in front. Sort by height, tallest first, and by k on ties, then insert each person at index k of a list. When a person is inserted, everyone already in the list is at least as tall, so index k puts exactly k of them in front; people inserted later are shorter and change nobody's count. <code>ArrayList.add(index, x)</code> shifts the tail, so the whole rebuild is O(n²), fine for 2 000 people.</p>`,
  diagrams: [
    {
      id: "jump-levels", title: "Jump Game II is a BFS on a line: each level is a block of indices",
      alt: "The array 1, 4, 2, 1, 0, 2, 1 at indices 0 to 6. Index 0 is level 0. One jump from index 0 reaches index 1: level 1. From index 1, a jump of up to 4 reaches indices 2 to 5: level 2. From level 2, index 5 jumps 2 to index 7, past the last index 6: level 3. So the fewest jumps is 3. The zero at index 4 does not matter, because the level as a whole already reaches past it.",
      svg: `<svg viewBox="0 0 600 220" xmlns="http://www.w3.org/2000/svg">
<path class="ln" d="M ${CX(0) + 28} 68 Q ${(CX(0) + CX(1)) / 2 + 28} 44 ${CX(1) + 28} 68"/>
<path class="ln" d="M ${CX(1) + 28} 68 Q ${(CX(1) + CX(5)) / 2 + 28} 6 ${CX(5) + 28} 68"/>
<path class="ln-dash" d="M ${CX(5) + 28} 68 Q ${CX(6) + 40} 30 ${CX(6) + 56} 60"/>
${[1, 4, 2, 1, 0, 2, 1].map((v, i) => lcell(i, v)).join("")}
<text class="t-s" x="20" y="180">level k = the indices first reachable with k jumps; it ends at the farthest i + nums[i]</text>
<text class="t-s" x="20" y="200">of the level before. Index 5 reaches 7, past the end: 3 jumps.</text>
</svg>`
    },
    {
      id: "candy-passes", title: "Candy: one pass for the left neighbours, one for the right, keep the larger",
      alt: "Ratings 1, 3, 4, 3, 2, 1, 5. The left-to-right pass gives 1, 2, 3, 1, 1, 1, 2: the length of the rising run that ends at each child. The right-to-left pass gives 1, 1, 4, 3, 2, 1, 1: the length of the rising run from the right. The larger of the two at each child is 1, 2, 4, 3, 2, 1, 2, which satisfies both neighbour rules and totals 15 candies. The child rated 4 needs 4, because the falling run 4, 3, 2, 1 to its right forces it; the left pass alone would give it only 3.",
      svg: `<svg viewBox="0 0 600 220" xmlns="http://www.w3.org/2000/svg">
${krow(14, "ratings", [1, 3, 4, 3, 2, 1, 5], "c-mute")}
${krow(64, "from the left", [1, 2, 3, 1, 1, 1, 2], "c-box")}
${krow(104, "from the right", [1, 1, 4, 3, 2, 1, 1], "c-box")}
${krow(154, "candies (max)", [1, 2, 4, 3, 2, 1, 2], i => (i === 2 ? "c-alt" : "c-hl"))}
<text class="t-s" x="132" y="212">total 15; the child rated 4 needs 4 because of the fall 4, 3, 2, 1 on its right</text>
</svg>`
    }
  ],
  example: {
    title: "Cutting a rake into blocks, and sending crew to two cities",
    tabs: [
      { label: "RakeSplit.java", file: "practice/examples/m21-l2/RakeSplit.java",
        output: "wagons KLKMPQPRSTRUVUV: blocks KLK | M | PQP | RSTR | UVUV, sizes [3, 1, 3, 4, 4]\nwagons ABCBA: blocks ABCBA\n" },
      { label: "CrewCities.java", file: "practice/examples/m21-l2/CrewCities.java",
        output: "fares (Mumbai, Delhi): [2100, 4300] [3900, 2600] [1800, 1700] [4500, 3000] [2600, 2900] [3100, 5200]\nsorted by Mumbai - Delhi: -2200 -2100 -300 100 1300 1500\nfirst 3 to Mumbai, the rest to Delhi: Rs 15100\nbest of all 20 splits: Rs 15100\nthe 3 cheapest Mumbai fares to Mumbai: Rs 17300\n" }
    ],
    note: `<p>Run each with <code>java --source 21 RakeSplit.java</code> (and so on). <b>RakeSplit</b> is Partition Labels on a goods rake: a block may be cut only after the last wagon of every destination it contains, and the scan cuts at the first such point. In ABCBA the two A wagons force one block for everything. <b>CrewCities</b> sorts a copy of the fares by Mumbai − Delhi (the differences are small, so the subtraction in the comparator cannot overflow here), checks the result against all 20 ways to choose three people for Mumbai, and prices the tempting rule that books the cheapest Mumbai fares first.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>For <code>nums = [3, 1, 5, 1, 1, 1, 1, 1]</code>, how many jumps does the level method need to reach the last index, and how many does "always take the longest jump" make? Answer as two numbers.</p>`,
      answer: "2 5", accept: ["2 5", "2, 5", "2 and 5", "2,5"],
      explain: `<p>Levels: index 0 reaches 1 to 3 (one jump); from that level, index 2 reaches 2 + 5 = 7, the last index (two jumps). The longest-jump rule goes 0 → 3, lands on a 1 and then crawls 4, 5, 6, 7: five jumps. <code>JumpLevels.java</code> prints <code>levels: 2 jumps</code> and <code>longest jump first: 5 jumps (0 -> 3 -> 4 -> 5 -> 6 -> 7)</code>.</p>` },
    { type: "choose", q: `<p>Queue Reconstruction by Height inserts people tallest first, each at index k. Why is that order the one that works?</p>`,
      options: [
        { t: "Everyone already in the list is at least as tall, and the shorter people inserted later never change how many taller-or-equal people stand before anyone already placed", ok: true, why: "So index k is exactly right when a person is inserted, and stays right afterwards." },
        { t: "Tall people have the smallest k values", ok: false, why: "k depends on the queue, not on height; a tall person can have a large k." },
        { t: "Sorting by height makes the final list sorted by height", ok: false, why: "The final queue is not sorted at all; only the insertion order is." },
        { t: "Inserting at the end of an ArrayList is O(1)", ok: false, why: "The inserts are at index k, which shifts the tail; the order is chosen for correctness, not speed." }
      ] },
    { type: "fixbug", q: `<p>This Partition Labels loop cuts <code>KLKMPQPRSTRUVUV</code> into 10 blocks starting <code>KL | K | M | PQ</code>, and splits letters across blocks. Fix the line that updates <code>end</code>.</p>`,
      code: "int start = 0, end = 0;\nfor (int i = 0; i < s.length(); i++) {\n    end = last[s.charAt(i) - 'A'];\n    if (i == end) {\n        sizes.add(i - start + 1);\n        start = i + 1;\n    }\n}",
      answer: "end = Math.max(end, last[s.charAt(i) - 'A']);",
      accept: ["end = Math.max(end, last[s.charAt(i) - 'A']);", "end = Math.max(end, last[s.charAt(i) - 'A'])", "end = Math.max(last[s.charAt(i) - 'A'], end);", "end=Math.max(end,last[s.charAt(i)-'A']);"],
      explain: `<p>The block must reach the last copy of <i>every</i> letter in it, so <code>end</code> may only grow. Assigning <code>last[c]</code> lets L (last seen at 1) pull <code>end</code> back from 2 to 1, and the loop cuts K's wagons apart. <code>PartitionBug.java</code> prints the 10 wrong blocks and then <code>KLK | M | PQP | RSTR | UVUV</code> with <code>Math.max</code>.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m21-l2/JumpLevels.java", run: true, output: "levels: 2 jumps\nlongest jump first: 5 jumps (0 -> 3 -> 4 -> 5 -> 6 -> 7)\n" },
    { file: "practice/examples/m21-l2/PartitionBug.java", run: true, output: "end = last[c]:                KL | K | M | PQ | P | RS | T | R | UVU | V\nend = Math.max(end, last[c]): KLK | M | PQP | RSTR | UVUV\n" }
  ],
  mistakes: [
    { mistake: `<p>Always taking the longest jump.</p>`, fix: `<p>The landing matters more than the distance: on [2, 2, 0, 0] the longest jump lands on a zero (P0055#w1), and on [2, 3, 1, 1, 4] it needs 3 jumps instead of 2 (P0045#w1). Keep the farthest reach over every index you could land on.</p>` },
    { mistake: `<p>Extending the reach from an index that cannot be reached.</p>`, fix: `<p>The loop must stop when i passes <code>reach</code>. Scanning the whole array lets a big jump at an unreachable index count: [0, 2, 3] is answered true (P0055#w2).</p>` },
    { mistake: `<p>Choosing the next landing by its value instead of by how far it reaches.</p>`, fix: `<p>The key that stays ahead is i + nums[i], not nums[i]: on [3, 3, 1, 2, 0, 0] the biggest value lands on index 1 and needs 3 jumps instead of 2 (P0045#w2). The level method avoids choosing a landing at all.</p>` },
    { mistake: `<p>Handing out candies in one pass from the left.</p>`, fix: `<p>A falling run to the right is invisible to a left pass: ratings [2, 1] get 1 and 1 instead of 2 and 1 (P0135#w1). In the right-to-left pass keep the maximum with the left pass's value; overwriting it breaks the left neighbours again (P0135#w2).</p>` },
    { mistake: `<p>Splitting people between two cities by their cheaper fare or by one city's fare.</p>`, fix: `<p>Only the difference a − b says what a choice costs relative to the other city. Sorting by the A fare costs 1 010 instead of 120 on <code>[[10, 100], [20, 1000]]</code> (P1029#w1).</p>` }
  ],
  production: `<p>These shapes appear in engineering work under other names. The two passes of Candy are how motion is planned under limits from both sides: a train's speed profile is computed with a forward pass that applies the acceleration limit and a backward pass that applies the braking limit, taking the smaller speed at each point, and 3D-printer firmware such as Marlin plans its moves with the same forward and reverse passes over its buffer. Partition Labels is the cut rule for splitting an event log into chunks that can be processed in parallel while every key's events stay in one chunk: cut only where no open key continues. Two City Scheduling is assignment by regret: when two sites with equal capacity compete for work, ranking items by how much more one site costs than the other is the standard heuristic, and it is exact for two sites. The farthest-reach scan is the feasibility check in route planners when every stop costs the same, such as "can this electric bus reach the depot on its charging stops?". Rebuilding a queue from "how many taller people stand in front" is the decoding of an inversion table, used to rank and unrank permutations. At Rail Saathi, the goods yard's cutting plan for a mixed rake is RakeSplit, and the training-desk tool that sends new crew to Mumbai or Delhi sorts them exactly as CrewCities does. The trade-off to remember: each of these greedy rules is exact only under its own assumptions (equal costs per stop, two sites with equal capacity); when an assumption goes, the problem usually becomes DP or a flow.</p>`,
  deeper: `<p><b>Jump Game II is a BFS.</b> The levels are exactly BFS layers of the graph with an edge from i to every index in i + 1..i + nums[i]. Because every layer is a contiguous block, the queue never needs to exist: three integers describe it. The same trick works for any "reach a range from a range" problem, such as the fewest taps to water a garden (1326) or video stitching (1024), after turning each item into the range it covers.</p>
<p><b>Why the partition is optimal.</b> Let the greedy cut after positions c₁ &lt; c₂ &lt; …. Every valid partition must cut after a position at least c₁ for its first block, since a block that starts at 0 must contain the last copy of every letter it holds; by induction its k-th cut is at or after c_k. So no valid partition has more blocks than the greedy: greedy stays ahead.</p>
<p><b>Candy in O(1) extra space.</b> Instead of two arrays, walk the ratings as rising and falling slopes and add 1 + 2 + … + k for each slope, giving the peak the larger of its two slope lengths. It is a constant-space version of the same lower-bound argument.</p>
<p><b>Faster queue reconstruction.</b> Process people from the shortest instead: each one takes the (k + 1)-th empty position from the left among the positions not yet filled by shorter people (counting equal heights correctly). A Fenwick tree finds the k-th empty position in O(log n), so the rebuild is O(n log n).</p>
<p><b>More than two cities.</b> With quotas for k cities, the swap argument no longer gives a single sort key; the problem becomes a min-cost assignment, solved with min-cost flow or the Hungarian algorithm.</p>`,
  interview: {
    answer: `<p>"I'll keep one number, the farthest index I know I can reach. I scan from left to right, but only while the index is within that reach, and at each index I extend the reach to i plus nums[i]. If the reach ever covers the last index I return true; if the scan passes the reach I return false. The invariant is that every index up to reach is reachable and nothing beyond it has been reached yet. It's O(n) time and O(1) space. I wouldn't take the longest jump each time, because the longest jump can land on a zero that a shorter jump avoids, like in 2, 2, 0, 0. For the fewest jumps I'd extend the same idea to levels, like a BFS on a line: the indices reachable in k jumps form a prefix ending at end, and the next level ends at the farthest reach from that prefix, so I count a jump each time i reaches end. I'd test a single element, a zero at the start, a zero that can be jumped over, and a zero that can't."</p>`,
    followups: [
      { q: "What if you could jump backwards too, or had to pay for each jump?", a: "Backwards jumps break the prefix structure, so I'd run a real BFS over indices. With costs per jump it becomes a shortest-path or DP problem: Dijkstra, or a DP with a monotonic deque if the costs allow it." },
      { q: "How would you prove the fewest-jumps version?", a: "By induction on the levels: after k jumps no route can be past end_k, because every route's k-th landing is inside level k and the next level takes the farthest reach from all of them. The greedy is never behind, so it is optimal." }
    ]
  },
  recall: {
    line: "Reach: scan while i ≤ reach, reach = max(reach, i + nums[i]). Levels for fewest jumps. Partition: end = max last occurrence, cut at i == end. Two cities: sort by a − b. Candy: two passes, keep the max. Queue: tallest first, insert at k.",
    cards: [
      { front: "Which cue points to the farthest-reach greedy?", back: "\"Can you reach the end\" or \"fewest jumps\" when from each index you may land anywhere within a range: every landing in range is allowed, so one number, the farthest reach, summarises the past." },
      { front: "Invariant of Jump Game II by levels?", back: "Indices 0..end are exactly those reachable in at most `jumps` jumps; reach is the farthest index one more jump can reach from them." },
      { front: "Why do Candy's two passes give the minimum total?", back: "Each pass computes a lower bound every valid hand-out must meet (a rising run of length k forces 1..k); the larger bound satisfies both neighbour rules, so nothing smaller is valid." },
      { front: "Java pitfalls in these greedy problems?", back: "Partition: end = Math.max(end, last[c]), never end = last[c]. Two cities: sort a copy with Comparator.comparingInt(c -> c[0] - c[1]) only when the difference cannot overflow." }
    ]
  },
  references: [
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 6: greedy algorithms", url: "https://cses.fi/book/book.pdf" },
    { title: "USACO Guide: Introduction to Greedy Algorithms", url: "https://usaco.guide/bronze/intro-greedy" },
    { title: "Java SE 21 API: List.add(int, E)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/List.html#add(int,E)" }
  ],
  quick: [
    { type: "single", q: "Jump Game with a single variable reach. Which loop header is correct?",
      options: [
        { t: "for (int i = 0; i <= reach && i < nums.length; i++)", ok: true, why: "Only reachable indices may extend the reach, and the index at reach itself is reachable." },
        { t: "for (int i = 0; i < nums.length; i++)", ok: false, why: "Unreachable indices extend the reach too: [0, 2, 3] comes out true (P0055#w2)." },
        { t: "for (int i = 0; i < reach; i++)", ok: false, why: "It never uses the index exactly at reach; with reach starting at 0 the loop does not even run, so [1, 1, 1] is answered false." }
      ] },
    { type: "short", q: "Partition Labels on XYXZWZ: how many blocks?",
      answers: ["2", "two"], why: "X's last copy is at 2, so the first block is XYX; Z's last copy is at 5, so the second is ZWZ." },
    { type: "single", q: "Two City Scheduling: which sort key does the exchange argument justify?",
      options: [
        { t: "a − b, the extra cost of city A over city B", ok: true, why: "Swapping a pair that is out of this order lowers the total by the difference of their differences." },
        { t: "a, the fare to city A", ok: false, why: "A cheap A fare can still be much cheaper in B: [[10, 100], [20, 1000]] costs 1 010 instead of 120 (P1029#w1)." },
        { t: "min(a, b), the cheapest single fare", ok: false, why: "Booking the cheapest fares first fills one city with people who would have saved more elsewhere (P1029#w2)." },
        { t: "a + b, the total of both fares", ok: false, why: "The total says nothing about which city a person should fly to." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Can you reach the end?\" or \"the fewest jumps\" when every landing inside a range is allowed",
      "\"Split into as many parts as possible so that each letter (or key) appears in only one part\"",
      "Split people or items evenly between two options, each with its own cost",
      "Rules that compare every element with both neighbours, and a minimum total"
    ],
    not: [
      "Not when jumps have different costs or can go backwards: BFS, Dijkstra or DP",
      "Not when parts have a size limit or a cost of their own: partition DP (lesson 22.6)",
      "Not for more than two options with quotas: min-cost assignment or flow"
    ]
  },
  idea: "Keep one summary of the past that makes the next choice safe: the farthest reach, the last occurrence still to come, the cost difference, or the bound from each side.",
  invariant: "// every index in 0..reach is reachable and no index beyond reach has been reached; levels: 0..end in at most `jumps` jumps",
  correctness: `<p><b>Jump Game (loop invariant).</b> Claim: before index i is processed, every index in 0..reach is reachable, and reach is the largest j + nums[j] over the processed indices (or 0). <i>Initialisation:</i> reach = 0, and index 0 is the start. <i>Maintenance:</i> if i ≤ reach, i is reachable, so every landing up to i + nums[i] is reachable, and taking the maximum keeps the claim. <i>Termination:</i> if reach covers the last index, it is reachable. If the scan stops because i &gt; reach, every processed index jumps no farther than reach, and the unprocessed ones are unreachable, so nothing beyond reach can ever be reached: the answer is false.</p>
<p><b>Jump Game II (greedy stays ahead).</b> Let L_k be the set of indices reachable in at most k jumps. L_0 = {0}. If L_k = 0..e_k, then L_{k+1} = 0..max over j ≤ e_k of (j + nums[j]), because every landing in that range is allowed. So each level is a prefix, the loop computes e_{k+1} exactly when i reaches e_k, and the first k with e_k ≥ n − 1 is the fewest jumps. If e_{k+1} = e_k, no new index is reachable, and the end never will be.</p>
<p><b>Partition Labels.</b> A block must end at or after the last copy of each letter it contains, so the earliest possible end of the current block is <code>end</code>; the greedy cuts exactly there. By induction its k-th cut is the earliest possible k-th cut of any valid partition, so no valid partition has more blocks.</p>
<p><b>Candy.</b> Let L[i] be the length of the strictly rising run that ends at i from the left, and R[i] the same from the right. Any valid hand-out gives child i at least L[i] and at least R[i], by induction along each run. The hand-out max(L[i], R[i]) is valid: if ratings[i − 1] &lt; ratings[i], then R[i − 1] = 1, because a run rising from the right cannot pass a step up, so child i − 1 gets exactly L[i − 1] while child i gets at least L[i] = L[i − 1] + 1. The rule for right neighbours is the mirror image. A valid hand-out that meets every lower bound exactly is the minimum.</p>`,
  cost: `<p><b>Jump Game I and II.</b> One pass, O(1) work per index: O(n) time, O(1) extra space. The recursive "try every jump" is exponential when the end is unreachable (P0055#w4).</p>
<p><b>Partition Labels.</b> One pass to fill <code>last</code> (an <code>int[26]</code>), one pass to cut: O(n) time, O(1) extra space besides the output list.</p>
<p><b>Assign Cookies and Two City Scheduling.</b> The sorts dominate: <code>Arrays.sort(int[])</code> is O(n log n) in place; sorting <code>int[][]</code> rows with a comparator is TimSort, O(n log n) with up to n/2 references of buffer; the pass is O(n).</p>
<p><b>Candy.</b> Two passes and one array of n ints: O(n) time and space; the total fits in an <code>int</code> for n ≤ 2 · 10⁴ (at most about 2 · 10⁸).</p>
<p><b>Queue Reconstruction.</b> The sort is O(n log n); each <code>ArrayList.add(k, x)</code> shifts up to n references with <code>System.arraycopy</code>, so n inserts are O(n²): about 2 · 10⁶ shifted references for n = 2 000, a few milliseconds.</p>`,
  template: {
    file: "practice/templates/m21-l2.java",
    varies: `<p>What varies between problems: the <b>summary</b> you carry (a reach, a block end, a difference, a pass value), the <b>moment you commit</b> (when i reaches <code>end</code>, when the half is filled, when a pass finishes), and the <b>contract details</b>: −1 or false when the end is unreachable, letters <code>'a'</code> to <code>'z'</code> or codes <code>'A'</code> to <code>'Z'</code>, ties in the sort.</p>`
  },
  trace: {
    widget: "array", engine: "jump-reach",
    input: { nums: [2, 0, 2, 1, 3, 0, 1, 1] },
    intro: `<p>Predict, at every index, the new <code>reach</code>, and whether the index closes a level (i == end), and then the new <code>end</code> and <code>jumps</code>. Watch the two zeros, at indices 1 and 5: neither blocks anything, because another index of the same level reaches past it.</p>`,
    second: { input: { nums: [1, 2, 0, 1, 0, 3] }, columns: ["i", "reach", "end", "jumps"],
      intro: `<p>Fill the table for a second array without the visualiser: one row per step, with <code>reach</code>, <code>end</code> and <code>jumps</code>. Decide where the level method gets stuck and what it returns. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put Partition Labels in order and indent it",
    lines: [
      { code: "int[] last = new int[26];", indent: 0 },
      { code: "for (int i = 0; i < s.length(); i++) last[s.charAt(i) - 'a'] = i;", indent: 0 },
      { code: "List<Integer> sizes = new ArrayList<>();", indent: 0 },
      { code: "int start = 0, end = 0;", indent: 0 },
      { code: "for (int i = 0; i < s.length(); i++) {", indent: 0 },
      { code: "end = Math.max(end, last[s.charAt(i) - 'a']);", indent: 1 },
      { code: "if (i == end) {", indent: 1 },
      { code: "sizes.add(i - start + 1);", indent: 2 },
      { code: "start = i + 1;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return sizes;", indent: 0 }
    ],
    distractors: [
      { code: "end = last[s.charAt(i) - 'a'];", indent: 1, defect: "invariant", why: "end must only grow; assigning lets a letter that ends early pull the cut back and split another letter (PartitionBug.java)." },
      { code: "sizes.add(i - start);", indent: 2, defect: "off-by-one", why: "A block from start to i inclusive has i − start + 1 letters." },
      { code: "start = i;", indent: 2, defect: "off-by-one", why: "The next block starts after the cut, at i + 1; starting at i counts the cut letter twice." }
    ]
  },
  ladder: {
    warmup: ["P0055"],
    core: ["P0045", "P0763", "P1029"],
    stretch: ["P0135", "P0406"],
    disguised: ["RS22"],
    deeper: [
      { title: "CSES 1084 Apartments (sort both, match greedily)", url: "https://cses.fi/problemset/task/1084" },
      { title: "CSES 1074 Stick Lengths (the median as an exchange argument)", url: "https://cses.fi/problemset/task/1074" },
      { title: "AtCoder ABC 091 C 2D Plane 2N Points (greedy matching with a proof)", url: "https://atcoder.jp/contests/abc091/tasks/arc092_a" }
    ]
  },
  bugs: [{ ref: "P0055#w1" }, { ref: "P0055#w2" }, { ref: "P0045#w2" }, { ref: "P0135#w1" }],
  whatIf: [
    { q: "What if jumps could also go backwards, or each landing had a cost?", a: "The reachable set is no longer a prefix, so the reach summary breaks. Backwards jumps need a BFS over indices (Jump Game III, 1306); costs need Dijkstra or a DP over indices." },
    { q: "What if every block of the rake could hold at most L wagons?", a: "A forced cut may now be impossible, and choosing where to cut interacts with later blocks; check feasibility first, then use a DP over cut positions if you must minimise or count blocks." },
    { q: "What if the two cities had different quotas, k to A and the rest to B?", a: "The swap argument never used n/2: sort by a − b and send the first k to A. With three or more cities the single key disappears and it becomes an assignment problem." },
    { q: "What if the children stood in a circle?", a: "The ends become neighbours. Start the two passes at a child whose rating is a local minimum, where 1 candy is forced, and walk around the circle from there in both directions." }
  ],
  contrast: {
    pattern: "dp-1d",
    text: `<p><b>Farthest reach or DP over indices?</b> Jump Game has an obvious DP: can[i] is true if some earlier reachable j jumps to i, O(n²), and fewest jumps has the same shape. The greedy reach replaces it whenever every landing inside a range is allowed and costs the same, because then the reachable set is always a prefix and one number describes it. As soon as landings cost different amounts, or some landings in range are forbidden, the prefix structure is gone and you are back to DP (or Dijkstra) over indices, as in the "cheapest hops" problems of module 23.</p>`
  }
};
