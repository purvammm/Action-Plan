export default {
  id: "P1496",
  source: "LeetCode 1496",
  site: "leetcode",
  num: 1496,
  title: "Path Crossing",
  url: "https://leetcode.com/problems/path-crossing/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["hashing", "java"],
  module: "m02",

  contract: `<p>You get a string <code>path</code>. Each character is a move of one unit on a grid: <code>'N'</code> north, <code>'S'</code> south, <code>'E'</code> east or <code>'W'</code> west. The walk starts at (0, 0). Return <code>true</code> if the walk ever stands on a point it has visited before, the starting point included, and <code>false</code> if every point it reaches is new.</p>`,
  clarify: [
    { q: "Does coming back to the start count?", a: "Yes. The starting point is visited before the first move, so \"NS\" crosses." },
    { q: "Does it count if two segments cross between grid points?", a: "Only landing on a grid point that was already visited counts. Every move joins two neighbouring grid points, so the walk can only meet itself at a grid point anyway." },
    { q: "Can the string contain other characters?", a: "No, only N, S, E and W." },
    { q: "How far from the start can the walk go?", a: "At most 10⁴ moves, so both coordinates stay within ±10⁴ and fit easily in an int." }
  ],
  constraints: `<p>1 ≤ <code>path.length</code> ≤ 10⁴ · every character is <code>'N'</code>, <code>'S'</code>, <code>'E'</code> or <code>'W'</code></p>`,
  target: `<p>Comparing each new point with every earlier one costs about n²/2 = 5·10⁷ comparisons at n = 10⁴. That still passes, but a hash set of visited points answers "have I been here?" in O(1) on average, for O(n) in total. The real lesson is the key: the set needs a type whose <code>equals</code> and <code>hashCode</code> compare coordinates and never change after insertion, which is exactly what a Java record gives you.</p>`,
  handExample: {
    input: "path = \"NEESWN\"",
    answer: "true",
    accept: ["true"],
    explain: `<p>The walk visits (0, 1), (1, 1), (2, 1), (2, 0), (1, 0) and then (1, 1) again: the sixth move lands where the second one did.</p>`
  },
  six: {
    contract: "True if the walk from (0, 0) ever lands on a point it has already visited, the start included.",
    constraints: "n ≤ 10⁴ moves, so coordinates stay within ±10⁴; aim for O(n) with a set of visited points.",
    example: "\"NEESWN\" → true: the sixth move lands on (1, 1) again.",
    brute: "Keep a list of visited points and compare each new point with all of them: O(n²), about 5·10⁷ comparisons at n = 10⁴.",
    bottleneck: "The scan only asks \"have I been here?\". A HashSet answers that in O(1), provided the point is a proper key: value-based equals and hashCode, and immutable.",
    invariant: "The set holds every point visited so far, the start included, all different. It breaks if the start is not added, or if the key is an int[] (identity equality) or an object that is changed after insertion."
  },
  hints: {
    h1: `<p>After each move you only need to answer one question: have I stood here before? Which collection answers that quickly?</p>`,
    h2: `<p>Keep a <code>HashSet</code> of visited points, starting with (0, 0). The point type must have <code>equals</code> and <code>hashCode</code> that compare coordinates. What does <code>int[]</code> use for those?</p>`,
    idea: `<p>Declare <code>record Point(int x, int y) {}</code>. Add <code>new Point(0, 0)</code>, then for each move update <code>x</code> or <code>y</code> and call <code>visited.add(new Point(x, y))</code>. If it returns <code>false</code>, the walk has crossed itself.</p>`
  },
  steps: [
    { label: "Choose the key type", html: `<p><code>private record Point(int x, int y) {}</code> gets <code>equals</code>, <code>hashCode</code> and <code>toString</code> generated from its two components, and its fields are final. An <code>int[]</code> would not work: arrays inherit identity-based <code>equals</code> and <code>hashCode</code> from <code>Object</code>.</p>` },
    { label: "Record the start", html: `<p>Add <code>new Point(0, 0)</code> before the first move. The contract counts the starting point as visited.</p>` },
    { label: "Move with a switch on arrows", html: `<p>A <code>switch</code> with <code>case 'N' -&gt; y++;</code> labels runs exactly one branch, so there is no fall-through to forget. A <code>default</code> branch that throws documents that no other character is expected.</p>` },
    { label: "Stop at the first repeat", html: `<p>After each move, <code>visited.add(new Point(x, y))</code> returns <code>false</code> if an equal point is already in the set: return <code>true</code>. If the loop ends, every point was new, so return <code>false</code>.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After k moves, <code>visited</code> contains exactly the positions p<sub>0</sub>, p<sub>1</sub>, …, p<sub>k</sub>, where p<sub>i</sub> is the position after i moves and p<sub>0</sub> = (0, 0), and these k + 1 points are pairwise different.</p>
<p><b>Initialisation.</b> Before any move the set holds only (0, 0).</p>
<p><b>Maintenance.</b> Move k + 1 changes exactly one coordinate by one, giving p<sub>k+1</sub>. <code>add</code> returns <code>false</code> exactly when the set already contains an equal point, and record equality means equal coordinates. So <code>false</code> means p<sub>k+1</sub> = p<sub>i</sub> for some i ≤ k, which is a crossing, and returning <code>true</code> is correct. Otherwise the point is new and the invariant holds after k + 1 moves.</p>
<p><b>Termination.</b> If all n moves pass, the n + 1 positions are pairwise different, so there is no crossing and <code>false</code> is correct. The argument relies on the set's view of each key never changing: a record's fields are final, so the hash code stored with every entry stays correct.</p>`,
  complexity: `<p><b>Time.</b> n moves. Each does an O(1) <code>switch</code>, one small allocation and one <code>HashSet.add</code>, which hashes the record (from its two ints) and compares with a few entries in one bucket: O(1) on average. Total O(n) expected.</p>
<p><b>Space.</b> Up to n + 1 points. Each costs a small record object plus a <code>HashMap</code> node inside the set, a few dozen bytes. A <code>boolean</code> grid covering ±10⁴ in both directions would need 20 001² entries, about 400 MB, so a set is the right tool here.</p>
<p><b>The brute force</b> compares point k with k earlier points: about n²/2 comparisons in total.</p>`,
  traceNote: `<p>The set grows by one point per move until the fifth move, which lands on (0, 1) again, the point reached by the first move. <code>add</code> returns <code>false</code> there, and the method stops without reading the last <code>S</code>.</p>`,
  wrong: [
    {
      id: "w1", label: "Forgetting to record the starting point", defect: "edge-case",
      find: "        visited.add(new Point(x, y));                     // the start counts as visited\n",
      replace: "",
      why: `<p>The invariant says the set holds every point visited so far, and (0, 0) is visited before any move. Without it, a walk that comes back to the start is never caught: on <code>"NS"</code> the set holds only (0, 1) when the walk returns to (0, 0), so the method returns <code>false</code>.</p>`,
      test: { a: ["NS"], e: true }
    },
    {
      id: "w2", label: "An int[] as the key", defect: "collection-trap",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean isPathCrossing(String path) {\n        Set<int[]> visited = new HashSet<>();            // arrays compare by identity\n        int x = 0, y = 0;\n        visited.add(new int[]{x, y});\n        for (char step : path.toCharArray()) {\n            switch (step) {\n                case 'N' -> y++;\n                case 'S' -> y--;\n                case 'E' -> x++;\n                case 'W' -> x--;\n                default -> throw new IllegalArgumentException(\"unknown step \" + step);\n            }\n            if (!visited.add(new int[]{x, y})) return true;\n        }\n        return false;\n    }\n}\n",
      why: `<p>Arrays do not override <code>equals</code> and <code>hashCode</code>, so two arrays are "equal" only if they are the same object. Every <code>new int[]{x, y}</code> is a new object, so <code>add</code> always succeeds and the method never finds a crossing. On <code>"NNS"</code> the walk returns to (0, 1), but the method returns <code>false</code>. A record, or a <code>String</code> or <code>long</code> built from the coordinates, compares by value.</p>`,
      test: { a: ["NNS"], e: true }, stress: true
    },
    {
      id: "w3", label: "Changing a key after adding it", defect: "collection-trap",
      code: "import java.util.*;\n\nclass Solution {\n    static final class Position {                        // mutable, with value-based equals and hashCode\n        int x, y;\n        @Override public boolean equals(Object o) { return o instanceof Position p && p.x == x && p.y == y; }\n        @Override public int hashCode() { return 31 * x + y; }\n    }\n\n    public boolean isPathCrossing(String path) {\n        Set<Position> visited = new HashSet<>();\n        Position pos = new Position();\n        visited.add(pos);                                // the same object is added and then changed\n        for (char step : path.toCharArray()) {\n            switch (step) {\n                case 'N' -> pos.y++;\n                case 'S' -> pos.y--;\n                case 'E' -> pos.x++;\n                case 'W' -> pos.x--;\n                default -> throw new IllegalArgumentException(\"unknown step \" + step);\n            }\n            if (!visited.add(pos)) return true;\n        }\n        return false;\n    }\n}\n",
      why: `<p>The set stores references, and each entry remembers the hash code its key had when it was added. Here every entry refers to the one <code>pos</code> object, so moving <code>pos</code> silently changes every key in the set. A lookup can now only match an entry by its stored hash code, and then compares <code>pos</code> with itself. Real revisits are still caught, which hides the bug in small tests, but two different points with the same hash code are taken for the same point. On this path, (1, 0) and (0, 31) both hash to 31, so the method reports a crossing that never happened. Never change an object while it is a key in a hash-based collection; a record's fields are final, so it cannot happen.</p>`,
      test: { a: ["ENNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNW"], e: false }
    },
    {
      id: "w4", label: "An old-style switch without break", defect: "other",
      code: "import java.util.*;\n\nclass Solution {\n    private record Point(int x, int y) {}\n\n    public boolean isPathCrossing(String path) {\n        Set<Point> visited = new HashSet<>();\n        int x = 0, y = 0;\n        visited.add(new Point(x, y));\n        for (char step : path.toCharArray()) {\n            switch (step) {                              // colon labels fall through without break\n                case 'N': y++;\n                case 'S': y--;\n                case 'E': x++;\n                case 'W': x--;\n            }\n            if (!visited.add(new Point(x, y))) return true;\n        }\n        return false;\n    }\n}\n",
      why: `<p>With colon labels, execution continues into the following cases until a <code>break</code>. An <code>'N'</code> therefore runs <code>y++</code>, <code>y--</code>, <code>x++</code> and <code>x--</code>, and the walk never leaves (0, 0). On <code>"N"</code> the first move "returns" to the start, and the method answers <code>true</code>. Java 21's arrow labels (<code>case 'N' -&gt; y++;</code>) never fall through.</p>`,
      test: { a: ["N"], e: false }
    }
  ],
  variations: [
    `<p><b>Robot Return to Origin (LeetCode 657).</b> Only the final position matters, so count north against south and east against west; no set is needed.</p>`,
    `<p><b>Walking Robot Simulation (LeetCode 874).</b> The obstacles go into a <code>HashSet</code> of points, a record or a packed <code>long</code>, which is checked before every step.</p>`,
    `<p><b>Packing a point into a long.</b> <code>((long) x &lt;&lt; 32) | (y &amp; 0xFFFFFFFFL)</code> gives each point a distinct <code>long</code>. Packing into an <code>int</code> such as <code>x * 100 + y</code> is a trap: (1, 0) and (0, 100) collide as soon as coordinates can reach 100.</p>`,
    `<p><b>Bounded grids (Number of Islands, LeetCode 200).</b> When the grid has a known size, a <code>boolean[][] visited</code> is faster and smaller than a set; a set of records is for unbounded or sparse coordinates like this walk.</p>`
  ],
  explain: `<p>"I start at the origin and follow the moves. I need to know whether I ever stand on a point I've visited before, and the start counts. A brute force keeps a list of points and compares each new point with all of them, O(n squared). Instead I keep a HashSet of visited points. The key matters in Java: I declare record Point with x and y, because a record's equals and hashCode compare the coordinates and its fields are final. An int array would compare by identity, so nothing would ever repeat. I add the origin first, then for each move I update x or y with an arrow switch, which can't fall through, and I call add with the new point. add returns false if the point is already in the set, and then I return true. The invariant is that the set holds every point visited so far, start included. That's O(n) expected time and O(n) space. I'd test 'NS' for a return to the start, a straight line, a square, and one move."</p>`,
  followups: [
    { q: "Can you avoid creating an object for every point?", a: "Pack each point into one long, for example ((long) x << 32) | (y & 0xFFFFFFFFL), and keep a HashSet<Long>. That still boxes; a primitive long hash set would avoid objects entirely. A boolean grid is not practical here: covering ±10⁴ in both directions needs about 400 MB." },
    { q: "Why does a record work as a key when an int[] does not?", a: "A record's equals and hashCode are generated from its components, so two records with the same coordinates are equal and hash alike. Arrays inherit equals and hashCode from Object, which use identity, so new int[]{0, 0} never equals another new int[]{0, 0}." }
  ],
  insight: {
    trigger: "Detect whether a walk, a state or a pair of coordinates repeats.",
    technique: "A HashSet of immutable value keys, such as a record, with add returning false on a repeat.",
    invariant: "The set holds every point visited so far, the start included.",
    trap: "Forgetting the start, using an int[] as the key, or changing a key after adding it."
  },
  related: ["P0217", "P0001", "P0200"]
};
