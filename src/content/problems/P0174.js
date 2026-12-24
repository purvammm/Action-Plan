export default {
  id: "P0174",
  source: "LeetCode 174",
  site: "leetcode",
  num: 174,
  title: "Dungeon Game",
  url: "https://leetcode.com/problems/dungeon-game/",
  difficulty: "Hard",
  tier: 2,
  minutes: 35,
  patterns: ["dp-grid"],
  module: "m22",

  contract: `<p>A knight walks through a grid of rooms with m rows and n columns, from the top-left room to the princess in the bottom-right room, moving one room right or one room down at a time. Each room changes his health by its value as soon as he enters it: a negative value is damage, a positive value heals him, and 0 does nothing. The first and the last room count too. If his health is ever 0 or less, he dies. Return the smallest starting health, a positive integer, with which some path gets him to the princess alive.</p>`,
  clarify: [
    { q: "Does the first room already change his health?", a: "Yes. He enters the top-left room with his starting health, and its value applies at once, exactly like every other room, including the princess's room." },
    { q: "Is a health of exactly 0 survivable?", a: "No. Health must be at least 1 after every room, so even a dungeon of one empty room needs a starting health of 1." },
    { q: "Is there a limit on how high health can go?", a: "No. A room with a large positive value can raise it as much as it likes, but it only helps for the rooms after it." },
    { q: "Can the answer overflow an int?", a: "No. A path has at most 399 rooms, each costing at most 1000, so the answer is at most 399 · 1000 + 1 = 399 001." }
  ],
  constraints: `<p>1 ≤ m, n ≤ 200 · −1000 ≤ <code>dungeon[i][j]</code> ≤ 1000</p>`,
  target: `<p>There are C(m + n − 2, m − 1) paths, about 2.6·10¹¹⁸ for 200 × 200, so trying them is hopeless. There are only m·n ≤ 4·10⁴ rooms, and the health needed from a room onwards depends only on that room, so one value per room, each computed in O(1), gives O(m·n). The values stay below 4·10⁵, so ints are enough.</p>`,
  handExample: {
    input: "dungeon = [[-3, 5], [-10, 1]]",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>Right, then down: starting with 4 he has 1 after the first room, 6 after the 5 and 7 with the princess. Starting with 3 he dies in the first room, whichever way he goes. Down first would need 14, because of the −10.</p>`
  },
  six: {
    contract: "Least starting health so that some right/down path from the top-left to the bottom-right room keeps health at least 1 after every room, both ends included.",
    constraints: "m, n ≤ 200, rooms −1000..1000: an O(m·n) DP; the answer is at most 399 001, an int.",
    example: "[[−3, 5], [−10, 1]] → 4 (right, then down).",
    brute: "Every path, tracking its lowest running total s: it needs 1 − s (at least 1). C(m + n − 2, m − 1) paths.",
    bottleneck: "Paths share their endings, and the health needed from a room to the princess does not depend on how he reached the room. Forwards, two numbers matter (the health needed so far and the health left), and no single one decides.",
    invariant: "need(r, c) = max(1, min(need below, need right) − dungeon[r][c]), filled from the princess backwards. It breaks forwards (the best path so far is not the best start for the rest) and without the max with 1."
  },
  hints: {
    h1: `<p>Start where the walk ends. What must his health be when he enters the princess's room? Then step back one room and ask the same question.</p>`,
    h2: `<p>Let need(r, c) be the least health with which he can enter room (r, c) and still reach the princess alive. It depends only on the rooms after (r, c), not on the path before it. How does it follow from need of the room below and need of the room to the right?</p>`,
    idea: `<p><code>need(r, c) = max(1, min(need(r + 1, c), need(r, c + 1)) − dungeon[r][c])</code>, and in the princess's room <code>max(1, 1 − dungeon[m − 1][n − 1])</code>. Fill from the bottom-right corner, rows upwards and each row from right to left, in one <code>int[n]</code>. The answer is need(0, 0).</p>`
  },
  steps: [
    { label: "See why forwards does not work", html: `<p>Going forwards, the best way into a room would need two numbers: the starting health the path needed so far and the health it has left. They pull in different directions. In [[0, −1, 2], [0, 0, −2]] the bottom path never dips until the end, while the top path dips to −1 early but picks up the 2. A forward DP that keeps the path needing less so far chooses the bottom one and needs 3; the top path needs only 2, because its 2 pays for the last room. The future is what decides, so the state should look at the future.</p>` },
    { label: "The state, in words", html: `<p>need(r, c) is the least health the knight must have when he steps into room (r, c) so that he can still reach the princess alive. It depends only on the rooms from (r, c) to the end, so it is the same whichever path brought him there, and more health never hurts: if h is enough, so is anything above h.</p>` },
    { label: "The transition", html: `<p>After room (r, c) he moves down or right, and he must arrive there with at least that room's need, so on leaving (r, c) he needs <code>after = min(need(r + 1, c), need(r, c + 1))</code>. On entering with h he leaves with h + <code>dungeon[r][c]</code>, so h must be at least <code>after − dungeon[r][c]</code>, and he must be alive on entering, so h ≥ 1: <code>need(r, c) = max(1, after − dungeon[r][c])</code>.</p>` },
    { label: "The base cases", html: `<p>In the princess's room he must leave alive: after = 1, so need = max(1, 1 − <code>dungeon[m − 1][n − 1]</code>). The bottom row can only go right and the right column only down, so there <code>after</code> is the one neighbour that exists.</p>` },
    { label: "The evaluation order and where the answer is", html: `<p>need(r, c) reads the room below and the room to the right, so start in the bottom-right corner: rows from the bottom up, each row from right to left. The answer is need(0, 0), the health at the very start.</p>` },
    { label: "Reduce the space to one row", html: `<p>Keep one <code>int[] need</code> of length n. Before <code>need[c]</code> is overwritten it still holds the room below, (r + 1, c), and <code>need[c + 1]</code> already holds the room to the right in the current row. Going right to left is what makes the right neighbour new and the lower one old: the mirror image of Minimum Path Sum.</p>` }
  ],
  correctness: `<p><b>Monotonicity.</b> If health h on entering a room is enough to reach the princess, so is any h′ &gt; h: the same path keeps every running value h′ − h higher. So the set of starting values that work from a room is "need(r, c) and everything above", and one number describes it.</p>
<p><b>Claim.</b> need(r, c), as computed, is the least h ≥ 1 with which he can enter (r, c) and finish alive. Induction over the rooms in the order the loops visit them, from the bottom-right corner.</p>
<p><b>Base.</b> Entering the princess's room with h, he ends with h + d, which must be at least 1, and h itself must be at least 1. The least such h is max(1, 1 − d).</p>
<p><b>Step.</b> For any other room, entering with h leaves him with h + d. He can finish exactly when some next room X (below or to the right, if it exists) accepts that health, which by the hypothesis and monotonicity means h + d ≥ need(X); every need(X) is at least 1, so this also keeps him alive in room (r, c). So h works exactly when h + d ≥ min over X of need(X), and the least h ≥ 1 is max(1, min − d). Both values the loop reads are final when it reads them: the room below belongs to the previous row, and the room to the right was computed just before.</p>
<p><b>Why no forward state of one number works.</b> The best path into a room by "health needed so far" can arrive with less health than another path, and the rooms ahead can make that matter, as [[0, −1, 2], [0, 0, −2]] shows. Backwards, the rooms ahead are fixed for every path that reaches (r, c), so their requirement is one number.</p>`,
  complexity: `<p><b>Time.</b> Each of the m·n rooms does one <code>Math.min</code>, one subtraction and one <code>Math.max</code>: O(m·n), at most 4·10⁴ rooms. The plain recursion repeats the work for every path into a room, so it grows with the number of paths.</p>
<p><b>Space.</b> One <code>int[n]</code>: O(n), at most 800 bytes. A full table, O(m·n), is needed only to print the path.</p>
<p><b>An alternative.</b> Binary search on the starting health over 1..399 001 with a forward check, keeping the most health he can have in each room for a fixed start, is O(m·n log 399 001), about 19 passes: slower, but it shows why fixing the start makes forwards work again.</p>`,
  traceNote: `<p>The rows run backwards, from the princess's room at (1, 2); in the bottom row the entries left of c are not computed yet and still show 0. At (0, 2) the 2 turns the 3 needed afterwards into 1: that is where the top path gains its advantage. Then (0, 1) needs 1 + 1 = 2, and (0, 0) takes the room to its right (need 2) over the room below (need 3).</p>`,
  wrong: [
    {
      id: "w1", label: "A forward DP that keeps the path needing less so far", defect: "wrong-technique",
      code: "class Solution {\n    public int calculateMinimumHP(int[][] dungeon) {\n        int m = dungeon.length, n = dungeon[0].length;\n        int[][] sum = new int[m][n];                       // the running total of the path kept into (r, c)\n        int[][] low = new int[m][n];                       // the lowest running total on that path\n        for (int r = 0; r < m; r++) {\n            for (int c = 0; c < n; c++) {\n                if (r == 0 && c == 0) {\n                    sum[0][0] = low[0][0] = dungeon[0][0];\n                    continue;\n                }\n                // keep the neighbour whose path needed less health so far (the higher lowest point),\n                // and on a tie the one with more health left\n                boolean fromAbove = c == 0 || (r > 0 && (low[r - 1][c] > low[r][c - 1]\n                        || (low[r - 1][c] == low[r][c - 1] && sum[r - 1][c] >= sum[r][c - 1])));\n                int pr = fromAbove ? r - 1 : r, pc = fromAbove ? c : c - 1;\n                sum[r][c] = sum[pr][pc] + dungeon[r][c];\n                low[r][c] = Math.min(low[pr][pc], sum[r][c]);\n            }\n        }\n        return Math.max(1, 1 - low[m - 1][n - 1]);\n    }\n}\n",
      why: `<p>This is Minimum Path Sum turned around: keep, for every room, the best path into it. But "best" needs two numbers here, the lowest point so far and the health left, and the choice made on the first can be wrong for the rest. In [[0, −1, 2], [0, 0, −2]], at room (1, 2) the path from the left never dipped (lowest 0) and the path from above dipped to −1, so the version keeps the left one. It has 0 left for the final −2 and needs 3; the path from above has 1 left and needs only 2. Backwards, the requirement of the rooms ahead is a single number, which is why the DP must start at the princess.</p>`,
      test: { a: [[[0, -1, 2], [0, 0, -2]]], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Clamping at 1 only at the end", defect: "invariant",
      code: "class Solution {\n    public int calculateMinimumHP(int[][] dungeon) {\n        int m = dungeon.length, n = dungeon[0].length;\n        int[] need = new int[n];\n        for (int r = m - 1; r >= 0; r--) {\n            for (int c = n - 1; c >= 0; c--) {\n                int after;\n                if (r == m - 1 && c == n - 1) after = 1;\n                else if (r == m - 1) after = need[c + 1];\n                else if (c == n - 1) after = need[c];\n                else after = Math.min(need[c], need[c + 1]);\n                need[c] = after - dungeon[r][c];                  // may drop to 0 or below after a potion\n            }\n        }\n        return Math.max(1, need[0]);                              // the start needs at least 1\n    }\n}\n",
      why: `<p>Without <code>max(1, ·)</code> in every room, a potion makes the requirement before it negative, and that negative value is then spent on the rooms before the potion, as if health could be borrowed from the future. For [[−1, 5]] the potion room gets 1 − 5 = −4, the first room −4 + 1 = −3, and the final clamp returns 1. Starting with 1, the knight reaches 0 in the first room and dies; the answer is 2. He must be alive on entering every room, so the clamp belongs inside the loop.</p>`,
      test: { a: [[[-1, 5]]], e: 2 }
    },
    {
      id: "w3", label: "Treating health 0 as alive", defect: "contract",
      find: "                if (r == m - 1 && c == n - 1) after = 1;          // the princess's room: alive means at least 1\n                else if (r == m - 1) after = need[c + 1];         // bottom row: only right\n                else if (c == n - 1) after = need[c];             // right column: only down\n                else after = Math.min(need[c], need[c + 1]);      // the easier of down and right\n                need[c] = Math.max(1, after - dungeon[r][c]);     // never below 1, even before a big potion",
      replace: "                if (r == m - 1 && c == n - 1) after = 0;          // health 0 read as still alive\n                else if (r == m - 1) after = need[c + 1];         // bottom row: only right\n                else if (c == n - 1) after = need[c];             // right column: only down\n                else after = Math.min(need[c], need[c + 1]);      // the easier of down and right\n                need[c] = Math.max(0, after - dungeon[r][c]);     // never below 0",
      why: `<p>The contract says he dies when his health is 0 <i>or less</i>, so "alive" means at least 1, both on leaving the last room and on entering any room. Reading it as "not negative" shifts every value down by one: for [[−3]] this version answers 3, and starting with 3 he ends the room on 0, dead. Restate the boundary in your own words before coding, and test a single room.</p>`,
      test: { a: [[[-3]]], e: 4 }
    },
    {
      id: "w4", label: "Plain recursion from each room", defect: "too-slow",
      code: "class Solution {\n    public int calculateMinimumHP(int[][] dungeon) {\n        return needAt(dungeon, 0, 0);\n    }\n\n    private int needAt(int[][] d, int r, int c) {                  // the least health on entering (r, c)\n        int m = d.length, n = d[0].length;\n        int after;\n        if (r == m - 1 && c == n - 1) after = 1;\n        else if (r == m - 1) after = needAt(d, r, c + 1);\n        else if (c == n - 1) after = needAt(d, r + 1, c);\n        else after = Math.min(needAt(d, r + 1, c), needAt(d, r, c + 1));\n        return Math.max(1, after - d[r][c]);\n    }\n}\n",
      why: `<p>This is the right recurrence, already backwards, so small dungeons pass. But each room's answer is recomputed for every path from the start that reaches it, which for 200 × 200 is astronomically many calls. Memoising need(r, c) in an m × n table, or filling it in order as the reference does, makes each room cost O(1).</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Minimum Path Sum (LeetCode 64):</b> the same grid and moves with a plain sum to minimise. There forwards works, because the cheapest way into a cell is also the best start for everything after it; here the lowest point of the walk matters, not only its total.</p>`,
    `<p><b>Binary search on the answer:</b> fix the starting health h and run forwards, keeping the most health the knight can have in each room (or "dead"); with h fixed, that single number is enough. Because more health never hurts, the smallest working h can be binary searched over 1..399 001, the same idea as Path With Minimum Effort (LeetCode 1631).</p>`,
    `<p><b>Walls:</b> if some rooms cannot be entered (as in Unique Paths II, LeetCode 63), give them an infinite need and let <code>min</code> skip them; a start whose need stays infinite has no path at all.</p>`,
    `<p><b>Four directions:</b> with moves up and left a room can be revisited and the backward order of rooms disappears. If each room's value applies only once, the state would have to remember which rooms were used, which is far harder; with fixed costs and no healing, it becomes a shortest-path problem.</p>`
  ],
  explain: `<p>"My first idea was to run it forwards like Minimum Path Sum, but a path into a room has two things that matter: how much starting health it needed so far, and how much health it has left, and the rooms ahead decide which matters more. So I run it backwards. The state is need of r, c: the least health he must have when he enters that room to still reach the princess. It only depends on the rooms after it. On leaving the room he needs the smaller of need below and need to the right, so need of r, c is that minus the room's value, but never below one, because he has to be alive when he walks in. The base case is the princess's room, where he must leave with at least one. I fill from the bottom-right corner, rows upwards, right to left, in one array, and the answer is need of zero, zero. That's O(m times n) time and O(n) space, and the answer is at most about four hundred thousand. I'd test a single room, a potion right after a demon, and zero, minus one, two over zero, zero, minus two, where the forward choice is wrong."</p>`,
  followups: [
    { q: "Why does the DP have to run backwards?", a: "Forwards, the best path into a room depends on two numbers, the health needed so far and the health left, and the rooms ahead decide which one matters, as [[0, −1, 2], [0, 0, −2]] shows. Backwards, the rooms ahead are the same for every path that reaches the room, and more health never hurts, so one number, the least health that works, describes everything." },
    { q: "How would you print the path the knight should take?", a: "Keep the full m × n table of need values. From (0, 0), repeatedly move to whichever of the room below and the room to the right has the smaller need (only rooms that exist), until you reach the princess. Those are exactly the choices the minimum made." }
  ],
  insight: {
    trigger: "The least starting amount that keeps a running total positive along a right/down path, with gains and losses on the way.",
    technique: "Backward grid DP from the goal: need = max(1, min(need below, need right) − value), filled from the bottom-right corner in one row.",
    invariant: "need(r, c) depends only on the rooms after (r, c); need[c] holds the room below until it is overwritten, and need[c + 1] already holds the room to the right.",
    trap: "A forward DP (the best path so far is not the best start for the rest), clamping only at the end, and reading health 0 as alive."
  },
  related: ["P0064", "P0062", "P1631", "P0063"]
};
