export default {
  id: "RS04",
  source: "Rail Saathi original",
  site: "original",
  title: "Return Journeys",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["hashing"],
  module: "m05",

  statement: `<p>Rail Saathi wants to know how often passengers book both halves of a return trip. The day's bookings are listed in the order they were made, and booking i is a journey <code>journeys[i] = [from, to]</code> between two station codes. Bookings i &lt; j form a <b>return pair</b> when booking j goes from booking i's destination back to booking i's origin. Some bookings are hill-station loops that start and end at the same station; such a journey is its own reverse, so two loop bookings at the same station also form a return pair.</p>
<p>Write <code>long countReturnPairs(String[][] journeys)</code> that returns the number of return pairs.</p>
<p><b>Input:</b> n bookings, each an array of two station codes <code>[from, to]</code>.<br><b>Output:</b> the number of pairs i &lt; j with <code>journeys[j][0]</code> equal to <code>journeys[i][1]</code> and <code>journeys[j][1]</code> equal to <code>journeys[i][0]</code>, as a <code>long</code>.</p>
<p><b>Constraints:</b> 1 ≤ n ≤ 10⁵ · every station code is 1 to 4 upper-case English letters · <code>from</code> and <code>to</code> may be the same station.</p>`,
  examples: [
    { input: "journeys = [[\"PUN\",\"SUR\"],[\"SUR\",\"PUN\"],[\"PUN\",\"SUR\"],[\"SUR\",\"PUN\"]]", output: "4",
      explain: `<p>There are two trips each way. Every Pune-to-Surat booking pairs with every Surat-to-Pune booking, whichever came first: (0, 1), (0, 3), (1, 2) and (2, 3).</p>` },
    { input: "journeys = [[\"SML\",\"SML\"],[\"AHM\",\"VAD\"],[\"SML\",\"SML\"],[\"VAD\",\"AHM\"],[\"AHM\",\"VAD\"]]", output: "3",
      explain: `<p>The two Shimla loops pair with each other: (0, 2). The Ahmedabad–Vadodara trips give (1, 3) and (3, 4). Bookings 1 and 4 go the same way, so they do not pair.</p>` },
    { input: "journeys = [[\"DEL\",\"AGR\"],[\"DEL\",\"AGR\"]]", output: "0",
      explain: `<p>Two bookings in the same direction are not a return trip.</p>` }
  ],

  contract: `<p>Input: n journeys as <code>[from, to]</code> pairs of station codes, in booking order. Output: how many index pairs i &lt; j have journey j equal to journey i reversed, returned as a <code>long</code>. A journey whose two codes are equal is its own reverse.</p>`,
  clarify: [
    { q: "Does it matter which half of the trip was booked first?", a: "No. A pair only needs i < j, so each two opposite journeys count once, whichever came first." },
    { q: "How do loop bookings (from = to) pair?", a: "A loop's reverse is itself, so any two loop bookings at the same station form a pair. A single loop booking must not pair with itself." },
    { q: "Do two bookings of the same journey in the same direction count?", a: "No. They count only if they are loops; otherwise a pair needs opposite directions." },
    { q: "Are codes compared exactly?", a: "Yes. Codes are 1 to 4 upper-case letters, compared as whole strings, so \"AB\" and \"A\" are different stations." },
    { q: "How large can the answer get?", a: "With 10⁵ loop bookings at one station it is 10⁵ · (10⁵ − 1)/2 = 4 999 950 000, more than 2³¹ − 1. The count must be a long." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · codes are 1 to 4 upper-case letters · <code>from</code> may equal <code>to</code> · the answer can reach about 5·10⁹</p>`,
  target: `<p>Checking every pair is n(n − 1)/2 ≈ 5·10⁹ comparisons of string pairs for n = 10⁵: far too slow. One pass with a hash map is O(n) expected. The answer can exceed 2³¹ − 1, so the counter is a <code>long</code> from the start.</p>`,
  handExample: {
    input: "journeys = [[\"JAI\",\"AGR\"],[\"AGR\",\"JAI\"],[\"AGR\",\"JAI\"]]",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>Booking 0 goes Jaipur to Agra. Bookings 1 and 2 both go Agra to Jaipur, so each of them returns booking 0: the pairs are (0, 1) and (0, 2). Bookings 1 and 2 go the same way and do not pair.</p>`
  },
  six: {
    contract: "Count pairs i < j where journey j is journey i reversed; a loop (from = to) is its own reverse; return a long.",
    constraints: "n ≤ 10⁵, so O(n) or O(n log n); the count can reach about 5·10⁹, so it needs a long.",
    example: "[[JAI, AGR], [AGR, JAI], [AGR, JAI]] → 2.",
    brute: "Compare every pair of bookings with equals: O(n²) time, about 5·10⁹ checks for n = 10⁵, and O(1) space.",
    bottleneck: "For each booking we only need to know how many earlier bookings made the reverse trip. A map from journey to count answers that in O(1).",
    invariant: "Before booking j, the map counts exactly the journeys of bookings 0..j−1. It breaks if you insert booking j before looking up its reverse, because a loop would then pair with itself."
  },
  hints: {
    h1: `<p>Fix the later booking j of a pair. Which earlier bookings can it pair with, and what do they all have in common?</p>`,
    h2: `<p>Scan the bookings in order and keep a map from each journey seen so far to how many times it was booked. At booking j, which key do you look up, and should you look up before or after adding booking j?</p>`,
    idea: `<p>Use a record <code>Journey(from, to)</code> as the key of a <code>HashMap&lt;Journey, Integer&gt;</code>. For each booking, add the count of <code>new Journey(to, from)</code> to a <code>long</code> total, then increment the count of <code>new Journey(from, to)</code>.</p>`
  },
  steps: [
    { label: "Choose the key", html: `<p>A journey is two codes, so make it a record: <code>record Journey(String from, String to)</code>. Its <code>equals</code> and <code>hashCode</code> are generated from both fields, so two bookings with the same codes give equal keys.</p>` },
    { label: "Look up the reverse", html: `<p>For booking j, every earlier booking of the journey <code>(to, from)</code> forms a pair with it. Add <code>seen.getOrDefault(new Journey(to, from), 0)</code> to the total.</p>` },
    { label: "Then record this booking", html: `<p>Only after the lookup, increment the count of <code>(from, to)</code> with <code>merge(key, 1, Integer::sum)</code>. Doing it in this order keeps a loop booking out of its own lookup.</p>` },
    { label: "Count in a long", html: `<p>Keep the total in a <code>long</code>. The counts stored in the map stay below 10⁵ and fit in an <code>Integer</code>, but their sum over all bookings does not fit in an <code>int</code>.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Before booking j is processed, <code>seen</code> maps each journey to the number of bookings among 0..j−1 that made it, and <code>pairs</code> is the number of return pairs (i, k) with i &lt; k &lt; j.</p>
<p><b>Initialisation.</b> Before booking 0 there are no earlier bookings: the map is empty and <code>pairs</code> is 0.</p>
<p><b>Maintenance.</b> The pairs whose later index is j are exactly the earlier bookings i whose journey equals the reverse of journey j (for a loop, the reverse is the journey itself). The map counts precisely the bookings 0..j−1, so the lookup adds exactly those pairs; booking j is not in the map yet, so a loop cannot pair with itself. Incrementing the count of journey j afterwards restores the invariant for j + 1.</p>
<p><b>Termination.</b> After the last booking, every pair has been counted exactly once, at its later index.</p>
<p><b>Keys.</b> A record's <code>equals</code> compares both components with <code>String.equals</code>, and its <code>hashCode</code> combines both components' hash codes, so equal journeys always find the same entry and different journeys never merge.</p>`,
  complexity: `<p><b>Time:</b> n iterations. Each creates two small records, hashes them (<code>String.hashCode</code> reads at most 4 characters and caches the result in the string), and calls <code>getOrDefault</code> and <code>merge</code> on a <code>HashMap</code>, O(1) expected each. Total O(n) expected.</p>
<p><b>Space:</b> up to n distinct journeys in the map. Each entry is a <code>HashMap</code> node, a <code>Journey</code> record and a boxed <code>Integer</code>, roughly 70–80 bytes, so about 8 MB for 10⁵ distinct journeys.</p>`,
  traceNote: `<p>Each row is one booking. Compare <b>reverse looked up</b> with the keys of <b>seen</b> from the row before: the lookup happens before the booking itself is added, which is why the first loop booking adds nothing.</p>`,
  wrong: [
    {
      id: "w1", label: "Inserting before looking up", defect: "update-order",
      find: "            pairs += seen.getOrDefault(new Journey(booking[1], booking[0]), 0);   // earlier trips this one returns\n            seen.merge(new Journey(booking[0], booking[1]), 1, Integer::sum);       // look up first, then insert",
      replace: "            seen.merge(new Journey(booking[0], booking[1]), 1, Integer::sum);       // inserted too early\n            pairs += seen.getOrDefault(new Journey(booking[1], booking[0]), 0);",
      why: `<p>For a loop booking, the reverse is the booking itself. If it is added to the map first, the lookup finds it and counts a pair (j, j), which is not allowed. Bookings with two different codes are not affected, so the bug hides until a loop appears.</p>`,
      test: { a: [[["SML", "SML"]]], e: 0 }, stress: true
    },
    {
      id: "w2", label: "Joining the codes into one string", defect: "collection-trap",
      code: "import java.util.*;\n\nclass Solution {\n    public long countReturnPairs(String[][] journeys) {\n        Map<String, Integer> seen = new HashMap<>();\n        long pairs = 0;\n        for (String[] b : journeys) {\n            pairs += seen.getOrDefault(b[1] + b[0], 0);\n            seen.merge(b[0] + b[1], 1, Integer::sum);\n        }\n        return pairs;\n    }\n}\n",
      why: `<p>Codes have different lengths, so joining them without a separator can turn two different journeys into the same text: A to BC and AB to C both become "ABC". The map then reports a return pair that does not exist. A record (or a separator that cannot appear in a code) keeps the two fields apart.</p>`,
      test: { a: [[["A", "BC"], ["C", "AB"]]], e: 0 }
    },
    {
      id: "w3", label: "An int counter", defect: "overflow",
      find: "        long pairs = 0;", replace: "        int pairs = 0;",
      why: `<p>The code compiles, because an <code>int</code> is widened to <code>long</code> on return. But the sum wraps around once it passes 2³¹ − 1 = 2 147 483 647, and with 10⁵ loop bookings at one station the true count is 4 999 950 000. The type of the variable decides when the overflow happens, not the return type.</p>`,
      perf: 2
    },
    {
      id: "w4", label: "Comparing every pair", defect: "too-slow",
      code: "class Solution {\n    public long countReturnPairs(String[][] journeys) {\n        long pairs = 0;\n        for (int i = 0; i < journeys.length; i++)\n            for (int j = i + 1; j < journeys.length; j++)\n                if (journeys[j][0].equals(journeys[i][1]) && journeys[j][1].equals(journeys[i][0])) pairs++;\n        return pairs;\n    }\n}\n",
      why: `<p>Correct, but it checks n(n − 1)/2 ≈ 5·10⁹ pairs for 10⁵ bookings, each with up to two <code>String.equals</code> calls.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Number of Good Pairs (LeetCode 1512):</b> count pairs of equal values. The key you look up is the booking itself instead of its reverse; the "look up, then insert" order stays the same.</p>`,
    `<p><b>Pairs on the same route in either direction:</b> normalise each journey so that the smaller code comes first, and count pairs of equal normalised keys. Two trips in the same direction now count too.</p>`,
    `<p><b>A running count:</b> bookings arrive one at a time and the screen shows the number of return pairs so far. The same map gives the updated total after each booking in O(1) expected.</p>`,
    `<p><b>Listing the pairs:</b> keep a list of indices per journey instead of a count. With up to 5·10⁹ pairs the list can be enormous, so ask whether the count is enough before building it.</p>`
  ],
  explain: `<p>"First I checked the size: up to 10⁵ bookings, so checking every pair, about 5 times 10⁹, is too slow. I also noted that the count itself can pass two billion, so it has to be a long. For each booking, the earlier bookings it can pair with are exactly the earlier bookings of the reverse journey. So I scan once with a HashMap from journey to count. The key is a record of the two codes, because a record's equals and hashCode use both fields; joining the strings would make A to BC and AB to C look the same. At each booking I look up the reverse first and only then add the booking itself, so a loop from Shimla to Shimla never pairs with itself. That's O(n) expected time and O(n) space. I'd test a single loop booking, two loops at one station, two bookings in the same direction, and the large case with 10⁵ loops to check the long."</p>`,
  followups: [
    { q: "Why a record rather than from + to as the key?", a: "Without a separator, different journeys can produce the same text (A + BC and AB + C). A separator that cannot occur in a code also works, but a record keeps the fields apart by construction and states what the key means." },
    { q: "What if the key were a mutable class whose fields changed after insertion?", a: "The entry would sit in the bucket of its old hash code and could no longer be found. Records with String components are immutable, so their hash codes never change while they are in the map." }
  ],
  insight: {
    trigger: "Count pairs i < j where booking j relates to booking i by a fixed rule, here \"is its reverse\".",
    technique: "One pass with a HashMap from a record key to a count: look up the partner key, then insert your own.",
    invariant: "The map holds exactly the bookings before the current one.",
    trap: "Inserting before looking up (a loop pairs with itself), joining strings without a separator, and an int counter for an answer near 5·10⁹."
  },
  related: ["P1512", "P0001", "P0560"]
};
