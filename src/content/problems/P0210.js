export default {
  id: "P0210",
  source: "LeetCode 210",
  site: "leetcode",
  num: 210,
  title: "Course Schedule II",
  url: "https://leetcode.com/problems/course-schedule-ii/",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["topo-sort", "graph-traversal"],
  module: "m20",
  seenInGuide: true,

  contract: `<p>There are <code>numCourses</code> courses, numbered 0 to <code>numCourses − 1</code>. Each pair <code>[a, b]</code> in <code>prerequisites</code> means course <code>b</code> must be taken before course <code>a</code>. Return an order that contains every course exactly once and puts each course after all of its prerequisites. Any valid order is accepted. If no such order exists, because some courses depend on each other in a cycle, return an empty array.</p>`,
  clarify: [
    { q: "Which way does a pair point?", a: "[a, b] means b first, then a. In the graph the edge goes from b to a. Reading it the other way round is the most common bug on this problem." },
    { q: "If several orders are valid, which one should I return?", a: "Any of them. The tests use a checker that verifies every course appears once and every prerequisite comes before the course that needs it." },
    { q: "What do I return when it is impossible?", a: "An empty array, not the part of the order you managed to build." },
    { q: "Can a pair repeat, or can a course require itself?", a: "LeetCode's constraints rule both out, but the course's hidden tests include one of each, to check that your code does not quietly depend on that. Kahn's algorithm handles both without extra code: a repeated pair adds 1 to a count twice and later subtracts 1 twice, and a course that requires itself is a cycle of length one." }
  ],
  constraints: `<p>1 ≤ <code>numCourses</code> ≤ 2000 · 0 ≤ <code>prerequisites.length</code> ≤ numCourses·(numCourses − 1) · each pair is <code>[a, b]</code> with 0 ≤ a, b &lt; numCourses · a ≠ b · all pairs are distinct</p>`,
  target: `<p>V = 2000 courses and up to E = 2000 · 1999 ≈ 4·10⁶ pairs. A linear-time graph algorithm, O(V + E), is a few million steps. An approach that rescans the whole list of pairs every time it takes a course is O(V·E), up to 8·10⁹ steps, and the course's performance tests with 10⁶ pairs make it time out. So: adjacency lists, and each course and each pair handled a constant number of times.</p>`,
  handExample: {
    input: "numCourses = 3, prerequisites = [[0, 1], [0, 2], [1, 2]]",
    answer: "[2, 1, 0]",
    accept: ["[2, 1, 0]", "2, 1, 0", "2 1 0"],
    explain: `<p>Course 0 needs courses 1 and 2, and course 1 needs course 2. Course 2 needs nothing, so it must come first. Then course 1 is free, and course 0 can only come last. Here the order is unique; usually several orders are valid.</p>`
  },
  six: {
    contract: "Return an order of all courses with every prerequisite before the course that needs it ([a, b] means b before a); any valid order; an empty array if a cycle makes it impossible.",
    constraints: "V ≤ 2000 and E up to about 4·10⁶: O(V + E) with adjacency lists; no rescanning of the pair list.",
    example: "3 courses, [[0, 1], [0, 2], [1, 2]] → [2, 1, 0]; 2 courses, [[1, 0], [0, 1]] → [].",
    brute: "Repeatedly scan the courses for one whose prerequisites are all taken, checking every pair: O(V·(V + E)) or worse. If a scan finds nothing while courses remain, there is a cycle.",
    bottleneck: "Each scan asks \"which courses are ready now?\" from scratch. Keeping a count of untaken prerequisites per course, and a list of who depends on each course, means taking a course only touches its own dependents.",
    invariant: "A course is in the queue exactly when all its prerequisites are already in the order. If the loop ends with fewer than numCourses courses taken, the rest contain a cycle. It breaks if the edges point the wrong way or if a partial order is returned."
  },
  hints: {
    h1: `<p>A course can be taken as soon as every course it needs has been taken. Which courses can you take on the first day? What changes for the other courses once you take one?</p>`,
    h2: `<p>For each course, keep the number of its prerequisites that are not yet taken: its <i>in-degree</i> in the graph with an edge <code>b → a</code> for every pair <code>[a, b]</code>. The courses with count 0 are exactly the ones you can take now. When can you be sure that no order exists at all?</p>`,
    idea: `<p>Kahn's algorithm. Build adjacency lists <code>b → a</code> and the in-degrees, and put every course with in-degree 0 in a queue. Repeatedly take a course from the queue, append it to the order, and decrement the in-degree of each course that needs it, adding a course to the queue when its count reaches 0. If the order ends with fewer than <code>numCourses</code> courses, the rest are stuck behind a cycle: return an empty array.</p>`
  },
  steps: [
    { label: "Build the graph the right way round", html: `<p>For each pair <code>[a, b]</code>, add <code>a</code> to the list of courses that depend on <code>b</code> and increase <code>indegree[a]</code>. Now <code>indegree[c]</code> is the number of prerequisites of <code>c</code> that are not yet taken.</p>` },
    { label: "Seed the queue with free courses", html: `<p>Every course with <code>indegree[c] == 0</code> needs nothing, so it can be taken immediately. Put all of them in an <code>ArrayDeque</code>.</p>` },
    { label: "Take a ready course and release its dependents", html: `<p>Poll a course, write it at <code>order[size++]</code>, and decrement the in-degree of each course in its list. A course whose count reaches 0 has just had its last prerequisite taken, so it joins the queue. Each course joins exactly once, because its count reaches 0 exactly once.</p>` },
    { label: "Detect a cycle by counting", html: `<p>When the queue is empty, compare <code>size</code> with <code>numCourses</code>. If every course was taken, <code>order</code> is the answer. If not, the remaining courses are blocked by a cycle, so return <code>new int[0]</code>. No separate cycle search is needed: the count is the test.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> At the top of each loop iteration: (1) every course in <code>order[0..size)</code> appears after all of its prerequisites; (2) for every course <code>c</code>, <code>indegree[c]</code> equals the number of pairs <code>[c, b]</code> whose <code>b</code> is not yet in the order; (3) the queue holds exactly the courses not yet in the order whose count is 0.</p>
<p><b>Initialisation.</b> The order is empty, the counts are the full numbers of prerequisites, and the queue holds the courses with none, so all three parts hold.</p>
<p><b>Maintenance.</b> The polled course has count 0 by (3), so all of its prerequisites are already in the order, and appending it keeps (1). Its pairs are now satisfied, so decrementing the count of each dependent once per pair keeps (2). A dependent whose count reaches 0 is added to the queue; no other course's count changed, so (3) still holds. A course is added only at the moment its count reaches 0, which happens once, so no course is taken twice.</p>
<p><b>If all courses are taken,</b> the order contains each course once and, by (1), respects every pair: it is a valid answer.</p>
<p><b>If fewer are taken, no order exists.</b> Let R be the courses never taken. When the loop stops the queue is empty, so by (3) and (2) every course in R still has a prerequisite in R. Start anywhere in R and keep stepping to an untaken prerequisite: R is finite, so the walk must revisit a course, which gives a cycle of courses each requiring the next. In any proposed order, the earliest course of that cycle would come before its own prerequisite, a contradiction. So the empty array is the correct answer.</p>`,
  complexity: `<p><b>Time:</b> creating V empty <code>ArrayList</code>s is O(V); each of the E pairs is added to one list in O(1) amortised time and counted once. Every course enters and leaves the <code>ArrayDeque</code> at most once, O(1) each. When a course is taken, the loop runs over its own list, so over the whole run every pair is followed exactly once. Total O(V + E): about 2000 + 4·10⁶ steps at the maximum.</p>
<p><b>Space:</b> O(V + E) for the lists, plus O(V) for the counts, the queue and the order. In Java the lists hold boxed <code>Integer</code>s: Java caches only −128 to 127, so with 4·10⁶ pairs that is millions of 16-byte objects, roughly 80 MB. When memory matters, build an <code>int[]</code>-based adjacency instead (count the out-degrees, then fill one array of size E by offsets).</p>`,
  traceNote: `<p>Each row is one course taken from the queue. Watch the <code>indegree</code> column: a course joins the ready queue at the moment its count reaches 0, never earlier. Course 3 needs both 1 and 2, so it waits in between with a count of 1 and joins only after course 2 is taken.</p>`,
  wrong: [
    {
      id: "w1", label: "Reading the pair the wrong way round", defect: "contract",
      find: "            next.get(p[1]).add(p[0]);\n            indegree[p[0]]++;",
      replace: "            next.get(p[0]).add(p[1]);\n            indegree[p[1]]++;",
      why: `<p>The pair <code>[1, 0]</code> means "take 0 before 1", so the edge is 0 → 1. With the edge reversed, the algorithm runs perfectly on the wrong graph and returns an order in which every course comes <i>before</i> its prerequisites: [1, 0] instead of [0, 1]. Cycles are still detected, because a reversed cycle is still a cycle, which is why this bug can survive the cycle tests.</p>`,
      test: { a: [2, [[1, 0]]], e: [0, 1] }
    },
    {
      id: "w2", label: "Returning a partial order when a cycle remains", defect: "edge-case",
      find: "return size == numCourses ? order : new int[0];",
      replace: "return order;",
      why: `<p>When a cycle blocks some courses, the loop stops early and <code>order</code> is only filled up to <code>size</code>. The rest of the array still holds Java's default zeros, so two courses that require each other produce [0, 0], which even lists course 0 twice. The contract asks for an empty array in that case, and the count <code>size == numCourses</code> is exactly the cycle test.</p>`,
      test: { a: [2, [[1, 0], [0, 1]]], e: [] }
    },
    {
      id: "w3", label: "DFS with only a visited flag", defect: "visited",
      code: "import java.util.*;\n\nclass Solution {\n    public int[] findOrder(int numCourses, int[][] prerequisites) {\n        List<List<Integer>> next = new ArrayList<>();\n        for (int i = 0; i < numCourses; i++) next.add(new ArrayList<>());\n        for (int[] p : prerequisites) next.get(p[1]).add(p[0]);\n        boolean[] visited = new boolean[numCourses];\n        ArrayDeque<Integer> finished = new ArrayDeque<>();\n        for (int i = 0; i < numCourses; i++) if (!visited[i]) dfs(i, next, visited, finished);\n        int[] order = new int[numCourses];\n        for (int i = 0; i < numCourses; i++) order[i] = finished.pop();\n        return order;\n    }\n\n    private void dfs(int u, List<List<Integer>> next, boolean[] visited, ArrayDeque<Integer> finished) {\n        visited[u] = true;\n        for (int v : next.get(u)) if (!visited[v]) dfs(v, next, visited, finished);\n        finished.push(u);          // u finishes after every course that depends on it\n    }\n}\n",
      why: `<p>Reverse DFS finishing order is a correct topological order <i>when there is no cycle</i>, but with one boolean per course the DFS cannot tell "finished earlier" from "still on the current path". On [[1, 0], [0, 1]] the search from 0 reaches 1, sees that 0 is visited and simply returns, so the answer is [0, 1] although no order exists. A DFS needs three states: unvisited, on the current path (grey) and finished (black); meeting a grey course means a cycle.</p>`,
      test: { a: [2, [[1, 0], [0, 1]]], e: [] }, stress: true
    },
    {
      id: "w4", label: "Scanning every pair each time a course is taken", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int[] findOrder(int numCourses, int[][] prerequisites) {\n        int[] indegree = new int[numCourses];\n        for (int[] p : prerequisites) indegree[p[0]]++;\n        ArrayDeque<Integer> ready = new ArrayDeque<>();\n        for (int i = 0; i < numCourses; i++) if (indegree[i] == 0) ready.add(i);\n        int[] order = new int[numCourses];\n        int size = 0;\n        while (!ready.isEmpty()) {\n            int course = ready.poll();\n            order[size++] = course;\n            for (int[] p : prerequisites)            // every pair, for every course taken\n                if (p[1] == course && --indegree[p[0]] == 0) ready.add(p[0]);\n        }\n        return size == numCourses ? order : new int[0];\n    }\n}\n",
      why: `<p>This is Kahn's algorithm without the adjacency lists. It is correct, but to find the dependents of the course just taken it walks through all E pairs, so the run costs O(V·E): 2000 × 10⁶ = 2·10⁹ pair checks on the dense performance test. Building the lists once costs O(E) and makes each release O(number of dependents).</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Course Schedule (LeetCode 207):</b> only say whether all courses can be finished. Run the same loop and return <code>size == numCourses</code>; the order itself is not needed.</p>`,
    `<p><b>DFS finishing order:</b> colour each course white, grey (on the current path) or black (finished). A grey neighbour means a cycle; otherwise, the courses in reverse finishing order form a valid order. Same O(V + E), but it uses recursion (deep chains of 2000 courses are fine in Java; 10⁵ would need an explicit stack).</p>`,
    `<p><b>The smallest order in dictionary order:</b> replace the queue with a <code>PriorityQueue&lt;Integer&gt;</code>, so the smallest ready course is always taken next. The cost becomes O(V log V + E).</p>`,
    `<p><b>Find All Possible Recipes from Given Supplies (LeetCode 2115)</b> and build tools such as Maven and Gradle: the same in-degree counting decides which recipe or module can be made next, and a module that is never released is part of, or depends on, a cycle.</p>`
  ],
  explain: `<p>"I'll model the courses as a directed graph with an edge from b to a for every pair a, b, because b has to come first. Then I want a topological order. I use Kahn's algorithm: for every course I count its prerequisites that aren't taken yet, and every course with a count of zero goes into a queue. I repeatedly take a course from the queue, add it to the order, and for every course that depends on it I decrement the count; when a count hits zero that course joins the queue. The invariant is that a course enters the queue exactly when all of its prerequisites are already in the order, so the order is always valid. If the queue runs dry before I've taken every course, the courses that are left each still need another course that's left, and following those links must loop, so there's a cycle and I return an empty array. Each course is queued once and each pair is followed once, so it's O(V plus E) time and space. I'd test a single course, a diamond where several orders are valid, a two-course cycle, and a cycle that isn't reachable from course 0."</p>`,
  followups: [
    { q: "If any number of courses can be taken in one semester, how many semesters are needed at least?", a: "Run Kahn's algorithm level by level: everything in the queue at the start of a round is one semester, and the courses it releases form the next. The number of rounds is the minimum, because it equals the number of courses on the longest prerequisite chain." },
    { q: "How would you report the courses that form the cycle, not just that one exists?", a: "The courses left with a count above zero are on a cycle or depend on one. To print an actual cycle, run a three-colour DFS from one of them and keep the current path; when the DFS meets a grey course, the part of the path from that course onwards is the cycle." }
  ],
  insight: {
    trigger: "Tasks with \"must come before\" pairs: return an order, or report that none exists.",
    technique: "Kahn's algorithm: in-degree counts, a queue of tasks whose count is 0, releasing dependents as each task is taken; fewer than n tasks taken means a cycle.",
    invariant: "A course enters the queue exactly when all of its prerequisites are already in the order.",
    trap: "Reversing the pair ([a, b] means b before a), returning a partial or zero-filled order when a cycle remains, and a DFS with only two states, which cannot see cycles."
  },
  related: ["P0207", "P0329", "P1462", "P2115"]
};
