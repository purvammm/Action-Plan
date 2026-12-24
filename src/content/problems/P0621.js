export default {
  id: "P0621",
  source: "LeetCode 621",
  site: "leetcode",
  num: 621,
  title: "Task Scheduler",
  url: "https://leetcode.com/problems/task-scheduler/",
  difficulty: "Medium",
  tier: 1,
  minutes: 35,
  patterns: ["heap", "greedy", "simulation"],
  module: "m12",

  contract: `<p>You get an array <code>tasks</code> of uppercase letters, where equal letters are tasks of the same type, and an integer <code>n</code>, the cooling time. In each interval the CPU either completes one task or stays idle. Two tasks of the same type must have at least <code>n</code> intervals between them. The tasks may run in any order. Return the smallest number of intervals, idle ones included, that completes every task.</p>`,
  clarify: [
    { q: "Can I reorder the tasks?", a: "Yes, completely. Only tasks of the same letter constrain each other." },
    { q: "What exactly does \"at least n intervals between them\" mean?", a: "If an A runs in interval t, the next A may run in interval t + n + 1 at the earliest. The n intervals in between can hold other tasks or be idle." },
    { q: "Do idle intervals after the last task count?", a: "No. The schedule ends with its last task, so there is never an idle tail; idle intervals only appear between tasks." },
    { q: "Can n be 0?", a: "Yes. Then nothing ever has to wait and the answer is simply the number of tasks." }
  ],
  constraints: `<p>1 ≤ <code>tasks.length</code> ≤ 10⁴ · each task is an uppercase English letter · 0 ≤ <code>n</code> ≤ 100</p>`,
  target: `<p>There are at most 10⁴ tasks of 26 types, and the answer is at most (10⁴ − 1) · 101 + 1, about 10⁶ intervals. A simulation by rounds with a heap of at most 26 entries costs O(N log 26), and counting followed by a closed formula costs O(N). Both are tiny, so the difficulty is the greedy argument, not the speed. Searching over all schedules, by contrast, is exponential.</p>`,
  handExample: {
    input: "tasks = [\"B\", \"B\", \"B\", \"C\"], n = 1",
    answer: "5",
    accept: ["5", "five"],
    explain: `<p>The three B's need one interval between each pair: B ? B ? B. The first gap can hold the C; the second gap has nothing left to run, so it is idle: B C B idle B, which is 5 intervals.</p>`
  },
  six: {
    contract: "Smallest number of intervals (tasks plus idle) to run every task, when two tasks of the same letter need at least n intervals between them; the order is free.",
    constraints: "N ≤ 10⁴ tasks of 26 types, n ≤ 100: O(N log 26) by simulating rounds, or O(N) with a formula.",
    example: "[B, B, B, C], n = 1 → B C B idle B → 5.",
    brute: "Search every schedule interval by interval, choosing which ready letter to run or whether to idle: exponential in N.",
    bottleneck: "Only the counts matter, not the letters' names or the input order. Running, in each round of n + 1 intervals, the letters with the most copies left never wastes an interval that a better schedule could have used.",
    invariant: "Each round of n + 1 slots runs distinct letters, those with the most copies left, and puts them back only after the round. It breaks if a letter returns to the heap during its own round, or if the last round is charged n + 1 intervals."
  },
  hints: {
    h1: `<p>Look at the letter with the most copies. Between two consecutive copies there must be at least n other intervals. What does that tell you about the shortest possible schedule?</p>`,
    h2: `<p>Think in rounds of n + 1 intervals. Within one round, each letter can run at most once. Which letters should a round take so that later rounds are not forced to idle more than necessary?</p>`,
    idea: `<p>Keep a max-heap of copies left. Each round, poll up to n + 1 letters, run each once, and only then push back the ones that still have copies. A round costs n + 1 intervals, except the last, which costs only the number of tasks it ran. Counting the rounds gives the closed form max(N, (M − 1)(n + 1) + K), where M is the largest count and K is the number of letters with that count.</p>`
  },
  steps: [
    { label: "Count the letters", html: `<p>An <code>int[26]</code> of counts. The names of the letters no longer matter after this.</p>` },
    { label: "Load a max-heap of counts", html: `<p>Offer <code>{letter, copies}</code> for every letter present, most copies first and equal counts in alphabetical order, as in Reorganize String. The heap has at most 26 entries.</p>` },
    { label: "Run one round", html: `<p>Poll up to n + 1 entries. They are different letters, so they can share a round. Decrement each, and only <i>after</i> the round push back those with copies left. Pushing back inside the round would let the same letter be polled again n or fewer intervals later.</p>` },
    { label: "Charge the round", html: `<p>If letters remain, the round costs n + 1 intervals, idle slots included. If the heap is now empty, it was the last round and costs only the number of tasks it ran.</p>` },
    { label: "The closed form", html: `<p>Counting the rounds directly: the M − 1 rounds before the last copy of the most frequent letter take n + 1 intervals each, and the last round holds the K letters that have M copies, which gives (M − 1)(n + 1) + K. If other tasks are too many for the idle slots, every interval holds a task and the answer is N. So the answer is <code>max(N, (M − 1)(n + 1) + K)</code>, computable in O(N) without a heap.</p>` }
  ],
  correctness: `<p><b>Lower bound for every schedule.</b> No schedule beats N, since each interval completes at most one task. Take a letter with M copies: its copies are at least n + 1 intervals apart, so its last copy runs in interval 1 + (M − 1)(n + 1) or later. The K letters with M copies have their last copies in different intervals, all at that position or later, so the latest is at least (M − 1)(n + 1) + K. Hence every schedule needs at least f = max(N, (M − 1)(n + 1) + K) intervals.</p>
<p><b>The rounds form a valid schedule.</b> Within a round the letters differ and run in heap order. A letter's position in the next round is never earlier: the letters ahead of it each lost one copy, as it did, so they stay ahead (one that ran out had a single copy, and then so did this letter); letters that join the round can only push it later. So two copies of a letter are at least n + 1 intervals apart.</p>
<p><b>The rounds use exactly f intervals.</b> Write f for the copies still left, with m the largest count and k the number of letters at m.</p>
<ul>
<li>A round that takes n + 1 letters while more remain costs n + 1 and lowers f by n + 1. If more than n + 1 letters are at m, n + 1 of them drop to m − 1, so m stays and k falls by n + 1. Otherwise every letter at m is in the round, so m falls by 1. Then k grows only if some letter left out of the round has m − 1 copies; in that case every letter in the round had at least m − 1 copies, so the copies left already outnumber (m − 1)(n + 1) + k, and f is the copy count on both sides of the round.</li>
<li>Once at most n + 1 letters remain, every round takes all of them, all counts fall together, and the rest costs (m − 1)(n + 1) + k, which is f, because the copies left are then at most (n + 1)(m − 1) + k.</li>
</ul>
<p>So the total equals f for the whole input, which matches the lower bound: the schedule is optimal.</p>`,
  complexity: `<p><b>Time.</b> Counting is O(N). Every poll runs one task, so there are N polls and at most N offers, each O(log 26) on a heap of at most 26 entries: O(N log 26), which is O(N). There are at most N rounds, and the list of entries in a round is reused.</p>
<p><b>Space.</b> O(1): 26 counters, at most 26 heap entries and a round list of at most 26 entries. The formula version is also O(N) time and O(1) space.</p>`,
  traceNote: `<p>Each row is one round: the letters it ran, the idle slots it needed, and the copies left afterwards. Every letter runs at most once per round, and the last round adds only the tasks it ran, with no idle tail.</p>`,
  wrong: [
    {
      id: "w1", label: "Charging n + 1 for the last round", defect: "off-by-one",
      find: "time += heap.isEmpty() ? ran.size() : n + 1;                                       // no idle tail after the last round",
      replace: "time += n + 1;                                // idle slots after the last task are counted too",
      why: `<p>A round needs n + 1 intervals only when a later round follows, because the idle slots exist to separate copies of a letter. After the final task nothing has to wait, so the schedule ends there. With one task and n = 1 this version answers 2 instead of 1.</p>`,
      test: { a: [["A"], 1], e: 1 }
    },
    {
      id: "w2", label: "Pushing a letter back during its own round", defect: "update-order",
      find: "            for (int slot = 0; slot <= n && !heap.isEmpty(); slot++) ran.add(heap.poll());   // up to n + 1 different letters\n            for (int[] e : ran) if (--e[1] > 0) heap.offer(e);                               // back only after the round\n",
      replace: "            for (int slot = 0; slot <= n && !heap.isEmpty(); slot++) {\n                int[] e = heap.poll();\n                ran.add(e);\n                if (--e[1] > 0) heap.offer(e);                // back at once: it can be polled again this round\n            }\n",
      why: `<p>A letter offered back straight away can come out of the heap again in the same round, so two of its copies end up closer than n + 1 intervals. For ["A", "A"] with n = 1 the round runs A twice in a row and the answer comes out as 2, but the copies need an interval between them: A idle A is 3. Update the counts when you take the letters, and return them to the heap only after the round.</p>`,
      test: { a: [["A", "A"], 1], e: 3 },
      stress: true
    },
    {
      id: "w3", label: "The formula without max(N, …)", defect: "edge-case",
      code: "class Solution {\n    public int leastInterval(char[] tasks, int n) {\n        int[] count = new int[26];\n        int maxCount = 0;\n        for (char t : tasks) maxCount = Math.max(maxCount, ++count[t - 'A']);\n        int withMax = 0;\n        for (int c : count) if (c == maxCount) withMax++;\n        return (maxCount - 1) * (n + 1) + withMax;      // assumes the frame always has idle room\n    }\n}\n",
      why: `<p>(M − 1)(n + 1) + K counts the frame built around the most frequent letter. When the other tasks are more than the frame's free slots, they overflow it and there is no idle time at all, so the answer is the number of tasks. With ["A", "A", "B"] and n = 0, the frame gives 2, but three tasks need three intervals.</p>`,
      test: { a: [["A", "A", "B"], 0], e: 3 }
    },
    {
      id: "w4", label: "The formula counting only one most frequent letter", defect: "contract",
      code: "class Solution {\n    public int leastInterval(char[] tasks, int n) {\n        int[] count = new int[26];\n        int maxCount = 0;\n        for (char t : tasks) maxCount = Math.max(maxCount, ++count[t - 'A']);\n        return Math.max(tasks.length, (maxCount - 1) * (n + 1) + 1);   // + 1, not + K\n    }\n}\n",
      why: `<p>Every letter that has the top count M needs its own slot in the last round, after the M − 1 full rounds. With ["A", "A", "B", "B"] and n = 2 the schedule is A B idle A B, 5 intervals, but "+ 1" gives max(4, 4) = 4.</p>`,
      test: { a: [["A", "A", "B", "B"], 2], e: 5 }
    }
  ],
  variations: [
    `<p><b>Reorganize String (LeetCode 767):</b> a cooling time of 1 with no idling allowed. Rounds have two slots, and the task is impossible exactly when this problem's answer would need an idle slot.</p>`,
    `<p><b>Task Scheduler II (LeetCode 2365):</b> the tasks must run in the given order. There is no choice left to make, so no heap: a <code>HashMap</code> from task type to the first day it may run again, and a long day counter.</p>`,
    `<p><b>Printing the schedule:</b> the rounds give it directly. Write the letters of each round in poll order, followed by idle markers up to n + 1 slots, except after the last round.</p>`,
    `<p><b>A different cooling time per type:</b> the closed form no longer applies. Simulate events instead: a min-heap of (time when ready, type) for cooling letters, a max-heap of ready letters by copies left, and a clock that jumps to the next ready time when nothing can run.</p>`
  ],
  explain: `<p>"Only the counts matter, so I count the letters and put them in a max-heap by copies left. I schedule in rounds of n plus one intervals: in a round each letter can run once, so I poll up to n plus one letters, run each once, and push back the ones with copies left only after the round, so a letter can't repeat inside its cooling time. A round costs n plus one intervals unless it's the last, which costs just the tasks it ran. The idea behind the greedy is the lower bound: the most frequent letter, with M copies, forces M minus one gaps of n, and every letter tied at M needs a slot at the end, which gives M minus one times n plus one, plus K; and you can never beat the number of tasks. Running the most frequent letters first meets that bound, so the answer is also max of N and that formula, which is O(N) with no heap. The heap version is O(N log 26). I'd test n equal to zero, a single letter type, and two letters tied for the most copies."</p>`,
  followups: [
    { q: "Can you solve it in O(N) without a heap?", a: "Yes. Count the letters, let M be the largest count and K the number of letters with that count, and return max(N, (M − 1)(n + 1) + K). The second term is the frame built around the most frequent letters; if the other tasks overflow its idle slots, no idle time is needed and N wins." },
    { q: "What changes if the tasks must run in the given order?", a: "There is nothing left to choose, so a greedy is not needed: walk the tasks, keep for each type the first interval it may run again (a HashMap), jump the clock to that interval when a task has to wait, and use a long for the clock if the input is large (that is LeetCode 2365)." }
  ],
  insight: {
    trigger: "Tasks of a few types, a cooling time between tasks of the same type, and the shortest total time.",
    technique: "Greedy rounds of n + 1 distinct letters from a max-heap of counts, or the closed form max(N, (M − 1)(n + 1) + K).",
    invariant: "Each round runs the n + 1 letters with the most copies left, each once, and returns them to the heap only after the round.",
    trap: "Charging the last round n + 1 intervals, counting only one of the letters tied for the top count, and forgetting max(N, …) when the tasks fill every gap."
  },
  related: ["P0767", "P1834", "RS10"]
};
