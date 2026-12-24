export default {
  id: "P1834",
  source: "LeetCode 1834",
  site: "leetcode",
  num: 1834,
  title: "Single-Threaded CPU",
  url: "https://leetcode.com/problems/single-threaded-cpu/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["heap", "sorting", "simulation"],
  module: "m12",

  contract: `<p>You get n tasks; <code>tasks[i] = [enqueueTime, processingTime]</code> says that task i becomes available at time <code>enqueueTime</code> and needs <code>processingTime</code> units of uninterrupted CPU time. One CPU runs at most one task at a time. Whenever it is free, it starts the available task with the <b>shortest processing time</b>, breaking ties by the <b>smaller index</b>; if no task is available, it stays idle until one arrives. It can start a new task at the same moment it finishes one. Return the task indices in the order the CPU runs them.</p>`,
  clarify: [
    { q: "A task arrives at exactly the moment the CPU finishes another one. Can it be chosen?", a: "Yes. It is available from its enqueue time, and the CPU chooses at the moment it becomes free, so a task whose enqueue time equals that moment competes with the others." },
    { q: "How are ties broken?", a: "By the smaller index, meaning the task's position in the input, not by which task arrived first." },
    { q: "Is the input sorted by enqueue time?", a: "No. You will sort, but the answer must use the original indices, so sort the indices, not the tasks themselves." },
    { q: "Can the time values overflow an int?", a: "The clock can. A finish time can reach 10⁹ + 10⁵ · 10⁹, about 10¹⁴, so keep the clock in a long. Each input value fits in an int." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · 1 ≤ <code>enqueueTime</code>, <code>processingTime</code> ≤ 10⁹</p>`,
  target: `<p>With n = 10⁵, scanning every task before each start costs n² = 10¹⁰ steps, which is far too slow. We need O(n log n): one sort by arrival time, then each task enters a heap once and leaves it once, at O(log n) per operation, about 2·10⁵ × 17 ≈ 3.4·10⁶ comparisons.</p>`,
  handExample: {
    input: "tasks = [[3, 2], [1, 4], [2, 2]]",
    answer: "[1, 0, 2]",
    accept: ["[1, 0, 2]", "1, 0, 2", "1 0 2"],
    explain: `<p>At time 1 only task 1 has arrived, so it runs from 1 to 5. By time 5, tasks 0 and 2 are both waiting with processing time 2. The tie goes to the smaller index, so task 0 runs from 5 to 7 and task 2 from 7 to 9.</p>`
  },
  six: {
    contract: "Simulate one CPU: when free, start the arrived task with the shortest processing time (ties: smaller index); if none is waiting, idle until the next arrival; return the indices in start order.",
    constraints: "n ≤ 10⁵ and times ≤ 10⁹: O(n log n). The clock reaches about 10¹⁴, so it needs a long.",
    example: "[[3, 2], [1, 4], [2, 2]] → task 1 runs alone from time 1; then tasks 0 and 2 tie on time 2, so 0 goes first → [1, 0, 2].",
    brute: "Before every start, scan all unprocessed tasks for the arrived one with the shortest time: n starts × n tasks, O(n²) time and O(n) space.",
    bottleneck: "The scan looks at every task again for each start. Waiting tasks only join (in arrival order) and leave as the minimum, which is exactly what a min-heap does in O(log n).",
    invariant: "Just before each choice, the heap holds exactly the tasks that have arrived and not run, ordered by (processing time, index). It breaks without the index tie-break, because PriorityQueue is not first-in, first-out among equal keys, and it breaks if sorting the tasks loses their indices."
  },
  hints: {
    h1: `<p>Two orders matter here: the order in which tasks arrive, and the order in which waiting tasks should run. Which one can you compute once at the start, and which one keeps changing as the clock moves?</p>`,
    h2: `<p>Sort the task <i>indices</i> by enqueue time once. Keep the waiting tasks in a min-heap ordered by processing time and then by index, and keep the clock in a <code>long</code>. Before each choice, move every task that has arrived by the clock into the heap.</p>`,
    idea: `<p>Repeat n times: if the heap is empty, move the clock forward to the next arrival; offer every task whose enqueue time is at most the clock; poll the best task, record its index and add its processing time to the clock.</p>`
  },
  steps: [
    { label: "Order the arrivals", html: `<p>Make <code>Integer[] byArrival</code> holding 0 … n − 1 and sort it with <code>Comparator.comparingInt(i -&gt; tasks[i][0])</code>. The tasks stay where they are, so each index still names the original task. A pointer <code>next</code> marks the first task not yet queued.</p>` },
    { label: "Define the ready order", html: `<p>A record <code>Ready(int processing, int index)</code> and the comparator <code>Comparator.comparingInt(Ready::processing).thenComparingInt(Ready::index)</code> encode the whole rule. A <code>PriorityQueue</code> only promises that <code>poll()</code> returns <i>a</i> smallest element; among equal keys it may return any of them, so the tie-break must be part of the comparator.</p>` },
    { label: "Advance the clock", html: `<p>Keep <code>long clock</code>. If the heap is empty when the CPU is free, nothing can run, so jump: <code>clock = Math.max(clock, enqueue time of byArrival[next])</code>. Counting up one unit at a time could take 10⁹ steps.</p>` },
    { label: "Queue the arrivals, then run the best", html: `<p>While the next task's enqueue time is at most <code>clock</code>, offer it and advance <code>next</code>. Then <code>poll()</code> the best task, append its index to the answer and add its processing time to the clock.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Just before the k-th <code>poll</code>: <code>order[0..k)</code> is the true processing order so far, <code>clock</code> is the true moment the CPU makes its k-th choice, and the heap holds exactly the tasks with enqueue time at most <code>clock</code> that have not run.</p>
<p><b>Initialisation.</b> For k = 0 nothing has run. The heap is empty, so the clock jumps to the earliest enqueue time, which is when the real CPU first has a choice to make. The inner loop then queues every task that has arrived by then.</p>
<p><b>Maintenance.</b> The comparator orders by processing time and then by index, a total order that matches the rule, so <code>poll</code> returns exactly the task the CPU must pick. Tasks are never interrupted, so the CPU is next free at <code>clock + processing</code>. If nothing is waiting then, the real CPU idles until the next arrival; because <code>byArrival</code> is sorted and every task before <code>next</code> has been queued, that arrival is the enqueue time of <code>byArrival[next]</code>, which is where the clock jumps. The tasks that have arrived by the new clock form a prefix of <code>byArrival</code>, so the inner loop queues exactly the missing ones and the invariant holds for k + 1.</p>
<p><b>Termination.</b> The loop runs n times. Each task is queued once and polled once, so <code>order</code> lists every index once, in the true order.</p>`,
  complexity: `<p><b>Time.</b> Sorting n boxed indices with a comparator is O(n log n) (Java uses TimSort for object arrays). Each task is offered once and polled once, and each <code>PriorityQueue</code> operation is O(log n), so the simulation is O(n log n). The clock jump and the record creation are O(1). In total O(n log n).</p>
<p><b>Space.</b> O(n): the <code>Integer[]</code> of indices, up to n <code>Ready</code> records in the heap's backing array, and the answer array.</p>`,
  traceNote: `<p>Each row is one choice. Find the row where two waiting tasks have the same processing time: the second key of the comparator, the index, decides between them. Then look at the clock when nothing is waiting: it jumps straight to the next arrival.</p>`,
  wrong: [
    {
      id: "w1", label: "No tie-break on the index", defect: "collection-trap",
      find: "Comparator.comparingInt(Ready::processing).thenComparingInt(Ready::index)",
      replace: "Comparator.comparingInt(Ready::processing)",
      why: `<p>A <code>PriorityQueue</code> is not first-in, first-out among equal keys. With three waiting tasks of equal processing time, the first <code>poll</code> moves the last array element to the root, and because the sift-down only swaps on a strictly smaller child, task 2 comes out before task 1. The rule demands the smaller index, so the comparator needs <code>thenComparingInt(Ready::index)</code>.</p>`,
      test: { a: [[[1, 2], [1, 2], [1, 2]]], e: [0, 1, 2] },
      stress: true
    },
    {
      id: "w2", label: "Sorting the tasks and losing their indices", defect: "contract",
      code: "import java.util.*;\n\nclass Solution {\n    public int[] getOrder(int[][] tasks) {\n        int n = tasks.length;\n        Arrays.sort(tasks, Comparator.comparingInt(t -> t[0]));    // the tasks themselves move\n        PriorityQueue<Integer> ready = new PriorityQueue<>((a, b) -> tasks[a][1] != tasks[b][1]\n                ? Integer.compare(tasks[a][1], tasks[b][1]) : Integer.compare(a, b));\n        int[] order = new int[n];\n        long clock = 0;\n        int next = 0;\n        for (int k = 0; k < n; k++) {\n            if (ready.isEmpty()) clock = Math.max(clock, tasks[next][0]);\n            while (next < n && tasks[next][0] <= clock) ready.offer(next++);\n            int task = ready.poll();\n            order[k] = task;                                         // a position after sorting\n            clock += tasks[task][1];\n        }\n        return order;\n    }\n}\n",
      why: `<p>Sorting <code>tasks</code> in place reorders the rows, so position i after the sort is no longer task i. The simulation is right, but it reports positions in the sorted array, and the index tie-break also compares sorted positions. For [[2, 1], [1, 1]], task 1 runs first, so the answer is [1, 0]; this version prints [0, 1]. Sort an array of indices instead, or copy each task with its index before sorting.</p>`,
      test: { a: [[[2, 1], [1, 1]]], e: [1, 0] }
    },
    {
      id: "w3", label: "Scanning every task before each start", defect: "too-slow",
      code: "class Solution {\n    public int[] getOrder(int[][] tasks) {\n        int n = tasks.length;\n        boolean[] done = new boolean[n];\n        int[] order = new int[n];\n        long time = 0;\n        for (int k = 0; k < n; k++) {\n            long earliest = Long.MAX_VALUE;\n            for (int i = 0; i < n; i++) if (!done[i]) earliest = Math.min(earliest, tasks[i][0]);\n            if (earliest > time) time = earliest;\n            int best = -1;\n            for (int i = 0; i < n; i++) {                  // O(n) per start\n                if (done[i] || tasks[i][0] > time) continue;\n                if (best == -1 || tasks[i][1] < tasks[best][1]) best = i;\n            }\n            done[best] = true;\n            order[k] = best;\n            time += tasks[best][1];\n        }\n        return order;\n    }\n}\n",
      why: `<p>This is the rules applied literally, and it is correct, but every start scans all n tasks, so it costs O(n²). When 10⁵ tasks arrive at time 1, that is about 10¹⁰ steps and it runs out of time. The heap replaces each scan with one O(log n) poll.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Process Tasks Using Servers (LeetCode 1882):</b> several servers instead of one CPU. Keep two heaps: free servers by (weight, index) and busy servers by (time free, weight, index). When no server is free, jump the clock to the earliest time a busy one finishes.</p>`,
    `<p><b>Meeting Rooms III (LeetCode 2402):</b> rooms play the role of servers, and a meeting that must wait keeps its duration and starts late. End times grow beyond an int, so they need a long, as the clock does here.</p>`,
    `<p><b>Maximum Number of Events That Can Be Attended (LeetCode 1353):</b> sort events by start day, keep a min-heap of end days, attend the event that ends first each day, and poll away events that have already ended. The heap again holds "what is available now".</p>`,
    `<p><b>With pausing allowed (shortest remaining time first):</b> arrivals become events too. When a shorter task arrives, the running task goes back into the heap with its remaining time. The structure stays the same and the cost stays O(n log n).</p>`
  ],
  explain: `<p>"I first fixed the rules: the CPU picks the arrived task with the shortest processing time, ties go to the smaller index, and it idles only when nothing has arrived. Arrival order never changes, so I sort the indices by enqueue time once; I sort indices rather than the tasks so the answer can still name them. The waiting tasks change all the time and I always need the best one, so they go in a min-heap. I use a record of processing time and index with comparingInt then thenComparingInt, because PriorityQueue gives no promise about the order of equal keys. The loop runs n times: if the heap is empty I jump the clock to the next arrival, then I offer every task that has arrived by the clock, poll the best one, record it and add its time to the clock. The clock is a long, because it can reach about ten to the fourteen. Each task goes in and out of the heap once, so it's O(n log n) time and O(n) space. I'd test three identical tasks, a gap where the CPU idles, and a task that arrives exactly when the CPU becomes free."</p>`,
  followups: [
    { q: "What changes if the CPU may pause a task when a shorter one arrives?", a: "Arrivals become events as well as completions. Keep the running task's remaining time; when a task arrives, compare it with the running task, and if the newcomer is shorter, push the running task back into the heap with its remaining time. Each task is still pushed and polled a bounded number of times, so it stays O(n log n)." },
    { q: "Would (a, b) -> a.processing() - b.processing() be a bug here?", a: "Not an overflow bug: both values are between 1 and 10⁹, so the difference fits in an int. The real problem is that it has no tie-break on the index. Subtraction comparators do overflow when values can have opposite signs, so comparingInt(...).thenComparingInt(...) is the safer habit, and it reads as the rule." }
  ],
  insight: {
    trigger: "Tasks arrive over time and one resource repeatedly takes the best task that is waiting.",
    technique: "Sort by arrival once; a min-heap of waiting tasks keyed by (priority, index); a long clock that jumps to the next arrival when idle.",
    invariant: "The heap holds exactly the arrived, unprocessed tasks, and the comparator encodes the full tie rule.",
    trap: "PriorityQueue is not first-in, first-out among equal keys, so a missing index tie-break gives an arbitrary order; sorting the tasks array itself loses the original indices."
  },
  related: ["P0621", "RS10", "P0871", "P0023"]
};
