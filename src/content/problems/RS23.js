export default {
  id: "RS23",
  source: "Rail Saathi original",
  site: "original",
  title: "Cheapest Pass Plan",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["dp-1d"],
  module: "m22",

  statement: `<p>Rail Saathi sells suburban travel passes of several types. A pass of type j costs <code>costs[j]</code> rupees and is valid on <code>durations[j]</code> consecutive days, counted from the day you choose to start it. You know on which days of the coming year you will travel. Plan your passes so that every travel day is covered by at least one pass, and spend as little as possible.</p>
<p><b>Input.</b> <code>days</code>, the travel days of the year (numbered 1 to 365) in non-decreasing order; a day appears twice if you make two journeys on it. <code>durations</code> and <code>costs</code> describe the pass types: type j lasts <code>durations[j]</code> days and costs <code>costs[j]</code> rupees. A pass started on day t covers days t, t + 1, …, t + <code>durations[j]</code> − 1, and it may run past day 365.</p>
<p><b>Output.</b> The least total cost, in rupees, of a set of passes that covers every travel day.</p>
<p><b>Constraints.</b> 1 ≤ <code>days.length</code> ≤ 365 · 1 ≤ <code>days[i]</code> ≤ 365 · 1 ≤ k = <code>durations.length</code> = <code>costs.length</code> ≤ 50 · 1 ≤ <code>durations[j]</code> ≤ 365 · 1 ≤ <code>costs[j]</code> ≤ 10⁶</p>
<p><b>Method.</b> <code>public int cheapestPlan(int[] days, int[] durations, int[] costs)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "days = [1, 5, 9], durations = [1, 7, 30], costs = [4, 9, 30]", output: "12", explain: `<p>Three one-day passes cost ₹12. The 30-day pass covers everything but costs ₹30, and a 7-day pass for days 1 and 5 plus a one-day pass for day 9 costs ₹13.</p>` },
    { input: "days = [2, 3, 4, 5, 6, 20], durations = [1, 7], costs = [3, 10]", output: "13", explain: `<p>A 7-day pass started on day 2 covers days 2 to 8 for ₹10, and a one-day pass covers day 20 for ₹3. Six one-day passes would cost ₹18.</p>` },
    { input: "days = [1, 1, 2], durations = [1, 2], costs = [5, 6]", output: "6", explain: `<p>Day 1 has two journeys, but one pass covers the whole day. A 2-day pass started on day 1 covers days 1 and 2 for ₹6.</p>` }
  ],

  contract: `<p>Given sorted travel days in 1..365 (repeats allowed) and k pass types, each a number of consecutive days and a price, choose passes with any start days so that every travel day lies inside at least one pass, and return the least total price. Passes may overlap and may run past the end of the year.</p>`,
  clarify: [
    { q: "Can a pass start on a day without a journey?", a: "Yes, on any day, and it may run past day 365. Overlapping passes are allowed too; they are just wasteful." },
    { q: "What does a repeated day mean?", a: "Two journeys on the same day. One pass that is valid that day covers both, so a repeated day costs nothing extra." },
    { q: "Are the pass types sorted, and is a longer pass always dearer?", a: "Neither is promised. A longer pass can be cheaper than a shorter one, and the types come in any order." },
    { q: "Can the total overflow an int?", a: "No. Buying the cheapest pass type on every travel day already covers everything, so the answer is at most 365 · 10⁶ = 3.65·10⁸, below 2³¹ − 1." }
  ],
  constraints: `<p>1 ≤ <code>days.length</code> ≤ 365, days in 1..365 and non-decreasing · 1 ≤ k ≤ 50 · 1 ≤ <code>durations[j]</code> ≤ 365 · 1 ≤ <code>costs[j]</code> ≤ 10⁶</p>`,
  target: `<p>Trying every sequence of purchases branches up to k = 50 ways per pass, which is hopeless for a year of journeys. The input is small, though: at most 365 days and 50 pass types, so a method of 365 × 50 ≈ 1.8·10⁴ steps, or a few times that, is instant. The totals stay below 3.65·10⁸, inside an int.</p>`,
  handExample: {
    input: "days = [1, 2, 3, 10], durations = [1, 3, 15], costs = [2, 5, 9]",
    answer: "7",
    accept: ["7", "seven", "₹7", "rs 7"],
    explain: `<p>A 3-day pass for days 1 to 3 (₹5) and a one-day pass for day 10 (₹2) cost ₹7. The 15-day pass covers everything for ₹9, and four one-day passes cost ₹8.</p>`
  },
  six: {
    contract: "Cover every travel day with passes (type j: durations[j] consecutive days for costs[j] rupees, any start); minimise the total cost.",
    constraints: "Days 1..365, sorted, may repeat; k ≤ 50; costs ≤ 10⁶: O(365·k) ≈ 1.8·10⁴ steps; totals ≤ 3.65·10⁸, an int.",
    example: "[1, 2, 3, 10] with (1 day, ₹2), (3 days, ₹5), (15 days, ₹9) → 7.",
    brute: "At the first uncovered travel day, try every pass type starting there and recurse on the days it leaves uncovered: up to k^(number of passes) calls.",
    bottleneck: "How the earlier days were paid for does not matter to the rest of the plan; only the last day already covered does. There are only 365 such days.",
    invariant: "cheapest[d] = the least cost covering every travel day ≤ d: cheapest[d − 1] on a day without travel, otherwise the minimum over types of costs[j] + cheapest[max(0, d − durations[j])]. It breaks with the longest-pass greedy."
  },
  hints: {
    h1: `<p>Look at the last pass of a cheapest plan for the travel days up to some day d. Which of those days can it cover, and what is left for the other passes?</p>`,
    h2: `<p>Let cheapest[d] be the least cost of passes covering every travel day from day 1 to day d. If you do not travel on day d, nothing changes from day d − 1. If you do, some pass covers day d, and it costs nothing to let that pass end exactly on day d.</p>`,
    idea: `<p><code>cheapest[0] = 0</code>. For d = 1 up to the last travel day: on a day without travel copy <code>cheapest[d − 1]</code>; on a travel day take the minimum over the types of <code>costs[j] + cheapest[max(0, d − durations[j])]</code>. Return <code>cheapest[last]</code>.</p>`
  },
  steps: [
    { label: "Mark the travel days", html: `<p>Make a <code>boolean[] travel</code> up to the last travel day and set the travel days to true. A repeated day simply sets the same entry twice, which is right, because one pass covers every journey of the day.</p>` },
    { label: "The state, in words", html: `<p>cheapest[d] is the least total cost of a set of passes that covers every travel day from day 1 up to and including day d. The answer is cheapest[last travel day].</p>` },
    { label: "The transition", html: `<p>On a day without travel, the days to cover are the same as for d − 1: <code>cheapest[d] = cheapest[d − 1]</code>. On a travel day, some pass of type j covers day d. Moving it so that it ends exactly on day d loses nothing (it covers nothing after day d that matters here), so it covers days d − durations[j] + 1 to d, and the other passes must cover the travel days up to d − durations[j]: <code>cheapest[d] = min over j of costs[j] + cheapest[max(0, d − durations[j])]</code>.</p>` },
    { label: "The base case", html: `<p>cheapest[0] = 0: before day 1 there is nothing to cover. A pass longer than the days so far reaches back before day 1, so its rest is the empty prefix: that is what <code>Math.max(0, …)</code> says, and it also keeps the index inside the array.</p>` },
    { label: "The evaluation order and where the answer is", html: `<p>cheapest[d] reads only smaller days, so fill d = 1, 2, …, last in increasing order; the pass types can be tried in any order inside. The answer is cheapest[last], the last travel day.</p>` },
    { label: "Space, and why the longest pass is not always right", html: `<p>The table is one <code>int</code> per day, at most 366 entries; only the last max(durations) entries are ever read, so a ring buffer would do, but 1.5 KB is nothing. Buying the longest pass at each uncovered day looks thrifty, but in the first example the 30-day pass costs ₹30 while three day passes cost ₹12: the table tries every type as the last pass instead of committing to one.</p>` }
  ],
  correctness: `<p><b>Claim.</b> cheapest[d] equals OPT(d), the least cost of a set of passes covering every travel day ≤ d. Induction on d, with OPT(0) = 0.</p>
<p><b>A day without travel.</b> The travel days ≤ d are exactly those ≤ d − 1, so OPT(d) = OPT(d − 1).</p>
<p><b>A travel day, upper bound.</b> For every type j, a pass of type j ending on day d covers days d − durations[j] + 1 to d, and a cheapest set for the travel days ≤ d − durations[j] covers the rest. So OPT(d) ≤ costs[j] + OPT(max(0, d − durations[j])) for every j.</p>
<p><b>A travel day, lower bound.</b> Take a cheapest set P for the days ≤ d. Some pass p in P, of type j, covers day d, so it starts on a day t with t ≥ d − durations[j] + 1. Pass p covers nothing before day t, so the other passes cover every travel day ≤ t − 1, and in particular every travel day ≤ d − durations[j], because d − durations[j] ≤ t − 1. Their cost is therefore at least OPT(max(0, d − durations[j])), and the cost of P is at least costs[j] plus that, which is at least the minimum over all types.</p>
<p><b>Conclusion.</b> Both bounds meet, so the recurrence computes OPT(d), and every value it reads belongs to an earlier day, which is final by induction. The answer is cheapest[last].</p>`,
  complexity: `<p><b>Time.</b> Marking the days is O(n) for n journeys. The main loop visits at most 365 days and tries k ≤ 50 types on each travel day, with one subtraction, one <code>Math.max</code>, one array read and one <code>Math.min</code> each: O(L · k) for the last travel day L, at most 18 250 steps.</p>
<p><b>Space.</b> One <code>boolean[L + 1]</code> and one <code>int[L + 1]</code>: O(L), under 2 KB. The plain recursion over purchase sequences needs no table but makes up to k^(number of passes) calls.</p>`,
  traceNote: `<p>Each row is one day. Days without travel copy the day before. On day 9 the one-day pass gives 4 + cheapest[8] = 12, the 7-day pass 9 + cheapest[2] = 13 (it covers days 3 to 9, so day 1 still needs paying for), and the 30-day pass 30: the cheapest last pass is the shortest one.</p>`,
  wrong: [
    {
      id: "w1", label: "Buying the longest pass at every uncovered day", defect: "greedy",
      code: "class Solution {\n    public int cheapestPlan(int[] days, int[] durations, int[] costs) {\n        int longest = 0;\n        for (int j = 1; j < durations.length; j++)            // the longest pass, the cheaper one on a tie\n            if (durations[j] > durations[longest] || (durations[j] == durations[longest] && costs[j] < costs[longest])) longest = j;\n        int total = 0, coveredUntil = 0;                      // every day up to coveredUntil is covered\n        for (int d : days) {\n            if (d <= coveredUntil) continue;\n            total += costs[longest];                          // buy it on the first uncovered travel day\n            coveredUntil = d + durations[longest] - 1;\n        }\n        return total;\n    }\n}\n",
      why: `<p>The longest pass covers the most days per purchase, which feels like the thrifty choice. But a pass is worth buying only for the travel days it actually covers: in the first example the 30-day pass costs ₹30 to cover three journeys that three day passes cover for ₹12. No single rule (longest pass, lowest price per day) is right for every set of prices; the table tries every type as the last pass covering each travel day.</p>`,
      test: { a: [[1, 5, 9], [1, 7, 30], [4, 9, 30]], e: 12 }, stress: true
    },
    {
      id: "w2", label: "Leaving days without travel at 0", defect: "invariant",
      find: "                cheapest[d] = cheapest[d - 1];                 // no journey today: nothing new to cover",
      replace: "                continue;                                      // no journey today: nothing to do",
      why: `<p>A day without travel still needs a value: cheapest[d] means "every travel day up to d is covered", and that costs as much as for day d − 1. Left at 0, it tells a later pass that the days before it are already paid for. With journeys on days 1 and 3 and only a one-day pass for ₹5, day 3 reads cheapest[2] = 0 and the answer becomes ₹5 instead of ₹10. Every entry must keep the meaning written in the state, including the days where nothing happens.</p>`,
      test: { a: [[1, 3], [1], [5]], e: 10 }
    },
    {
      id: "w3", label: "A pass that reaches back before day 1", defect: "edge-case",
      find: "best = Math.min(best, costs[j] + cheapest[Math.max(0, d - durations[j])]);",
      replace: "best = Math.min(best, costs[j] + cheapest[d - durations[j]]);",
      why: `<p>A pass longer than the days so far would start before day 1, and <code>d − durations[j]</code> is then negative: for a single journey on day 1 and a 7-day pass, the index is −6 and the method throws <code>ArrayIndexOutOfBoundsException</code>. Such a pass is perfectly usable; everything before day 1 costs nothing, which is exactly what <code>Math.max(0, …)</code> expresses.</p>`,
      test: { a: [[1], [7], [10]], e: 10 }
    },
    {
      id: "w4", label: "Trying every sequence of purchases", defect: "too-slow",
      code: "class Solution {\n    public int cheapestPlan(int[] days, int[] durations, int[] costs) {\n        return from(days, durations, costs, 0);\n    }\n\n    private int from(int[] days, int[] durations, int[] costs, int i) {   // days[i] is the first uncovered day\n        if (i == days.length) return 0;\n        int best = Integer.MAX_VALUE;\n        for (int j = 0; j < durations.length; j++) {\n            int next = i;\n            while (next < days.length && days[next] <= days[i] + durations[j] - 1) next++;\n            best = Math.min(best, costs[j] + from(days, durations, costs, next));\n        }\n        return best;\n    }\n}\n",
      why: `<p>This search is correct, because some cheapest plan starts every pass on the first travel day it covers, and it is fine for a handful of journeys. But nothing is remembered: with day, week and month passes and a journey every day, the call for a day is repeated for every way of reaching it, and the number of calls explodes. The answer of <code>from(i)</code> depends only on i, so a memo of 365 entries, or the table over days, makes it O(365·k).</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Minimum Cost For Tickets (LeetCode 983):</b> the same problem with three fixed pass types of 1, 7 and 30 days.</p>`,
    `<p><b>Travel days up to 10⁹:</b> a table over calendar days is too large, so index by the journeys instead: best[i] is the least cost to cover journeys i..n − 1, and a pass bought on day <code>days[i]</code> jumps to the first journey it does not cover, found by binary search or by one moving pointer per type. O(n·k).</p>`,
    `<p><b>Coin Change (LeetCode 322):</b> another "which piece comes last" DP where the obvious greedy, the largest coin first, has small counterexamples.</p>`,
    `<p><b>Passes limited to m journeys:</b> if a pass also stops after m journeys, its end depends on both days and journeys, so the jump in the journey-indexed version takes the earlier of the two limits; the state is unchanged.</p>`
  ],
  explain: `<p>"First I checked the greedy, buying the longest pass whenever a journey isn't covered, and it fails: with day passes at four rupees and a thirty-day pass at thirty, three journeys cost twelve, not thirty. So I write the state in words: cheapest of d is the least cost to cover every travel day up to day d. On a day without a journey it's the same as the day before. On a travel day some pass covers day d, and I can let it end exactly on d, so it covers the last durations of j days and the rest is cheapest of d minus durations of j, or zero if that goes before day one. I take the minimum over the pass types. The base case is cheapest of zero equals zero, I fill the days in increasing order, and the answer is the entry for the last travel day. That's 365 days times at most fifty types, about eighteen thousand steps, and one array of 366 ints; the total stays under four times ten to the eight, so an int is fine. I'd test a pass longer than the trip, two journeys on one day, a longer pass that's cheaper, and the greedy counterexample."</p>`,
  followups: [
    { q: "How would you list the passes to buy?", a: "Store, for each travel day, the type j that gave the minimum. Start at the last travel day d: buy type j to cover days d − durations[j] + 1 to d, jump to the last travel day at or before d − durations[j], and repeat until no day is left. That is O(365) extra work and one more int array." },
    { q: "What if the travel days could be anywhere up to 10⁹?", a: "Index the table by journeys instead of calendar days: best[i] = min over j of costs[j] + best[first journey on or after days[i] + durations[j]], filled from the last journey backwards. The first journey not covered is found by binary search, O(n·k·log n), or by k pointers that only move forwards, O(n·k)." }
  ],
  insight: {
    trigger: "Cover a set of days (or points on a line) with intervals of a few fixed lengths and prices, at the least total price.",
    technique: "DP over days: cheapest[d] = cheapest[d − 1] without travel, else min over types of cost + cheapest[max(0, d − duration)].",
    invariant: "cheapest[d] is the least cost covering every travel day ≤ d, for every d, including the days without travel.",
    trap: "Buying the longest (or best-rate) pass, leaving days without travel at 0, and indexing before day 1."
  },
  related: ["P0322", "P1235", "P0198"]
};
