export default {
  id: "ATDPC",
  source: "AtCoder DP Contest C",
  site: "atcoder",
  letter: "C",
  title: "Vacation",
  url: "https://atcoder.jp/contests/dp/tasks/dp_c",
  difficulty: "Easy",
  tier: 1,
  minutes: 20,
  patterns: ["dp-1d", "io"],
  module: "m22",

  contract: `<p><b>Input:</b> the first line holds N, the number of days of a holiday; each of the next N lines holds three numbers a, b and c, the happiness that activities A, B and C would give on that day. <b>Task:</b> choose exactly one activity for every day so that no activity is chosen on two days in a row. <b>Output:</b> the largest possible total happiness, on one line. The program is a <code>public class Main</code> that reads standard input and writes standard output, as on the AtCoder judge.</p>`,
  clarify: [
    { q: "Must an activity be chosen on every day?", a: "Yes, exactly one per day. Values are at least 1, so doing something is never worse than resting anyway." },
    { q: "Is only the same activity on consecutive days forbidden?", a: "Yes. A, B, A is allowed; A, A is not. Days that are further apart do not interact." },
    { q: "Can the total overflow an int?", a: "No. At most 10⁵ days of at most 10⁴ is 10⁹, below 2³¹ − 1 ≈ 2.1·10⁹." },
    { q: "How much input is there?", a: "Up to 3·10⁵ numbers on 10⁵ lines: read them with a BufferedReader and a StringTokenizer, and keep only the current day's three values." }
  ],
  constraints: `<p>1 ≤ N ≤ 10⁵ · 1 ≤ a, b, c ≤ 10⁴ · time limit 2 s · memory 1024 MiB</p>`,
  target: `<p>There are 3 · 2ᴺ⁻¹ valid schedules, far too many. What a day allows depends only on the activity of the day before, so the best total ending in each of the three activities is all you need to carry forward: O(N) time, three numbers per day, about 3·10⁵ steps.</p>`,
  handExample: {
    input: "3\n6 5 1\n8 2 2\n2 2 9",
    answer: "22",
    accept: ["22", "twenty-two"],
    explain: `<p>B, A, C gives 5 + 8 + 9 = 22. Taking A on day 1, the best value that day, forbids the 8 on day 2, and the best plan that starts with A reaches only 6 + 2 + 9 = 17.</p>`
  },
  six: {
    contract: "One of three activities per day, never the same on two consecutive days; maximise the total happiness.",
    constraints: "N ≤ 10⁵, values ≤ 10⁴ (total ≤ 10⁹, an int): O(N) DP with three states, fast input.",
    example: "6 2 9 / 7 8 1 / 3 4 6 → 23 (C, B, C).",
    brute: "Recurse over the days with the previous activity: 3 · 2ᴺ⁻¹ schedules.",
    bottleneck: "The future depends on the past only through yesterday's activity, so the best total for each of the three endings summarises every schedule so far.",
    invariant: "After day i, a, b and c are the best totals for days 0..i ending in A, B and C; each new value reads the other two of yesterday. It breaks if a is overwritten before b and c read it."
  },
  hints: {
    h1: `<p>What does tomorrow need to know about today's plan? Not the whole schedule: only one fact about today.</p>`,
    h2: `<p>Keep three numbers: the best total so far if today was spent on A, on B, or on C. Tomorrow's "best if A" can follow only a day of B or C.</p>`,
    idea: `<p>Start with a = b = c = 0. For each day with values x, y, z compute <code>nextA = x + max(b, c)</code>, <code>nextB = y + max(a, c)</code>, <code>nextC = z + max(a, b)</code>, and only then replace a, b and c. Print the largest of the three.</p>`
  },
  steps: [
    { label: "Read the input quickly", html: `<p>Use a <code>BufferedReader</code> with a <code>StringTokenizer</code> and read each day's three values inside the main loop; nothing older than yesterday is ever needed, so the days need not be stored.</p>` },
    { label: "The state, in words", html: `<p>best[i][k] is the largest total happiness over days 0..i among the schedules that follow the rule and spend day i on activity k (A, B or C). Fixing the last activity is what lets the next day check the rule.</p>` },
    { label: "The transition", html: `<p>If day i is spent on k, day i − 1 was spent on one of the other two activities, and the schedule up to day i − 1 should be the best one ending there: <code>best[i][k] = gain[i][k] + max over k′ ≠ k of best[i − 1][k′]</code>.</p>` },
    { label: "The base cases", html: `<p>On the first day any activity is allowed: best[0][k] = gain[0][k]. Starting all three totals at 0, before any day, gives exactly that, because the maximum of two zeros is 0, so no special case is needed.</p>` },
    { label: "The evaluation order and where the answer is", html: `<p>Day i reads only day i − 1, so go through the days in order. The last day may end with any of the three activities, so the answer is the <b>largest</b> of the three totals, not one particular state.</p>` },
    { label: "Reduce the space, and the update order", html: `<p>Three variables replace the N × 3 table. All three new values must be computed from yesterday's values, so put them in <code>nextA</code>, <code>nextB</code> and <code>nextC</code> first and assign afterwards. Updating <code>a</code> in place and then using it for <code>b</code> would let day i follow itself.</p>` }
  ],
  correctness: `<p><b>Optimal substructure.</b> Take a best valid schedule for days 0..i that ends with activity k. Removing day i leaves a valid schedule for days 0..i − 1 that ends with some k′ ≠ k, and it must be a best one with that ending: a better one, followed by k on day i, would still be valid (only the last two days interact) and would beat the schedule we started with. So best[i][k] = gain[i][k] + max over k′ ≠ k of best[i − 1][k′], and that value is achievable.</p>
<p><b>Induction over the days.</b> Before the loop all three totals are 0, and after day 0 they equal the day's gains, which is right because any activity may start the holiday. If a, b and c hold best[i − 1][·] when day i is read, the three <code>next</code> values are computed from them by the recurrence, and only then are the variables replaced, so after the assignments they hold best[i][·]. After the last day, every valid schedule ends with one of the three activities, so the largest of a, b and c is the answer.</p>
<p><b>No overflow.</b> Every value is the total of a real schedule, at most 10⁵ · 10⁴ = 10⁹ &lt; 2³¹ − 1.</p>`,
  complexity: `<p><b>Time.</b> Reading 3N + 1 numbers is O(N). Each day does three additions and four <code>Math.max</code> calls: O(N), about 3·10⁵ simple steps.</p>
<p><b>Space.</b> Six <code>int</code> variables, O(1), because each day's values are read inside the loop and dropped. Storing the whole N × 3 input would take about 1.2 MB, which is also fine, and is needed to print the schedule.</p>`,
  wrong: [
    {
      id: "w1", label: "Each day the best activity not done yesterday", defect: "greedy",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt();\n        int total = 0, yesterday = -1;\n        for (int i = 0; i < n; i++) {\n            int[] g = {nextInt(), nextInt(), nextInt()};\n            int pick = -1;\n            for (int k = 0; k < 3; k++)                       // the best activity not done yesterday\n                if (k != yesterday && (pick < 0 || g[k] > g[pick])) pick = k;\n            total += g[pick];\n            yesterday = pick;\n        }\n        System.out.println(total);\n    }\n}\n",
      why: `<p>Taking the best activity of each day, subject to yesterday's choice, never looks ahead. With days (5, 4, 1) and (9, 1, 1), it takes A for 5 on day 1, which forbids A, worth 9, on day 2: 5 + 1 = 6. Giving A up on day 1 (B for 4) gives 4 + 9 = 13. The DP keeps the best total for <i>every</i> ending, so the decision about day 1 is made only once day 2 is known.</p>`,
      testIndex: 3
    },
    {
      id: "w2", label: "Updating the three totals in place", defect: "update-order",
      find: "            int nextA = x + Math.max(b, c);                   // A today: yesterday was B or C\n            int nextB = y + Math.max(a, c);\n            int nextC = z + Math.max(a, b);\n            a = nextA;                                        // all three read yesterday's values,\n            b = nextB;                                        // so they are replaced only now\n            c = nextC;",
      replace: "            a = x + Math.max(b, c);                           // A today: yesterday was B or C\n            b = y + Math.max(a, c);                           // but a already holds today's value\n            c = z + Math.max(a, b);",
      why: `<p>After the first line, <code>a</code> already means "today was A", so the second line lets B follow A <i>on the same day</i>, and the third lets C follow both. With one day of (3, 2, 1) the totals become 3, then 2 + 3 = 5, then 1 + 5 = 6, and the program prints 6, as if all three activities fitted into one day. The answer is 3. Compute all three new values from yesterday's, then assign.</p>`,
      testIndex: 2
    },
    {
      id: "w3", label: "Plain recursion over the schedules", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n    static int[][] gain;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    static int bestFrom(int day, int yesterday) {             // the most happiness from this day on\n        if (day == gain.length) return 0;\n        int best = 0;\n        for (int k = 0; k < 3; k++)\n            if (k != yesterday) best = Math.max(best, gain[day][k] + bestFrom(day + 1, k));\n        return best;\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt();\n        gain = new int[n][3];\n        for (int i = 0; i < n; i++) for (int k = 0; k < 3; k++) gain[i][k] = nextInt();\n        System.out.println(bestFrom(0, -1));\n    }\n}\n",
      why: `<p>The recursion has the right state, (day, yesterday's activity), and is correct on small inputs. Without a memo it explores every schedule, 3 · 2ᴺ⁻¹ of them, so 10⁵ days never finish. There are only 3N different states; caching them, or filling them day by day as the reference does, makes it O(N).</p>`,
      testIndex: 11
    }
  ],
  variations: [
    `<p><b>House Robber (LeetCode 198):</b> two states per house, taken or not, with "no two neighbours taken" as the rule; Vacation is the same idea with three states and "no two equal neighbours".</p>`,
    `<p><b>k activities:</b> with many activities, <code>max over k′ ≠ k</code> costs O(k) per state and O(N·k²) in total. Keep the best and the second-best total of the previous day: the best is the answer for every activity except its own, which takes the second-best. That is O(N·k).</p>`,
    `<p><b>Best Time to Buy and Sell Stock with Cooldown (LeetCode 309):</b> another small state machine over days (holding, just sold, resting), where the rules say which state may follow which.</p>`,
    `<p><b>Print the schedule:</b> keep the N × 3 table, take the best activity on the last day, and walk back: on each earlier day choose an allowed activity whose total plus today's gain equals today's total.</p>`
  ],
  explain: `<p>"Each day I choose A, B or C, and I can't repeat yesterday's. A greedy pick per day fails: five, four, one then nine, one, one gives six instead of thirteen. The only thing tomorrow needs to know is today's activity, so the state is three numbers: the best total so far if today was A, if it was B, and if it was C. The transition is today's gain plus the better of the other two from yesterday. Before the first day all three are zero, which handles the base case. I go day by day, and the answer is the largest of the three at the end. The one trap is the update: all three new values must come from yesterday's numbers, so I compute them into temporaries and assign afterwards; updating a in place would let B follow A on the same day. That's O(N) time and O(1) memory, and the total is at most ten to the nine, so an int is enough. I'd test one day, two days where giving up the best activity pays, and all values equal."</p>`,
  followups: [
    { q: "How would you print which activity to do on each day?", a: "Store the N × 3 table (or, for each day and activity, which activity the previous day used). Pick the best activity on the last day, then walk backwards, each time choosing an activity different from the next day's whose total plus the next day's gain equals the next day's total." },
    { q: "What if there were k activities instead of three?", a: "The transition max over k′ ≠ k would cost O(k) per state, O(N·k²) in total. Keep yesterday's best and second-best totals with their activities: for every activity except the best one's, use the best; for that one, use the second-best. That gives O(N·k)." }
  ],
  insight: {
    trigger: "Choose one option per step, where a rule links only consecutive steps (no repeats, cooldowns), and maximise a total.",
    technique: "DP with one state per option for the last step: best[i][k] = gain[i][k] + the best allowed state of step i − 1, rolled into a few variables.",
    invariant: "After day i the three totals are the best schedules for days 0..i ending in A, B and C; the new values are all computed before any is replaced.",
    trap: "A greedy pick per day, updating the totals in place, and reading the answer from one state instead of the best of all three."
  },
  related: ["ATDPA", "P0198", "P0309"]
};
