// Lesson 8.4 · Binary search on the answer. Outputs below come from Java 21 runs of the files in
// practice/examples/m08-l4/.
const HOURS = [31, 17, 11, 9, 8, 7, 6, 5, 5, 5, 5, 5, 5, 5, 4];          // piles [7, 15, 6, 3] at speeds 1..15
const speedRow = y => HOURS.map((hrs, i) => `<rect class="${hrs <= 8 ? (i === 4 ? "c-alt" : "c-hl") : "c-mute"}" x="${20 + i * 40}" y="${y}" width="36" height="34" rx="6"/><text class="t" x="${38 + i * 40}" y="${y + 22}" text-anchor="middle">${i + 1}</text><text class="t-s" x="${38 + i * 40}" y="${y + 52}" text-anchor="middle">${hrs}</text><text class="t t-b" x="${38 + i * 40}" y="${y + 76}" text-anchor="middle">${hrs <= 8 ? "T" : "F"}</text>`).join("");
const AT_LEAST = "TTTTTTTFFFFFFFFFFF", EXACTLY = "FFFFFTTFFFFFFFFFFF";
const verdicts = (y, s, probes) => [...s].map((ch, i) => `<rect class="${probes.includes(i + 1) ? "c-alt" : ch === "T" ? "c-hl" : "c-box"}" x="${20 + i * 32}" y="${y}" width="28" height="30" rx="5"/><text class="t" x="${34 + i * 32}" y="${y + 20}" text-anchor="middle">${ch}</text>`).join("");

export default {
  id: "m08-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m08-l1", "m03-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Some problems ask for the best number: the slowest eating speed that still finishes in time, the smallest ship that carries everything in D days. Instead of computing that number, guess one and check it. If every guess above the answer works and every guess below it fails, the checks line up as false, false, …, true, true, exactly like a sorted array, and binary search over the guesses finds the answer with about 30 checks even when the guesses run up to a billion.</p>`,
  analogy: {
    text: `<p>Deciding how many coaches to attach to a train for a holiday weekend. You cannot work the number out on paper, but for any proposed number the reservation system can quickly say whether every booked passenger gets a seat. If 18 coaches are enough, 19 are enough too; if 14 are not enough, 13 are not either. So you never try every number: you try the middle of what is still possible and halve the range each time.</p>`,
    limit: `<p>"More coaches never hurt" is the whole trick, and many quantities lack it. "Exactly k coaches are fully booked" or "the number of passengers seated in their preferred class" can go up and down as the number grows, and then halving silently returns a wrong answer. That is why the monotonicity argument comes before any code.</p>`
  },
  how: `<p><b>The shape.</b> The question is "the smallest x that works" (or "the largest x that works"), where x is a number such as a speed, a capacity, a time or a distance, checking one given x is easy, and finding the best x directly is not. Treat the candidates lo, lo + 1, …, hi as an array and the verdict "works(x)" as its values. If the verdicts are false and then true, the answer is the first true, and the 8.1 template finds it.</p>
<p><b>Step 0: write the monotonicity argument first.</b> Before any code, finish the sentence "if x works, then x + 1 works, because …". For Koko Eating Bananas (875): if speed k finishes within h hours, so does k + 1, because every pile takes ⌈p/(k + 1)⌉ ≤ ⌈p/k⌉ hours. For Capacity To Ship (1011): if capacity C ships everything in D days, so does C + 1, because the same day plan still fits. For the inspection posts of the worked example, a maximising problem: if gap d leaves room for k posts, every smaller gap does too, because the same posts still qualify. If you cannot finish the sentence, binary search on the answer is not safe, and the second diagram shows what happens then.</p>
<p><b>Bounds that certainly contain the answer.</b> lo is the smallest value that could possibly work and hi a value that certainly works. For 875, lo = 1 and hi = max(piles), because at that speed every pile takes one hour and n ≤ h. For 1011 and 410, lo = the largest single weight (the ship must carry it, and the check is only meaningful from there) and hi = the sum of all weights (one day, one piece). For Minimum Time to Complete Trips (2187), hi = min(time) × totalTrips, up to 10⁷ · 10⁷ = 10¹⁴, so the search needs <code>long</code>. For Minimum Number of Days to Make m Bouquets (1482), first check m · k ≤ n, computing the product in <code>long</code> because it can reach 10¹¹; if it fails, no day ever works and the answer is −1.</p>
<p><b>The check.</b> It is usually one greedy pass: fill each day with packages in order until the next one would not fit; give each piece of the array numbers until the next one would pass the cap; place each post at the first station far enough from the last one. Each is O(n), so the whole search is O(n log(hi − lo)). Watch the arithmetic inside it: total hours can exceed 2³¹ − 1 (three piles of 805 306 368 at speed 1 already do, and <code>HoursOverflow.java</code> shows the int sum turning negative and "fast enough" coming out true), and a ceiling needs <code>(p + k - 1) / k</code>, because <code>Math.ceil(p / k)</code> rounds after the integer division has already rounded down.</p>
<p><b>Minimise or maximise.</b> For a minimum, works(x) is false and then true: <code>if (works(mid)) hi = mid; else lo = mid + 1;</code>. For a maximum, such as the widest gap between k inspection posts, works(x) is true and then false: search for the first x that fails and subtract one. <code>InspectionPosts.java</code> finds the widest gap of 28 km with 7 checks, where trying every gap from 1 to 104 takes 104.</p>
<p><b>When the check is not monotone.</b> "Exactly k" is the classic trap. In <code>MonotoneCheck.java</code>, on stations at km 0, 6, 11, 17 and 18 with 3 posts, "the greedy places at least 3 posts" is T for gaps 1 to 7 and F after, while "the greedy places exactly 3 posts" is T only for gaps 6 and 7: small gaps place too many posts, large ones too few. Binary search with the second test sees F at its first probes and drifts to 0, and on 1 000 random lines it is wrong 161 times while the first test is never wrong. Split Array Largest Sum (410) has the same trap: test "pieces needed ≤ k", because a split into fewer pieces can always be split further, not "== k" (P0410#w2).</p>`,
  diagrams: [
    {
      id: "answer-space", title: "The candidate speeds behave like a sorted array of verdicts",
      alt: "Fifteen cells for the speeds 1 to 15 with piles 7, 15, 6 and 3 and h = 8. Under each speed the hours needed: 31, 17, 11, 9, 8, 7, 6, 5, 5, 5, 5, 5, 5, 5, 4. Under that, whether the hours are at most 8: F for speeds 1 to 4, T for speeds 5 to 15. Speed 5, the first T, is highlighted as the answer.",
      svg: `<svg viewBox="0 0 640 182" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="20" y="18">speed k (piles 7, 15, 6, 3; h = 8)</text>
<g>${speedRow(26)}</g>
<text class="t-s" x="20" y="130">middle row: hours, the sum of p / k rounded up; bottom row: are the hours at most 8?</text>
<text class="t t-b" x="20" y="164">F F F F, then T from speed 5 on: the answer is the first T, 5.</text>
</svg>`
    },
    {
      id: "non-monotone", title: "A test that is not monotone misleads the halving",
      alt: "Stations at km 0, 6, 11, 17 and 18 with 3 posts, candidate gaps 1 to 18. Top row, 'places at least 3 posts': T for gaps 1 to 7, F for 8 to 18, one boundary. Bottom row, 'places exactly 3 posts': F for gaps 1 to 5, T for 6 and 7, F for 8 to 18. The probes of a binary search on the bottom row are marked at gaps 10, 5, 3, 2 and 1: all F, so the search moves left every time and answers 0, while the right answer is 7.",
      svg: `<svg viewBox="0 0 620 212" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="20" y="18">places at least 3 posts (monotone): one boundary, after gap 7</text>
<g>${verdicts(26, AT_LEAST, [])}</g>
<text class="t-s" x="20" y="88">places exactly 3 posts (not monotone): probes at gaps 10, 5, 3, 2, 1 are all F</text>
<g>${verdicts(96, EXACTLY, [10, 5, 3, 2, 1])}</g>
<g>${[1, 5, 10, 15, 18].map(g => `<text class="t-s" x="${34 + (g - 1) * 32}" y="146" text-anchor="middle">${g}</text>`).join("")}</g>
<text class="t t-b" x="20" y="178">With "exactly", the search answers 0; the widest gap is 7.</text>
<text class="t-s" x="20" y="200">On 1 000 random lines: "at least" is never wrong, "exactly" is wrong 161 times.</text>
</svg>`
    }
  ],
  example: {
    title: "The widest gap between inspection posts, and a test that is not monotone",
    tabs: [
      { label: "InspectionPosts.java", file: "practice/examples/m08-l4/InspectionPosts.java",
        output: "stations at km [0, 14, 22, 35, 41, 58, 63, 77, 90, 104], 4 inspection posts\n  lo=  1 hi=105 mid= 53 placed=2 too few: hi = mid\n  lo=  1 hi= 53 mid= 27 placed=4 fits: lo = mid + 1\n  lo= 28 hi= 53 mid= 40 placed=3 too few: hi = mid\n  lo= 28 hi= 40 mid= 34 placed=3 too few: hi = mid\n  lo= 28 hi= 34 mid= 31 placed=3 too few: hi = mid\n  lo= 28 hi= 31 mid= 29 placed=3 too few: hi = mid\n  lo= 28 hi= 29 mid= 28 placed=4 fits: lo = mid + 1\nwidest gap = 28 km after 7 checks\nlinear scan over every gap: 28 km after 104 checks\n" },
      { label: "MonotoneCheck.java", file: "practice/examples/m08-l4/MonotoneCheck.java",
        output: "stations at km [0, 6, 11, 17, 18], 3 posts; gaps 1..18\n  placed >= 3: TTTTTTTFFFFFFFFFFF\n  placed == 3: FFFFFTTFFFFFFFFFFF\n  binary search with >=: 7, with ==: 0, linear scan: 7\n1000 random lines: the >= search is wrong on 0, the == search on 161\n" }
    ],
    note: `<p>Run them with <code>java --source 21 InspectionPosts.java</code> and <code>java --source 21 MonotoneCheck.java</code>. Rail Saathi wants k inspection posts at stations along a line, as far apart as possible: maximise the smallest gap. The check places posts greedily from the first station; the search looks for the first gap that fails and steps back one, so its invariant is "every gap below lo works, gap hi fails". <code>MonotoneCheck</code> prints the whole row of verdicts, which is the monotonicity argument made visible, and then shows what the same search does with an "exactly" test.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Koko-style: piles <code>[10, 3, 8]</code> and h = 6 hours. What is the slowest speed that finishes in time?</p>`,
      answer: "4", accept: ["4", "speed 4", "4 per hour"],
      explain: `<p>At speed 4 the piles take 3 + 1 + 2 = 6 hours, which is enough; at speed 3 they take 4 + 1 + 3 = 8. Speeds only get faster from there, so 4 is the first true. <code>SpeedPredict.java</code> prints <code>slowest speed: 4 (hours at 4: 6, at 3: 8)</code>.</p>` },
    { type: "choose", q: `<p>Capacity To Ship Packages Within D Days: <code>daysNeeded(cap)</code> fills each day greedily. Which test makes binary search on the capacity correct?</p>`,
      options: [
        { t: "daysNeeded(mid) <= days, then hi = mid", ok: true, why: "A larger capacity never needs more days, so the test is false and then true, and the smallest capacity that passes is the answer." },
        { t: "daysNeeded(mid) == days, then hi = mid", ok: false, why: "Not monotone: a large capacity can finish in fewer days than allowed, which is fine but fails this test. It is the bug of P0410#w2 and RS05#w3." },
        { t: "daysNeeded(mid) >= days, then hi = mid", ok: false, why: "This is true for small capacities and false for large ones, the wrong direction: the search would move towards capacities that are too small." }
      ] },
    { type: "fixbug", q: `<p>This check says that speed 1 is fast enough for three piles of 805 306 368 bananas with h = 10⁹. Fix the declaration.</p>`,
      code: "static boolean fastEnough(int[] piles, int k, int h) {\n    int hours = 0;\n    for (int p : piles) hours += (p + k - 1) / k;\n    return hours <= h;\n}",
      answer: "long hours = 0;",
      accept: ["long hours = 0;", "long hours = 0", "long hours=0;"],
      explain: `<p>The true total is 2 415 919 104 hours, above 2³¹ − 1, so the int wraps to −1 879 048 192 and "≤ h" comes out true. <code>HoursOverflow.java</code> prints <code>int hours at speed 1: -1879048192 -&gt; fast enough? true</code> and, with a long, <code>2415919104 -&gt; fast enough? false</code>. The binary search then believes speed 1 works and returns it (P0875#w3).</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m08-l4/SpeedPredict.java", run: true, output: "slowest speed: 4 (hours at 4: 6, at 3: 8)\n" },
    { file: "practice/examples/m08-l4/HoursOverflow.java", run: true, output: "int hours at speed 1:  -1879048192 -> fast enough? true\nlong hours at speed 1: 2415919104 -> fast enough? false\n" }
  ],
  mistakes: [
    { mistake: `<p>Coding the search before checking that the verdicts are monotone, or testing "exactly k" instead of "at most k".</p>`, fix: `<p>Write the sentence "if x works, x + 1 works, because …" first. "Exactly" tests are true on a band, not a suffix, and the search can step past the band (P0410#w2, RS05#w3; 161 wrong answers in 1 000 for the posts).</p>` },
    { mistake: `<p>Bounds that do not contain the answer, or that make the check meaningless: lo = 1 for a ship whose heaviest package weighs 3, or lo = 0 for a speed.</p>`, fix: `<p>The greedy check assumes every single package fits, so it reports capacities below the heaviest package as feasible (P1011#w1 returns 1 for [1, 3] in 2 days instead of 3). Speed 0 divides by zero (P0875#w4). Start lo at the smallest value that can work and hi at one that certainly does.</p>` },
    { mistake: `<p>Summing hours, days or trips in an <code>int</code>.</p>`, fix: `<p>10⁴ piles of 10⁹ at speed 1 is 10¹³ hours. Use <code>long</code> for the total, and <code>long</code> bounds whenever hi can pass 2³¹ − 1, as in 2187 (P0875#w3).</p>` },
    { mistake: `<p>Writing the ceiling as <code>Math.ceil(p / k)</code>.</p>`, fix: `<p><code>p / k</code> is already an integer division, so the ceiling of it is the floor: 3 / 2 gives 1, not 2 (P0875#w1). Use <code>(p + k - 1) / k</code>, which fits in an int when p and k are at most 10⁹.</p>` },
    { mistake: `<p>Counting the greedy's days or pieces from 0 instead of 1.</p>`, fix: `<p>The first day starts before any package is loaded, so the count starts at 1 and grows each time a package does not fit (P1011#w2). Check the greedy alone on a two-element input before plugging it into the search.</p>` }
  ],
  production: `<p>Binary search on the answer is how engineers size things when a test run is the only reliable check. Capacity planning finds the smallest number of instances that keeps a latency target under a load test: if 12 instances meet the target, 13 will too, so each expensive load test halves the range instead of trying every count. Deep-learning tools do the same for memory: PyTorch Lightning's batch-size finder grows the batch until a training step runs out of memory and can then binary-search the largest size that fits, a tool you may meet again if you return to computer-vision work. Video and image pipelines search for the lowest encoding quality whose output still passes a quality score, which is monotone as long as more bits never make the score worse. In each case the expensive part is the check, so the log₂ factor is what makes the approach affordable. In Rail Saathi, the smallest number of coaches that seats every booking, or the shortest pass length that covers a set of travel days with a fixed number of passes, are this pattern whenever one more coach or one more day can never hurt.</p>`,
  deeper: `<p><b>Why the greedy check is optimal.</b> The search is only as correct as its check. For 1011, "fill each day until the next package does not fit" uses the fewest days for a capacity: by an exchange argument, any valid plan ends its first day no later than the greedy does, and by induction its i-th day ends no later than the greedy's i-th day, so the greedy never needs more days. The posts work the same way: the greedy puts each post at the earliest station that is far enough, so its i-th post is never later than the i-th post of any valid placement, and it places at least as many posts.</p>
<p><b>Minimax and maximin.</b> "Minimise the largest piece" (410), "maximise the smallest gap" (1552, the posts) and "minimise the longest log after k cuts" (AtCoder ABC 174 E) are the strongest cues: an optimum over all arrangements of a maximum or a minimum is hard to construct and easy to check.</p>
<p><b>Binary search or DP?</b> Split Array Largest Sum also has a DP, best[i][j] = the best largest sum for the first i numbers in j pieces, which costs O(k · n²): 50 · 10⁶ = 5·10⁷ steps at the limits. Binary search with the greedy check costs O(n log Σ): about 30 · 10³. Both are correct; the binary search is shorter, but only because the greedy check is provably optimal.</p>
<p><b>Averages and ratios.</b> "Maximise the average of a subarray of length at least L" becomes "is there a subarray with average at least a?", which is "is there one with Σ(x − a) ≥ 0?", a prefix-sum check: binary search on a real a (lesson 8.5).</p>
<p><b>Unknown hi.</b> When no upper bound is obvious, double a guess until it works (exponential search, lesson 8.1), then binary search between the last two guesses.</p>`,
  interview: {
    answer: `<p>"I can't compute the speed directly, but for a given speed k I can check in O(n) whether Koko finishes: the hours are the sum of the ceilings of p over k. And the check is monotone: if k works, k plus one works, because every pile takes at most as many hours at the higher speed. So 'works' is false for slow speeds and true from the answer on, and I can binary search over speeds. The smallest possible speed is one, and the largest pile size always works, because each pile then takes one hour and h is at least the number of piles. I keep the invariant that every speed below lo is too slow and hi is fast enough; if mid works, hi becomes mid, otherwise lo becomes mid plus one, and when they meet that's the answer. I sum the hours in a long, since ten thousand piles of a billion at speed one overflow an int, and I compute the ceiling as p plus k minus one over k. It's O(n log max) time, about thirty checks of ten thousand piles, and O(1) space. I'd test one pile, h equal to the number of piles, and huge piles with large h."</p>`,
    followups: [
      { q: "How do you know binary search is valid here?", a: "Because the check is monotone in the speed: ⌈p/(k+1)⌉ ≤ ⌈p/k⌉ for every pile, so the total hours never increase as k grows, and 'hours ≤ h' can only switch from false to true once. I'd say that sentence before writing the loop." },
      { q: "What if the question asked for exactly h hours instead of at most h?", a: "Then the condition isn't monotone, since the hours fall in steps and may skip h entirely, so no speed may give exactly h. I'd first clarify the contract; if it really is exact, I'd find the range of speeds with hours ≤ h and hours ≥ h with two monotone searches and check whether they overlap." }
    ]
  },
  recall: {
    line: "Answer search: say \"if x works, x + 1 works because …\"; lo = smallest possible, hi = surely enough; works(mid) → hi = mid else lo = mid + 1; maximum = first failure − 1. O(n log range) with an O(n) greedy check; sums in long.",
    cards: [
      { front: "Which statement cues point to binary search on the answer?", back: "\"Minimise the maximum\", \"maximise the minimum\", \"the smallest speed, capacity, time or size such that …\", values up to 10⁹ while n is small, and a check for one candidate that is easy (a greedy pass)." },
      { front: "What must you write before coding a binary search on the answer?", back: "The monotonicity argument: \"if x works, x + 1 works, because …\" (or x − 1 for a maximum). Without it, the verdicts may form a band, as \"exactly k\" does, and the search returns wrong answers." },
      { front: "What is the invariant of the minimising answer search?", back: "Every x < lo fails, and hi works; the smallest working x lies in [lo, hi]. works(mid) → hi = mid, otherwise lo = mid + 1." },
      { front: "What does binary search on the answer cost for Koko (n = 10⁴, piles up to 10⁹)?", back: "About log₂(10⁹) = 30 checks, each O(n) = 10⁴ steps: 3·10⁵ in total, against 10¹³ for trying every speed." },
      { front: "Java traps in the check of Koko Eating Bananas?", back: "Sum the hours in a long (10⁴ × 10⁹ overflows an int and turns negative), and write the ceiling as (p + k − 1) / k, not Math.ceil(p / k), which rounds the integer division." }
    ]
  },
  references: [
    { title: "USACO Guide: Binary search on monotonic functions", url: "https://usaco.guide/silver/binary-search" },
    { title: "CP-Algorithms: Binary search (search on the answer)", url: "https://cp-algorithms.com/num_methods/binary_search.html" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 3 (binary search on a function)", url: "https://cses.fi/book/book.pdf" }
  ],
  quick: [
    { type: "single", q: "Which sentence justifies binary search on the speed in Koko Eating Bananas?",
      options: [
        { t: "If speed k finishes within h hours, so does k + 1, because no pile takes longer at a higher speed", ok: true, why: "That makes 'finishes in time' false and then true over the speeds: one boundary, which the template finds." },
        { t: "The piles can be sorted, so the speeds are sorted too", ok: false, why: "Sorting the piles changes nothing about the speeds; the search is over speeds, and their order comes from the monotone check." },
        { t: "The answer is always one of the pile sizes", ok: false, why: "It need not be: for piles [7, 15, 6, 3] and h = 8 the answer is 5. The search covers every integer speed." }
      ] },
    { type: "short", q: "Capacity To Ship Packages Within D Days with weights [3, 8, 2, 5]: what are lo and hi of the search? Answer as `lo hi`.",
      answers: ["8 18", "8, 18", "lo 8 hi 18"], why: "lo is the heaviest package, 8, since the ship must carry it; hi is the total, 18, which ships everything in one day." },
    { type: "single", q: "Split Array Largest Sum: why test piecesNeeded(cap) <= k rather than == k?",
      options: [
        { t: "A split into fewer than k pieces can always be split further without raising the largest sum, so 'at most k' is what works and it is monotone", ok: true, why: "k ≤ n guarantees that more cuts are possible, and cutting a piece never makes any piece larger." },
        { t: "Because == k is slower to evaluate", ok: false, why: "Both are one comparison; == k is wrong, not slow: it is true on a band of caps, not a suffix (P0410#w2)." },
        { t: "Because the greedy can never produce exactly k pieces", ok: false, why: "It can; the trouble is that it also produces fewer pieces for large caps, which are valid answers that == k rejects." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Minimise the maximum\" or \"maximise the minimum\" (largest piece, smallest gap, longest day)",
      "\"The smallest speed, capacity, time, size or number such that …\"",
      "Checking one candidate is easy, often one greedy pass, while constructing the best one directly is not",
      "The answer can be huge (10⁹ or 10¹⁸) while n is small enough for an O(n) check per guess"
    ],
    not: [
      "Not when the check is not monotone (\"exactly k\", \"equal to\"): prove monotonicity, or look for DP",
      "Not when a formula or a single greedy pass gives the answer directly",
      "Not when checking one candidate is itself exponential: the search multiplies that cost by log(range)"
    ]
  },
  idea: "Guess the answer and check the guess; when \"works\" is false and then true over the candidates, binary search over the candidates finds the best one with O(log range) checks.",
  invariant: "// works(x) is false for every x < lo, and works(hi) is true; the smallest working x lies in [lo, hi]",
  correctness: `<p><b>Given monotonicity, it is the 8.1 template.</b> Treat the candidates lo, …, hi as indices and works(x) as the question. If works is monotone (false and then true) and works(hi) is true, the invariant "works(x) is false for every x &lt; lo, and works(hi) is true" holds initially (by the choice of bounds), is kept by <code>hi = mid</code> after a true check and by <code>lo = mid + 1</code> after a false one, and the measure hi − lo shrinks every time. When lo == hi, every smaller candidate fails and lo works: it is the smallest working value.</p>
<p><b>Monotonicity, proved for the first problem.</b> For Koko, hours(k) = Σ ⌈p/k⌉. For k &lt; k′ and any pile, ⌈p/k′⌉ ≤ ⌈p/k⌉, so hours(k′) ≤ hours(k): if hours(k) ≤ h then hours(k′) ≤ h. For 1011, a day plan valid for capacity C (every day's load ≤ C) is valid for C + 1; for 410, the same with pieces and k ≤ n, since a split with fewer pieces can be cut further without increasing any piece.</p>
<p><b>The check must be exact.</b> The search trusts the check, so it must answer "does some arrangement work?" correctly. The greedy checks do: for 1011, any valid plan ends its i-th day no later than the greedy's i-th day (induction on i, because the greedy loads as much as fits), so the greedy uses the fewest days; for the posts, the greedy's i-th post is never later than the i-th post of any valid placement, so it places the most posts.</p>
<p><b>Maximising.</b> When works is true and then false, "fails" is false and then true; the template returns the first failing value f, and f − 1 is the largest working value (or lo − 1 when nothing works).</p>
<p><b>Why "exactly" breaks it.</b> For the posts, the greedy count is non-increasing in the gap, so "count == k" is true on an interval of gaps, possibly empty. On the F before that interval the search moves hi left past the answer, which is the run in the second diagram.</p>`,
  cost: `<p><b>Checks.</b> The search makes at most ⌊log₂(hi − lo + 1)⌋ + 1 checks: 30 for a range of 10⁹, 25 for 2.5·10⁷, 47 for 10¹⁴.</p>
<p><b>Each check</b> is one O(n) pass, so the total is O(n log(hi − lo)). Koko: n = 10⁴ and hi = 10⁹ give about 30 · 10⁴ = 3·10⁵ steps. Capacity To Ship: n = 5·10⁴ and hi ≤ 5·10⁴ · 500 = 2.5·10⁷ give about 25 · 5·10⁴ = 1.25·10⁶. Split Array Largest Sum: n = 10³ and a sum up to 10⁹ give about 3·10⁴. Trying every candidate instead costs O(n · range), 10¹³ for Koko (P0875#w2 times out).</p>
<p><b>Space.</b> O(1) beyond the input.</p>
<p><b>Java.</b> Long sums inside the check cost the same as int sums on a 64-bit JVM. Computing the bounds is one O(n) pass (a loop, or <code>Arrays.stream(piles).max().getAsInt()</code>, which is also O(n) but creates a stream). An early exit (stop summing once the total passes h) can halve a check's work and also keeps the sum small, but write the long anyway, so that the code stays correct if someone removes the early exit.</p>`,
  template: {
    file: "practice/templates/m08-l4.java",
    varies: `<p>What varies is the <b>check</b> (hours at a speed, days at a capacity, pieces at a cap, posts at a gap, trips by a time), the <b>bounds</b> (the smallest value that can work and one that surely does, in <code>long</code> when they can pass 2³¹ − 1), and the <b>direction</b>: minimise with <code>smallestThatWorks</code>, maximise with <code>largestThatWorks</code> (first failure minus one). The loop never changes. In an interview, write the check as a private method and the loop inline.</p>`
  },
  trace: {
    widget: "binary-search", engine: "on-answer",
    input: { piles: [7, 15, 6, 3], h: 8 },
    intro: `<p>Koko's problem on piles 7, 15, 6 and 3 with 8 hours. Before you start, say the monotonicity sentence aloud. Then predict, at each step, the speed mid that is tested, the hours it needs (each pile takes ⌈p / mid⌉ hours), and which bound moves. Watch the strip of speeds: F cells (too slow) grow from the left and T cells (fast enough) from the right until they meet.</p>`,
    second: { input: { piles: [9, 4, 12, 7], h: 7 }, columns: ["lo", "hi", "mid", "hours"],
      intro: `<p>Now piles 9, 4, 12 and 7 with 7 hours, without the visualiser. Fill one row after each test of a speed and one after each bound moves. Before you check, confirm your answer by hand: the hours at your answer must be at most 7, and at one speed less they must be more.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Build the capacity search: the smallest capacity that ships everything in time",
    lines: [
      { code: "int lo = 0, hi = 0;", indent: 0 },
      { code: "for (int w : weights) { lo = Math.max(lo, w); hi += w; }", indent: 0 },
      { code: "while (lo < hi) {", indent: 0 },
      { code: "int mid = lo + (hi - lo) / 2;", indent: 1 },
      { code: "if (daysNeeded(weights, mid) <= days) hi = mid;", indent: 1 },
      { code: "else lo = mid + 1;", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return lo;", indent: 0 }
    ],
    distractors: [
      { code: "if (daysNeeded(weights, mid) == days) hi = mid;", indent: 1, defect: "invariant", why: "Not monotone: a capacity that ships in fewer days than allowed also works, but fails this test, so the search moves away from valid answers (the same slip as P0410#w2)." },
      { code: "for (int w : weights) { lo = 1; hi += w; }", indent: 0, defect: "edge-case", why: "Capacities below the heaviest package cannot work, but the greedy check counts the heavy package as fitting on a day of its own, so the search returns a capacity that is too small (P1011#w1)." },
      { code: "else lo = mid;", indent: 1, defect: "off-by-one", why: "When hi = lo + 1, mid = lo and lo = mid makes no progress: the loop never ends." }
    ]
  },
  ladder: {
    warmup: ["P1283"],
    core: ["P0875", "P1011", "P2187", "P1482"],
    stretch: ["P0410", "P0719"],
    disguised: ["P0287", "P1552"],
    deeper: [
      { title: "CSES 1620 Factory Machines", url: "https://cses.fi/problemset/task/1620" },
      { title: "CSES 1085 Array Division", url: "https://cses.fi/problemset/task/1085" },
      { title: "Codeforces 371C Hamburgers", url: "https://codeforces.com/problemset/problem/371/C" },
      { title: "AtCoder ABC 174 E Logs", url: "https://atcoder.jp/contests/abc174/tasks/abc174_e" }
    ]
  },
  bugs: [{ ref: "P0875#w1" }, { ref: "P0875#w3" }, { ref: "P1011#w1" }, { ref: "P0410#w2" }],
  whatIf: [
    { q: "What if the answer is a real number, such as a speed in km/h to six decimals?", a: "The candidates are no longer integers, so there is no mid + 1. Halve a real interval a fixed number of times (about 100, or ⌈log₂(range / tolerance)⌉) with lo = mid or hi = mid; lesson 8.5 explains the precision." },
    { q: "What if the check needs to sort or use a heap?", a: "That is fine as long as it stays monotone: the cost becomes O(n log n · log range). If the sort does not depend on mid, do it once before the search, so each check is O(n) again." },
    { q: "What if packages could be loaded in any order, not in the given order?", a: "Then the check is a bin-packing question, which is NP-hard, so no fast exact check exists; binary search on the capacity still needs an exact check. Clarify the contract: \"in the given order\" is what makes the greedy check exact." },
    { q: "What if hi could be as large as 10¹⁸?", a: "Use long for lo, hi and mid, and make sure the check cannot overflow: stop summing once the total passes the limit, or let Math.multiplyExact and Math.addExact throw instead of wrapping. The search needs at most about 60 checks." }
  ],
  contrast: {
    pattern: "greedy",
    text: `<p><b>Binary search on the answer, or plain greedy?</b> Both use a greedy pass, and the difference is the question. If the problem fixes the limit and asks how many (how many days at capacity 10, how many posts at gap 5), one greedy pass answers it. If it fixes the count and asks for the best limit (the smallest capacity for 5 days, the widest gap for 4 posts), wrap that greedy pass in a binary search over the limit. The cue is "minimise the maximum" or "maximise the minimum": the optimum is hard to build, but any proposed value is easy to test.</p>`
  }
};
