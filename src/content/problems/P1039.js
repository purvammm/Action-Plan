export default {
  id: "P1039",
  source: "LeetCode 1039",
  site: "leetcode",
  num: 1039,
  title: "Minimum Score Triangulation of Polygon",
  url: "https://leetcode.com/problems/minimum-score-triangulation-of-polygon/",
  difficulty: "Medium",
  tier: 3,
  minutes: 30,
  patterns: ["dp-interval"],
  module: "m23",

  contract: `<p>A convex polygon has n vertices, and <code>values[i]</code> is the number written on vertex i, listed in order around the polygon. Cut the polygon into n − 2 triangles using diagonals that do not cross (a triangulation). A triangle scores the product of its three vertex values, and the triangulation scores the sum over its triangles. Return the smallest possible total.</p>`,
  clarify: [
    { q: "Which cuts are allowed?", a: "Diagonals between vertices that do not cross each other, so that every piece is a triangle with its corners at polygon vertices. Every triangulation has exactly n − 2 triangles." },
    { q: "Does the order of the values matter?", a: "Yes. They are listed in order around the polygon, so vertex i is next to i − 1 and i + 1, and vertex n − 1 is next to vertex 0." },
    { q: "Can the total overflow an int?", a: "No. A triangle scores at most 100³ = 10⁶, and there are at most 48 triangles, so the total is at most 4.8·10⁷." },
    { q: "What if n = 3?", a: "Then the polygon is already a triangle, and the answer is the product of the three values." }
  ],
  constraints: `<p>3 ≤ n = <code>values.length</code> ≤ 50 · 1 ≤ <code>values[i]</code> ≤ 100</p>`,
  target: `<p>The number of triangulations is a Catalan number, more than 10²⁵ for n = 50, so listing them is hopeless. A polygon made of consecutive vertices i..j is fixed by its two ends, so there are about n²/2 = 1250 sub-polygons, and each tries at most n choices: O(n³), about 2·10⁴ steps. n = 50 is small on purpose, so the cubic DP is the intended answer.</p>`,
  handExample: {
    input: "values = [2, 3, 2, 1]",
    answer: "12",
    accept: ["12", "twelve"],
    explain: `<p>A quadrilateral has two triangulations, one per diagonal. The diagonal between vertices 0 and 2 gives 2·3·2 + 2·2·1 = 12 + 4 = 16. The diagonal between vertices 1 and 3, which uses the 1 twice, gives 2·3·1 + 3·2·1 = 6 + 6 = 12. The smaller total is 12.</p>`
  },
  six: {
    contract: "Triangulate a convex polygon with vertex values; a triangle costs the product of its three values; minimise the sum.",
    constraints: "n ≤ 50, values ≤ 100 (total ≤ 4.8·10⁷, an int): O(n³) interval DP.",
    example: "[2, 3, 2, 1] → 12 (the diagonal that uses the 1 twice).",
    brute: "Try every triangulation, for example by cutting off ears in every order: exponential (Catalan numbers).",
    bottleneck: "Every triangulation of the sub-polygon i..j puts exactly one triangle on the edge (i, j), and the two pieces it leaves are solved over and over.",
    invariant: "dp[i][j] is the best score for vertices i..j closed by the edge (i, j); dp[i][j] = min over k of dp[i][k] + v[i]·v[k]·v[j] + dp[k][j], filled by increasing length. It breaks if a longer interval is filled before the shorter ones it reads."
  },
  hints: {
    h1: `<p>Look at one fixed side of the polygon, say the edge between vertex 0 and vertex n − 1. In any triangulation, that edge belongs to exactly one triangle. What does that triangle leave behind?</p>`,
    h2: `<p>If the triangle on edge (i, j) has its third corner at k, it splits the polygon i..j into the polygons i..k and k..j, which never share a triangle. So let dp[i][j] be the best score for the vertices i..j, closed by the edge (i, j), and try every k.</p>`,
    idea: `<p><code>dp[i][i + 1] = 0</code>. For lengths 2 up to n − 1 and every i, with j = i + len: <code>dp[i][j] = min over i &lt; k &lt; j of dp[i][k] + values[i]·values[k]·values[j] + dp[k][j]</code>. The answer is dp[0][n − 1].</p>`
  },
  steps: [
    { label: "Fix the triangle on one edge", html: `<p>Every triangulation of the polygon i..j uses the edge (i, j) in exactly one triangle, (i, k, j) for some k between them. That triangle cuts the rest into the polygon i..k and the polygon k..j, which meet only at vertex k, so the best way to triangulate one does not affect the other. Choosing this one triangle is the whole decision.</p>` },
    { label: "The state, in words", html: `<p>dp[i][j] is the least score for the polygon made of the consecutive vertices i, i + 1, …, j and closed by the edge (i, j). The whole polygon is dp[0][n − 1]: its edge from n − 1 back to 0 is the closing edge.</p>` },
    { label: "The transition", html: `<p><code>dp[i][j] = min over i &lt; k &lt; j of dp[i][k] + values[i] · values[k] · values[j] + dp[k][j]</code>: the triangle on the edge plus the best for each piece. Start the running minimum at <code>Integer.MAX_VALUE</code>, never at 0.</p>` },
    { label: "The base cases", html: `<p>Two neighbouring vertices (j = i + 1) are just an edge, with no triangle: <code>dp[i][i + 1] = 0</code>, the default value of a new <code>int[][]</code>. A triangle (j = i + 2) has only k = i + 1, and the formula gives its own product.</p>` },
    { label: "The evaluation order and the answer", html: `<p>dp[i][j] reads dp[i][k] and dp[k][j], both of them <b>shorter</b> intervals. So fill by length: all intervals of length 2, then 3, up to n − 1. (Equivalently, i from n − 1 down to 0 and j upwards.) The answer is dp[0][n − 1]. The trace shows every interval with the k that won.</p>` },
    { label: "Reconstruct the triangles", html: `<p>Store the winning k in a second table, <code>split[i][j]</code>. Then the triangulation is (0, k, n − 1) with k = split[0][n − 1], followed by the triangulations of 0..k and k..n − 1, read recursively. The tables have only 50 × 50 cells, so there is no reason to reduce the space.</p>` }
  ],
  correctness: `<p><b>One triangle per edge.</b> In a triangulation of the convex polygon i..j (with j − i ≥ 2), the edge (i, j) is a side of exactly one triangle, and its third corner k lies strictly between i and j. The diagonals (i, k) and (k, j), where they are not polygon edges, split the polygon into the polygons i..k and k..j. Every other triangle lies inside one of them, because diagonals do not cross.</p>
<p><b>Optimal substructure.</b> So a triangulation of i..j is exactly a choice of k, a triangulation of i..k and a triangulation of k..j, and its score is the sum of the three parts. For a fixed k, the total is smallest when each piece is triangulated optimally: replacing a piece's triangulation by a better one keeps the whole thing valid, since the pieces share no interior. Taking the best k gives dp[i][j].</p>
<p><b>Induction on the length.</b> Edges (length 1) score 0. Each longer interval reads only shorter ones, which the loop over lengths has already filled, so every cell is right, and dp[0][n − 1] is the answer for the whole polygon.</p>
<p><b>Why greedy rules fail.</b> Cutting off the cheapest corner triangle first can throw away a small vertex that the best answer uses several times: for [2, 3, 2, 1] it removes the 1 at once and ends at 16 instead of 12. Fanning out from the smallest vertex is not safe either: for [3, 7, 3, 2] the fan from the 2 scores 84, while the diagonal between the two 3s scores 81.</p>`,
  complexity: `<p><b>Time.</b> For each length len there are n − len intervals, each trying len − 1 values of k with one multiplication and one <code>Math.min</code>. The sum over len of (n − len)(len − 1) is about n³/6, about 2·10⁴ steps for n = 50: O(n³).</p>
<p><b>Space.</b> One <code>int[n][n]</code> table, 2500 ints for n = 50: O(n²). The recursion without a table makes about three new calls for every vertex added, far too many at n = 50.</p>`,
  traceNote: `<p>The rows come out by length: first the four triangles of three consecutive vertices, then the longer intervals, which reuse them. For each interval, "best k" is the third corner of the triangle standing on the edge (i, j). From length 3 on, every winning triangle contains at least one of the three 1s, and the whole polygon's triangle on the edge (0, 5) uses two of them.</p>`,
  wrong: [
    {
      id: "w1", label: "Cutting off the cheapest triangle first", defect: "greedy",
      code: "import java.util.*;\n\nclass Solution {\n    public int minScoreTriangulation(int[] values) {\n        List<Integer> polygon = new ArrayList<>();\n        for (int v : values) polygon.add(v);\n        int total = 0;\n        while (polygon.size() > 3) {                      // cut off the cheapest corner (ear) each time\n            int m = polygon.size(), best = 0, bestCost = Integer.MAX_VALUE;\n            for (int k = 0; k < m; k++) {\n                int cost = polygon.get((k + m - 1) % m) * polygon.get(k) * polygon.get((k + 1) % m);\n                if (cost < bestCost) { bestCost = cost; best = k; }\n            }\n            total += bestCost;\n            polygon.remove(best);\n        }\n        return total + polygon.get(0) * polygon.get(1) * polygon.get(2);\n    }\n}\n",
      why: `<p>The cheapest corner triangle often has the smallest vertex at its tip, and cutting it off removes that vertex for good, although the best triangulation would use it in several triangles. For [2, 3, 2, 1] the cheapest corner is 2 · 1 · 2 = 4 at the 1, which leaves the triangle 2 · 3 · 2 = 12, for 16 in all; the answer uses the 1 twice and scores 12. A choice that looks cheapest now changes which triangles are possible later, so only the DP over all splits is safe.</p>`,
      test: { a: [[2, 3, 2, 1]], e: 12 }, stress: true
    },
    {
      id: "w2", label: "Filling the intervals in the wrong order", defect: "update-order",
      find: "        for (int len = 2; len < n; len++) {\n            for (int i = 0; i + len < n; i++) {\n                int j = i + len;\n",
      replace: "        for (int i = 0; i < n; i++) {\n            for (int j = i + 2; j < n; j++) {                 // row by row, as in a two-string table\n",
      why: `<p>In LCS-style tables, row by row works because every arrow points up or left. Here dp[i][j] reads dp[k][j] for k &gt; i, a row below, which a top-down loop has not filled yet. For [1, 2, 3, 4], dp[0][3] tries k = 1 while dp[1][3] is still 0, so it believes the triangle 1 · 2 · 4 = 8 is the whole cost and returns 8 instead of 18. Interval DPs are filled by increasing length, or with i running downwards.</p>`,
      test: { a: [[1, 2, 3, 4]], e: 18 }
    },
    {
      id: "w3", label: "Starting the running minimum at zero", defect: "invariant",
      find: "                dp[i][j] = Integer.MAX_VALUE;\n",
      replace: "",
      why: `<p>A running minimum must start above every candidate. The new table holds zeros, so without the reset every <code>Math.min</code> keeps the 0, and the answer is 0 for every polygon, even the single triangle [1, 2, 3], which must score 6. The invariant of the k loop, "dp[i][j] is the best over the k tried so far", is false before the first k unless the cell starts at +∞.</p>`,
      test: { a: [[1, 2, 3]], e: 6 }
    },
    {
      id: "w4", label: "The recursion on (i, j) without a table", defect: "too-slow",
      code: "class Solution {\n    public int minScoreTriangulation(int[] values) {\n        return best(values, 0, values.length - 1);\n    }\n\n    private int best(int[] v, int i, int j) {            // the least score for the vertices i..j\n        if (j - i < 2) return 0;\n        int least = Integer.MAX_VALUE;\n        for (int k = i + 1; k < j; k++)\n            least = Math.min(least, best(v, i, k) + v[i] * v[k] * v[j] + best(v, k, j));\n        return least;\n    }\n}\n",
      why: `<p>The recurrence is the right one, but each call makes two recursive calls for every k, and the same interval is solved again from every larger interval that contains it. The number of calls roughly triples with each extra vertex, so 50 vertices never finish. There are only n²/2 intervals: store each answer once.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Burst Balloons (LeetCode 312):</b> the same shape: for the interval between two fixed ends, choose the one balloon that is burst <i>last</i>; it plays the role of the triangle's third corner.</p>`,
    `<p><b>Minimum Cost to Cut a Stick (LeetCode 1547):</b> dp over the cut positions, where cutting a piece costs its current length; choose the first cut inside each piece, which splits it into two independent pieces.</p>`,
    `<p><b>Slimes (AtCoder DP Contest N):</b> merge neighbouring slimes, each merge costing the merged size; choose the position of the last merge in each interval, and get the interval sums from prefix sums.</p>`,
    `<p><b>Matrix-chain ordering:</b> choosing the parenthesisation of a product of matrices with the fewest multiplications is the same recurrence with the matrix sizes as vertex values; it is the classic first example of interval DP.</p>`
  ],
  explain: `<p>"The key observation is that the edge from the first vertex to the last belongs to exactly one triangle in any triangulation. If its third corner is k, it splits the polygon into the vertices i to k and k to j, and those two pieces are independent. So the state is dp of i, j, the least score for the vertices from i to j closed by the edge i, j. The transition tries every k between them: dp of i, k, plus the triangle's product, plus dp of k, j. Two neighbouring vertices are just an edge, which costs zero, and that's the base case. Each interval reads only shorter ones, so I fill by increasing length, and the answer is dp of zero, n minus one. That's O(n cubed), about twenty thousand steps for fifty vertices, with an n squared table. Greedy rules fail: cutting off the cheapest corner first on two, three, two, one gives sixteen instead of twelve. I'd test a triangle, a square with both diagonals, and all-equal values."</p>`,
  followups: [
    { q: "How would you list the triangles of the best triangulation?", a: "Store the winning k for each (i, j) in a second table. The triangle on the edge (0, n − 1) is (0, k, n − 1); then recurse on (0, k) and (k, n − 1), stopping at intervals of length 1." },
    { q: "Could this be faster than O(n³)?", a: "For this particular score, the product of the three values, it is equivalent to matrix-chain ordering, and Hu and Shing found an O(n log n) algorithm for that, but it is far beyond an interview. At n = 50 the cubic DP takes microseconds." }
  ],
  insight: {
    trigger: "Split a sequence or a polygon recursively, where each split's cost depends on its two ends and one chosen point between them.",
    technique: "Interval DP: dp[i][j] over consecutive ranges, trying every split point k, filled by increasing length.",
    invariant: "dp[i][j] is the best for the range i..j, and every range it reads is shorter and already final.",
    trap: "Greedy corner cutting, a row-by-row fill order, a running minimum that starts at 0, and the recursion without a table."
  },
  related: ["P0312", "P1547", "ATDPN", "P0486", "P0516"]
};
