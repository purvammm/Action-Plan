export default {
  id: "RS35",
  source: "Rail Saathi original",
  site: "original",
  title: "Signal Grid",
  difficulty: "Hard",
  tier: 2,
  minutes: 40,
  patterns: ["state-bfs"],
  module: "m28",

  statement: `<p>Rail Saathi's track-inspection robot works in a large maintenance yard drawn as a grid of r rows and c columns. Every cell holds one character:</p>
<ul>
<li><code>#</code> a blocked cell, <code>.</code> open track, <code>S</code> the robot's starting cell, <code>T</code> the inspection terminal it must reach;</li>
<li><code>a</code> to <code>f</code> a signal key, <code>A</code> to <code>F</code> a locked signal.</li>
</ul>
<p>In one move the robot goes to the neighbouring cell up, down, left or right; it never leaves the yard and never enters a blocked cell. It may enter a locked signal only if it already carries the key with the same letter in lower case. Entering a key cell picks that key up, and keys are never used up: one key opens every signal of its letter, as often as needed. S and T are ordinary open cells.</p>
<p>Find the fewest moves that take the robot from S to T.</p>
<p><b>Input.</b> The first line holds r and c. Each of the next r lines holds c characters, one row of the yard.</p>
<p><b>Output.</b> One integer: the fewest moves from S to T, or −1 if T cannot be reached.</p>
<p><b>Constraints.</b> 1 ≤ r, c ≤ 300 · the grid contains exactly one S and exactly one T · only the characters listed above appear · a key letter may appear in several cells, and a signal may appear without its key · time limit 2 seconds</p>
<p><b>Program.</b> A <code>public class Main</code> that reads standard input and writes standard output.</p>`,
  examples: [
    { input: "1 5\nTA.Sa", output: "5", explain: `<p>The signal A stands between the robot and the terminal, and its key lies on the other side. The robot steps right to pick up the key, then walks back past its starting cell and through the signal: 1 + 4 = 5 moves.</p>` },
    { input: "1 4\nSaAT", output: "3", explain: `<p>The key is picked up on the first move, so the signal right after it is open: three moves in a straight line.</p>` },
    { input: "2 2\nSA\nAT", output: "-1", explain: `<p>Both cells next to the start are locked signals, and there is no key a anywhere, so the terminal cannot be reached.</p>` }
  ],

  contract: `<p><b>Input:</b> r and c, then the yard row by row. <b>Rules:</b> moves go to the four neighbours, never onto <code>#</code>; a signal <code>A</code>–<code>F</code> may be entered only while carrying its key; entering <code>a</code>–<code>f</code> picks up that key for good. <b>Output:</b> the fewest moves from S to T, or −1.</p>`,
  clarify: [
    { q: "Is a key used up when it opens a signal?", a: "No. Once picked up, a key opens every signal of its letter any number of times." },
    { q: "May the robot visit the same cell twice?", a: "Yes, and sometimes it must: it may walk to a key and come back the same way. That is why a cell alone does not describe the robot's situation." },
    { q: "Can a key letter appear more than once, or a signal have no key at all?", a: "Both can happen. Several cells may hold the same key, and a signal whose key is missing can never be opened." },
    { q: "Does reaching T early matter if there are keys left?", a: "No. The task ends as soon as the robot stands on T; it does not need any particular keys." }
  ],
  constraints: `<p>1 ≤ r, c ≤ 300 · exactly one S and one T · keys a–f and signals A–F · 2 seconds</p>`,
  target: `<p>The robot's situation is its cell together with the set of keys it carries. Six key letters give 2⁶ = 64 key sets, so there are at most 300 × 300 × 64 ≈ 5.8·10⁶ situations, each with four possible moves: about 2.3·10⁷ steps, fine for 2 seconds if the bookkeeping is array lookups. The same count rules out slow bookkeeping: storing millions of visited situations as strings in a <code>HashSet</code> costs far more per step than an array.</p>`,
  handExample: {
    input: "2 5\nS.A.T\n#a###",
    answer: "6",
    accept: ["6", "six"],
    explain: `<p>The key lies just below the corridor. The robot moves right (1), down onto the key (2), back up (3), and then through the signal A and on to T (6). Without the detour the signal stays locked.</p>`
  },
  six: {
    contract: "Fewest moves from S to T on a grid with walls, keys a–f and signals A–F; a signal may be entered only after its key has been picked up; −1 if T is unreachable.",
    constraints: "r, c ≤ 300 and six key letters: about 5.8·10⁶ (cell, key set) states, so array-based bookkeeping, O(64·r·c).",
    example: "S.A.T above #a###: down to the key and back, then through A: 6 moves.",
    brute: "Search over move sequences, letting the robot revisit a cell whenever its keys have changed: exponential in the worst case.",
    bottleneck: "A cell alone is not a state, because the same cell with different keys has different futures. With the key set as a 6-bit mask in the state there are only 64·r·c states, and BFS visits each once.",
    invariant: "States leave the queue in order of distance, and a (cell, keys) state is first queued with its fewest moves. It breaks if visited ignores the keys, if one key set is shared by every route, or if the key is added from the wrong cell."
  },
  hints: {
    h1: `<p>Is the robot's position enough to describe where it is in the search? When can it be useful to return to a cell you have already visited?</p>`,
    h2: `<p>Being on a cell with key a and being there without it are different situations. Make the state (cell, keys carried), with the keys as a 6-bit mask, and search the states instead of the cells. How many states are there?</p>`,
    idea: `<p>BFS over states <code>cell * 64 + mask</code>, with an <code>int[] dist</code> filled with −1 and an <code>int[]</code> queue. From a state, try the four neighbours: skip walls, skip a signal whose bit is not in the mask, and set the key's bit when entering a key cell. Record a state's distance when it is first queued. The first state on T to leave the queue gives the answer; if the queue runs out, print −1.</p>`
  },
  steps: [
    { label: "Read the yard", html: `<p>Read r and c, then the rows as <code>char[]</code> arrays with <code>BufferedReader</code>, and note the cells of S and T. Number the cells <code>i * c + j</code>.</p>` },
    { label: "Make the keys part of the state", html: `<p>Bit k of a 6-bit mask means "carrying key <code>'a' + k</code>". A state is <code>cell * 64 + mask</code>, so all 64·r·c states index straight into one <code>int</code> array.</p>` },
    { label: "Expand one state", html: `<p>For each of the four neighbours inside the yard: skip <code>#</code>; skip a signal <code>ch</code> in <code>A</code>–<code>F</code> when <code>(mask &amp; (1 &lt;&lt; (ch − 'A'))) == 0</code>; on a key cell the new mask is <code>mask | (1 &lt;&lt; (ch − 'a'))</code>, otherwise the mask is unchanged.</p>` },
    { label: "Run the BFS with distances in an array", html: `<p>Start from S with mask 0 at distance 0. When a neighbour state has <code>dist == −1</code>, set its distance to the current one plus 1 and queue it, so every state is queued at most once. When a state on T leaves the queue, print its distance.</p>` },
    { label: "Report failure", html: `<p>If the queue empties without reaching T, no sequence of moves gets there: print −1.</p>` }
  ],
  correctness: `<p><b>The state graph.</b> Join state (u, m) to state (v, m') when v is a neighbour of u, v is not blocked, v is not a signal whose key is missing from m, and m' is m plus the key on v, if any. By induction on the number of moves, every walk that obeys the rules, started on S with no keys, is a path in this graph from (S, 0) whose masks are exactly the keys picked up so far, and every such path is a legal walk. So the fewest moves to T is the shortest distance from (S, 0) to any state (T, m).</p>
<p><b>BFS.</b> Every edge has length 1. The queue holds states in order of non-decreasing distance, with at most two different distances in it at any time; a state is first discovered from a state one step closer, so its recorded distance is its shortest distance, and later discoveries cannot improve it. That is why marking a state when it is queued is safe.</p>
<p><b>Answer.</b> States leave the queue in distance order, so the first state on T to leave has the smallest distance among all key sets: it is the answer. If the queue empties, every state reachable from (S, 0) has been seen and none is on T, so −1 is correct.</p>`,
  complexity: `<p><b>Time.</b> Each of the at most 64·r·c states is queued and expanded once, with four neighbour checks of O(1) each: about 2.3·10⁷ checks for a 300 × 300 yard. Reading the grid is O(r·c).</p>
<p><b>Space.</b> Two <code>int</code> arrays of 64·r·c entries, the distances and the queue: 2 × 23 MB at the limits. Replacing them with a <code>HashSet&lt;String&gt;</code> of visited states allocates a string and a hash entry for every state; on the first performance test, where about 4.9 million states are reachable, that version does not finish within the time limit.</p>`,
  wrong: [
    {
      id: "w1", label: "Marking cells, not states, as visited", defect: "visited",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        int r = Integer.parseInt(st.nextToken()), c = Integer.parseInt(st.nextToken());\n        char[][] grid = new char[r][];\n        int start = -1, target = -1;\n        for (int i = 0; i < r; i++) {\n            grid[i] = in.readLine().trim().toCharArray();\n            for (int j = 0; j < c; j++) {\n                if (grid[i][j] == 'S') start = i * c + j;\n                else if (grid[i][j] == 'T') target = i * c + j;\n            }\n        }\n        boolean[] seen = new boolean[r * c];                           // one flag per cell, whatever the keys\n        ArrayDeque<int[]> queue = new ArrayDeque<>();                   // {cell, keys, moves}\n        seen[start] = true;\n        queue.add(new int[]{start, 0, 0});\n        int[] dr = {-1, 1, 0, 0}, dc = {0, 0, -1, 1};\n        while (!queue.isEmpty()) {\n            int[] s = queue.poll();\n            if (s[0] == target) { System.out.println(s[2]); return; }\n            int i = s[0] / c, j = s[0] % c;\n            for (int d = 0; d < 4; d++) {\n                int ni = i + dr[d], nj = j + dc[d];\n                if (ni < 0 || ni >= r || nj < 0 || nj >= c) continue;\n                char ch = grid[ni][nj];\n                if (ch == '#') continue;\n                if (ch >= 'A' && ch <= 'F' && (s[1] & (1 << (ch - 'A'))) == 0) continue;\n                int nkeys = (ch >= 'a' && ch <= 'f') ? s[1] | (1 << (ch - 'a')) : s[1];\n                int cell = ni * c + nj;\n                if (!seen[cell]) { seen[cell] = true; queue.add(new int[]{cell, nkeys, s[2] + 1}); }\n            }\n        }\n        System.out.println(-1);\n    }\n}\n",
      why: `<p>This is the plain grid BFS with the keys carried along. Because a cell is marked once for good, the robot can never come back to a cell with a new key. In the first example it picks up key a to the right of S, but S itself and the cell left of it were already marked on the way out, so the walk back to the signal is never explored and the answer becomes −1 instead of 5. The visited set must be indexed by (cell, keys).</p>`,
      testIndex: 1
    },
    {
      id: "w2", label: "One set of keys for the whole search", defect: "state-leak",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        int r = Integer.parseInt(st.nextToken()), c = Integer.parseInt(st.nextToken());\n        char[][] grid = new char[r][];\n        int start = -1, target = -1;\n        for (int i = 0; i < r; i++) {\n            grid[i] = in.readLine().trim().toCharArray();\n            for (int j = 0; j < c; j++) {\n                if (grid[i][j] == 'S') start = i * c + j;\n                else if (grid[i][j] == 'T') target = i * c + j;\n            }\n        }\n        boolean[] seen = new boolean[r * c];\n        ArrayDeque<int[]> queue = new ArrayDeque<>();                   // {cell, moves}\n        int keys = 0;                                                    // every key found by any route\n        seen[start] = true;\n        queue.add(new int[]{start, 0});\n        int[] dr = {-1, 1, 0, 0}, dc = {0, 0, -1, 1};\n        while (!queue.isEmpty()) {\n            int[] s = queue.poll();\n            if (s[0] == target) { System.out.println(s[1]); return; }\n            int i = s[0] / c, j = s[0] % c;\n            for (int d = 0; d < 4; d++) {\n                int ni = i + dr[d], nj = j + dc[d];\n                if (ni < 0 || ni >= r || nj < 0 || nj >= c) continue;\n                char ch = grid[ni][nj];\n                if (ch == '#') continue;\n                if (ch >= 'A' && ch <= 'F' && (keys & (1 << (ch - 'A'))) == 0) continue;\n                if (ch >= 'a' && ch <= 'f') keys |= 1 << (ch - 'a');      // shared by every route in the queue\n                int cell = ni * c + nj;\n                if (!seen[cell]) { seen[cell] = true; queue.add(new int[]{cell, s[1] + 1}); }\n            }\n        }\n        System.out.println(-1);\n    }\n}\n",
      why: `<p>BFS explores many routes at once, and a key found on one of them must not open signals on another. Here one shared variable records every key found anywhere. In the hidden test <code>a.S.AT</code>, the key is two cells to the left of S and the signal two cells to the right: as soon as the search reaches the key, the signal opens for the route on the right as well, and the program answers 3, although the robot really needs 7 moves (fetch the key, come back, then go right). Keys belong in the state of each route.</p>`,
      testIndex: 6
    },
    {
      id: "w3", label: "Taking the key from the cell being left", defect: "update-order",
      find: "                int nkeys = (ch >= 'a' && ch <= 'f') ? keys | (1 << (ch - 'a')) : keys;     // pick up a key",
      replace: "                char here = grid[i][j];\n                int nkeys = (here >= 'a' && here <= 'f') ? keys | (1 << (here - 'a')) : keys;   // the key of the cell being left",
      why: `<p>The key must be added to the mask of the state that <i>enters</i> the key cell. This version adds it only when the robot steps off the key cell, so while standing on the key the robot does not yet carry it, and a signal right next to the key stays locked. In <code>SaAT</code> the robot must step back onto S and onto the key a second time before the signal opens: 5 moves instead of 3. The state's mask must describe the keys carried <i>on</i> its cell.</p>`,
      testIndex: 4
    },
    {
      id: "w4", label: "Visited states as strings in a HashSet", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        int r = Integer.parseInt(st.nextToken()), c = Integer.parseInt(st.nextToken());\n        char[][] grid = new char[r][];\n        int si = 0, sj = 0;\n        for (int i = 0; i < r; i++) {\n            grid[i] = in.readLine().trim().toCharArray();\n            for (int j = 0; j < c; j++) if (grid[i][j] == 'S') { si = i; sj = j; }\n        }\n        Set<String> seen = new HashSet<>();                              // a new String for every state\n        ArrayDeque<int[]> queue = new ArrayDeque<>();                   // {row, col, keys, moves}\n        seen.add(si + \",\" + sj + \",0\");\n        queue.add(new int[]{si, sj, 0, 0});\n        int[] dr = {-1, 1, 0, 0}, dc = {0, 0, -1, 1};\n        while (!queue.isEmpty()) {\n            int[] s = queue.poll();\n            if (grid[s[0]][s[1]] == 'T') { System.out.println(s[3]); return; }\n            for (int d = 0; d < 4; d++) {\n                int ni = s[0] + dr[d], nj = s[1] + dc[d];\n                if (ni < 0 || ni >= r || nj < 0 || nj >= c) continue;\n                char ch = grid[ni][nj];\n                if (ch == '#') continue;\n                if (ch >= 'A' && ch <= 'F' && (s[2] & (1 << (ch - 'A'))) == 0) continue;\n                int nkeys = (ch >= 'a' && ch <= 'f') ? s[2] | (1 << (ch - 'a')) : s[2];\n                if (seen.add(ni + \",\" + nj + \",\" + nkeys)) queue.add(new int[]{ni, nj, nkeys, s[3] + 1});\n            }\n        }\n        System.out.println(-1);\n    }\n}\n",
      why: `<p>The search is right, and it is the version many people write first, because a string key is easy to build. But in the first performance test about 4.9 million states are reachable, and every one of them is built as a <code>String</code>, hashed and stored in a <code>HashSet</code> entry, while each neighbour check builds yet another string. Millions of small objects later, the run is stopped at the time limit. An <code>int</code> index <code>cell * 64 + mask</code> into one array does the same job with no allocation at all.</p>`,
      testIndex: 15
    }
  ],
  variations: [
    `<p><b>Shortest Path to Get All Keys (LeetCode 864).</b> The goal becomes holding every key rather than reaching a cell; the BFS over (cell, keys) is the same, and the answer is the first state whose mask is full.</p>`,
    `<p><b>Shortest Path in a Grid with Obstacles Elimination (LeetCode 1293).</b> A different extra state: how many walls the robot may still break. BFS over (cell, breaks left) has r·c·(k + 1) states.</p>`,
    `<p><b>Shortest Path Visiting All Nodes (LeetCode 847).</b> BFS over (node, set of nodes visited) on a small graph: the same idea of carrying a bitmask in the state.</p>`,
    `<p><b>Different move costs.</b> If entering a signal cost 5 moves, edges would no longer all have length 1, and plain BFS would fail. Dijkstra over the same states fixes it, or 0-1 BFS when every cost is 0 or 1; Labyrinth (CSES 1193) is the plain grid BFS this all starts from.</p>`
  ],
  explain: `<p>"The robot's cell isn't enough to describe its situation: standing on a cell with key a is different from standing there without it, and sometimes it has to walk back to a cell it already visited, after fetching a key. So my state is the cell together with the set of keys carried, as a six-bit mask, encoded as cell times sixty-four plus mask. With a 300 by 300 yard that's at most about five point eight million states, and every move costs one, so BFS over the states gives shortest distances. From a state I try the four neighbours, skip walls, skip a signal whose key bit isn't in the mask, and set the key bit when I enter a key cell. Distances live in an int array indexed by state, filled with minus one, and I set a state's distance when I queue it. The first time a state on T leaves the queue, that's the answer; if the queue empties, minus one. Time and memory are O of sixty-four times r times c, two int arrays of about twenty-three megabytes. I'd test a key behind the start, two copies of a key, a signal whose key is missing, and an unreachable terminal."</p>`,
  followups: [
    { q: "What if there were 20 key letters instead of 6?", a: "Then the state space would be r·c·2²⁰, about 10¹¹ here, far too large. You would first run one BFS from the start, from every key cell and from T to get the distances between them, and then do a bitmask DP over orders of picking up keys on that small graph. That only works when the number of key cells is small." },
    { q: "Why is it safe to mark a state as visited when it is queued, not when it is taken out?", a: "In BFS all edges have length 1, so the first time a state is discovered it comes from a state one step closer, and no later discovery can be shorter. Marking it on discovery keeps each state in the queue at most once. With different edge costs that argument fails, which is why Dijkstra marks a node only when it leaves the priority queue." }
  ],
  insight: {
    trigger: "A shortest path in which something collected along the way changes where you may go: keys, fuel, walls you may still break.",
    technique: "BFS over expanded states (position, bitmask), with distances in one int array indexed by position * 2^k + mask.",
    invariant: "A (cell, keys) state is first queued with its fewest moves, and states leave the queue in order of distance.",
    trap: "Marking cells instead of states, one key set shared by every route, adding the key from the wrong cell, and string-keyed hash sets for millions of states."
  },
  related: ["P0864", "P1293", "CSES1193", "P0994"]
};
