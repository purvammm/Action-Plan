// Lesson 22.2 · One-dimensional DP. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m22-l2/.
const bx = j => 150 + j * 62;                                            // left edge of box j in a shape row
const box = (j, y, label, cls) => `<rect class="${cls}" x="${bx(j)}" y="${y}" width="54" height="30" rx="5"/><text class="t-s" x="${bx(j) + 27}" y="${y + 20}" text-anchor="middle">${label}</text>`;
const arcIn = (from, to, y, depth, label) => `<path class="ar" d="M ${bx(from) + 27} ${y} Q ${(bx(from) + bx(to)) / 2 + 27} ${y - depth} ${bx(to) + 22} ${y - 1}"/>${label ? `<text class="t-s" x="${(bx(from) + bx(to)) / 2 + 27}" y="${y - depth / 2 - 6}" text-anchor="middle">${label}</text>` : ""}`;
const HOUSES = [0, 1, 2, 3, 4, 5].map(k => [110 + 70 * Math.cos(Math.PI / 2 - k * Math.PI / 3), 120 - 70 * Math.sin(Math.PI / 2 - k * Math.PI / 3)]);

export default {
  id: "m22-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m22-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Many DP problems walk along a line: stairs, houses on a street, nights on a roster, the digits of a string, the amounts up to a total. The state is one number per position, "the best (or the number of ways) for the first i things", and the transition looks only at what happens to the last thing. Four shapes cover most of these problems: the last move, taking or skipping the last item, the last piece of a string, and the last unit of an amount.</p>`,
  analogy: {
    text: `<p>Laying a garden path of n slabs with slabs one or two units long. However the first part of the path was laid, the path ends with either a short slab or a long one. So the number of paths of length n is the number of length n − 1 (then a short slab) plus the number of length n − 2 (then a long slab), and you never need to remember how the earlier slabs were arranged.</p>`,
    limit: `<p>For slabs only the length laid so far matters; once a rule depends on more of the history (no two long slabs in a row, a colour that must change), the state has to carry that extra fact as well, as the stock states of lesson 22.3 do.</p>`
  },
  how: `<p><b>The recipe.</b> Index the state by a prefix length i (the first i items, so <code>dp[0]</code> is the empty prefix) or by an amount v. Ask what can happen to the <i>last</i> item or unit; each answer leaves a shorter prefix or a smaller amount, and the transition combines those cells. The order is then always increasing, and the answer sits in the last cell. Four shapes recur.</p>
<p><b>Shape 1: the last move</b> (Climbing Stairs 70, Min Cost Climbing Stairs 746). A position is reached by its last move, of one or two steps: <code>ways[i] = ways[i − 1] + ways[i − 2]</code> to count, a minimum of the two totals to optimise. The counting and the optimising versions share the state and the order; <code>+</code> becomes <code>min</code>, and the base case changes from "one way to stand still" to "no cost to stand still". If you want to see the optimising table again after the warm-up of lesson 22.1, step through <a href="#/dev/widgets?e=dp/min-cost-climb&amp;input={cost:[10,15,20,5,10]}">min cost climbing stairs in the visualiser</a>.</p>
<p><b>Shape 2: take or skip the last item</b> (House Robber 198 and 213). You choose items along a line under a rule that forbids some neighbours. In the worked example a Rail Saathi track gang earns <code>revenue[i]</code> for working night i but must rest the next k nights afterwards. State: <code>best[i]</code> = the most revenue from the first i nights. The last night, i − 1, is either a rest night, leaving <code>best[i − 1]</code>, or a working night, which forces the k nights before it to be rest nights and leaves <code>revenue[i − 1] + best[i − 1 − k]</code> (0 if that index is negative). So <code>best[i] = max(skip, take)</code>. The first diagram's second row shows the two arrows for k = 2. Taking the best-looking nights greedily fails, because a working night blocks its neighbours: the table compares both options at every night instead.</p>
<p><b>A circle.</b> If the items stand in a circle, the first and the last are neighbours too (213). In every valid plan at least one of them is skipped, so the answer is the larger of two line problems: without the first item, and without the last one (second diagram).</p>
<p><b>Shape 3: the last piece of a string</b> (Decode Ways 91). A string is cut into pieces that each must be valid, and you count the cuttings. State: <code>ways[i]</code> = the number of ways to cut the first i characters. The last piece is <code>s[j..i)</code> for some j, and each valid last piece adds <code>ways[j]</code>. In the worked example, platform numbers 1 to 12 were printed without separators: a one-digit piece is valid unless it is <code>'0'</code>, and a two-digit piece only if it is 10, 11 or 12. <code>ways[0] = 1</code>, because the empty prefix has exactly one cutting, the one with no pieces; without it, no string could ever be counted. Validity rules are where the bugs are: a lone <code>'0'</code>, a two-digit piece with a leading zero, and the largest allowed piece.</p>
<p><b>Shape 4: the last unit of an amount</b> (Perfect Squares 279). The fewest perfect squares that add up to n: the state is the amount, <code>dp[v]</code> = the fewest squares with sum v, and the last square can be any q² ≤ v, so <code>dp[v] = 1 + min over q of dp[v − q²]</code>. The cell reads cells far to the left, not only its neighbours, so the whole array is kept. "The largest square first" is a greedy rule, and it is first wrong at 12: greedy takes 9 + 1 + 1 + 1, while 4 + 4 + 4 needs three. With squares as coins this is exactly the fewest-coins table of lesson 22.4, which the trace below fills.</p>
<p><b>Counting against optimising.</b> The same state can count or optimise. Counting adds over the last choices, so those choices must split the plans into groups that do not overlap (a cutting has exactly one last piece), and the empty plan counts as 1. Optimising takes a minimum or maximum, the empty plan costs 0, and states that no plan reaches need a sentinel. Counts grow exponentially: the number of ways to climb 46 stairs is 2 971 215 073, which no longer fits in an <code>int</code> (<code>GangOneNight.java</code> prints it as −1 323 752 223). Use <code>long</code>, or work modulo 10⁹ + 7 when the problem asks for it.</p>
<p><b>Space.</b> Shapes 1 to 3 read a fixed window (two cells, k + 1 cells, two cells), so a few rolling variables replace the array: compute the new value first, then shift. Shape 4 reads arbitrary earlier amounts, so it keeps the array.</p>`,
  diagrams: [
    {
      id: "four-shapes", title: "Four one-dimensional shapes: what the last element reads",
      alt: "Four rows. Row 1, the last move: cells ways[i − 2], ways[i − 1] and ways[i], with arrows from both earlier cells into ways[i], one step and two steps. Row 2, take or skip with two rest nights: cells best[i − 3] to best[i]; an arrow labelled skip from best[i − 1] and an arrow labelled take from best[i − 3]. Row 3, the last piece: the digits 1, 1, 2, 1 of a platform string; the last piece is the 1, which reads ways[3], or 21, which is not a platform number. Row 4, the last unit: cells dp[v − 9], dp[v − 4], dp[v − 1] and dp[v], with arrows from all three into dp[v], the last square being 9, 4 or 1.",
      svg: `<svg viewBox="0 0 620 330" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="8" y="48">last move</text>
${box(0, 30, "i − 2", "c-box")}${box(1, 30, "i − 1", "c-box")}${box(2, 30, "ways[i]", "c-hl")}
${arcIn(1, 2, 30, 18, "")}${arcIn(0, 2, 30, 34, "")}
<text class="t-s" x="350" y="50">ways[i − 1] + ways[i − 2]</text>
<text class="t t-b" x="8" y="128">take or skip</text>
<text class="t-s" x="8" y="146">(rest k = 2)</text>
${box(0, 110, "i − 3", "c-alt")}${box(1, 110, "i − 2", "c-mute")}${box(2, 110, "i − 1", "c-alt")}${box(3, 110, "best[i]", "c-hl")}
${arcIn(2, 3, 110, 18, "skip")}${arcIn(0, 3, 110, 44, "take")}
<text class="t-s" x="420" y="130">max(skip, revenue + take)</text>
<text class="t t-b" x="8" y="208">last piece</text>
${box(0, 190, "1", "c-box")}${box(1, 190, "1", "c-box")}${box(2, 190, "2", "c-alt")}${box(3, 190, "1", "c-hl")}
<path class="ln" d="M ${bx(3)} 228 L ${bx(3) + 54} 228"/><path class="ln" d="M ${bx(2)} 236 L ${bx(3) + 54} 236"/>
<text class="t-s" x="420" y="204">piece "1": + ways[3]</text>
<text class="t-s" x="420" y="222">piece "21": not 1..12</text>
<text class="t t-b" x="8" y="292">last unit</text>
${box(0, 274, "v − 9", "c-box")}${box(1, 274, "v − 4", "c-box")}${box(2, 274, "v − 1", "c-box")}${box(3, 274, "dp[v]", "c-hl")}
${arcIn(2, 3, 274, 16, "")}${arcIn(1, 3, 274, 30, "")}${arcIn(0, 3, 274, 46, "")}
<text class="t-s" x="420" y="294">1 + min of the three</text>
</svg>`
    },
    {
      id: "circle", title: "A circle of items becomes two lines",
      alt: "Six houses 0 to 5 stand in a circle, and house 5 is a neighbour of house 0. Every valid choice skips house 0 or house 5, so the best circular choice is the larger of the best choice on the line 0 to 4 and the best choice on the line 1 to 5.",
      svg: `<svg viewBox="0 0 620 240" xmlns="http://www.w3.org/2000/svg">
<circle class="ln" cx="110" cy="120" r="70"/>
${HOUSES.map(([x, y], k) => `<circle class="${k === 0 || k === 5 ? "c-alt" : "c-box"}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="18"/><text class="t" x="${x.toFixed(1)}" y="${(y + 5).toFixed(1)}" text-anchor="middle">${k}</text>`).join("")}
<text class="t-s" x="30" y="226">0 and 5 are neighbours</text>
<text class="t t-b" x="250" y="60">line without 5</text>
${[0, 1, 2, 3, 4].map(k => `<rect class="c-box" x="${250 + k * 46}" y="72" width="40" height="30" rx="5"/><text class="t" x="${270 + k * 46}" y="92" text-anchor="middle">${k}</text>`).join("")}
<text class="t t-b" x="250" y="150">line without 0</text>
${[1, 2, 3, 4, 5].map((k, j) => `<rect class="c-box" x="${250 + j * 46}" y="162" width="40" height="30" rx="5"/><text class="t" x="${270 + j * 46}" y="182" text-anchor="middle">${k}</text>`).join("")}
<text class="t-s" x="250" y="222">answer = max(best of line 1, best of line 2)</text>
</svg>`
    }
  ],
  example: {
    title: "Three shapes on Rail Saathi data: a rest rule, printed platform numbers, and squares",
    tabs: [
      { label: "LineDp.java", file: "practice/examples/m22-l2/LineDp.java",
        output: "revenue = [5, 1, 8, 6, 2, 9, 3, 7]\nrest 0 nights: best = [0, 5, 6, 14, 20, 22, 31, 34, 41], worked [0, 1, 2, 3, 4, 5, 6, 7]\nrest 2 nights: best = [0, 5, 5, 8, 11, 11, 17, 17, 18], worked [0, 3, 7]\nreadings of 1121: 3\nreadings of 1012: 2\nreadings of 1001: 0\nreadings of 12121: 4\nfewest squares 1..13: [1, 2, 3, 1, 2, 3, 4, 2, 1, 2, 3, 3, 2]\nlargest square first is first wrong at 12: greedy 4, best 3\n" }
    ],
    note: `<p>Run it with <code>java --source 21 LineDp.java</code>. With no rest rule (k = 0) the gang works every night and earns the total, 41; with two rest nights the table keeps 18 from nights 0, 3 and 7, found by walking back: a cell equal to its left neighbour means the night was skipped, otherwise the night was worked and the walk jumps k + 1 cells. "1121" has three readings (1 1 2 1, 11 2 1 and 1 12 1, because 21 is not a platform), and "1001" has none, because neither 0 nor 00 nor 01 is a platform. The square table shows the greedy failure at 12. The rest rule of exactly one night is left for you in Try it.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Same revenues, <code>[5, 1, 8, 6, 2, 9, 3, 7]</code>, but the gang must rest exactly one night after a working night, so no two neighbouring nights. What is the most revenue? Fill <code>best[1..8]</code> on paper with <code>best[i] = max(best[i − 1], revenue[i − 1] + best[i − 2])</code>.</p>`,
      answer: "29", accept: ["29"],
      explain: `<p><code>best</code> = [0, 5, 5, 13, 13, 15, 22, 22, 29]: nights 0, 2, 5 and 7 give 5 + 8 + 9 + 7 = 29. <code>GangOneNight.java</code> prints <code>rest 1 night: best = 29</code>. Taking every other night from night 0 gives 5 + 8 + 2 + 3 = 18, and from night 1 gives 1 + 6 + 9 + 7 = 23: alternating is a greedy rule, not the DP.</p>` },
    { type: "choose", q: `<p>The track gang's nights now form a weekly cycle: night 6 is followed by night 0 of the same roster, so they are neighbours. How do you get the best revenue with the no-two-neighbours rule?</p>`,
      options: [
        { t: "Run the line DP on nights 0..5 and on nights 1..6, and take the larger result", ok: true, why: "Every valid cyclic plan rests on night 0 or night 6, so it is a valid plan of one of the two lines, and every plan of either line is valid on the cycle." },
        { t: "Run the line DP once on nights 0..6 and subtract the smaller of revenue[0] and revenue[6] if both were taken", ok: false, why: "Removing one night afterwards may leave a plan that is no longer the best: a different plan could have done better without that night." },
        { t: "Always rest on night 0, then run the line DP on nights 1..6", ok: false, why: "That throws away every plan that works night 0, which may be the best one." },
        { t: "Run the line DP on nights 0..6 twice, once forwards and once backwards", ok: false, why: "Both runs solve the same line problem, so neither sees that night 0 and night 6 clash." }
      ] },
    { type: "fill", q: `<p>Complete the condition for a two-digit last piece in the platform-number count (valid pieces 10, 11 and 12).</p>`,
      code: "for (int i = 1; i <= n; i++) {\n    if (s.charAt(i - 1) != '0') ways[i] += ways[i - 1];\n    if (i >= 2 && ___) ways[i] += ways[i - 2];\n}",
      answer: "s.charAt(i - 2) == '1' && s.charAt(i - 1) <= '2'",
      accept: ["s.charAt(i - 2) == '1' && s.charAt(i - 1) <= '2'", "s.charAt(i-2)=='1'&&s.charAt(i-1)<='2'", "s.charAt(i - 2) == '1' && s.charAt(i - 1) < '3'"],
      explain: `<p>The two-digit piece is <code>s[i − 2..i)</code>: its first digit must be 1 and its second at most 2. Writing <code>s.charAt(i - 2) != '0'</code> would accept 13 to 99, and swapping the two indices reads the digits in the wrong order. Characters compare by their codes, and '0' to '9' are consecutive, so <code>&lt;= '2'</code> means 0, 1 or 2.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m22-l2/GangOneNight.java", run: true, output: "rest 1 night: best = 29\nways[45] as int = 1836311903\nways[46] as int = -1323752223\n" }
  ],
  mistakes: [
    { mistake: `<p>Taking every other item, or the largest items first, for a no-neighbours rule.</p>`, fix: `<p>A working night blocks its neighbours, so the best set need not alternate: on <code>[2, 1, 1, 2]</code> the best is 2 + 2 from the two ends (P0198#w1). Compare skip and take at every position with the table.</p>` },
    { mistake: `<p>Rolling two variables in the wrong order.</p>`, fix: `<p>Compute <code>next = max(cur, prev + x)</code> first, then <code>prev = cur; cur = next;</code>. Assigning <code>prev = cur</code> before computing loses <code>best[i − 2]</code> (P0198#w2). Trace two items by hand whenever you shift variables.</p>` },
    { mistake: `<p>Base cases that assume at least two items.</p>`, fix: `<p>A table that sets <code>best[1] = max(nums[0], nums[1])</code> throws <code>ArrayIndexOutOfBoundsException</code> on one item (P0198#w4). The prefix form with <code>best[0] = 0</code> and <code>best[max(0, i − 2)]</code> needs no special case.</p>` },
    { mistake: `<p>Treating a lone <code>'0'</code>, or a two-digit piece with a leading zero, as a valid piece.</p>`, fix: `<p>Write the validity rule down before the loop: a one-digit piece must not be 0, and a two-digit piece must lie in the allowed range, which excludes "06". Test "10", "06" and the largest piece (P0091#w1, P0091#w2, P0091#w3).</p>` },
    { mistake: `<p>Counting in an <code>int</code> without checking the growth.</p>`, fix: `<p>Counts of line plans grow like Fibonacci numbers: 46 stairs already give 2 971 215 073 ways, beyond 2³¹ − 1. Use <code>long</code>, or reduce modulo 10⁹ + 7 after every addition when asked.</p>` }
  ],
  production: `<p>One-dimensional DPs over positions run wherever a sequence has to be cut or labelled. Languages written without spaces between words, such as Japanese and Thai, are split into words by tokenisers that score the candidate words at every position and pick the best path through the string, the "last piece" DP with costs instead of counts; Japanese tokenisers such as MeCab do this with a Viterbi search over a lattice of dictionary words. Compressors in the LZ77 family decide, at their highest levels, how to split the input into literals and back-references with an "optimal parser", a DP over input positions that minimises the encoded size; zstd's strongest strategies use one. Crew-rostering systems encode rest rules like this lesson's gang: after a night shift, the next k nights are rest, and the roster with the best coverage is a take-or-skip DP per employee inside a larger optimiser. In the Rail Saathi capstone the same table decides which maintenance nights a gang takes, and the readings count checks whether a printed platform list is ambiguous before it is sent to the station displays.</p>`,
  deeper: `<p><b>Run-length rules.</b> "At least k rest nights after each working night" needed only the prefix length. "At most r working nights in a row" is different: the last night's choice depends on how long the current run is, so the state becomes <code>best[i][run]</code>. When a rule is about the recent past, the state remembers exactly that much of it.</p>
<p><b>House Robber III.</b> On a tree (lesson 14.7) the same two choices become a pair returned by every subtree: the best with its root taken, and the best with it skipped. A taken node's children must be skipped; a skipped node's children are free.</p>
<p><b>Perfect squares faster.</b> The DP is O(n √n). A BFS over remainders (each level subtracts one square) stops at the first level that reaches 0. Number theory finishes it in O(√n): by Lagrange's four-square theorem every n is a sum of at most four squares, and by Legendre's three-square theorem n needs four exactly when it has the form 4ᵃ(8b + 7); otherwise test for one square and for two.</p>
<p><b>Decode Ways II</b> (639) adds a wildcard digit; each case of the last piece is multiplied by the number of digits the wildcard can stand for, and the counts are kept modulo 10⁹ + 7. The state is unchanged; only the transition grows.</p>`,
  interview: {
    answer: `<p>"The items are in a line and each choice only constrains nearby items, so I'd use a 1-D DP over prefixes. State: best of i is the most revenue from the first i nights. The last night is either rested, which leaves best of i minus 1, or worked, which forces the k nights before it to be rest nights and leaves its revenue plus best of i minus 1 minus k, or zero if that index is negative. So best of i is the max of the two, best of 0 is 0, I fill i upwards and the answer is best of n. It's correct by induction: every valid plan for the first i nights falls into exactly one of those two cases, and each case's rest is an optimal plan for a shorter prefix. That's O(n) time, and since each cell reads only the last k plus 1 cells I can keep a small ring for O(k) space. Greedy choices like taking the best nights or alternating fail on small inputs. If the nights were a cycle I'd run it twice, once without the first night and once without the last, because one of them is always rested."</p>`,
    followups: [
      { q: "How would you also return which nights to work?", a: "Keep the full best array. Walk back from n: if best[i] equals best[i − 1], night i − 1 was rested; otherwise it was worked and the walk jumps to i − 1 − k. That is O(n) extra time." },
      { q: "What changes if you count the valid rosters instead?", a: "Same state and order, but add instead of max: ways[i] = ways[i − 1] + ways[i − 1 − k], with ways[0] = 1 for the empty roster, and use long or a modulus because counts grow exponentially." }
    ]
  },
  recall: {
    line: "1-D DP: state = the first i items (or the amount v); the last element decides: last move, take or skip, last piece, last unit. Counting adds with dp[0] = 1, optimising takes min or max; roll the window, keep the array for amounts.",
    cards: [
      { front: "Which statement cues point to a one-dimensional DP over prefixes?", back: "A line of items (steps, houses, nights, digits) where each choice only constrains its neighbours: \"no two adjacent\", \"cut into valid pieces\", \"steps of 1 or 2\", \"the fewest pieces that sum to n\"." },
      { front: "Take or skip with k rest items after each taken one: the transition?", back: "best[i] = max(best[i − 1], value[i − 1] + best[max(0, i − 1 − k)]), with best[0] = 0." },
      { front: "Why is ways[0] = 1 in a counting DP over prefixes?", back: "The empty prefix has exactly one cutting, the one with no pieces; every cutting of a longer prefix extends it, so 0 would make every count 0." },
      { front: "How do you handle items arranged in a circle?", back: "One of the first and last items is always skipped, so solve the line without the first and the line without the last, and take the larger." },
      { front: "Java pitfall when counting line plans?", back: "Counts grow like Fibonacci numbers: ways for 46 stairs is 2 971 215 073, which overflows an int. Use long or reduce modulo 10⁹ + 7." }
    ]
  },
  references: [
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 7: Dynamic programming", url: "https://cses.fi/book/book.pdf" },
    { title: "Jeff Erickson, Algorithms, chapter 3: Dynamic Programming (text segmentation)", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/book/03-dynprog.pdf" }
  ],
  quick: [
    { type: "single", q: "In a DP that counts the ways to cut the first i characters into valid pieces, what does ways[0] = 1 mean?",
      options: [
        { t: "The empty prefix can be cut in exactly one way, with no pieces", ok: true, why: "Every cutting of a longer prefix is an empty cutting extended by pieces; the base case counts that empty start once." },
        { t: "The first character is a valid piece", ok: false, why: "That is a fact about ways[1], which depends on the character." },
        { t: "It is a placeholder; any value works because it is overwritten", ok: false, why: "ways[0] is read by ways[1] and ways[2]; with 0 every count would be 0." }
      ] },
    { type: "short", q: "What is the fewest number of perfect squares that add up to 12?",
      answers: ["3", "three"], why: "4 + 4 + 4. Taking the largest square first gives 9 + 1 + 1 + 1, four squares: 12 is the smallest amount where that greedy rule fails." },
    { type: "single", q: "Houses stand in a circle and no two neighbours may both be chosen. Why are two line runs enough?",
      options: [
        { t: "Every valid choice skips the first house or the last one, so it is a valid choice of one of the two lines", ok: true, why: "The first and last houses are neighbours, so they cannot both be chosen; and any line plan is also valid on the circle." },
        { t: "Because the best choice always contains the first house", ok: false, why: "The best choice may skip the first house; that is why the second line exists." },
        { t: "Because a circle has twice as many houses as a line", ok: false, why: "It has the same houses; only one extra neighbour pair, first and last, is added." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "A line of items (steps, houses, nights, digits) where each choice only constrains its neighbours or the next few items",
      "\"No two adjacent\", \"rest k nights\", \"steps of 1 or 2\", \"cut the string into valid pieces\", \"the fewest pieces that add up to n\"",
      "One number is asked: the most, the least or the number of ways, possibly modulo 10⁹ + 7",
      "n up to 10⁵ or 10⁶, so O(n), O(n · k) or O(n √n)"
    ],
    not: [
      "Not when items carry a weight and a value under a capacity: knapsack, lesson 22.4",
      "Not when the answer is the best contiguous block: the state is \"ending at i\", Kadane, lesson 22.3",
      "Not when the next choice depends on the value of the last chosen item rather than its position: LIS, lesson 22.5"
    ]
  },
  idea: "Index the state by a prefix length or an amount, and let the last element decide the transition: the last move, take or skip, the last piece or the last unit.",
  invariant: "// before night i: best[j] is the most revenue from the first j nights for every j < i (only the last k + 1 cells are still read)",
  correctness: `<p><b>Take or skip</b> (induction on i). <i>Base:</i> <code>best[0] = 0</code>, the empty plan. <i>Step:</i> a valid plan for the first i nights either rests on night i − 1 or works it. If it rests, the plan restricted to the first i − 1 nights is valid, so it earns at most <code>best[i − 1]</code>. If it works night i − 1, the rule forces nights i − 1 − k to i − 2 to be rest nights, so the rest of the plan is a valid plan for the first i − 1 − k nights and earns at most <code>best[i − 1 − k]</code>; any such plan plus night i − 1 is valid, because the k nights between are rested. Every plan is in exactly one case, and the best of each case is achievable, so <code>best[i] = max(skip, take)</code> is the optimum. <i>Termination:</i> <code>best[n]</code> is the answer.</p>
<p><b>The circle.</b> In a valid cyclic plan the first and last items are neighbours, so at least one is skipped; the plan is then a valid plan of the line without that item, and conversely every plan of either line is valid on the circle (its end items are not both taken). The maximum over the two lines is therefore the cyclic optimum.</p>
<p><b>The last piece</b> (counting). The cuttings of the first i characters fall into disjoint groups by the length of their last piece. A group with a valid last piece <code>s[j..i)</code> is in one-to-one correspondence with the cuttings of the first j characters, so it has <code>ways[j]</code> members, and a group with an invalid last piece is empty. Summing the groups counts every cutting exactly once; <code>ways[0] = 1</code> covers the empty start.</p>
<p><b>The last unit.</b> A best way to write v as a sum of squares has a last square q², and the rest is a best way to write v − q² (otherwise replace it by a better one and shrink the total). So <code>dp[v] = 1 + min dp[v − q²]</code>, by induction on v.</p>`,
  cost: `<p><b>Take or skip:</b> n cells, O(1) each: O(n) time, O(n) for the table, O(k) with a ring of the last k + 1 values (O(1) for k = 1), but no walk back without the table. <b>Circle:</b> two line runs plus two <code>Arrays.copyOfRange</code> copies of O(n) each, still O(n). <b>Last piece:</b> n cells, each testing pieces of length 1 and 2 with O(1) <code>charAt</code> calls: O(n) time; with pieces up to length L and <code>substring</code> tests it becomes O(n · L²), because each substring copies its characters (lesson 2.3). <b>Last unit:</b> n cells, each trying up to √v squares: O(n √n) time and O(n) memory; n = 10⁴ is about 10⁶ steps. <b>Overflow:</b> counts double roughly every 1.4 positions (Fibonacci growth), so an <code>int</code> overflows after about 46 positions and a <code>long</code> after about 92.</p>`,
  template: {
    file: "practice/templates/m22-l2.java",
    varies: `<p>What varies: the <b>shape</b> (last move, take or skip, last piece, last unit), the <b>rule</b> that decides which cell a choice reads (the gap k, the valid pieces, the allowed units), and the <b>combine</b> operation (<code>max</code> for the most, <code>min</code> for the fewest, <code>+</code> for counts, with <code>long</code> or a modulus). For a circle, wrap the line version twice. The prefix form with <code>dp[0]</code> for the empty prefix avoids special cases for one or two items.</p>`
  },
  trace: {
    widget: "dp", engine: "coin-change",
    input: { coins: [1, 4, 9], amount: 12 },
    intro: `<p>Shape 4 on Perfect Squares (LeetCode 279): the fewest perfect squares that add up to 12. The squares 1, 4 and 9 are the "coins", each usable again, so the table is the fewest-coins table that lesson 22.4 builds on. Predict every cell: for amount a and last square c, is <code>dp[a − c] + 1</code> better than the best so far? Watch amount 12, where the largest square loses.</p>`,
    second: { input: { coins: [1, 4], amount: 6 }, columns: ["a", "c", "dp"],
      intro: `<p>Fill the table for squares 1 and 4 up to 6, without the visualiser: one row per (amount, last square) pair that the loop tries, with the whole <code>dp</code> array after that line (the sentinel for "not reached yet" is amount + 1 = 7). Then check it.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks: counting the readings of a printed platform list (platforms 1 to 12)",
    code: "long[] ways = new long[n + 1];\nways[0] = [[1]];\nfor (int i = 1; i <= n; i++) {\n    if (s.charAt(i - 1) != '0') ways[i] += ways[[[2]]];\n    if (i >= 2 && s.charAt(i - 2) == '1' && s.charAt(i - 1) <= '2') ways[i] += ways[[[3]]];\n}\nreturn ways[[[4]]];",
    blanks: [
      { answer: "1", options: ["1", "0", "-1"], why: "The empty prefix has exactly one reading; with 0 every count stays 0." },
      { answer: "i - 1", options: ["i - 1", "i", "i - 2"], why: "A one-digit last piece leaves the first i − 1 digits to be read." },
      { answer: "i - 2", options: ["i - 2", "i - 1", "i"], why: "A two-digit last piece leaves the first i − 2 digits." },
      { answer: "n", options: ["n", "n - 1", "0"], why: "ways[n] covers the whole string; ways[n − 1] would leave the last digit out." }
    ]
  },
  ladder: {
    warmup: ["P0746"],
    core: ["P0198", "P0213", "P0091"],
    stretch: ["P0279"],
    disguised: ["CSES1637"],
    deeper: [
      { title: "Codeforces 455A Boredom (take or skip over values)", url: "https://codeforces.com/problemset/problem/455/A" },
      { title: "Codeforces 474D Flowers (counting with groups of k, modulo 10⁹ + 7)", url: "https://codeforces.com/problemset/problem/474/D" },
      { title: "AtCoder Educational DP Contest B Frog 2", url: "https://atcoder.jp/contests/dp/tasks/dp_b" }
    ]
  },
  bugs: [{ ref: "P0198#w1" }, { ref: "P0198#w2" }, { ref: "P0091#w1" }, { ref: "P0091#w2" }],
  whatIf: [
    { q: "What if some nights had negative revenue (working them costs money)?", a: "Nothing changes: skipping is always allowed, so the max simply never takes a negative night unless forced. If the problem demanded at least one working night, start best at a very negative value instead of 0." },
    { q: "What if the rule were \"at most two working nights in a row\" instead of rest nights?", a: "The prefix length is no longer enough: the state must remember the current run, best[i][run] with run = 0, 1, 2. That is still O(n) with three values per night." },
    { q: "What if the pieces of the string came from a dictionary of words of any length?", a: "The last piece can be any dictionary word ending at i, so the transition tries every length up to the longest word: word break, O(n · L) lookups, lesson 22.6." },
    { q: "What if n were 10⁶ and the count were needed modulo 10⁹ + 7?", a: "The same recurrence with rolling variables and a modulus after every addition; keep the values in long so that the sum of two residues cannot overflow." }
  ],
  contrast: {
    pattern: "greedy",
    text: `<p><b>Greedy or a 1-D DP?</b> Rules such as "take every other house", "take the largest square first" or "read the longest valid piece first" are greedy, and they fail on tiny inputs: <code>[2, 1, 1, 2]</code> for houses, 12 for squares. The cue for DP is that a choice at one position changes which choices remain at the next one or two, and no exchange argument shows the local choice is safe. The table tries both options at every position for O(1) extra work, so when you cannot prove the greedy rule in a few minutes, write the DP.</p>`
  }
};
