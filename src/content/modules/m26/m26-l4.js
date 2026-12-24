// Lesson 26.4 · Randomised techniques. Outputs recorded with Java 21.0.13 from the files in
// practice/examples/m26-l4/ (seeded java.util.Random, whose algorithms its documentation fixes,
// or exhaustive enumeration of every draw). JDK facts checked against the JDK 21 source:
// Random.nextInt(bound) rejects over-represented values; Collections.shuffle(List, RandomGenerator)
// swaps from the end with nextInt(i); ConcurrentSkipListMap adds index levels with probability 1/4.
const box = (x, y, label, cls = "c-box", w = 92) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="30" rx="6"/><text class="t" x="${x + w / 2}" y="${y + 20}" text-anchor="middle">${label}</text>`;

// Diagram 1: why reservoir sampling is fair.
const reservoirSvg = (() => {
  let out = `<text class="t-s" x="10" y="20">passenger 3 of a stream of 5 (1-based): chosen at step 3, then must survive steps 4 and 5</text>`;
  const steps = [["step 3", "chosen: 1/3", "c-hl"], ["step 4", "kept: 3/4", "c-box"], ["step 5", "kept: 4/5", "c-box"]];
  steps.forEach(([s, p, cls], i) => {
    out += `<text class="t-s" x="${60 + i * 170}" y="50" text-anchor="middle">${s}</text>` + box(14 + i * 170, 58, p, cls, 100);
    if (i < 2) out += `<path class="ar" d="M ${118 + i * 170} 73 L ${180 + i * 170} 73"/>`;
  });
  out += `<text class="t t-b" x="10" y="124">1/3 · 3/4 · 4/5 = 1/5</text>`;
  out += `<text class="t-s" x="10" y="148">Step i replaces the sample with chance 1/i, so an earlier choice survives it with</text>`;
  out += `<text class="t-s" x="10" y="166">chance (i − 1)/i. The product telescopes: every passenger ends up the sample with</text>`;
  out += `<text class="t-s" x="10" y="184">chance exactly 1/n, without anyone knowing n.</text>`;
  return `<svg viewBox="0 0 600 196" xmlns="http://www.w3.org/2000/svg">${out}</svg>`;
})();

// Diagram 2: weighted choice on a ruler of prefix sums.
const weightSvg = (() => {
  const w = [5, 1, 3, 1], names = ["A", "B", "C", "D"], unit = 52;
  let out = `<text class="t-s" x="10" y="20">coaches A to D with weights 5, 1, 3, 1: prefix sums 5, 6, 9, 10; r is 0..9</text>`;
  let x = 40, run = 0;
  w.forEach((v, i) => {
    out += `<rect class="${i === 2 ? "c-hl" : "c-box"}" x="${x}" y="36" width="${v * unit}" height="34" rx="4"/><text class="t" x="${x + v * unit / 2}" y="58" text-anchor="middle">${names[i]}</text>`;
    run += v;
    x += v * unit;
    out += `<text class="t-s" x="${x}" y="88" text-anchor="middle">${run}</text>`;
  });
  out += `<text class="t-s" x="40" y="88" text-anchor="middle">0</text>`;
  out += `<path class="ar" d="M ${40 + 7.5 * unit} 120 L ${40 + 7.5 * unit} 74"/><text class="t" x="${40 + 7.5 * unit}" y="138" text-anchor="middle">r = 7</text>`;
  out += `<text class="t-s" x="10" y="166">Coach i owns the r values from prefix[i − 1] up to prefix[i] − 1, as many as its</text>`;
  out += `<text class="t-s" x="10" y="184">weight. The answer is the first index with prefix[i] &gt; r, found by binary search:</text>`;
  out += `<text class="t-s" x="10" y="202">for r = 7 that is prefix 9, coach C.</text>`;
  return `<svg viewBox="0 0 600 214" xmlns="http://www.w3.org/2000/svg">${out}</svg>`;
})();

export default {
  id: "m26-l4",
  minutes: 60,
  label: "High priority",
  prereqs: ["m08-l2", "m05-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Randomised methods make choices with dice instead of fixed rules. Done right, every outcome has exactly the chance it should: each passenger in a stream of unknown length is equally likely to win the lucky draw, and every order of a shuffle is equally likely. Done wrong, some outcomes are quietly favoured, and a quick test rarely notices. The tools are few: keep the i-th item with chance 1/i, swap each position with a random one at or before it, map a uniform number through prefix sums to pick by weight, and draw again when a draw falls outside a fair range.</p>`,
  analogy: {
    text: `<p>A festival lucky draw at a station where tickets arrive one at a time and the organiser may keep only one ticket in her pocket. When the i-th ticket arrives she rolls a fair die with i faces and swaps it into her pocket only on a one. The first ticket is pocketed for certain, the second half the time, the tenth one time in ten, and at the end every ticket has had the same chance, although she never knew how many would come.</p>`,
    limit: `<p>A real organiser could simply wait for the last ticket and then pick one; reservoir sampling exists for streams that never end, are too large to store, or arrive as a linked list whose length is unknown. And a real die is fair by construction, while a program's dice are only as fair as the way it turns random bits into a range.</p>`
  },
  how: `<p><b>Uniform choices in Java.</b> <code>rnd.nextInt(n)</code> returns each of 0..n − 1 with equal chance. In the JDK 21 source it reaches that by rejection: it draws 31 random bits and draws again when the value falls in the uneven top part of the range that cannot be split evenly into n blocks. The tempting <code>Math.abs(rnd.nextInt()) % n</code> has two faults: a small bias (2<sup>32</sup> is rarely a multiple of n), and a crash, because <code>Math.abs(Integer.MIN_VALUE)</code> is negative and <code>AbsModulo.java</code> gets index −8. <code>java.util.Random</code> is a linear congruential generator whose algorithm its documentation fixes, so a seed gives the same sequence on every Java implementation, which makes tests reproducible; use <code>ThreadLocalRandom</code> in multithreaded code and <code>SecureRandom</code> for anything an attacker must not predict.</p>
<p><b>Reservoir sampling (LeetCode 382 and 398).</b> To pick one item uniformly from a stream whose length is unknown, keep a single sample and let the i-th item (counting from 1) replace it with probability 1/i: with 0-based indexes, <code>if (rnd.nextInt(i + 1) == 0) sample = item</code>. Item i is chosen with chance 1/i and then survives each later step j with chance (j − 1)/j; the product telescopes to 1/n (first diagram). For k samples, keep the first k items, then let item i (0-based) draw r in 0..i and replace slot r when r &lt; k. LeetCode 398 (a random index of a target value) shows the trade-off: a map from each value to its index list answers in O(1) per pick but needs O(n) memory; reservoir sampling over the matching indexes needs O(1) memory but a pass per pick.</p>
<p><b>Shuffling (LeetCode 384).</b> Fisher–Yates walks from the end: for i from n − 1 down to 1, swap <code>a[i]</code> with <code>a[rnd.nextInt(i + 1)]</code>. The draws have n · (n − 1) · … · 2 equally likely combinations, one per permutation, so all n! orders are equally likely. Two near misses are biased. Swapping every position with <code>nextInt(n)</code> has n<sup>n</sup> equally likely draw sequences, and n<sup>n</sup> is not a multiple of n! for n ≥ 3: <code>FairShuffle.java</code> tries all 27 sequences for three passengers and gets the six orders 4, 5, 5, 5, 4 and 4 times. Drawing <code>nextInt(i)</code> instead of <code>nextInt(i + 1)</code> never leaves an element in place (Sattolo's algorithm) and produces only the two cyclic orders. <code>Collections.shuffle</code> in JDK 21 is the correct backwards walk, and it copies a list without fast random access into an array first, so that shuffling a <code>LinkedList</code> is still linear.</p>
<p><b>Weighted random choice (LeetCode 528).</b> To pick index i with probability <code>w[i] / total</code>, build prefix sums <code>prefix[i] = w[0] + … + w[i]</code> in <code>long</code>, draw r uniformly in 0..total − 1 with <code>rnd.nextLong(total)</code>, and return the first index with <code>prefix[i] &gt; r</code> by binary search (lesson 8.2). Index i owns exactly <code>w[i]</code> of the possible r values (second diagram), so the pick is exact. The strict comparison matters: with <code>&gt;=</code> every boundary value moves to the coach on its left. O(n) to build and O(log n) per pick; a weight of 0 is never picked.</p>
<p><b>Rejection sampling (LeetCode 470).</b> To get a uniform 1..10 from a uniform 1..7, combine two draws into a uniform 1..49, <code>(rand7() - 1) · 7 + rand7()</code>. Folding all 49 values onto 10 is biased (nine results get five values, one gets four), so keep only 1..40, four values per result, and draw again otherwise. Accepted draws are uniform over 1..40, each round succeeds with probability 40/49, and the expected cost is 2 · 49/40 = 2.45 calls of <code>rand7</code> per result. The same idea gives a uniform point in a circle: draw points in the enclosing square and keep those inside, π/4 of them. The JDK's own <code>nextInt(bound)</code> is rejection sampling.</p>
<p><b>Insert, delete and getRandom in O(1) (LeetCode 380).</b> Two requirements pull in different directions. A uniform random element in O(1) needs an array, so that you can pick an index. Finding an element in O(1) needs a hash map. Neither is enough alone: a <code>HashSet</code> has no O(1) way to pick a random element, and removing from the middle of an <code>ArrayList</code> shifts every later element. The warm-up problem is the classic combination of the two; before you code it, work out which element can fill a hole in the list in O(1), and which entry of the map must change when it does.</p>
<p><b>Expected and worst cases.</b> Some randomised algorithms are always correct and only their running time is random (Las Vegas): rejection sampling, quickselect with a random pivot (lesson 7.4), a hash table with a random seed. Others take fixed time and are correct with high probability (Monte Carlo): a hash comparison without a check of the letters (26.3), the Miller–Rabin primality test. Say which kind you are using, and test randomised code with a fixed seed, with counts over many draws compared to the expected shares, and, for tiny inputs, with every possible draw, as <code>FairShuffle.java</code> does.</p>`,
  diagrams: [
    { id: "reservoir-survival", title: "Reservoir sampling: chosen with 1/i, then surviving every later step",
      alt: "Passenger 3 of a stream of 5, counting from 1. At step 3 it is chosen with chance 1/3. At step 4 the sample is replaced with chance 1/4, so it is kept with chance 3/4; at step 5 it is kept with chance 4/5. The product 1/3 times 3/4 times 4/5 equals 1/5. Because each step i replaces the sample with chance 1/i, an earlier choice survives with chance (i − 1)/i, the product telescopes, and every passenger ends up as the sample with chance exactly 1/n, without the stream length being known.",
      svg: reservoirSvg },
    { id: "weighted-ruler", title: "Weighted choice: a uniform number on a ruler of prefix sums",
      alt: "A ruler from 0 to 10 divided into four segments for coaches A, B, C and D with weights 5, 1, 3 and 1, so the prefix sums 5, 6, 9 and 10 mark the segment ends. A random whole number r from 0 to 9 is drawn; r = 7 falls in coach C's segment, from 6 up to 8. Coach i owns the values from prefix[i − 1] up to prefix[i] − 1, as many as its weight, and the answer is the first index whose prefix sum is greater than r, found by binary search.",
      svg: weightSvg }
  ],
  example: {
    title: "A lucky draw, coach checks and a fair shuffle",
    tabs: [
      { label: "LuckyDraw.java", file: "practice/examples/m26-l4/LuckyDraw.java",
        output: "one winner, 60000 draws:   [10100, 10041, 9888, 9959, 9956, 10056]\ntwo winners, 60000 draws:  [20010, 20059, 19972, 19984, 20015, 19960]\ncoach checks, weights 5 1 3 1: [50162, 9838, 29878, 10122]\n" },
      { label: "FairShuffle.java", file: "practice/examples/m26-l4/FairShuffle.java",
        output: "naive (nextInt(n)):          {123=4, 132=5, 213=5, 231=5, 312=4, 321=4}\nFisher-Yates (nextInt(i+1)): {123=1, 132=1, 213=1, 231=1, 312=1, 321=1}\nnextInt(i) instead:          {231=1, 312=1}\nfold all 49 values:   5 5 5 5 5 5 5 5 5 4\nreject 41..49 first:  4 4 4 4 4 4 4 4 4 4\nexpected rand7 calls per result: 2 * 49 / 40 = 2.450\n" }
    ],
    note: `<p>Run them with <code>java --source 21 LuckyDraw.java</code> and <code>java --source 21 FairShuffle.java</code>. Rail Saathi's festival lucky draw picks one winner, or two, from passengers who check in one by one. With a fixed seed, 60 000 draws give each of the six passengers about 10 000 wins (and about 20 000 places with two winners), the spread you expect from chance alone. The ticket inspector's next coach is picked in proportion to its passengers, 5, 1, 3 and 1 tenths. <code>FairShuffle</code> uses no randomness at all: it tries every possible sequence of draws for three passengers, which is the strongest test a shuffle can get, and then counts every pair of <code>rand7</code> values to show why rejection beats folding.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The naive shuffle swaps <code>a[i]</code> with <code>a[rnd.nextInt(3)]</code> for i = 0, 1, 2 on [1, 2, 3]. Over all 27 equally likely sequences of draws, how many times does the most frequent order come out?</p>`,
      answer: "5", accept: ["5", "five", "5 times"],
      explain: `<p>27 sequences cannot split evenly among 6 orders, since 27 is not a multiple of 6. <code>FairShuffle.java</code> counts them: 132, 213 and 231 come out 5 times, the other three orders 4 times. Fisher–Yates has 3 · 2 = 6 sequences, one per order.</p>` },
    { type: "choose", q: `<p>Rail Saathi's gate scanners stream passenger ids all day, the total is unknown, and you may keep O(1) memory. How do you pick one passenger uniformly at random at closing time?</p>`,
      options: [
        { t: "Keep one sample; the i-th id replaces it with probability 1/i", ok: true, why: "Reservoir sampling: one pass, O(1) memory, and each id is the final sample with probability exactly 1/n." },
        { t: "Store every id in a list and pick an index at closing time", ok: false, why: "Correct, but O(n) memory, which the constraint rules out." },
        { t: "Keep each id with probability 1/2 and return the last one kept", ok: false, why: "Biased towards the end of the stream: the last id is returned about half the time." },
        { t: "Return the id whose hash is smallest", ok: false, why: "Deterministic: the same id wins every day for the same passengers, and a hash is not a fair draw." }
      ] },
    { type: "fixbug", q: `<p>This weighted pick, with weights 1, 3 and 2 (prefix sums 1, 4, 6) and r drawn from 0..5, returns the three indexes 2, 3 and 1 times out of 6 instead of 1, 3 and 2 times. Fix the line in the loop.</p>`,
      code: "while (lo < hi) {\n    int mid = lo + (hi - lo) / 2;\n    if (prefix[mid] >= r) hi = mid; else lo = mid + 1;\n}",
      answer: "if (prefix[mid] > r) hi = mid; else lo = mid + 1;",
      accept: ["if (prefix[mid] > r) hi = mid; else lo = mid + 1;", "if (prefix[mid] > r) hi = mid; else lo = mid + 1", "if (prefix[mid] > r) hi = mid;"],
      explain: `<p>Index i owns the values r from <code>prefix[i - 1]</code> to <code>prefix[i] - 1</code>, so the search must find the first prefix strictly greater than r. With <code>&gt;=</code>, the value r = prefix[i], which belongs to index i + 1, goes to index i instead, so every index but the last takes one value from its right-hand neighbour. <code>WeightedOffByOne.java</code> tries every r once and prints <code>[1, 3, 2]</code> for the strict test and <code>[2, 3, 1]</code> for <code>&gt;=</code>. (Drawing r from 1..total with <code>&gt;=</code> is the other correct pairing.)</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m26-l4/WeightedOffByOne.java", run: true, output: "prefix[mid] > r:  [1, 3, 2]\nprefix[mid] >= r: [2, 3, 1]\n" },
    { file: "practice/examples/m26-l4/AbsModulo.java", run: true, output: "-8\nIndex -8 out of bounds for length 10\n" },
    { file: "practice/examples/m26-l4/ReservoirBound.java", run: true, output: "IllegalArgumentException: bound must be positive\nsample = -1\n" },
    { file: "practice/examples/m26-l4/SameSeed.java", run: true, output: "new Random(42) per call: 11 11 11\none shared generator:    11 0 10\n" }
  ],
  mistakes: [
    { mistake: `<p>Drawing an index with <code>Math.abs(rnd.nextInt()) % n</code>.</p>`,
      fix: `<p>It is slightly biased, and when <code>nextInt()</code> returns <code>Integer.MIN_VALUE</code> (one draw in 2<sup>32</sup>), <code>Math.abs</code> stays negative and the index is negative: <code>AbsModulo.java</code> gets −8 and an <code>ArrayIndexOutOfBoundsException</code>. Use <code>rnd.nextInt(n)</code>.</p>` },
    { mistake: `<p>Shuffling by swapping every position with <code>rnd.nextInt(n)</code>, or with <code>rnd.nextInt(i)</code> instead of <code>rnd.nextInt(i + 1)</code>.</p>`,
      fix: `<p>The first gives n<sup>n</sup> equally likely sequences for n! orders, so some orders are favoured; the second never leaves an element in place and produces only cyclic orders. <code>FairShuffle.java</code> counts both exactly. Walk i down from n − 1 and draw from 0..i, or call <code>Collections.shuffle</code>.</p>` },
    { mistake: `<p>Off-by-one in reservoir sampling: <code>rnd.nextInt(i)</code> for a 0-based i.</p>`,
      fix: `<p>At i = 0 it throws <code>IllegalArgumentException: bound must be positive</code> (<code>ReservoirBound.java</code>), and even with 1-based counting the chance must be 1/(number of items seen so far). With 0-based i, write <code>rnd.nextInt(i + 1) == 0</code>.</p>` },
    { mistake: `<p>Creating <code>new Random(seed)</code> inside the method that draws.</p>`,
      fix: `<p>Every call starts the same sequence again, so every call returns the same "random" value: <code>SameSeed.java</code> prints 11 three times. Create one generator, as a field or a parameter, and seed it once (for reproducible tests) or not at all.</p>` },
    { mistake: `<p>Checking a randomised method with one run, or comparing its output with a fixed expected value from an unseeded generator.</p>`,
      fix: `<p>One run proves nothing about fairness, and an unseeded test fails at random. Fix the seed, count outcomes over many draws and compare each share with its expected value within a tolerance, and for tiny inputs try every possible draw.</p>` }
  ],
  production: `<p>Randomness is a design tool in real systems. Metrics libraries such as Dropwizard Metrics keep latency histograms in a fixed-size reservoir sample of the request stream, so a service can report percentiles without storing every request. Load balancers such as Envoy and NGINX offer "pick two servers at random and send the request to the less loaded one", which avoids the herd behaviour of always choosing the single least-loaded server while staying cheap. Weighted random choice splits traffic in canary releases: send 5 percent of requests to the new version. Java's <code>ConcurrentSkipListMap</code> decides with a random draw whether a new key gets index levels (with probability 1/4 in the JDK 21 source), which keeps expected searches at O(log n) without any rebalancing.</p>
<p>Two production rules follow from this lesson. Where the same user must always get the same choice, as in A/B tests or sharding, use a hash of the user id, not a random draw. Where an attacker must not predict the choice, as in tokens or one-time passwords, use <code>SecureRandom</code>, never <code>Random</code>. In Rail Saathi, the festival lucky draw uses reservoir sampling over the day's check-ins with a <code>SecureRandom</code> generator, while the ticket inspector's coach plan uses a seeded <code>Random</code>, so that a disputed plan can be replayed exactly.</p>`,
  deeper: `<p><b>Skipping ahead in a reservoir.</b> Algorithm R above draws once per item. When items are cheap to skip (a file, a database table), Vitter's and Li's methods draw how many items to skip before the next replacement from the right distribution, so the cost grows like k · log(n/k) draws instead of n.</p>
<p><b>Weighted reservoirs.</b> To sample k items from a stream with weights, give item i the key u<sup>1/w<sub>i</sub></sup> with u uniform in (0, 1) and keep the k largest keys in a min-heap of size k (lesson 12.3). The same "random key" view explains unweighted sampling: give every item a random key and keep the k smallest.</p>
<p><b>The alias method.</b> When the weights do not change and picks are many, Vose's alias method builds a table in O(n) that answers each pick in O(1): choose a column uniformly, then one biased coin decides between the column's own index and its alias. If the weights change between picks, a Fenwick tree over the weights (M24) gives O(log n) updates and picks.</p>
<p><b>Random structures.</b> Treaps (a BST whose nodes also carry random heap priorities) and skip lists stay balanced in expectation with very simple code, and randomised hashing (a random seed per table, as many languages use for strings) keeps adversaries from building inputs that all collide. Randomised quickselect, Karger's minimum cut and the Miller–Rabin primality test (behind <code>BigInteger.isProbablePrime</code>) are the classic randomised algorithms beyond this lesson.</p>`,
  interview: {
    answer: `<p>"For a random node of a linked list whose length I don't know, or any stream I can only read once, I'd use reservoir sampling. I keep one sample. When I read the i-th item, counting from one, I replace the sample with probability one over i; in Java that's rnd.nextInt of i plus one equal to zero for a zero-based index. The invariant is that after i items the sample is each of them with probability exactly one over i. It holds at the first item, which is taken for certain, and it's preserved because the new item gets one over i plus one, and every older item keeps its one over i chance times i over i plus one. So at the end every item has one over n, and I never needed n. That's one pass, O(n) time, O(1) extra space, and one random draw per item. If I can store the list, picking a random index is O(1) per pick after an O(n) copy, so it's a memory versus time trade-off. For k samples I keep the first k and let item i replace a random slot with probability k over i. And I'd test it with a fixed seed, counting outcomes over many runs."</p>`,
    followups: [
      { q: "How would you shuffle an array so that every permutation is equally likely?", a: "Fisher–Yates: for i from n − 1 down to 1, swap a[i] with a[rnd.nextInt(i + 1)]. The draws have n! equally likely combinations, one per permutation. Drawing from the whole array at every step gives n^n sequences, which cannot split evenly into n! orders for n ≥ 3, so it is biased." },
      { q: "How would you pick an index with probability proportional to its weight?", a: "Prefix sums of the weights in long, a uniform r in 0..total − 1, and a binary search for the first prefix greater than r: O(n) to build and O(log n) per pick. If the weights change often, a Fenwick tree keeps both operations O(log n)." }
    ]
  },
  recall: {
    line: "Reservoir: the i-th item replaces the sample with chance 1/i; shuffle: swap a[i] with a[nextInt(i + 1)] from the end; weights: first prefix > r; rejection: redraw outside the fair range.",
    cards: [
      { front: "Which cues point to reservoir sampling?", back: "A uniform random item from a stream of unknown length, a linked list without its size, or any data you can read only once with O(1) memory." },
      { front: "Invariant of reservoir sampling?", back: "After i items, the sample is each of them with probability exactly 1/i; the next item replaces it with probability 1/(i + 1)." },
      { front: "Fisher–Yates in one line, and its cost?", back: "for (i = n − 1; i > 0; i--) swap(a, i, rnd.nextInt(i + 1)); O(n) time, O(1) extra space, n! equally likely orders." },
      { front: "Weighted pick: what do you search for, and with which comparison?", back: "With r = nextLong(total) in 0..total − 1, the first index with prefix[i] > r (strictly greater). O(log n) per pick after O(n) prefix sums in long." },
      { front: "Java traps with random numbers?", back: "Math.abs(rnd.nextInt()) % n is biased and can be negative (MIN_VALUE); new Random(seed) per call repeats one value; nextInt(0) throws; use SecureRandom for tokens." }
    ]
  },
  references: [
    { title: "Java SE 21 API: java.util.Random (nextInt(int) and its rejection step)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Random.html" },
    { title: "Java SE 21 API: Collections.shuffle(List, RandomGenerator)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Collections.html#shuffle(java.util.List,java.util.random.RandomGenerator)" },
    { title: "Vitter, Random Sampling with a Reservoir (ACM TOMS, 1985)", url: "https://doi.org/10.1145/3147.3165" }
  ],
  quick: [
    { type: "single", q: "In reservoir sampling of one item, with what probability should the 5th item (counting from 1) replace the current sample?",
      options: [
        { t: "1/5", ok: true, why: "The i-th item replaces the sample with probability 1/i, so that after five items each of them is the sample with probability 1/5." },
        { t: "1/2", ok: false, why: "A fixed 1/2 favours the end of the stream: the last item would be returned half the time." },
        { t: "1/n, where n is the stream length", ok: false, why: "n is unknown while streaming; and a fixed 1/n would favour the end of the stream too." },
        { t: "4/5", ok: false, why: "4/5 is the probability that the current sample survives step 5, not the probability of replacing it." }
      ] },
    { type: "short", q: "rand10 is built from rand7 by drawing a uniform 1..49 and rejecting 41..49. On average, how many calls of rand7 does one result take?",
      answers: ["2.45", "2.450", "49/20", "98/40"], why: "Each round uses 2 calls and succeeds with probability 40/49, so the expected number of rounds is 49/40 and the expected calls 2 · 49/40 = 2.45." },
    { type: "single", q: "Why is 'swap a[i] with a[rnd.nextInt(n)] for every i' not a fair shuffle?",
      options: [
        { t: "It has n^n equally likely draw sequences, and n^n is not a multiple of n! for n ≥ 3, so the orders cannot be equally likely", ok: true, why: "For n = 3, 27 sequences fall on 6 orders as 4, 5, 5, 5, 4, 4 (FairShuffle.java)." },
        { t: "It is fair but slower than Fisher–Yates", ok: false, why: "It is the same O(n) speed; the problem is the bias." },
        { t: "It never leaves an element in place", ok: false, why: "That is Sattolo's algorithm, nextInt(i) in the backwards walk. The naive shuffle can leave elements in place." },
        { t: "rnd.nextInt(n) is biased", ok: false, why: "nextInt(n) is uniform; the bias comes from how the draws are combined." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Return a random element (or index) with equal probability\", especially from a linked list or a stream of unknown length",
      "\"Shuffle so that every permutation is equally likely\"",
      "\"Pick index i with probability w[i] / sum(w)\"",
      "\"Implement rand10() using only rand7()\", or a uniform point inside a shape",
      "\"insert, remove and getRandom, each in O(1) average time\"",
      "Expected running time matters more than the worst case: random pivots, random hash seeds"
    ],
    not: [
      "Not when the same input must always give the same choice (A/B buckets, sharding): hash the id",
      "Not for tokens, passwords or anything an attacker must not predict: SecureRandom, not Random",
      "Not when the whole array is in memory and you need one uniform pick: nextInt(n) on an index is enough",
      "Not when the probabilities depend on order statistics or ranks: sort, heap or quickselect first"
    ]
  },
  idea: "Make every outcome's probability a product that telescopes or a count that divides evenly: keep the i-th item with chance 1/i, swap position i with a uniform choice at or before it, map a uniform number through prefix sums for weights, and redraw instead of folding an uneven range.",
  invariant: "// reservoir: after the draw for index i, sample is each of stream[0..i] with probability exactly 1 / (i + 1)",
  correctness: `<p><b>Reservoir sampling</b> (induction on the number of items). <i>Base:</i> after one item, the sample is that item with probability 1. <i>Step:</i> suppose after i items each is the sample with probability 1/i. Item i + 1 becomes the sample with probability 1/(i + 1). Any earlier item is the sample afterwards exactly when it was the sample before (1/i) and was not replaced ((i)/(i + 1)), so with probability 1/i · i/(i + 1) = 1/(i + 1). So the invariant holds after every item, and at the end each of the n items has probability 1/n. For k samples the same induction shows every k-subset is equally likely.</p>
<p><b>Fisher–Yates</b> (a counting argument). The step for i draws one of i + 1 equally likely positions, so the whole run has n · (n − 1) · … · 2 = n! equally likely draw sequences. Different sequences give different permutations: the step for i fixes which remaining element ends at position i, and later steps never touch position i again, so the permutation determines every draw. A one-to-one map between n! equally likely sequences and n! permutations makes every permutation equally likely.</p>
<p><b>Weighted choice.</b> r is uniform over the total values 0..total − 1. The first index with <code>prefix[i] &gt; r</code> is i exactly when <code>prefix[i - 1] ≤ r &lt; prefix[i]</code> (with prefix[−1] = 0), which holds for exactly w[i] values of r. So index i is returned with probability w[i]/total, and the binary search finds that index because the prefix sums are non-decreasing (lesson 8.2's lower bound).</p>
<p><b>Rejection sampling.</b> The pair of draws is uniform over the 49 values. Conditioned on acceptance, it is uniform over 1..40, and <code>(x - 1) % 10 + 1</code> maps exactly four of those values to each result, so each result has probability 1/10. Each round is accepted with probability 40/49 independently of the others, so the number of rounds is geometric, with expectation 49/40, and the method ends with probability 1, although no fixed bound exists.</p>`,
  cost: `<p><b>Reservoir sampling:</b> one pass, one <code>nextInt</code> per item (O(1) each), O(n) time, O(1) space, or O(k) for k samples. <b>Fisher–Yates:</b> n − 1 draws and swaps, O(n) time, O(1) extra space; <code>Collections.shuffle</code> is the same on an <code>ArrayList</code> and adds one O(n) copy for a list without random access. <b>Weighted choice:</b> O(n) to build a <code>long[]</code> of prefix sums, then one <code>nextLong</code> and a binary search of about log<sub>2</sub> n steps per pick (14 for 10<sup>4</sup> weights). <b>Rejection sampling:</b> expected 49/40 rounds of two calls; the probability of needing more than t rounds is (9/49)<sup>t</sup>, under 10<sup>−7</sup> for t = 10. <b>Random-set design:</b> each operation is O(1) average: <code>HashMap</code> get and put (O(1) expected) plus <code>ArrayList.get</code>, <code>set</code> and <code>remove</code> of the last index (O(1); removing from the middle would be O(n)).</p>`,
  template: {
    file: "practice/templates/m26-l4.java",
    varies: `<p>What varies between problems: <b>how many to pick</b> (one sample, a reservoir of k, a whole permutation), <b>the weights</b> (none, fixed with prefix sums, changing with a Fenwick tree), <b>the source of randomness</b> (<code>Random</code> with a seed for tests, <code>ThreadLocalRandom</code> for threads, <code>SecureRandom</code> for security, or a given function such as <code>rand7</code>), <b>what is rejected</b> (the uneven top of a range, points outside a shape), and <b>which structure gives the O(1) operations</b> when a design also needs random picks (an array for picking, a map for finding).</p>`
  },
  trace: {
    widget: "array", engine: "reservoir",
    input: { nums: [3, 8, 5, 11, 2, 9], draws: [0, 0, 2, 1, 4, 0] },
    intro: `<p>Six coach numbers stream past, and the draws are given so that every run is the same: draw i stands for <code>rnd.nextInt(i + 1)</code>. Before each step, predict whether the sample changes and what it is afterwards, and say the chance that this particular coach is the sample at that moment.</p>`,
    second: { input: { nums: [40, 15, 22, 61, 8], draws: [0, 1, 0, 0, 3] }, columns: ["i", "j", "sample"],
      intro: `<p>Now fill the table without the visualiser: for each index i, the draw j and the sample after the step. Which value is returned, and with what probability would it have been returned over all possible draws?</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the Fisher–Yates shuffle in order and indent it",
    lines: [
      { code: "static void shuffle(int[] a, Random rnd) {", indent: 0 },
      { code: "for (int i = a.length - 1; i > 0; i--) {", indent: 1 },
      { code: "int j = rnd.nextInt(i + 1);", indent: 2 },
      { code: "int t = a[i];", indent: 2 },
      { code: "a[i] = a[j];", indent: 2 },
      { code: "a[j] = t;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "int j = rnd.nextInt(a.length);", indent: 2, defect: "wrong-technique", why: "Drawing from the whole array at every step gives n^n sequences for n! orders, so some orders are favoured (4, 5, 5, 5, 4, 4 for three items)." },
      { code: "int j = rnd.nextInt(i);", indent: 2, defect: "off-by-one", why: "Position i can then never keep its own element: Sattolo's algorithm, which produces only cyclic orders." },
      { code: "int j = Math.abs(rnd.nextInt()) % (i + 1);", indent: 2, defect: "edge-case", why: "Slightly biased, and Math.abs(Integer.MIN_VALUE) is negative, so one draw in 2^32 gives a negative index." }
    ]
  },
  ladder: {
    warmup: ["P0382", "P0384"],
    core: ["P0398", "P0528"],
    stretch: ["P0470"],
    disguised: ["P0215"],
    deeper: [
      { title: "Codeforces 843B Interactive LowerBound (random sampling of a sorted list)", url: "https://codeforces.com/problemset/problem/843/B" },
      { title: "Codeforces 1305F Kuroni and the Punishment (random candidates, hard)", url: "https://codeforces.com/problemset/problem/1305/F" }
    ]
  },
  bugs: [{ ref: "P0380#w1" }, { ref: "P0380#w2" }, { ref: "P0380#w4" }, { ref: "P0380#w3" }],
  whatIf: [
    { q: "What if you need k winners instead of one?", a: "Keep a reservoir of k: the first k items fill it, and item i (0-based) draws r from 0..i and replaces slot r when r < k. Every k-subset is equally likely, in one pass with O(k) memory." },
    { q: "What if the weights change between picks?", a: "Rebuilding the prefix sums costs O(n) per change. A Fenwick tree over the weights gives O(log n) updates, and descending it by powers of two finds the first prefix greater than r in O(log n)." },
    { q: "What if the stream is split across several machines?", a: "Give every item a uniform random key and keep the k items with the smallest keys on each machine; merging the per-machine lists and keeping the k smallest keys overall is a uniform sample of the whole stream." },
    { q: "What if getRandom must return each value with probability proportional to how often it was inserted (duplicates allowed, LeetCode 381)?", a: "Store every copy in the list, and map each value to the set of its indexes. Removal fills the hole with the last element as before, but must update that element's index set, so the map holds sets instead of single indexes." }
  ],
  contrast: {
    pattern: "hashing",
    text: `<p><b>A random draw or a hash?</b> Both spread items "randomly", but a hash is a function: the same key always lands in the same place, which is exactly what caches, sharding and A/B buckets need, and exactly what sampling must avoid. A random draw changes on every call, which is what lucky draws, shuffles, sampling and load spreading need. The cue is whether repeating the question must repeat the answer. "Assign each user to one of 100 buckets, the same bucket every visit" is a hash of the user id modulo 100; "pick a user to receive the survey today" is a draw.</p>`
  }
};
