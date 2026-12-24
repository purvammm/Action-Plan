export default {
  id: "RS22",
  source: "Rail Saathi original",
  site: "original",
  title: "Fewest Water Stops",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["greedy"],
  module: "m21",

  statement: `<p>A Rail Saathi heritage steam train runs from km 0 to km D on a desert route where water is available only at some stations. Its tank holds enough water for R km and is full at the start, and a stop at a water station refills it completely. The crew wants the fewest water stops that get the train to km D.</p>
<p><b>Input.</b> <code>distance</code> is D, <code>range</code> is R, and <code>stations</code> lists the positions (in km from the start) of the stations with water, in increasing order.</p>
<p><b>Output.</b> The fewest refills needed to reach km D, or −1 if the train cannot get there. The train may arrive at a station, or at km D, at the very moment its water runs out.</p>
<p><b>Constraints.</b> 1 ≤ <code>distance</code> ≤ 10⁹ · 1 ≤ <code>range</code> ≤ 10⁹ · 0 ≤ <code>stations.length</code> ≤ 10⁵ · 0 &lt; <code>stations[0]</code> &lt; <code>stations[1]</code> &lt; … &lt; <code>distance</code></p>
<p><b>Method.</b> <code>public int fewestStops(int distance, int range, int[] stations)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "distance = 100, range = 40, stations = [20, 35, 60, 75, 90]", output: "2", explain: `<p>The first tank lasts to km 40. Refilling at km 35, the farthest station before that, lets the train reach km 75, and refilling at km 75 reaches km 115, past the end. One stop is never enough: any first stop is at km 35 or earlier, so after it the train gets no further than km 75.</p>` },
    { input: "distance = 50, range = 20, stations = [10, 20, 45]", output: "-1", explain: `<p>From km 20, the last station a full tank can bring the train to, the next station is at km 45: a 25 km gap, longer than the 20 km a full tank lasts.</p>` },
    { input: "distance = 30, range = 30, stations = [10]", output: "0", explain: `<p>The first tank lasts exactly to km 30, which is enough: arriving as the water runs out counts.</p>` }
  ],

  contract: `<p>Given D, R and the station positions in increasing order, return the fewest refills for a train that starts at km 0 with a full tank good for R km and must reach km D. Refills happen only at stations and always fill the tank completely. Reaching a point exactly when the water runs out is allowed. Return 0 if the first tank is enough and −1 if km D cannot be reached at all.</p>`,
  clarify: [
    { q: "Does the train start with a full tank?", a: "Yes. It can cover R km before it needs any station." },
    { q: "Can the train reach a station exactly when the water runs out?", a: "Yes. A point exactly R km after the last refill is reachable, and the same holds for km D." },
    { q: "Does a refill always fill the tank completely?", a: "Yes. Only the number of stops counts, so there is no reason to take less." },
    { q: "Are the stations sorted, and can there be none?", a: "They are strictly increasing and lie strictly between 0 and D. The array may be empty." },
    { q: "Can a position plus the range overflow an int?", a: "The largest sum is a station position plus R, below 10⁹ + 10⁹ = 2·10⁹, which is less than 2³¹ − 1 ≈ 2.147·10⁹. An int is enough here, but only just, so it is worth checking." }
  ],
  constraints: `<p>1 ≤ D, R ≤ 10⁹ · 0 ≤ n ≤ 10⁵ stations · 0 &lt; positions &lt; D, strictly increasing</p>`,
  target: `<p>A DP over the stations, the fewest stops that end with a refill at station i, looks at every earlier station within R: when the tank is large that is about n²/2 = 5·10⁹ steps. The target is O(n): each station looked at once, in the order given, with no sorting needed.</p>`,
  handExample: {
    input: "distance = 25, range = 10, stations = [4, 8, 12, 18, 21]",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>The first tank reaches km 10, and the farthest station within it is km 8, which gives a reach of km 18. The station at km 18 is exactly at that limit and still counts; refilling there reaches km 28, past the end. One stop is not enough, because it gets the train to km 18 at most.</p>`
  },
  six: {
    contract: "Start at km 0 with a full tank (R km); refill fully at stations only; fewest refills to reach km D, or −1.",
    constraints: "n ≤ 10⁵ sorted stations, D and R ≤ 10⁹ (position + R < 2³¹ − 1): one O(n) pass.",
    example: "D = 25, R = 10, stations [4, 8, 12, 18, 21] → 2 (refill at km 8 and km 18).",
    brute: "best[i] = 1 + the minimum of best[j] over earlier stations j within R of station i: O(n²).",
    bottleneck: "The DP considers every earlier station, but only the farthest one in reach ever needs to be chosen: refilling further along is never worse.",
    invariant: "After k refills the greedy's reach is at least the reach of any plan with k refills (greedy stays ahead). It breaks if the train refills at the nearest station, or if a station exactly at the limit is treated as out of reach."
  },
  hints: {
    h1: `<p>Describe the train's situation after some number of stops by one number: how far it could still get. Which stop makes that number as large as possible?</p>`,
    h2: `<p>Keep <code>reach</code>, the farthest point the current water can get the train to. Among the stations at or before <code>reach</code>, refilling at the farthest one gives the largest new reach. Try to show that no other plan with the same number of stops can ever be further ahead.</p>`,
    idea: `<p>Start with <code>reach = range</code>. While <code>reach &lt; distance</code>: move an index forward over every station with position ≤ <code>reach</code>, remembering the last one; if there was no new station, return −1; otherwise count a stop and set <code>reach = farthest + range</code>. Return the count.</p>`
  },
  steps: [
    { label: "Measure progress by reach", html: `<p>After some refills, all that matters is how far the train can still go: <code>reach</code>, which starts at <code>range</code>. The train is finished as soon as <code>reach &gt;= distance</code>.</p>` },
    { label: "Collect the stations in reach", html: `<p>Move an index <code>i</code> forward over every station with <code>stations[i] &lt;= reach</code>. The comparison is <code>&lt;=</code> because the train may arrive as its water runs out. The index never moves back, so each station is looked at once overall.</p>` },
    { label: "Refill at the farthest of them", html: `<p>The last station passed over is the farthest one in reach. Count a stop and set <code>reach = farthest + range</code>, at most about 2·10⁹, which still fits in an int.</p>` },
    { label: "Detect a gap that is too wide", html: `<p>If no new station lies within reach, refilling again at the last station would change nothing: the next gap is longer than a full tank. Return −1.</p>` }
  ],
  correctness: `<p><b>Greedy stays ahead.</b> Let g(k) be the greedy's reach after k refills, and take any plan that refills at stations s(1) &lt; s(2) &lt; … with reach o(k) = s(k) + R after k refills, where each s(k) ≤ o(k − 1), because the train must get there. Claim: g(k) ≥ o(k) for every k the plan uses.</p>
<p><b>Base case.</b> g(0) = o(0) = R: both start with a full tank.</p>
<p><b>Step.</b> Suppose g(k − 1) ≥ o(k − 1). The plan's next station satisfies s(k) ≤ o(k − 1) ≤ g(k − 1), so it is one of the stations the greedy can reach after k − 1 refills. The greedy refills at the farthest such station f(k), so f(k) ≥ s(k) and g(k) = f(k) + R ≥ s(k) + R = o(k).</p>
<p><b>Conclusion.</b> If some plan reaches km D with m refills, then g(m) ≥ o(m) ≥ D, so the greedy stops after at most m refills; it cannot use fewer than the best plan, so its count is the minimum. If the greedy finds no new station in reach, every station up to g(k) lies at or before its last refill point, so by the claim no plan can ever reach beyond g(k) &lt; D, and −1 is right.</p>`,
  complexity: `<p><b>Time.</b> The index <code>i</code> only moves forward, so the inner loop runs n times in total, and every pass of the outer loop either moves <code>i</code> at least once or returns. Total O(n), about 10⁵ comparisons. The input is already sorted, so no O(n log n) sort is needed.</p>
<p><b>Space.</b> O(1): a few ints. The DP it replaces needs an array of n entries and O(n²) time.</p>`,
  traceNote: `<p>Each row is one refill. Watch <code>stations seen</code>: it only grows, which is why the whole scan is linear, and each refill is at the last station seen, the farthest one within the previous reach.</p>`,
  wrong: [
    {
      id: "w1", label: "Refilling at the nearest station ahead", defect: "greedy",
      code: "class Solution {\n    public int fewestStops(int distance, int range, int[] stations) {\n        int stops = 0, pos = 0, i = 0;\n        while (pos + range < distance) {                  // the water does not last to the end\n            if (i == stations.length || stations[i] > pos + range) return -1;\n            pos = stations[i++];                          // refill at the nearest station ahead\n            stops++;\n        }\n        return stops;\n    }\n}\n",
      why: `<p>"Refill early, to keep the tank full" sounds cautious, but every early stop spends a refill on water the train did not need yet. For D = 10, R = 6 and stations at km 2 and km 5, this version stops at both, although one stop at km 5 reaches km 11. The stays-ahead claim fails at the first stop: refilling at km 2 gives a reach of km 8, behind the km 11 of the farthest station.</p>`,
      test: { a: [10, 6, [2, 5]], e: 1 }, stress: true
    },
    {
      id: "w2", label: "Treating a station at the limit as out of reach", defect: "off-by-one",
      find: "while (i < stations.length && stations[i] <= reach) farthest = stations[i++];",
      replace: "while (i < stations.length && stations[i] < reach) farthest = stations[i++];",
      why: `<p>The statement lets the train arrive just as the water runs out. With <code>&lt;</code>, a station exactly R km away is ignored: for D = 10, R = 5 and a station at km 5, this version finds no station and returns −1 instead of 1. Turn "may arrive exactly when the water runs out" into the comparison before writing the loop.</p>`,
      test: { a: [10, 5, [5]], e: 1 }
    },
    {
      id: "w3", label: "A DP over every earlier station", defect: "too-slow",
      code: "class Solution {\n    public int fewestStops(int distance, int range, int[] stations) {\n        if (range >= distance) return 0;\n        int n = stations.length, answer = -1;\n        int[] best = new int[n];                          // best[i]: fewest refills ending with one at station i\n        for (int i = 0; i < n; i++) {\n            best[i] = stations[i] <= range ? 1 : Integer.MAX_VALUE;\n            for (int j = i - 1; j >= 0 && stations[i] - stations[j] <= range; j--)   // every earlier station in range\n                if (best[j] != Integer.MAX_VALUE) best[i] = Math.min(best[i], best[j] + 1);\n            if (best[i] != Integer.MAX_VALUE && distance - stations[i] <= range && (answer == -1 || best[i] < answer))\n                answer = best[i];\n        }\n        return answer;\n    }\n}\n",
      why: `<p>The DP is correct and a sensible first idea, but each station looks at every earlier station within R. With stations at km 1, 2, …, 10⁵ and a 50 000 km tank, that is about 5·10⁴ predecessors for each of 10⁵ stations, 5·10⁹ steps. The stays-ahead proof shows that only the farthest station in reach is ever worth choosing, so the whole inner loop collapses into one forward-moving index.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Minimum Number of Refueling Stops (LeetCode 871):</b> each station holds a different amount of fuel, so the farthest station is no longer always best. Drive as far as you can, and when you would run short, take fuel from the largest station passed so far, kept in a max-heap; the proof is an exchange argument instead.</p>`,
    `<p><b>Jump Game II (LeetCode 45):</b> the same reach greedy, where every position has its own range. Counting the refills is counting the layers.</p>`,
    `<p><b>Gas Station (LeetCode 134):</b> a circle instead of a line, a tank without a limit, and a different question: where to start, not how often to stop.</p>`,
    `<p><b>Paying for water by the litre:</b> if each station charges a different price and partial refills are allowed, the question becomes the cheapest trip. Then the right rule is to buy just enough to reach the next station that is cheaper, or a full tank if none is in range.</p>`
  ],
  explain: `<p>"I described the train's state after some stops by one number, its reach: how far the current water can take it. To use as few stops as possible, each stop should push the reach as far as it can, so I refill at the farthest station within the current reach, counting a station exactly at the limit, since arriving as the water runs out is allowed. In code, I keep an index into the sorted stations and move it forward over every station within reach; the last one is the farthest. If no new station is in reach, the next gap is wider than a full tank and I return minus one. The proof is greedy stays ahead: after k stops my reach is at least the reach of any other plan with k stops, by induction, because their next station is within my reach too. The index only moves forward, so it's O(n) time and O(1) space, and the sums stay below two billion. I'd test no stations, a station exactly at the limit, an impossible gap and the case where the first tank is enough."</p>`,
  followups: [
    { q: "Why is refilling at the farthest station better than refilling where the tank is emptiest?", a: "They are the same station. The farthest station in reach is the last one before the water runs out, and the stays-ahead argument shows that no plan with the same number of stops can be further along afterwards." },
    { q: "What if each station had a different amount of water?", a: "Then the farthest station might hold very little, and the rule breaks. Keep the water amounts of the stations passed in a max-heap and, whenever the train cannot reach the next point, take the largest amount: LeetCode 871." }
  ],
  insight: {
    trigger: "The fewest stops along a line when every stop restores a fixed range.",
    technique: "Drive as far as the current range allows and stop at the farthest station within it.",
    invariant: "After k stops the greedy's reach is at least that of any plan with k stops (greedy stays ahead).",
    trap: "Refilling at the nearest station, treating a station exactly at the limit as out of reach, and a quadratic DP over stations."
  },
  related: ["P0045", "P0871", "P0134", "P0055"]
};
