export default {
  id: "RS05",
  source: "Rail Saathi original",
  site: "original",
  title: "Season Pass Length",
  difficulty: "Medium",
  tier: 1,
  minutes: 35,
  patterns: ["binary-search-answer", "greedy"],
  module: "m08",

  statement: `<p>Rail Saathi sells commuter season passes. A pass of length L that starts on day s is valid on days s, s + 1, …, s + L − 1, and the passenger chooses each start day freely. A passenger tells you the days of the year on which they will travel and the largest number of passes they are willing to buy; all passes must have the same length. Find the shortest pass length that lets them cover every travel day.</p>
<p><b>Input.</b> An array <code>days</code> of travel days in non-decreasing order (a day appears several times if the passenger travels several times that day), and an integer <code>passes</code>.</p>
<p><b>Output.</b> The smallest integer L ≥ 1 such that at most <code>passes</code> passes of length L, with start days of your choice, cover every day in <code>days</code>. Passes may overlap and may run past day 366.</p>
<p><b>Constraints.</b> 1 ≤ <code>days.length</code> ≤ 10⁵ · 1 ≤ <code>days[i]</code> ≤ 366 · <code>days</code> is sorted in non-decreasing order · 1 ≤ <code>passes</code> ≤ 10⁵.</p>
<p><b>Method.</b> <code>public int shortestPassLength(int[] days, int passes)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "days = [1, 2, 3, 10, 11], passes = 2", output: "3", explain: `<p>With L = 3, one pass covers days 1–3 and another covers days 10–12. With L = 2 the passes would cover 1–2, 3–4 and 10–11: three passes, one too many.</p>` },
    { input: "days = [4, 4, 9], passes = 1", output: "6", explain: `<p>A single pass must cover days 4 to 9, which is 9 − 4 + 1 = 6 days. The repeated day 4 changes nothing.</p>` },
    { input: "days = [1, 5], passes = 3", output: "1", explain: `<p>Two one-day passes (day 1 and day 5) already cover everything; buying fewer passes than allowed is fine.</p>` }
  ],

  contract: `<p>Given sorted travel days (duplicates allowed) and a budget of at most <code>passes</code> passes, all of one common length L, return the smallest L for which some choice of start days covers every travel day. A pass of length L starting on day s covers s to s + L − 1. Using fewer passes than the budget is allowed.</p>`,
  clarify: [
    { q: "Must all passes have the same length?", a: "Yes. L is one number chosen for all passes; only the start days differ." },
    { q: "Do I have to use exactly the allowed number of passes?", a: "No, at most that many. Extra budget is simply unused, and the answer can be 1." },
    { q: "Can a pass start on a day the passenger does not travel, or run past the end of the year?", a: "Yes to both; starting days are free. It never helps to start a pass on a non-travel day, which the greedy check uses." },
    { q: "What do repeated days mean?", a: "Several trips on the same day. One pass valid that day covers all of them." }
  ],
  constraints: `<p>1 ≤ <code>days.length</code> ≤ 10⁵ · 1 ≤ <code>days[i]</code> ≤ 366, sorted non-decreasing · 1 ≤ <code>passes</code> ≤ 10⁵.</p>`,
  target: `<p>A check for one length is a single greedy pass, O(n) = 10⁵ steps. The answer lies in [1, last − first + 1] ≤ 366, so trying every length would cost up to 366 checks, about 3.7·10⁷ steps, which would still pass. Binary search needs at most 9 checks, and it is the method that keeps working if day numbers grow (for example a horizon of several years, or 10⁹ days), where trying every length is impossible. The point of this problem is to practise the monotonicity argument and the greedy proof.</p>`,
  handExample: {
    input: "days = [2, 3, 7, 8, 9, 15], passes = 2",
    answer: "7",
    accept: ["7", "seven"],
    explain: `<p>With L = 7: a pass from day 2 covers 2–8 (days 2, 3, 7, 8), and a pass from day 9 covers 9–15. With L = 6: passes start at 2 (covering 2–7), 8 (covering 8–13) and 15, three in all. So the answer is 7.</p>`
  },
  six: {
    contract: "Smallest common pass length L such that at most `passes` passes of length L, started on any days, cover every travel day.",
    constraints: "n ≤ 10⁵ sorted days in [1, 366], passes ≤ 10⁵: L lies in [1, span + 1] ≤ 366; a check is O(n).",
    example: "[2, 3, 7, 8, 9, 15], passes = 2 → 7 (passes 2–8 and 9–15).",
    brute: "Try L = 1, 2, … and, for each, count passes greedily: O(span × n), at most 366 × 10⁵.",
    bottleneck: "Lengths are tried one at a time, but if length L is enough then every longer length is too, so binary search on L needs only about log₂ 366 ≈ 9 checks.",
    invariant: "Every length below lo needs too many passes, and length hi is enough. The greedy pass must cover exactly L days (start + L − 1), hi must start at span + 1, and the test is at most, not exactly, the budget."
  },
  hints: {
    h1: `<p>If you were told the length L, could you work out quickly how many passes are needed? Where should the first pass start?</p>`,
    h2: `<p>The earliest travel day must be covered by some pass, and starting that pass exactly on that day covers the most later days. So the fewest passes for a length L comes from a greedy scan. How does that count change as L grows?</p>`,
    idea: `<p>Binary search L over <code>[1, days[n − 1] − days[0] + 1]</code>. For <code>mid</code>, scan the days keeping the last covered day; when a day is not covered, buy a pass starting there, covering up to <code>d + mid − 1</code>. If the count is at most <code>passes</code>, set <code>hi = mid</code>, else <code>lo = mid + 1</code>.</p>`
  },
  steps: [
    { label: "Count passes for one length", html: `<p><code>passesNeeded(days, L)</code>: keep <code>coveredUntil</code>, the last day covered so far (0 at the start, since days are at least 1). For each day d, if <code>d &gt; coveredUntil</code>, buy a pass starting on d and set <code>coveredUntil = d + L − 1</code>. Repeated days are skipped automatically.</p>` },
    { label: "Argue that the greedy start is best", html: `<p>The first uncovered day d needs a pass that starts no later than d. Among such passes, the one starting exactly on d ends latest, so it covers every later day that any other choice covers. Exchanging the first pass of any plan for this one never needs more passes.</p>` },
    { label: "Argue monotonicity and bound L", html: `<p>If length L works, length L + 1 works with the same start days. One pass of length <code>last − first + 1</code> covers everything and the budget is at least 1, while L = 1 is the smallest length. Search <code>[1, last − first + 1]</code>.</p>` },
    { label: "Binary search on L", html: `<p>The M8 template: <code>mid = lo + (hi − lo) / 2</code>; if <code>passesNeeded(mid) &lt;= passes</code>, <code>hi = mid</code>, otherwise <code>lo = mid + 1</code>. Return <code>lo</code>.</p>` }
  ],
  correctness: `<p><b>Greedy needs the fewest passes for a fixed L.</b> Let the greedy passes start on g₁ &lt; g₂ &lt; …, and take any valid plan, its passes sorted by start day: o₁ ≤ o₂ ≤ …. Claim: after j passes, greedy has covered every travel day up to at least o<sub>j</sub> + L − 1, the last day the plan's first j passes can reach. For j = 1: the earliest travel day d₁ must be covered, so o₁ ≤ d₁ = g₁, and greedy's first pass reaches g₁ + L − 1 ≥ o₁ + L − 1. If the claim holds for j, the next travel day greedy has not covered is later than o<sub>j</sub> + L − 1, so the plan covers it with a later pass, whose start is at most that day; greedy starts exactly on it and reaches at least as far. So greedy never uses more passes than the plan.</p>
<p><b>Monotonicity and bounds.</b> A plan for length L works unchanged for L + 1, so "at most <code>passes</code> passes suffice" is false and then true as L grows. Length last − first + 1 needs one pass, and passes ≥ 1, so the answer lies in [1, last − first + 1].</p>
<p><b>Search.</b> Invariant: every length below lo needs more than <code>passes</code> passes, and length hi needs at most <code>passes</code>. It holds at the start by the bounds, each branch keeps it by monotonicity, and lo ≤ mid &lt; hi shrinks the range, so the loop ends with lo = hi, the smallest length that is enough.</p>`,
  complexity: `<p><b>Time.</b> At most ⌈log₂ 366⌉ = 9 iterations, each one O(n) greedy scan: O(n log D) with D = last − first + 1 ≤ 366, about 9·10⁵ steps for n = 10⁵.</p>
<p><b>Space.</b> O(1): a counter and the last covered day.</p>`,
  traceNote: `<p>The search range starts at [1, 11] because the days span 1 to 11. Watch the "passes needed" column fall as <code>mid</code> grows: that is the monotonicity the search relies on.</p>`,
  wrong: [
    {
      id: "w1", label: "A pass that covers one day too many", defect: "off-by-one",
      find: "coveredUntil = d + length - 1;",
      replace: "coveredUntil = d + length;",
      why: `<p>A pass of length L starting on day d covers d through d + L − 1: L days, counting d itself. Writing d + L lets every pass cover L + 1 days, so the check accepts lengths that are one too short. Two consecutive days with one pass then seem to need only a one-day pass.</p>`,
      test: { a: [[1, 2], 1], e: 2 }, stress: true
    },
    {
      id: "w2", label: "An upper bound that is not enough", defect: "invariant",
      find: "int lo = 1, hi = days[days.length - 1] - days[0] + 1;",
      replace: "int lo = 1, hi = days[days.length - 1] - days[0];",
      why: `<p>The template never checks <code>hi</code>: the invariant assumes it is already a working length, and the loop returns it when nothing smaller works. The span from day 1 to day 3 needs a pass of 3 days, but <code>last − first</code> is 2, which fails with one pass and is returned anyway.</p>`,
      test: { a: [[1, 3], 1], e: 3 }
    },
    {
      id: "w3", label: "Requiring exactly the allowed number of passes", defect: "contract",
      find: "if (passesNeeded(days, mid) <= passes) hi = mid;",
      replace: "if (passesNeeded(days, mid) == passes) hi = mid;",
      why: `<p>The passenger buys <i>at most</i> the given number of passes. With three allowed and two travel days, the greedy count is never 3, so no length is accepted and the search drifts to its upper end. The question "exactly p" is also not monotone in L, which breaks the search even when the count can reach p.</p>`,
      test: { a: [[1, 5], 3], e: 1 }
    }
  ],
  variations: [
    `<p><b>A longer horizon:</b> if day numbers could reach 10⁹ (several years of daily trips, or minutes instead of days), trying every length would be hopeless, while binary search needs about 30 greedy scans. Use a long if start + length can pass 2³¹ − 1.</p>`,
    `<p><b>Fixed length, fewest passes:</b> drop the search and run only the greedy check; that is Minimum Number of Arrows to Burst Balloons (LeetCode 452) in disguise.</p>`,
    `<p><b>Passes of different prices:</b> with several pass lengths at different fares (1, 7 and 30 days), the cheapest cover is a DP over travel days: Minimum Cost For Tickets (LeetCode 983).</p>`,
    `<p><b>Capacity To Ship Packages Within D Days (LeetCode 1011):</b> the same shape: minimise a size so that a greedy scan needs at most a given number of groups.</p>`
  ],
  explain: `<p>"First I'd check monotonicity: if passes of length L cover everything, passes one day longer do too, with the same start days. So I can binary search on L, between one and the span from the first to the last travel day plus one, because a single pass that long always works. To check a length I scan the sorted days, keeping the last covered day. When a day isn't covered I buy a pass starting exactly on it, which is the best possible start: any pass covering that day starts no later, so it ends no later. Repeated days are covered for free. If the count is within the budget, I move hi to mid, otherwise lo to mid plus one, keeping the invariant that everything below lo needs too many passes and hi is enough. That's about nine scans of n days, O(n log D) time and O(1) space. I'd test one travel day, all trips on one day, a budget bigger than the number of days, and one pass for the whole year."</p>`,
  followups: [
    { q: "Why is starting each pass on the first uncovered day optimal?", a: "That day must be covered by a pass that starts on it or earlier. Starting on it makes the pass end as late as possible, so it covers a superset of the later days any other choice covers. By induction greedy never needs more passes." },
    { q: "How would you also return the start days?", a: "Run the greedy check once more with the final length and record each day on which it buys a pass." }
  ],
  insight: {
    trigger: "The smallest size or length such that a limited number of identical pieces covers or holds everything, with sorted positions.",
    technique: "Binary search on the length, with a greedy count that starts each piece at the first uncovered position.",
    invariant: "Lengths below lo need too many passes and hi is enough; a pass from d covers d to d + L − 1.",
    trap: "Covering d + L instead of d + L − 1, an upper bound one day short, and testing exactly instead of at most the budget."
  },
  related: ["P1011", "P0875", "P0410"]
};
