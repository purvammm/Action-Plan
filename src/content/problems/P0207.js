export default {
  id: "P0207",
  source: "LeetCode 207",
  site: "leetcode",
  num: 207,
  title: "Course Schedule",
  url: "https://leetcode.com/problems/course-schedule/",
  difficulty: "Medium",
  tier: 2,
  minutes: 15,
  patterns: ["topo-sort", "graph-traversal"],
  module: "m20",
  seenInGuide: true,

  contract: `<p>There are <code>numCourses</code> courses, numbered 0 to <code>numCourses − 1</code>. Each pair <code>[a, b]</code> in <code>prerequisites</code> says that course <code>b</code> must be completed before course <code>a</code>. Return <code>true</code> if every course can be completed, that is, if some order of all the courses respects every pair, and <code>false</code> otherwise. No order exists exactly when some courses depend on each other in a cycle.</p>`,
  clarify: [
    { q: "Which way does a pair point?", a: "[a, b] means b first, then a, so the graph gets an edge b → a. For this yes-or-no question the direction does not change the answer, because reversing every edge keeps each cycle a cycle; it matters as soon as you must return the order, as in Course Schedule II." },
    { q: "Can a course require itself?", a: "The constraints only say that the pairs are distinct, so [1, 1] is allowed. It is a cycle of length one and the course can never be taken; Kahn's algorithm needs no special case for it." },
    { q: "What about courses that appear in no pair?", a: "They need nothing and can be taken at once. They still count, so compare the number of courses taken with numCourses, not with the number of courses that appear in pairs." },
    { q: "Can several courses be taken at the same time?", a: "It makes no difference here: the question is only whether some valid order exists." }
  ],
  constraints: `<p>1 ≤ <code>numCourses</code> ≤ 2000 · 0 ≤ <code>prerequisites.length</code> ≤ 5000 · each pair is <code>[a, b]</code> with 0 ≤ a, b &lt; numCourses · all pairs are distinct</p>`,
  target: `<p>V ≤ 2000 courses and E ≤ 5000 pairs, so a linear O(V + E) algorithm is about 7000 steps, and even an O(V·E) rescan (10⁷) would pass. The real danger is a search whose cost explodes: a DFS that does not remember which courses it has already cleared can follow 2⁹⁹⁹ routes through 2000 courses.</p>`,
  handExample: {
    input: "numCourses = 4, prerequisites = [[1, 0], [2, 0], [3, 1], [1, 3]]",
    answer: "false",
    accept: ["false", "no"],
    explain: `<p>Course 0 needs nothing, and course 2 needs only course 0. But course 1 needs course 3, and course 3 needs course 1, so neither of them can ever be first. Two of the four courses can be finished, not all of them.</p>`
  },
  six: {
    contract: "Return whether all courses can be finished: whether the graph with an edge b → a for every pair [a, b] has no cycle.",
    constraints: "V ≤ 2000, E ≤ 5000: O(V + E) with adjacency lists, and no search that revisits finished courses.",
    example: "4 courses, [[1, 0], [2, 0], [3, 1], [1, 3]] → false: courses 1 and 3 need each other.",
    brute: "Repeatedly look for an untaken course whose prerequisites are all taken, scanning every pair: O(V·(V + E)). If none is ready while courses remain, there is a cycle.",
    bottleneck: "Each round rescans every pair to find a ready course. A count of untaken prerequisites per course and a list of dependents per course mean that taking a course touches only its own dependents.",
    invariant: "A course joins the queue exactly when all of its prerequisites have been taken; if the queue empties with fewer than numCourses taken, the rest lie on or behind a cycle. It breaks if the final count check is left out."
  },
  hints: {
    h1: `<p>Which courses can you take on the first day? Once you take one of them, which other courses might become available?</p>`,
    h2: `<p>For each course, count its prerequisites that are not yet taken: its in-degree in the graph with an edge b → a for every pair [a, b]. The courses with count 0 are exactly the ones you can take now. If no course has count 0 while some remain, what must be true about the remaining courses?</p>`,
    idea: `<p>Kahn's algorithm. Build adjacency lists and in-degrees, queue every course whose in-degree is 0, and repeatedly take a course from the queue, decrementing the count of each course that depends on it and queueing those that reach 0. Return whether the number of courses taken equals <code>numCourses</code>.</p>`
  },
  steps: [
    { label: "Build the graph the right way round", html: `<p>For each pair <code>[a, b]</code>, add <code>a</code> to the list of courses that depend on <code>b</code> and increase <code>indegree[a]</code>. Now <code>indegree[c]</code> is the number of prerequisites of <code>c</code> that are still untaken.</p>` },
    { label: "Seed the queue with the free courses", html: `<p>Every course with <code>indegree[c] == 0</code> needs nothing, including courses that appear in no pair. Put all of them in an <code>ArrayDeque</code>.</p>` },
    { label: "Take a ready course and release its dependents", html: `<p>Poll a course, count it as taken, and decrement the in-degree of each course in its list. A course whose count reaches 0 has just had its last prerequisite taken, so it joins the queue. A count reaches 0 only once, so no course is queued twice.</p>` },
    { label: "Answer with a count", html: `<p>When the queue is empty, return <code>taken == numCourses</code>. If some courses were never taken, each of them still waits for another untaken course, and those waits must go round in a cycle. The count is the whole cycle test.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> At the top of each iteration: (1) every course taken so far was taken after all of its prerequisites; (2) <code>indegree[c]</code> equals the number of pairs <code>[c, b]</code> whose course b is still untaken; (3) the queue holds exactly the untaken courses whose count is 0.</p>
<p><b>Initialisation.</b> Nothing is taken, every count is the full number of prerequisites, and the queue holds the courses with none.</p>
<p><b>Maintenance.</b> The polled course has count 0 by (3), so all of its prerequisites are taken and taking it keeps (1). Each of its pairs is now satisfied, so decrementing each dependent once per pair keeps (2). A dependent that reaches 0 is queued, and no other count changed, so (3) holds.</p>
<p><b>If every course is taken,</b> the order in which they were polled respects every pair by (1), so the answer <code>true</code> is right.</p>
<p><b>If some are not,</b> let R be the untaken courses. The queue is empty, so by (3) and (2) every course in R still has a prerequisite in R. Start anywhere in R and keep stepping to an untaken prerequisite: R is finite, so a course repeats, which gives a cycle of courses each requiring the next (a course that requires itself is a cycle of length one). In any order, the first course of that cycle would come before one of its own prerequisites, so no valid order exists and <code>false</code> is right.</p>`,
  complexity: `<p><b>Time.</b> Creating V empty <code>ArrayList</code>s is O(V), and adding the E pairs is O(1) amortised each. Every course enters and leaves the <code>ArrayDeque</code> at most once, O(1) each. A course's list is walked once, when the course is taken, so every pair is followed once over the whole run. Total O(V + E), about 7000 steps at the limits.</p>
<p><b>Space.</b> O(V + E) for the lists, plus O(V) for the counts and the queue. The lists hold boxed <code>Integer</code>s; Java caches only −128 to 127, so most entries are separate 16-byte objects, which is harmless at E = 5000.</p>`,
  traceNote: `<p>Each row is one course taken from the queue. Course 3 needs courses 1, 2 and 5; taking 1 and 2 brings its count down to 1, and then the queue is empty. The last row shows courses 3, 4 and 5 stuck with a count of 1 each: they wait for one another in the cycle 3 → 4 → 5 → 3, and only 3 of the 6 courses were taken.</p>`,
  wrong: [
    {
      id: "w1", label: "A DFS that calls every visited course a cycle", defect: "visited",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean canFinish(int numCourses, int[][] prerequisites) {\n        List<List<Integer>> next = new ArrayList<>();\n        for (int i = 0; i < numCourses; i++) next.add(new ArrayList<>());\n        for (int[] p : prerequisites) next.get(p[1]).add(p[0]);\n        boolean[] visited = new boolean[numCourses];\n        for (int c = 0; c < numCourses; c++)\n            if (!visited[c] && hasCycle(c, next, visited)) return false;\n        return true;\n    }\n\n    private boolean hasCycle(int u, List<List<Integer>> next, boolean[] visited) {\n        visited[u] = true;\n        for (int v : next.get(u)) {\n            if (visited[v]) return true;                 // seen before, so assumed to be a cycle\n            if (hasCycle(v, next, visited)) return true;\n        }\n        return false;\n    }\n}\n",
      why: `<p>One <code>boolean</code> per course cannot tell "on the current path" from "finished earlier". In the diamond, the search from course 0 reaches course 3 through course 1, finishes it, and later reaches it again through course 2. Meeting a finished course is harmless, but this version reports a cycle and answers <code>false</code>. A DFS needs three states: unvisited, on the current path, and finished; only a course on the current path closes a cycle.</p>`,
      test: { a: [4, [[1, 0], [2, 0], [3, 1], [3, 2]]], e: true },
      stress: true
    },
    {
      id: "w2", label: "A DFS that forgets which courses it has cleared", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean canFinish(int numCourses, int[][] prerequisites) {\n        List<List<Integer>> next = new ArrayList<>();\n        for (int i = 0; i < numCourses; i++) next.add(new ArrayList<>());\n        for (int[] p : prerequisites) next.get(p[1]).add(p[0]);\n        boolean[] onPath = new boolean[numCourses];\n        for (int c = 0; c < numCourses; c++)\n            if (hasCycle(c, next, onPath)) return false;\n        return true;\n    }\n\n    private boolean hasCycle(int u, List<List<Integer>> next, boolean[] onPath) {\n        onPath[u] = true;\n        for (int v : next.get(u))\n            if (onPath[v] || hasCycle(v, next, onPath)) return true;\n        onPath[u] = false;                               // correct, but finished courses are searched again\n        return false;\n    }\n}\n",
      why: `<p>Clearing the flag on the way back fixes the diamond, and the answers are now correct, but nothing records that a course has already been searched and found free of cycles. Every route is then walked separately. In the layered test each course needs both courses of the layer before, so there are 2⁹⁹⁹ routes and the search never finishes. A third state, "finished", makes each course and each pair cost O(1).</p>`,
      perf: 2
    },
    {
      id: "w3", label: "Returning true once the queue is empty", defect: "edge-case",
      find: "        return taken == numCourses;                     // fewer: the rest are blocked by a cycle",
      replace: "        return true;                                    // the count is never checked",
      why: `<p>The loop always ends, with or without a cycle: it simply stops when no course is ready. Courses on a cycle never reach count 0 and never enter the queue, so the only sign of the cycle is that fewer than <code>numCourses</code> courses were taken. Without the comparison, two courses that need each other give <code>true</code>.</p>`,
      test: { a: [2, [[1, 0], [0, 1]]], e: false }
    }
  ],
  variations: [
    `<p><b>Course Schedule II (LeetCode 210):</b> return the order itself. The loop is the same; write each polled course into an array, and return an empty array when fewer than n courses are taken.</p>`,
    `<p><b>Three-colour DFS:</b> white (unvisited), grey (on the current path), black (finished). Meeting a grey course means a cycle; meeting a black one is safe. Also O(V + E), but recursive, so a chain of 10⁵ courses would need an explicit stack.</p>`,
    `<p><b>Course Schedule IV (LeetCode 1462):</b> answer many "is u a prerequisite of v?" questions. Process the courses in Kahn's order and pass each course's set of prerequisites on to its dependents, O(V·(V + E)) with bit sets.</p>`,
    `<p><b>Find Eventual Safe States (LeetCode 802):</b> run Kahn's algorithm on the reversed graph, starting from the nodes with no outgoing edges; the nodes never released are exactly those on or leading into a cycle.</p>`
  ],
  explain: `<p>"I model each course as a node with an edge from b to a for every pair a, b, and then the question is whether the graph has a cycle. I use Kahn's algorithm: for every course I count its prerequisites that aren't taken yet, and every course with count zero goes into a queue. I take courses from the queue one at a time, and for each course that depends on the one I took, I decrement its count; when a count hits zero, that course joins the queue. The invariant is that a course enters the queue exactly when all its prerequisites have been taken. If the queue runs dry before I've taken all the courses, every course that's left still waits for another course that's left, and following those waits has to go round in a circle, so there's a cycle and I return false. Every course and every pair is handled once, so it's O(V plus E). I'd test a diamond, which is not a cycle, a course that requires itself, and a cycle that isn't reachable from course zero."</p>`,
  followups: [
    { q: "When the answer is false, how would you report one cycle?", a: "After Kahn's algorithm stops, every untaken course has an untaken prerequisite. Start at any untaken course and keep stepping to an untaken prerequisite, remembering where each course appeared; the first course you meet twice closes a cycle, and the courses since its first visit form it." },
    { q: "Kahn's algorithm or a DFS: which would you choose?", a: "Both are O(V + E). Kahn's is iterative, so it has no recursion-depth limit, its count is the cycle test, and its rounds give the minimum number of semesters. The DFS is shorter but needs three states and a deep stack on long chains." }
  ],
  insight: {
    trigger: "Tasks with \"must come before\" pairs and the question \"can all of them be done?\"",
    technique: "Kahn's algorithm: in-degree counts and a queue of tasks whose count is 0; the answer is whether all n tasks were taken.",
    invariant: "A course enters the queue exactly when all of its prerequisites have been taken.",
    trap: "A DFS that treats every visited course as a cycle (diamonds are not cycles), a DFS that never marks courses as finished (exponential), and forgetting the final count."
  },
  related: ["P0210", "P1462", "P0802", "CSES1679"]
};
