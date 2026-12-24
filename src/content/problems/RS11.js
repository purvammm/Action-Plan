export default {
  id: "RS11",
  source: "Rail Saathi original",
  site: "original",
  title: "Minimum Platforms",
  difficulty: "Medium",
  tier: 3,
  minutes: 25,
  patterns: ["sweep-line", "intervals", "sorting"],
  module: "m13",

  statement: `<p>Rail Saathi is drawing up the timetable for a busy junction. Every train stops at the station for a while and needs a platform for its whole stop: train i arrives at minute <code>arrival[i]</code> and departs at minute <code>departure[i]</code>. A platform whose train departs at minute t can receive another train that arrives at minute t. How many platforms does the junction need so that no train ever has to wait outside the station?</p>
<p><b>Input.</b> Two arrays of the same length n: <code>arrival[i]</code> and <code>departure[i]</code> belong to train i, which occupies a platform from minute <code>arrival[i]</code> up to, but not including, minute <code>departure[i]</code>. Minutes are counted from the start of the timetable, so there is no wrap-around at midnight. The trains are listed in no particular order.</p>
<p><b>Output.</b> The smallest number of platforms with which every train finds a free platform the moment it arrives.</p>
<p><b>Constraints.</b> 1 ≤ n ≤ 10⁵ · 0 ≤ <code>arrival[i]</code> &lt; <code>departure[i]</code> ≤ 10⁹.</p>
<p><b>Method.</b> <code>public int minPlatforms(int[] arrival, int[] departure)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "arrival = [600, 605, 610, 700], departure = [615, 620, 612, 710]", output: "3", explain: `<p>At minute 610 the first three trains are all in the station (they stay until 615, 620 and 612). By minute 700 they have all left, so the last train needs only one platform. The busiest moment needs 3.</p>` },
    { input: "arrival = [10, 20], departure = [20, 30]", output: "1", explain: `<p>The first train departs at minute 20 and the second arrives at minute 20, so the second train can use the platform the first one has just left.</p>` },
    { input: "arrival = [50, 10, 30], departure = [60, 20, 40]", output: "1", explain: `<p>Listed out of order, but no two stops overlap: the trains are in the station during 10–20, 30–40 and 50–60.</p>` }
  ],

  contract: `<p>Train i occupies a platform during [arrival[i], departure[i]): from its arrival minute up to, but not including, its departure minute. Return the smallest number of platforms such that every train finds a free platform on arrival. A platform freed at minute t can be used by a train arriving at minute t. The arrays are not sorted, but arrival[i] and departure[i] belong to the same train.</p>`,
  clarify: [
    { q: "A train departs at minute t and another arrives at minute t. Can they use the same platform?", a: "Yes. The departing train has gone at minute t, so its platform is free for the arriving train." },
    { q: "Are the arrays sorted?", a: "No. arrival[i] and departure[i] describe the same train, but the trains come in no particular order." },
    { q: "Can a train wait, or move to another platform during its stop?", a: "No. Each train keeps one platform for its whole stop, and the question is how many platforms make waiting unnecessary." },
    { q: "Can a stop pass midnight?", a: "Minutes count from the start of the timetable, not clock times, so departure is always later than arrival and nothing wraps around." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · 0 ≤ <code>arrival[i]</code> &lt; <code>departure[i]</code> ≤ 10⁹</p>`,
  target: `<p>n = 10⁵. Counting, for every train, how many trains are present when it arrives costs n² = 10¹⁰ steps, far too slow. Minutes reach 10⁹, so an array indexed by minute is too large. Sorting two copies of 10⁵ ints is O(n log n), and one pass after that is O(n).</p>`,
  handExample: {
    input: "arrival = [100, 140, 120, 150], departure = [130, 160, 140, 155]",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>At minute 120 two trains are in (100–130 and 120–140). At minute 140 the 120–140 train leaves just as the 140–160 train arrives, and the 100–130 train is long gone, so only one platform is busy. At minute 150, trains 140–160 and 150–155 are in. The busiest moments need 2 platforms.</p>`
  },
  six: {
    contract: "Smallest number of platforms so that no train waits; a train occupies [arrival, departure), so a departure at minute t frees a platform for an arrival at minute t.",
    constraints: "n ≤ 10⁵, minutes ≤ 10⁹: O(n log n), and no array indexed by minute.",
    example: "arrival [100, 140, 120, 150], departure [130, 160, 140, 155] → 2.",
    brute: "For each train, count the trains in the station at its arrival minute, and take the largest count: O(n²).",
    bottleneck: "The brute force recounts every train for each arrival. In time order the count only changes by one at each arrival or departure, so a running count over sorted times is enough.",
    invariant: "Taking arrivals in time order and applying every departure at or before each arrival first, the running count is the number of trains in the station at that minute. It breaks with < instead of ≤ for departures, or if the departure times are not sorted."
  },
  hints: {
    h1: `<p>Suppose you knew the busiest moment of the day. How many platforms are needed then, and why would that many always be enough?</p>`,
    h2: `<p>The answer is the largest number of trains in the station at the same moment, and that number only goes up when a train arrives. So look at the arrivals in time order, and before counting each one, let every train that has already departed leave.</p>`,
    idea: `<p>Sort a copy of the arrival times and a copy of the departure times, separately. For each arrival in order, move a departure pointer past every departure at or before that minute, decrementing the count; then count the arriving train and keep the maximum.</p>`
  },
  steps: [
    { label: "Reduce the question to the busiest moment", html: `<p>If k trains are in the station at one moment, k platforms are busy then. Conversely, with as many platforms as the busiest moment needs, an arriving train always finds one free. So the answer is the largest number of trains present at the same time.</p>` },
    { label: "Sort arrivals and departures separately", html: `<p>The number of trains present at minute t is (arrivals at or before t) − (departures at or before t). It does not matter which departure belongs to which train, so sort a copy of each array on its own with <code>Arrays.sort</code>.</p>` },
    { label: "Let departed trains leave first", html: `<p>For the next arrival at minute a, advance a pointer over every departure with time ≤ a, decrementing the count. Using <code>&lt;=</code> is the half-open rule: a train departing at minute a has already left. The pointer never overtakes the arrivals, because a train always departs after it arrives.</p>` },
    { label: "Count the arrival and keep the maximum", html: `<p>Increment the count for the arriving train and update the maximum. The count only rises at arrivals, so checking right after each arrival is enough to see every busiest moment.</p>` }
  ],
  correctness: `<p><b>The answer is the peak occupancy.</b> If k trains are present at some minute, they occupy k different platforms, so at least k platforms are needed. With P platforms, where P is the largest number present at any minute, a train arriving at minute a finds at most P − 1 other trains present, so a platform is free. So the answer is P.</p>
<p><b>Separate sorting is safe.</b> The number present at minute t is the number of arrivals ≤ t minus the number of departures ≤ t, because each train counts from its arrival until its departure. This count does not depend on which departure belongs to which train.</p>
<p><b>Invariant.</b> After handling <code>arrive[i]</code>, <code>inStation</code> equals (arrivals handled so far) − (departures ≤ <code>arrive[i]</code>), and <code>platforms</code> is the largest value it has taken. Every departure ≤ <code>arrive[i]</code> belongs to a train that arrived strictly earlier, so it has been handled, and the pointer <code>j</code> never passes <code>i</code>; in particular it never runs off the array. When several trains arrive in the same minute, the count after the last of them is the true number present at that minute, and the earlier partial counts are smaller.</p>
<p><b>Termination.</b> The number present only increases at arrival minutes, so the peak is reached right after some arrival. The loop checks the count after every arrival, so <code>platforms</code> ends as P.</p>`,
  complexity: `<p><b>Time.</b> Cloning is O(n). <code>Arrays.sort</code> on an <code>int[]</code> (a dual-pivot quicksort for primitives) is O(n log n) for each array. In the pass, <code>i</code> moves n times and <code>j</code> moves at most n times in total, so the pass is O(n). Total O(n log n).</p>
<p><b>Space.</b> O(n) for the two sorted copies. Sorting the input arrays in place would avoid them, at the price of changing the caller's data.</p>`,
  traceNote: `<p>Each row is one arrival in time order. Before it is counted, every departure at or before its minute is applied: at minute 700 the three earlier trains leave first, so the count drops to 0 and the new train makes it 1. The last column keeps the largest count seen.</p>`,
  wrong: [
    {
      id: "w1", label: "A departure in the same minute does not free the platform", defect: "off-by-one",
      find: "while (leave[j] <= arrive[i])",
      replace: "while (leave[j] < arrive[i])",
      why: `<p>A train occupies [arrival, departure), so at its departure minute it has gone. With a strict comparison, a train departing at minute 20 still counts when another arrives at minute 20, and the answer for arrivals [10, 20] and departures [20, 30] becomes 2 instead of 1.</p>`,
      test: { a: [[10, 20], [20, 30]], e: 1 },
      stress: true
    },
    {
      id: "w2", label: "Counting every train that meets one train", defect: "wrong-technique",
      code: "class Solution {\n    public int minPlatforms(int[] arrival, int[] departure) {\n        int n = arrival.length, best = 0;\n        for (int i = 0; i < n; i++) {\n            int overlapping = 1;                                  // train i itself\n            for (int j = 0; j < n; j++)\n                if (j != i && arrival[j] < departure[i] && arrival[i] < departure[j]) overlapping++;\n            best = Math.max(best, overlapping);                   // trains that meet train i at some point\n        }\n        return best;\n    }\n}\n",
      why: `<p>Trains that each overlap a long stop need not be in the station at the same time. With stops 0–10, 1–2 and 3–4, the long train meets both short ones, so this version answers 3, but the short trains never meet each other and 2 platforms are enough. What matters is the number present at one moment, not the number that meet one train.</p>`,
      test: { a: [[0, 1, 3], [10, 2, 4]], e: 2 }
    },
    {
      id: "w3", label: "Sorting the arrivals but not the departures", defect: "invariant",
      find: "        Arrays.sort(leave);\n",
      replace: "",
      why: `<p>The departure pointer stops at the first departure that is later than the arrival, which is only right if the departures are in time order. Left in train order, a long stop listed early hides every departure behind it. For stops 1–10, 2–3 and 4–5, the departure 10 blocks the pointer, the train that left at 3 is never removed, and the answer becomes 3 instead of 2.</p>`,
      test: { a: [[1, 2, 4], [10, 3, 5]], e: 2 }
    },
    {
      id: "w4", label: "Counting the station at every arrival", defect: "too-slow",
      code: "class Solution {\n    public int minPlatforms(int[] arrival, int[] departure) {\n        int best = 0;\n        for (int i = 0; i < arrival.length; i++) {\n            int present = 0;\n            for (int j = 0; j < arrival.length; j++)              // O(n) per arrival\n                if (arrival[j] <= arrival[i] && arrival[i] < departure[j]) present++;\n            best = Math.max(best, present);\n        }\n        return best;\n    }\n}\n",
      why: `<p>This is correct: the peak occurs at some arrival minute, and this counts the trains present at each one. But it scans all n trains for each of n arrivals, O(n²), about 10¹⁰ steps for 10⁵ trains, and it runs out of time. Sorting turns the recount into one running count.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Which platform does each train get?</b> Sort the trains by arrival and keep a min-heap of (departure minute, platform number) for busy platforms and a min-heap of free platform numbers. Before each arrival, release every platform whose train has departed by then, then give the train the smallest free number.</p>`,
    `<p><b>Closed stops:</b> if a train needed its platform up to and including its departure minute, a departure at minute t would no longer free the platform for an arrival at minute t. Then the comparison becomes <code>leave[j] &lt; arrive[i]</code>; this one character is the whole difference.</p>`,
    `<p><b>A fixed number of platforms:</b> to check whether k platforms suffice, compare the peak with k. To report the first train that would have to wait, stop at the first arrival where the count exceeds k.</p>`,
    `<p><b>Minutes in a small range:</b> if all minutes fit in a day (0 to 1439), a difference array of 1441 counters, +1 at each arrival and −1 at each departure, followed by a prefix sum, finds the peak in O(n + 1440) without sorting.</p>`
  ],
  explain: `<p>"The number of platforms needed is the largest number of trains in the station at the same moment: that many are busy then, and with that many an arriving train always finds a free one. At a given minute the count is arrivals so far minus departures so far, and it doesn't matter which departure belongs to which train, so I sort a copy of each array separately. Then I take the arrivals in order. Before each arrival I move a departure pointer past every departure at or before that minute, decrementing the count; at or before, because a train leaving at that minute has freed its platform. Then I count the arriving train and keep the maximum. The count only rises at arrivals, so that's where the peak is. Sorting is O(n log n) and the pass is linear, with O(n) space for the copies. I'd test a departure and an arrival in the same minute, several arrivals in one minute, and a long stop that covers two short ones."</p>`,
  followups: [
    { q: "How would you also assign a platform number to every train?", a: "Sort the trains by arrival, keep a min-heap of (departure, platform) for busy platforms and a min-heap of free platform numbers. Before each arrival, move every platform whose train has departed by then to the free heap, then give the train the smallest free number, or a new one if none is free. It is O(n log n), and the number of platforms used equals the peak." },
    { q: "What if minutes were clock times that wrap around at midnight?", a: "Then split a stop that crosses midnight into two parts, from arrival to 1440 and from 0 to departure, before counting. Over a 1440-minute day, a difference array of counters is also simple and avoids sorting." }
  ],
  insight: {
    trigger: "How many resources (platforms, rooms, servers) are needed so that no booking waits, given start and end times.",
    technique: "Sort start times and end times separately and walk them together; the answer is the largest running count.",
    invariant: "Before an arrival is counted, every departure at or before that minute has been applied, so the count is the number of trains present.",
    trap: "Using < where a departure at the same minute frees the platform, forgetting to sort the departures, and counting trains that meet one train instead of trains present together."
  },
  related: ["P2406", "P1094", "P0056", "P0435"]
};
