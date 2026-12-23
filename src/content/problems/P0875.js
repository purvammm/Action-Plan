export default {
  id: "P0875",
  source: "LeetCode 875",
  site: "leetcode",
  num: 875,
  title: "Koko Eating Bananas",
  url: "https://leetcode.com/problems/koko-eating-bananas/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["binary-search-answer"],
  module: "m08",

  contract: `<p>There are piles of bananas, <code>piles[i]</code> in pile i, and <code>h</code> hours. Koko chooses a fixed eating speed k (bananas per hour). Each hour she picks one pile and eats k bananas from it; if the pile has fewer than k left, she finishes it and waits for the rest of that hour. So a pile of p bananas takes ⌈p / k⌉ hours. Return the smallest whole number k that lets her finish every pile within <code>h</code> hours.</p>`,
  clarify: [
    { q: "Can she move to another pile in the same hour after finishing one?", a: "No. A pile that takes part of an hour still uses the whole hour, which is why each pile costs ⌈p / k⌉ hours." },
    { q: "Is there always an answer?", a: "Yes: h ≥ n, and speed max(piles) finishes every pile in one hour, so it always works. The answer lies in [1, max(piles)]." },
    { q: "Can the total number of hours overflow an int?", a: "At speed 1 it is the total number of bananas, up to 10⁴ × 10⁹ = 10¹³. Sum the hours in a long." },
    { q: "Does the speed have to be a whole number?", a: "Yes, k is a positive integer, and we want the smallest one that works." }
  ],
  constraints: `<p>1 ≤ <code>piles.length</code> ≤ 10⁴ · <code>piles.length</code> ≤ <code>h</code> ≤ 10⁹ · 1 ≤ <code>piles[i]</code> ≤ 10⁹.</p>`,
  target: `<p>Checking one speed costs O(n) = 10⁴ steps. Trying every speed from 1 upward can take up to 10⁹ speeds, 10¹³ steps in all. The answer range [1, 10⁹] is huge but ordered, and "fast enough" is monotone in k, so binary search on k needs about 30 checks: 3·10⁵ steps, O(n log max). Hours need a long, and the midpoint must be <code>lo + (hi − lo) / 2</code>.</p>`,
  handExample: {
    input: "piles = [4, 9, 6], h = 5",
    answer: "5",
    accept: ["5", "five"],
    explain: `<p>At speed 4 the piles take 1 + 3 + 2 = 6 hours, too many. At speed 5 they take 1 + 2 + 2 = 5 hours, which fits. Every slower speed takes at least as long as speed 4, so 5 is the smallest that works.</p>`
  },
  six: {
    contract: "Find the smallest integer speed k such that the sum of ⌈p / k⌉ over all piles is at most h.",
    constraints: "n ≤ 10⁴, piles and h up to 10⁹: speeds range over [1, 10⁹]; hours at low speeds reach 10¹³, so use a long.",
    example: "[4, 9, 6], h = 5 → 5 (speed 4 needs 6 hours, speed 5 needs 5).",
    brute: "Try k = 1, 2, 3, … and return the first speed whose total hours fit: O(answer × n), up to 10¹³ steps.",
    bottleneck: "The scan tests speeds one at a time, but if speed k is fast enough then every faster speed is too. That monotone yes/no question lets binary search skip half of the remaining speeds per check.",
    invariant: "Every speed below lo is too slow, and speed hi is fast enough. It breaks with integer division in place of rounding up, an int that overflows, or a search that starts at speed 0."
  },
  hints: {
    h1: `<p>Forget about finding k directly. If someone handed you a speed k, could you check quickly whether Koko finishes in time?</p>`,
    h2: `<p>Hours at speed k are the sum of ⌈p / k⌉. If k is fast enough, is k + 1 also fast enough? Then "fast enough" is false for small speeds and true for large ones. What are the smallest and largest speeds worth considering?</p>`,
    idea: `<p>Binary search on the speed over <code>[1, max(piles)]</code>. For <code>mid</code>, compute the hours as a long sum of <code>(p + mid − 1) / mid</code>. If they are at most h, keep <code>mid</code> with <code>hi = mid</code>; otherwise <code>lo = mid + 1</code>. Return <code>lo</code>.</p>`
  },
  steps: [
    { label: "Write the check for one speed", html: `<p><code>hoursAt(piles, k)</code> sums <code>(p + k − 1) / k</code>, which is ⌈p / k⌉ in integer arithmetic. The sum goes in a <code>long</code>. Each check is O(n).</p>` },
    { label: "Argue monotonicity", html: `<p>A larger speed never makes a pile take longer: ⌈p / k⌉ does not increase as k grows, so neither does the sum. Hence "<code>hoursAt(k) &lt;= h</code>" is false for every speed below the answer and true for every speed from the answer on. Write this argument before any code.</p>` },
    { label: "Bound the answer", html: `<p>The slowest sensible speed is 1. Speed <code>max(piles)</code> finishes each pile in one hour, n hours in total, and n ≤ h, so it always works. Search <code>[1, max(piles)]</code>.</p>` },
    { label: "Search for the first speed that works", html: `<p>The same template as 704: while <code>lo &lt; hi</code>, take <code>mid = lo + (hi − lo) / 2</code>; if <code>mid</code> is fast enough, <code>hi = mid</code>, else <code>lo = mid + 1</code>. Return <code>lo</code>.</p>` }
  ],
  correctness: `<p><b>Monotonicity.</b> For each pile, k ≤ k′ implies ⌈p / k⌉ ≥ ⌈p / k′⌉, so H(k) = Σ ⌈p / k⌉ is non-increasing in k, and the predicate H(k) ≤ h is false up to some speed and true from the answer A on.</p>
<p><b>Bounds.</b> H(max(piles)) = n ≤ h, so A ≤ max(piles); and A ≥ 1. So A lies in [1, max(piles)].</p>
<p><b>Invariant.</b> H(k) &gt; h for every k &lt; lo, and H(hi) ≤ h. Initially lo = 1 (nothing below it) and hi = max(piles) (fast enough). If H(mid) ≤ h, setting hi = mid keeps the second part; otherwise, by monotonicity, every k ≤ mid is too slow, so lo = mid + 1 keeps the first part.</p>
<p><b>Termination.</b> lo ≤ mid &lt; hi, so each step shrinks hi − lo; the loop ends with lo = hi, a speed that works while every smaller speed fails, which is A.</p>`,
  complexity: `<p><b>Time.</b> The range [1, max] has at most 10⁹ values, so the loop runs at most ⌈log₂ 10⁹⌉ = 30 times, and each check is one pass over n piles with an integer division per pile: O(n log max) ≈ 3·10⁵ divisions. Finding max(piles) is one more pass.</p>
<p><b>Space.</b> O(1): the check keeps one long, and nothing is copied.</p>`,
  traceNote: `<p>Each row is one check. The speeds probed jump around (6, 3, 5, 4), but <code>lo</code> only rises and <code>hi</code> only falls, and the "fast enough" column is exactly what moves them.</p>`,
  wrong: [
    {
      id: "w1", label: "Math.ceil(p / k) with integer division", defect: "modulo",
      find: "for (int p : piles) hours += (p + k - 1) / k;  // p + k - 1 <= 2 * 10^9 - 1 still fits in an int",
      replace: "for (int p : piles) hours += (long) Math.ceil(p / k);",
      why: `<p><code>p / k</code> on two ints is already rounded down before <code>Math.ceil</code> sees it, so the call changes nothing: a pile of 3 at speed 2 counts as 1 hour instead of 2. Every speed looks faster than it is, and the search returns a speed that is too small. Use <code>(p + k − 1) / k</code>, or <code>Math.ceil((double) p / k)</code>.</p>`,
      test: { a: [[3], 1], e: 3 }, stress: true
    },
    {
      id: "w2", label: "Trying every speed from 1 upward", defect: "too-slow",
      code: "class Solution {\n    public int minEatingSpeed(int[] piles, int h) {\n        for (int k = 1; ; k++) {                       // try every speed in turn\n            long hours = 0;\n            for (int p : piles) hours += (p + k - 1) / k;\n            if (hours <= h) return k;\n        }\n    }\n}\n",
      why: `<p>This is the brute force, and it is correct. But the answer can be 10⁹, and every speed costs a pass over 10⁴ piles: up to 10¹³ steps. Because "fast enough" is monotone, binary search needs only about 30 passes.</p>`,
      perf: 2
    },
    {
      id: "w3", label: "An int for the total hours", defect: "overflow",
      code: "class Solution {\n    public int minEatingSpeed(int[] piles, int h) {\n        int lo = 1, hi = 0, best = 0;\n        for (int p : piles) hi = Math.max(hi, p);\n        while (lo <= hi) {                             // the closed template, recording the best speed\n            int mid = lo + (hi - lo) / 2;\n            int hours = 0;\n            for (int p : piles) hours += (p + mid - 1) / mid;\n            if (hours <= h) {\n                best = mid;\n                hi = mid - 1;\n            } else {\n                lo = mid + 1;\n            }\n        }\n        return best;\n    }\n}\n",
      why: `<p>At low speeds the hours are close to the total number of bananas, here 3 × 805 306 368 ≈ 2.4·10⁹ at speed 1, more than 2³¹ − 1. The int sum wraps to a negative number, which is "at most h", so a hopelessly slow speed is accepted. This closed version of the search ends by probing speed 1; the half-open template above never probes below about half the answer, which is why it survives, but the long is what makes the check correct for every speed.</p>`,
      test: { a: [[805306368, 805306368, 805306368], 1000000000], e: 3 }
    },
    {
      id: "w4", label: "Starting the search at speed 0", defect: "edge-case",
      find: "int lo = 1, hi = 0;",
      replace: "int lo = 0, hi = 0;",
      why: `<p>Speed 0 is not a speed: when the largest pile has one banana, the first probe is <code>mid = 0</code>, and <code>(p + k − 1) / k</code> divides by zero. The lower end of the answer range must be the smallest value the question makes sense for.</p>`,
      test: { a: [[1], 1], e: 1 }
    }
  ],
  variations: [
    `<p><b>Capacity To Ship Packages Within D Days (LeetCode 1011):</b> the same search on a capacity, with a greedy check that fills each day in order.</p>`,
    `<p><b>Minimum Number of Days to Make m Bouquets (LeetCode 1482):</b> search on the day; the check counts runs of bloomed flowers. Monotone because flowers never un-bloom.</p>`,
    `<p><b>Minimum Time to Complete Trips (LeetCode 2187):</b> search on time; trips by time t are Σ ⌊t / time[i]⌋, which grows with t. The upper bound is min(time) × totalTrips, so the range needs a long.</p>`,
    `<p><b>Early exit in the check:</b> stop summing as soon as the hours exceed h. It saves time and also keeps the sum small, but write the long anyway so the code stays correct if someone removes the early exit.</p>`
  ],
  explain: `<p>"I can't compute the speed directly, but given a speed I can check it: the hours are the sum of p over k rounded up, which I compute as p plus k minus one, over k, summed in a long because at speed one it's the total bananas, up to ten to the thirteen. The key fact is monotonicity: a faster speed never takes more hours, so 'fast enough' is false for slow speeds and true from the answer on. The answer is between one and the largest pile, because at that speed every pile takes one hour and h is at least the number of piles. So I binary search that range with the invariant that everything below lo is too slow and hi is fast enough: if mid works I set hi to mid, otherwise lo to mid plus one. About thirty checks of n each, so O(n log max) time and O(1) space. I'd test h equal to the number of piles, a single pile, and huge piles where an int would overflow."</p>`,
  followups: [
    { q: "How do you know binary search is allowed here?", a: "Because the predicate 'hours at speed k ≤ h' is monotone in k: each pile's ⌈p / k⌉ can only fall as k grows. Without monotonicity, the search could discard the answer." },
    { q: "Could you narrow the range further?", a: "Yes: no speed below ⌈total / h⌉ can work, because H(k) ≥ total / k. Starting there saves a few iterations, but the range stays logarithmic either way." }
  ],
  insight: {
    trigger: "Minimise or maximise a number (speed, capacity, time) subject to a yes/no test that gets easier in one direction.",
    technique: "Binary search on the answer: bound it, write an O(n) check, and find the first value where the check passes.",
    invariant: "Everything below lo fails the check and hi passes it; the check is monotone in the answer.",
    trap: "Math.ceil(p / k) on ints rounds down first; the hour total needs a long; speed 0 divides by zero."
  },
  related: ["P1011", "P0410", "RS05", "P0704"]
};
