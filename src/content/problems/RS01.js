export default {
  id: "RS01",
  source: "Rail Saathi original",
  site: "original",
  title: "Busiest Coach",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["hashing"],
  module: "m01",

  statement: `<p>Rail Saathi stores one booking per passenger. For a train that is about to leave Ahmedabad, <code>coaches[i]</code> is the number of the coach in which passenger <i>i</i> has a seat. Coach numbers are serial numbers given by the depot, so they are positive but far from consecutive, and they can be as large as 10⁹. The platform staff want to know which coach will be the most crowded, so they can send an extra attendant there.</p>
<p><b>Input:</b> an integer array <code>coaches</code>, one entry per booking.</p>
<p><b>Output:</b> the coach number with the most passengers. If several coaches share the largest number of passengers, return the smallest of those coach numbers.</p>
<p><b>Constraints:</b> 1 ≤ <code>coaches.length</code> ≤ 10⁵ · 1 ≤ <code>coaches[i]</code> ≤ 10⁹.</p>
<p>Write <code>public int busiestCoach(int[] coaches)</code> in a class <code>Solution</code>.</p>`,
  examples: [
    { input: "coaches = [4, 7, 4, 2, 7, 4]", output: "4", explain: `<p>Coach 4 has three passengers, coach 7 has two and coach 2 has one.</p>` },
    { input: "coaches = [12, 5, 12, 5]", output: "5", explain: `<p>Coaches 12 and 5 both have two passengers. The tie goes to the smaller coach number, 5, even though coach 12 was booked first.</p>` },
    { input: "coaches = [1000000000]", output: "1000000000", explain: `<p>One booking, so its coach is the busiest. The number is too large to use as an index into an array of counts.</p>` }
  ],

  contract: `<p>You get the coach number of every booking. Return the coach number that occurs most often. Among coaches tied for the most passengers, return the smallest coach number. There is always at least one booking, so an answer always exists.</p>`,
  clarify: [
    { q: "What if two coaches have the same number of passengers?", a: "Return the smaller coach number. Who booked first does not matter." },
    { q: "How large can a coach number be?", a: "Up to 10⁹. An array indexed by coach number would need 10⁹ ints, about 4 GB, so the counts belong in a map." },
    { q: "Can the input be empty?", a: "No. There is at least one booking, so the method always has a coach to return." },
    { q: "Does the order of the bookings matter?", a: "Only through the counts. The tie rule compares coach numbers, not booking times." }
  ],
  constraints: `<p>1 ≤ <code>coaches.length</code> ≤ 10⁵ · 1 ≤ <code>coaches[i]</code> ≤ 10⁹</p>`,
  target: `<p>With n = 10⁵, recounting a coach for every booking is n² = 10¹⁰ comparisons, which is far too slow. One pass of counting in a <code>HashMap</code> gives O(n) expected time; sorting a copy and counting runs of equal numbers gives O(n log n). A counting array is ruled out by the value range: coach numbers go up to 10⁹.</p>`,
  handExample: {
    input: "coaches = [6, 3, 6, 3, 8]",
    answer: "3",
    accept: ["3", "coach 3"],
    explain: `<p>Coaches 6 and 3 both have two passengers and coach 8 has one. The tie between 6 and 3 goes to the smaller number, 3.</p>`
  },
  six: {
    contract: "Return the most frequent coach number; ties go to the smallest coach number; there is at least one booking.",
    constraints: "n ≤ 10⁵ and coach numbers up to 10⁹: O(n) or O(n log n), and a map rather than a counting array.",
    example: "[6, 3, 6, 3, 8] → 3: coaches 6 and 3 have two passengers each, and 3 is smaller.",
    brute: "For each booking, count its coach by rescanning the whole array: O(n²) time, O(1) space.",
    bottleneck: "The same coach is recounted once for every one of its passengers. Count every coach once in a HashMap, then pick the best entry.",
    invariant: "After each entry, best is the busiest coach seen so far, with ties going to the smaller number. It breaks if a tie keeps whichever entry the map happened to list first."
  },
  hints: {
    h1: `<p>Split the job in two: first find how many passengers each coach has, then choose among the coaches. Which structure can count keys as large as 10⁹?</p>`,
    h2: `<p>Count with a <code>HashMap&lt;Integer, Integer&gt;</code>. When choosing, a coach beats the current best if it has more passengers, or the same number of passengers and a smaller coach number.</p>`,
    idea: `<p>Call <code>passengers.merge(c, 1, Integer::sum)</code> for every booking. Then scan the entries with the explicit rule <code>count &gt; bestCount || (count == bestCount &amp;&amp; coach &lt; best)</code>. Never rely on the order in which a <code>HashMap</code> lists its entries.</p>`
  },
  steps: [
    { label: "Count passengers per coach", html: `<p>One pass with <code>passengers.merge(c, 1, Integer::sum)</code>: it inserts 1 for a new coach and adds 1 to an existing count.</p>` },
    { label: "Write the comparison down", html: `<p>Coach A is better than coach B when A has more passengers, or the same number and a smaller coach number. Writing this rule in one condition is what makes the tie rule hold.</p>` },
    { label: "Scan the counts", html: `<p>Start with <code>bestCount = 0</code>, which every real coach beats, and visit each entry of the map once, replacing <code>best</code> whenever the rule says the entry is better.</p>` },
    { label: "Return the winner", html: `<p><code>best</code> is the answer. Because the rule decides ties, the result does not depend on the order of the map's entries.</p>` }
  ],
  correctness: `<p><b>Counting.</b> Every booking adds 1 to the count of exactly its own coach, so after the first loop <code>passengers[c]</code> is the number of bookings in coach <code>c</code>.</p>
<p><b>Invariant of the selection loop.</b> After any set S of entries has been scanned, <code>best</code> is the greatest coach in S under the order "more passengers first, then smaller coach number", and <code>bestCount</code> is its count. Coach numbers in the map are distinct, so this order never has two equal elements.</p>
<p><b>Initialisation.</b> Before the first entry, <code>bestCount = 0</code> is below every real count (each is at least 1), so the first entry always replaces the starting values.</p>
<p><b>Maintenance.</b> The condition is true exactly when the new entry is greater than <code>best</code> under that order, so after the update <code>best</code> is the greatest element of S plus the new entry.</p>
<p><b>Termination.</b> When every entry has been scanned, <code>best</code> is the busiest coach with ties going to the smallest number. The argument never used the order in which the entries arrived, so the map's iteration order cannot change the answer.</p>`,
  complexity: `<p><b>Time.</b> n calls to <code>merge</code>, each O(1) on average (hash the boxed key, find the bucket, update the count), then one pass over m ≤ n entries. That is O(n) expected. In the worst case a treeified bin makes one map operation O(log n), so O(n log n).</p>
<p><b>Space.</b> O(m) map entries. Coach numbers above 127 are boxed into new <code>Integer</code> objects, so every entry costs tens of bytes. A counting array would cost O(largest coach number), up to 10⁹ ints. Sorting a copy of the array costs O(n log n) time and O(n) space.</p>`,
  traceNote: `<p>The map lists coach 17 before coach 1, although 1 is smaller and was booked first. Both keys land in bucket 1 of the 16-bucket table, and the order inside a bucket depends on how the keys were inserted, not on their size. Coach 1 still wins, because the second row applies the tie rule. Never assume a <code>HashMap</code> returns its keys in sorted order.</p>`,
  wrong: [
    {
      id: "w1", label: "A counting array sized for small coach numbers", defect: "constraint",
      code: "class Solution {\n    public int busiestCoach(int[] coaches) {\n        int[] passengers = new int[100_001];          // assumes coach numbers stay small\n        for (int c : coaches) passengers[c]++;\n        int best = 0;\n        for (int c = 1; c < passengers.length; c++)\n            if (passengers[c] > passengers[best]) best = c;\n        return best;\n    }\n}\n",
      why: `<p>Counting arrays are the right tool when the values are small, and the scan here even handles ties correctly, because it visits coach numbers in increasing order. But the constraint says coach numbers reach 10⁹. The first booking for coach 1 000 000 000 indexes past the end of the array and throws <code>ArrayIndexOutOfBoundsException</code>. Sizing the array for 10⁹ coaches would need about 4 GB of memory, which is why a map is the right choice.</p>`,
      test: { a: [[1000000000]], e: 1000000000 }
    },
    {
      id: "w2", label: "Letting the map's order break ties", defect: "collection-trap",
      find: "            if (count > bestCount || (count == bestCount && coach < best)) {\n",
      replace: "            if (count > bestCount) {                     // a tie keeps whichever entry came first\n",
      why: `<p>With only <code>count &gt; bestCount</code>, a tie keeps the entry that the map happened to list first. For small coach numbers a <code>HashMap</code> often lists keys in increasing order, so this bug hides in easy tests. On <code>[1, 17]</code> both coaches land in bucket 1, the map lists 17 before 1, and this version returns 17. The tie rule must be in the comparison.</p>`,
      test: { a: [[1, 17]], e: 1 }, stress: true
    },
    {
      id: "w3", label: "Recounting each coach for every booking", defect: "too-slow",
      code: "class Solution {\n    public int busiestCoach(int[] coaches) {\n        int best = 0, bestCount = 0;\n        for (int c : coaches) {\n            int count = 0;\n            for (int d : coaches) if (d == c) count++;      // rescans every booking\n            if (count > bestCount || (count == bestCount && c < best)) { best = c; bestCount = count; }\n        }\n        return best;\n    }\n}\n",
      why: `<p>The answers are right, but every booking triggers a scan of all n bookings: n² = 10¹⁰ comparisons for n = 10⁵. The first performance test, with 10⁵ different coach numbers, runs out of time. The repeated work is recounting the same coach once per passenger, which the map removes.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>The k busiest coaches.</b> Count as before, then keep a min-heap of size k (a <code>PriorityQueue</code> ordered by count, then by coach number in reverse) for O(n log k). Top K Frequent Elements (LeetCode 347) is the same idea.</p>`,
    `<p><b>Bookings arrive one at a time.</b> After each booking, update that coach's count and compare it with the current best using the same rule. Only that coach's count changed, so only it can take over: O(1) per booking.</p>`,
    `<p><b>Small coach numbers.</b> If coach numbers were at most, say, 100, an <code>int[]</code> of counts would beat the map: no hashing and no boxing, and scanning it in increasing order handles ties for free.</p>`,
    `<p><b>Majority Element (LeetCode 169).</b> When one value is known to fill more than half of the array, Boyer–Moore voting finds it in O(1) extra space, with no counts at all.</p>`
  ],
  explain: `<p>"I want the coach with the most passengers, and on a tie the smaller coach number. There's at least one booking. Coach numbers go up to a billion, so I can't use an array of counts; that would be four gigabytes. Recounting each coach for every booking is O(n squared), ten to the ten at the limit, so that's out too. I'll count passengers per coach in a HashMap with merge, which is O(n) expected. Then I scan the entries and keep the best one with an explicit rule: more passengers wins, and on equal passengers the smaller number wins. I don't rely on the map's iteration order, because a HashMap doesn't sort its keys. The invariant is that best is the winner among the entries I've seen. Total time O(n) expected, space O(number of coaches). I'd test a single booking with a coach number of a billion, ties booked in both orders, and a case where every coach has one passenger."</p>`,
  followups: [
    { q: "Can you find the answer in a single pass?", a: "Yes. After incrementing the count of the coach just booked, compare that coach with the current best using the same rule. No other count changed, so only that coach can take over." },
    { q: "What if memory were tight?", a: "If changing the input is allowed, sort it in place and count runs of equal numbers. The first run with the largest length belongs to the smallest coach number among the ties, because the array is sorted. That is O(n log n) time and O(1) extra space besides the sort." }
  ],
  insight: {
    trigger: "Find the most frequent value when the values are too large to index an array, with a tie rule.",
    technique: "Count with a HashMap, then pick the best entry with one explicit comparison.",
    invariant: "best is the greatest entry so far under the order: more passengers, then smaller coach number.",
    trap: "A HashMap does not list its keys in sorted order, and a counting array cannot be sized for 10⁹."
  },
  related: ["P0347", "P0169", "P1207", "P0217"]
};
