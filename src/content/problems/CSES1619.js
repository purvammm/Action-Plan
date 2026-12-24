export default {
  id: "CSES1619",
  source: "CSES 1619",
  site: "cses",
  num: 1619,
  title: "Restaurant Customers",
  url: "https://cses.fi/problemset/task/1619",
  difficulty: "Easy",
  tier: 3,
  minutes: 20,
  patterns: ["sweep-line", "intervals", "sorting"],
  module: "m28",

  contract: `<p><b>Input:</b> the first line holds n, the number of customers; each of the next n lines holds a and b: one customer arrives at time a and leaves at time b. No two of the 2n times are equal. <b>Output:</b> one integer, the largest number of customers who are in the restaurant at the same moment. The program is a <code>public class Main</code> that reads standard input and writes standard output.</p>`,
  clarify: [
    { q: "If one customer leaves exactly when another arrives, are they inside together?", a: "That never happens here: all 2n times are distinct, so no tie rule is needed. It is still worth asking, because in similar tasks the answer changes the order in which equal times are processed." },
    { q: "Are the customers listed in time order?", a: "No, in any order." },
    { q: "How large can the times be?", a: "Up to 10⁹. An array with one cell per time unit would need 4 GB of ints, so the solution must work with the 2n event times only." },
    { q: "Is the answer at least 1?", a: "Yes: there is at least one customer, and while they are inside the count is 1." }
  ],
  constraints: `<p>1 ≤ n ≤ 2·10⁵ · 1 ≤ a &lt; b ≤ 10⁹ · all arrival and leaving times are distinct · time limit 1 s on CSES</p>`,
  target: `<p>Counting, for every arrival, how many customers are inside is n² = 4·10¹⁰ checks. A difference array over time is ruled out by the 10⁹ range. Sorting the 2n event times costs O(n log n), about 7·10⁶ steps, and after that a single pass in time order keeps the count up to date in O(1) per event.</p>`,
  handExample: {
    input: "4\n2 9\n1 3\n4 6\n5 8",
    answer: "3",
    accept: ["3", "three"],
    explain: `<p>In time order: arrivals at 1 and 2 make 2 inside, the departure at 3 leaves 1, arrivals at 4 and 5 make 3, and then departures at 6, 8 and 9 bring the count down to 0. The peak is 3, just after time 5: the customers of [2, 9], [4, 6] and [5, 8].</p>`
  },
  six: {
    contract: "n stays from a to b, all 2n times distinct; print the largest number of customers present at one moment.",
    constraints: "n ≤ 2·10⁵, times up to 10⁹: sort the events, O(n log n); no array indexed by time.",
    example: "[2, 9], [1, 3], [4, 6], [5, 8] → 3, just after time 5.",
    brute: "For every arrival time t, count the customers with a ≤ t < b: O(n²) ≈ 4·10¹⁰.",
    bottleneck: "The count only changes at the 2n event times. Sorting arrivals and departures separately lets one pass update the count in O(1) per event.",
    invariant: "After arrival i, inside = (i + 1) minus the departures before arrive[i], the number present just after that arrival. It breaks if the maximum is recorded before the arrival is counted."
  },
  hints: {
    h1: `<p>When does the number of people inside change? Between two such moments, does anything else matter?</p>`,
    h2: `<p>The count goes up by one at each arrival and down by one at each departure, and it can only reach a new high at an arrival. Process the events in time order while keeping the current count.</p>`,
    idea: `<p>Sort the arrival times and the leaving times as two separate arrays. Walk the arrivals in order; before counting each one, remove every departure that happened earlier (a second pointer into the sorted leaving times). Then add the arrival and update the maximum.</p>`
  },
  steps: [
    { label: "Read the stays quickly", html: `<p>Read 2n numbers with <code>BufferedReader</code> and a <code>StringTokenizer</code> into two arrays, <code>arrive</code> and <code>leave</code>.</p>` },
    { label: "Sort the two kinds of event separately", html: `<p>To count people, it does not matter <i>who</i> leaves at a given time, only <i>that</i> someone does. So sort <code>arrive</code> and <code>leave</code> independently with <code>Arrays.sort</code>.</p>` },
    { label: "Sweep through time", html: `<p>For each arrival in increasing order, first take out every departure before it: while <code>leave[j] &lt; arrive[i]</code>, decrease <code>inside</code> and move <code>j</code>. Then count the arrival with <code>inside++</code>.</p>` },
    { label: "Record the peak after counting", html: `<p>Update <code>best = Math.max(best, inside)</code> after the arrival is counted, then print <code>best</code> when all arrivals are done.</p>` }
  ],
  correctness: `<p><b>Where the maximum is.</b> The number of customers inside is a step function of time that changes only at the 2n event times: +1 at an arrival, −1 at a departure. Since it only rises at arrivals, its maximum is reached just after some arrival, so it is enough to know the count just after each arrival.</p>
<p><b>Invariant.</b> After the loop body for arrival i (in sorted order), <code>j</code> is the number of departures before <code>arrive[i]</code> and <code>inside = (i + 1) − j</code>, which is exactly the number of customers present just after <code>arrive[i]</code>; <code>best</code> is the largest of these counts for arrivals 0 to i.</p>
<p><b>Maintenance.</b> The departures before <code>arrive[i]</code> are a prefix of the sorted <code>leave</code> array, and it contains the departures before <code>arrive[i − 1]</code>, so moving <code>j</code> forward while <code>leave[j] &lt; arrive[i]</code> counts exactly the new ones. The pointer never runs off the array: only customers who arrived before <code>arrive[i]</code> can have left before it, and there are i of them, so <code>leave[i] &gt; arrive[i]</code> stops the loop at <code>j ≤ i</code>.</p>
<p><b>Termination.</b> After the last arrival, <code>best</code> is the largest count just after any arrival, which by the first paragraph is the answer.</p>`,
  complexity: `<p><b>Time.</b> Reading is O(n). The two <code>Arrays.sort</code> calls on <code>int[]</code> cost O(n log n), about 7·10⁶ comparisons for n = 2·10⁵, guaranteed by the heap-sort fallback in Java's dual-pivot quicksort. In the sweep, <code>i</code> takes n steps and <code>j</code> moves at most n times in total, so the sweep is O(n).</p>
<p><b>Space.</b> O(n): two <code>int</code> arrays of n values, 1.6 MB at the limits. Sorting <code>int[]</code> arrays instead of pair objects keeps the memory small and the sort fast.</p>`,
  wrong: [
    {
      id: "w1", label: "Counting who arrives during one customer's stay", defect: "wrong-technique",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        int n = Integer.parseInt(in.readLine().trim());\n        int[][] stay = new int[n][];\n        for (int i = 0; i < n; i++) {\n            StringTokenizer st = new StringTokenizer(in.readLine());\n            stay[i] = new int[]{Integer.parseInt(st.nextToken()), Integer.parseInt(st.nextToken())};\n        }\n        Arrays.sort(stay, Comparator.comparingInt(s -> s[0]));\n        int[] starts = new int[n];\n        for (int i = 0; i < n; i++) starts[i] = stay[i][0];\n        int best = 0;\n        for (int i = 0; i < n; i++) {\n            int lo = i + 1, hi = n;                             // first arrival after customer i leaves\n            while (lo < hi) {\n                int mid = lo + (hi - lo) / 2;\n                if (starts[mid] < stay[i][1]) lo = mid + 1; else hi = mid;\n            }\n            best = Math.max(best, 1 + (lo - i - 1));            // everyone who arrives during i's stay\n        }\n        System.out.println(best);\n    }\n}\n",
      why: `<p>This counts the customers who arrive while customer i is inside, but they need not be inside <i>at the same time as each other</i>. In the first test the customer of [1, 10] meets [2, 3] and later [4, 5], and those two never meet, so the true peak is 2 while this version says 3. Overlapping with one person is a pairwise relation; the question is about one moment, which is why the count must be followed through time.</p>`,
      testIndex: 1
    },
    {
      id: "w2", label: "Recording the peak before counting the arrival", defect: "update-order",
      find: "            inside++;\n            best = Math.max(best, inside);",
      replace: "            best = Math.max(best, inside);         // recorded before the arrival is counted\n            inside++;",
      why: `<p>The maximum must be read after the arrival is added, because the count reaches its new high exactly at that moment. Recorded first, every peak is missed by one: a single customer gives 0 instead of 1. The invariant describes <code>inside</code> just after the arrival, so <code>best</code> must be updated after <code>inside++</code>.</p>`,
      testIndex: 2
    },
    {
      id: "w3", label: "Counting everyone at every arrival", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        int n = Integer.parseInt(in.readLine().trim());\n        int[] a = new int[n], b = new int[n];\n        for (int i = 0; i < n; i++) {\n            StringTokenizer st = new StringTokenizer(in.readLine());\n            a[i] = Integer.parseInt(st.nextToken());\n            b[i] = Integer.parseInt(st.nextToken());\n        }\n        int best = 0;\n        for (int i = 0; i < n; i++) {                           // the peak is at some arrival\n            int present = 0;\n            for (int j = 0; j < n; j++) if (a[j] <= a[i] && a[i] < b[j]) present++;\n            best = Math.max(best, present);\n        }\n        System.out.println(best);\n    }\n}\n",
      why: `<p>The reasoning is right (the peak is at an arrival) and so are the answers, but checking all n customers at each of n arrivals is 4·10¹⁰ comparisons for n = 2·10⁵, far beyond one second. Sorting once and sweeping replaces the inner loop with a pointer that only moves forward.</p>`,
      testIndex: 12
    }
  ],
  variations: [
    `<p><b>Minimum Platforms (RS11).</b> The same sweep for trains at a station, where a train may leave at the very minute another arrives; then the order of equal times decides the answer, and a departure must free its platform first.</p>`,
    `<p><b>Divide Intervals Into Minimum Number of Groups (LeetCode 2406).</b> The smallest number of groups of non-overlapping intervals equals the largest overlap at one point, so the same count answers it. Meeting Rooms II asks the same question but is premium on LeetCode.</p>`,
    `<p><b>Car Pooling (LeetCode 1094).</b> Each trip adds several passengers over a stretch of road with coordinates up to 1000, so a difference array over positions replaces the sort.</p>`,
    `<p><b>Report the moment as well.</b> Remember <code>arrive[i]</code> whenever <code>best</code> improves. With repeated times you would also need a tie rule, as the follow-up below shows.</p>`
  ],
  explain: `<p>"I need the largest number of customers inside at one moment. The count only changes at arrivals and departures, and it can only reach a new high at an arrival, so I just need the count right after each arrival. Times go up to a billion, so no array over time; and checking every customer at every arrival is n squared. Instead I sort the arrival times and the leaving times separately; who leaves doesn't matter, only when. Then I walk the arrivals in order with a second pointer into the leaving times: before each arrival I subtract every departure that happened earlier, then add the arrival and update the maximum. The invariant is that after arrival i, inside equals i plus one minus the departures before it, which is exactly the number present. Sorting is n log n and the sweep is linear, because the departure pointer only moves forward. Since all times are distinct I don't need a tie rule. I'd test nested stays, stays that never meet, and one long stay that meets two short ones that don't meet each other."</p>`,
  followups: [
    { q: "What changes if times can be equal?", a: "You must decide whether a customer leaving at t and one arriving at t are inside together. If not, departures at t must be removed first: change the condition to leave[j] <= arrive[i]. If they are, keep the strict comparison. Asking this is part of reading the contract." },
    { q: "Why not a difference array over time?", a: "Times go up to 10⁹, so an int array over them would need 4 GB. You could compress the 2n distinct times to indexes 0 to 2n − 1, but that already needs the sort, and the two-pointer sweep then does the same job with less code." }
  ],
  insight: {
    trigger: "The largest number of intervals covering one point, with coordinates too large for an array.",
    technique: "Sort the start times and the end times separately and sweep: before each start, remove the ends that came earlier, then count the start.",
    invariant: "After each start, the count equals the number of intervals that contain that moment.",
    trap: "Counting the intervals that meet one interval instead of those present together, updating the maximum before counting the arrival, and indexing an array by time."
  },
  related: ["RS11", "P2406", "P1094", "P0435"]
};
