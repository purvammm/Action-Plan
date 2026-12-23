export default {
  id: "P0179",
  source: "LeetCode 179",
  site: "leetcode",
  num: 179,
  title: "Largest Number",
  url: "https://leetcode.com/problems/largest-number/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["sorting", "greedy"],
  module: "m07",

  contract: `<p>You get an array of non-negative integers. Put the numbers in an order such that writing them one after another gives the largest possible number, and return that number as a string. Each number stays whole: you choose only the order of the numbers, never the order of digits inside one. The result must not have leading zeros, so an input of only zeros gives <code>"0"</code>.</p>`,
  clarify: [
    { q: "Why is the answer a string?", a: "Up to 100 numbers of up to 10 digits give a result of up to 1000 digits, far beyond a long. Even two copies of 10⁹ make 20 digits." },
    { q: "Can I rearrange the digits inside a number?", a: "No. Only the order of the whole numbers changes; 34 stays 34." },
    { q: "What if every number is 0?", a: "Return \"0\". A result such as \"000\" is not a valid number in the expected format." },
    { q: "Can numbers repeat or be negative?", a: "They can repeat. They are never negative: every value lies in [0, 10⁹]." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 100 · 0 ≤ <code>nums[i]</code> ≤ 10⁹.</p>`,
  target: `<p>n ≤ 100 is tiny, so the cost of sorting is no concern: O(n log n) comparisons, each comparing two strings of at most 20 characters. The difficulty is correctness. Trying every order would be 100! arrangements, so we need an ordering rule that is provably right, and an answer kept as text because it can be 1000 digits long.</p>`,
  handExample: {
    input: "nums = [9, 90, 909]",
    answer: "990990",
    accept: ["990990", "\"990990\""],
    explain: `<p>9 goes first: 9 + 90 = 990 beats 90 + 9 = 909, and 9 + 909 = 9909 beats 909 + 9 = 9099. Then compare 90 and 909 both ways: 90 + 909 = 90909 and 909 + 90 = 90990. The second is larger, so 909 goes before 90, and the answer is 9 + 909 + 90 = <code>"990990"</code>. Sorting by value or by plain string order would give 909, 90, 9, which spells 909909, a smaller number.</p>`
  },
  six: {
    contract: "Order the numbers (each kept whole) so that their concatenation is as large as possible; return it as a string without leading zeros.",
    constraints: "n ≤ 100, values up to 10⁹: sorting is cheap, but the result can have 1000 digits, so it must be a string.",
    example: "[9, 90, 909] → \"990990\" (909 before 90 because 90990 > 90909).",
    brute: "Try every permutation and keep the largest concatenation: O(n! · n) time. Fine for 6 numbers, hopeless for 100.",
    bottleneck: "We only need a rule that says which of two numbers goes first. Comparing a + b with b + a gives that rule, and sorting with it replaces the n! search.",
    invariant: "After the sort, every adjacent pair satisfies a + b ≥ b + a, so no swap of neighbours can make the number larger. It breaks with numeric or plain string order, and with a comparator that subtracts."
  },
  hints: {
    h1: `<p>Suppose only two numbers, <code>a</code> and <code>b</code>, were left to place next to each other. How would you decide which goes first, without thinking about the other numbers?</p>`,
    h2: `<p>Write both orders and compare: <code>a + b</code> against <code>b + a</code> as strings of the same length. Is this rule consistent enough (transitive) to sort with? Think of what the rule says about neighbours in the final order.</p>`,
    idea: `<p>Convert the numbers to strings and sort them with the comparator <code>(a, b) -&gt; (b + a).compareTo(a + b)</code>, which puts <code>a</code> first when <code>a + b</code> is larger. Join the sorted strings. If the first string is "0", every number is 0 and the answer is "0".</p>`
  },
  steps: [
    { label: "Turn numbers into strings", html: `<p>Build <code>String[] parts</code> with <code>String.valueOf</code>. The comparison works on digits, and strings also avoid overflow when we glue numbers together.</p>` },
    { label: "Define the order", html: `<p><code>a</code> goes before <code>b</code> when <code>a + b</code> is the larger concatenation. Both concatenations have the same length, so <code>compareTo</code> on the two strings compares them as numbers. The comparator <code>(a, b) -&gt; (b + a).compareTo(a + b)</code> returns a negative value exactly when <code>a + b</code> is larger.</p>` },
    { label: "Sort", html: `<p><code>Arrays.sort(parts, comparator)</code> on a <code>String[]</code> uses TimSort, O(n log n) comparisons.</p>` },
    { label: "Handle all zeros, then join", html: `<p>If <code>parts[0]</code> is "0", the best first part is 0, which means every part is 0: return "0". Otherwise append the parts to one <code>StringBuilder</code> and return it.</p>` }
  ],
  correctness: `<p><b>The order is a valid sort order.</b> For a digit string s let v(s) be its value and |s| its length. Gluing gives v(a + b) = v(a)·10<sup>|b|</sup> + v(b). Then a + b ≥ b + a holds exactly when v(a)(10<sup>|b|</sup> − 1) ≥ v(b)(10<sup>|a|</sup> − 1), that is, when v(a)/(10<sup>|a|</sup> − 1) ≥ v(b)/(10<sup>|b|</sup> − 1). So the comparator orders the strings by one fixed number per string (the value of 0.sss… repeating s forever), largest first. An order defined by a key is transitive and consistent, which is what <code>Arrays.sort</code> needs.</p>
<p><b>Exchange argument.</b> Take any arrangement. If some neighbouring pair x, y has y + x > x + y, swap them: the prefix and suffix stay the same and the middle part becomes larger with the same length, so the whole number grows (or stays equal for ties). Repeating such swaps is a bubble sort by the key, which ends in the sorted order. So the sorted order is at least as large as every arrangement, and it is optimal.</p>
<p><b>Zeros.</b> In the sorted order the first part has the largest key. If it is "0", its key is 0, so every part has key 0 and is "0"; the largest number is 0, written "0".</p>`,
  complexity: `<p><b>Time.</b> Converting n numbers costs O(n·L) with L ≤ 10 digits. TimSort does O(n log n) comparisons; each builds two strings of up to 2L = 20 characters and compares them, O(L). Joining costs O(n·L). Total O(n log n · L), a few thousand character operations for n = 100.</p>
<p><b>Space.</b> O(n·L) for the strings and the <code>StringBuilder</code>. Each comparison creates two short temporary strings, which the garbage collector removes cheaply; TimSort itself may use up to n/2 extra references.</p>`,
  traceNote: `<p>The rows start after the sort. Look at the order the comparator chose: 34 comes before 3, and 3 before 30, even though plain string order would put 30 before 3.</p>`,
  wrong: [
    {
      id: "w1", label: "Sorting by numeric value", defect: "greedy",
      find: "(b + a).compareTo(a + b)",
      replace: "Integer.compare(Integer.parseInt(b), Integer.parseInt(a))",
      why: `<p>"Biggest number first" sounds right, but the length of a number does not decide its place. 10 is larger than 2, yet 2 must go first because 210 is larger than 102. The greedy choice has no exchange argument behind it, and one small counterexample breaks it.</p>`,
      test: { a: [[10, 2]], e: "210" }
    },
    {
      id: "w2", label: "Plain string order, largest first", defect: "greedy",
      find: "(b + a).compareTo(a + b)",
      replace: "b.compareTo(a)",
      why: `<p>Descending string order gets most cases right (9 before 5 before 34), which is why it survives easy tests. It fails when one string is a prefix of the other: "30" is larger than "3" as a string, but 330 is larger than 303, so 3 must come first. Only comparing both concatenations settles prefix cases.</p>`,
      test: { a: [[3, 30]], e: "330" }, stress: true
    },
    {
      id: "w3", label: "Subtracting in the comparator", defect: "collection-trap",
      find: "(b + a).compareTo(a + b)",
      replace: "(int) (Long.parseLong(b + a) - Long.parseLong(a + b))",
      why: `<p>A comparator only needs the sign of its result, so subtracting looks harmless. But the two concatenations can differ by far more than an int holds: 9999999991 − 1999999999 = 7 999 999 992, and the cast keeps only the low 32 bits, which here are negative. The comparator then reports the wrong order. (Two copies of 10⁹ would even make a 20-digit string that <code>Long.parseLong</code> rejects.) Compare, never subtract.</p>`,
      test: { a: [[1, 999999999]], e: "9999999991" }
    },
    {
      id: "w4", label: "Forgetting the all-zeros case", defect: "edge-case",
      find: "        if (parts[0].equals(\"0\")) return \"0\";        // the best first part is 0, so every part is 0\n",
      replace: "",
      why: `<p>When every number is 0 the joined string is "00…0". The order is right, but the output format is not: a number has no leading zeros. Checking only the first part is enough, because it carries the largest key.</p>`,
      test: { a: [[0, 0]], e: "0" }
    }
  ],
  variations: [
    `<p><b>Smallest number instead of largest:</b> flip the comparator to <code>(a + b).compareTo(b + a)</code>, and strip leading zeros at the end (keep one zero if nothing else is left).</p>`,
    `<p><b>Sort Characters By Frequency, Custom Sort String (LeetCode 451, 791):</b> again the work is in choosing the order; build the comparator from a count or a rank array, with <code>Integer.compare</code>.</p>`,
    `<p><b>Sorting objects by several keys:</b> <code>Comparator.comparingInt(Booking::fare).thenComparing(Booking::time)</code>. The same rule applies: the comparator must be consistent, or TimSort may throw "Comparison method violates its general contract".</p>`
  ],
  explain: `<p>"Each number stays whole, so the only choice is the order. Sorting by value fails straight away, because 2 must come before 10. Plain string order is closer but fails on prefixes, like 3 and 30. So for any two numbers a and b I compare the two ways of gluing them, a plus b against b plus a, as strings of equal length, and put a first when a plus b is larger. That order is consistent, because it is the same as sorting by the value of each number repeated forever, so I can hand it to Arrays.sort. Then an exchange argument shows it is optimal: if two neighbours were in the wrong order, swapping them would make the number bigger. After sorting I join the strings with a StringBuilder, and if the first one is zero, everything is zero and I return a single zero. Sorting is O(n log n) comparisons of strings up to twenty characters. I'd test 10 and 2, 3 and 30, and all zeros."</p>`,
  followups: [
    { q: "Why not compare the two concatenations as long values?", a: "Two 10-digit numbers glue into 20 digits, which overflows a long, and a comparator that subtracts can overflow an int. Equal-length strings compare exactly like the numbers they spell, with no limit." },
    { q: "How do you know the comparator is transitive?", a: "a + b ≥ b + a is equivalent to v(a)/(10^|a| − 1) ≥ v(b)/(10^|b| − 1), so it orders by one number per string, and any order by a key is transitive." }
  ],
  insight: {
    trigger: "Arrange items so that a concatenation or a combined cost is best, and the right place of an item depends on its neighbour.",
    technique: "Sort with a pairwise comparator (a + b against b + a), justified by an exchange argument.",
    invariant: "In the sorted order no neighbouring swap improves the result; the comparator must be consistent (order by a key).",
    trap: "Numeric or plain string order fails on prefixes such as 3 and 30, a subtracting comparator overflows, and all zeros must print as \"0\"."
  },
  related: ["P0912", "P0973", "P0347"]
};
