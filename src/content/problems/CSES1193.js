export default {
  id: "CSES1193",
  source: "CSES 1193",
  site: "cses",
  num: 1193,
  title: "Labyrinth",
  url: "https://cses.fi/problemset/task/1193",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["graph-traversal", "io"],
  module: "m18",

  contract: `<p><b>Input:</b> the first line holds n and m; then come n lines of m characters: <code>.</code> floor, <code>#</code> wall, <code>A</code> the start and <code>B</code> the end, with exactly one A and one B. <b>Output:</b> <code>NO</code> if B cannot be reached from A by steps left, right, up and down onto non-wall squares. Otherwise <code>YES</code>, then the length of a shortest path, then the path itself as a string of the letters <code>L</code>, <code>R</code>, <code>U</code> and <code>D</code>. If several shortest paths exist, any one of them is accepted. The program is a <code>public class Main</code> reading standard input, as on the CSES judge.</p>`,
  clarify: [
    { q: "Can a path cross A or B like floor?", a: "Yes, only # blocks a step. A is where the path starts and B where it ends." },
    { q: "Which shortest path should I print?", a: "Any. The course checker replays your moves from A and accepts any path of the shortest length that stays on the map, never steps on a wall and ends on B. Its performance tests compare a hash of the output instead, so their maps are built to have exactly one shortest path, or none." },
    { q: "How long can the path be?", a: "About half the squares: a winding corridor on a 1000 × 1000 map needs 500 498 moves. Building that string must take linear time." },
    { q: "Is the map surrounded by walls?", a: "Not necessarily. The edges of the map are the limits, and A or B may lie on the border." }
  ],
  constraints: `<p>1 ≤ n, m ≤ 1000 · exactly one <code>A</code> and one <code>B</code></p>`,
  target: `<p>10⁶ squares within 1 s, including the start-up of the JVM. All steps cost the same, so breadth-first search finds shortest paths in O(n·m). The output can be 5·10⁵ letters long, so building the path must be O(L) as well: inserting each letter at the front costs about L²/2 ≈ 1.25·10¹¹ character copies on the winding corridor.</p>`,
  handExample: {
    input: "3 4\n.A.#\n.#..\n...B",
    answer: "YES 4 RDDR",
    accept: ["YES 4 RDDR", "YES 4 RDRD", "YES, 4, RDDR", "YES, 4, RDRD"],
    explain: `<p>From A at (0, 1) the way right then down is open: R to (0, 2), D to (1, 2), and then either D, R or R, D to reach B at (2, 3). Both take 4 moves. Going left round the wall at (1, 1) takes 6. A and B are 2 rows and 2 columns apart, so no path can be shorter than 4.</p>`
  },
  six: {
    contract: "Print NO, or YES, the shortest length and one shortest path in L, R, U, D from A to B; any shortest path is accepted.",
    constraints: "n, m ≤ 1000: an O(n·m) BFS within 1 s; the path can be about 5·10⁵ moves, so build it in O(L).",
    example: "The 5 × 7 corridor map → YES, 7, RRDDRRR.",
    brute: "A DFS that tries every path and keeps the shortest is exponential. A BFS that stores the whole path string in every queue entry costs O(n·m·L) characters.",
    bottleneck: "Storing whole paths copies the same prefixes again and again. BFS needs only one byte per square, the move that first reached it, and the path can be read backwards from B at the end.",
    invariant: "Squares leave the queue in order of their distance from A, each is queued once, and move[s] is the last step of a shortest route to s. It breaks with a stack instead of a queue (no longer shortest), with a path read back from B but not reversed, and with letters inserted at the front."
  },
  hints: {
    h1: `<p>Every step costs the same and you want the fewest steps. Which search finds shortest paths in that case, and what must it remember so that you can print the path afterwards, not only its length?</p>`,
    h2: `<p>Run a BFS from A and mark a square when it is queued. For each square, record the move that first reached it: one byte, U, D, L or R. When B has been reached, how do you turn those records into the path, and in which order do the letters come out?</p>`,
    idea: `<p>BFS over squares encoded as <code>r * m + c</code> with an <code>int[]</code> queue, and <code>byte[] move</code> set to −1 for "not reached". Stop when B is reached; if it never is, print NO. Otherwise walk back from B: append the letter of <code>move[cell]</code>, then step back against that move, until you reach A. Reverse the <code>StringBuilder</code> once and print YES, its length and the path.</p>`
  },
  steps: [
    { label: "Read the map and find A and B", html: `<p>Read the size with a <code>StringTokenizer</code> and each line with <code>BufferedReader.readLine()</code>, noting A and B as <code>r * m + c</code> while the lines come in.</p>` },
    { label: "BFS from A, one byte per square", html: `<p><code>byte[] move</code> holds −1 for squares not reached yet; A gets a dummy value 4. The queue is an <code>int[n * m]</code> with a head and a tail index: no objects and no resizing.</p>` },
    { label: "Record the move when a square is queued", html: `<p>For each neighbour that is on the map, not a wall and not reached, set <code>move[next] = d</code>, which both marks it and remembers how it was reached, and queue it. Stop as soon as B has a move.</p>` },
    { label: "Walk back from B", html: `<p>From B, append the letter of <code>move[cell]</code> and undo that move: <code>cell -= dr[d] * m + dc[d]</code>. The walk ends at A after exactly the shortest length, and it produces the moves last-first.</p>` },
    { label: "Reverse once, print once", html: `<p><code>path.reverse()</code> is O(L). Put <code>YES</code>, the length and the path into one <code>StringBuilder</code> and print it with a single call.</p>` }
  ],
  correctness: `<p><b>BFS gives shortest routes.</b> Let dist(s) be the fewest moves from A to s. The queue always holds squares in non-decreasing order of dist, with at most two consecutive values, because each square polled at distance d queues only squares not reached before, at distance d + 1. When a square s is first queued from a polled square u, dist(s) = dist(u) + 1: it cannot be smaller, since every square at a smaller distance was polled before u and would have discovered s first if it were next to s. So by induction, the route to u followed by the move <code>move[s]</code> is a shortest route to s.</p>
<p><b>The printed path.</b> Walking back from B undoes one recorded move at a time, and each undo goes to a square whose distance is exactly one less, so the walk reaches A after dist(B) moves. Reversed, the letters form a route from A to B of length dist(B), which is the shortest possible.</p>
<p><b>NO is right.</b> If the queue empties before B is reached, every square reachable from A was queued: a reachable square has a reachable neighbour one step closer to A, which discovers it when polled. So B is not reachable.</p>`,
  complexity: `<p><b>Time:</b> reading is O(n·m) characters. Each square is queued and polled at most once, with four neighbour checks: O(n·m). The walk back and the reversal are O(L) with L ≤ n·m. The output is one string of about L + 15 characters, written once.</p>
<p><b>Space:</b> the map as <code>char</code> (2 bytes per square), <code>move</code> (1 byte) and the queue (4 bytes): about 7 MB for 10⁶ squares, against CSES's 512 MB.</p>
<p><b>Path building:</b> putting each new letter in front of the path, by string concatenation or by <code>StringBuilder.insert(0, …)</code>, copies everything built so far every time: about L²/2 ≈ 1.25·10¹¹ character copies for L = 500 498.</p>`,
  wrong: [
    {
      id: "w1", label: "Prepending each letter to a String", defect: "too-slow",
      find: "        StringBuilder path = new StringBuilder();\n        for (int cell = end; cell != start; ) {           // walk back from B: the last step comes first\n            int d = move[cell];\n            path.append(letter[d]);\n            cell -= dr[d] * m + dc[d];\n        }\n        path.reverse();                                   // one O(L) reversal instead of L inserts at 0\n",
      replace: "        String path = \"\";\n        for (int cell = end; cell != start; ) {           // walk back from B: the last step comes first\n            int d = move[cell];\n            path = letter[d] + path;                      // a new String: the whole path copied every step\n            cell -= dr[d] * m + dc[d];\n        }\n",
      why: `<p>Putting the new letter in front avoids the reversal, but <code>letter[d] + path</code> creates a new <code>String</code> and copies the whole path built so far. For the winding corridor that is 1 + 2 + … + 500 498 ≈ 1.25·10¹¹ character copies, far past the 1 s limit, although the BFS itself is fast. <code>StringBuilder.insert(0, …)</code> is the same mistake in a quicker form: it still shifts every character already there. Append, then reverse once.</p>`,
      testIndex: 14
    },
    {
      id: "w2", label: "Printing the walk back without reversing it", defect: "contract",
      find: "        path.reverse();                                   // one O(L) reversal instead of L inserts at 0\n",
      replace: "",
      why: `<p>Walking back from B produces the moves last-first. Printed as they are, they describe the path backwards but are read forwards from A: on the 5 × 7 map the output is RRRDDRR instead of RRDDRRR, and the third move already walks into a wall. The length line is still right, which is why a check of the length alone does not catch it.</p>`,
      testIndex: 1
    },
    {
      id: "w3", label: "A stack instead of a queue", defect: "wrong-technique",
      find: "            int cell = queue[head++], r = cell / m, c = cell % m;",
      replace: "            int cell = queue[--tail], r = cell / m, c = cell % m;      // newest square first: depth-first",
      why: `<p>Taking the newest square instead of the oldest turns the queue into a stack. The search still reaches B, but along whatever route it followed first, and that route need not be short: on the 3 × 4 map with B two squares below A, it runs along the top row first and arrives after 8 moves instead of 2. Only first-in, first-out order guarantees that squares are reached in order of distance.</p>`,
      testIndex: 9
    }
  ],
  variations: [
    `<p><b>Message Route (CSES 1667):</b> the same BFS with a parent per vertex on a general graph of 10⁵ computers; print the computers on a shortest route.</p>`,
    `<p><b>Shortest Path in Binary Matrix (LeetCode 1091):</b> eight directions instead of four, and the length counted in cells; the same layered BFS.</p>`,
    `<p><b>Monsters (CSES 1194):</b> a multi-source BFS from all monsters first gives every square the time a monster could arrive; then a BFS from A may enter a square only if it gets there strictly earlier.</p>`,
    `<p><b>The alphabetically smallest shortest path:</b> run the BFS from B to get every square's distance to B, then walk from A, always taking the first letter in alphabetical order that moves one step closer to B.</p>`
  ],
  explain: `<p>"Every step costs the same and I need the fewest steps, so it's breadth-first search from A, which reaches squares in order of distance. I also have to print the path, so for each square I store the move that first reached it, one byte, and I set it at the moment I queue the square, which doubles as the visited mark. Squares are stored as r times m plus c in an int array used as the queue, so there are no objects for a million squares. As soon as B has a move I stop. If it never gets one, I print NO. Otherwise I walk back from B, appending the letter and undoing the move, until I'm at A. That gives the letters last-first, so I reverse the builder once, which is linear; inserting at the front instead would be quadratic, and the path can be half a million moves. The invariant is that each square's stored move ends a shortest route to it, because BFS discovers a square from a neighbour exactly one step closer. It's O(n times m) time and about seven megabytes. I'd test a walled-in A, B next to A, a map with many shortest paths, and the long winding corridor."</p>`,
  followups: [
    { q: "What if each square had its own cost to enter?", a: "Then the fewest steps is no longer the cheapest, and BFS order is wrong. Use Dijkstra with a PriorityQueue over squares, or 0-1 BFS with an ArrayDeque if the costs are only 0 and 1 (M20)." },
    { q: "Could you count the shortest paths instead of printing one?", a: "Yes, in the same BFS: ways[s] is the sum of ways[u] over neighbours u with dist(u) = dist(s) − 1, taken modulo a prime because it grows fast. Printing them all is hopeless: between opposite corners of an open k × k grid there are C(2k − 2, k − 1) of them." }
  ],
  insight: {
    trigger: "Fewest steps on a grid or graph, and the route itself must be printed.",
    technique: "BFS from the start that stores, for each square, the move (or parent) that first reached it; walk back from the end and reverse once.",
    invariant: "Squares leave the queue in order of distance, and move[s] is the last step of a shortest route to s.",
    trap: "A stack instead of a queue, printing the walk back without reversing it, prepending letters (quadratic), and storing a whole path in every queue entry."
  },
  related: ["CSES1192", "P1091", "P0994", "P0127"]
};
