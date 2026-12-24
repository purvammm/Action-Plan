// Lesson 21.3 · Greedy with sorting and heaps. Outputs were recorded with Java 21.0.13 from the
// files in practice/examples/m21-l3/.
const S = "(**))";
const RANGES = [[1, 1], [0, 2], [0, 3], [0, 2], [0, 1]];
const PX = i => 150 + i * 90;                                            // columns of the range diagram
const PY = c => 186 - c * 38;                                            // open count -> y
const band = (i, lo, hi) => `<rect class="c-hl" x="${PX(i) - 20}" y="${PY(hi) - 13}" width="40" height="${PY(lo) - PY(hi) + 26}" rx="8"/><text class="t-s" x="${PX(i)}" y="${PY(hi) - 20}" text-anchor="middle">[${lo}, ${hi}]</text>`;
const STEPS = [[2, "use 1", "c-hl"], [4, "add 2", "c-alt"], [8, "add 4", "c-alt"], [13, "use 5", "c-hl"], [23, "use 10", "c-hl"], [46, "add 23", "c-alt"], [92, "add 46", "c-alt"]];
const MX = v => 40 + v * 4.6;                                            // amount -> x in the coupon diagram

export default {
  id: "m21-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m21-l2", "m12-l4"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Many greedy algorithms need the right item at the right moment: the smallest card left, the longest job taken so far, the first amount you cannot pay yet. Sorting gives a fixed order once; a heap or a <code>TreeMap</code> keeps handing over the right item while the candidates change. And when a choice could go several ways and you cannot tell yet which is right, a greedy can carry the whole range of states those choices reach instead of committing to one.</p>`,
  analogy: {
    text: `<p>The foreman at a Rail Saathi depot accepts maintenance jobs in order of their deadlines. When the plan starts to run late, he does not replan the week; he drops the longest job he has accepted so far, because that frees the most hours for the price of one job. A board on the wall, sorted by length, keeps that longest job at the top.</p>`,
    limit: `<p>A real foreman also weighs how important each job is; "drop the longest" is only right when every job counts the same, and with priorities the problem needs dynamic programming.</p>`
  },
  how: `<p><b>Sorting or a heap?</b> At every step a greedy needs the item its rule names. When the items and their keys are fixed, sort once (cookies, two cities, intervals). When the right item changes as the algorithm runs, because items are added, removed or used up, keep them in a <code>PriorityQueue</code>, which hands over the extreme item in O(log n), or a <code>TreeMap</code>, which gives the smallest key, a floor or a ceiling in O(log n). Lesson 12.4 introduced both shapes; this lesson proves the rules that use them.</p>
<p><b>Hand of Straights (846): the forced smallest card.</b> To split cards into runs of w consecutive values, look at the smallest card left. No run can place it anywhere but first, because nothing smaller is left to come before it, so the run that starts there is forced. Take that run from a <code>TreeMap</code> of counts (<code>firstKey</code>, then one of each value up to first + w − 1); if a value is missing, the answer is no (<code>CoachRakes.java</code>). A forced choice needs no exchange argument. Starting from an arbitrary card, for example in a <code>HashMap</code>'s iteration order, can open a run in the middle of where another run must go.</p>
<p><b>Task Scheduler (621), proved.</b> Lesson 12.4 simulated it with a heap. The counting version is a bound that a schedule meets. If the most frequent task occurs f times and t tasks share that count, the f copies of one of them need f − 1 gaps of n slots between them, so every schedule has at least (f − 1)(n + 1) + t slots, and of course at least one slot per task. Filling that frame round-robin with the other tasks reaches the larger of the two bounds, so the answer is max(number of tasks, (f − 1)(n + 1) + t), in O(N).</p>
<p><b>Merge Triplets to Form Target Triplet (1899): take everything safe.</b> A merge takes the maximum in each coordinate, so values only grow. A triplet that is above the target in any coordinate can therefore never be used. Every other triplet is safe, and merging all the safe ones gives the largest triplet that stays at or below the target everywhere; the target is reachable exactly when that merge equals it. Taking everything safe is the greedy, and the fact that merging only grows values is its proof.</p>
<p><b>Patching Array (330): the smallest amount you cannot pay.</b> Keep <code>miss</code>, with the invariant that every amount from 1 to miss − 1 is the sum of some of the numbers used so far. The next number v extends the range to miss + v − 1 if v ≤ miss. If v &gt; miss, no later number can ever make miss, so you must add one, and the best one is miss itself: any larger number leaves miss unpayable, and any smaller number extends the range less (second diagram). Each patch at least doubles miss, so there are O(log n) patches. miss can pass 2³¹ − 1 before the loop ends, so keep it in a <code>long</code>.</p>
<p><b>Valid Parenthesis String (678): carry a range, not a choice.</b> Each star may be read as '(', ')' or nothing, and deciding on the spot fails: in <code>(*)</code>, a star read as '(' leaves an unclosed bracket, and as ')' leaves the last ')' unmatched. Instead carry the range [lo, hi] of open-bracket counts that some reading of the stars so far can reach. '(' adds one to both ends, ')' takes one from both, and a star widens the range by one on each side. If hi falls below zero, there are too many ')' whatever the stars are. A count below zero is not a valid prefix, so lo is clamped at zero. The string is valid exactly when zero is reachable at the end, that is lo == 0 (first diagram). Two integers are enough because the reachable counts always form an unbroken range.</p>
<p><b>The regret heap, proved.</b> For "as many jobs as possible finished by their deadlines" on one machine, take the jobs in order of deadline and accept each one; whenever the plan runs late, drop the longest job accepted so far, which a max-heap keeps on top (<code>MaintenanceJobs.java</code>; Course Schedule III, 630). When the plan is late one job must go, and dropping the longest keeps the count as high as any choice while leaving the most time for the jobs still to come. The same take-then-repair shape gives the fewest refuelling stops (871) and the furthest building you can reach (1642).</p>`,
  diagrams: [
    {
      id: "open-range", title: "Valid Parenthesis String: the range of open counts after each character",
      alt: "The string ( * * ) ) with the range of reachable open-bracket counts after each character, drawn as a band on a scale from 0 to 3. After '(' the range is [1, 1]; after the first star [0, 2]; after the second star [0, 3]; after ')' [0, 2]; after the last ')' [0, 1]. Zero is in the final range, so some reading of the stars closes every bracket and the string is valid. A star widens the band by one at each end; a closing bracket moves it down, and the bottom is never allowed below zero.",
      svg: `<svg viewBox="0 0 600 260" xmlns="http://www.w3.org/2000/svg">
${[0, 1, 2, 3].map(c => `<path class="ln-dash" d="M 110 ${PY(c)} L 580 ${PY(c)}"/><text class="t-s" x="96" y="${PY(c) + 4}" text-anchor="end">${c} open</text>`).join("")}
${RANGES.map(([lo, hi], i) => band(i, lo, hi)).join("")}
${S.split("").map((c, i) => `<text class="t t-b" x="${PX(i)}" y="226" text-anchor="middle">${c}</text>`).join("")}
<text class="t-s" x="20" y="252">0 is in the last range [0, 1], so the string is valid; hi below 0 at any point would mean false</text>
</svg>`
    },
    {
      id: "patch-miss", title: "Patching: every amount below miss is payable; a patch of miss doubles the range",
      alt: "Coupons 1, 5 and 10, every amount up to 50 required. miss starts at 1. Using coupon 1 makes every amount below 2 payable. The next coupon, 5, is larger than 2, so 2 is added: below 4. 5 is larger than 4, so 4 is added: below 8. Now 5 fits: below 13. Then 10: below 23. No coupons are left, so 23 is added: below 46, and 46 is added: below 92, which passes 50. Four coupons were added: 2, 4, 23 and 46. Used coupons extend the range by their value; added coupons double it.",
      svg: `<svg viewBox="0 0 600 270" xmlns="http://www.w3.org/2000/svg">
<path class="ln-dash" d="M ${MX(50)} 14 L ${MX(50)} 222"/><text class="t-s" x="${MX(50) + 4}" y="236">n = 50</text>
${STEPS.map(([m, label, cls], k) => `<rect class="${cls}" x="${MX(0)}" y="${14 + k * 29}" width="${MX(m) - MX(0)}" height="22" rx="4"/><text class="t-s" x="${MX(m) + 6}" y="${30 + k * 29}">${label}: below ${m}</text>`).join("")}
<text class="t-s" x="20" y="258">coupons 1, 5, 10: used ones extend the range; added ones (2, 4, 23, 46) double it</text>
</svg>`
    }
  ],
  example: {
    title: "Depot jobs with a regret heap, coach rakes from a TreeMap, and coupon patches",
    tabs: [
      { label: "MaintenanceJobs.java", file: "practice/examples/m21-l3/MaintenanceJobs.java",
        output: "jobs in order of deadline:\n  job 5 h by hour 5 -> 1 taken, busy until 5\n  job 2 h by hour 6, late: drop a 5 h job -> 1 taken, busy until 2\n  job 2 h by hour 7 -> 2 taken, busy until 4\n  job 4 h by hour 11 -> 3 taken, busy until 8\n  job 1 h by hour 12 -> 4 taken, busy until 9\n  job 3 h by hour 12 -> 5 taken, busy until 12\n  job 6 h by hour 14, late: drop a 6 h job -> 5 taken, busy until 12\ngreedy finishes 5 jobs; best of all 128 subsets: 5\n2000 random job lists (seed 21): greedy differs from the brute force on 0\n" },
      { label: "CoachRakes.java", file: "practice/examples/m21-l3/CoachRakes.java",
        output: "[102, 103, 101, 205, 204, 206, 104, 105, 106], w = 3: [[101, 102, 103], [104, 105, 106], [204, 205, 206]]\n[301, 302, 304, 305, 303, 307], w = 3: impossible: no coach 306 for the rake that starts at 304\n" },
      { label: "FareCoupons.java", file: "practice/examples/m21-l3/FareCoupons.java",
        output: "coupons [1, 5, 10], every amount up to Rs 50:\n  use coupon 1: every amount below 2 is payable\n  add a coupon of 2: every amount below 4 is payable\n  add a coupon of 4: every amount below 8 is payable\n  use coupon 5: every amount below 13 is payable\n  use coupon 10: every amount below 23 is payable\n  add a coupon of 23: every amount below 46 is payable\n  add a coupon of 46: every amount below 92 is payable\nadded [2, 4, 23, 46]\n" }
    ],
    note: `<p>Run each with <code>java --source 21 MaintenanceJobs.java</code> (and so on). <b>MaintenanceJobs</b> sorts the depot's jobs by deadline and keeps the accepted durations in a max-heap (<code>Comparator.reverseOrder()</code>). The second job makes the plan late, and the job dropped is the 5-hour one accepted earlier, not the new one: that is the "regret". The brute force tries all 128 subsets, each checked in deadline order, and 2 000 random lists find no disagreement, which is evidence that matches the proof but does not replace it. <b>CoachRakes</b> always starts a rake at the smallest serial left, read from a <code>TreeMap</code> of counts; in the second yard the rake that must start at 304 needs a 306 that does not exist. <b>FareCoupons</b> prints the invariant at every step: each used coupon extends the payable range by its value, each added coupon doubles it.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Track the range [lo, hi] of open counts through <code>(*))*(</code>. Is the string valid? Answer true or false.</p>`,
      answer: "false", accept: ["false", "no", "invalid"],
      explain: `<p>The ranges are [1, 1], [0, 2], [0, 1], [0, 0], [0, 1] and, after the final '(', [1, 2]. hi never drops below zero, but at the end lo is 1: every reading leaves at least one '(' open, because the last '(' has nothing after it to close it. <code>StarRange.java</code> prints each range and <code>valid: false</code>.</p>` },
    { type: "choose", q: `<p>Jobs are taken in order of deadline, and adding the next job makes the plan late. Which job should be dropped to finish as many jobs as possible?</p>`,
      options: [
        { t: "The longest job accepted so far, including the new one", ok: true, why: "One job must go either way; dropping the longest keeps the count and leaves the most time for later jobs. MaintenanceJobs.java drops an earlier 5-hour job when a 2-hour job arrives." },
        { t: "The job just added", ok: false, why: "That is sometimes the longest, but not always: in MaintenanceJobs.java dropping the new 2-hour job instead of the 5-hour one leaves the crew busy until hour 5 instead of 2." },
        { t: "The job with the earliest deadline", ok: false, why: "Its deadline says nothing about how much time dropping it frees." },
        { t: "The shortest job accepted so far", ok: false, why: "It frees the least time, so the plan may still be late, or later jobs no longer fit." }
      ] },
    { type: "fixbug", q: `<p>This Patching Array loop never ends for <code>nums = [1, 2, 31, 33]</code> and <code>n = 2147483647</code>. Fix the declaration of <code>miss</code>.</p>`,
      code: "int miss = 1, i = 0, patches = 0;\nwhile (miss <= n) {\n    if (i < nums.length && nums[i] <= miss) miss += nums[i++];\n    else { miss += miss; patches++; }\n}\nreturn patches;",
      answer: "long miss = 1;",
      accept: ["long miss = 1;", "long miss = 1", "long miss = 1L;"],
      explain: `<p>Once miss reaches 2³⁰ and doubles, it wraps to −2³¹, which is still at most n, and the next doubling makes it 0 for ever. In a <code>long</code> miss passes 2³¹ − 1 and the loop stops after 28 patches. <code>PatchOverflow.java</code> prints <code>still looping after 1000 steps, miss = 0</code> for the int and <code>28 patches</code> for the long (keep <code>i</code> and <code>patches</code> as ints).</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m21-l3/StarRange.java", run: true, output: "after ( at 0: [1, 1]\nafter * at 1: [0, 2]\nafter ) at 2: [0, 1]\nafter ) at 3: [0, 0]\nafter * at 4: [0, 1]\nafter ( at 5: [1, 2]\nvalid: false\n" },
    { file: "practice/examples/m21-l3/PatchOverflow.java", run: true, output: "int miss:  still looping after 1000 steps, miss = 0\nlong miss: 28 patches\n" }
  ],
  mistakes: [
    { mistake: `<p>Deciding what each star is the moment you read it.</p>`, fix: `<p>A star read too early as ')' or '(' can break a valid string: <code>(*)</code> fails (P0678#w1). Carry the range [lo, hi] of open counts and decide nothing.</p>` },
    { mistake: `<p>Letting lo go below zero.</p>`, fix: `<p>A negative count is not a valid prefix, so it must not stand for a reachable state. Without the clamp, <code>*)</code> ends with lo = −2 and is reported invalid (P0678#w2); clamp with <code>lo = Math.max(lo, 0)</code> after checking hi.</p>` },
    { mistake: `<p>Counting stars and unmatched brackets without their order.</p>`, fix: `<p>A star can only close a '(' that comes before it. Matching any leftover '(' with any star accepts <code>*(</code> (P0678#w4). The range carries the order with it: the final '(' leaves lo at 1.</p>` },
    { mistake: `<p>Starting a run of consecutive cards from any card.</p>`, fix: `<p>Only the smallest card left is forced to start a run. Iterating a <code>HashMap</code> starts runs in an order with no meaning; use a <code>TreeMap</code> and <code>firstKey()</code>, or sort the distinct values first.</p>` },
    { mistake: `<p>Writing the Task Scheduler formula without its second bound.</p>`, fix: `<p>When there are many different tasks, no idle slot is needed and the answer is simply the number of tasks: <code>["A", "A", "B"]</code> with n = 0 needs 3 slots, not 2 (P0621#w3). Return the maximum of both bounds, and count every task that shares the top frequency (P0621#w4).</p>` }
  ],
  production: `<p>Sorting and heaps carry greedy rules in real schedulers. Linux's <code>SCHED_DEADLINE</code> policy runs real-time tasks earliest deadline first, the order that also underlies the depot rule of this lesson; Jackson's rule says that this order minimises the maximum lateness on one machine, and the Moore–Hodgson algorithm, the regret heap, maximises the number of jobs that finish on time. Job queues with per-key cooldowns, such as "do not call this partner's API again within n seconds", face Task Scheduler's bound: the most frequent key sets the minimum length of the schedule. Carrying a range instead of a value is a standard technique in compilers: value-range propagation, in GCC and LLVM for example, keeps for each variable an interval of the values it may hold and uses it to remove bounds checks and dead branches, just as [lo, hi] stands for every reading of the stars at once. Denomination design meets Patching Array: a set of coupon or note values such that every amount up to a limit can be paid, with as few values as possible. At Rail Saathi, the depot planner is MaintenanceJobs with a few hundred jobs a week, and the yard builds rakes from coach serials with CoachRakes's forced rule. The trade-off that matters at work: each of these rules is exact only under its assumptions (equal value per job, one crew, consecutive serials), and the moment jobs carry priorities, the regret heap becomes a heuristic and the exact answer needs DP.</p>`,
  deeper: `<p><b>Why "drop the longest" is optimal.</b> Invariant after each job: the accepted set is a largest on-time subset of the jobs seen so far, and among such subsets it has the smallest total duration. Adding the new job and, if late, removing the longest keeps both properties: any on-time subset of size k + 1 among the jobs seen would contain the new job, and removing its longest member gives an on-time set of size k whose total is at least ours. This is the Moore–Hodgson algorithm (1968), O(n log n) with a heap.</p>
<p><b>Valid Parenthesis String without the range.</b> A DP over (position, open count) answers it in O(n²), and an interval DP in O(n³). A linear alternative keeps two stacks, of '(' positions and of star positions: close each ')' with a '(' if possible, otherwise with a star, and at the end match every remaining '(' with a later star. The range is the shortest of the three.</p>
<p><b>Hand of Straights in O(n log n) without a TreeMap.</b> Sort the distinct values, count each, and walk them in order; when a value still has c cards, subtract c from the next w − 1 values (failing if any would go negative). A queue of "runs still open" turns this into O(n) after the sort.</p>
<p><b>Patching proof, in one line.</b> If the numbers used so far pay every amount below miss, and the next number v ≤ miss, then amounts miss..miss + v − 1 are v plus an amount below miss. If v &gt; miss, miss itself cannot be paid by any subset of the remaining numbers, so a patch is required, and a patch of miss extends the range at least as far as any other patch could.</p>`,
  interview: {
    answer: `<p>"Each star could be three things, so instead of choosing I'll track every possibility at once. I keep lo and hi, the smallest and largest number of open brackets that some choice of the stars so far can produce. An open bracket adds one to both, a close bracket subtracts one from both, and a star widens the range: lo minus one, hi plus one. If hi goes negative, even reading every star as an open bracket leaves too many closes, so I return false. lo can't go below zero, because a negative count isn't a valid prefix, so I clamp it. At the end the string is valid exactly when zero is reachable, which means lo is zero. The invariant is that the reachable counts are exactly the integers from lo to hi, which holds because each step maps a contiguous range to a contiguous range. It's O(n) time and O(1) space. I'd test the empty string, a lone star, star-then-close, and close-then-star, which should be false."</p>`,
    followups: [
      { q: "Why is it enough to keep two numbers?", a: "Because the set of reachable open counts is always an unbroken range: from a range, an open or a close shifts it, a star widens it by one on each side, and clamping at zero keeps it unbroken. So lo and hi describe it completely." },
      { q: "What if there were two kinds of brackets, ( and [, with stars that can be either?", a: "The range trick breaks, because the state is the whole stack of open brackets, not a count. I'd use DP over the string, or backtracking for small inputs." }
    ]
  },
  recall: {
    line: "Fixed keys: sort once. Changing candidates: PriorityQueue or TreeMap. Runs: the smallest card is forced. Deadlines: take by deadline, drop the longest when late. Patching: long miss, add miss. Stars: carry [lo, hi], clamp lo, fail when hi < 0.",
    cards: [
      { front: "Which cue points to carrying a range instead of a choice?", back: "Each symbol could be several things (a star as '(', ')' or nothing) and only one count matters, so the reachable counts form a range [lo, hi] you can update in O(1)." },
      { front: "Invariant of Valid Parenthesis String?", back: "After each character, the open counts that some reading of the stars so far reaches, without going below zero, are exactly lo..hi. Valid at the end iff lo == 0." },
      { front: "Regret heap for the most jobs by their deadlines: rule and cost?", back: "Sort by deadline, add each job to a max-heap of durations, and when the total passes the deadline, poll the longest. O(n log n)." },
      { front: "Java traps in these greedy problems?", back: "Patching: miss must be a long. Max-heap: new PriorityQueue<>(Comparator.reverseOrder()), never (a, b) -> b - a. Runs: TreeMap.firstKey(), not HashMap order." }
    ]
  },
  references: [
    { title: "Java SE 21 API: PriorityQueue", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/PriorityQueue.html" },
    { title: "Java SE 21 API: TreeMap", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/TreeMap.html" },
    { title: "CP-Algorithms: Balanced bracket sequences", url: "https://cp-algorithms.com/combinatorics/bracket_sequences.html" }
  ],
  quick: [
    { type: "short", q: "Valid Parenthesis String: what is the range [lo, hi] after reading \"(*\"? (Write it as [lo, hi].)",
      answers: ["[0, 2]", "[0,2]", "0 2", "0, 2"], why: "'(' gives [1, 1]; the star widens it to [0, 2]. Zero is in the range, so \"(*\" is valid: the star closes the bracket." },
    { type: "single", q: "Patching Array with nums = [1, 2, 4] and n = 10: how many numbers must be added?",
      options: [
        { t: "1", ok: true, why: "1, 2 and 4 make every amount below 8; nothing is left, so 8 is added, which covers every amount below 16." },
        { t: "0", ok: false, why: "1 + 2 + 4 = 7, so 8, 9 and 10 cannot be paid." },
        { t: "2", ok: false, why: "One patch of 8 already doubles the payable range past 10." },
        { t: "3", ok: false, why: "That would be adding 8, 9 and 10 one by one; the patch of miss covers all three." }
      ] },
    { type: "single", q: "Hand of Straights: why does the greedy always start a run at the smallest card left?",
      options: [
        { t: "Nothing smaller is left, so that card can only be the first card of its run", ok: true, why: "The choice is forced, so no exchange argument is needed." },
        { t: "Because a TreeMap returns its keys in order", ok: false, why: "That is how the code finds the smallest card, not why starting there is correct." },
        { t: "Because small cards are more common", ok: false, why: "Frequency plays no part; the argument is about order." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Each symbol or item could be one of several things, and only one running count matters (stars, wildcards)",
      "\"Can the cards be split into runs of w consecutive values?\"",
      "\"As many jobs as possible before their deadlines\" or a limit that is broken and must be repaired",
      "\"The fewest numbers to add so that every amount up to n is reachable\", or a cooldown between equal tasks"
    ],
    not: [
      "Not when jobs have different values or priorities: DP (weighted scheduling)",
      "Not when several kinds of brackets can each be matched by a wildcard: the state is a stack, so DP or backtracking",
      "Not when the order of items is fixed and only their selection matters with a capacity: knapsack DP"
    ]
  },
  idea: "Let an order (a sort, a TreeMap or a heap) expose the forced or safe choice at every step, or carry the range of all states the choices could reach when no choice can be made yet.",
  invariant: "// [lo, hi] is exactly the set of open counts that some reading of the stars so far reaches without going below zero",
  correctness: `<p><b>Valid Parenthesis String (loop invariant).</b> Claim: after each character, the set of open counts that some reading of the stars so far can reach, with every prefix at zero or above, is exactly the integers lo..hi. <i>Initialisation:</i> before any character the only count is 0, and lo = hi = 0. <i>Maintenance:</i> if the reachable set is lo..hi, then after '(' it is lo + 1..hi + 1, after ')' it is lo − 1..hi − 1, and after a star it is lo − 1..hi + 1, each an unbroken range; removing the negative counts, which are invalid prefixes, leaves max(lo′, 0)..hi′, empty exactly when hi′ &lt; 0. <i>Termination:</i> the string is valid exactly when some reading ends at count 0, that is when 0 lies in lo..hi, which with lo ≥ 0 means lo == 0.</p>
<p><b>Hand of Straights.</b> The smallest remaining card x cannot be the second or later card of a run, because that run would need x − 1, which is not left. So every valid split of the remaining cards contains the run x..x + w − 1, and taking it loses nothing. By induction on the number of cards, the greedy succeeds exactly when a valid split exists.</p>
<p><b>Most jobs by their deadlines.</b> Invariant after processing the jobs in deadline order: the accepted set is a largest on-time subset of the jobs seen, and its total duration is the smallest among such subsets. Adding the new job and, if the total passes its deadline, removing the longest accepted job restores both parts (Go deeper has the argument).</p>
<p><b>Patching Array.</b> Invariant: every amount in 1..miss − 1 is the sum of a subset of the numbers used or added so far. A used number v ≤ miss extends it to miss + v − 1; when the next number exceeds miss, miss cannot be paid by any subset of what remains, so some patch p ≤ miss is required, and p = miss extends the range the most. Each patch is therefore forced and best, so the count is minimal.</p>`,
  cost: `<p><b>Valid Parenthesis String.</b> One pass, two integers: O(n) time, O(1) space. Trying all three readings of every star is O(3ⁿ) (P0678#w3).</p>
<p><b>Hand of Straights.</b> Building the <code>TreeMap</code> is O(n log n) (n <code>merge</code> calls), and every card is removed once with an O(log n) <code>get</code> and <code>put</code> or <code>remove</code>: O(n log n) time, O(n) space for the boxed counts.</p>
<p><b>Most jobs by their deadlines.</b> Sorting the <code>int[][]</code> rows with a comparator is O(n log n); each job is offered once and polled at most once from a <code>PriorityQueue&lt;Integer&gt;</code>, O(log n) each: O(n log n) time, O(n) space. Keep the running total in a <code>long</code> when durations add up past 2³¹ − 1.</p>
<p><b>Patching Array.</b> Each loop step either uses one of the m numbers or doubles miss, and miss passes n after at most about log₂ n doublings: O(m + log n) time, O(1) space.</p>
<p><b>Task Scheduler by counting.</b> One pass over N tasks into an <code>int[26]</code>, then a pass over 26 counts: O(N) time, O(1) space, against O(N log 26) for the heap simulation of lesson 12.4.</p>`,
  template: {
    file: "practice/templates/m21-l3.java",
    varies: `<p>What varies between problems: the <b>structure that exposes the choice</b> (a sort for fixed keys, a <code>TreeMap</code> for "the smallest left", a max-heap for "the worst taken so far"), the <b>repair rule</b> when a limit breaks, and the <b>summary</b> you carry instead of a choice (a range [lo, hi], the smallest unpayable amount). The comparison against the limit (<code>&gt;</code> or <code>&gt;=</code>) follows the contract's wording of "by the deadline".</p>`
  },
  trace: {
    widget: "array", engine: "paren-range",
    input: { s: "(*)*)" },
    intro: `<p>Predict the range [lo, hi] after every character before it appears. Watch the two places where lo would go below zero and is clamped, and decide at the end whether zero is reachable.</p>`,
    second: { input: { s: "*)(()" }, columns: ["i", "c", "lo", "hi"],
      intro: `<p>Fill the table for a second string without the visualiser: one row per character with lo and hi after it. Then decide whether the string is valid, and check it.</p>` }
  },
  completion: {
    type: "blanks",
    title: "Fill the blanks of the regret heap for the most jobs on time",
    code: "int[][] byDeadline = jobs.clone();\nArrays.sort(byDeadline, Comparator.comparingInt(j -> [[1]]));\nPriorityQueue<Integer> taken = new PriorityQueue<>([[2]]);\nlong time = 0;\nfor (int[] j : byDeadline) {\n    taken.add(j[0]);\n    time += j[0];\n    if ([[3]]) time -= taken.poll();\n}\nreturn taken.size();",
    blanks: [
      { answer: "j[1]", options: ["j[1]", "j[0]", "-j[1]"], why: "Deadline order is the order in which an on-time set can always be run. Shortest first finishes only 1 of [(2 h, by 2), (1 h, by 3)], and latest deadline first fills the early hours with late jobs." },
      { answer: "Comparator.reverseOrder()", options: ["Comparator.reverseOrder()", "Comparator.naturalOrder()", "(a, b) -> a - b"], why: "A max-heap puts the longest job on top. Natural order is a min-heap and would drop the shortest job, and a - b is also a min-heap that can overflow." },
      { answer: "time > j[1]", options: ["time > j[1]", "time >= j[1]", "time > j[0]"], why: "Finishing exactly at the deadline is on time, so only a total beyond it is late; j[0] is the duration, not the deadline." }
    ]
  },
  ladder: {
    warmup: ["P1899"],
    core: ["P0678", "P0846", "P0621"],
    stretch: ["P0330", "P0630"],
    disguised: ["P0334"],
    deeper: [
      { title: "CSES 2183 Missing Coin Sum (the smallest sum you cannot make)", url: "https://cses.fi/problemset/task/2183" },
      { title: "CSES 1164 Room Allocation (a heap of free times)", url: "https://cses.fi/problemset/task/1164" },
      { title: "CSES 1073 Towers (a multiset greedy)", url: "https://cses.fi/problemset/task/1073" }
    ]
  },
  bugs: [{ ref: "P0678#w1" }, { ref: "P0678#w2" }, { ref: "P0678#w4" }, { ref: "P0621#w3" }],
  whatIf: [
    { q: "What if each job had a profit, and the goal were the most profit on time?", a: "Dropping the longest no longer works, because a long job may be the valuable one. For unit-length jobs, sort by profit and put each job in the latest free slot before its deadline, found with a union-find over the slots (module 19); for general lengths, a DP over deadlines." },
    { q: "What if the string had two kinds of brackets, ( and [, and stars that may stand for either?", a: "The state is now a whole stack of open brackets, not a count, so no range of integers describes it. Use a DP over the string or backtracking for small inputs." },
    { q: "What if the cards could go into runs of any length of at least w?", a: "The smallest card is still forced to start a run, but the run's length becomes a choice. Keep counts of runs that end at each value and extend an existing run before starting a new one (the classic \"split into consecutive subsequences\" greedy, 659)." },
    { q: "What if n in Patching Array could reach 10¹⁸?", a: "A long is still enough: the loop only doubles miss while miss ≤ n, so miss stays below 2n = 2 · 10¹⁸, under 2⁶³ − 1, and there are at most about 60 patches. Only an n close to 2⁶³ would need a guard such as stopping when miss > n − miss." }
  ],
  contrast: {
    pattern: "stack",
    text: `<p><b>A stack or a range?</b> Valid Parentheses (20) checks concrete brackets with a stack, because several kinds of bracket must close in the right order, and the stack is the state. With one kind of bracket the stack is only a count, and once wildcards appear, a range of counts replaces the single count: that is Valid Parenthesis String (678). The cue that separates them is the alphabet: several bracket kinds, use a stack; one kind with stars, carry [lo, hi].</p>`
  }
};
