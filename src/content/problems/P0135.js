export default {
  id: "P0135",
  source: "LeetCode 135",
  site: "leetcode",
  num: 135,
  title: "Candy",
  url: "https://leetcode.com/problems/candy/",
  difficulty: "Hard",
  tier: 2,
  minutes: 30,
  patterns: ["greedy"],
  module: "m21",

  contract: `<p>Children stand in a line, and <code>ratings[i]</code> is child i's rating. Hand out candies so that every child gets at least one, and every child whose rating is strictly higher than a neighbour's gets strictly more candies than that neighbour. Return the smallest total number of candies that satisfies both rules.</p>`,
  clarify: [
    { q: "What about two neighbours with equal ratings?", a: "There is no rule between them: either may get more, fewer or the same. Only a strictly higher rating creates a constraint." },
    { q: "Does a rule apply only to adjacent children?", a: "Yes. Each child is compared with the child immediately to the left and to the right, never with children further away." },
    { q: "Is the line circular?", a: "No. The first and last children have one neighbour each." },
    { q: "Can the total overflow?", a: "No. A child never needs more than n candies, and the worst case, strictly rising or falling ratings, totals n(n + 1)/2 = 200 010 000 for n = 2·10⁴, inside the int range." }
  ],
  constraints: `<p>1 ≤ n = <code>ratings.length</code> ≤ 2·10⁴ · 0 ≤ <code>ratings[i]</code> ≤ 2·10⁴</p>`,
  target: `<p>Raising children one at a time until no rule is broken is correct but can need about n sweeps of n children, 4·10⁸ steps. Two linear passes do it in O(n), about 4·10⁴ steps. An O(1)-space variant exists, but the two-pass version is the one to explain.</p>`,
  handExample: {
    input: "ratings = [1, 2, 3, 2, 1, 2]",
    answer: "11",
    accept: ["11", "eleven"],
    explain: `<p>The rise 1, 2, 3 needs at least 1, 2, 3 candies, and the fall 3, 2, 1 that follows needs at least 3, 2, 1, so the child rated 3 needs 3 from both sides. The last child rates above the child before them and gets 2. In all: 1 + 2 + 3 + 2 + 1 + 2 = 11.</p>`
  },
  six: {
    contract: "At least one candy each; a child rated strictly higher than a neighbour gets strictly more than that neighbour; minimise the total.",
    constraints: "n ≤ 2·10⁴, total ≤ about 2·10⁸ (an int): O(n).",
    example: "[1, 2, 3, 2, 1, 2] → 11 (candies 1, 2, 3, 2, 1, 2).",
    brute: "Start everyone at 1 and keep raising a child who breaks a rule to one more than the neighbour, until nothing changes: O(n²) sweeps in the worst case.",
    bottleneck: "Each child has two separate requirements, one from the rising run on its left and one from the falling run on its right; each can be computed in one pass, and the child needs the larger.",
    invariant: "After both passes, candies[i] = max(length of the rising run ending at i, length of the falling run starting at i). It breaks with only one pass, or if the second pass overwrites instead of taking the maximum."
  },
  hints: {
    h1: `<p>Look at the two rules separately. If only the left neighbour mattered, how would you hand out candies in one pass? Now do the same for the right neighbour only.</p>`,
    h2: `<p>From the left rule alone, a child needs at least the length of the rising run that ends at them. From the right rule alone, at least the length of the falling run that starts at them. Every valid answer must give each child at least the larger of the two.</p>`,
    idea: `<p>Fill <code>candies</code> with 1. Left to right: if <code>ratings[i] &gt; ratings[i − 1]</code>, set <code>candies[i] = candies[i − 1] + 1</code>. Right to left: if <code>ratings[i] &gt; ratings[i + 1]</code>, set <code>candies[i] = max(candies[i], candies[i + 1] + 1)</code>. Return the sum.</p>`
  },
  steps: [
    { label: "Give everyone the minimum", html: `<p>Create <code>candies</code> and <code>Arrays.fill(candies, 1)</code>: the first rule.</p>` },
    { label: "Satisfy the left neighbours", html: `<p>Walk left to right. Whenever a child rates higher than the child on their left, give them one more than that child. After this pass each child holds the length of the rising run that ends at them.</p>` },
    { label: "Satisfy the right neighbours without breaking the left", html: `<p>Walk right to left. Whenever a child rates higher than the child on their right, they need at least one more than that child, but they may already need more because of a long rise on their left. Take <code>Math.max(candies[i], candies[i + 1] + 1)</code>, never a plain overwrite.</p>` },
    { label: "Add them up", html: `<p>Sum the array. The largest total, for strictly monotone ratings, is about 2·10⁸, so an <code>int</code> is enough.</p>` }
  ],
  correctness: `<p><b>Two lower bounds.</b> Let L(i) be the length of the strictly rising run of ratings that ends at child i (L(i) = 1 if <code>ratings[i − 1] ≥ ratings[i]</code> or i = 0), and R(i) the length of the strictly falling run that starts at child i. In any valid assignment c, c(i) ≥ L(i): along a rising run each child needs at least one more than the previous child, starting from at least 1. In the same way c(i) ≥ R(i). So every valid assignment gives every child at least max(L(i), R(i)).</p>
<p><b>The passes compute exactly that.</b> The left pass sets <code>candies[i]</code> = L(i), by induction from left to right. In the right pass, when child i rates above child i + 1, L(i + 1) = 1, so child i + 1 already holds max(L(i + 1), R(i + 1)) = R(i + 1), and child i gets max(L(i), R(i + 1) + 1) = max(L(i), R(i)). Otherwise R(i) = 1 and the value stays L(i) = max(L(i), R(i)).</p>
<p><b>Greedy stays ahead, child by child.</b> The result is valid: if child i rates above child i − 1, then R(i − 1) = 1, so child i − 1 holds L(i − 1) &lt; L(i) ≤ <code>candies[i]</code>; the right neighbour is symmetric. And by the lower bounds, every valid assignment gives every child at least as many candies as the greedy does. A valid assignment that is pointwise smallest has the smallest total, so the sum is the minimum.</p>`,
  complexity: `<p><b>Time.</b> <code>Arrays.fill</code>, two passes and the sum are each O(n), about 4·10⁴ comparisons in all for n = 2·10⁴.</p>
<p><b>Space.</b> O(n) for the <code>candies</code> array. Counting the lengths of rising and falling slopes on the fly brings this down to O(1), at the cost of trickier code at each peak.</p>`,
  traceNote: `<p>Watch index 2, the child rated 5. The left pass gives them 3 (a rise of length 3), and the right pass then raises them to 5, because the fall 5, 4, 3, 2, 1 to their right has length 5. Taking the maximum keeps both rules.</p>`,
  wrong: [
    {
      id: "w1", label: "Giving candies in one pass from the left", defect: "greedy",
      find: "        // Right pass invariant: candies[i..n-1] = max(rise ending at the child, fall starting at the child).\n        for (int i = n - 2; i >= 0; i--) {\n            if (ratings[i] > ratings[i + 1]) candies[i] = Math.max(candies[i], candies[i + 1] + 1);\n        }\n",
      replace: "",
      why: `<p>"One more than the left neighbour when rated higher, otherwise one" looks complete, because every pair of neighbours is looked at once. But it only enforces the rule in one direction. For [2, 1], the first child is rated higher than the second and must get more, yet both get 1. A falling run is only visible when walking from its low end, which is why the second pass goes from right to left.</p>`,
      test: { a: [[2, 1]], e: 3 }, stress: true
    },
    {
      id: "w2", label: "Overwriting in the second pass", defect: "invariant",
      find: "candies[i] = Math.max(candies[i], candies[i + 1] + 1);",
      replace: "candies[i] = candies[i + 1] + 1;",
      why: `<p>The right pass must not undo the left pass. For [1, 2, 3, 1], the left pass gives the child rated 3 three candies; the right pass sees that they rate above the last child and overwrites the 3 with 1 + 1 = 2, so they now get the same as the child rated 2 on their left. Each child needs the <i>larger</i> of the two requirements, so the update is a maximum.</p>`,
      test: { a: [[1, 2, 3, 1]], e: 7 }
    },
    {
      id: "w3", label: "Giving equal ratings equal candies", defect: "contract",
      find: "if (ratings[i] > ratings[i - 1]) candies[i] = candies[i - 1] + 1;",
      replace: "if (ratings[i] > ratings[i - 1]) candies[i] = candies[i - 1] + 1;\n            else if (ratings[i] == ratings[i - 1]) candies[i] = candies[i - 1];   // equal ratings, equal candies",
      why: `<p>Fairness suggests that equal ratings deserve equal candies, but the rules say nothing about equal neighbours. For [1, 2, 2], the third child may get 1, since they are not rated higher than anyone next to them, so the minimum is 1 + 2 + 1 = 4; this version hands out 5. Read the comparison in the statement literally: only "strictly higher" creates a constraint.</p>`,
      test: { a: [[1, 2, 2]], e: 4 }
    }
  ],
  variations: [
    `<p><b>O(1) extra space:</b> walk once, counting the length of the current rise and the current fall. A fall of length k costs 1 + 2 + … + k, and the peak gets the larger of its rise and its fall, which needs care when a fall becomes longer than the rise before it.</p>`,
    `<p><b>Trapping Rain Water (LeetCode 42):</b> the same two-pass shape: each position's answer depends on a value computed from the left and one computed from the right, combined with a maximum or minimum.</p>`,
    `<p><b>Product of Array Except Self (LeetCode 238):</b> another left pass and right pass combined per index, there by multiplication.</p>`,
    `<p><b>Children in a circle:</b> there is no first child to start the passes from. Start at a child whose rating is no higher than either neighbour; they can always get 1, and the circle unrolls into a line from there.</p>`
  ],
  explain: `<p>"I split the problem into its two rules. If only the left neighbour mattered, one pass from the left would do: one more than the left child when rated higher, otherwise one. That gives each child the length of the rising run that ends at them. The right neighbour gives the mirror requirement, the length of the falling run that starts at them, which I get with a pass from the right. Every valid answer must give each child at least the larger of the two, and giving exactly that is valid, so it's the minimum. In code, I fill the array with ones, do the left pass, then the right pass with a max, so the second pass never undoes the first, and add everything up. Equal ratings don't create any rule. It's O(n) time and O(n) space, and the total fits in an int. I'd test a single child, a falling pair, a long rise into a short fall, and equal neighbours."</p>`,
  followups: [
    { q: "Why does the second pass take the maximum instead of setting the value?", a: "The left pass may already have given the child more than the right side needs, after a long rise. Overwriting with the right side's value would break the left rule, so the child keeps the larger requirement." },
    { q: "Can you do it without the array?", a: "Yes, in one pass counting the current rising and falling slope lengths: a slope of length k contributes 1 + 2 + … + k, and at each peak you count the longer of the two slopes once. Same O(n) time, O(1) space." }
  ],
  insight: {
    trigger: "Each element must beat its lower-rated neighbours on both sides, and the total must be as small as possible.",
    technique: "Two passes: left to right for the left rule, right to left for the right rule, keeping the maximum of the two.",
    invariant: "After both passes, candies[i] = max(rise ending at i, fall starting at i), the least any valid assignment can give that child.",
    trap: "One pass only, overwriting in the second pass instead of taking the maximum, and inventing a rule for equal ratings."
  },
  related: ["P0042", "P0238"]
};
