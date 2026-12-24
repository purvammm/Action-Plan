// reference.js · the Reference bank (DATA.md): the printable cheat sheets of brief A11 (#/reference),
// the Java toolbox (#/toolbox) and the command quick reference. Every statement about Java
// behaviour or JDK internals here was checked with JDK 21.0.13 on 24 December 2026 by the
// programs in practice/banks/reference/ (node practice/banks/reference/verify.mjs reruns them and
// checks that every code and output block below appears in those programs and their real runs).
// The per-pattern template pages come from the lessons automatically, so they are not listed here.
import { modules } from "./outline.js";
import { defects } from "./taxonomy.js";
import { constraintsTable } from "./method.js";

const LESSONS = new Map(modules.flatMap(m => (m.lessons || []).map(l => [l.id, Object.assign({ mid: m.id }, l)])));
const L = id => { const l = LESSONS.get(id); if (!l) throw new Error(`reference.js: no lesson ${id} in the outline`); return l; };
const lesson = (id, text) => `<a href="#/learn/${L(id).mid}/${id}">${text || L(id).num + " " + L(id).title}</a>`;
const ln = id => lesson(id, L(id).num);                       // a short link: "3.2"
const lessons = (...ids) => `<p class="small">This sheet summarises: ${ids.map(id => lesson(id)).join(" · ")}.</p>`;
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const java = lines => `<pre><code>${esc(lines.join("\n"))}</code></pre>`;
const out = lines => `<pre><code class="language-text">${esc(lines.join("\n"))}</code></pre>`;
const shell = (lines, lang = "bash") => `<pre><code class="language-${lang}">${esc(lines.join("\n"))}</code></pre>`;
const defectLabel = id => (defects.find(d => d.id === id) || {}).label || id;
const defectLink = id => `<a href="#/practice/defect/${id}">${defectLabel(id)}</a>`;
const MACHINE = "the machine that built this course (Intel Xeon Platinum 8488C, 8 cores, Linux, JDK 21.0.13), on 24 December 2026";

// ------------------------------------------------------------------ cheat sheets

const constraints = `<p>A judge allows about one second, and Java manages very roughly 10⁸ simple steps in a second (${ln("m03-l2")}). Find the row of the largest n and you know the target before you design anything. At the edge of a row the cost of one step decides: lesson 3.2 measures how much slower a boxed <code>HashMap</code> lookup is than an array read.</p>
${constraintsTable}
<p><b>Read every bound, not only n.</b></p>
<ul>
<li>Several sizes: a grid of r × c cells with r·c ≤ 10⁶ allows O(r·c). With n and q both up to 10⁵, a scan per query is 10¹⁰ steps, so each query must cost O(log n) or O(1) after some preparation: prefix sums, a sorted array, a Fenwick tree (${ln("m24-l1")}).</li>
<li>"The sum of n over all test cases is at most 2·10⁵" means the budget is for the sum, not for each case.</li>
<li>A small value range, such as values up to 10⁶, allows an array indexed by value (${ln("m07-l3")}).</li>
<li>Small n is a cue: n ≤ 20 suggests subsets or a bitmask (${ln("m17-l1")}, ${ln("m23-l5")}), n ≤ 500 allows O(n³), n ≤ 5 000 allows O(n²). A limit such as 100 proves little, since the expected solution may be linear anyway.</li>
</ul>
<p><b>Values decide the types</b> (${ln("m02-l1")}).</p>
<ul>
<li><b>One value up to 10⁹</b> fits in an <code>int</code>, which holds up to 2 147 483 647.</li>
<li><b>The sum of 2·10⁵ values up to 10⁹</b> can reach 2·10¹⁴: a <code>long</code>, which holds up to about 9.2·10¹⁸.</li>
<li><b>The product of two values up to 10⁹</b> can reach 10¹⁸: a <code>long</code>, with the cast before the multiplication, <code>(long) a * b</code>.</li>
<li><b>The product of three values up to 10⁹</b> can reach 10²⁷, too big even for a <code>long</code>: reduce modulo after each step, or rethink.</li>
<li><b>The number of pairs among 10⁵ elements</b> is about 5·10⁹: a <code>long</code>.</li>
<li><b>"Return the answer modulo 10⁹ + 7"</b>: reduce after every + and ×, multiply in <code>long</code>, and use <code>Math.floorMod</code> after a subtraction.</li>
</ul>
<p><b>Memory.</b> 256 MB is a common limit. An <code>int</code> takes 4 bytes and a <code>long</code> 8, so an <code>int[10⁷]</code> needs 40 MB, and an n × n table of <code>int</code> needs 4n² bytes: 100 MB at n = 5 000, 40 GB at n = 10⁵. A <code>List&lt;Integer&gt;</code> holds a reference to a separate <code>Integer</code> object for each element (only −128 to 127 are shared), so it needs much more memory than an <code>int[]</code> (${ln("m02-l4")}).</p>
<p><b>Recursion depth.</b> On ${MACHINE}, the default stack overflowed after between 10 715 and 22 326 nested calls of a tiny method in 14 runs, and a recursion 10⁶ deep always overflowed. If the depth can reach 10⁵, write a loop with your own stack, or run the solver on a thread with a large stack (${ln("m02-l6")}; <a href="#/toolbox">toolbox</a> pitfall 22).</p>
${lessons("m03-l1", "m03-l2", "m03-l4", "m02-l1", "m02-l6")}`;

const collections = `<p>Pick the structure by the job, then check the cost of every call you make inside a loop (${ln("m02-l4")}). Expected O(1) for the hash structures assumes reasonably spread hash codes. The full table, the JDK internals and the proofs are in the <a href="#/toolbox">Java toolbox</a>.</p>
<p><b>Lists, stacks and queues</b></p>
<ul>
<li><b>A stack (last in, first out): <code>ArrayDeque</code>.</b> <code>push</code>, <code>pop</code>, <code>peek</code>: O(1) amortised. It refuses <code>null</code>. Avoid <code>Stack</code>, a legacy synchronised <code>Vector</code>.</li>
<li><b>A queue (first in, first out), as in BFS: <code>ArrayDeque</code>.</b> <code>offer</code>, <code>poll</code>, <code>peek</code>: O(1) amortised. On an empty queue <code>poll</code> and <code>peek</code> return <code>null</code>, while <code>remove</code> and <code>pop</code> throw.</li>
<li><b>Both ends, as in a monotonic deque or 0-1 BFS: <code>ArrayDeque</code>.</b> <code>offerFirst</code>, <code>offerLast</code>, <code>pollFirst</code>, <code>pollLast</code>, <code>peekFirst</code>, <code>peekLast</code>: O(1). Remember that <code>push</code> adds at the front and <code>offer</code> at the back.</li>
<li><b>A growable array: <code>ArrayList</code>.</b> <code>get</code>, <code>set</code>: O(1); <code>add</code>: amortised O(1), growing by half when full; <code>add(i, x)</code>, <code>remove(i)</code>: O(n − i); <code>contains</code>, <code>indexOf</code>: O(n). <code>remove(1)</code> removes index 1, not the value 1.</li>
</ul>
<p><b>Maps and sets</b></p>
<ul>
<li><b>Look up or count by key: <code>HashMap</code>.</b> <code>get</code>, <code>put</code>, <code>containsKey</code>, <code>merge</code>, <code>getOrDefault</code>: O(1) expected; <code>containsValue</code>: O(n). The iteration order is unspecified, and a key must never change after it is stored.</li>
<li><b>Membership ("seen before?"): <code>HashSet</code>.</b> <code>add</code>, <code>contains</code>, <code>remove</code>: O(1) expected. An <code>int[]</code> key compares by identity, so use a record, a <code>List</code> or a packed <code>long</code>.</li>
<li><b>Insertion order, or an LRU cache: <code>LinkedHashMap</code>.</b> The same calls and costs as <code>HashMap</code>. Built with the three-argument constructor and access order, each <code>get</code> moves its entry to the end; override <code>removeEldestEntry</code> to evict the oldest.</li>
<li><b>Sorted keys, floor, ceiling and ranges: <code>TreeMap</code>, <code>TreeSet</code>.</b> <code>get</code>, <code>put</code>, <code>remove</code>, <code>floorKey</code>, <code>ceilingKey</code>, <code>firstKey</code>, <code>pollFirstEntry</code>: O(log n). Elements that compare as 0 count as the same element, and <code>floorKey</code> returns <code>null</code> when no key qualifies.</li>
</ul>
<p><b>Heaps, sorting, strings and counts</b></p>
<ul>
<li><b>The smallest (or largest) again and again: <code>PriorityQueue</code>.</b> <code>offer</code>, <code>poll</code>: O(log n); <code>peek</code>: O(1); built from a collection: O(n); <code>remove(x)</code>, <code>contains</code>: O(n). It prints in heap order, not sorted. For the largest first, pass <code>Comparator.reverseOrder()</code>.</li>
<li><b>Sorting: <code>Arrays.sort</code>, <code>List.sort</code>.</b> Primitive arrays: dual-pivot quicksort, O(n log n) on every input. Objects: TimSort, stable, O(n log n). A <code>Comparator</code> cannot sort an <code>int[]</code>; compare with <code>Integer.compare</code>, never by subtraction.</li>
<li><b>Building a string: <code>StringBuilder</code>.</b> <code>append</code>: amortised O(1); <code>toString</code>: O(n). <code>s += c</code> in a loop is O(n²) in total, and <code>substring</code> copies, O(length).</li>
<li><b>Counts over a small range of values: an <code>int[]</code>.</b> O(1) per access, with no boxing: <code>count[c - 'a']++</code> for lower-case letters.</li>
</ul>
<p><b>Hidden O(n) calls.</b> On ${MACHINE}, doubling n multiplied by 3 to 4 the time of four habits that put an O(n) call inside a loop: <code>list.remove(0)</code> as a queue, <code>list.contains</code> as a set, <code>linkedList.get(i)</code> in an index loop and <code>s += c</code>. Their fixes (<code>ArrayDeque</code>, <code>HashSet</code>, an iterator and a <code>StringBuilder</code>) took a few milliseconds.</p>
${lessons("m02-l4", "m05-l2", "m08-l6", "m11-l1", "m12-l2", "m07-l2", "m10-l5")}`;

const GRAPH_GROUPS = [
  ["Is it reachable, and in how many steps?", [
    ["Can I get from s to t? Which nodes are connected? How many islands?", "BFS or DFS with a visited mark", "O(V + E)", "m18-l2"],
    ["The fewest steps from s, when every step costs the same", "BFS, marking a node visited when you enqueue it", "O(V + E)", "m18-l3"],
    ["The fewest steps from the nearest of several sources; the time until everything is reached", "multi-source BFS, which starts with every source in the queue", "O(V + E)", "m18-l3"],
    ["The fewest steps when the state is more than a node (keys held, stops left)", "BFS over (node, extra state)", "O(states + moves)", "m18-l5"]]],
  ["The cheapest path", [
    ["Weights 0 or 1", "0-1 BFS with a deque: 0-edges to the front, 1-edges to the back", "O(V + E)", "m20-l4"],
    ["Non-negative weights", "Dijkstra with a <code>PriorityQueue</code>, skipping stale entries", "O((V + E) log V)", "m20-l3"],
    ["Negative weights but no negative cycle, or at most k edges", "Bellman–Ford; for at most k edges, k rounds that each relax from a copy of the previous round", "O(V · E), or O(k · E)", "m20-l4"],
    ["Between every pair, with V up to about 500", "Floyd–Warshall", "O(V³)", "m20-l4"]]],
  ["Order and cycles", [
    ["An order that respects every dependency in a directed graph; is there a cycle?", "topological sort: Kahn's queue of in-degree-0 nodes, or DFS with three colours", "O(V + E)", "m20-l1"],
    ["The longest or cheapest path, or the number of paths, in a directed acyclic graph (a DAG)", "DP in topological order", "O(V + E)", "m20-l2"],
    ["Is there a cycle in an undirected graph?", "DFS that ignores the edge back to its parent, or union-find, where an edge inside one set closes a cycle", "O(V + E)", "m18-l6"],
    ["Can the nodes be split into two sides with every edge going across?", "two-colouring with BFS or DFS", "O(V + E)", "m18-l6"]]],
  ["Groups and structure", [
    ["Groups that merge as edges arrive; \"are a and b connected?\" asked many times", "union-find with path compression and union by size", "almost O(1) amortised per operation", "m19-l1"],
    ["Connect every node at the least total cost", "a minimum spanning tree: Kruskal (sorted edges and union-find) or Prim (a heap)", "O(E log E)", "m20-l5"],
    ["Which single link or station, if removed, disconnects an undirected network?", "bridges and articulation points, from low-link values", "O(V + E)", "m25-l1"],
    ["Groups in a directed graph in which every node reaches every other", "strongly connected components (Tarjan or Kosaraju)", "O(V + E)", "m25-l2"],
    ["Use every edge exactly once", "an Euler path (Hierholzer)", "O(E)", "m25-l3"]]]
];
const graphs = `<p>Decide by the question first, then by the weights. V is the number of vertices (stations), E the number of edges (connections).</p>
${GRAPH_GROUPS.map(([title, rows]) => `<p><b>${title}</b></p>
<ul>
${rows.map(([q, use, cost, lid]) => `<li><b>${/[?]$/.test(q) ? q : q + "."}</b> ${cap(use)}. ${cap(cost)}, lesson ${ln(lid)}.</li>`).join("\n")}
</ul>`).join("\n")}
<p><b>Representation.</b> Store an adjacency list (<code>List&lt;List&lt;Integer&gt;&gt;</code>, or <code>List&lt;List&lt;int[]&gt;&gt;</code> for weighted edges): O(V + E) memory. An adjacency matrix takes V² cells, so keep it for small or dense graphs (${ln("m18-l1")}). A grid is a graph whose cells are nodes and whose four neighbours are edges (${ln("m18-l4")}).</p>
<p><b>Traps.</b> In BFS, mark a node visited when you enqueue it, not when you dequeue it, or it enters the queue many times. Dijkstra gives wrong answers with negative weights. Put every part of the state into the visited key. A recursive DFS along a path of 10⁵ nodes can overflow the stack, so use an explicit stack.</p>
${lessons("m18-l1", "m18-l3", "m18-l6", "m19-l1", "m20-l1", "m20-l3", "m20-l4", "m20-l5")}`;

const dp = `<p>Use DP when the question asks for the number of ways, the least cost, the greatest value or whether something is possible, the answer is built from choices, and the same smaller cases keep coming back (${ln("m22-l1")}).</p>
<p><b>The five questions</b>, answered in words before any code:</p>
<ol>
<li><b>The state in words.</b> "best[i] is the least fare from station 0 to station i." Say what each index means and whether bounds are inclusive.</li>
<li><b>The transition.</b> Look at the last decision: how is the state built from smaller states? Write it as a formula.</li>
<li><b>The base cases.</b> The states that need no work, and the value for "impossible": a sentinel that cannot overflow when you add to it.</li>
<li><b>The evaluation order.</b> An order in which every state's inputs are already final: increasing i, increasing length for ranges, children before their parent in a tree.</li>
<li><b>Where the answer is.</b> best[n], the best value in the last row, dp[0][n − 1].</li>
</ol>
<p><b>Cost.</b> Time is the number of states times the work per transition. Space is the table, often only one or two rows when each row reads only the one before.</p>
<p><b>From recursion to a table.</b> Write the plain recursion from the transition (often exponential). Add a memo keyed by the state, so each state is computed once; the recursion is still as deep as the longest chain of calls, which overflows Java's default stack long before 10⁶. Then fill a table in the evaluation order, with no recursion at all, and keep only the rows you need.</p>
<p><b>Reconstruct</b> the choices by walking back from the answer and asking which transition produced each value, or by storing each choice in a second table.</p>
<p><b>One sequence or one grid</b></p>
<ul>
<li><b>dp[i]: the first i items.</b> Stairs, house robber, decode ways (${ln("m22-l2")}).</li>
<li><b>dp[i] with a few states, such as holding or not.</b> The maximum subarray, stock trading (${ln("m22-l3")}).</li>
<li><b>dp[i][w]: items and capacity.</b> 0/1 knapsack (capacity loop downwards), unbounded knapsack (upwards), subset sum (${ln("m22-l4")}).</li>
<li><b>tails[k]: the smallest tail of an increasing run of length k + 1.</b> The longest increasing subsequence in O(n log n) (${ln("m22-l5")}).</li>
<li><b>dp[i] over the position of the last cut.</b> Word break, partitions (${ln("m22-l6")}).</li>
<li><b>dp[r][c].</b> Paths and costs in a grid (${ln("m22-l7")}).</li>
</ul>
<p><b>Two strings, ranges, trees, subsets and digits</b></p>
<ul>
<li><b>dp[i][j]: prefixes of two strings.</b> The longest common subsequence, edit distance (${ln("m23-l1")}, ${ln("m23-l2")}).</li>
<li><b>dp[l][r]: a range, filled by increasing length.</b> Triangulating a polygon, palindromic subsequences (${ln("m23-l3")}).</li>
<li><b>A pair of values returned by a DFS for each subtree.</b> Robbing houses on a tree, rerooting (${ln("m14-l7")}, ${ln("m23-l4")}).</li>
<li><b>dp[mask][last], n ≤ 20.</b> Visit every station exactly once (${ln("m23-l5")}).</li>
<li><b>dp[position][tight][…] over the digits.</b> Count the numbers up to N with a digit property (${ln("m23-l6")}).</li>
</ul>
<p><b>Greedy or DP?</b> If you cannot write an exchange argument, or a small example breaks the greedy choice, use DP (${ln("m21-l1")}).</p>
<p><b>Before you submit.</b> The table has n + 1 rows when the state means "the first i items". Adding to the "impossible" value cannot overflow. A count asked modulo 10⁹ + 7 is reduced at every step, in <code>long</code>.</p>
${lessons("m22-l1", "m22-l2", "m22-l4", "m22-l5", "m23-l1", "m23-l3", "m23-l5")}`;

const CORE_CASES = [
  ["Empty", "<code>[]</code>, <code>\"\"</code>", "code that reads element 0; what \"nothing\" should return"],
  ["One element", "<code>[90]</code>", "loops that start at index 1; the starting value of the answer"],
  ["Two elements", "<code>[50, 60]</code> and <code>[60, 50]</code>", "the smallest input with a pair or a comparison"],
  ["Duplicates", "<code>[3, 3, 5]</code>", "ties; <code>&lt;</code> against <code>&lt;=</code>; a map that overwrites a count"],
  ["All equal", "<code>[7, 7, 7]</code>", "\"strictly increasing\" logic; a pointer that never moves"],
  ["Negatives", "<code>[-5, -3, 0]</code>", "sums that go down (no sliding window); <code>%</code> of a negative number"],
  ["Zero", "<code>k = 0</code>, <code>target = 0</code>", "empty ranges; division by zero"],
  ["Largest values", "<code>Integer.MAX_VALUE</code>; 10⁵ values of 10⁹", "<code>int</code> overflow; comparing by subtraction"],
  ["Sorted", "<code>[1, 2, 3, 4, 5]</code>", "a window or run that reaches the last element"],
  ["Reverse-sorted", "<code>[5, 4, 3, 2, 1]</code>", "decreasing runs; the worst case of some algorithms"]
];
const edgeCases = `<p>Choose the tests before you run anything, and write the expected output of each one first (${ln("m01-l3")}). Skip the items the contract rules out.</p>
<p><b>The core ten, for every problem.</b></p>
<ol>
${CORE_CASES.map(r => `<li><b>${r[0]}</b> (${r[1]}): ${r[2]}.</li>`).join("\n")}
</ol>
<p><b>Then the ones for the input type.</b></p>
<ul>
<li><b>Strings:</b> the empty string; one character; every character the same; the answer at the very start or the very end; spaces or capitals, if the contract allows them.</li>
<li><b>Linked lists:</b> an empty list (a <code>null</code> head); one node; two nodes; odd and even lengths; a change at the head or the tail.</li>
<li><b>Trees:</b> an empty tree; one node; a chain leaning all left or all right (the deepest recursion); equal values in a BST; negative values in path sums.</li>
<li><b>Graphs and grids:</b> one node, or a 1 × 1 grid; one row or one column; the start equal to the target; an unreachable target; a disconnected graph; a cycle; parallel edges or a self-loop, if allowed.</li>
<li><b>Intervals:</b> touching ends such as [1, 2] and [2, 3]; one interval inside another; identical intervals; unsorted input.</li>
</ul>
<p><b>And for values, output and size.</b></p>
<ul>
<li><b>A parameter k:</b> k = 0; k = 1; k = n; k larger than n.</li>
<li><b>Numbers:</b> 0; negative values; <code>Integer.MIN_VALUE</code>; a sum or product past 2 147 483 647; a negative left operand of <code>%</code>.</li>
<li><b>Output:</b> no valid answer (what should be returned?); several valid answers (does the order matter?); ties.</li>
<li><b>Size:</b> the largest n in its worst shape (all equal, sorted, one long path), to check the time and the recursion depth.</li>
</ul>
<p><b>Which first, and why.</b> Run the example from the statement, then the smallest inputs (empty, one, two), because they break loop bounds and starting values. Then duplicates and all equal, which break <code>&lt;</code> against <code>&lt;=</code>, then the largest values, which break <code>int</code>. Then let a stress test compare your solution with a brute force on hundreds of small random inputs: it finds the cases nobody thought of (${ln("m01-l3")}).</p>
${lessons("m01-l3", "m02-l1", "m10-l1", "m14-l1", "m13-l1")}`;

const protocol = `<p>A 45-minute round, step by step (${ln("m01-l4")}). The budget adds up to 31 to 44 minutes, which leaves room for follow-up questions.</p>
<ol>
<li><b>Clarify</b> (3–5 minutes). Restate the input and the output. Ask about empty input, duplicates, negatives, ties, whether there is exactly one answer, and the sizes and value ranges.</li>
<li><b>Examples</b> (2–3 minutes). Solve one small example by hand, out loud, and add an edge case.</li>
<li><b>Brute force</b> (2–3 minutes). "The straightforward way is …, which costs O(…); for n up to … it will not finish in time."</li>
<li><b>Improve</b> (5–10 minutes). Name the repeated work, what you will store, the invariant and the new cost. Then ask: "Shall I code this?"</li>
<li><b>Code</b> (12–15 minutes). Clean Java from the template, with clear names. Narrate decisions, not keystrokes.</li>
<li><b>Test aloud</b> (about 5 minutes). Trace the example line by line, then the edge cases from step 2. Fix bugs out loud.</li>
<li><b>Complexity</b> (2–3 minutes). Time and extra space, with the reason, and the trade-off you chose.</li>
</ol>
<ul>
<li><b>Hints and mistakes:</b> repeat a hint in your own words and say what it changes. Say a mistake plainly and fix it: a bug you find while testing aloud counts in your favour.</li>
<li><b>Stuck:</b> name the stage you are in ("I understand the task; I am looking for what to store") and go back to a smaller example.</li>
<li><b>Two problems in one round:</b> keep every step, shorter, and check the clock at half time.</li>
<li><b>Integrity:</b> no AI assistants, other tabs or notes unless the interviewer allows them.</li>
</ul>
<p>Mocks score five dimensions (understanding, approach, Java, testing, communication) and the time to a working solution: <a href="#/mocks">mock interviews</a>.</p>
${lessons("m01-l4", "m28-l1")}`;

const DEFECT_GROUPS = [
  ["Reading the problem", ["contract", "constraint", "edge-case"]],
  ["Choosing the approach", ["wrong-technique", "greedy", "too-slow"]],
  ["Writing the loop", ["off-by-one", "invariant", "update-order", "visited"]],
  ["Java and numbers", ["overflow", "modulo", "collection-trap", "null-pointer"]],
  ["State, recursion and input", ["state-leak", "recursion", "io", "other"]]
];
if (DEFECT_GROUPS.flatMap(g => g[1]).sort().join() !== defects.map(d => d.id).sort().join()) throw new Error("reference.js: the defect groups must cover every category in taxonomy.js exactly once");
const defectSheet = `<p>Give every wrong attempt one category in the debrief. The defect Pareto chart on the Log and retries page shows which ones you make most often, and each category below opens its tracing drills and find-the-bug items.</p>
${DEFECT_GROUPS.map(([title, ids]) => `<p><b>${title}</b></p>
<ul>
${ids.map(id => defects.find(d => d.id === id)).map(d => `<li><b>${defectLink(d.id)}.</b> ${esc(d.hint)}</li>`).join("\n")}
</ul>`).join("\n")}
<p><b>Log each defect with</b> the input, the expected and the observed output, the first wrong state, the cause, the smallest repair and a separating test: an input that the wrong version fails and the fixed version passes. Several Java traps behind these categories are proved, with the output of a real run, in the <a href="#/toolbox">Java toolbox</a>.</p>
${lessons("m01-l2", "m01-l3")}`;

// ------------------------------------------------------------------ the Java toolbox

const COSTS = [
  ["<code>ArrayList</code>", [
    ["<code>get(i)</code>, <code>set(i, x)</code>, <code>size()</code>, <code>getLast()</code>, <code>removeLast()</code>", "O(1)", "an index into an array"],
    ["<code>add(x)</code>", "amortised O(1)", "when full, copies into an array half as large again"],
    ["<code>add(i, x)</code>, <code>remove(int i)</code>, <code>removeFirst()</code>", "O(n − i)", "shifts every later element"],
    ["<code>contains(x)</code>, <code>indexOf(x)</code>, <code>remove(Object x)</code>", "O(n)", "a scan with <code>equals</code>"]]],
  ["<code>ArrayDeque</code> and <code>LinkedList</code>", [
    ["<code>ArrayDeque</code> <code>push</code>, <code>pop</code>, <code>offer</code>, <code>poll</code>, <code>peek</code>, and the <code>…First</code> and <code>…Last</code> forms", "amortised O(1)", "a circular array; no <code>null</code>; no index access"],
    ["<code>ArrayDeque</code> <code>contains(x)</code>, <code>remove(Object x)</code>", "O(n)", "a scan"],
    ["<code>LinkedList</code> <code>get(i)</code>, <code>set(i, x)</code>", "O(n)", "walks from the nearer end; use <code>ArrayList</code> or <code>ArrayDeque</code> instead"]]],
  ["<code>HashMap</code> and <code>HashSet</code>", [
    ["<code>get</code>, <code>put</code>, <code>containsKey</code>, <code>remove</code>, <code>merge</code>, <code>getOrDefault</code>, <code>computeIfAbsent</code>; <code>add</code>, <code>contains</code>", "O(1) expected", "worst case O(log n) once a crowded bucket has become a red-black tree, if the keys are Comparable or have distinct hashes"],
    ["<code>containsValue(v)</code>", "O(n)", "scans every entry"],
    ["Iterating <code>keySet()</code>, <code>values()</code>, <code>entrySet()</code>", "O(n + buckets)", "order unspecified; <code>LinkedHashMap</code> keeps insertion order"]]],
  ["<code>TreeMap</code> and <code>TreeSet</code>", [
    ["<code>get</code>, <code>put</code>, <code>remove</code>, <code>containsKey</code>; <code>add</code>, <code>contains</code>", "O(log n)", "a red-black tree, ordered by <code>compareTo</code> or the comparator"],
    ["<code>floorKey</code>, <code>ceilingKey</code>, <code>lowerKey</code>, <code>higherKey</code>, <code>firstKey</code>, <code>lastKey</code>, <code>pollFirstEntry</code>, <code>pollLastEntry</code>", "O(log n)", "the <code>…Key</code> searches return <code>null</code> when no key qualifies"],
    ["<code>headMap</code>, <code>tailMap</code>, <code>subMap</code>", "O(log n + k) to walk k entries", "live views of the map"]]],
  ["<code>PriorityQueue</code>", [
    ["<code>offer</code>, <code>add</code>, <code>poll</code>", "O(log n)", "a binary heap in an array"],
    ["<code>peek</code>, <code>size</code>", "O(1)", "the root of the heap"],
    ["<code>remove(Object x)</code>, <code>contains(x)</code>", "O(n)", "a linear search"],
    ["<code>new PriorityQueue&lt;&gt;(collection)</code>", "O(n)", "heapify, from the last parent down"]]],
  ["Arrays and sorting", [
    ["<code>Arrays.sort(int[])</code> (any primitive array)", "O(n log n)", "dual-pivot quicksort that switches to heapsort when it recurses too deep"],
    ["<code>Arrays.sort(T[], cmp)</code>, <code>list.sort(cmp)</code>, <code>Collections.sort(list)</code>", "O(n log n)", "TimSort: stable, and far fewer comparisons on input that is already partly sorted"],
    ["<code>Arrays.fill</code>, <code>copyOf</code>, <code>copyOfRange</code>, <code>equals</code>, <code>System.arraycopy</code>, <code>clone()</code>", "O(n)", "<code>clone</code> and <code>copyOf</code> are shallow"]]],
  ["<code>String</code> and <code>StringBuilder</code>", [
    ["<code>charAt</code>, <code>length</code>", "O(1)", ""],
    ["<code>sb.append(c)</code>, <code>sb.setCharAt</code>", "amortised O(1)", "the builder's array grows to twice its length plus 2"],
    ["<code>substring(b, e)</code>", "O(e − b)", "copies the characters"],
    ["<code>equals</code>, <code>indexOf</code>, <code>contains</code>, <code>split</code>, <code>toCharArray</code>, <code>+</code>; <code>sb.insert</code>, <code>sb.reverse</code>, <code>sb.toString</code>", "O(n)", "<code>hashCode</code> is O(n) the first time, then cached"]]]
];
const costs = `<p>The cost of every call you are likely to make in an interview solution. "Amortised O(1)" means that a run of n calls costs O(n) in total, even though one call now and then copies the whole array. "Expected O(1)" assumes that the hash codes spread the keys over the buckets.</p>
${COSTS.map(([title, rows]) => `<p><b>${title}</b></p>
<ul>
${rows.map(r => `<li>${r[0]}: <b>${r[1]}</b>${r[2] ? "; " + r[2] : ""}.</li>`).join("\n")}
</ul>`).join("\n")}
<p><b>Hidden O(n) calls inside a loop.</b> <code>CollectionTimings.java</code> runs four common habits at n and at 2n, best of three runs each. On ${MACHINE}, in four runs:</p>
<ul>
<li><b><code>list.remove(0)</code> until empty, as a queue:</b> 340–355 ms at n = 10⁵ and 1 359–1 452 ms at n = 2·10⁵. <code>ArrayDeque.pollFirst</code> took 2–3 ms at 2·10⁵.</li>
<li><b><code>list.contains(x)</code> before each <code>add</code>, as a set:</b> 57–61 ms at n = 2·10⁴ and 176–212 ms at n = 4·10⁴. A <code>HashSet</code> took 1–2 ms.</li>
<li><b><code>linkedList.get(i)</code> in an index loop:</b> 139–150 ms at n = 2·10⁴ and 556–583 ms at n = 4·10⁴. A for-each loop took under 1 ms.</li>
<li><b><code>s += c</code> to build a string:</b> 119–144 ms at n = 5·10⁴ and 472–485 ms at n = 10⁵. A <code>StringBuilder</code> took under 1 ms.</li>
</ul>
<p>Doubling n multiplied the time by 3 to 4, as O(n²) predicts, while the fixes stayed at a few milliseconds. Lesson ${ln("m02-l4")} has the full story; the internals behind these costs are in the next section.</p>`;

const internals = `<p>For interview follow-up questions. Each statement was checked against the JDK 21.0.13 source (<code>lib/src.zip</code>) by <code>practice/banks/reference/JdkFacts.java</code>, which finds the quoted source text for all 41 statements.</p>
<ul>
<li><b><code>HashMap</code>.</b> The table starts with 16 buckets and doubles once it holds more than three-quarters of that many entries (load factor 0.75). <code>hash()</code> mixes the high 16 bits of <code>hashCode()</code> into the low ones (<code>h ^ (h &gt;&gt;&gt; 16)</code>), and the bucket index is <code>(n - 1) &amp; hash</code>. Adding an entry to a bucket that already holds 8 turns that bucket into a red-black tree, if the table has at least 64 buckets; a smaller table doubles instead. A resize that leaves a tree bucket with 6 entries or fewer turns it back into a list. The source notes that tree buckets keep the worst case at O(log n) when keys have distinct hashes or are <code>Comparable</code>. <code>HashMap.newHashMap(n)</code> creates a map sized for n entries. <code>HashSet</code> is a <code>HashMap</code> underneath.</li>
<li><b><code>LinkedHashMap</code>.</b> The constructor <code>LinkedHashMap(capacity, loadFactor, true)</code> keeps access order: each <code>get</code> moves the entry to the end. Override <code>removeEldestEntry</code> to evict the oldest, which gives an LRU cache in a few lines (${ln("m10-l5")}).</li>
<li><b><code>ArrayList</code>.</b> The first <code>add</code> creates an array of 10 slots; when it is full, the new array is half as large again (<code>oldCapacity &gt;&gt; 1</code> more). It stores references, so each <code>Integer</code> is a separate object.</li>
<li><b><code>ArrayDeque</code>.</b> A circular array of 16 + 1 slots that grows by its size plus 2 while small and by half from 64 slots. It throws <code>NullPointerException</code> for <code>null</code>. <code>Stack</code> extends the synchronised <code>Vector</code>, which is why the course uses <code>ArrayDeque</code>.</li>
<li><b><code>LinkedList</code>.</b> <code>get(i)</code> walks from the nearer end, so it is O(n).</li>
<li><b><code>PriorityQueue</code>.</b> A binary heap in an array of 11 slots at first. Building it from a collection sifts down from the last parent, which is O(n); <code>remove(Object)</code> first finds the element with a linear search. There is no decrease-key: insert the new entry and skip stale ones when you poll them (${ln("m12-l2")}).</li>
<li><b><code>TreeMap</code> and <code>TreeSet</code>.</b> A red-black tree; <code>TreeSet</code> wraps a <code>TreeMap</code>. <code>floorKey</code> and <code>ceilingKey</code> return <code>null</code> when no key qualifies.</li>
<li><b>Sorting.</b> <code>Arrays.sort</code> on a primitive array is a dual-pivot quicksort that switches to heapsort when the recursion gets too deep, so it is O(n log n) on every input. <code>Arrays.sort</code> on objects, <code>List.sort</code> and <code>Collections.sort</code> use TimSort, which is stable (${ln("m07-l2")}).</li>
<li><b>Fixed lists.</b> <code>Arrays.asList</code> wraps the array in a fixed-size list whose <code>add</code> throws <code>UnsupportedOperationException</code>. <code>List.of</code> lists reject <code>null</code>, even in <code>contains</code> and <code>indexOf</code>.</li>
<li><b>Strings.</b> <code>substring</code> copies the characters it keeps (<code>Arrays.copyOfRange</code>). A <code>StringBuilder</code> grows to twice its length plus 2.</li>
<li><b>Numbers.</b> The <code>Integer</code> cache covers −128 to 127 (the top can be raised with the system property <code>java.lang.Integer.IntegerCache.high</code>), and boxing goes through <code>Integer.valueOf</code>, which uses it. <code>Math.abs(int)</code> is a plain negation, so <code>Math.abs(Integer.MIN_VALUE)</code> is still negative.</li>
<li><b>Input and output.</b> <code>Scanner</code> reads through a 1 024-character buffer and matches each token with a regular expression. <code>new PrintWriter(System.out)</code> writes into a <code>BufferedWriter</code>, so nothing reaches the screen until you flush. A thread's requested stack size "may have no effect whatsoever" on some platforms, as the <code>Thread</code> documentation says.</li>
</ul>`;

const PITFALLS = [
  { title: "<code>==</code> on boxed numbers compares objects", defect: "collection-trap",
    why: "Boxing goes through <code>Integer.valueOf</code>, which returns a shared cached object only for −128 to 127. Two counts of 1 000 are two different objects, so <code>==</code> is false even though the values are equal.",
    fix: "Compare with <code>equals</code>, or unbox first: <code>int a = map.get(k);</code>.",
    code: ["Map<String, Integer> monday = new HashMap<>(), tuesday = new HashMap<>();", "monday.put(\"12951\", 127);  tuesday.put(\"12951\", 127);   // bookings per train", "monday.put(\"12627\", 1000); tuesday.put(\"12627\", 1000);", "System.out.println(monday.get(\"12951\") == tuesday.get(\"12951\"));", "System.out.println(monday.get(\"12627\") == tuesday.get(\"12627\"));", "System.out.println(monday.get(\"12627\").equals(tuesday.get(\"12627\")));"],
    output: ["true", "false", "true"] },
  { title: "<code>remove(1)</code> removes index 1, not the value 1", defect: "collection-trap",
    why: "With an <code>int</code> argument, Java chooses <code>remove(int index)</code>, because it needs no boxing.",
    fix: "To remove a value, pass an object: <code>list.remove(Integer.valueOf(x))</code>.",
    code: ["List<Integer> platforms = new ArrayList<>(List.of(4, 7, 1));", "platforms.remove(1);", "System.out.println(platforms);", "List<Integer> again = new ArrayList<>(List.of(4, 7, 1));", "again.remove(Integer.valueOf(1));", "System.out.println(again);"],
    output: ["[4, 1]", "[4, 7]"] },
  { title: "A comparator that subtracts", defect: "collection-trap",
    why: "2 000 000 000 − (−2 000 000 000) overflows to a negative number, so the comparator says the larger fare is the smaller. The sort finishes without an error and leaves the array in the wrong order.",
    fix: "<code>Integer.compare(x, y)</code>, <code>Comparator.comparingInt(...)</code> or <code>Integer::compare</code>.",
    code: ["Integer[] fares = {2_000_000_000, -2_000_000_000, 5};", "Arrays.sort(fares, (x, y) -> x - y);", "System.out.println(Arrays.toString(fares));", "Arrays.sort(fares, Integer::compare);", "System.out.println(Arrays.toString(fares));"],
    output: ["[2000000000, -2000000000, 5]", "[-2000000000, 5, 2000000000]"] },
  { title: "Changing a key after it is stored", defect: "collection-trap",
    why: "A <code>HashSet</code> files each key under the hash code it had when it was added. After the list changes, neither the changed list nor an equal copy of the old one finds it, but it still counts in <code>size()</code>.",
    fix: "Store a copy that nobody changes, or a record, and never modify an object while it is a key.",
    code: ["Set<List<String>> seen = new HashSet<>();", "List<String> route = new ArrayList<>(List.of(\"Pune\", \"Nashik\"));", "seen.add(route);", "route.add(\"Surat\");                     // the key changes after it was stored", "System.out.println(seen.contains(route));", "System.out.println(seen.contains(List.of(\"Pune\", \"Nashik\")));", "System.out.println(seen.size());"],
    output: ["false", "false", "1"] },
  { title: "Arrays as keys of a set or map", defect: "collection-trap",
    why: "Arrays inherit <code>equals</code> and <code>hashCode</code> from <code>Object</code>, so two arrays with the same contents are different keys. A record gets both methods from its components.",
    fix: "Use a record such as <code>Cell(int r, int c)</code>, a <code>List&lt;Integer&gt;</code>, or pack the pair into one <code>long</code>.",
    code: ["Set<int[]> visited = new HashSet<>();", "visited.add(new int[]{2, 3});", "System.out.println(visited.contains(new int[]{2, 3}));", "record Cell(int r, int c) {}", "Set<Cell> cells = new HashSet<>();", "cells.add(new Cell(2, 3));", "System.out.println(cells.contains(new Cell(2, 3)));", "Set<Long> packed = new HashSet<>();", "int cols = 1000;", "packed.add(2L * cols + 3);", "System.out.println(packed.contains(2L * cols + 3));"],
    output: ["false", "true", "true"] },
  { title: "Lists that cannot grow", defect: "collection-trap",
    why: "<code>Arrays.asList(seats)</code> on an <code>int[]</code> is a list with one element, the array, because generics need objects. <code>Arrays.asList</code> gives a fixed-size view of an array, and <code>List.of</code> an unmodifiable list that rejects <code>null</code> even in <code>contains</code>.",
    fix: "Copy into an <code>ArrayList</code> when you need to change the list: <code>new ArrayList&lt;&gt;(List.of(...))</code>.",
    code: ["int[] seats = {4, 1, 3};", "System.out.println(Arrays.asList(seats).size());", "List<Integer> fixed = Arrays.asList(4, 1, 3);", "List<Integer> frozen = List.of(4, 1, 3);", "List<Integer> growable = new ArrayList<>(List.of(4, 1, 3));", "growable.add(9);", "System.out.println(growable);"],
    output: ["1", "Arrays.asList add: UnsupportedOperationException", "List.of set: UnsupportedOperationException", "List.of contains(null): NullPointerException", "[4, 1, 3, 9]"] },
  { title: "A <code>TreeSet</code> drops elements that compare as equal", defect: "collection-trap",
    why: "<code>TreeSet</code> and <code>TreeMap</code> never call <code>equals</code>: <code>compare(a, b) == 0</code> means \"already present\". Two trains leaving at the same minute become one.",
    fix: "Break ties on every field that tells elements apart: <code>.thenComparing(Train::no)</code>.",
    code: ["TreeSet<Train> byTime = new TreeSet<>(Comparator.comparingInt(Train::departs));", "byTime.add(new Train(\"12951\", 1035));", "byTime.add(new Train(\"12627\", 1035));   // same minute, different train", "System.out.println(byTime.size());", "TreeSet<Train> byTimeThenNo = new TreeSet<>(Comparator.comparingInt(Train::departs).thenComparing(Train::no));", "System.out.println(byTimeThenNo.size());"],
    output: ["1", "2"] },
  { title: "A <code>PriorityQueue</code> is not sorted", defect: "collection-trap",
    why: "The heap array only promises that each parent is no larger than its children. Printing or iterating shows that array; only <code>poll()</code> gives the elements in order.",
    fix: "Poll repeatedly. For the largest first, pass <code>Comparator.reverseOrder()</code>.",
    code: ["PriorityQueue<Integer> delays = new PriorityQueue<>(List.of(5, 1, 4, 2, 3));", "System.out.println(delays);", "while (!delays.isEmpty()) polled.append(delays.poll()).append(' ');", "System.out.println(polled.toString().trim());", "PriorityQueue<Integer> largestFirst = new PriorityQueue<>(Comparator.reverseOrder());", "largestFirst.addAll(List.of(5, 1, 4));", "System.out.println(largestFirst.poll() + \" \" + largestFirst.peek());"],
    output: ["[1, 2, 4, 5, 3]", "1 2 3 4 5", "5 4"] },
  { title: "<code>HashMap</code> order is not insertion order", defect: "contract",
    why: "A <code>HashMap</code> iterates bucket by bucket, in an order that depends on the hash codes and the table size. Output that \"must be in the order of first appearance\" comes out scrambled.",
    fix: "<code>LinkedHashMap</code> for insertion order, <code>TreeMap</code> for sorted order.",
    code: ["List<String> stops = List.of(\"Mumbai\", \"Pune\", \"Solapur\", \"Kalaburagi\", \"Hyderabad\");", "Map<String, Integer> hash = new HashMap<>(), linked = new LinkedHashMap<>(), tree = new TreeMap<>();", "for (int i = 0; i < stops.size(); i++) { hash.put(stops.get(i), i); linked.put(stops.get(i), i); tree.put(stops.get(i), i); }", "System.out.println(hash.keySet());", "System.out.println(linked.keySet());", "System.out.println(tree.keySet());"],
    output: ["[Kalaburagi, Solapur, Pune, Mumbai, Hyderabad]", "[Mumbai, Pune, Solapur, Kalaburagi, Hyderabad]", "[Hyderabad, Kalaburagi, Mumbai, Pune, Solapur]"] },
  { title: "Removing inside a for-each loop", defect: "collection-trap",
    why: "The loop's iterator notices that the list changed underneath it and throws.",
    fix: "<code>list.removeIf(...)</code>, an explicit <code>Iterator</code> with <code>it.remove()</code>, or build a new list.",
    code: ["List<Integer> waitlist = new ArrayList<>(List.of(3, 8, 5, 8));", "for (int x : waitlist) if (x == 8) waitlist.remove(Integer.valueOf(x));", "List<Integer> again = new ArrayList<>(List.of(3, 8, 5, 8));", "again.removeIf(x -> x == 8);", "System.out.println(again);"],
    output: ["ConcurrentModificationException", "[3, 5]"] },
  { title: "The two ends of an <code>ArrayDeque</code>", defect: "collection-trap",
    why: "<code>push</code>, <code>pop</code> and <code>peek</code> work at the front, like a stack; <code>offer</code> adds at the back, like a queue. Mixing them by accident gives the wrong order. <code>poll</code> and <code>peek</code> return <code>null</code> on an empty deque, while <code>remove</code> and <code>pop</code> throw, and <code>null</code> elements are refused.",
    fix: "One pair per use: <code>push</code>/<code>pop</code> for a stack, <code>offer</code>/<code>poll</code> for a queue, the <code>…First</code>/<code>…Last</code> methods for a deque.",
    code: ["Deque<Integer> d = new ArrayDeque<>();", "d.push(1);", "d.push(2);", "d.offer(3);", "System.out.println(d);", "System.out.println(d.pop() + \" \" + d.pollLast());", "Deque<Integer> empty = new ArrayDeque<>();", "System.out.println(\"poll on empty: \" + empty.poll() + \", peek on empty: \" + empty.peek());"],
    output: ["[2, 1, 3]", "2 3", "push(null): NullPointerException", "poll on empty: null, peek on empty: null", "remove on empty: NoSuchElementException"] },
  { title: "<code>int</code> overflow, and widening too late", defect: "overflow",
    why: "<code>int</code> arithmetic wraps round silently. In <code>long late = fare * seats</code> the multiplication happens in <code>int</code> first, so the <code>long</code> receives an already wrong value. <code>Math.abs(Integer.MIN_VALUE)</code> stays negative.",
    fix: "Use <code>long</code> for sums and products, and cast one operand before the operation: <code>(long) fare * seats</code>.",
    code: ["int fare = 1_000_000_000, seats = 3;", "int total = fare + fare + fare;", "long late = fare * seats;               // the int product overflows first", "long early = (long) fare * seats;", "System.out.println(total + \" \" + late + \" \" + early);", "System.out.println(Math.abs(Integer.MIN_VALUE) + \" \" + (Integer.MAX_VALUE + 1));"],
    output: ["-1294967296 -1294967296 3000000000", "-2147483648 -2147483648"] },
  { title: "\"Infinity\" plus an edge weight", defect: "overflow",
    why: "<code>Integer.MAX_VALUE + 5</code> wraps to a large negative number, so a station nobody has reached looks like a shortcut in Dijkstra or Bellman–Ford.",
    fix: "Skip unreached nodes, use an infinity such as 10⁹ that leaves room for one more weight, or store distances in <code>long</code>.",
    code: ["int[] dist = {0, Integer.MAX_VALUE, Integer.MAX_VALUE};   // station 1 not reached yet", "int w = 5;", "System.out.println(dist[1] + w < dist[2]);", "final int INF = 1_000_000_000;                            // half of int range: INF + w fits", "int[] safe = {0, INF, INF};", "System.out.println(safe[1] + w < safe[2]);"],
    output: ["true", "false"] },
  { title: "<code>(lo + hi) / 2</code> overflows", defect: "overflow",
    why: "In a binary search on the answer, lo and hi can both be above 10⁹, and their sum passes 2 147 483 647.",
    fix: "<code>lo + (hi - lo) / 2</code>, or <code>(lo + hi) &gt;&gt;&gt; 1</code> when both are non-negative.",
    code: ["int lo = 1_500_000_000, hi = 2_000_000_000;", "System.out.println((lo + hi) / 2);", "System.out.println(lo + (hi - lo) / 2);", "System.out.println((lo + hi) >>> 1);"],
    output: ["-397483648", "1750000000", "1750000000"] },
  { title: "<code>%</code> and <code>/</code> with negative numbers", defect: "modulo",
    why: "In Java, <code>%</code> keeps the sign of the left operand and <code>/</code> rounds towards zero. Stepping back round a ring of platforms gives a negative index.",
    fix: "<code>Math.floorMod(a, n)</code> for an index in 0..n − 1, and <code>Math.floorDiv</code> to round down.",
    code: ["System.out.println(-7 % 3 + \" \" + Math.floorMod(-7, 3));", "System.out.println(-7 / 2 + \" \" + Math.floorDiv(-7, 2));", "int platforms = 5, at = 1, back = 3;                     // step back 3 platforms on a ring", "System.out.println((at - back) % platforms + \" \" + Math.floorMod(at - back, platforms));"],
    output: ["-1 2", "-3 -4", "-2 3"] },
  { title: "A <code>char</code> is a number", defect: "other",
    why: "<code>char + int</code> is an <code>int</code>. With a <code>String</code> on the left, <code>+</code> concatenates from left to right; with a number first, it adds first. Compound assignment (<code>c += 1</code>) casts back to <code>char</code>.",
    fix: "Cast when you want a character: <code>(char) (c + 1)</code>; <code>c - '0'</code> is a digit's value and <code>c - 'a'</code> a letter's index.",
    code: ["char c = 'a';", "System.out.println(c + 1);", "System.out.println((char) (c + 1));", "System.out.println(\"\" + c + 1);", "System.out.println(c + 1 + \"\");", "System.out.println('7' - '0');", "c += 1;                                  // compound assignment casts back to char", "System.out.println(c);"],
    output: ["98", "b", "a1", "98", "7", "b"] },
  { title: "<code>==</code> on strings", defect: "collection-trap",
    why: "A string built while the program runs is a new object, so <code>==</code> is false even when the text is the same. (Two literals are shared, which hides the bug in small tests.)",
    fix: "Always <code>equals</code>.",
    code: ["int n = 42;", "String built = \"PNR\" + n;", "String literal = \"PNR42\";", "System.out.println(built == literal);", "System.out.println(built.equals(literal));"],
    output: ["false", "true"] },
  { title: "<code>split</code> takes a regular expression", defect: "io",
    why: "In a regular expression <code>.</code> matches every character, so every piece is empty, and <code>split</code> drops trailing empty strings unless you pass a negative limit.",
    fix: "Escape special characters (<code>\"\\\\.\"</code>, <code>\"\\\\|\"</code>), and pass <code>-1</code> to keep trailing empty fields. For judge input, prefer a <code>StringTokenizer</code>.",
    code: ["System.out.println(\"12.30\".split(\".\").length);", "System.out.println(Arrays.toString(\"12.30\".split(\"\\\\.\")));", "System.out.println(\"A1,B2,,\".split(\",\").length + \" \" + \"A1,B2,,\".split(\",\", -1).length);"],
    output: ["0", "[12, 30]", "2 4"] },
  { title: "One list shared by every slot", defect: "state-leak",
    why: "<code>Collections.nCopies(3, new ArrayList&lt;&gt;())</code> and <code>Arrays.fill(rows, new ArrayList&lt;&gt;())</code> put the same list object in every slot, so an edge added to vertex 0 appears everywhere.",
    fix: "Create one new list per slot in a loop.",
    code: ["List<List<Integer>> adj = new ArrayList<>(Collections.nCopies(3, new ArrayList<>()));", "adj.get(0).add(1);", "System.out.println(adj);", "List<List<Integer>> fresh = new ArrayList<>();", "for (int i = 0; i < 3; i++) fresh.add(new ArrayList<>());", "fresh.get(0).add(1);", "System.out.println(fresh);"],
    output: ["[[1], [1], [1]]", "[[1], [], []]"] },
  { title: "Backtracking that stores the path itself", defect: "state-leak",
    why: "<code>out.add(path)</code> stores a reference to the one list that the search keeps changing. When the search ends, every stored entry is that same, now empty, list.",
    fix: "Store a snapshot: <code>out.add(new ArrayList&lt;&gt;(path))</code>.",
    code: ["subsets(new int[]{1, 2}, 0, new ArrayList<>(), wrong, false);", "subsets(new int[]{1, 2}, 0, new ArrayList<>(), right, true);", "if (i == a.length) { out.add(copy ? new ArrayList<>(path) : path); return; }", "subsets(a, i + 1, path, out, copy);                       // skip a[i]", "path.add(a[i]);", "subsets(a, i + 1, path, out, copy);                       // take a[i]", "path.remove(path.size() - 1);"],
    output: ["[[], [], [], []]", "[[], [2], [1], [1, 2]]"] },
  { title: "A <code>PrintWriter</code> that is never flushed", defect: "io",
    why: "<code>new PrintWriter(System.out)</code> collects text in a buffer and writes it only when flushed or closed. A program that ends without <code>flush()</code> prints nothing from it.",
    fix: "Call <code>out.flush()</code> (or <code>close()</code>) once at the end, or collect the output in a <code>StringBuilder</code> and print it once.",
    code: ["PrintWriter out = new PrintWriter(System.out);", "out.print(\"this line is lost\");          // no flush() or close()", "System.out.println(\"after the unflushed PrintWriter\");", "PrintWriter flushed = new PrintWriter(System.out);", "flushed.println(\"this line arrives\");", "flushed.flush();"],
    output: ["after the unflushed PrintWriter", "this line arrives"] },
  { title: "Deep recursion overflows the stack", defect: "recursion",
    why: "Each call takes a frame on the thread's stack, which is small by default. On the course machine the main thread overflowed after between 10 715 and 22 326 nested calls of a tiny method in 14 runs, and a recursion 10⁶ deep (a DFS along a path, say) always failed.",
    fix: "Rewrite it as a loop with an <code>ArrayDeque</code> as the stack, or run the solver on a thread with a large stack, as below. The fourth constructor argument is a request that some platforms ignore. For local runs only, <code>java -Xss512m</code> enlarges the main thread's stack too.",
    code: ["static int depth(int n) { return n == 0 ? 0 : 1 + depth(n - 1); }", "try {", "System.out.println(depth(1_000_000));", "} catch (StackOverflowError e) {", "System.out.println(\"main thread: StackOverflowError\");", "}", "int[] result = new int[1];", "Thread big = new Thread(null, () -> result[0] = depth(1_000_000), \"solver\", 1L << 29);   // 512 MB stack", "big.start();", "try { big.join(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }", "System.out.println(\"512 MB thread: \" + result[0]);"],
    output: ["main thread: StackOverflowError", "512 MB thread: 1000000"] },
  { title: "A <code>Comparator</code> cannot sort an <code>int[]</code>", defect: "collection-trap",
    why: "Comparators work on objects, and an <code>int[]</code> holds primitives, so <code>Arrays.sort(fares, Collections.reverseOrder())</code> does not compile:",
    fix: "Sort ascending and reverse in place, or use an <code>Integer[]</code> (boxing costs time and memory).",
    extra: out(["SortIntDescending.java:8: error: no suitable method found for sort(int[],Comparator<Object>)"]),
    code: ["int[] fares = {300, 120, 450};", "Arrays.sort(fares);                                       // ascending, primitives", "for (int i = 0, j = fares.length - 1; i < j; i++, j--) { int t = fares[i]; fares[i] = fares[j]; fares[j] = t; }", "Integer[] boxed = {300, 120, 450};", "Arrays.sort(boxed, Collections.reverseOrder());           // objects take a Comparator"],
    output: ["[450, 300, 120]", "[450, 300, 120]"] }
];
const PITFALL_GROUPS = { 0: "Boxing, equality and the collection APIs", 11: "Numbers and characters", 16: "Strings", 18: "Shared state", 20: "Output, recursion and sorting primitives" };
const pitfalls = `<p>Each trap below comes with the lines that show it and the output of a real run. All of them are in one program, <code>practice/banks/reference/Pitfalls.java</code> in the course repository: <code>java --source 21 Pitfalls.java</code> runs every demonstration, and <code>java --source 21 Pitfalls.java 7</code> runs only number 7. Each one names its defect category, which links to the matching tracing drills and find-the-bug items.</p>
${PITFALLS.map((p, i) => `${PITFALL_GROUPS[i] ? `<p><b>${PITFALL_GROUPS[i]}</b></p>\n` : ""}<details class="disclosure"><summary>${i + 1}. ${p.title}</summary>
<p class="small">Defect category: ${defectLink(p.defect)}</p>
<p>${p.why}</p>
${p.extra || ""}
${java(p.code)}
<p>Output:</p>
${out(p.output)}
<p><b>Fix:</b> ${p.fix}</p>
</details>`).join("\n")}`;

const TOKEN_MAIN = [
  "import java.io.*;", "import java.util.*;", "",
  "public class Main {",
  "    static BufferedReader in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);",
  "    static StringTokenizer tokens;", "",
  "    static String next() throws IOException {",
  "        while (tokens == null || !tokens.hasMoreTokens()) {",
  "            String line = in.readLine();",
  "            if (line == null) return null;            // end of input",
  "            tokens = new StringTokenizer(line);",
  "        }",
  "        return tokens.nextToken();",
  "    }",
  "    static int nextInt() throws IOException { return Integer.parseInt(next()); }",
  "    static long nextLong() throws IOException { return Long.parseLong(next()); }", "",
  "    public static void main(String[] args) throws IOException {",
  "        int n = nextInt(), q = nextInt();",
  "        long[] prefix = new long[n + 1];              // prefix[i] = sum of the first i counts",
  "        for (int i = 0; i < n; i++) prefix[i + 1] = prefix[i] + nextLong();",
  "        StringBuilder out = new StringBuilder();",
  "        for (int k = 0; k < q; k++) {",
  "            int l = nextInt(), r = nextInt();",
  "            out.append(prefix[r] - prefix[l - 1]).append('\\n');",
  "        }",
  "        System.out.print(out);                        // one write for the whole output",
  "    }",
  "}"
];
const BYTE_READER = [
  "static final class FastReader {",
  "    private final InputStream in;",
  "    private final byte[] buf = new byte[1 << 16];",
  "    private int len = 0, pos = 0;",
  "    FastReader(InputStream in) { this.in = in; }", "",
  "    private int read() throws IOException {",
  "        if (pos == len) {",
  "            len = in.read(buf, 0, buf.length);",
  "            pos = 0;",
  "            if (len <= 0) return -1;              // end of input",
  "        }",
  "        return buf[pos++];",
  "    }",
  "    long nextLong() throws IOException {",
  "        int c = read();",
  "        while (c != -1 && c <= ' ') c = read();   // skip spaces and line breaks",
  "        if (c == -1) throw new EOFException();",
  "        boolean negative = c == '-';",
  "        if (negative) c = read();",
  "        long x = 0;",
  "        while (c >= '0' && c <= '9') {",
  "            x = x * 10 + (c - '0');",
  "            c = read();",
  "        }",
  "        return negative ? -x : x;",
  "    }",
  "    int nextInt() throws IOException { return (int) nextLong(); }",
  "}"
];
const BYTE_MAIN = [
  "FastReader fr = new FastReader(System.in);",
  "PrintWriter out = new PrintWriter(new BufferedOutputStream(System.out, 1 << 16));",
  "int n = fr.nextInt(), q = fr.nextInt();",
  "out.println(prefix[r] - prefix[l - 1]);",
  "out.flush();                                  // without this nothing is printed"
];
const fastIo = `<p>On CSES, AtCoder, Codeforces and in many online assessments your program reads all of its input from standard input and prints to standard output within a time limit. With 10⁶ numbers, how you read and print can cost more than the algorithm (${ln("m02-l6")}, which times <code>Scanner</code> against these readers).</p>
<ul>
<li><b>Read</b> with a <code>BufferedReader</code> and a <code>StringTokenizer</code>, or with the byte reader below for millions of numbers. Avoid <code>Scanner</code> for large input: it matches every token against a regular expression.</li>
<li><b>Print once.</b> Append every answer to one <code>StringBuilder</code> and print it at the end, or use a <code>PrintWriter</code> and call <code>flush()</code> at the end (pitfall 21 shows what happens without it).</li>
<li><b>Sums in <code>long</code>.</b> Read counts with <code>nextLong()</code> when their sum can pass 2 147 483 647.</li>
<li><b>Many test cases:</b> read t, then handle each case completely, creating or resetting all of its state inside the loop.</li>
<li><b>No count given:</b> read until <code>next()</code> returns <code>null</code> (or <code>readLine()</code> does).</li>
</ul>
<p><b>The standard template.</b> The example task: n stations with the number of passengers who boarded at each, then q queries <code>l r</code>; print the passengers who boarded at stations l to r. Prefix sums answer each query in O(1).</p>
${java(TOKEN_MAIN)}
<p>Input and output of a run (<code>java --source 21 Main.java &lt; input.txt</code>):</p>
${out(["5 3", "4 1 3 9 2", "1 3", "2 5", "4 4"])}
${out(["8", "15", "9"])}
<p><b>A faster reader for very large input.</b> It reads 64 KB at a time and builds each number digit by digit, so it creates no <code>String</code> at all, and it handles negative numbers, Windows line endings and a missing final newline. It replaces <code>next()</code> in the same program, and a <code>PrintWriter</code> over a buffered stream replaces the <code>StringBuilder</code>:</p>
${java(BYTE_READER)}
<p>In <code>main</code>:</p>
${java(BYTE_MAIN)}
<p>Both versions, in <code>practice/banks/reference/io/</code>, passed four test inputs (the sample, numbers split across lines, sums past the <code>int</code> range, and Windows line endings without a final newline), and printed identical answers for a generated input of 10⁶ counts and 2·10⁵ queries.</p>`;

const setup = `<p>Any JDK from 21 upwards runs the course's files: everything is written at the Java 21 language level and run with <code>java --source 21</code>. The JDK 21 and JDK 25 builds used for this course print "LTS" (long-term support) in <code>java -version</code>. JDK 17 cannot run the harnesses, as the troubleshooting list in the next section shows.</p>
<p><b>WSL 2 on Windows</b> (the course's default). In PowerShell opened as administrator, <code>wsl --install</code> installs WSL with Ubuntu; restart when it asks. WSL is a Linux system with its own programs, so install a JDK inside it even if Windows already has one. SDKMAN! needs <code>zip</code>, <code>unzip</code> and <code>curl</code>; then:</p>
${shell(["curl -s \"https://get.sdkman.io\" | bash", "source \"$HOME/.sdkman/bin/sdkman-init.sh\"", "sdk version", "sdk list java            # the identifiers, such as the Temurin builds ending in -tem", "sdk install java <identifier>", "java -version"])}
<p><code>sdk install java</code> with no identifier installs the latest stable version that SDKMAN! offers.</p>
<p><b>Windows without WSL.</b> Install a JDK with winget, or with the .msi installer from <a href="https://adoptium.net/">Adoptium (Eclipse Temurin)</a> or <a href="https://docs.aws.amazon.com/corretto/latest/corretto-25-ug/downloads-list.html">Amazon Corretto</a>, then open a new terminal so that the new <code>PATH</code> applies:</p>
${shell(["winget install EclipseAdoptium.Temurin.25.JDK", "java -version"], "powershell")}
<p><code>EclipseAdoptium.Temurin.21.JDK</code> installs JDK 21 instead.</p>
<p><b>macOS.</b> SDKMAN! works as in WSL, or use the .pkg installer from Adoptium or Corretto. Also install Homebrew's <code>coreutils</code>, which provides <code>gtimeout</code>: the judge-style runner uses it to stop a test at its time limit, because macOS does not include the GNU <code>timeout</code> command.</p>
${shell(["brew install coreutils"])}
<p><b>Check.</b> <code>java -version</code> and <code>javac -version</code> should both report 21 or higher. If <code>java</code> is "not recognised" or "command not found", the JDK is not on your <code>PATH</code>: open a new terminal, or rerun the installer.</p>
<p class="small">The install commands come from the official instructions (<a href="https://learn.microsoft.com/en-us/windows/wsl/install">Microsoft: Install WSL</a>, <a href="https://sdkman.io/install/">SDKMAN! installation</a> and <a href="https://sdkman.io/usage/">usage</a>, the winget package manifests for Temurin 25 and 21, <a href="https://formulae.brew.sh/formula/coreutils">Homebrew coreutils</a>), checked on 24 December 2026. They were not run on the course machine, which has no Windows or macOS; everything in the next section was.</p>`;

const harness = `<p>No Java runs inside this page. Each problem page generates files you run on your own machine with one command, and you paste the last line of the output back into the page (${ln("m01-l3")}).</p>
<p><b>1. The single-file harness</b> (LeetCode-style problems). Download <code>P0560.java</code> from the problem's "Run it locally" part. The file starts with the harness class, because the source launcher runs the first class in a file; then come helper classes such as <code>ListNode</code>, and your <code>Solution</code> class is at the bottom. Paste or type your class there without its <code>import</code> lines (the harness imports <code>java.util.*</code> and more at the top), then run:</p>
${shell(["java --source 21 P0560.java"])}
<p>It runs the visible, hidden and performance tests, prints PASS or FAIL for each with the input, the expected and actual answers and the time, and ends with one RESULT line: the problem, the suite version, the score, one digit per test (1 for a pass) and a check code. The page accepts the line only if the code matches that suite and that pattern of passes, and then records "Passed (local run)" or the partial score. The last lines for LeetCode 1, with a correct class and then with the empty starting class:</p>
${out(["All tests passed.", "Paste this line into the course page:", "RESULT P0001 s0t7c44j 11/11 11111111111 1f3gwd2"])}
${out(["11 of 11 tests did not pass.", "Paste this line into the course page:", "RESULT P0001 s0t7c44j 0/11 00000000000 1q87qkz"])}
<p>On a slow or busy laptop, <code>java -DlimitFactor=2 --source 21 P0560.java</code> doubles every time limit; the RESULT line is the same.</p>
<p><b>2. The stress harness.</b> When a problem has a brute force, the page also offers <code>StressP0560.java</code>: your class and a slow, plainly correct one, run on many small random inputs until they disagree. The optional arguments are the seed and the number of inputs.</p>
${shell(["java --source 21 StressP0560.java 7 400"])}
<p>For LeetCode 1 with a planted bug (inserting into the map before looking up the partner), it stopped at the 13th input and printed a command that replays exactly those 13 inputs, so the failing one is the last:</p>
${out(["Mismatch on trial 13:", "  input:        nums = [-2,-2], target = -4", "  brute force:  [0,1]", "  your answer:  [0,0]", "Reproduce it with:  java --source 21 StressP0001.java 7 13", "STRESS FAIL P0001 trial 13 seed 7"])}
<p>With a correct class it ends with <code>STRESS PASS P0001 400 seed 7</code>.</p>
<p><b>3. The judge-style package</b> (CSES, AtCoder and online-assessment problems). Unzip it: your solution goes in <code>Main.java</code> (<code>public class Main</code>, reading standard input), next to <code>Checker.java</code>, <code>Gen.java</code>, a <code>tests</code> folder and two runner scripts. Each script compiles with <code>javac --release 21</code>, runs every test with a time limit and a 64 MB stack (<code>-Xss64m</code>; a real judge may give less), and prints the RESULT line.</p>
${shell(["bash run-tests.sh                 # WSL, Linux or macOS", "LIMIT=5 bash run-tests.sh         # 5 seconds per test instead of the default"])}
${shell(["powershell -ExecutionPolicy Bypass -File run-tests.ps1", "powershell -ExecutionPolicy Bypass -File run-tests.ps1 -Limit 5"], "powershell")}
${out(["9 of 9 tests passed. Paste this line into the course page:", "RESULT CSES1068 s13szx0i 9/9 111111111 03ywma0"])}
<p>Why <code>-ExecutionPolicy Bypass</code>: on a Windows PC, the default policy of Windows PowerShell (the <code>powershell</code> command) is Restricted, which runs no scripts at all, and the default of PowerShell 7 is RemoteSigned, which refuses unsigned scripts that a browser such as Microsoft Edge has marked as downloaded from the internet. The parameter applies to that one PowerShell session and does not change the saved setting (<a href="https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_execution_policies?view=powershell-5.1">Microsoft: about Execution Policies</a>). A test that runs out of time shows <code>TLE</code> and, with a 2-second limit, "stopped after 2 s (time limit)".</p>
<p><b>Running one test by hand.</b> <code>java --source 21 Main.java &lt; tests/01.in</code> in bash; PowerShell has no <code>&lt;</code>, so pipe the file instead: <code>Get-Content tests\\01.in | java --source 21 Main.java</code>.</p>
<p><b>When it goes wrong: running the files.</b></p>
<ul>
<li><b><code>error: invalid value for --source option: 21</code>.</b> The JDK is older than 21 (this is JDK 17's message). Install JDK 21 or newer, and check <code>java -version</code>.</li>
<li><b><code>Error: Could not find or load main class P0560</code>.</b> You typed <code>java P0560</code>. Give the file name with <code>.java</code>: <code>java --source 21 P0560.java</code>.</li>
<li><b><code>error: class, interface, enum, or record expected</code> at an <code>import</code> line near the end.</b> You pasted your class together with its <code>import</code> lines. Delete them: imports must come before every class, and the harness already has them.</li>
<li><b>The browser saved the file as <code>P0560 (1).java</code>.</b> It still runs; put the name in quotes: <code>java --source 21 "P0560 (1).java"</code>.</li>
</ul>
<p><b>When it goes wrong: scripts, limits and the stack.</b></p>
<ul>
<li><b>PowerShell says running scripts is disabled.</b> Start the script with <code>powershell -ExecutionPolicy Bypass -File run-tests.ps1</code>, as above.</li>
<li><b>TLE on your laptop but the solution is right.</b> Give it more time: <code>-DlimitFactor=2</code>, <code>LIMIT=5</code> or <code>-Limit 5</code>. If it still runs out, check the complexity and the input reading.</li>
<li><b>On a Mac, every judge-style test fails with a <code>NullPointerException</code> from <code>readLine()</code>.</b> The script found neither <code>timeout</code> nor <code>gtimeout</code>. Install <code>coreutils</code> (<code>brew install coreutils</code>) and run it again.</li>
<li><b><code>StackOverflowError</code> on your machine but not in the judge-style runner.</b> The runner gives a 64 MB stack, and a plain <code>java</code> run does not. Make the recursion iterative (pitfall 22).</li>
</ul>
<p class="small">What was run, on 24 December 2026: the downloaded files of LeetCode 1 and CSES 1068 from this build, with JDK 21.0.13 and JDK 25.0.5 on Linux (the same bash as in WSL 2), the PowerShell script under PowerShell 7.7.1 for Linux, the bash script with a <code>PATH</code> that, like a Mac without coreutils, has no <code>timeout</code>, and JDK 17.0.2 for the version error. Nothing was run on Windows itself or on a Mac. <code>node practice/banks/reference/verify.mjs</code> repeats every check.</p>`;

// ------------------------------------------------------------------ the command quick reference

const commands = [
  { title: "Check your setup", items: [
    { cmd: "java -version", what: "The JDK that runs your files: it must say 21 or higher. JDK 21 and 25 also print LTS." },
    { cmd: "javac -version", what: "The compiler, used by the judge-style runner scripts." },
    { cmd: "command -v java", what: "bash (WSL, macOS, Linux): where the java on your PATH lives." },
    { cmd: "(Get-Command java).Source", what: "PowerShell: the same question." }
  ] },
  { title: "Run a problem's harness", items: [
    { cmd: "java --source 21 P0560.java", what: "Run the single-file harness (replace P0560 with the problem id): every test, then the RESULT line to paste into the page." },
    { cmd: "java -DlimitFactor=2 --source 21 P0560.java", what: "The same with every time limit doubled, for a slow or busy machine." },
    { cmd: "java --source 21 \"P0560 (1).java\"", what: "A file the browser renamed still runs; quote the name." }
  ] },
  { title: "Stress tests", items: [
    { cmd: "java --source 21 StressP0560.java", what: "Your class against the brute force on random inputs, with the seed and count the page chose." },
    { cmd: "java --source 21 StressP0560.java 7 400", what: "Seed 7, 400 inputs. The first mismatch prints its input, both answers and a command that reproduces it." },
    { cmd: "java --source 21 StressP0560.java 7 13", what: "Replay a failure: the seed and the trial number from the \"Reproduce it with\" line." }
  ] },
  { title: "Judge-style problems", items: [
    { cmd: "bash run-tests.sh", what: "WSL, macOS or Linux: compile Main.java with --release 21 and run every test with its time limit." },
    { cmd: "LIMIT=5 bash run-tests.sh", what: "The same with 5 seconds per test." },
    { cmd: "powershell -ExecutionPolicy Bypass -File run-tests.ps1", what: "Windows PowerShell: the same runner. Bypass applies to this session only." },
    { cmd: "powershell -ExecutionPolicy Bypass -File run-tests.ps1 -Limit 5", what: "PowerShell with 5 seconds per test." },
    { cmd: "java --source 21 Main.java < tests/01.in", what: "bash: run one test by hand and read the output yourself." },
    { cmd: "Get-Content tests\\01.in | java --source 21 Main.java", what: "PowerShell has no < redirection, so pipe the file in." }
  ] },
  { title: "Compile and run by hand", items: [
    { cmd: "javac --release 21 -d out Main.java", what: "Compile at the Java 21 level into the folder out (the runner scripts do this for you)." },
    { cmd: "java -cp out Main < input.txt", what: "Run the compiled class on a saved input." },
    { cmd: "javac --release 21 -Xlint:all -d out Main.java", what: "The same with every compiler warning switched on, such as unchecked generic casts." }
  ] },
  { title: "Time, memory and the stack", items: [
    { cmd: "time java --source 21 Main.java < big.in", what: "bash: how long one run takes, including the JVM start and the compilation of the source file." },
    { cmd: "Measure-Command { Get-Content big.in | java --source 21 Main.java }", what: "PowerShell: the same measurement." },
    { cmd: "java -Xss512m --source 21 Main.java < input.txt", what: "Local runs only: a 512 MB stack for the main thread, to test a deep recursion. A judge will not take this flag, so keep an iterative version." },
    { cmd: "java -XX:+PrintFlagsFinal -version", what: "Every JVM setting. Look for ThreadStackSize: 1024 KB was the default stack on the course machine." }
  ] },
  { title: "Install once · Illustrative (not run)", items: [
    { cmd: "wsl --install", what: "Windows, in an administrator PowerShell: install WSL 2 with Ubuntu, then restart. These install commands come from the official instructions and were not run on the course machine." },
    { cmd: "curl -s \"https://get.sdkman.io\" | bash", what: "WSL, macOS or Linux: install SDKMAN!, then open a new terminal." },
    { cmd: "sdk list java", what: "SDKMAN!: the JDK builds you can install, with their identifiers." },
    { cmd: "sdk install java", what: "SDKMAN!: install the latest stable JDK it offers, or add an identifier from the list." },
    { cmd: "winget install EclipseAdoptium.Temurin.25.JDK", what: "Windows: install Eclipse Temurin JDK 25 (EclipseAdoptium.Temurin.21.JDK for 21)." },
    { cmd: "brew install coreutils", what: "macOS: provides gtimeout, which the judge-style runner uses for time limits." }
  ] }
];


// Practice sites and visual explanations elsewhere (section A7 of the brief): links only.
const elsewhere = `<p>Other sites that are worth your time. They are links only: the course copies nothing from them, and nothing here needs an account except LeetCode, which is free.</p>
<table><thead><tr><th>Site</th><th>Use it for</th></tr></thead><tbody>
<tr><td><a href="https://leetcode.com/" target="_blank" rel="noopener noreferrer">LeetCode</a></td><td>The main interview-style practice; every LeetCode problem in this course is free (no Premium needed).</td></tr>
<tr><td><a href="https://cses.fi/problemset/" target="_blank" rel="noopener noreferrer">CSES Problem Set</a></td><td>400 problems in 18 sections with judge-style input; Java there is Java 11, so leave out newer language features.</td></tr>
<tr><td><a href="https://atcoder.jp/contests/dp" target="_blank" rel="noopener noreferrer">AtCoder Educational DP Contest</a></td><td>26 classic DP problems, A to Z, for state design.</td></tr>
<tr><td><a href="https://codeforces.com/edu/courses" target="_blank" rel="noopener noreferrer">Codeforces EDU</a></td><td>Step-by-step courses with practice sets (binary search, two pointers, segment trees, disjoint sets).</td></tr>
<tr><td><a href="https://cp-algorithms.com/" target="_blank" rel="noopener noreferrer">CP-Algorithms</a></td><td>Reference articles for range queries, string algorithms and flows.</td></tr>
<tr><td><a href="https://usaco.guide/" target="_blank" rel="noopener noreferrer">USACO Guide</a></td><td>Graded modules and advice on how to practise.</td></tr>
<tr><td><a href="https://cses.fi/book/book.pdf" target="_blank" rel="noopener noreferrer">Laaksonen, Competitive Programmer's Handbook</a></td><td>A free book that goes with CSES: theory for Tier 3 and Tier 4 topics.</td></tr>
<tr><td><a href="https://jeffe.cs.illinois.edu/teaching/algorithms/" target="_blank" rel="noopener noreferrer">Erickson, Algorithms</a></td><td>A free, rigorous book on recursion, DP and graphs, for "Go deeper" reading.</td></tr>
</tbody></table>
<p><b>Visual explanations.</b> These complement the course's own visualisers, which ask you to predict every step:</p>
<table><thead><tr><th>Site</th><th>Use it for</th></tr></thead><tbody>
<tr><td><a href="https://pythontutor.com/java.html" target="_blank" rel="noopener noreferrer">Python Tutor (Java)</a></td><td>Step through your own Java code online: frames, references and collections. It runs your code on its server, so it needs internet.</td></tr>
<tr><td><a href="https://visualgo.net/en" target="_blank" rel="noopener noreferrer">VisuAlgo</a></td><td>Animations of sorting, data structures and graph algorithms on your own input. Use this address: look-alike domains exist.</td></tr>
<tr><td><a href="https://www.cs.usfca.edu/~galles/visualization/Algorithms.html" target="_blank" rel="noopener noreferrer">USFCA Data Structure Visualizations</a></td><td>Heaps, BSTs, balanced trees, hashing and graph algorithms; works on a phone.</td></tr>
<tr><td><a href="https://www.hello-algo.com/en/" target="_blank" rel="noopener noreferrer">Hello Algo</a></td><td>An open-source book with animated diagrams and Java code, friendly for a second explanation.</td></tr>
</tbody></table>
<p>Watching an animation is not practice: before each step, say what you expect to happen, as the course's visualisers make you do.</p>`;

export default {
  cheatsheets: [
    { id: "constraints", title: "Constraints to complexity", module: "m03", html: constraints },
    { id: "collections", title: "Java collections and their costs", module: "m02", html: collections },
    { id: "graph-algorithms", title: "Graph algorithms: which one to use", module: "m20", html: graphs },
    { id: "dp-method", title: "The DP method card", module: "m22", html: dp },
    { id: "edge-cases", title: "The edge-case checklist", module: "m01", html: edgeCases },
    { id: "interview-protocol", title: "The interview protocol card", module: "m01", html: protocol },
    { id: "defects", title: "The defect taxonomy", module: "m01", html: defectSheet },
    { id: "elsewhere", title: "Practice sites and visual explanations elsewhere", module: "m01", html: elsewhere }
  ],
  toolbox: [
    { id: "costs", title: "What each collection call costs", html: costs },
    { id: "internals", title: "What the JDK 21 source says", html: internals },
    { id: "pitfalls", title: "Pitfalls, each with a proof you can run", html: pitfalls },
    { id: "fast-io", title: "Fast input and output", html: fastIo },
    { id: "setup", title: "Install and check a JDK: WSL, Windows and macOS", html: setup },
    { id: "harness", title: "Running the harnesses", html: harness }
  ],
  commands
};
