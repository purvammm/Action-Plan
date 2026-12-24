export default {
  id: "RS17",
  source: "Rail Saathi original",
  site: "original",
  title: "Line Closures",
  difficulty: "Hard",
  tier: 2,
  minutes: 35,
  patterns: ["union-find"],
  module: "m19",

  statement: `<p>Rail Saathi's engineering department has published a repair plan for a regional network of n stations, numbered 0 to n − 1, joined by track segments on which trains run in both directions. Under the plan, segments close one at a time and stay closed until the plan ends. After every closure the control room wants to know how many separate groups the stations fall into: two stations are in the same group when trains can still travel between them on open segments.</p>
<p><b>Input.</b> The number of stations <code>n</code>; an array <code>segments</code> in which <code>segments[i] = [u, v]</code> is a segment between stations u and v (two segments may join the same pair of stations); and an array <code>closures</code> in which <code>closures[k]</code> is the index of the segment that closes at step k. Each index appears at most once in <code>closures</code>, and segments that do not appear stay open for the whole plan.</p>
<p><b>Output.</b> An array of the same length as <code>closures</code>: entry k is the number of groups once the closures of steps 0 to k have all happened. A station with no open segment is a group on its own.</p>
<p><b>Constraints.</b> 2 ≤ n ≤ 10⁵ · 1 ≤ <code>segments.length</code> ≤ 2·10⁵ · 0 ≤ u, v &lt; n and u ≠ v · 1 ≤ <code>closures.length</code> ≤ <code>segments.length</code> · 0 ≤ <code>closures[k]</code> &lt; <code>segments.length</code>, all distinct</p>
<p><b>Method.</b> <code>public int[] groupsAfterClosures(int n, int[][] segments, int[] closures)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "n = 5, segments = [[0, 1], [1, 2], [2, 3], [3, 4], [1, 3]], closures = [4, 1, 3]", output: "[1, 2, 3]", explain: `<p>Closing segment 4 (between 1 and 3) leaves the line 0–1–2–3–4, which is still one group. Closing segment 1 (1–2) splits it into {0, 1} and {2, 3, 4}. Closing segment 3 (3–4) cuts off station 4, so there are three groups.</p>` },
    { input: "n = 3, segments = [[0, 1], [1, 2]], closures = [0]", output: "[2]", explain: `<p>Segment 1 never closes, so stations 1 and 2 stay together, and station 0 is on its own after its only segment closes.</p>` },
    { input: "n = 4, segments = [[0, 1], [0, 1], [2, 3]], closures = [0, 2, 1]", output: "[2, 3, 4]", explain: `<p>Two parallel segments join stations 0 and 1, so closing the first of them changes nothing: the groups are {0, 1} and {2, 3}. Closing segment 2 separates 2 from 3, and closing the second parallel segment leaves four single stations.</p>` }
  ],

  contract: `<p>Given n stations, a list of undirected segments (parallel segments allowed) and the order in which some of them close for good, return for every step k the number of connected groups of stations after the closures of steps 0 to k. Segments that never close are open at every step, and a station without open segments is a group by itself.</p>`,
  clarify: [
    { q: "Do the closures cover every segment?", a: "No. Only the listed segments close. The others stay open throughout, so they belong to the network at every step." },
    { q: "Can two segments join the same pair of stations?", a: "Yes. Closing one of two parallel segments leaves the stations connected, so the endpoints of a closed segment do not tell you on their own whether anything split." },
    { q: "Does a station with no open segment count?", a: "Yes, as a group of one. The network may already have several groups before anything closes." },
    { q: "Is entry k counted after the closure of step k?", a: "Yes. Entry k describes the network after the segments of steps 0 to k have all closed." }
  ],
  constraints: `<p>2 ≤ n ≤ 10⁵ · 1 ≤ m = <code>segments.length</code> ≤ 2·10⁵ · u ≠ v · 1 ≤ q = <code>closures.length</code> ≤ m · closure indices distinct</p>`,
  target: `<p>Recounting the groups with a BFS after every closure costs O(n + m) per step, so up to 2·10⁵ × 3·10⁵ = 6·10¹⁰ steps in total: hopeless. Removing an edge from a connectivity structure is hard (union-find cannot split a group), but adding one is cheap. The whole plan is known in advance, so reading it backwards turns every closure into an addition, for O((n + m) · α(n)) in total.</p>`,
  handExample: {
    input: "n = 4, segments = [[0, 1], [1, 2], [2, 3], [3, 0]], closures = [0, 2]",
    answer: "[1, 2]",
    accept: ["[1, 2]", "1, 2", "1 2"],
    explain: `<p>The four segments form a ring. Closing segment 0 (0–1) leaves the path 1–2–3–0, still one group. Closing segment 2 (2–3) leaves 1–2 and 3–0: two groups.</p>`
  },
  six: {
    contract: "For each step k, the number of connected groups after the segments of steps 0..k have closed; segments never listed stay open; single stations count.",
    constraints: "n ≤ 10⁵, m ≤ 2·10⁵: recounting after each closure is about 6·10¹⁰ steps, so the total must be near-linear.",
    example: "Ring 0–1–2–3–0, closures [0, 2] → [1, 2].",
    brute: "After each closure, rebuild the open network and count its groups with a BFS: O(q·(n + m)).",
    bottleneck: "Each recount repeats almost all the work of the previous one, and union-find cannot remove an edge. Backwards in time, each closure becomes an addition, which union-find handles in near-constant time.",
    invariant: "Going backwards, just before the segment of step k is reopened, the union-find holds exactly the segments open after step k, so its group count is entry k. It breaks if the count is recorded after the reopening, or if the never-closed segments are left out."
  },
  hints: {
    h1: `<p>Updating the number of groups when a segment is <i>added</i> is easy: it either joins two groups or it does not. Updating it when a segment is removed is hard. Is there a way to see every event in this plan as an addition?</p>`,
    h2: `<p>Read the plan from the end. After the last closure, the open segments are exactly those that never close. Stepping back one closure reopens one segment. What should you record just before reopening it?</p>`,
    idea: `<p>Union-find with a counter <code>groups</code> that starts at n and drops by one on every union that joins two different roots. Add every segment that never closes. Then for k = q − 1 down to 0: <code>answer[k] = groups</code>, and union the two stations of <code>segments[closures[k]]</code>.</p>`
  },
  steps: [
    { label: "Reverse the timeline", html: `<p>Forwards, each step deletes an edge. Backwards, each step reopens one, and adding edges is what union-find is built for. The answers do not depend on the order in which you compute them, so compute entry q − 1 first and entry 0 last.</p>` },
    { label: "Build the network at the end of the plan", html: `<p>Mark the segments listed in <code>closures</code> in a <code>boolean</code> array and union every unmarked segment. With <code>groups</code> starting at n and dropping on each union of two different roots, it now counts the groups after the last closure.</p>` },
    { label: "Walk backwards, recording before reopening", html: `<p>For k from q − 1 down to 0, first store <code>answer[k] = groups</code>, because the union-find currently holds the network after step k. Then union the endpoints of <code>segments[closures[k]]</code>, which turns it into the network after step k − 1.</p>` },
    { label: "Count only real merges", html: `<p><code>union</code> returns early when both stations already have the same root. A parallel segment or one that closes a loop joins nothing new, so the count must not change. Union by size and path halving keep each operation near constant.</p>` }
  ],
  correctness: `<p><b>Counting.</b> Start with n single stations, so n groups. A union of two different roots merges exactly two groups into one; a union inside one group changes nothing. So <code>groups</code> always equals the number of groups of the segments added so far.</p>
<p><b>Invariant.</b> At the top of the loop for step k, the union-find holds exactly the segments that are open after steps 0 to k have closed.</p>
<p><b>Initialisation.</b> Before the loop (k = q − 1), the union-find holds exactly the segments that never close, which are the segments open after every closure has happened.</p>
<p><b>Maintenance.</b> By the invariant, <code>groups</code> is the number of groups after step k, which is entry k, so the recorded value is right. The segments open after step k − 1 are those open after step k plus the one that closes at step k, so reopening <code>segments[closures[k]]</code> establishes the invariant for k − 1.</p>
<p><b>Termination.</b> The loop ends after k = 0, with every entry of <code>answer</code> recorded at the moment the invariant made it correct.</p>`,
  complexity: `<p><b>Time.</b> Initialising the arrays is O(n). Marking the closures is O(q), and building the final network makes at most m unions. The backward loop makes q more. Each union is two finds, O(α(n)) amortised with union by size and path halving, where α is the inverse Ackermann function. Total O(n + m · α(n)), a few hundred thousand cheap steps at the limits.</p>
<p><b>Space.</b> Two <code>int</code> arrays of size n for the union-find, a <code>boolean</code> array of size m, and the answer of size q: O(n + m). No adjacency lists are needed, because union-find only ever looks at one segment at a time.</p>`,
  traceNote: `<p>The rows run backwards in time, from the last step to the first. In each row the count for step k is recorded first, then the segment closed at step k is reopened, which gives the count for the step before. The last row reopens segment [1, 3] between two stations that already share a root, so the count stays at 1.</p>`,
  wrong: [
    {
      id: "w1", label: "Recording the count after reopening the segment", defect: "update-order",
      find: "            answer[k] = groups;\n            int[] seg = segments[closures[k]];\n            union(seg[0], seg[1]);                                    // going back in time reopens it",
      replace: "            int[] seg = segments[closures[k]];\n            union(seg[0], seg[1]);                                    // reopened first\n            answer[k] = groups;",
      why: `<p>After the union, the union-find describes the network <i>before</i> step k, so every entry is the answer for the previous step. Closing the only segment between two stations should give 2 groups, but this version reports 1, the count before anything closed.</p>`,
      test: { a: [2, [[0, 1]], [0]], e: [2] }
    },
    {
      id: "w2", label: "Forgetting the segments that never close", defect: "edge-case",
      find: "        for (int s = 0; s < segments.length; s++)\n            if (!closes[s]) union(segments[s][0], segments[s][1]);    // open for the whole plan\n",
      replace: "",
      why: `<p>Starting the backward walk from n single stations assumes that every segment closes at some point. A segment that is never listed is open at every step and must be in the union-find from the start. Here segment 1 keeps stations 1 and 2 together, so the answer is 2, not 3.</p>`,
      test: { a: [3, [[0, 1], [1, 2]], [0]], e: [2] },
      stress: true
    },
    {
      id: "w3", label: "Counting a merge for every union", defect: "invariant",
      find: "        if (ra == rb) return;                                         // already joined: no group disappears\n",
      replace: "",
      why: `<p>A union inside one group does not reduce the number of groups. With three parallel segments between two stations, the build adds one and a reopening adds another inside the same group, so the count falls to 0, which is impossible. The counter is right only if it changes exactly when two different roots are joined.</p>`,
      test: { a: [2, [[0, 1], [1, 0], [0, 1]], [0, 1]], e: [1, 1] }
    },
    {
      id: "w4", label: "Recounting with a BFS after every closure", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int[] groupsAfterClosures(int n, int[][] segments, int[] closures) {\n        boolean[] closed = new boolean[segments.length];\n        int[] answer = new int[closures.length];\n        for (int k = 0; k < closures.length; k++) {\n            closed[closures[k]] = true;\n            List<List<Integer>> adj = new ArrayList<>();\n            for (int i = 0; i < n; i++) adj.add(new ArrayList<>());\n            for (int s = 0; s < segments.length; s++)\n                if (!closed[s]) { adj.get(segments[s][0]).add(segments[s][1]); adj.get(segments[s][1]).add(segments[s][0]); }\n            boolean[] seen = new boolean[n];\n            int groups = 0;\n            for (int start = 0; start < n; start++) {\n                if (seen[start]) continue;\n                groups++;\n                ArrayDeque<Integer> queue = new ArrayDeque<>();\n                queue.add(start);\n                seen[start] = true;\n                while (!queue.isEmpty()) {\n                    int u = queue.poll();\n                    for (int v : adj.get(u)) if (!seen[v]) { seen[v] = true; queue.add(v); }\n                }\n            }\n            answer[k] = groups;\n        }\n        return answer;\n    }\n}\n",
      why: `<p>Correct, and the obvious first answer, but every step rebuilds the open network and searches all of it: O(q·(n + m)), about 6·10¹⁰ steps when 2·10⁵ segments close. The reverse union-find touches each segment a constant number of times.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>The size of the largest group after each closure:</b> keep <code>size[]</code> at the roots. Going backwards, groups only merge, so the largest size never shrinks; record it next to the count before each reopening.</p>`,
    `<p><b>Number of Operations to Make Network Connected (LeetCode 1319):</b> the forward version of the same counter. Unions inside a group are exactly the spare cables, and the answer is groups − 1 when there are enough of them.</p>`,
    `<p><b>Making A Large Island (LeetCode 827):</b> union-find over land cells with sizes at the roots, then ask which single new cell would join the most area, a question about merging groups rather than splitting them.</p>`,
    `<p><b>Closures and queries interleaved:</b> if questions such as "can a train still go from u to v after step k?" are mixed into the plan, the same reverse walk answers them, as long as the whole plan is known in advance. A genuinely online plan needs dynamic connectivity structures, well beyond an interview.</p>`
  ],
  explain: `<p>"Each closure removes an edge, and after each one I need the number of connected groups. Recounting with a BFS every time is q times n plus m, around six times ten to the ten at the limits, so that's out. Removing edges is hard, but adding them is exactly what union-find does, and the whole plan is known in advance, so I process it backwards. I start from the network at the end of the plan, which is just the segments that never close, and I keep a group counter that starts at n and drops by one only when a union joins two different roots. Then for k from the last step down to zero, I first record the counter, because right then the union-find holds exactly the segments open after step k, and only then do I reopen the segment that closed at step k. That's linear work with near-constant union-find operations, and order n plus m space. I'd test a parallel segment, a segment that never closes, and isolated stations."</p>`,
  followups: [
    { q: "What if closures arrive live and you must answer before seeing the next one?", a: "The reverse walk needs the whole plan in advance. Fully online edge deletion needs a dynamic connectivity structure, which is not interview material, so in an interview I would first ask whether the plan is known up front, as it is for a published repair plan." },
    { q: "How would you also report the largest group after each closure?", a: "Keep the size of each group at its root. Going backwards, groups only merge, so the largest size never decreases: update a running maximum after each union and record it next to the count before reopening the next segment." }
  ],
  insight: {
    trigger: "Items or edges are removed one at a time, connectivity is asked after each removal, and all removals are known in advance.",
    technique: "Offline reverse union-find: start from the final state, add the removed edges back in reverse order, and record each answer before the addition.",
    invariant: "Just before the segment of step k is reopened, the union-find holds exactly the segments open after step k.",
    trap: "Recording after the reopening (every answer shifts by one step), forgetting the segments that never close, and counting a merge for a union inside a group."
  },
  related: ["P0721", "P0778", "P1319", "P0827"]
};
