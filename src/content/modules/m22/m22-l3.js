// Lesson 22.3 · Kadane and state machines. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m22-l3/.
const EARN = [3, -5, 4, -1, 2, 6, -9, 4, 3, -2];
const CUR = [3, -2, 4, 3, 5, 11, 2, 6, 9, 7];
const BESTK = [3, 3, 4, 4, 5, 11, 11, 11, 11, 11];
const kx = i => 76 + i * 54;
const strip = (y, vals, cls) => vals.map((v, i) => `<rect class="${cls(i)}" x="${kx(i)}" y="${y}" width="48" height="30" rx="5"/><text class="t" x="${kx(i) + 24}" y="${y + 20}" text-anchor="middle">${v}</text>`).join("");
const node = (x, y, label, sub) => `<circle class="c-hl" cx="${x}" cy="${y}" r="46"/><text class="t t-b" x="${x}" y="${y - 2}" text-anchor="middle">${label}</text><text class="t-s" x="${x}" y="${y + 16}" text-anchor="middle">${sub}</text>`;
const loop = (x, y, label) => `<path class="ar" d="M ${x - 16} ${y - 43} C ${x - 46} ${y - 100} ${x + 46} ${y - 100} ${x + 18} ${y - 45}"/><text class="t-s" x="${x}" y="${y - 92}" text-anchor="middle">${label}</text>`;

export default {
  id: "m22-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m22-l2", "m05-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Some DP states describe where you stand right now rather than everything before you. For the best stretch of consecutive days, the useful number is "the best stretch that ends today": it either starts today or extends yesterday's. For buying and selling a share, the useful numbers are "the best cash if I end today holding a share" and "the best cash if I end today holding none". Each day you compute these few numbers from yesterday's, like moving between the states of a small machine.</p>`,
  analogy: {
    text: `<p>A shopkeeper keeps a ledger with two columns every evening: the most cash she could have if she ends the day with a tanker contract in stock, and the most if she ends it with none. Tonight's "in stock" is yesterday's "in stock" (she kept it) or yesterday's "none" minus today's price (she bought). Tonight's "none" is yesterday's "none" (she waited) or yesterday's "in stock" plus today's price (she sold). Two numbers a day are enough to know the best she could have done.</p>`,
    limit: `<p>Each column is the best over all possible histories, not the history she actually lived; to know which days to buy and sell you must also record the winning choices, as in lesson 22.1.</p>`
  },
  how: `<p><b>A state that ends here.</b> For the largest sum of a contiguous subarray (LeetCode 53), a prefix state such as "the best subarray inside the first i elements" has no simple transition, because the best subarray may or may not touch the end. Change the state: <code>cur[i]</code> = the largest sum of a subarray that <i>ends exactly at</i> i. Such a subarray is either <code>nums[i]</code> alone or a subarray ending at i − 1 followed by <code>nums[i]</code>, and the best of the latter is <code>cur[i − 1] + nums[i]</code>. So <code>cur[i] = max(nums[i], cur[i − 1] + nums[i])</code>: start afresh when the run so far only hurts, extend it otherwise. The answer is not the last cell but the best over all cells, because the best subarray ends somewhere (question 5 of the method). Keeping only <code>cur</code> and <code>best</code> in two variables is Kadane's algorithm: O(n) time and O(1) space. Start both from <code>nums[0]</code>, not from 0, or an all-negative array returns 0, the sum of an empty subarray that the contract does not allow. You can step through it in the <a href="#/dev/widgets?e=dp/kadane&amp;input={nums:[3,-5,4,-1,2,6,-9,4,3,-2]}">Kadane visualiser</a> on the worked example's earnings.</p>
<p><b>When one number per index is not enough</b> (Maximum Product Subarray, 152). Multiplying by a negative number turns the smallest product into the largest. So keep two states that end here, <code>hi</code> and <code>lo</code>, the largest and the smallest product of a subarray ending at i, and compute both new values from both old ones: <code>hi = max(x, x · hi, x · lo)</code> and <code>lo = min(x, x · hi, x · lo)</code>. A 0 resets both. The rule behind it is general: if the best value at i cannot be built from the best value at i − 1 alone, add the state that it can be built from.</p>
<p><b>Circular arrays</b> (918). A subarray of a circle either does not wrap, which Kadane finds, or wraps around the end, in which case it is the whole array minus a non-wrapping middle part. The best wrapping sum is therefore the total minus the <i>smallest</i> subarray sum, which the same machine finds with <code>min</code>. The answer is the larger of the two, with one exception: if every number is negative, the total minus the smallest sum is the empty subarray, so return Kadane's answer.</p>
<p><b>The stock problems as one machine.</b> Each day you end in one of a few situations, and each situation's value is the best cash of any plan that ends the day in it. With any number of trades (122) there are two: <code>hold</code> (you own one share) and <code>free</code> (you own none). The moves are keep, buy, rest and sell: <code>hold = max(hold, free − price)</code> and <code>free = max(free, hold + price)</code>. Every variant changes the machine, not the method:</p>
<ul>
<li><b>One trade</b> (121): a buy may only start from zero cash, <code>hold = max(hold, −price)</code>, which is the running minimum price.</li>
<li><b>A fee per trade</b> (714): the sell move pays it, <code>free = max(free, hold + price − fee)</code>.</li>
<li><b>A cooldown</b> (309): a sale moves you to a third state, <code>sold</code>, and the next day you can only rest, so <code>hold = max(hold, rest − price)</code>, <code>sold = hold + price</code>, <code>rest = max(rest, sold)</code> (second diagram).</li>
<li><b>At most k trades</b> (123, 188): one pair of states per trade number, <code>buy[j] = max(buy[j], sell[j − 1] − price)</code> and <code>sell[j] = max(sell[j], buy[j] + price)</code>. If 2k is at least the number of days, the limit can never bind, so use the unlimited machine.</li>
</ul>
<p><b>Take or skip is a machine too.</b> House Robber from lesson 22.2 has two situations after each house: the last house was robbed, or it was not. "Robbed" comes only from "not robbed" plus this house, and "not robbed" from the better of the two: the same shape as hold and free. Step through it again in the <a href="#/dev/widgets?e=dp/house-robber&amp;input={nums:[5,1,8,6,2,9,3,7]}">House Robber visualiser</a> on lesson 22.2's revenues and watch the two-variable version at the end.</p>
<p><b>Base cases and the update order.</b> On day 0, <code>hold = −prices[0]</code>, <code>free = 0</code>, and a state that is impossible on day 0, such as <code>sold</code>, gets a sentinel that can never win (<code>Integer.MIN_VALUE</code>, only ever compared, never added to). Each day, compute every new value from yesterday's values and only then assign them, as the worked example does; updating one state in place and reading it for the next lets a plan use today twice (P0309#w1). The answer is the best state that owns no share at the end.</p>`,
  diagrams: [
    {
      id: "kadane-strip", title: "Kadane on a route's daily earnings: cur is the best stretch ending today",
      alt: "Three rows for days 0 to 9. Earnings: 3, −5, 4, −1, 2, 6, −9, 4, 3, −2. cur, the best stretch ending that day: 3, −2, 4, 3, 5, 11, 2, 6, 9, 7. best so far: 3, 3, 4, 4, 5, 11, 11, 11, 11, 11. On day 2, cur restarts at 4 because the run ending on day 1 was negative. Days 2 to 5 are highlighted: their total, 11, is the answer.",
      svg: `<svg viewBox="0 0 640 210" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="4" y="40">earnings</text><text class="t-s" x="4" y="90">cur</text><text class="t-s" x="4" y="140">best</text>
${strip(20, EARN, i => (i >= 2 && i <= 5 ? "c-hl" : "c-box"))}
${strip(70, CUR, i => (i === 2 ? "c-alt" : i === 5 ? "c-hl" : "c-box"))}
${strip(120, BESTK, () => "c-mute")}
${EARN.map((v, i) => `<text class="t-s" x="${kx(i) + 24}" y="168" text-anchor="middle">${i}</text>`).join("")}
<text class="t-s" x="4" y="192">day 2 restarts: max(4, −2 + 4) = 4; the answer is the largest cur, 11 on days 2..5</text>
</svg>`
    },
    {
      id: "cooldown-machine", title: "The stock machine with a cooldown: three states and the moves between them",
      alt: "Three states drawn as circles. hold: you own a share; it loops to itself (keep). sold: you sold today. rest: you own nothing and may buy; it loops to itself (wait). Arrows: hold to sold, labelled sell, plus the price; sold to rest, labelled cool down; rest to hold, labelled buy, minus the price. There is no arrow from sold to hold, so you cannot buy on the day after a sale.",
      svg: `<svg viewBox="0 0 640 320" xmlns="http://www.w3.org/2000/svg">
${node(110, 130, "hold", "own a share")}${node(320, 130, "sold", "sold today")}${node(530, 130, "rest", "may buy")}
${loop(110, 130, "keep")}${loop(530, 130, "wait")}
<path class="ar" d="M 158 130 L 268 130"/><text class="t-s" x="214" y="118" text-anchor="middle">sell: + price</text>
<path class="ar" d="M 368 130 L 478 130"/><text class="t-s" x="424" y="118" text-anchor="middle">cool down</text>
<path class="ar" d="M 512 174 Q 320 280 130 176"/><text class="t-s" x="320" y="250" text-anchor="middle">buy: − price (only from rest)</text>
<text class="t-s" x="20" y="276">new hold = max(hold, rest − price)</text>
<text class="t-s" x="20" y="294">new sold = hold + price</text>
<text class="t-s" x="20" y="312">new rest = max(rest, sold)</text>
</svg>`
    }
  ],
  example: {
    title: "A route's best stretch, a weekly loop, a product, and five stock machines",
    tabs: [
      { label: "StateMachines.java", file: "practice/examples/m22-l3/StateMachines.java",
        output: "earnings = [3, -5, 4, -1, 2, 6, -9, 4, 3, -2]\nbest stretch: days 2..5, total 11\nas a weekly loop: max(11, total 5 - worst -9) = 14\nlargest product of [2, -3, -2, 4, 0, -1, 5]: 48\ncontract prices = [7, 1, 5, 3, 6, 4, 8, 2, 9]\none trade:          8\nany number:         18\nfee 2 per trade:    10\none-day cooldown:   12\nat most 2 trades:   14\n" }
    ],
    note: `<p>Run it with <code>java --source 21 StateMachines.java</code>. The best stretch is reconstructed by remembering where the current run started each time it restarts. As a loop, the best stretch wraps: every day except day 6 (−9) gives 5 − (−9) = 14. The product keeps both extremes: −3 × −2 turns the smallest product into the largest, and 2 × −3 × −2 × 4 = 48. The five machines share one shape and differ only in their moves: unlimited trades add every rise (4 + 3 + 4 + 7 = 18), the fee removes 2 per trade, the cooldown forbids buying the day after a sale, and two trades take the two largest rises that do not overlap (1 to 8, then 2 to 9).</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Kadane on <code>nums = [-2, 3, -1, 4, -6, 5]</code>, starting with <code>cur = best = -2</code>. What is the maximum subarray sum?</p>`,
      answer: "6", accept: ["6"],
      explain: `<p><code>cur</code> takes the values −2, 3, 2, 6, 0, 5: index 1 restarts (3 beats −2 + 3), index 3 extends to 6, and index 5 extends 0 + 5 = 5, which equals starting afresh. The best is 6, from <code>[3, -1, 4]</code>. <code>KadaneCheck.java</code> prints <code>cur after each index: [-2, 3, 2, 6, 0, 5], best = 6</code>.</p>` },
    { type: "choose", q: `<p>A colleague's Kadane starts with <code>best = 0</code> and <code>cur = 0</code> and resets <code>cur</code> to 0 whenever it goes negative. On which input does it give a wrong answer for "the largest sum of a non-empty subarray"?</p>`,
      options: [
        { t: "[-4, -1, -3]: it returns 0, but the answer is −1", ok: true, why: "Starting at 0 treats the empty subarray as allowed. KadaneCheck.java prints 0 for that version and −1 for the one that starts at nums[0] (P0053#w1)." },
        { t: "[5, -10]: it returns 5", ok: false, why: "5 is right: the best non-empty subarray is [5]." },
        { t: "[2, -1, 2]: it returns 3", ok: false, why: "3 is right: the whole array." },
        { t: "It is wrong on every input that contains a negative number", ok: false, why: "As soon as one value is positive, the empty subarray never wins and the version is correct." }
      ] },
    { type: "order", q: `<p>Put the steps of designing a state-machine DP, such as a stock problem with a new rule, in order.</p>`,
      items: [
        "List the situations you can be in at the end of a day (own a share, just sold, resting)",
        "Say each situation's value in words: the best cash of a plan that ends the day in it",
        "For each situation, list the moves from yesterday's situations that lead to it",
        "Set day 0, with a sentinel for situations that are impossible on day 0",
        "Each day, compute every new value from yesterday's values, then assign them",
        "Return the best situation that owns no share at the end"
      ],
      explain: `<p>The situations are the state (question 1), the moves are the transition (2), day 0 is the base case (3), the day loop is the order (4) and the final situations hold the answer (5). Computing from yesterday's values first is what keeps a plan from using one day twice.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m22-l3/KadaneCheck.java", run: true, output: "cur after each index: [-2, 3, 2, 6, 0, 5], best = 6\nall negative: start at 0 gives 0, start at nums[0] gives -1\n" }
  ],
  mistakes: [
    { mistake: `<p>Returning the last cell of the "ends here" table.</p>`, fix: `<p><code>cur[n − 1]</code> is only the best subarray that ends at the last index. The best subarray can end anywhere, so keep <code>best = max(best, cur)</code> (P0053#w2: <code>[5, -10]</code> returns −5 instead of 5).</p>` },
    { mistake: `<p>Starting Kadane from 0.</p>`, fix: `<p>That allows the empty subarray, so an all-negative array returns 0. Start <code>cur</code> and <code>best</code> at <code>nums[0]</code> and loop from index 1 (P0053#w1).</p>` },
    { mistake: `<p>Keeping only the largest product ending here.</p>`, fix: `<p>A negative factor turns the smallest product into the largest: in <code>[2, -3, -2]</code> the best product ending at index 2 is 12, built from the smallest product ending at index 1, −6. Track <code>hi</code> and <code>lo</code> together, both computed from the old pair.</p>` },
    { mistake: `<p>Updating the stock states in place, one after the other.</p>`, fix: `<p>If <code>sold</code> is computed from today's new <code>hold</code>, or <code>rest</code> from today's new <code>sold</code>, a plan buys and sells, or sells and rests out its cooldown, on one day. Compute all new values from yesterday's into fresh variables, then assign (P0309#w1).</p>` },
    { mistake: `<p>Adding every rise when the rules have a cooldown or a fee.</p>`, fix: `<p>"Sum of every positive difference" is only right for unlimited free trades. With a cooldown, consecutive rises cannot all be taken (P0309#w2: <code>[1, 2, 3, 0, 2]</code> gives 4 instead of 3); with a fee, many small rises lose money. Write the machine.</p>` }
  ],
  production: `<p>The "best stretch" problem appears whenever a dashboard or an analysis needs the period that contributed most or least: the run of days with the largest net loss on a route, the longest-lasting regression in a latency series, or, in genome analysis, the segment of a sequence with the highest total score. Small state machines updated once per symbol run in every radio: the Viterbi decoder for the convolutional codes used in Wi-Fi and mobile standards is a DP over time steps with one value per encoder state, exactly this lesson's shape with more states. Trading teams compute the best profit a perfect strategy could have made under the real fees and holding rules as an upper bound when they evaluate a strategy, which is the stock machine with a fee. In the Rail Saathi capstone, the revenue report marks each route's best and worst stretch of days with Kadane and its <code>min</code> twin, and the fuel desk's contract simulator is the fee machine.</p>`,
  deeper: `<p><b>Kadane as prefix sums.</b> A subarray sum is <code>prefix[j + 1] − prefix[i]</code>, so the best subarray ending at j subtracts the smallest earlier prefix. Keeping a running minimum of the prefix sums gives the same O(n) algorithm, and it is exactly the one-trade stock problem with prices = prefix sums. This view extends to a minimum length: subtract the smallest prefix at least L positions back.</p>
<p><b>Divide and conquer, and segment trees.</b> The best subarray of a range is the best of the left half, the best of the right half, or the best suffix of the left plus the best prefix of the right. Storing (total, best prefix, best suffix, best) per node lets a segment tree (M24) answer "best subarray in [l, r]" with point updates in O(log n).</p>
<p><b>Two dimensions.</b> The submatrix with the largest sum: fix a top and a bottom row, add each column between them into one array, and run Kadane on it: O(r² · c).</p>
<p><b>Deleting one element</b> (LeetCode 1186) needs two states ending here: the best with no deletion and the best with one deletion already used, <code>del = max(del + x, keep)</code> (delete x itself, or an earlier one), <code>keep = max(x, keep + x)</code>. Each new rule adds a state, never a new method.</p>
<p><b>History.</b> The problem became widely known through Jon Bentley's Programming Pearls column of 1984, which credits Jay Kadane with the linear-time solution; the earlier solutions it describes are O(n³), O(n²) and O(n log n).</p>
<p><b>Many trades fast.</b> The k-trade machine is O(n · k). For huge k there is a faster method that repeatedly merges price runs with heaps, but in interviews the machine plus the "2k ≥ n means unlimited" check is what is expected.</p>`,
  interview: {
    answer: `<p>"I'd model the days as a small state machine. At the end of each day I'm in one of three situations: holding a share, having just sold, or resting with no share. For each one I keep the best cash of any plan that ends the day there. Holding is either yesterday's holding or a buy from yesterday's rest; I can't buy straight from sold because of the cooldown. Sold is yesterday's holding plus today's price. Rest is the better of yesterday's rest and yesterday's sold. On day 0 holding is minus the first price, rest is 0, and sold is impossible, so it gets a sentinel. Each day I compute all three new values from yesterday's values before assigning, otherwise one day gets used twice. The answer is the better of sold and rest on the last day. Correctness is induction over the days: every plan ends each day in exactly one situation and got there by one of these moves. It's O(n) time and O(1) space. The same machine with two states and a fee on the sale solves the fee version, and Kadane is the two-move machine 'extend or restart'."</p>`,
    followups: [
      { q: "How would you handle at most k transactions?", a: "One buy state and one sell state per transaction number, buy[j] from sell[j − 1] and sell[j] from buy[j], O(n · k). If 2k is at least the number of days the limit can't bind, so I'd fall back to the unlimited version." },
      { q: "Why not just add up every price rise?", a: "That's optimal only with unlimited trades and no fee or cooldown. With a cooldown two adjacent rises can't both be taken, and with a fee small rises lose money; the machine prices those rules exactly." }
    ]
  },
  recall: {
    line: "\"Ends here\" states: cur = max(x, cur + x), answer = the best over all i. State machines: one value per situation at the end of a day, each new value from yesterday's values, impossible states get a sentinel.",
    cards: [
      { front: "Which cue points to Kadane's \"ends here\" state?", back: "The largest (or smallest) sum of a contiguous subarray with negative values allowed, asked once, with no exact target sum." },
      { front: "Kadane's invariant?", back: "After index i, cur = the best sum of a subarray ending exactly at i, and best = the best over nums[0..i]. Start both at nums[0]; the answer is best." },
      { front: "The stock machine with any number of trades and a fee?", back: "hold = max(hold, free − p); free = max(free, hold + p − fee), both from yesterday's values; start hold = −prices[0], free = 0; answer free. O(n), O(1)." },
      { front: "Cost of the k-transaction stock machine?", back: "O(n · k) time, O(k) space; if 2k ≥ n the limit never binds, so the unlimited O(n) machine is enough." },
      { front: "Java pitfall with a sentinel for an impossible state?", back: "Integer.MIN_VALUE overflows if you add a price to it; only compare it, or use MIN_VALUE / 2 or a long." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Search the subarray with the maximum/minimum sum", url: "https://cp-algorithms.com/others/maximum_average_segment.html" },
    { title: "Laaksonen, Competitive Programmer's Handbook, section 2.4: Maximum subarray sum", url: "https://cses.fi/book/book.pdf" }
  ],
  quick: [
    { type: "single", q: "Why is Kadane's answer the largest cur over all indices and not cur at the last index?",
      options: [
        { t: "cur[i] covers only subarrays that end at i, and the best subarray can end anywhere", ok: true, why: "Every subarray ends at some index, so the maximum over all ends covers them all." },
        { t: "Because cur can overflow at the last index", ok: false, why: "Overflow has nothing to do with it; the state's meaning decides where the answer is." },
        { t: "It is the last cell; taking the maximum is only an optimisation", ok: false, why: "On [5, −10] the last cell is −5 while the answer is 5." }
      ] },
    { type: "short", q: "What is the largest sum of a non-empty subarray of [-3, -1, -2]?",
      answers: ["-1", "−1", "minus 1"], why: "Every subarray is negative, so the best is the single element −1; a version that starts at 0 wrongly returns 0." },
    { type: "single", q: "In the stock machine with a one-day cooldown, from which state can you buy today?",
      options: [
        { t: "Only from rest: yesterday you owned nothing and did not sell", ok: true, why: "Selling yesterday puts you in sold, and the cooldown forbids buying the next day." },
        { t: "From rest or from sold", ok: false, why: "Buying from sold would skip the cooldown day." },
        { t: "From hold, by selling and buying on the same day", ok: false, why: "That would be the same as keeping the share; it is not a separate move." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"The largest (or smallest) sum or product of a contiguous subarray\", with negative values allowed",
      "Buy and sell, \"at most k transactions\", a cooldown after selling, a fee per trade, holding at most one item",
      "Each day you are in one of a few situations, and the rules say which situation can follow which",
      "n up to 10⁵ or more, so O(n) with a constant number of states per day"
    ],
    not: [
      "Not when the subarray must have an exact sum, or you must count such subarrays: prefix sums with a hash map (M5)",
      "Not when the chosen elements need not be contiguous: take or skip (22.2) or knapsack (22.4)",
      "Not when all values are positive and the window has a size or sum bound: a sliding window (M6)"
    ]
  },
  idea: "Store, for each situation you can be in at the current index (a run that ends here, holding a share, cooling down), the best value of any history that ends in it, and compute every situation from the previous index's situations.",
  invariant: "// after day i: hold, sold and rest are the best cash of plans for days 0..i that end day i holding a share, having just sold, or resting",
  correctness: `<p><b>Kadane</b> (induction on i). <i>Claim:</i> after index i, <code>cur</code> is the largest sum of a subarray ending exactly at i, and <code>best</code> the largest sum of any subarray inside <code>nums[0..i]</code>. <i>Base:</i> at i = 0 the only subarray ending there is <code>[nums[0]]</code>. <i>Step:</i> a subarray ending at i is either <code>[i..i]</code>, with sum <code>nums[i]</code>, or <code>[j..i]</code> for some j &lt; i, which is a subarray ending at i − 1 plus <code>nums[i]</code>; the best of the latter is <code>cur[i − 1] + nums[i]</code> by the hypothesis. So the maximum of the two is <code>cur[i]</code>. Every subarray of <code>nums[0..i]</code> ends at some k ≤ i, so <code>best = max over k of cur[k]</code>. <i>Termination:</i> at i = n − 1, <code>best</code> covers every non-empty subarray.</p>
<p><b>The stock machines</b> (induction on days). <i>Claim:</i> after day i, each state's value is the best cash over all legal plans for days 0..i that end day i in that situation. <i>Base:</i> on day 0 the only plans are "buy" (−prices[0], holding) and "do nothing" (0, resting); selling is impossible, hence the sentinel. <i>Step:</i> a legal plan that ends day i in situation S did one action on day i, and the rules allow exactly the listed moves into S from the situations of day i − 1; its cash is its day-(i − 1) cash plus that move's effect, at most the stored best of that situation plus the effect. Taking the maximum over the moves is therefore an upper bound, and it is achieved by extending a best plan of the winning situation. Using only yesterday's values keeps each plan to one action per day. <i>Termination:</i> the best plan overall ends the last day in some situation; one that still holds a share is beaten by the same plan without its last purchase, so the answer is the best state that owns nothing.</p>
<p><b>The circle.</b> A wrapping subarray's complement is a non-empty, non-wrapping subarray (when the wrapping one is not the whole array), so maximising the wrap is minimising its complement: total − worst. If all values are negative, the worst subarray is the whole array and its complement would be empty, which is why that case returns Kadane's answer.</p>`,
  cost: `<p><b>Kadane, product, circle:</b> one pass with O(1) work per element: O(n) time and O(1) extra space. The product version needs <code>long</code> when the running products can leave the <code>int</code> range. <b>Stock machines:</b> O(n) time with 2 or 3 variables. <b>At most k trades:</b> O(n · k) time and O(k) space for the two arrays; when 2k ≥ n, O(n) with the unlimited machine, which also protects against k = 10⁹ allocating huge arrays. <b>Java:</b> no collections at all, which is why these solutions are very fast; the only traps are overflow (sums of 10⁵ values of 10⁴ already reach 10⁹, so use <code>long</code> for safety) and sentinels such as <code>Integer.MIN_VALUE</code> that must never be added to.</p>`,
  template: {
    file: "practice/templates/m22-l3.java",
    varies: `<p>What varies: the <b>situations</b> (one run that ends here; hi and lo for products; hold and free; hold, sold and rest; buy[j] and sell[j]), the <b>moves</b> between them (extend or restart; keep, buy, rest, sell, with a fee or a cooldown), the <b>day-0 values and sentinels</b>, and where the <b>answer</b> is (the best over all indices for Kadane, the best non-holding state for stocks). The loop shape, new values from old ones and then assign, never changes.</p>`
  },
  trace: {
    widget: "dp", engine: "stock-cooldown",
    input: { prices: [2, 5, 1, 3, 6, 4] },
    intro: `<p>The stock machine with a one-day cooldown (LeetCode 309) on six days of prices. The visualiser first asks what <code>hold</code> means, then day 0's values, then, for every later day, the three new values in order: <code>newHold</code>, <code>newSold</code> and <code>newRest</code>, each from yesterday's three. Without the cooldown the best would be 3 + 5 = 8 (buy at 2, sell at 5, buy at 1, sell at 6); predict where the cooldown costs you.</p>`,
    second: { input: { prices: [3, 1, 4, 2, 5] }, columns: ["i", "hold", "sold", "rest"],
      intro: `<p>Now trace prices <code>[3, 1, 4, 2, 5]</code> by hand. Each row is the moment the loop starts day i, so <code>hold</code>, <code>sold</code> and <code>rest</code> still hold the values at the end of day i − 1. Write <code>sold</code> as Java holds it: day 0's value is <code>Integer.MIN_VALUE</code>.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the stock machine with a transaction fee in order and indent it",
    lines: [
      { code: "int hold = -prices[0];", indent: 0 },
      { code: "int free = 0;", indent: 0 },
      { code: "for (int i = 1; i < prices.length; i++) {", indent: 0 },
      { code: "int newHold = Math.max(hold, free - prices[i]);", indent: 1 },
      { code: "int newFree = Math.max(free, hold + prices[i] - fee);", indent: 1 },
      { code: "hold = newHold;", indent: 1 },
      { code: "free = newFree;", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return free;", indent: 0 }
    ],
    distractors: [
      { code: "int hold = 0;", indent: 0, defect: "invariant", why: "hold must be the cash of a plan that owns a share; 0 pretends the first share was free, so every later sale is overpaid by prices[0]." },
      { code: "int newHold = Math.max(hold, free - prices[i] - fee);", indent: 1, defect: "contract", why: "Together with the fee on the sale this charges each trade twice; the fee is paid once, on one side of the trade." },
      { code: "int newFree = Math.max(free, hold + prices[i]);", indent: 1, defect: "contract", why: "This forgets the fee, so many small rises look profitable when each trade actually loses money." }
    ]
  },
  ladder: {
    warmup: ["P0121"],
    core: ["P0053", "P0122", "P0714", "P0918"],
    stretch: ["P0309", "P0152", "P0123", "P0188"],
    disguised: ["P0032"],
    deeper: [
      { title: "CSES 1643 Maximum Subarray Sum", url: "https://cses.fi/problemset/task/1643" },
      { title: "CSES 1644 Maximum Subarray Sum II (length between a and b)", url: "https://cses.fi/problemset/task/1644" },
      { title: "Codeforces 1155D Beautiful Array (Kadane with three states)", url: "https://codeforces.com/problemset/problem/1155/D" }
    ]
  },
  bugs: [{ ref: "P0053#w1" }, { ref: "P0053#w2" }, { ref: "P0309#w1" }, { ref: "P0309#w2" }],
  whatIf: [
    { q: "What if the subarray had to be at least L elements long?", a: "Kadane's restart would cut runs too short. Use prefix sums: for each end j, subtract the smallest prefix[i] with i ≤ j + 1 − L, keeping that running minimum as j advances; still O(n)." },
    { q: "What if you could delete at most one element from the subarray?", a: "Add a state: the best sum ending here with one deletion used, built from the no-deletion run (delete the current element) or from itself plus the current element. Two states, still O(n)." },
    { q: "What if you could hold up to two shares at a time?", a: "The situation is now the number of shares held, 0, 1 or 2, with buy and sell moves between neighbouring counts. The machine grows by one state; the method is unchanged." },
    { q: "What if k, the number of transactions allowed, were 10⁹?", a: "With n days at most n / 2 trades are useful, so if 2k ≥ n use the unlimited machine (sum of the rises) in O(n) and never allocate arrays of size k." }
  ],
  contrast: {
    pattern: "prefix-sums",
    text: `<p><b>Kadane or prefix sums with a map?</b> Both handle negative numbers. If the question asks for the <i>best</i> sum of any subarray, Kadane's "ends here" state answers in one pass with O(1) memory, because only the best run matters. If it asks for subarrays with an <i>exact</i> sum, or how many there are, you need all earlier prefix sums, so use prefix sums with a hash map (lesson 5.4). "Maximum subarray" is Kadane; "subarray sum equals k" is the map.</p>`
  }
};
