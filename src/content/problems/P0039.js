export default {
  id: "P0039",
  source: "LeetCode 39",
  site: "leetcode",
  num: 39,
  title: "Combination Sum",
  url: "https://leetcode.com/problems/combination-sum/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["backtracking", "sorting"],
  module: "m17",

  contract: `<p>You get an array of distinct positive integers, the candidates, and a target. Return every distinct combination of candidates whose sum is exactly the target, where each candidate may be used any number of times. Two combinations are the same when every candidate is used the same number of times in both, so [2, 2, 3] and [3, 2, 2] are one combination. The order of the combinations and of the values inside them does not matter.</p>`,
  clarify: [
    { q: "Can a candidate be used more than once?", a: "Yes, as often as you like: for target 7, [2, 2, 3] uses 2 twice." },
    { q: "Are [2, 2, 3] and [2, 3, 2] different answers?", a: "No. They use the same candidates the same number of times, so they are one combination, listed once." },
    { q: "What if no combination exists?", a: "Return an empty list, for example for candidates [2] and target 1." },
    { q: "How large is the input?", a: "1 to 30 distinct candidates between 2 and 40, a target between 1 and 40, and every input has fewer than 150 combinations." }
  ],
  constraints: `<p>1 ≤ <code>candidates.length</code> ≤ 30 · 2 ≤ <code>candidates[i]</code> ≤ 40 · the candidates are distinct · 1 ≤ <code>target</code> ≤ 40 · every input has fewer than 150 combinations</p>`,
  target: `<p>Every candidate is at least 2, so a combination has at most target / 2 = 20 values, and the promise of fewer than 150 answers keeps the output small. A backtracking search that only extends partial sums that can still reach the target has very little to do at these limits: for the candidates 2 to 31 and target 20 it makes 627 calls for 137 answers. The work is in generating each combination exactly once and stopping early, not in speed.</p>`,
  handExample: {
    input: "candidates = [2, 3, 4], target = 6. List the combinations, each in increasing order, and the combinations in increasing order.",
    answer: "[2, 2, 2], [2, 4], [3, 3]",
    accept: ["[2, 2, 2], [2, 4], [3, 3]", "[[2, 2, 2], [2, 4], [3, 3]]"],
    explain: `<p>Start from the smallest candidate: three 2s make 6. Two 2s leave 2, which no candidate other than 2 can fill, so that path is already counted. One 2 leaves 4, which the candidate 4 fills: [2, 4]. Without any 2, two 3s make 6. [4, 2] is the same combination as [2, 4], so it is not listed again.</p>`
  },
  six: {
    contract: "All distinct multisets of candidates, each candidate usable any number of times, that sum to the target; each once, in any order.",
    constraints: "Up to 30 candidates in [2, 40], target ≤ 40, fewer than 150 answers: paths at most 20 deep; prune on the remaining sum.",
    example: "[2, 3, 4], target 6 → [2, 2, 2], [2, 4], [3, 3].",
    brute: "Try every sequence of candidates whose sum stays within the target, then remove reorderings by sorting each answer into a set: exponential in the depth, with every combination built many times.",
    bottleneck: "Sequences that differ only in order repeat each combination. Choosing candidates in non-decreasing index order, where the next choice starts at the current index, builds each multiset once; sorting lets the loop stop at the first candidate that is too large.",
    invariant: "path is in non-decreasing index order, remaining = target − sum(path) ≥ 0, and later choices start at the current index. It breaks if the call moves on to i + 1 (no reuse), restarts at 0 (orders repeat), or stops early in an unsorted array."
  },
  hints: {
    h1: `<p>A combination is a multiset: [2, 2, 3] and [3, 2, 2] are the same. If you always add the candidates in one fixed order, in how many ways can a given combination be built?</p>`,
    h2: `<p>Track the remaining sum and the first index you may still use. To allow reuse, the recursive call keeps the same index; to avoid reorderings, it never goes back to a smaller one. If the candidates are sorted and the current one is larger than what remains, what do you know about the rest of the loop?</p>`,
    idea: `<p>Sort a copy. <code>backtrack(start, remaining)</code>: if remaining is 0, record a copy of the path. Otherwise, for i from start: if <code>c[i] &gt; remaining</code>, break; choose <code>c[i]</code>, call <code>backtrack(i, remaining − c[i])</code>, un-choose.</p>`
  },
  steps: [
    { label: "Sort a copy of the candidates", html: `<p>Sorting does not change the answer, because combinations ignore order, but it puts the candidates in increasing order, which the pruning step needs.</p>` },
    { label: "Track what is left", html: `<p>Pass <code>remaining = target − sum(path)</code> down instead of recomputing the sum. A call with <code>remaining == 0</code> has found a combination: record a copy of the path and return.</p>` },
    { label: "Stay at index i to allow reuse", html: `<p>After choosing <code>c[i]</code>, the recursive call starts at i again, so <code>c[i]</code> may be chosen once more, but never at a smaller index. Indexes along a path never decrease, which gives every combination exactly one path.</p>` },
    { label: "Stop at the first candidate that is too large", html: `<p>In sorted order, if <code>c[i] &gt; remaining</code>, every later candidate is too large as well, so <code>break</code> rather than <code>continue</code>. This is also what stops the search: no call is ever made with a negative remainder.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> In every call, <code>path</code> lists chosen candidates with non-decreasing indexes, the last of them at index <code>start</code> (or none at the root), and <code>remaining = target − sum(path) ≥ 0</code>. Choosing <code>c[i]</code> with i ≥ start and <code>c[i] ≤ remaining</code> and calling with (i, remaining − c[i]) keeps all three parts.</p>
<p><b>Each combination once.</b> A multiset of candidates corresponds to exactly one sequence with non-decreasing indexes: list its values in sorted order. The search builds that sequence by exactly one chain of choices, because each step may pick any index from the current one on; and two different chains give two different sequences, hence two different multisets. A call records its path exactly when the remainder is 0, so each combination that sums to the target is recorded once, and nothing else is recorded.</p>
<p><b>Pruning loses nothing.</b> The loop stops at the first i with <code>c[i] &gt; remaining</code>. The array is sorted, so every later candidate is larger still, and adding any of them would make the remainder negative; candidates are positive, so no path through them could come back to 0.</p>
<p><b>Termination.</b> Every recursive call has a strictly smaller remainder, because candidates are at least 2, and the remainder never goes below 0.</p>`,
  complexity: `<p><b>Time:</b> every call corresponds to one multiset of candidates whose sum is at most the target, its path, so the number of calls is at most the number of such multisets. For the candidates 2 to 31 and target 20 that is exactly 627 calls, of which 137 record an answer. Each call loops over at most n candidates before the <code>break</code>, and each answer costs a copy of at most target / 2 = 20 values. Sorting is O(n log n).</p>
<p><b>Space:</b> the recursion is at most target / min(candidates) + 1 ≤ 21 calls deep, and the path holds at most 20 values: O(target) beyond the output.</p>`,
  traceNote: `<p>One row per call, plus a row wherever the loop stops early. The first path keeps choosing 2 until 1 is left, and there the loop stops at once, because 2 is already larger. Back one level, 3 fits the remaining 3 and [2, 2, 3] is recorded. Choosing 6 or 7 after a 2 is never tried, because the loop stops at the first candidate that exceeds the remainder. The root's last choice, 7, records [7]: ten calls in all for two answers.</p>`,
  wrong: [
    {
      id: "w1", label: "Moving on to i + 1, so nothing is reused", defect: "contract",
      find: "            backtrack(c, i, remaining - c[i], path, result);   // i, not i + 1: c[i] may be chosen again",
      replace: "            backtrack(c, i + 1, remaining - c[i], path, result);   // each candidate at most once",
      why: `<p>Starting the next call after i forbids choosing the same candidate again, which is the rule of Combination Sum II, not of this problem. For <code>[2, 3, 6, 7]</code> and 7, [2, 2, 3] can no longer be built, and only <code>[[7]]</code> comes back.</p>`,
      test: { a: [[2, 3, 6, 7], 7], e: [[2, 2, 3], [7]] }, stress: true
    },
    {
      id: "w2", label: "Restarting every call at index 0", defect: "invariant",
      find: "            backtrack(c, i, remaining - c[i], path, result);   // i, not i + 1: c[i] may be chosen again",
      replace: "            backtrack(c, 0, remaining - c[i], path, result);   // any candidate may follow",
      why: `<p>If a call may go back to smaller indexes, the same multiset is built in every order. For <code>[2, 3]</code> and 5, both [2, 3] and [3, 2] are recorded, which is one combination twice. Keeping the indexes non-decreasing along a path is what gives each combination a single path.</p>`,
      test: { a: [[2, 3], 5], e: [[2, 3]] }
    },
    {
      id: "w3", label: "Breaking out of an unsorted loop", defect: "invariant",
      find: "        Arrays.sort(sorted);                                   // lets the loop stop at the first candidate that is too large\n",
      replace: "",
      why: `<p>The <code>break</code> assumes that all later candidates are at least as large as the current one, which only sorting guarantees. In <code>[8, 2]</code> with target 4, the first candidate 8 is too large, the loop stops, and the 2 behind it is never tried: the answer comes back empty instead of <code>[[2, 2]]</code>. Without sorting, the check would have to be <code>continue</code>.</p>`,
      test: { a: [[8, 2], 4], e: [[2, 2]] }
    },
    {
      id: "w4", label: "No stop when the sum overshoots", defect: "recursion",
      find: "            if (c[i] > remaining) break;                       // sorted: every later candidate is too large too\n",
      replace: "",
      why: `<p>The only base case left is <code>remaining == 0</code>. A path that jumps over the target goes negative and keeps choosing candidates for ever, because the remainder only gets smaller, until the stack overflows. With <code>[2]</code> and target 1, the first choice already leaves −1, and the call never returns normally. Every backtracking search needs a stop for states that can no longer lead to an answer.</p>`,
      test: { a: [[2], 1], e: [] }
    }
  ],
  variations: [
    `<p><b>Combination Sum II (LeetCode 40):</b> each candidate at most once, and the candidates may repeat. Recurse with i + 1, and skip <code>c[i]</code> when <code>i &gt; start</code> and <code>c[i] == c[i − 1]</code>, the rule from Subsets II.</p>`,
    `<p><b>Combination Sum III (LeetCode 216):</b> exactly k distinct digits from 1 to 9 with sum n. Recurse with i + 1 and stop when the path has k values or the sum overshoots.</p>`,
    `<p><b>Counting instead of listing:</b> Coin Change II counts the same combinations with dynamic programming over amounts: <code>ways[0] = 1</code>, then for each coin c and each amount a from c up to the target, <code>ways[a] += ways[a − c]</code>. Looping over coins on the outside counts each multiset once, in O(n · target).</p>`,
    `<p><b>When order matters:</b> Combination Sum IV (LeetCode 377) counts sequences, so [1, 2] and [2, 1] are different. Swapping the two loops of the counting DP (amounts outside, candidates inside) counts ordered sequences; listing them would explode.</p>`
  ],
  explain: `<p>"A combination is a multiset, so [2, 2, 3] and [3, 2, 2] must be found once. I sort the candidates and backtrack with two pieces of state: the remaining sum and the first index I may still use. If the remainder is zero, I record a copy of the path. Otherwise I loop from the start index: if the candidate is larger than the remainder, I break, because the array is sorted and every later candidate is larger too. Otherwise I choose it and recurse with the same index, not i plus one, because a candidate may be used again, and the remainder reduced. Then I un-choose. Indexes never decrease along a path, so each multiset has exactly one path, and the break means a remainder never goes negative, which is also why the search stops. Paths are at most twenty long here, and the number of calls is the number of multisets with sum up to the target; for candidates two to thirty-one and target twenty that's 627 calls. I'd test a target smaller than every candidate, unsorted input, and a combination that uses one candidate many times."</p>`,
  followups: [
    { q: "How would you only count the combinations?", a: "With dynamic programming over amounts, as in Coin Change II: ways[0] = 1, and for each candidate c, for each amount a from c to the target, ways[a] += ways[a − c]. Putting candidates in the outer loop counts each multiset once. O(n · target) time, without listing anything." },
    { q: "What if each candidate may be used only once, and candidates can repeat?", a: "That is Combination Sum II: recurse with i + 1 instead of i, and skip c[i] when i > start and c[i] == c[i − 1], so that equal candidates are not tried twice at the same depth. Sorting then serves both the skip rule and the early break." }
  ],
  insight: {
    trigger: "List every combination (multiset) of numbers that hits a target sum, with repeated use allowed.",
    technique: "Sort, then backtrack with a start index and the remaining sum: recurse with i to allow reuse, and break when a candidate exceeds the remainder.",
    invariant: "Choices are in non-decreasing index order, and the remaining sum never goes below zero.",
    trap: "Recursing with i + 1 (no reuse) or 0 (duplicate orders); breaking without sorting; no stop when the sum overshoots."
  },
  related: ["P0040", "P0216", "P0377", "P0090"]
};
