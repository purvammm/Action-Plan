export default {
  id: "P0486",
  source: "LeetCode 486",
  site: "leetcode",
  num: 486,
  title: "Predict the Winner",
  url: "https://leetcode.com/problems/predict-the-winner/",
  difficulty: "Medium",
  tier: 3,
  minutes: 25,
  patterns: ["dp-interval"],
  module: "m23",

  contract: `<p>An array of non-negative integers lies on the table. Two players take turns, player 1 first; on each turn the player to move takes the number at either end of what is left and adds it to their score, until nothing is left. Both play as well as possible. Return <code>true</code> when player 1 finishes with at least as many points as player 2; a tie counts as a win for player 1.</p>`,
  clarify: [
    { q: "What does \"play as well as possible\" mean?", a: "Each player maximises their own final score, knowing the other does the same. The total is fixed, so that is the same as maximising their lead over the other player." },
    { q: "Does a tie count as a win for player 1?", a: "Yes. Player 1 wins when the two scores are equal, so the test is \"lead ≥ 0\", not \"&gt; 0\"." },
    { q: "Can a player take a number from the middle, or pass?", a: "No. Every turn takes exactly one number, from the left end or the right end." },
    { q: "Can the scores overflow an int?", a: "No. At most 20 numbers of at most 10⁷ give a total of 2·10⁸." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 20 · 0 ≤ <code>nums[i]</code> ≤ 10⁷</p>`,
  target: `<p>With n ≤ 20 the full game tree, about 2ⁿ ≈ 10⁶ move sequences, would still pass, so speed is not the issue here. But a position is only the interval of numbers that is left, and there are n(n + 1)/2 = 210 intervals, so an O(n²) interval DP solves it, and it still works when the same game comes with n = 3000 and the tree is hopeless.</p>`,
  handExample: {
    input: "nums = [1, 3, 1, 0]",
    answer: "true",
    accept: ["true", "yes"],
    explain: `<p>Taking the 1 on the left looks natural, but it uncovers the 3: player 2 takes it and wins 3 to 2. Player 1 should take the 0. Then [1, 3, 1] is left, and whichever 1 player 2 takes, the 3 becomes an end for player 1, who wins 3 to 2.</p>`
  },
  six: {
    contract: "Two players alternately take a number from either end, both optimally; true if player 1 ends with at least player 2's score.",
    constraints: "n ≤ 20, values ≤ 10⁷ (total ≤ 2·10⁸, an int): an O(n²) interval DP, at most 210 cells.",
    example: "[1, 3, 1, 0] → true: take the 0 first, so the 3 falls to player 1.",
    brute: "Search the whole game tree with minimax, trying both ends at every move: 2ⁿ sequences.",
    bottleneck: "A position is only the remaining interval nums[i..j]; the tree reaches the same interval by many move orders.",
    invariant: "diff[i][j] = max(nums[i] − diff[i + 1][j], nums[j] − diff[i][j − 1]) is the mover's best lead on nums[i..j]; player 1 wins when diff[0][n − 1] ≥ 0. It breaks if the opponent's lead is added instead of subtracted."
  },
  hints: {
    h1: `<p>After any number of moves, what is left is a contiguous piece of the array, and it is someone's turn. Is the piece all you need to know to play perfectly from there?</p>`,
    h2: `<p>Describe a position by one number: the largest lead the player <i>about to move</i> can force there, their future points minus the opponent's. If that player takes <code>nums[i]</code>, the opponent becomes the player to move on the piece i + 1..j.</p>`,
    idea: `<p><code>diff[i][i] = nums[i]</code>, and <code>diff[i][j] = max(nums[i] − diff[i + 1][j], nums[j] − diff[i][j − 1])</code>, with i running down from n − 1 and j upwards. Return <code>diff[0][n − 1] &gt;= 0</code>.</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>diff[i][j] is the largest lead, own points minus the opponent's, that the player about to move can force when only <code>nums[i..j]</code> is left. Storing the lead from the mover's point of view means one number per interval is enough, with no "whose turn is it" flag.</p>` },
    { label: "The transition", html: `<p>The mover takes an end. Taking the left end gains <code>nums[i]</code>; then the opponent moves on <code>nums[i + 1..j]</code> and can force a lead of diff[i + 1][j] over us, so our lead is <code>nums[i] − diff[i + 1][j]</code>. The right end gives <code>nums[j] − diff[i][j − 1]</code>. The mover takes the better: <code>diff[i][j] = Math.max(...)</code>. The minus sign is the opponent's turn.</p>` },
    { label: "The base cases", html: `<p>With one number left, the mover takes it and the game ends: <code>diff[i][i] = nums[i]</code>.</p>` },
    { label: "The evaluation order", html: `<p>diff[i][j] reads the row below (diff[i + 1][j]) and the cell to its left (diff[i][j − 1]), both shorter intervals. So i runs from n − 1 down to 0, and j from i + 1 up to n − 1, the same order as in Longest Palindromic Subsequence.</p>` },
    { label: "Where the answer is", html: `<p>Player 1 moves first on the whole array, so their best lead is diff[0][n − 1], and they win exactly when it is at least 0, because a tie counts for them.</p>` },
    { label: "Reduce the space", html: `<p>Row i reads only row i + 1 and itself, so one array works: for i from n − 1 down, set <code>d[i] = nums[i]</code>, then for j upwards <code>d[j] = Math.max(nums[i] − d[j], nums[j] − d[j − 1])</code>. When <code>d[j]</code> is read it still holds row i + 1, and <code>d[j − 1]</code> already holds row i. O(n) space.</p>` }
  ],
  correctness: `<p><b>Leads are enough.</b> The numbers that remain add up to a fixed sum S. If a player can force their future points to be x, the opponent gets S − x, so maximising one's own points is the same as maximising the lead 2x − S. Both players optimise the same kind of quantity, from opposite sides.</p>
<p><b>Induction on the length of the interval.</b> With one number left, the mover takes it and leads by <code>nums[i]</code>. For a longer interval, suppose diff is right for every shorter one. If the mover takes <code>nums[i]</code>, the opponent moves next on i + 1..j and, playing optimally, can force a lead of exactly diff[i + 1][j], no more, and the mover cannot prevent it. So the mover's lead after that choice is <code>nums[i] − diff[i + 1][j]</code>. The right end is symmetric. The mover chooses the better end, which is the recurrence.</p>
<p><b>The answer.</b> Player 1's best lead from the start is diff[0][n − 1], and player 1 wins, ties included, exactly when it is at least 0.</p>
<p><b>A useful fact for even n.</b> When n is even, colour the positions alternately. Player 1 can always take an end of the colour with the larger sum, and then player 2 must take the other colour, so player 1 never loses. The DP agrees, and it needs no such trick for odd n.</p>`,
  complexity: `<p><b>Time.</b> n(n + 1)/2 cells, at most 210, each with two subtractions and one <code>Math.max</code>: O(n²).</p>
<p><b>Space.</b> The <code>int[n][n]</code> table, at most 400 ints; one row gives O(n). The plain minimax recursion makes about 2ⁿ calls, roughly a million for n = 20: fast enough here, but doubling with every extra number.</p>`,
  traceNote: `<p>Each row is one interval, from the mover's point of view, shortest at the right end first. "Take left" and "take right" show the two leads the mover can choose between. On the whole array, taking the 1 on the left leads to a negative lead, while taking the 0 on the right gives a positive one, which is the plan from the hand example.</p>`,
  wrong: [
    {
      id: "w1", label: "Simulating two greedy players", defect: "greedy",
      code: "class Solution {\n    public boolean predictTheWinner(int[] nums) {\n        int lo = 0, hi = nums.length - 1, turn = 0;\n        int[] score = new int[2];\n        while (lo <= hi) {                                    // each player takes the larger end\n            if (nums[lo] >= nums[hi]) score[turn] += nums[lo++];\n            else score[turn] += nums[hi--];\n            turn ^= 1;\n        }\n        return score[0] >= score[1];\n    }\n}\n",
      why: `<p>Taking the larger end ignores what it uncovers. For [1, 3, 1, 0] player 1 takes the left 1, which hands the 3 to player 2, and this version reports a loss, while taking the 0 wins. The simulation is wrong the other way too: for [2, 4, 55, 6, 8] it lets player 2 play badly and reports a win that optimal play denies. Optimal play means looking at the opponent's best reply, which is what diff[i + 1][j] is.</p>`,
      test: { a: [[1, 3, 1, 0]], e: true }, stress: true
    },
    {
      id: "w2", label: "Adding the opponent's lead instead of subtracting it", defect: "invariant",
      find: "                diff[i][j] = Math.max(nums[i] - diff[i + 1][j],     // take the left end; the opponent then leads by diff[i + 1][j]\n                                      nums[j] - diff[i][j - 1]);    // take the right end",
      replace: "                diff[i][j] = Math.max(nums[i] + diff[i + 1][j],     // treats the rest as ours too\n                                      nums[j] + diff[i][j - 1]);",
      why: `<p>diff[i + 1][j] is the lead of the <i>opponent</i>, who moves next on the smaller piece, so it must count against the mover. With a plus sign every cell becomes the sum of its numbers, as if one player took everything, and the answer is always <code>true</code>. For [2, 7, 3] this version answers true, but player 2 always gets the 7. Say whose point of view each cell stores before writing the sign.</p>`,
      test: { a: [[2, 7, 3]], e: false }
    },
    {
      id: "w3", label: "Treating a tie as a loss", defect: "contract",
      find: "return diff[0][n - 1] >= 0;",
      replace: "return diff[0][n - 1] > 0;",
      why: `<p>The statement gives ties to player 1, so the test is "lead at least 0". With <code>&gt;</code>, [1, 1] (one point each) returns false. Ties are common in this game, for example whenever all numbers are equal and n is even.</p>`,
      test: { a: [[1, 1]], e: true }
    }
  ],
  variations: [
    `<p><b>Stone Game (LeetCode 877):</b> an even number of piles with an odd total, so there are no ties, and by the colouring argument the first player always wins; the same diff table proves it without the trick.</p>`,
    `<p><b>Deque (AtCoder DP Contest L):</b> the same game with n up to 3000 and values up to 10⁹, printing the final difference: the same table, with <code>long</code> cells and about 4.5·10⁶ of them, or one row of n longs.</p>`,
    `<p><b>Taking from one end only, 1 to 3 numbers at a time:</b> the state shrinks to a suffix, diff[i] = max over k = 1..3 of (the sum of the next k) − diff[i + k]. The same "mover's lead" idea turns a two-player game into a one-dimensional DP.</p>`,
    `<p><b>Games over sets:</b> when a move can take any remaining item, as in Can I Win (LeetCode 464), the position is the set of items left, so the state becomes a bitmask with memoisation, and the mover's best result is again computed from the opponent's best reply.</p>`
  ],
  explain: `<p>"After any number of moves, what's left is a contiguous piece of the array, so that's my state. I store one number per piece: diff of i, j, the best lead the player about to move can force on nums from i to j. If they take the left end, they gain nums of i, and then the opponent is the one to move on i plus one to j, with a lead of diff of i plus one, j against us, so my lead is nums of i minus that; the right end is symmetric, and I take the max. The base case is one number, where the lead is that number. Each cell reads shorter intervals, so i goes down from the end and j goes up. Player 1 wins if diff of zero, n minus one is at least zero, because ties count. That's O(n squared) time, two hundred cells, and one row is enough for space. Greedy fails: on one, three, one, zero you must take the zero. I'd test one number, a tie, and an odd-length case that player 1 loses."</p>`,
  followups: [
    { q: "How would you also tell player 1 which end to take?", a: "At the current interval compare the two options of the recurrence, nums[i] − diff[i + 1][j] and nums[j] − diff[i][j − 1], and take the end with the larger one. Keeping the table lets you answer this at every turn of the game." },
    { q: "What changes if n is 3000 and the values reach 10⁹?", a: "The algorithm stays O(n²), about 4.5·10⁶ cells, but sums reach 3·10¹², so the cells must be long. A full long table is about 72 MB, so one row of 3000 longs is the safer choice." }
  ],
  insight: {
    trigger: "Two players alternately take from the ends of a row, and both play optimally.",
    technique: "Interval DP over the remaining row that stores the mover's best lead: diff[i][j] = max(nums[i] − diff[i + 1][j], nums[j] − diff[i][j − 1]).",
    invariant: "diff[i][j] is the lead of whoever moves on nums[i..j], and the opponent's best lead on the smaller piece is subtracted.",
    trap: "Simulating greedy players, adding the opponent's lead, and treating a tie as a loss."
  },
  related: ["P0877", "ATDPL", "P0312", "P1039"]
};
