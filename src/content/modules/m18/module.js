// Module 18 · Graph foundations and traversal: module-level content. The lessons live in
// m18-l1.js … m18-l6.js next to this file. Lab outputs were recorded with Java 21.0.13 (Amazon
// Corretto) on the course build machine (Intel Xeon Platinum 8488C, 8 vCPUs, Linux), using the
// judge-style package the build writes to labs/m18/CSES1192/ and labs/m18/GridDepth.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;
const java = s => `<pre><code>${esc(s)}</code></pre>`;

const STUB_RUN = `$ bash run-tests.sh
FAIL  01               34 ms
      first difference at token 1: expected 4, got (end of output)
FAIL  02               35 ms
      first difference at token 1: expected 1, got (end of output)
...
FAIL  10               34 ms
      first difference at token 1: expected 2, got (end of output)
FAIL  11               34 ms
FAIL  12               32 ms
FAIL  13               31 ms
FAIL  14               33 ms

0 of 14 tests passed. Paste this line into the course page:
RESULT CSES1192 s0cm4sfd 0/14 00000000000000 0ofly2e`;
const GOOD_RUN = `$ bash run-tests.sh
PASS  01               35 ms
PASS  02               34 ms
PASS  03               34 ms
PASS  04               33 ms
PASS  05               36 ms
PASS  06               35 ms
PASS  07               37 ms
PASS  08               35 ms
PASS  09               36 ms
PASS  10               34 ms
PASS  11               88 ms
PASS  12               86 ms
PASS  13               87 ms
PASS  14               85 ms

14 of 14 tests passed. Paste this line into the course page:
RESULT CSES1192 s0cm4sfd 14/14 11111111111111 1ixlo5c`;
const REC_RUN = `$ bash run-tests.sh
PASS  01               36 ms
...
PASS  10               38 ms
TLE   11             1022 ms
      stopped after 1 s (time limit)
TLE   12             1021 ms
      stopped after 1 s (time limit)
PASS  13               90 ms
PASS  14               77 ms

12 of 14 tests passed. Paste this line into the course page:
RESULT CSES1192 s0cm4sfd 12/14 11111111110011 1gorx5m`;
const REC_LIMIT_RUN = `$ LIMIT=5 bash run-tests.sh
PASS  01               37 ms
...
PASS  10               54 ms
PASS  11             2321 ms
PASS  12             1274 ms
PASS  13               93 ms
PASS  14               75 ms

14 of 14 tests passed. Paste this line into the course page:
RESULT CSES1192 s0cm4sfd 14/14 11111111111111 1ixlo5c`;
const HAND_RUN = `$ java -cp build Main < tests/11.in
Exception in thread "main" java.lang.StackOverflowError
	at Main.fill(Main.java:26)
	at Main.fill(Main.java:26)
	at Main.fill(Main.java:26)
...`;
const DEPTH_RUN = `$ java --source 21 GridDepth.java
Java 21.0.13.1, recursive flood fill of an all-floor 1000 x 1000 map (depth up to 1000000)
  1. main thread:                 StackOverflowError at depth 9940
  2. 512 MB thread, first run:    done, depth 1000000, 2762 ms
  3. 512 MB thread, second run:   done, depth 1000000, 28 ms
  4. explicit int[] stack:        done, 1000000 squares, 20 ms

$ java --source 21 GridDepth.java 150
Java 21.0.13.1, recursive flood fill of an all-floor 150 x 150 map (depth up to 22500)
  1. main thread:                 StackOverflowError at depth 6204
  2. 512 MB thread, first run:    done, depth 22500, 1 ms
  3. 512 MB thread, second run:   done, depth 22500, 0 ms
  4. explicit int[] stack:        done, 22500 squares, 3 ms

$ java -Xss64m --source 21 GridDepth.java
Java 21.0.13.1, recursive flood fill of an all-floor 1000 x 1000 map (depth up to 1000000)
  1. main thread:                 done, depth 1000000, 2435 ms
  2. 512 MB thread, first run:    done, depth 1000000, 22 ms
  3. 512 MB thread, second run:   done, depth 1000000, 21 ms
  4. explicit int[] stack:        done, 1000000 squares, 23 ms`;

const PLANT = `// planted: replace the explicit stack with one nested call per floor square
static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
static char[][] map;   // make the map, n and m static fields so that fill can see them
static int n, m;

static void fill(int r, int c) {
    map[r][c] = '#';
    for (int[] d : DIRS) {
        int nr = r + d[0], nc = c + d[1];
        if (nr >= 0 && nr < n && nc >= 0 && nc < m && map[nr][nc] == '.') fill(nr, nc);
    }
}
// in main, for every floor square found by the scan:  rooms++; fill(r, c);`;

export default {
  id: "m18",

  intro: `<p>Most of the difficulty in a graph problem is seeing the graph. Statements talk about rooms and keys, cities and flights, words one letter apart, cells of a map, crew members who clash; the algorithms you need are few. This module therefore starts with modelling and representation: name the vertices, the edges and the question, then store the graph the way Java handles best, with measured costs (lesson 18.1). It then builds the two searches everything else uses: depth-first search with white, grey and black vertices, the right moment to mark a vertex, and what recursion costs on a large grid (18.2); breadth-first search with the proof that its layers are distances, many sources at once, and layer-by-layer rounds (18.3). Three lessons apply them: searching inwards from the border or the target instead of outwards from every cell (18.4), searching over states when a place alone does not describe your situation (18.5), and two-colouring and cycle detection in undirected and directed graphs (18.6). It builds on queues and the BFS loop from lesson 11.6, tree recursion from M14, search from M17, and judge-style input and deep recursion from lesson 2.6.</p>
<p>Two practice sessions run CSES problems in Java with judge-style input. The first, after lesson 18.3, pairs <a href="#/problem/CSES1192">Counting Rooms</a> with <a href="#/problem/CSES1193">Labyrinth</a>, which also asks for the route. The second, after lesson 18.6, is <a href="#/problem/CSES1668">Building Teams</a>, then <a href="#/problem/P0133">Clone Graph</a>. The lab runs Counting Rooms end to end through the judge-style harness, then plants the recursive flood fill and measures, on your machine, how deep the recursion goes, what the default stack holds, and what a million nested calls cost.</p>`,

  objectives: [
    "Turn a statement into a graph by naming its vertices, its edges (directed or not, weighted or not) and the graph question, and build it in Java as List<List<Integer>>, List<List<int[]>> or degree-sized arrays, choosing with measured time and memory costs.",
    "Write recursive and iterative DFS and BFS from a blank editor in Java 21, mark vertices at the right moment, and decide with numbers when recursion depth on a large grid requires an explicit stack.",
    "Prove that BFS layers are shortest distances, and solve nearest-source, spreading and shortest-route problems with multi-source BFS, layer-by-layer rounds and parent pointers.",
    "Answer \"which cells can reach the border or a target?\" with one boundary-first or reversed search, reversing the move rule when moves are one-way, and label regions for follow-up questions.",
    "Design the state of a BFS over states (position plus the extra information that changes the next moves), estimate the number of states, and mark visits per state.",
    "Two-colour a graph and explain the odd-cycle argument, and detect cycles in undirected graphs (parent check) and directed graphs (white, grey and black).",
    "Run a judge-style graph program through the course harness and read its RESULT line, time limits and stack-overflow failures."
  ],

  quiz: [
    { type: "single", q: "Snakes and Ladders (909): which graph do you search?",
      options: [
        { t: "Vertices are squares 1 to n²; from each square, edges to the next one to six squares, each replaced by its snake or ladder end if it has one", ok: true, why: "A die roll is one move to one of six squares, and landing on a snake or ladder is part of the same move, so the fewest rolls is a BFS from square 1." },
        { t: "Vertices are the snakes and ladders; edges join those that overlap", ok: false, why: "Most squares have no snake or ladder, and the moves between them are the die rolls, which this graph leaves out." },
        { t: "A grid graph with edges between squares that share a side", ok: false, why: "The board is drawn as a grid, but a move is a roll of one to six along the numbering, not a step to a neighbouring cell." }
      ] },
    { type: "match", q: "Match each layout with the memory per neighbour entry measured by AdjacencyTiming.java (V = 2·10⁵, E = 10⁶).",
      pairs: [
        ["List<List<Integer>>", "24.7 bytes"],
        ["List<List<int[]>> with weights", "34.1 bytes"],
        ["int[][] sized from the degrees", "6.2 bytes"],
        ["CSR start[] and to[]", "4.6 bytes"]
      ],
      why: "A boxed entry pays for a reference, an Integer object and ArrayList's spare room; an int[] {to, w} entry is a 24-byte object plus its reference; the flat layouts store 4 bytes per entry plus a little per vertex." },
    { type: "single", q: "A recursive flood fill (neighbours down, up, right, left) runs on an all-floor 1000 × 1000 map on the main thread with Java's default 1 MB stack. What happens?",
      options: [
        { t: "StackOverflowError: the recursion needs 10⁶ nested calls, and the default stack held only about 6 000 to 12 000 of them in measured runs", ok: true, why: "On an open map the fill snakes through the columns and never returns until the end, so the depth equals the number of cells." },
        { t: "It finishes, because each call returns after checking four neighbours", ok: false, why: "Each call returns only after the calls it makes have returned; the first neighbour's call is made before the others are checked, so the calls nest." },
        { t: "It finishes but takes about 2 s", ok: false, why: "That was the result with a 64 MB or larger stack, where the first deep run took 2.0 to 2.8 s; with 1 MB it never gets that far." }
      ] },
    { type: "multi", q: "Which statements about depth-first search are true?",
      options: [
        { t: "During a recursive DFS, the grey vertices are exactly the calls on the stack", ok: true, why: "A vertex turns grey on entry and black on exit, and calls nest, so the grey vertices form the current path." },
        { t: "An iterative DFS that marks vertices when they are pushed puts each vertex on the stack at most once", ok: true, why: "A vertex is pushed only while unmarked and is marked at the push, so a second push is impossible." },
        { t: "The first path DFS finds to a vertex has the fewest edges", ok: false, why: "DFS follows whatever path it tries first; only BFS's first-in, first-out order gives fewest-edge paths." },
        { t: "A single DFS from vertex 0 labels every component of the graph", ok: false, why: "A search reaches only its own component; the outer loop over unmarked vertices starts one search per component." }
      ] },
    { type: "order", q: "Put the steps of the proof that BFS distances are correct in order.",
      items: [
        "Every dist value BFS writes is the length of a real path, so dist[v] ≥ δ(v)",
        "The queue stays sorted by dist and spans at most two values, so vertices leave in nondecreasing dist",
        "Suppose some vertex is wrong and pick a wrong v with the smallest true distance k",
        "Its predecessor u on a shortest path is correct, with dist[u] = k − 1",
        "When u is polled, v gets k or already has at most k, so dist[v] = k: a contradiction"
      ],
      why: "The two facts come first; the minimal counterexample then has a correct predecessor whose poll forces the right value, using the sorted queue for the case where v was discovered earlier." },
    { type: "single", q: "All rotten cells spread to their neighbours every minute at the same time. Why must every rotten cell start in the queue before the BFS begins?",
      options: [
        { t: "The minute a cell is reached is its distance to the nearest source, and seeding all sources is a BFS from one imagined vertex joined to all of them", ok: true, why: "With all sources at distance 0, the layers are distances to the nearest source, which is exactly the minute of arrival." },
        { t: "To make the search faster; one search per source in turn gives the same answer more slowly", ok: false, why: "Running them one after another gives the first source's distances, not the nearest source's: on [[2, 1, 1, 1, 2]] the answer becomes 3 instead of 2 (P0994#w3)." },
        { t: "Because ArrayDeque must be filled before polling", ok: false, why: "ArrayDeque accepts offers at any time; the reason is correctness, not the API." }
      ] },
    { type: "short", q: "In Shortest Path in Binary Matrix (1091) a clear path from the top-left to the bottom-right cell makes 4 moves. What length does the problem expect you to return?",
      answers: ["5", "five"], why: "The length counts the cells visited, start and end included, so a path of 4 moves has 5 cells; returning the moves is the classic off-by-one." },
    { type: "single", q: "Yard tracks are one-way. Which search finds every siding that can send a rake to the depot?",
      options: [
        { t: "One BFS from the depot over the tracks reversed", ok: true, why: "A siding reaches the depot exactly when the depot reaches it in the reversed graph; OneWayDepot.java found the same six sidings in 6 polls instead of 30." },
        { t: "One BFS from the depot over the tracks as given", ok: false, why: "That lists the sidings the depot can reach, which for one-way tracks is a different set ([0, 1, 7] instead of six sidings in the lesson's example)." },
        { t: "One BFS from each siding, stopping at the depot", ok: false, why: "Correct but O(V·(V + E)); the reversed search does the work once." }
      ] },
    { type: "multi", q: "Which statements about boundary-first searches are true?",
      options: [
        { t: "Seed every open cell on all four sides of the border at once", ok: true, why: "A pocket that opens onto any side can be left; seeding only two sides counts it as enclosed (BorderBug.java)." },
        { t: "If water flows to cells that are not higher, the reverse search from the coast steps to cells that are not lower", ok: true, why: "The search walks the flow backwards, so the comparison flips and keeps the equality case: >=." },
        { t: "The open cells the search never reaches are exactly the enclosed ones", ok: true, why: "With symmetric moves, unreached means no path to the border." },
        { t: "The search costs O((R·C)²) because every cell is a source", ok: false, why: "Each cell is queued at most once whatever the number of sources: O(R·C)." }
      ] },
    { type: "short", q: "A 10 × 10 grid holds 4 different keys, and a BFS state is (cell, set of keys held). How many states can there be at most?",
      answers: ["1600", "1 600", "1,600", "100*16", "10*10*16"], why: "100 cells times 2⁴ = 16 key sets: 1 600 states." },
    { type: "single", q: "Why does Dijkstra with one done flag per city fail on Cheapest Flights Within K Stops (787)?",
      options: [
        { t: "A city is finalised at its cheapest arrival, which may have used up the allowed flights, so a dearer arrival with flights left is discarded", ok: true, why: "The state is (city, flights used); with a flag per city the search can return −1 when a route exists (P0787#w2)." },
        { t: "Dijkstra cannot handle prices of different sizes", ok: false, why: "Different positive prices are exactly what Dijkstra handles; the problem is the limit on flights." },
        { t: "The PriorityQueue is too slow for 100 cities", ok: false, why: "100 cities and about 5 000 flights are tiny; the answer is wrong, not slow." }
      ] },
    { type: "single", q: "BFS two-colouring finds an edge u–v whose ends have the same colour. What does that prove?",
      options: [
        { t: "The graph has a cycle of odd length, so no split into two sides exists", ok: true, why: "Same colour means the same layer parity, and the two tree paths to the common ancestor plus the edge form an odd cycle." },
        { t: "The search started at the wrong vertex and must be rerun from another one", ok: false, why: "The colouring is forced once the first vertex of a component is fixed; any start gives the same verdict." },
        { t: "The graph has a cycle, but it may still be bipartite", ok: false, why: "Even cycles are allowed; this cycle is odd, and an odd cycle rules out every two-colouring." }
      ] },
    { type: "match", q: "Match each problem with the technique this module uses for it.",
      pairs: [
        ["Is Graph Bipartite? (785)", "BFS two-colouring from every uncoloured vertex"],
        ["Course Schedule (207)", "directed cycle check: an edge to a grey vertex"],
        ["Find Eventual Safe States (802)", "three colours: vertices that finish black are safe"],
        ["Word Ladder (127)", "BFS over words, neighbours by one-letter changes in a HashSet"],
        ["Pacific Atlantic Water Flow (417)", "two reversed searches from the coasts"]
      ],
      why: "Each problem names its graph question differently: a split into two sides, a dependency loop, paths that avoid cycles, fewest one-letter steps, and reachability of a target set." },
    { type: "single", q: "In the lab, the recursive Counting Rooms ran under the course runner, which starts Java with a 64 MB stack. What did the recorded runs show?",
      options: [
        { t: "Correct answers, but the open map took over 2 s against a 1 s limit; with the default stack the same test threw StackOverflowError", ok: true, why: "The deep recursion survives with 64 MB but is slow the first time; with 1 MB it overflows. The explicit stack needed about 85 ms per large test, JVM start-up included." },
        { t: "Wrong answers on every large test", ok: false, why: "The recursion counts rooms correctly whenever it finishes; LIMIT=5 bash run-tests.sh passed all 14 tests." },
        { t: "All 14 tests passed within the 1 s limit", ok: false, why: "Test 11, the open 1000 × 1000 map, stopped at the limit in every recorded run, and test 12 did in some." }
      ] }
  ],

  lab: {
    title: "Counting Rooms end to end, then a million nested calls",
    problem: "CSES1192",
    files: ["labs/m18/GridDepth.java"],
    goal: `<p>Run the judge-style harness for <a href="#/problem/CSES1192">Counting Rooms</a> (CSES 1192, practice session 1) from the empty stub to a verified RESULT line with your own solution. Then plant the recursive flood fill, predict what the harness reports, and measure on your own machine what the lessons quoted: how deep the recursion goes on an open map, how many calls the default stack holds, and how long a million nested calls take with enough stack. Do this lab after practice session 1, with your iterative solution.</p>`,
    setup: `<p>You need JDK 21 or newer with both <code>java</code> and <code>javac</code> on the PATH (the runner compiles your <code>Main.java</code>), as in the M2 lab; in WSL you also need <code>bash</code>, and on Windows you can use PowerShell instead. Download <code>CSES1192.zip</code> with the button on this page and unzip it into an empty folder: it holds <code>Main.java</code> (the empty stub), <code>tests/</code> with ten small tests and four generated 1000 × 1000 maps, <code>Checker.java</code>, <code>Gen.java</code>, <code>run-tests.sh</code>, <code>run-tests.ps1</code> and a <code>README.txt</code>. The same files are in the repository under <code>labs/m18/CSES1192/</code>. Download <code>GridDepth.java</code> from the starter files below into any folder; it is also in <code>labs/m18/</code>.</p>`,
    steps: [
      `<p>Check the tools. Both must report version 21 or newer:</p><pre><code class="language-bash">java -version
javac -version</code></pre>`,
      `<p>Run the stub before writing any code, to check the runner on its own. In WSL, from the unzipped folder:</p><pre><code class="language-bash">bash run-tests.sh</code></pre><p>On Windows, in PowerShell:</p><pre><code class="language-bash">powershell -ExecutionPolicy Bypass -File run-tests.ps1</code></pre><p>All 14 tests fail because the stub prints nothing, and the last line is a RESULT line with <code>0/14</code>. The first run also generates the four large maps <code>tests/11.in</code> to <code>tests/14.in</code> from <code>Gen.java</code>.</p>`,
      `<p>Write three things in your notes before you run any code: the expected outputs of tests 01 to 04 (open <code>tests/01.in</code> to <code>04.in</code> and count the rooms by hand), the number of nested calls a recursive fill would need on test 11, a 1000 × 1000 map with no walls, and which of the four large tests you expect to be the slowest for your solution.</p>`,
      `<p>Replace <code>Main.java</code> with your Counting Rooms solution from practice session 1 (keep <code>public class Main</code>, reading standard input), run the same command again, and paste the RESULT line into the "Run it locally" box on the Counting Rooms page.</p>`,
      `<p>Plant the recursion. Change your solution so that the scan calls this recursive <code>fill</code> for every new room instead of using an explicit stack:</p>${java(PLANT)}<p>Before running, predict: which tests pass, which fail, and how? The runner starts Java with <code>-Xss64m</code>, a 64 MB stack. Then run the tests twice, with the normal 1 s limit and with a 5 s limit:</p><pre><code class="language-bash">bash run-tests.sh
LIMIT=5 bash run-tests.sh</code></pre><p>(On Windows: <code>powershell -ExecutionPolicy Bypass -File run-tests.ps1 -Limit 5</code> for the second run.)</p>`,
      `<p>Run the open map by hand with Java's default stack, as a judge that does not raise the stack size would:</p><pre><code class="language-bash">java -cp build Main &lt; tests/11.in</code></pre><p>(On Windows: <code>cmd /c "java -cp build Main &lt; tests\\11.in"</code>.) Then restore your iterative solution and run the tests once more: they must pass again.</p>`,
      `<p>Measure the depth and the cost on your machine. <code>GridDepth.java</code> fills an all-floor map four ways: recursively on the main thread, recursively on a thread that asks for a 512 MB stack (twice), and with an explicit <code>int[]</code> stack:</p><pre><code class="language-bash">java --source 21 GridDepth.java
java --source 21 GridDepth.java 150
java -Xss64m --source 21 GridDepth.java</code></pre><p>Write down the depth at which the main thread overflowed in each run and the times of rows 2 to 4.</p>`,
      `<p>Write an insight card for Counting Rooms: the trigger is "count regions of a large character map from standard input", the technique is a scan plus a flood fill with an <code>int[]</code> stack of cells <code>r * m + c</code>, marked when pushed, the invariant is "every cell on the stack is floor of the current room and already marked", and the trap is "recursion one call per square: StackOverflowError with the default stack, over 2 s with a large one".</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 on the course build machine (your times will differ; the RESULT lines and the depths reached in rows 2 to 4 must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct iterative solution:</p>
${term(GOOD_RUN)}
<p>Step 5, the planted recursion with the normal limit. Test 11 stopped at the limit in every recorded run; test 12, the long winding corridor, took 865 to 1 024 ms, so it failed in some runs (as here) and passed in others, giving <code>13/14 11111111110111 14myoe1</code>:</p>
${term(REC_RUN)}
<p>Step 5 with <code>LIMIT=5</code>: every answer is right, but the open map takes over two seconds:</p>
${term(REC_LIMIT_RUN)}
<p>Step 6, the default stack:</p>
${term(HAND_RUN)}
<p>Step 7 (the main thread overflowed at depths between 9 940 and 10 307 in three runs of the first command, and at 6 204 every time with the 150 × 150 map; the first deep run on the 512 MB thread took 2 496 to 2 762 ms):</p>
${term(DEPTH_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT CSES1192 s0cm4sfd 14/14 11111111111111 1ixlo5c</code>; pasting it on the Counting Rooms page records the attempt as "Passed (local run)". The planted recursion must fail test 11 with <code>TLE</code> under the 1 s limit, giving <code>12/14</code> or <code>13/14</code> depending on test 12, and must pass all 14 with <code>LIMIT=5</code>; by hand, without <code>-Xss64m</code>, test 11 must end in <code>java.lang.StackOverflowError</code>. In step 7, rows 2 to 4 must reach depth 1 000 000 (22 500 for the 150 map), row 1 must overflow unless you passed <code>-Xss64m</code>, and the explicit stack should take tens of milliseconds, far less than the first deep recursion.</p>`,
    fixes: [
      { problem: "bash says \"javac: command not found\", or PowerShell says that the term 'javac' is not recognised, although java -version works.", fix: "Only a Java runtime is on the PATH, or another Java comes first. Install a full JDK 21 or newer (Temurin or Corretto), put its bin folder on the PATH, open a new terminal and check javac -version again." },
      { problem: "Every small test fails with exit status 1 and a NullPointerException at toCharArray, or row 0 comes out empty and the 1 × 1 map throws ArrayIndexOutOfBoundsException.", fix: "Either the height and the width are swapped (the first number is the number of lines; CSES1192#w2), or you used Scanner.nextInt() and then nextLine(), which returns the rest of line 1 (CSES1192#w3). Read every line with BufferedReader.readLine(), the first one split into n and m." },
      { problem: "Your own solution shows TLE on tests 11 to 14, or the hand run of step 6 overflows although you did not plant anything.", fix: "Your fill is still recursive, or it marks squares when they are popped so that copies pile up. Use an int[] stack of size n * m with cells r * m + c, mark each square as you push it, and read the map with BufferedReader rather than Scanner." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The runner leaves <code>build/</code> with the compiled classes, <code>out/</code> with each test's output and the generated <code>tests/11.in</code> to <code>tests/14.in</code> (about 1 MB each); delete them if you like, they are recreated on the next run. Keep <code>GridDepth.java</code>: change its <code>fill</code> to any recursion you plan to submit and it tells you how deep you can go on your machine.</p>`,
    reflection: "The recursive version gave the right count on every test it finished, yet it would fail on a judge with the default stack and runs past the limit even with 64 MB. Which number in the constraints should have told you before writing any code, and what one-line estimate turns that number into \"use an explicit stack\"?"
  },

  summary: `<p><b>Modelling (18.1).</b> Name the vertex, the edge (one-way or two-way, weighted or not) and the question (reach, pieces, fewest steps, cycle, two sides). Store neighbours in lists built once: <code>List&lt;List&lt;Integer&gt;&gt;</code>, each undirected edge at both ends; <code>List&lt;List&lt;int[]&gt;&gt;</code> for weights; degree-sized <code>int[][]</code> or CSR for 10⁶ edges (measured 3 times faster and 4 to 5 times smaller). Implicit graphs: compute neighbours on demand (cells <code>r * cols + c</code>, one-letter changes, wheel turns). Edge list: O(E) per neighbour query. Matrix: V² cells.</p>
<p><b>DFS (18.2).</b> Mark on entry (or at the push). Grey = on the call stack, black = finished. The outer loop over unmarked vertices gives the components; a map from original to copy is the visited set for objects. Recursion depth can equal V (10⁶ on an open 1000 × 1000 map); the default 1 MB stack held about 6 000 to 12 000 fill calls, so use an <code>int[]</code> stack. O(V + E).</p>
<p><b>BFS (18.3).</b> Mark at discovery; the queue stays sorted with at most two layers, so the first distance is final. Many sources: all in the queue at distance 0 (distance to the nearest). Rounds: one layer per round, count rounds that reach something. Parents give the route; reverse once. O(V + E).</p>
<p><b>Grids and reverse thinking (18.4).</b> "Which cells can reach the border or a target?": one search from the whole target set (all four sides), with the move rule reversed for one-way moves (not higher becomes not lower, equality kept). Combine one search per target. Label regions for size and merge questions.</p>
<p><b>BFS over states (18.5).</b> State = place + what changes the next moves (keys mask, budget, moves used). Multiply the dimensions first. Mark per state; encode as <code>(cell &lt;&lt; K) | mask</code>. With costs and a move limit: rounds that read a copy. Dominance: keep the best budget per place.</p>
<p><b>Two-colouring and cycles (18.6).</b> BFS from every uncoloured vertex; neighbours get <code>1 - colour</code>; a same-colour edge means an odd cycle. Undirected cycle: an edge to a visited vertex other than the parent. Directed cycle: an edge to a grey vertex; black is harmless. Safe states: vertices that finish black.</p>`,

  cheatsheet: `<p><b>Choosing the search</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Technique</th><th>Invariant</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Can A reach B? How many groups? Size of each region?</td><td>DFS or BFS, outer loop for components</td><td>marked before neighbours are explored</td><td>O(V + E)</td></tr>
<tr><td>Fewest steps, every step costs the same</td><td>BFS, mark at discovery</td><td>queue sorted, at most two layers</td><td>O(V + E)</td></tr>
<tr><td>Spreads from many places; nearest of many</td><td>Multi-source BFS</td><td>all sources start at 0</td><td>O(V + E)</td></tr>
<tr><td>Which cells can reach the border / an exit / an ocean?</td><td>Boundary-first or reversed search</td><td>marked = has a forward path to the target</td><td>O(R·C) per target</td></tr>
<tr><td>Keys, permits, k removals, at most k stops</td><td>BFS over (place, extras)</td><td>marked per state</td><td>O(states · moves)</td></tr>
<tr><td>Split into two groups; is it bipartite?</td><td>BFS two-colouring</td><td>colour[v] = 1 − colour[parent]</td><td>O(V + E)</td></tr>
<tr><td>Can all tasks be done? Dependency loop?</td><td>DFS with white, grey, black</td><td>grey = current path</td><td>O(V + E)</td></tr>
<tr><td>Different costs per step</td><td>Dijkstra (M20), 0-1 BFS for costs 0 and 1</td><td>final when polled</td><td>O((V + E) log V)</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// build: undirected edges at both ends; 1-based input: subtract 1
List&lt;List&lt;Integer&gt;&gt; adj = new ArrayList&lt;&gt;();
for (int v = 0; v &lt; n; v++) adj.add(new ArrayList&lt;&gt;());
for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }

// BFS (many sources: offer them all first)
int[] dist = new int[n]; Arrays.fill(dist, -1);
dist[s] = 0; queue.offer(s);
while (!queue.isEmpty()) { int u = queue.poll();
    for (int v : adj.get(u)) if (dist[v] == -1) { dist[v] = dist[u] + 1; queue.offer(v); } }

// flood fill without recursion: cells r * cols + c, mark when pushed
grid[r][c] = mark; stack[top++] = r * cols + c;
while (top &gt; 0) { int cell = stack[--top]; /* push unmarked neighbours, marking each */ }

// two-colouring, for every uncoloured s
colour[v] == -1 ? colour[v] = 1 - colour[u] : (colour[v] == colour[u] ? NOT_BIPARTITE : ok)

// directed cycle: colour[u] = GREY on entry; edge to GREY = cycle; colour[u] = BLACK on exit</code></pre>
<p><b>Traps</b></p>
<ul>
<li>One-way storage of an undirected edge; <code>Collections.nCopies</code> sharing one list; 1-based labels; rows and columns swapped.</li>
<li>Marking late: BFS copies multiply exponentially; DFS on cycles never ends; an iterative fill counts cells twice.</li>
<li>Recursion on 10⁵–10⁶ cells: <code>StackOverflowError</code>; use an <code>int[]</code> stack or a thread with a large stack where allowed.</li>
<li>One search per source; counting the last empty round; counting moves when the problem counts cells.</li>
<li>Seeding part of the border; reversing the start without reversing the rule; <code>&gt;</code> instead of <code>&gt;=</code>.</li>
<li>Marking positions instead of states; <code>List.contains</code> for candidate lookups; <code>cell * K</code> instead of <code>cell &lt;&lt; K</code>.</li>
<li>Colouring only from vertex 0; no check for coloured neighbours; one visited flag for directed cycles.</li>
</ul>`,

  references: [
    { title: "Laaksonen, Competitive Programmer's Handbook, chapters 11 and 12 (graphs and graph traversal)", url: "https://cses.fi/book/book.pdf" },
    { title: "CP-Algorithms: Breadth-first search", url: "https://cp-algorithms.com/graph/breadth-first-search.html" },
    { title: "CP-Algorithms: Depth First Search", url: "https://cp-algorithms.com/graph/depth-first-search.html" },
    { title: "USACO Guide: Graph Traversal", url: "https://usaco.guide/silver/graph-traversal" },
    { title: "Java SE 21 API: ArrayDeque", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayDeque.html" }
  ]
};
