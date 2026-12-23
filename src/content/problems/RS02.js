export default {
  id: "RS02",
  source: "Rail Saathi original",
  site: "original",
  title: "Repeated PNR",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["hashing", "java"],
  module: "m04",

  statement: `<p>Rail Saathi's booking audit receives the day's PNR numbers in the order the bookings were made. A PNR that shows up again means a booking was submitted twice. The audit wants the earliest moment a repeat happens: reading the list from the start, find the first PNR that has already appeared earlier in the list.</p>
<p><b>Input.</b> A list <code>pnrs</code> of PNR numbers in booking order; <code>pnrs.get(0)</code> was booked first.</p>
<p><b>Output.</b> The PNR at the smallest index j for which the same PNR also occurs at some index i &lt; j. If no PNR occurs twice (or the list is empty), return <code>-1</code>.</p>
<p><b>Constraints.</b> 0 ≤ <code>pnrs.size()</code> ≤ 10⁵ · 1 ≤ <code>pnrs.get(i)</code> ≤ 10¹⁰. Real PNRs have ten digits, more than an <code>int</code> can hold.</p>
<p>Implement <code>long firstRepeatedPnr(List&lt;Long&gt; pnrs)</code>.</p>`,
  examples: [
    { input: "pnrs = [4521876390, 8807613245, 4521876390, 8807613245]", output: "4521876390",
      explain: `<p>4521876390 appears again at index 2 and 8807613245 at index 3. Index 2 comes first.</p>` },
    { input: "pnrs = [8100000001, 8100000002, 8100000002, 8100000001]", output: "8100000002",
      explain: `<p>8100000001 was booked first, but its repeat is at index 3, after the repeat of 8100000002 at index 2. What counts is where the <i>second</i> occurrence is.</p>` },
    { input: "pnrs = [6123456789, 6234567890, 6345678901]", output: "-1",
      explain: `<p>All three PNRs are different, so there is no repeat.</p>` }
  ],

  contract: `<p>Given the PNRs in booking order, return the PNR whose second occurrence has the smallest index, that is, the first PNR met during a left-to-right scan that was already seen. Return <code>-1</code> when every PNR is distinct, including for an empty list. PNRs go up to 10¹⁰, so they are <code>long</code> values.</p>`,
  clarify: [
    { q: "If several PNRs repeat, which one do I return?", a: "The one whose second occurrence comes first: scan from the start and stop at the first PNR you have already seen. It is not necessarily the PNR that was booked first." },
    { q: "Can a PNR appear more than twice?", a: "Yes. Only its second occurrence matters; anything after the answer is never read." },
    { q: "What if nothing repeats, or the list is empty?", a: "Return -1. Every real PNR is at least 1, so -1 cannot be mistaken for an answer." },
    { q: "Do PNRs fit in an int?", a: "No. They go up to 10¹⁰, above 2³¹ − 1 ≈ 2.1·10⁹, so they must stay long (Long inside collections)." }
  ],
  constraints: `<p>0 ≤ <code>pnrs.size()</code> ≤ 10⁵ · 1 ≤ <code>pnrs.get(i)</code> ≤ 10¹⁰</p>`,
  target: `<p>n = 10⁵ rules out comparing every pair: in the worst case that is n(n − 1)/2 ≈ 5·10⁹ comparisons. One pass with a hash set is O(n) expected. The values exceed the <code>int</code> range, and a counting array indexed by PNR would need 10¹⁰ slots, so the set holds <code>Long</code> keys.</p>`,
  handExample: {
    input: "pnrs = [2468013579, 1357924680, 2468013579, 1357924680, 1357924680]",
    answer: "2468013579",
    accept: ["2468013579"],
    explain: `<p>Scan from the left: 2468013579 (new), 1357924680 (new), then 2468013579 again at index 2. That is the first time a PNR repeats, so the scan stops there; the later copies of 1357924680 do not matter.</p>`
  },
  six: {
    contract: "Return the PNR whose second occurrence has the smallest index, or -1; PNRs are long values up to 10¹⁰.",
    constraints: "n ≤ 10⁵, so O(n²) pair checks (5·10⁹) are too slow; values above 2³¹ − 1 need long.",
    example: "[8100000001, 8100000002, 8100000002, 8100000001] → 8100000002 (its repeat at index 2 comes first).",
    brute: "For each j, compare pnrs[j] with every earlier PNR using equals: O(n²) time, O(1) extra space.",
    bottleneck: "For each position the brute force rescans everything before it. A hash set answers 'have I seen this PNR?' in O(1) expected.",
    invariant: "Before position j the set holds exactly the PNRs of positions 0..j−1, so the first failed add is the first repeat. It breaks if the PNRs are compared with == on Long objects (fails above 127) or squeezed into an int."
  },
  hints: {
    h1: `<p>Scan the bookings from the left. At each one, what single question decides whether it is the answer?</p>`,
    h2: `<p>Keep a set of the PNRs seen so far. Position j is the answer exactly when its PNR is already in the set, and no earlier position was. How do you make that membership check O(1), and what type must the set hold?</p>`,
    idea: `<p>Use a <code>HashSet&lt;Long&gt;</code>. Loop over the PNRs as primitive <code>long</code> values; <code>seen.add(pnr)</code> returns <code>false</code> when the PNR was already there, so return it at once. After the loop, return -1.</p>`
  },
  steps: [
    { label: "Choose the right types", html: `<p>PNRs go up to 10¹⁰, so read each one as a <code>long</code> and keep them in a <code>Set&lt;Long&gt;</code>. Looping with <code>for (long pnr : pnrs)</code> unboxes once, so the code compares values, never <code>Long</code> references.</p>` },
    { label: "Scan in booking order", html: `<p>Go through the list from index 0. The set holds every PNR met so far.</p>` },
    { label: "Stop at the first failed add", html: `<p><code>seen.add(pnr)</code> returns <code>false</code> when the PNR is already in the set. That position is the first second occurrence, so return the PNR immediately.</p>` },
    { label: "Report no repeat", html: `<p>If the loop finishes, every PNR was new, so return <code>-1</code>. An empty list never enters the loop and also returns -1.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Just before position j is read, <code>seen</code> contains exactly the distinct PNRs at positions 0..j − 1, and none of those positions holds a PNR that occurred earlier.</p>
<p><b>Initialisation.</b> For j = 0 the set is empty and there are no earlier positions.</p>
<p><b>Maintenance.</b> At position j, <code>seen.add(pnr)</code> returns <code>false</code> exactly when the PNR occurs at some position before j, that is, when position j is a second or later occurrence. By the invariant no earlier position was one, so j is the smallest such index and returning its PNR is correct. Otherwise <code>add</code> inserts the PNR and the invariant holds for j + 1.</p>
<p><b>Termination.</b> If the loop ends, no position repeated an earlier PNR, so all PNRs are distinct and -1 is correct.</p>
<p><b>Equality.</b> <code>HashSet</code> compares keys with <code>Long.hashCode</code> and <code>Long.equals</code>, which compare values; the loop variable is a primitive <code>long</code>, so no reference comparison happens anywhere.</p>`,
  complexity: `<p><b>Time.</b> One pass of n steps. Each step unboxes one element and makes one <code>HashSet.add</code>, O(1) expected; <code>Long.hashCode</code> is <code>(int) (value ^ (value &gt;&gt;&gt; 32))</code>, which spreads ten-digit values well. Total O(n) expected. The pairwise scan makes up to n(n − 1)/2 ≈ 5·10⁹ comparisons, and <code>List.contains</code> inside the loop is the same O(n²), hidden inside one method call.</p>
<p><b>Space.</b> Up to n keys in the set, O(n). Each entry costs a hash-table node plus a <code>Long</code> object (values above 127 are not cached), roughly 50 bytes, so a few megabytes for 10⁵ bookings.</p>`,
  traceNote: `<p>Each row shows the set <i>before</i> the PNR is added. The scan stops at the first row whose <code>seen before?</code> is true; the second copy of 9876543210 is never read.</p>`,
  wrong: [
    {
      id: "w1", label: "Comparing Long objects with ==", defect: "collection-trap",
      code: "import java.util.*;\n\nclass Solution {\n    public long firstRepeatedPnr(List<Long> pnrs) {\n        for (int j = 0; j < pnrs.size(); j++) {\n            for (int i = 0; i < j; i++) {\n                if (pnrs.get(i) == pnrs.get(j)) return pnrs.get(j);   // compares two Long references\n            }\n        }\n        return -1;\n    }\n}\n",
      why: `<p>Both sides of <code>==</code> are <code>Long</code> objects, so it asks whether they are the same object, not whether they hold the same number. <code>Long.valueOf</code> caches only −128 to 127, which is why tests with small values such as <code>[7, 7]</code> pass; two copies of a ten-digit PNR are separate objects. Use <code>equals</code>, or unbox to <code>long</code> first. (This version is also O(n²).)</p>`,
      test: { a: [[9000000009, 9000000009]], e: 9000000009 }, stress: true
    },
    {
      id: "w2", label: "List.contains inside the loop", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public long firstRepeatedPnr(List<Long> pnrs) {\n        List<Long> seen = new ArrayList<>();\n        for (long pnr : pnrs) {\n            if (seen.contains(pnr)) return pnr;     // a linear scan of everything seen so far\n            seen.add(pnr);\n        }\n        return -1;\n    }\n}\n",
      why: `<p>The logic is right, but <code>ArrayList.contains</code> walks the whole list with <code>equals</code>, so the loop costs 0 + 1 + … + (n − 1) ≈ n²/2 comparisons: about 5·10⁹ for 10⁵ distinct PNRs. A <code>HashSet</code> answers the same question in O(1) expected.</p>`,
      perf: 1
    },
    {
      id: "w3", label: "The PNR that was booked first", defect: "contract",
      code: "import java.util.*;\n\nclass Solution {\n    public long firstRepeatedPnr(List<Long> pnrs) {\n        Map<Long, Integer> count = new HashMap<>();\n        for (long pnr : pnrs) count.merge(pnr, 1, Integer::sum);\n        for (long pnr : pnrs) {\n            if (count.get(pnr) > 1) return pnr;       // the first PNR that repeats somewhere later\n        }\n        return -1;\n    }\n}\n",
      why: `<p>This is O(n), but it answers a different question: among the PNRs that repeat, the one whose <i>first</i> occurrence is earliest. The task asks for the earliest <i>second</i> occurrence. In <code>[8100000001, 8100000002, 8100000002, 8100000001]</code> the repeat of 8100000002 happens first.</p>`,
      test: { a: [[8100000001, 8100000002, 8100000002, 8100000001]], e: 8100000002 }
    },
    {
      id: "w4", label: "Casting PNRs to int", defect: "overflow",
      code: "import java.util.*;\n\nclass Solution {\n    public long firstRepeatedPnr(List<Long> pnrs) {\n        Set<Integer> seen = new HashSet<>();\n        for (long pnr : pnrs) {\n            if (!seen.add((int) pnr)) return pnr;   // keeps only the low 32 bits\n        }\n        return -1;\n    }\n}\n",
      why: `<p>A cast from <code>long</code> to <code>int</code> keeps only the low 32 bits, so PNRs that differ by a multiple of 2³² become the same key. 5000000000 and 9294967296 both become 705032704, and the method reports a repeat that does not exist. Ten-digit values need <code>long</code> keys.</p>`,
      test: { a: [[5000000000, 9294967296]], e: -1 }
    }
  ],
  variations: [
    `<p><b>First Letter to Appear Twice (LeetCode 2351):</b> the same "second occurrence first" scan over 26 letters, where a <code>boolean[26]</code> replaces the set.</p>`,
    `<p><b>Contains Duplicate (LeetCode 217):</b> only whether any repeat exists; return <code>true</code> at the first failed <code>add</code>.</p>`,
    `<p><b>Contains Duplicate II (LeetCode 219):</b> a repeat within k positions. Keep a map from value to its last index, or a set of only the last k values.</p>`,
    `<p><b>First Unique Character in a String (LeetCode 387):</b> the opposite question needs counts for the whole input first and then a second pass, the same two-pass shape as wrong version w3.</p>`
  ],
  explain: `<p>"First I pinned down which repeat counts: the one whose second occurrence comes first, so I scan from the left and stop at the first PNR I've already seen. PNRs go up to ten to the ten, so they don't fit in an int; I keep them as long values and store them in a HashSet of Long. The invariant is that before position j the set holds exactly the PNRs at positions zero to j minus one. HashSet's add returns false when the value is already there, so that's my check, and I return that PNR. Comparing every pair, or calling contains on a list inside the loop, would be quadratic, about five billion comparisons for a hundred thousand bookings. Mine is one pass, O(n) expected time and O(n) space. I also never compare two Long objects with double equals: the loop variable is a primitive long and the set uses equals. I'd test an empty list, a repeated ten-digit PNR like 9000000009, and two PNRs that repeat in a crossed order."</p>`,
  followups: [
    { q: "Why does pnrs.get(i) == pnrs.get(j) pass the small tests?", a: "Autoboxing goes through Long.valueOf, which caches −128 to 127, so equal small values share one object and == happens to work. From 128 upwards equal values are usually different objects and == compares references. Use equals, or unbox to long." },
    { q: "What if the day's PNRs were a stream too large to keep in memory?", a: "Exact detection must remember every PNR seen. Split the stream into files by hash of the PNR, find the earliest repeat index within each file (each fits in memory), and take the smallest index across files. A Bloom filter can cut lookups first, but its 'maybe seen' answers still need checking." }
  ],
  insight: {
    trigger: "Find the first item that repeats in a sequence whose values are too large to index an array.",
    technique: "One pass with a HashSet; Set.add returning false is the 'seen before' test.",
    invariant: "Before position j the set holds exactly the values at positions 0..j − 1.",
    trap: "Long objects compared with == (works only up to 127), List.contains in a loop (O(n²)), and int casts of ten-digit values."
  },
  related: ["P0217", "P0001", "RS01"]
};
