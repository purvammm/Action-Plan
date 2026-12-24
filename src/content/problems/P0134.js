export default {
  id: "P0134",
  source: "LeetCode 134",
  site: "leetcode",
  num: 134,
  title: "Gas Station",
  url: "https://leetcode.com/problems/gas-station/",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["greedy"],
  module: "m21",
  seenInGuide: true,

  contract: `<p>There are n stations on a circular road. At station i you can take <code>gas[i]</code> units of fuel, and driving on to station i + 1 (station 0 after the last one) uses <code>cost[i]</code> units. The tank has no limit and starts empty. Return the index of a station from which you can drive one full lap clockwise without the fuel ever going negative, or −1 if there is none. The input guarantees that when an answer exists, it is unique.</p>`,
  clarify: [
    { q: "Is the order fixed: take the fuel at a station, then drive to the next?", a: "Yes. At station i you first add gas[i], then pay cost[i] to reach station i + 1. A lap means visiting every station and arriving back at the start." },
    { q: "Can several stations work?", a: "Not in the tests: the input guarantees at most one valid start. (Without the guarantee, the scan still returns a valid start, just not necessarily the smallest.)" },
    { q: "What about a single station?", a: "Then the lap is one drive from the station back to itself: the answer is 0 if gas[0] ≥ cost[0], otherwise −1." },
    { q: "Can the sums overflow?", a: "No. There are at most 10⁵ stations with values up to 10⁴, so every running sum lies within ±10⁹, inside the int range." }
  ],
  constraints: `<p>n = <code>gas.length</code> = <code>cost.length</code> · 1 ≤ n ≤ 10⁵ · 0 ≤ <code>gas[i]</code>, <code>cost[i]</code> ≤ 10⁴ · the answer, if any, is unique</p>`,
  target: `<p>Driving a lap from every station is O(n²) = 10¹⁰ steps in the worst case, far too slow. The target is O(n): one pass over the stations with O(1) state. The running sums stay within ±10⁹, so an <code>int</code> is enough.</p>`,
  handExample: {
    input: "gas = [1, 3, 1, 3], cost = [3, 1, 2, 2]",
    answer: "1",
    accept: ["1", "one", "station 1"],
    explain: `<p>The gains gas − cost are [−2, 2, −1, 1]. Station 0 loses 2 straight away, so it cannot be the start. From station 1 the tank holds 2, then 1, then 2 after station 3, and those 2 units pay for station 0: back at station 1 with nothing left, but never below 0. Station 2 or 3 as a start runs dry before reaching station 1.</p>`
  },
  six: {
    contract: "Circular stations; take gas[i], pay cost[i] to move on; return the unique start for a full lap with the tank never negative, or −1.",
    constraints: "n ≤ 10⁵, values ≤ 10⁴ (sums within ±10⁹): O(n), not O(n²).",
    example: "gas = [1, 3, 1, 3], cost = [3, 1, 2, 2] → 1.",
    brute: "Drive a lap from every station and stop when the tank goes negative: O(n²).",
    bottleneck: "A failed run from s that runs dry after j also rules out every start between s and j, so no station needs to be tried twice; and the total tells whether the wrap-around part of the lap will work.",
    invariant: "The tank since start has never been negative, and no station before start can begin a full lap. It breaks if the deficit is carried into the new start or if the total is never checked."
  },
  hints: {
    h1: `<p>Suppose you start at station s and run dry just after station j. Could any station between s and j have worked instead? Compare the fuel you have when you reach such a station with starting there empty.</p>`,
    h2: `<p>Arriving at a station with fuel left is never worse than starting there with an empty tank. So when the run from s fails after j, every station from s to j fails too, and the next candidate is j + 1. Separately: if the total of <code>gas[i] − cost[i]</code> is negative, no start can work.</p>`,
    idea: `<p>One pass. Keep <code>total</code> and <code>tank</code>; for each i add <code>gas[i] − cost[i]</code> to both. When <code>tank &lt; 0</code>, set <code>start = i + 1</code> and <code>tank = 0</code>. At the end, return <code>start</code> if <code>total &gt;= 0</code>, and −1 otherwise.</p>`
  },
  steps: [
    { label: "Reduce each station to its gain", html: `<p>Only <code>gain = gas[i] − cost[i]</code> matters: the fuel left after station i is the sum of the gains since the start.</p>` },
    { label: "Drive from the current candidate", html: `<p>Add each gain to <code>tank</code>, the fuel left since <code>start</code>, and to <code>total</code>, the sum over all stations so far.</p>` },
    { label: "On running dry, skip the whole failed stretch", html: `<p>When <code>tank &lt; 0</code>, the run from <code>start</code> cannot reach station i + 1, and neither can a run from any station in between (see the proof). Set <code>start = i + 1</code> and <code>tank = 0</code>: a fresh start with an empty tank.</p>` },
    { label: "Let the total decide", html: `<p>After the pass, if <code>total &lt; 0</code> there is not enough fuel for any lap: return −1. Otherwise the last candidate completes the lap, without driving the wrap-around part: return <code>start</code>.</p>` }
  ],
  correctness: `<p><b>Lemma 1: starting earlier stays ahead.</b> Start at s with an empty tank and let j be the first station after which the tank is negative. For any k with s &lt; k ≤ j, the run from s arrives at k with at least 0 units, so at every station from k to j it has at least as much fuel as a run that starts at k with an empty tank. The run from s runs dry after j, so the run from k runs dry by then as well. No station in s..j can be the answer, and the next candidate is j + 1. This is why the scan never moves back.</p>
<p><b>Lemma 2: the total decides the wrap-around.</b> If the sum of all gains is negative, no start works: a full lap needs the fuel taken to cover every cost. Suppose the total is at least 0, and let s be the final value of <code>start</code>. From s to the end of the array the tank never went negative. The stations before s were cut into failed stretches, and every suffix of a failed stretch has a negative sum, because the stretch's prefixes were all at least 0 while the whole stretch was negative. On the lap from s, after wrapping round and leaving station k &lt; s, the tank holds total − (the sum of the gains from k + 1 to s − 1), and that subtracted sum is negative or empty, so the tank is at least total ≥ 0. The lap from s never runs dry, so s is a valid start, and by the uniqueness guarantee it is the answer.</p>
<p><b>Why one pass suffices.</b> By Lemma 1 every station is ruled out at most once and the candidate only moves forward, so the scan is n steps; by Lemma 2 the second half of the lap, from station 0 round to s, never has to be driven, because <code>total</code> already says whether it succeeds.</p>`,
  complexity: `<p><b>Time.</b> One pass of n iterations, each with two additions and one comparison: O(n). The brute force it replaces drives up to n stations from each of n starts: O(n²).</p>
<p><b>Space.</b> O(1): three ints. The running sums stay within ±10⁵ · 10⁴ = ±10⁹, inside the int range.</p>`,
  traceNote: `<p>Watch the rows where <code>tank</code> would go negative: <code>start</code> jumps past the station that failed and <code>tank</code> restarts at 0, while <code>total</code> keeps the whole sum. The last row has <code>total</code> = 0, so the last start, station 4, is the answer.</p>`,
  wrong: [
    {
      id: "w1", label: "Starting where the gain is largest", defect: "greedy",
      code: "class Solution {\n    public int canCompleteCircuit(int[] gas, int[] cost) {\n        int total = 0, best = 0;\n        for (int i = 0; i < gas.length; i++) {\n            total += gas[i] - cost[i];\n            if (gas[i] - cost[i] > gas[best] - cost[best]) best = i;   // the biggest gain\n        }\n        return total >= 0 ? best : -1;\n    }\n}\n",
      why: `<p>Starting with the most fuel feels safe, but what matters is what comes after the start. For gas [4, 0, 3] and cost [1, 5, 1], station 0 gains the most (3) but runs dry at station 1, which loses 5; only station 2 works, because it collects fuel from stations 2 and 0 before the loss. The proof's rule is different: the start is the station right after the last place where a run fails.</p>`,
      test: { a: [[4, 0, 3], [1, 5, 1]], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Carrying the deficit into the next start", defect: "state-leak",
      find: "                tank = 0;                                  // a fresh start: an empty tank\n",
      replace: "",
      why: `<p>A new start begins with an empty tank, but without the reset the debt of the failed stretch stays in <code>tank</code>. For gas [0, 1, 1] and cost [2, 0, 0], station 1 is the answer, yet the leftover −2 makes the tank negative again after station 1, and the start moves on to station 2. Lemma 1 compares a run from k with a run that starts there empty; the code must start the new run empty too.</p>`,
      test: { a: [[0, 1, 1], [2, 0, 0]], e: 1 }
    },
    {
      id: "w3", label: "Driving a lap from every station", defect: "too-slow",
      code: "class Solution {\n    public int canCompleteCircuit(int[] gas, int[] cost) {\n        int n = gas.length;\n        for (int start = 0; start < n; start++) {\n            int tank = 0, k = 0;\n            while (k < n) {\n                int i = (start + k) % n;\n                tank += gas[i] - cost[i];\n                if (tank < 0) break;                       // ran dry: try the next start\n                k++;\n            }\n            if (k == n) return start;\n        }\n        return -1;\n    }\n}\n",
      why: `<p>This is the definition turned into code, and it is correct. But when a run from an early station gets almost all the way round before failing, each start costs nearly n steps: with a gain of 1 at every station and eleven expensive stations at the end, that is about n²/2 = 5·10⁹ steps for n = 10⁵. Lemma 1 says the stations inside a failed run need not be tried at all.</p>`,
      perf: 3
    },
    {
      id: "w4", label: "Forgetting to check the total", defect: "contract",
      find: "return total >= 0 ? start : -1;",
      replace: "return start;",
      why: `<p>The scan always ends with some candidate, even when no lap is possible. For gas [1, 2] and cost [2, 2], station 0 fails, and the run from station 1 reaches the end of the array with 0 left, so it is the last candidate; but the lap still has to pass station 0, which loses 1. Only the total shows that: it is −1, so the answer is −1.</p>`,
      test: { a: [[1, 2], [2, 2]], e: -1 }
    }
  ],
  variations: [
    `<p><b>The station after the lowest point:</b> compute the running total of the gains from station 0; if the overall total is at least 0, the station right after the point where the running total is lowest is a valid start. It is the same answer from a different proof, and it is handy when you already have prefix sums.</p>`,
    `<p><b>Minimum Number of Refueling Stops (LeetCode 871):</b> a straight road with a target and the fewest stops. Drive as far as you can, and when you run short, take fuel from the biggest station passed so far, kept in a max-heap.</p>`,
    `<p><b>Fewest Water Stops (RS22):</b> a line instead of a circle and a tank with a capacity, so the question becomes the fewest refills, answered with a "greedy stays ahead" proof.</p>`,
    `<p><b>Maximum Sum Circular Subarray (LeetCode 918):</b> another circular array tamed with totals: the best wrapping subarray is the total minus the worst non-wrapping one.</p>`
  ],
  explain: `<p>"I reduce each station to its gain, gas minus cost, so the fuel I have is a running sum of gains. The key observation: if I start at s and run dry after station j, then every station between s and j also fails, because I arrived at each of them with a non-negative tank, which is at least as good as starting there empty. So I never need to retry a start inside a failed stretch: I jump to j plus one with an empty tank. That gives one pass with a tank and a candidate start. I also keep the total of all gains. If the total is negative, no lap is possible. If it's non-negative, the last candidate works, because the stretches before it all had negative suffixes, so the fuel I carry round always covers them. So one pass is enough, O(n) time and O(1) space, and the sums fit in an int. I'd test a single station both ways, a start at the last index, and a case where the deficit must not carry over to the new start."</p>`,
  followups: [
    { q: "Why can you trust the total instead of actually driving the rest of the lap from the last start?", a: "The stations before the last start were split into failed stretches, and every suffix of a failed stretch has a negative sum. On the wrap-around the tank is the total minus such a negative sum, so it never drops below the total, which is at least 0." },
    { q: "What if several starts could work and you had to return all of them?", a: "A start s works when, during its lap, the running sum of gains never drops below its value at s. With prefix sums and prefix and suffix minima of the running total you can test every s in O(1), so O(n) in all." }
  ],
  insight: {
    trigger: "Choose where to start on a circle so that a running balance never goes negative.",
    technique: "One pass with a running tank: when it goes negative, restart right after the failure with an empty tank; the overall total decides whether the last start works.",
    invariant: "The tank since start has never been negative, and every station before start has been ruled out.",
    trap: "Carrying the deficit into the new start, starting at the biggest gain, trying every start in O(n²), and forgetting the −1 case."
  },
  related: ["P0871", "RS22", "P0918", "P0055"]
};
