export default {
  id: "RS25",
  source: "Rail Saathi original",
  site: "original",
  title: "Timetable Alignment",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["dp-string"],
  module: "m23",

  statement: `<p>Rail Saathi is revising the timetable of a long-distance train. The old timetable and the new one each list the codes of the stations where the train stops, in stopping order. The timetable editor allows only two kinds of change: delete one stop from the list, or insert one stop at any position. Before the planners review a revision, they want to know how many changes it needs at the least.</p>
<p><b>Input.</b> Two arrays of station codes, <code>oldStops</code> and <code>newStops</code>, each in stopping order. A code may appear more than once in a list, for example on a loop service that passes a junction twice.</p>
<p><b>Output.</b> The smallest number of single-stop deletions and insertions that turn <code>oldStops</code> into <code>newStops</code>. There is no "replace": changing one stop into another counts as a deletion and an insertion.</p>
<p><b>Constraints.</b> 1 ≤ <code>oldStops.length</code>, <code>newStops.length</code> ≤ 2000 · every code has 1 to 5 upper-case letters</p>
<p><b>Method.</b> <code>public int minEdits(String[] oldStops, String[] newStops)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "oldStops = [\"NDLS\", \"AGC\", \"GWL\", \"BPL\", \"NGP\"], newStops = [\"NDLS\", \"MTJ\", \"AGC\", \"BPL\", \"ET\", \"NGP\"]", output: "3", explain: `<p>NDLS, AGC, BPL and NGP stay where they are. GWL is deleted, and MTJ and ET are inserted: 1 + 2 = 3 changes.</p>` },
    { input: "oldStops = [\"HWH\", \"BWN\", \"ASN\"], newStops = [\"ASN\", \"BWN\", \"HWH\"]", output: "4", explain: `<p>The same three stations in the opposite order. Only one stop can stay untouched, because any two of them are in opposite orders in the two lists; the other two are deleted and inserted again at their new places: 2 + 2 = 4.</p>` },
    { input: "oldStops = [\"GWL\"], newStops = [\"BPL\"]", output: "2", explain: `<p>There is no replacement, so GWL is deleted and BPL inserted.</p>` }
  ],

  contract: `<p>Given two lists of station codes, return the fewest single-stop deletions and insertions that turn the first list into the second. Replacing a stop is not one operation: it costs a deletion plus an insertion. Codes are compared as strings, a code may occur several times in a list, and the order of the stops matters.</p>`,
  clarify: [
    { q: "Can one stop be changed into another in a single step?", a: "No. Only deletions and insertions exist, so turning GWL into BPL costs 2." },
    { q: "Does the order of the stops matter, or only which stations appear?", a: "The order matters. The same stations in a different order still need changes: [SBC, MAS] to [MAS, SBC] costs 2." },
    { q: "Can a code appear twice in one list?", a: "Yes, on a loop service. Each occurrence is a separate stop and can be kept, deleted or inserted on its own." },
    { q: "How are codes compared?", a: "Exactly, as strings. In Java that means equals: two equal codes read from the input are different String objects, so == would treat them as different." }
  ],
  constraints: `<p>1 ≤ n = <code>oldStops.length</code> ≤ 2000 · 1 ≤ m = <code>newStops.length</code> ≤ 2000 · codes of 1 to 5 upper-case letters</p>`,
  target: `<p>Searching over sequences of changes explodes. Pairs of positions, one in each list, number at most 2000 × 2000 = 4·10⁶, so a method that spends O(1) on each pair runs in a few milliseconds, and it can keep its memory to O(m).</p>`,
  handExample: {
    input: "oldStops = [\"PUNE\", \"LNL\", \"KJT\", \"CSMT\"], newStops = [\"PUNE\", \"KJT\", \"KYN\", \"CSMT\"]",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>PUNE, KJT and CSMT appear in both lists in the same order, so they can stay. LNL is deleted and KYN inserted between KJT and CSMT: 2 changes. One change is impossible, because each list has a stop the other lacks.</p>`
  },
  six: {
    contract: "Fewest single-stop deletions and insertions (no replacements) that turn the old list of codes into the new one; order matters, codes may repeat.",
    constraints: "Both lists ≤ 2000 stops: an O(n·m) table of 4·10⁶ cells with two rows of memory.",
    example: "[NDLS, AGC, GWL, BPL, NGP] → [NDLS, MTJ, AGC, BPL, ET, NGP] is 3: keep four stops, delete one, insert two.",
    brute: "Try every subset of the old stops as the stops to keep, and check that they appear in the same order in the new list: 2ⁿ subsets.",
    bottleneck: "The untouched stops are a common subsequence of the two lists, and the longest one is found by a table over pairs of prefixes, not by trying subsets.",
    invariant: "kept[i][j] is the most stops that can stay from the first i old and the first j new stops; the answer is (n − kept) + (m − kept). It breaks if codes are compared with == or a replacement is counted as one change."
  },
  hints: {
    h1: `<p>Look at the stops that the editor never touches. Where are they in the old list and in the new list, and in what order?</p>`,
    h2: `<p>The untouched stops appear in both lists, in the same order. Every other old stop must be deleted, and every other new stop inserted, one change each. So the fewest changes come from the largest set of untouched stops. Which classic two-sequence question is that?</p>`,
    idea: `<p>The untouched stops form a common subsequence, so keep a longest one: with L its length, the answer is (n − L) + (m − L). Compute L with the longest-common-subsequence table over prefixes, using two rows and <code>equals</code> to compare codes.</p>`
  },
  steps: [
    { label: "Restate the cost", html: `<p>A stop of the old list that is never deleted survives into the new list, and insertions and deletions never reorder the survivors, so the survivors appear in both lists in the same order: they are a <b>common subsequence</b>. With s survivors, the other n − s old stops are deleted and the other m − s new stops inserted, so the cost is n + m − 2s. Minimising the changes means maximising s: this is the longest common subsequence, in disguise.</p>` },
    { label: "The state, in words", html: `<p>kept[i][j] is the largest number of stops that can stay untouched when turning the first i old stops into the first j new stops, which is the LCS length of those two prefixes.</p>` },
    { label: "The transition", html: `<p>If the last codes are equal, <code>oldStops[i - 1].equals(newStops[j - 1])</code>, they can stay together: kept[i − 1][j − 1] + 1. Otherwise one of them is not kept: <code>Math.max(kept[i - 1][j], kept[i][j - 1])</code>.</p>` },
    { label: "The base cases, the order and the answer", html: `<p>An empty prefix keeps nothing: kept[0][j] = kept[i][0] = 0. Every cell reads the cell above, to the left or diagonally above-left, so fill row by row. With L = kept[n][m], return <code>(n - L) + (m - L)</code>.</p>` },
    { label: "Two rows, and equals", html: `<p>Row i reads only row i − 1, so keep two arrays of m + 1 ints, swapping them after each row: 16 KB instead of the 16 MB of a full table, enough here because only the number of changes is needed. Compare codes with <code>equals</code>: codes read from input are separate <code>String</code> objects even when they are equal, and <code>==</code> compares objects, not text.</p>` }
  ],
  correctness: `<p><b>Lower bound.</b> Take any sequence of deletions and insertions that turns the old list into the new one, and call a stop of the old list a survivor if it is never deleted. Insertions and deletions do not change the relative order of the stops that remain, so the survivors appear in the new list in the same order as in the old: they form a common subsequence, of some length s ≤ L. Every non-survivor of the old list is deleted at least once, and every stop of the new list that is not a survivor was inserted at some point, so the sequence has at least (n − s) + (m − s) ≥ n + m − 2L changes.</p>
<p><b>Upper bound.</b> Take a longest common subsequence, of length L. Delete the n − L old stops that are not in it, then insert the m − L missing new stops at their positions. The kept stops are already in the right order, so this produces the new list with exactly n + m − 2L changes.</p>
<p><b>The table.</b> kept[i][j] satisfies the LCS recurrence: if the last codes are equal, some longest common subsequence of the prefixes pairs them, and otherwise at least one of them is unused, exactly as in Longest Common Subsequence. By induction over the row-by-row fill, kept[n][m] = L, and the two-row version computes the same values, because each row reads only the previous one.</p>`,
  complexity: `<p><b>Time.</b> n · m cells, at most 4·10⁶, each with one <code>String.equals</code> and at most one <code>Math.max</code>. <code>equals</code> on codes of at most five letters returns at once for the same object and otherwise compares lengths and a few characters, so each cell costs a few nanoseconds: O(n·m), a few milliseconds in total.</p>
<p><b>Space.</b> Two rows of m + 1 ints: O(m), about 16 KB. Printing the actual edit plan would need the full (n + 1)(m + 1) table, about 16 MB of ints.</p>`,
  traceNote: `<p>Each row shows, for the first i old stops, how many stops can stay against every prefix of the new timetable. The values grow by one where a code matches, for example when AGC meets AGC, and GWL, which is not in the new timetable, only copies the row above it. The last row turns the final value into deletions and insertions.</p>`,
  wrong: [
    {
      id: "w1", label: "Counting a replacement as one change", defect: "contract",
      code: "class Solution {\n    public int minEdits(String[] oldStops, String[] newStops) {\n        int n = oldStops.length, m = newStops.length;\n        int[][] dp = new int[n + 1][m + 1];\n        for (int i = 0; i <= n; i++) dp[i][0] = i;\n        for (int j = 0; j <= m; j++) dp[0][j] = j;\n        for (int i = 1; i <= n; i++)\n            for (int j = 1; j <= m; j++)\n                dp[i][j] = oldStops[i - 1].equals(newStops[j - 1]) ? dp[i - 1][j - 1]\n                         : 1 + Math.min(dp[i - 1][j - 1], Math.min(dp[i - 1][j], dp[i][j - 1]));   // replace costs 1\n        return dp[n][m];\n    }\n}\n",
      why: `<p>This is Edit Distance, which allows replacing a stop in one step. The editor here has no replace, so changing GWL into BPL takes a deletion and an insertion: 2, not 1. The two problems share a table, but the statement's list of allowed changes decides the transition. Without replacements the answer is always n + m − 2·L.</p>`,
      test: { a: [["GWL"], ["BPL"]], e: 2 }
    },
    {
      id: "w2", label: "Counting the codes that differ, ignoring the order", defect: "wrong-technique",
      code: "import java.util.*;\n\nclass Solution {\n    public int minEdits(String[] oldStops, String[] newStops) {\n        Map<String, Integer> balance = new HashMap<>();          // +1 for each old stop, -1 for each new one\n        for (String s : oldStops) balance.merge(s, 1, Integer::sum);\n        for (String s : newStops) balance.merge(s, -1, Integer::sum);\n        int edits = 0;\n        for (int c : balance.values()) edits += Math.abs(c);     // the stops that one side has and the other lacks\n        return edits;\n    }\n}\n",
      why: `<p>Comparing the two lists as bags of codes finds the stations that must be added or removed, but it forgets that a timetable is an order. [SBC, MAS] and [MAS, SBC] contain the same codes, so this version answers 0, yet one of the two stops must be deleted and inserted on the other side: 2. The kept stops must be in the same order in both lists, which a count cannot see.</p>`,
      test: { a: [["SBC", "MAS"], ["MAS", "SBC"]], e: 2 }, stress: true
    },
    {
      id: "w3", label: "Comparing codes with ==", defect: "collection-trap",
      find: "oldStops[i - 1].equals(newStops[j - 1])",
      replace: "oldStops[i - 1] == newStops[j - 1]",
      why: `<p><code>==</code> on two <code>String</code> references asks whether they are the same object. Codes read from input are separate objects even when their letters are equal, so no two codes ever match, and [NDLS] against [NDLS] costs 2 instead of 0. Small tests written as string literals in one Java file can hide this, because the compiler shares identical literals. Use <code>equals</code> for text, always.</p>`,
      test: { a: [["NDLS"], ["NDLS"]], e: 0 }
    },
    {
      id: "w4", label: "The plain recursion on both lists", defect: "too-slow",
      code: "class Solution {\n    public int minEdits(String[] oldStops, String[] newStops) {\n        return edits(oldStops, newStops, 0, 0);\n    }\n\n    private int edits(String[] a, String[] b, int i, int j) {   // turn a[i..] into b[j..]\n        if (i == a.length) return b.length - j;                  // insert the rest\n        if (j == b.length) return a.length - i;                  // delete the rest\n        if (a[i].equals(b[j])) return edits(a, b, i + 1, j + 1);\n        return 1 + Math.min(edits(a, b, i + 1, j), edits(a, b, i, j + 1));\n    }\n}\n",
      why: `<p>The recursion is correct: on equal codes keep both, otherwise delete the old stop or insert the new one. But each mismatch makes two calls, and the same pair (i, j) is reached along many paths. When the two lists share no code at all, every comparison is a mismatch and the number of calls grows like C(n + m, n). Caching each (i, j), or the table, makes it O(n·m).</p>`,
      perf: 3
    }
  ],
  variations: [
    `<p><b>Delete Operation for Two Strings (LeetCode 583):</b> the same question on the letters of two words, with deletions from both sides instead of deletions and insertions; the answer is again n + m − 2·LCS.</p>`,
    `<p><b>Edit Distance (LeetCode 72):</b> if the editor could also replace a stop in one step, the table would change to the edit-distance recurrence, with borders i and j and a third, diagonal move.</p>`,
    `<p><b>Stations that never repeat:</b> if every code appears at most once in each list, map each new stop to its position and write the old list as those positions; the kept stops are then an increasing subsequence, and the patience-sorting method of Longest Increasing Subsequence (LeetCode 300) finds the longest in O(n log n).</p>`,
    `<p><b>Showing the plan:</b> keep the full table and walk back from (n, m): a diagonal move on equal codes keeps a stop, a move up deletes an old stop, a move left inserts a new one. File-comparison tools such as diff answer the same question, usually with Myers' algorithm, which is fast when the two versions are similar.</p>`
  ],
  explain: `<p>"First I asked which stops survive untouched. Insertions and deletions never reorder anything, so the survivors appear in both lists in the same order: they're a common subsequence. Every other old stop costs a deletion and every other new stop an insertion, so with s survivors the cost is n plus m minus two s, and I want the longest common subsequence. So the state is kept of i, j, the most stops that can stay from the first i old and the first j new stops. Equal codes add one to the diagonal; otherwise I take the larger of the cell above and the cell to the left. The borders are zero, I fill row by row, and the answer is n minus L plus m minus L. Only the count is needed, so two rows of m plus one ints are enough. That's O(n times m), four million cells, a few milliseconds. I compare codes with equals, because equal codes from the input are different objects. I'd test identical lists, a reversed list, one stop changed, and repeated codes."</p>`,
  followups: [
    { q: "How would you print the actual list of changes?", a: "Keep the full table instead of two rows, then walk back from (n, m): equal codes with a diagonal step are kept; otherwise step to the neighbour with the larger value, up for deleting the old stop or left for inserting the new one. Reverse the steps at the end." },
    { q: "What if each timetable had 10⁵ stops?", a: "n · m would be 10¹⁰, too slow. If codes never repeat within a list, the kept stops become a longest increasing subsequence of positions, O(n log n). In general, Myers' diff algorithm runs in O((n + m) · D) for D changes, which is fast when the two timetables are similar." }
  ],
  insight: {
    trigger: "Turn one sequence into another with insertions and deletions only, or keep as many elements as possible in their order.",
    technique: "The untouched elements form a common subsequence: answer = n + m − 2·LCS, computed with a two-row table.",
    invariant: "kept[i][j] is the most stops that can stay from the first i old stops and the first j new stops.",
    trap: "Counting a replacement as one change, ignoring the order, comparing strings with ==, and the plain recursion."
  },
  related: ["P1143", "P0583", "P0072", "P0300"]
};
