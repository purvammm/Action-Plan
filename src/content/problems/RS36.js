export default {
  id: "RS36",
  source: "Rail Saathi original",
  site: "original",
  title: "Fare War",
  difficulty: "Hard",
  tier: 3,
  minutes: 40,
  patterns: ["dp-interval"],
  module: "m28",

  statement: `<p>At the end of the festival season, Rail Saathi and a rival travel portal share out a row of n unsold ticket bundles. Bundle i is worth v<sub>i</sub> rupees; a negative value means the bundle costs its owner money, for example through refunds that must be honoured. The two operators take turns, Rail Saathi first. On every turn the operator must take one bundle, either the first or the last of those still in the row. When the row is empty, each operator's total is the sum of the values it took.</p>
<p>Rail Saathi wants its total minus the rival's total to be as large as possible, and the rival wants the same difference to be as small as possible. Both play perfectly. Find the difference.</p>
<p><b>Input.</b> The first line holds n. The second line holds v<sub>1</sub>, …, v<sub>n</sub>, the bundles from left to right.</p>
<p><b>Output.</b> One integer: Rail Saathi's total minus the rival's total when both play perfectly.</p>
<p><b>Constraints.</b> 1 ≤ n ≤ 3000 · −10⁹ ≤ v<sub>i</sub> ≤ 10⁹ · time limit 2 seconds</p>
<p><b>Program.</b> A <code>public class Main</code> that reads standard input and writes standard output.</p>`,
  examples: [
    { input: "4\n3 9 1 2", output: "7", explain: `<p>Rail Saathi takes the 2. Whichever end the rival then takes, 3 or 1, Rail Saathi can take the 9 next, and the rival gets the last bundle: 2 + 9 = 11 against 3 + 1 = 4. Taking the larger end, 3, first would hand the 9 to the rival.</p>` },
    { input: "1\n-5", output: "-5", explain: `<p>A turn cannot be skipped, so Rail Saathi must take the only bundle, penalty and all.</p>` },
    { input: "3\n-4 10 -4", output: "-18", explain: `<p>Whichever end Rail Saathi takes, the rival then takes the 10 and Rail Saathi is left with the other −4: −8 against 10.</p>` }
  ],

  contract: `<p><b>Input:</b> n and the values of a row of bundles, possibly negative. <b>Game:</b> two players alternately take a bundle from either end of the row, and every turn must take one; the first player maximises (own total − other's total), the second minimises it. <b>Output:</b> that difference under perfect play.</p>`,
  clarify: [
    { q: "May an operator skip a turn or take from the middle?", a: "No. Every turn takes exactly one bundle, and only the first or the last one in the row." },
    { q: "Does the rival also play perfectly?", a: "Yes. Both operators look ahead to the end of the game; the rival minimises the same difference that Rail Saathi maximises." },
    { q: "Can the answer be negative?", a: "Yes. With an odd number of bundles or with penalties, moving first can be a disadvantage; −4 10 −4 gives −18." },
    { q: "How large can the answer be?", a: "Up to 3000 × 10⁹ = 3·10¹² in absolute value, and the intermediate values are just as large, so every value needs a long." }
  ],
  constraints: `<p>1 ≤ n ≤ 3000 · −10⁹ ≤ v<sub>i</sub> ≤ 10⁹ · 2 seconds</p>`,
  target: `<p>Playing out every sequence of choices is 2ⁿ games, hopeless already for n = 50. But whatever has happened so far, the bundles still in the row always form one block i..j, so there are only n(n + 1)/2 ≈ 4.5·10⁶ different positions, each decided by two choices. A table over all blocks costs O(n²) time, about 4.5·10⁶ steps; a 3000 × 3000 table of <code>long</code> takes 72 MB, or 24 KB with one row reused.</p>`,
  handExample: {
    input: "4\n4 7 2 3",
    answer: "4",
    accept: ["4", "four"],
    explain: `<p>Rail Saathi takes the 3, the smaller end. The rival must then take 4 or 2, and either way Rail Saathi takes the 7 next: 3 + 7 = 10 against 4 + 2 = 6. Taking the larger end, the 4, first would expose the 7, the rival would take it at once, and the difference would be −2.</p>`
  },
  six: {
    contract: "Two players alternately take a bundle from either end of a row, and must take one each turn; print the first player's total minus the second's under perfect play by both. Values can be negative.",
    constraints: "n ≤ 3000 and |v| ≤ 10⁹: O(n²) ≈ 4.5·10⁶ states, all values long (up to 3·10¹²).",
    example: "3 9 1 2 → 7: take the 2, then the 9.",
    brute: "Recurse over every choice: the game tree has 2ⁿ leaves.",
    bottleneck: "The same block i..j is reached by many different move orders. Its value depends only on i and j, so compute each block once, from short blocks to long ones.",
    invariant: "best[i][j] is the most the player to move can win by on bundles i..j; rows are filled from i = n − 1 down, so best[i + 1][j] and best[i][j − 1] are final when best[i][j] is computed. It breaks with greedy choices, int values, or rows filled from the top."
  },
  hints: {
    h1: `<p>After some moves, what do the remaining bundles always look like? How many different situations can the game be in?</p>`,
    h2: `<p>The remaining bundles are always one block i..j. Describe a block by one number: how much more the player who is about to move can get than the other player from that block. If the mover takes bundle i, what does the other player's number for the block i + 1..j mean for the mover?</p>`,
    idea: `<p><code>best[i][j] = max(v[i] − best[i + 1][j], v[j] − best[i][j − 1])</code>, with <code>best[i][i] = v[i]</code>: after taking an end, the mover's lead is that bundle minus the opponent's lead on the rest. Fill a <code>long[][]</code> with i from n − 1 down to 0 and j from i + 1 up; the answer is <code>best[0][n − 1]</code>.</p>`
  },
  steps: [
    { label: "Choose the state", html: `<p>The bundles left always form one block i..j. Let <code>best[i][j]</code> be the largest possible lead, own total minus the other's, for the player about to move on that block. It describes the block for whoever moves, which is what makes one table enough for both players.</p>` },
    { label: "Write the two choices", html: `<p>Taking bundle i gains <code>v[i]</code>, and then the opponent moves on i + 1..j, where the opponent's lead is <code>best[i + 1][j]</code>; the mover's lead is therefore <code>v[i] − best[i + 1][j]</code>. Taking bundle j gives <code>v[j] − best[i][j − 1]</code>. The mover picks the larger. A block of one bundle gives <code>best[i][i] = v[i]</code>.</p>` },
    { label: "Fill in a safe order", html: `<p>Both choices read a shorter block: one row further down, or one column further left in the same row. Filling rows from i = n − 1 up to 0, and each row from j = i + 1 to n − 1, makes both entries final when they are read.</p>` },
    { label: "Use long, and print the full row's value", html: `<p>Leads reach 3·10¹² and intermediate values are as large, so the table holds <code>long</code>. Read the input with <code>BufferedReader</code> and print <code>best[0][n − 1]</code>.</p>` }
  ],
  correctness: `<p><b>Claim.</b> For every block i..j, <code>best[i][j]</code> is the lead (mover's total minus the other's, counting only bundles i..j) that the player to move can guarantee, and the most they can get when the other player also plays perfectly. Proof by induction on the length of the block.</p>
<p><b>Base.</b> One bundle: the mover must take it, so the lead is v<sub>i</sub>.</p>
<p><b>Step.</b> On a longer block the mover has exactly two moves. After taking bundle i, the other player becomes the mover on i + 1..j, and by induction the best lead they can force there is <code>best[i + 1][j]</code>; the first player's lead is then v<sub>i</sub> minus that, since every bundle of i + 1..j goes to one of the two. Likewise for bundle j. A perfect player chooses the better of the two, and the opponent's perfect reply is already built into each term, so the maximum is the value of the block.</p>
<p><b>Order of computation.</b> Rows are filled from the bottom, and each row from left to right, so <code>best[i + 1][j]</code> (row i + 1, already finished) and <code>best[i][j − 1]</code> (to the left in the current row) are final when <code>best[i][j]</code> is computed. The whole row is the block 0..n − 1 with Rail Saathi to move, so <code>best[0][n − 1]</code> is the answer. All values are at most 3·10¹² in absolute value, far inside a <code>long</code>.</p>`,
  complexity: `<p><b>Time.</b> n(n − 1)/2 entries above the diagonal, each one <code>Math.max</code> of two subtractions: about 4.5·10⁶ steps for n = 3000, plus reading 3000 numbers.</p>
<p><b>Space.</b> The full <code>long[n][n]</code> table is 3000 × 3000 × 8 bytes = 72 MB, which fits a typical 256 MB limit. Because row i only needs row i + 1 and itself, one array is enough: for i from n − 1 down, set <code>row[i] = v[i]</code> and then <code>row[j] = max(v[i] − row[j], v[j] − row[j − 1])</code> for j from i + 1 up, where <code>row[j]</code> still holds the block i + 1..j and <code>row[j − 1]</code> already holds i..j − 1. That is O(n) memory, 24 KB.</p>`,
  wrong: [
    {
      id: "w1", label: "Always taking the larger end", defect: "greedy",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        int n = Integer.parseInt(in.readLine().trim());\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        long[] v = new long[n];\n        for (int k = 0; k < n; k++) v[k] = Long.parseLong(st.nextToken());\n        int i = 0, j = n - 1;\n        long diff = 0;\n        boolean railSaathi = true;\n        while (i <= j) {\n            long take = v[i] >= v[j] ? v[i++] : v[j--];              // the bigger end, every time\n            diff += railSaathi ? take : -take;\n            railSaathi = !railSaathi;\n        }\n        System.out.println(diff);\n    }\n}\n",
      why: `<p>Taking the bigger end looks like the best move, but it ignores what it uncovers. In 3 9 1 2 the greedy first move takes the 3, which exposes the 9 to the rival; both players then follow the greedy rule and the difference is −5, while the correct play (take the 2) reaches 7. A move must be judged by the whole rest of the game, which is exactly what <code>v[i] − best[i + 1][j]</code> measures.</p>`,
      testIndex: 1
    },
    {
      id: "w2", label: "An int table", defect: "overflow",
      find: "        long[][] best = new long[n][n];",
      replace: "        int[][] best = new int[n][n];",
      why: `<p>Every value fits in an int and so may the answer, but the differences along the way do not. In <code>10⁹ −10⁹ −10⁹</code> the line of play that starts with the right-hand −10⁹ is worth −3·10⁹, below −2³¹; the int wraps it to +1294967296, so the losing line looks best and the program prints 1294967296 instead of 1000000000. Leads can reach 3·10¹², so the table must be <code>long</code>.</p>`,
      testIndex: 3
    },
    {
      id: "w3", label: "Filling the rows from the top", defect: "invariant",
      find: "        for (int i = n - 1; i >= 0; i--) {",
      replace: "        for (int i = 0; i < n; i++) {                           // row i + 1 is not filled yet",
      why: `<p>The recurrence reads <code>best[i + 1][j]</code>, the row below. Filling from i = 0 reads that row before it has been computed, so it still holds 0, as if the opponent could win nothing on i + 1..j. In 3 9 1 2 the first row is finished with these zeros and the program prints 3 instead of 7. The order of computation is part of the invariant: every entry read must already be final.</p>`,
      testIndex: 1
    },
    {
      id: "w4", label: "Recursion without a table", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    static int[] v;\n\n    static long best(int i, int j) {                                // solves the same blocks again and again\n        if (i == j) return v[i];\n        return Math.max(v[i] - best(i + 1, j), v[j] - best(i, j - 1));\n    }\n\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        int n = Integer.parseInt(in.readLine().trim());\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        v = new int[n];\n        for (int i = 0; i < n; i++) v[i] = Integer.parseInt(st.nextToken());\n        System.out.println(best(0, n - 1));\n    }\n}\n",
      why: `<p>The recurrence is exactly right, and every small test passes: 18 bundles need only about 2¹⁸ calls. But each call makes two more, and the same block is solved again for every move order that reaches it, so the number of calls doubles with every extra bundle. For n = 3000 that is out of reach. A <code>long[][]</code> table, or a memo filled on first use, solves each of the 4.5·10⁶ blocks once.</p>`,
      testIndex: 15
    }
  ],
  variations: [
    `<p><b>Predict the Winner (LeetCode 486) and Stone Game (LeetCode 877).</b> The same game, asking only whether the first player can avoid losing. For Stone Game (an even number of piles, all positive, odd total) the answer is always yes: the first player can take all the odd-indexed or all the even-indexed piles, whichever set is larger.</p>`,
    `<p><b>Removal Game (CSES 1097).</b> The same row, but the question is the first player's total rather than the difference. Since the totals add up to the sum S, the total is (S + best[0][n − 1]) / 2.</p>`,
    `<p><b>Taking up to three from the front.</b> Stone Game III (LeetCode 1406) lets a player take 1, 2 or 3 piles from one end only. The state shrinks to a suffix i, and the same "my gain minus your best" recurrence runs in O(n).</p>`,
    `<p><b>O(n) memory.</b> Reuse one <code>long[]</code> row as described under complexity. The recurrence and the order of the inner loop stay the same; only the indexes change.</p>`
  ],
  explain: `<p>"Whatever has been taken, the bundles left are always one block from i to j, so there are only about n squared over two positions, four and a half million for n equal to 3000. For a block I store one number: the largest lead, my total minus yours, that the player about to move can force. If the mover takes the left bundle, the opponent becomes the mover on the rest, so the mover's lead is v of i minus best of i plus one, j; the same for the right end, and the mover takes the larger. A single bundle is worth itself, and turns can't be skipped, so a penalty has to be taken. I fill rows from i equal to n minus one up to zero, so both entries I read are final. Leads reach three times ten to the twelve, so the table is long. That's O(n squared) time; the full table is seventy-two megabytes, and one reused row brings it down to O(n). Greedy, taking the bigger end, fails: in 3 9 1 2 it gives the 9 away. I'd test one negative bundle, all penalties, and alternating extremes for overflow."</p>`,
  followups: [
    { q: "How would you print Rail Saathi's total instead of the difference?", a: "The two totals add up to the sum S of all values, and their difference is D = best[0][n − 1], so Rail Saathi's total is (S + D) / 2, computed in long. S and D always have the same parity, so the division is exact." },
    { q: "How would you reconstruct the actual moves?", a: "Keep the table. On block i..j, the mover took the left end if v[i] − best[i + 1][j] is at least v[j] − best[i][j − 1], and the right end otherwise. Repeat on the remaining block, alternating players, until it is empty. That needs the full O(n²) table, not the single reused row." }
  ],
  insight: {
    trigger: "Two players alternately take from the ends of a row, both playing perfectly, and the question is a score.",
    technique: "Interval DP on the remaining block, storing the mover's best lead: best[i][j] = max(v[i] − best[i + 1][j], v[j] − best[i][j − 1]).",
    invariant: "Entries are filled from short blocks to long ones (rows bottom-up), so every entry read is already final.",
    trap: "Greedy end choices, int values for leads up to 3·10¹², rows filled from the top, and plain recursion."
  },
  related: ["P0486", "P0877", "P0516"]
};
