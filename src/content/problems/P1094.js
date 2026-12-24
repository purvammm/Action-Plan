export default {
  id: "P1094",
  source: "LeetCode 1094",
  site: "leetcode",
  num: 1094,
  title: "Car Pooling",
  url: "https://leetcode.com/problems/car-pooling/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["prefix-sums", "sweep-line"],
  module: "m05",

  contract: `<p>A car drives east along a road with locations 0 to 1000 and never turns back; it has <code>capacity</code> seats. Each trip <code>[numPassengers, from, to]</code> is a group that boards at location <code>from</code> and leaves at location <code>to</code>, so the group occupies seats on the stretch from <code>from</code> up to, but not including, <code>to</code>. Return <code>true</code> if every trip can be served without the car ever carrying more than <code>capacity</code> passengers at once.</p>`,
  clarify: [
    { q: "At a location where one group leaves and another boards, who goes first?", a: "The leaving group gets out first. A group occupies the stretch [from, to), so a trip ending at 5 and a trip starting at 5 never share a seat." },
    { q: "Are the trips sorted?", a: "No, they come in any order. A difference array does not care; a sweep over sorted events must put drop-offs before pickups at the same location." },
    { q: "Is a full car allowed?", a: "Yes. Exactly capacity passengers is fine; only more than capacity fails." },
    { q: "How far can locations go?", a: "From 0 to 1000, so an array with one slot per location has only 1001 entries." }
  ],
  constraints: `<p>1 ≤ <code>trips.length</code> ≤ 1000 · <code>trips[i]</code> = [numPassengers, from, to] · 1 ≤ numPassengers ≤ 100 · 0 ≤ from &lt; to ≤ 1000 · 1 ≤ <code>capacity</code> ≤ 10⁵</p>`,
  target: `<p>Locations stop at 1000, so a difference array over 1001 locations costs O(trips + 1000). Adding every trip to every location it covers is O(trips × 1000) = 10⁶ steps, still fast here, but it stops working on a long road; sorting the 2 × trips boarding and leaving events is O(trips log trips) and works for any distance.</p>`,
  handExample: {
    input: "trips = [[4, 0, 3], [2, 2, 5], [3, 3, 6]], capacity = 6",
    answer: "true",
    accept: ["true"],
    explain: `<p>From 0 there are 4 passengers; at 2 two more board (6, exactly full); at 3 the first group of 4 leaves and 3 board (5); at 5 two leave (3); at 6 the rest leave. The car never carries more than 6.</p>`
  },
  six: {
    contract: "true if the number of passengers never exceeds capacity; each group occupies [from, to).",
    constraints: "Locations 0..1000 and at most 1000 trips: a difference array over 1001 locations, O(trips + 1000).",
    example: "[[4, 0, 3], [2, 2, 5], [3, 3, 6]], capacity 6 → true (exactly full between 2 and 3).",
    brute: "For each location, add up the passengers of every trip covering it: O(1000 × trips), 10⁶ steps.",
    bottleneck: "The brute force re-adds every trip at every location, but the load only changes at the trips' endpoints. Record the changes there and add them up once.",
    invariant: "change[k] = boardings minus departures at k; after adding change[k], onBoard is the load on [k, k + 1). Subtracting at to + 1 instead of to keeps a leaving group in the car one location too long."
  },
  hints: {
    h1: `<p>At which locations can the number of passengers in the car change?</p>`,
    h2: `<p>Only at a trip's <code>from</code> (up by numPassengers) and its <code>to</code> (down by the same). Record those changes in an array indexed by location. What does a running sum over that array tell you?</p>`,
    idea: `<p>A difference array: for each trip, <code>change[from] += p</code> and <code>change[to] −= p</code>. Then sweep the locations 0 to 1000 with a running sum and return <code>false</code> as soon as it exceeds <code>capacity</code>.</p>`
  },
  steps: [
    { label: "Mark where the load changes", html: `<p>For each trip, <code>change[from] += numPassengers</code> and <code>change[to] −= numPassengers</code>. The group occupies [from, to), so the subtraction goes exactly at <code>to</code>.</p>` },
    { label: "Drive along the road", html: `<p>Keep <code>onBoard</code>, and for each km from 0 to 1000 add <code>change[km]</code>. The sum is now the load on the stretch that starts at km.</p>` },
    { label: "Check the capacity", html: `<p>If <code>onBoard &gt; capacity</code> at any km, return <code>false</code>. Exactly <code>capacity</code> is allowed.</p>` },
    { label: "Finish the route", html: `<p>If the sweep reaches the end of the road, every stretch was within capacity: return <code>true</code>.</p>` }
  ],
  correctness: `<p><b>Claim.</b> After <code>change[km]</code> is added, <code>onBoard</code> is the sum of numPassengers over the trips with from ≤ km &lt; to, which is the load on the stretch [km, km + 1).</p>
<p><b>Proof.</b> At that moment <code>onBoard</code> = change[0] + … + change[km]. A trip adds +p at <code>from</code> and −p at <code>to</code>. Its net contribution to that prefix sum is p if from ≤ km &lt; to (only the +p is included), and 0 if km &lt; from (neither is included) or km ≥ to (both are included and cancel). Summing over all trips gives the claim.</p>
<p><b>Every moment is checked.</b> People board and leave only at whole-number locations, so the load is constant on each stretch [km, km + 1). The sweep checks every such stretch from 0 to 1000, so it returns <code>false</code> exactly when some stretch carries more than <code>capacity</code> passengers, and <code>true</code> otherwise.</p>`,
  complexity: `<p><b>Time.</b> One pass over the trips with two array updates each, O(trips), plus one pass over the L = 1001 locations: O(trips + L), at most about 3000 steps.</p>
<p><b>Space.</b> The <code>int[1001]</code> array: O(L). Sorting the 2 × trips events instead takes O(trips log trips) time and O(trips) space, and it still works when locations go up to 10⁹, where an array per location would not fit.</p>`,
  traceNote: `<p>The first rows record each trip's two changes. At km 5 one group leaves (−2) and another boards (+3), so the net change there is +1. The driving rows show <code>onBoard</code> reaching exactly 6, the capacity, which is allowed.</p>`,
  wrong: [
    {
      id: "w1", label: "Keeping leaving passengers for one more location", defect: "off-by-one",
      find: `            change[trip[2]] -= trip[0];               // ... and are out of the car from "to" onwards`,
      replace: `            change[trip[2] + 1] -= trip[0];           // still counted at "to"`,
      why: `<p>Subtracting at <code>to + 1</code> treats a trip as the closed stretch [from, to], so a group is still counted at the location where it gets out. When another group boards there, the two are counted together: <code>[[3, 0, 4], [3, 4, 8]]</code> with 3 seats shows 6 passengers at km 4. (With <code>to = 1000</code> the index also runs past the array.)</p>`,
      test: { a: [[[3, 0, 4], [3, 4, 8]], 3], e: true }, stress: true
    },
    {
      id: "w2", label: "Sorting events by location only", defect: "update-order",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean carPooling(int[][] trips, int capacity) {\n        List<int[]> events = new ArrayList<>();               // {location, change in passengers}\n        for (int[] t : trips) {\n            events.add(new int[]{t[1], t[0]});\n            events.add(new int[]{t[2], -t[0]});\n        }\n        events.sort(Comparator.comparingInt(e -> e[0]));      // ties keep their insertion order\n        int onBoard = 0;\n        for (int[] e : events) {\n            onBoard += e[1];\n            if (onBoard > capacity) return false;\n        }\n        return true;\n    }\n}\n",
      why: `<p>The event sweep is a valid method, but at equal locations the order of events matters. <code>List.sort</code> is stable, so ties stay in insertion order, and when a trip that boards at 5 was listed before a trip that ends at 5, the boarding is counted first. Break ties with drop-offs first: <code>.thenComparingInt(e -&gt; e[1])</code>.</p>`,
      test: { a: [[[3, 5, 7], [2, 1, 5]], 3], e: true }
    },
    {
      id: "w3", label: "Treating a full car as over capacity", defect: "contract",
      find: "            if (onBoard > capacity) return false;",
      replace: "            if (onBoard >= capacity) return false;           // a full car counts as too full",
      why: `<p>The car may carry exactly <code>capacity</code> passengers; only more than that is a failure. With <code>&gt;=</code> a single trip of 3 passengers in a 3-seat car is rejected. Restate the limit ("at most capacity") before choosing the comparison.</p>`,
      test: { a: [[[3, 0, 2]], 3], e: true }
    }
  ],
  variations: [
    `<p><b>Corporate Flight Bookings (LeetCode 1109):</b> the same difference array, but the answer is the whole array of totals after all bookings, with inclusive ranges (subtract at end + 1).</p>`,
    `<p><b>Large locations:</b> when locations reach 10⁹, sort the 2n events (location, change) with drop-offs first at equal locations, or keep a <code>TreeMap</code> from location to net change, and sweep with a running sum: O(n log n).</p>`,
    `<p><b>Points That Intersect With Cars (LeetCode 2848):</b> count the covered points with the same +1 and −1 marks; its intervals are inclusive, so the −1 goes one past the end.</p>`,
    `<p><b>The most people on board at once:</b> instead of checking a fixed capacity, return the maximum of the running sum. The same sweep counts the largest number of overlapping intervals, a question that comes back in M13.</p>`
  ],
  explain: `<p>"I first pinned down what happens at a shared location: passengers who leave at kilometre five are out before new ones board there, so each trip occupies the half-open stretch from 'from' to 'to'. The load only changes at those endpoints, and locations only go up to a thousand, so I use a difference array: plus the passengers at 'from', minus at 'to'. Then I drive along the road with a running sum; after adding the change at k, the sum is exactly the number of people on the stretch from k to k plus one. If it ever goes above the capacity I return false; exactly full is allowed. That's O(trips plus a thousand) time and a thousand-and-one ints of space. If locations were huge, I'd sort the pickup and drop-off events instead, with drop-offs first on ties. I'd test a drop-off and a pickup at the same kilometre, a car that is exactly full, and trips given out of order."</p>`,
  followups: [
    { q: "What if locations could go up to 10⁹?", a: "Sort the 2n events (location, change) with negative changes first at equal locations, and keep a running sum: O(n log n) time and O(n) space. A TreeMap from location to net change does the same." },
    { q: "How would you report the busiest stretch instead of true or false?", a: "Track the maximum of the running sum and the km where it was reached. The stretch lasts until the next km whose change is not zero." }
  ],
  insight: {
    trigger: "Many intervals add a load to a range of positions, and you need the load everywhere or its maximum.",
    technique: "A difference array (+load at the start, −load at the end) and one running sum; sorted events when positions are large.",
    invariant: "After adding change[k], the running sum is the load on [k, k + 1).",
    trap: "Subtracting at to + 1 (counting passengers after they leave), events sorted without drop-offs first, and treating a full car as over capacity."
  },
  related: ["P0560", "P0056"]
};
