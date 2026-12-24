export default {
  id: "P1235",
  source: "LeetCode 1235",
  site: "leetcode",
  num: 1235,
  title: "Maximum Profit in Job Scheduling",
  url: "https://leetcode.com/problems/maximum-profit-in-job-scheduling/",
  difficulty: "Hard",
  tier: 2,
  minutes: 40,
  patterns: ["dp-1d", "binary-search", "sorting"],
  module: "m22",

  contract: `<p>There are n jobs; job i runs from <code>startTime[i]</code> to <code>endTime[i]</code> and earns <code>profit[i]</code>. Choose a set of jobs in which no two overlap and return the largest total profit. Each job is taken whole or not at all, and a job may start at exactly the time another one ends. The jobs arrive in no particular order.</p>`,
  clarify: [
    { q: "If one job ends at time 5 and another starts at time 5, can I take both?", a: "Yes. Jobs overlap only if one starts strictly before the other ends. This boundary decides whether the binary search uses ≤ or &lt;." },
    { q: "Are the jobs sorted by start or by end time?", a: "No, they come in any order. The method sorts them itself." },
    { q: "Can the total overflow an int?", a: "No: at most 5·10⁴ jobs of at most 10⁴ each is 5·10⁸, below 2³¹ − 1 ≈ 2.1·10⁹. The times go up to 10⁹, which also fits in an int, and they are only compared, never added." },
    { q: "Is it the most jobs or the most profit?", a: "The most profit. For the most jobs, all profits equal, the greedy \"earliest end first\" is optimal; with profits it is not." }
  ],
  constraints: `<p>1 ≤ n ≤ 5·10⁴ · 1 ≤ <code>startTime[i]</code> &lt; <code>endTime[i]</code> ≤ 10⁹ · 1 ≤ <code>profit[i]</code> ≤ 10⁴</p>`,
  target: `<p>There are 2ⁿ subsets of jobs. A DP that, for every job, scans all earlier jobs for compatible ones is n²/2 ≈ 1.25·10⁹ steps at n = 5·10⁴, too slow. Sorting once and finding the compatible jobs with a binary search gives O(n log n): about 5·10⁴ × 16 comparisons for the sort and as many for the searches.</p>`,
  handExample: {
    input: "startTime = [1, 2, 4, 6, 7], endTime = [4, 6, 7, 9, 10], profit = [30, 45, 25, 30, 25]",
    answer: "80",
    accept: ["80", "eighty"],
    explain: `<p>Take the jobs 1–4, 4–7 and 7–10: they touch but never overlap, for 30 + 25 + 25 = 80. The most profitable job, 2–6 for 45, fits only with 6–9 or 7–10, which gives 75 or 70. The job 4–7 is what makes the chain of three possible.</p>`
  },
  six: {
    contract: "Choose non-overlapping jobs (touching ends allowed) to maximise total profit; jobs in any order.",
    constraints: "n ≤ 5·10⁴, times ≤ 10⁹, total ≤ 5·10⁸ fits an int: O(n log n) with a sort and binary searches.",
    example: "starts [1, 2, 4, 6, 7], ends [4, 6, 7, 9, 10], profits [30, 45, 25, 30, 25] → 80.",
    brute: "Every subset, or take/skip recursion per job: exponential. The O(n²) DP scans all earlier jobs: 1.25·10⁹ steps.",
    bottleneck: "After sorting by end time, the jobs compatible with job k (ending by its start) are a prefix of the order, so one binary search finds them.",
    invariant: "best[k] = the most profit using only the first k jobs in end order; best[k + 1] = max(best[k], profit + best[p]) where p counts jobs ending by job k's start. It breaks with < instead of ≤ (touching jobs excluded) or without the sort."
  },
  hints: {
    h1: `<p>Put the jobs in some order so that, when you look at one job, every job that could come before it in a plan has already been looked at. Which order makes the earlier compatible jobs easy to describe?</p>`,
    h2: `<p>Sort by end time. Let best[k] be the most profit using only the first k jobs. Job k is skipped, or it is taken together with a best plan from the jobs that end by its start, and those jobs form a prefix of the sorted order.</p>`,
    idea: `<p>Sort the jobs by end time. <code>best[0] = 0</code>. For job k in that order, let p be the number of jobs among the first k whose end is ≤ its start (a binary search over the sorted ends); then <code>best[k + 1] = max(best[k], best[p] + profit)</code>. Return <code>best[n]</code>.</p>`
  },
  steps: [
    { label: "Sort the jobs by end time", html: `<p>Build <code>int[][] jobs</code> of {start, end, profit} and sort it with <code>Comparator.comparingInt(job -&gt; job[1])</code>. After this, the jobs that end by any time t are exactly a prefix of the array, which is what the DP needs.</p>` },
    { label: "The state, in words", html: `<p>best[k] is the most profit from a set of non-overlapping jobs chosen among the first k jobs of the sorted order. best is defined on prefixes, so best[0] is the empty prefix.</p>` },
    { label: "The transition", html: `<p>Decide about job k (0-based, the (k + 1)-th by end). Skipping it leaves best[k]. Taking it means every other chosen job must end by its start s. Among the first k jobs those are a prefix, of length p = the number of ends ≤ s, found by binary search; the rest of the plan is any plan from that prefix, so the best is best[p] + profit. Hence <code>best[k + 1] = max(best[k], best[p] + profit)</code>. Note that p ≤ k always, because job k itself ends after its start.</p>` },
    { label: "The base case, the order and where the answer is", html: `<p>best[0] = 0: no jobs, no profit. best[k + 1] reads best[k] and best[p] with p ≤ k, so fill k = 0, 1, …, n − 1. The answer is best[n], all jobs considered.</p>` },
    { label: "Reduce the space", html: `<p>No rolling is possible: p can point anywhere back in the table, so all n + 1 values are kept, O(n). The search itself needs no extra array; it reads the sorted ends straight from <code>jobs</code>. A <code>TreeMap</code> from end time to best profit, queried with <code>floorEntry(start)</code>, is an alternative to the binary search with the same O(log n) cost.</p>` },
    { label: "Reconstruct the chosen jobs", html: `<p>Walk back from k = n. If best[k] = best[k − 1], job k − 1 was not needed: move to k − 1. Otherwise it was taken: record it and jump to its p, the prefix of jobs that end by its start. Recomputing p with the same binary search, or storing it during the forward pass, makes the walk O(n log n) or O(n).</p>` }
  ],
  correctness: `<p><b>The prefix property.</b> In end order, the jobs among the first k that end by job k's start s are exactly the first p of them, because their ends are sorted. Every job after position k ends at or after job k's end, which is greater than s, so no job outside the first k is compatible with taking job k last.</p>
<p><b>Optimal substructure.</b> Let OPT be a best plan from the first k + 1 jobs. If it does not contain job k, it is a plan from the first k jobs, so its value is at most best[k]. If it contains job k, every other job in it ends by s, so the others form a plan from the first p jobs, worth at most best[p]; the value is at most best[p] + profit. Both options are achievable (keep a best plan for k, or add job k to a best plan for p, which cannot overlap it), so best[k + 1] equals the larger.</p>
<p><b>Induction.</b> best[0] = 0 is right. If best[0..k] are correct, the loop computes best[k + 1] by the formula above using only those values. After the last job, best[n] is the answer.</p>`,
  complexity: `<p><b>Time.</b> Building the n arrays is O(n). <code>Arrays.sort</code> on objects with a comparator is a merge sort (TimSort): O(n log n) comparisons, about 5·10⁴ × 16 = 8·10⁵. Each of the n binary searches takes at most log₂(5·10⁴) ≈ 16 steps. Total O(n log n).</p>
<p><b>Space.</b> The <code>int[][]</code> holds n small arrays, roughly 30–40 bytes each in practice, about 2 MB here; best is n + 1 ints; TimSort uses up to n/2 extra references. O(n) overall.</p>`,
  traceNote: `<p>Rows follow the end order: 1–3, 3–6, 2–8, 6–9. For 3–6 the search counts one job ending by 3 (1–3 ends exactly at 3, and ≤ counts it), so taking it gives 20 + 20 = 40. For 2–8 nothing ends by 2, so taking it gives only 50. For 6–9, two jobs end by 6, so taking it gives best[2] + 30 = 70, which beats the 50 from skipping.</p>`,
  wrong: [
    {
      id: "w1", label: "Strictly before the start (< instead of ≤)", defect: "off-by-one",
      find: "if (jobs[mid][1] <= t) lo = mid + 1;",
      replace: "if (jobs[mid][1] < t) lo = mid + 1;            // a job that ends exactly at t is left out",
      why: `<p>The contract allows a job to start at the moment another ends. With <code>&lt;</code> the search counts only jobs that end strictly before the start, so touching jobs are treated as overlapping. For jobs 1–2 (5) and 2–3 (6) it returns 6 instead of 11. Write the boundary case as a test before choosing between <code>&lt;</code> and <code>≤</code>.</p>`,
      test: { a: [[1, 2], [2, 3], [5, 6]], e: 11 }, stress: true
    },
    {
      id: "w2", label: "Taking every job that fits, earliest end first", defect: "greedy",
      code: "import java.util.*;\n\nclass Solution {\n    public int jobScheduling(int[] startTime, int[] endTime, int[] profit) {\n        int n = startTime.length;\n        int[][] jobs = new int[n][];\n        for (int i = 0; i < n; i++) jobs[i] = new int[]{startTime[i], endTime[i], profit[i]};\n        Arrays.sort(jobs, Comparator.comparingInt(job -> job[1]));\n        int total = 0, freeAt = 0;\n        for (int[] job : jobs) {\n            if (job[0] >= freeAt) { total += job[2]; freeAt = job[1]; }   // take every job that fits\n        }\n        return total;\n    }\n}\n",
      why: `<p>Earliest end first is the proven greedy for the <i>most jobs</i>, because finishing early leaves the most room. With profits it is no longer safe: for 1–3 worth 1 and 2–4 worth 10 it takes the first job, which then blocks the second, and returns 1 instead of 10. The exchange argument behind the greedy swaps one job for another, which keeps the count but can lose profit.</p>`,
      test: { a: [[1, 2], [3, 4], [1, 10]], e: 10 }
    },
    {
      id: "w3", label: "Forgetting to sort the jobs", defect: "contract",
      find: "        Arrays.sort(jobs, Comparator.comparingInt(job -> job[1]));       // by end time\n",
      replace: "",
      why: `<p>The examples on many problem pages happen to list jobs in time order, but the contract does not promise it. Without the sort, "the first k jobs" are not the ones that end earliest, the compatible jobs are no longer a prefix, and a binary search over unsorted ends is meaningless. For 3–4 and 1–2, given in that order, it returns 5 instead of 10.</p>`,
      test: { a: [[3, 1], [4, 2], [5, 5]], e: 10 }
    },
    {
      id: "w4", label: "Scanning every earlier job (O(n²))", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int jobScheduling(int[] startTime, int[] endTime, int[] profit) {\n        int n = startTime.length;\n        int[][] jobs = new int[n][];\n        for (int i = 0; i < n; i++) jobs[i] = new int[]{startTime[i], endTime[i], profit[i]};\n        Arrays.sort(jobs, Comparator.comparingInt(job -> job[1]));\n        int[] best = new int[n];                          // best[i]: the most profit of a plan whose last job is i\n        int answer = 0;\n        for (int i = 0; i < n; i++) {\n            best[i] = jobs[i][2];\n            for (int j = 0; j < i; j++)                   // every earlier job that ends by this start\n                if (jobs[j][1] <= jobs[i][0]) best[i] = Math.max(best[i], best[j] + jobs[i][2]);\n            answer = Math.max(answer, best[i]);\n        }\n        return answer;\n    }\n}\n",
      why: `<p>This is a correct DP in the style of the O(n²) longest increasing subsequence: the best plan ending with job i extends the best plan ending with some compatible earlier job. But it looks at every earlier job, n²/2 ≈ 1.25·10⁹ checks for 5·10⁴ jobs. Sorting by end time makes the compatible jobs a prefix, and defining the state on prefixes (best of the first k jobs, not "ending with job k") lets one binary search replace the inner loop.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Equal profits:</b> the most non-overlapping jobs is the greedy "earliest end first", as in Non-overlapping Intervals (LeetCode 435) and Maximum Length of Pair Chain (LeetCode 646); no DP needed.</p>`,
    `<p><b>At most k jobs:</b> add the number of jobs taken to the state, best[j][k], as in Maximum Number of Events That Can Be Attended II (LeetCode 1751): O(n · k · log n) with the same binary search.</p>`,
    `<p><b>Taxi rides:</b> in Maximum Earnings From Taxi (LeetCode 2008) the profit of a ride is computed from its endpoints, and the times are small (≤ 10⁵), so a DP indexed by time replaces the binary search.</p>`,
    `<p><b>From the other side:</b> sort by start time and fill a suffix DP, best[i] = max(best[i + 1], profit + best[next]), where next is the first job starting at or after job i's end; the same idea mirrored.</p>`
  ],
  explain: `<p>"Profits break the usual greedy: earliest end first maximises the number of jobs, not the profit. So I sort the jobs by end time and do a DP on prefixes. best of k is the most profit using only the first k jobs in that order. For job k I either skip it, which is best of k, or take it; then every other chosen job must end by its start, and because the ends are sorted those jobs are a prefix, whose length p I find with a binary search: the number of ends less than or equal to the start, since a job may start exactly when another ends. So best of k plus one is the max of best of k and best of p plus the profit. The base case is best of zero equals zero and the answer is best of n. Sorting and n binary searches make it O(n log n), with O(n) space, and the total, at most five times ten to the eight, fits in an int. I'd test touching jobs, unsorted input, and a case where the earliest-ending job isn't worth taking."</p>`,
  followups: [
    { q: "How would you list the jobs in the best plan?", a: "Walk back from k = n: if best[k] equals best[k − 1], job k − 1 was skipped; otherwise it was taken, so record it and jump to its p. Storing p for each job during the forward pass makes the walk O(n)." },
    { q: "What if you could take at most k jobs?", a: "Add the count to the state: best[i][j] = the most profit from the first i jobs using at most j of them, with the same skip-or-take transition. That is O(n · k) states, each with one binary search." }
  ],
  insight: {
    trigger: "Choose non-overlapping weighted intervals to maximise the total weight.",
    technique: "Sort by end time; best[k + 1] = max(best[k], profit + best[p]), where p is found by binary search over the sorted ends.",
    invariant: "best[k] is the most profit from the first k jobs in end order, and the jobs compatible with job k form a prefix.",
    trap: "< instead of ≤ for touching jobs, the unweighted greedy, assuming sorted input, and the O(n²) scan."
  },
  related: ["P0435", "P0646", "P0300", "P0198"]
};
