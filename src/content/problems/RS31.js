export default {
  id: "RS31",
  source: "Rail Saathi original",
  site: "original",
  title: "Ticket Window Queue",
  difficulty: "Easy",
  tier: 2,
  minutes: 20,
  patterns: ["queue", "simulation"],
  module: "m28",

  statement: `<p>A small Rail Saathi station has one booking window and one clerk. When the window opens, n passengers are standing in line, and passenger i wants t<sub>i</sub> tickets. Every minute the clerk issues exactly one ticket to the passenger at the front of the line. A passenger who still needs more tickets then goes straight to the back of the line; a passenger who now has all their tickets leaves. Nobody else joins the line. The minutes are numbered 1, 2, 3, … from the moment the window opens.</p>
<p>For every passenger, find the minute in which they receive their last ticket.</p>
<p><b>Input.</b> The first line holds n. The second line holds t<sub>1</sub>, …, t<sub>n</sub>: the passengers in line order, front first.</p>
<p><b>Output.</b> One line with n integers: the minute in which passenger 1, 2, …, n receives their last ticket, in input order.</p>
<p><b>Constraints.</b> 1 ≤ n ≤ 2·10⁵ · 1 ≤ t<sub>i</sub> ≤ 10⁶ · t<sub>1</sub> + … + t<sub>n</sub> ≤ 2·10⁶ · time limit 2 seconds</p>
<p><b>Program.</b> A <code>public class Main</code> that reads standard input and writes standard output.</p>`,
  examples: [
    { input: "3\n2 3 1", output: "4 6 3", explain: `<p>Minute 1: passenger 1 gets a ticket and goes to the back. Minute 2: passenger 2 does the same. Minute 3: passenger 3 gets their only ticket and leaves. Minute 4: passenger 1 gets their second ticket and leaves. Minutes 5 and 6 both go to passenger 2, the only one left.</p>` },
    { input: "4\n1 1 1 1", output: "1 2 3 4", explain: `<p>Everyone needs a single ticket, so nobody goes round again: the passengers finish in line order, one per minute.</p>` },
    { input: "3\n3 1 2", output: "6 2 5", explain: `<p>Passenger 2 finishes at minute 2 and passenger 3 at minute 5. Passenger 1 is served at minutes 1, 4 and 6, so the passenger at the front of the line finishes last.</p>` }
  ],

  contract: `<p><b>Input:</b> n, then the ticket counts t<sub>1</sub>, …, t<sub>n</sub> in line order. <b>Rule:</b> each minute the front passenger receives one ticket and, if still short, rejoins the back of the line; minutes count from 1. <b>Output:</b> on one line, for each passenger in input order, the minute of their last ticket.</p>`,
  clarify: [
    { q: "Does a passenger who still needs tickets go behind everyone who is waiting?", a: "Yes, straight to the back, behind every passenger still in line at that moment. Nobody new ever joins." },
    { q: "Is the first ticket issued in minute 1 or minute 0?", a: "Minute 1. A passenger at the front who wants one ticket finishes in minute 1." },
    { q: "Can a minute number overflow an int?", a: "No. The last minute equals the total number of tickets, at most 2·10⁶." },
    { q: "What order should the output be in?", a: "Input order: the first number is passenger 1's finishing minute, whatever order the passengers actually finish in." }
  ],
  constraints: `<p>1 ≤ n ≤ 2·10⁵ · 1 ≤ t<sub>i</sub> ≤ 10⁶ · t<sub>1</sub> + … + t<sub>n</sub> ≤ 2·10⁶ · 2 seconds</p>`,
  target: `<p>The window is open for exactly T = t<sub>1</sub> + … + t<sub>n</sub> ≤ 2·10⁶ minutes, so simulating minute by minute is affordable as long as each minute costs O(1): about 2·10⁶ cheap steps. The traps are hidden costs per minute. Removing the front of an <code>ArrayList</code> shifts every remaining element, up to 2·10⁵ per minute. Walking the whole line once per round costs n per round, and one passenger may keep the window open for 10⁶ rounds.</p>`,
  handExample: {
    input: "3\n1 3 2",
    answer: "1 6 5",
    accept: ["1 6 5", "1, 6, 5"],
    explain: `<p>Minute 1: passenger 1 finishes. Minute 2: passenger 2 (two still to come) goes to the back. Minute 3: passenger 3 (one still to come) goes to the back. Minute 4: passenger 2 again. Minute 5: passenger 3 finishes. Minute 6: passenger 2 finishes.</p>`
  },
  six: {
    contract: "Each minute the front passenger gets one ticket and rejoins the back if still short; print, in input order, each passenger's finishing minute, counting minutes from 1.",
    constraints: "n ≤ 2·10⁵ and at most 2·10⁶ tickets in all: a minute-by-minute simulation fits if every minute is O(1).",
    example: "2 3 1 → 4 6 3.",
    brute: "Simulate with a list and remove(0), or loop over all n passengers in rounds: both are correct, but cost O(n) per minute or per round.",
    bottleneck: "Finding and moving the front passenger. A double-ended queue does both in O(1), so the work is proportional to the number of tickets.",
    invariant: "After each minute the queue holds exactly the passengers still short of tickets, in serving order. It breaks if the minute is counted after it is recorded, or if a slow structure makes each minute O(n)."
  },
  hints: {
    h1: `<p>How many minutes is the window open in total? If you could process one minute in constant time, would that be fast enough?</p>`,
    h2: `<p>Keep the line itself in a structure that removes from the front and adds at the back in O(1), and for each passenger the number of tickets still to come. One loop iteration is one minute.</p>`,
    idea: `<p>Put the passenger indexes 0 to n − 1 into an <code>ArrayDeque&lt;Integer&gt;</code>. Each iteration: <code>poll()</code> the front passenger, add one to the minute, decrease their remaining count, and either record the minute (count reached 0) or <code>add</code> them at the back. Print the recorded minutes in index order from one <code>StringBuilder</code>.</p>`
  },
  steps: [
    { label: "Read the counts", html: `<p>Read n and the counts with <code>BufferedReader</code> and a <code>StringTokenizer</code> into <code>left[]</code>, the tickets each passenger still needs.</p>` },
    { label: "Put the line into a queue", html: `<p>Add the indexes 0 to n − 1 to an <code>ArrayDeque&lt;Integer&gt;</code>, front first. <code>poll</code> and <code>add</code> are O(1), unlike <code>remove(0)</code> on an <code>ArrayList</code>.</p>` },
    { label: "Simulate one minute per iteration", html: `<p>Poll the front passenger p and increase <code>minute</code> first, because this minute's ticket goes to p. If <code>--left[p] == 0</code>, store <code>done[p] = minute</code>; otherwise add p back at the end of the queue.</p>` },
    { label: "Print in input order", html: `<p>When the queue is empty, append <code>done[0]</code> to <code>done[n − 1]</code> to one <code>StringBuilder</code> and print it in one write.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After m iterations, exactly m minutes have passed and m tickets have been issued; the queue holds, in the order the clerk will serve them, exactly the passengers who still need tickets; <code>left[p]</code> is how many tickets passenger p still needs; and <code>done[p]</code> is set exactly for the passengers who have finished, to the minute of their last ticket.</p>
<p><b>Initialisation.</b> Before minute 1 the queue is the whole line in input order, nobody has a ticket, and <code>left</code> equals the input.</p>
<p><b>Maintenance.</b> In minute m + 1 the rule serves the front passenger p, which is what <code>poll</code> returns. After the ticket p needs <code>left[p] − 1</code> more. If that is 0, p leaves, and m + 1 is the minute of p's last ticket. Otherwise p goes behind everyone still waiting, which is what <code>add</code> does. The order of all other passengers is unchanged, so the invariant holds after minute m + 1.</p>
<p><b>Termination.</b> Every iteration issues one ticket and there are T tickets in all, so the loop ends after exactly T iterations, with the queue empty and every <code>done[p]</code> set to p's finishing minute.</p>`,
  complexity: `<p><b>Time.</b> One iteration per ticket, T ≤ 2·10⁶ in all. Each iteration does one <code>poll</code> and at most one <code>add</code> on an <code>ArrayDeque</code>, both O(1) (amortised for <code>add</code>), so the simulation is O(n + T). Boxing indexes above 127 allocates an <code>Integer</code> per <code>add</code>; even so, each performance test with 2·10⁶ tickets ran in about 0.15 s in the course's run, JVM start-up included. An <code>int[]</code> used as a ring buffer would avoid the allocations.</p>
<p><b>Space.</b> O(n): the two arrays and a queue that never holds more than n passengers.</p>`,
  wrong: [
    {
      id: "w1", label: "An ArrayList with remove(0) as the line", defect: "collection-trap",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        int n = Integer.parseInt(in.readLine().trim());\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        int[] left = new int[n], done = new int[n];\n        for (int i = 0; i < n; i++) left[i] = Integer.parseInt(st.nextToken());\n        List<Integer> line = new ArrayList<>();\n        for (int i = 0; i < n; i++) line.add(i);\n        int minute = 0;\n        while (!line.isEmpty()) {\n            int p = line.remove(0);                             // shifts every other passenger forward\n            minute++;\n            if (--left[p] == 0) done[p] = minute;\n            else line.add(p);\n        }\n        StringBuilder sb = new StringBuilder();\n        for (int i = 0; i < n; i++) sb.append(done[i]).append(i + 1 < n ? ' ' : '\\n');\n        System.out.print(sb);\n    }\n}\n",
      why: `<p>The simulation is right, but <code>ArrayList.remove(0)</code> copies every remaining element one place to the left. In the third performance test 2·10⁵ passengers each need 10 tickets, so the line stays long for most of the 2·10⁶ minutes and each removal moves up to 2·10⁵ references: hundreds of billions of moves in all. <code>ArrayDeque.poll()</code> only moves an index.</p>`,
      testIndex: 15
    },
    {
      id: "w2", label: "Recording the minute before counting it", defect: "update-order",
      find: "            minute++;                             // this minute's ticket goes to p\n            if (--left[p] == 0) done[p] = minute;\n            else queue.add(p);                    // still short of tickets: back of the queue",
      replace: "            if (--left[p] == 0) done[p] = minute;   // recorded before the minute is counted\n            else queue.add(p);\n            minute++;",
      why: `<p>The ticket is issued during the current minute, so the counter must be increased before it is recorded. Recorded first, every finishing minute is one too small: a lone passenger who wants 5 tickets is reported as finishing in minute 4. The invariant says that after m iterations exactly m minutes have passed, and this order breaks it inside the loop body.</p>`,
      testIndex: 2
    },
    {
      id: "w3", label: "Serving the whole line in rounds", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        int n = Integer.parseInt(in.readLine().trim());\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        int[] left = new int[n], done = new int[n];\n        for (int i = 0; i < n; i++) left[i] = Integer.parseInt(st.nextToken());\n        int minute = 0, waiting = n;\n        while (waiting > 0) {\n            for (int i = 0; i < n; i++) {                       // one round: everyone still short gets a ticket\n                if (left[i] == 0) continue;                     // visits finished passengers again and again\n                minute++;\n                if (--left[i] == 0) { done[i] = minute; waiting--; }\n            }\n        }\n        StringBuilder sb = new StringBuilder();\n        for (int i = 0; i < n; i++) sb.append(done[i]).append(i + 1 < n ? ' ' : '\\n');\n        System.out.print(sb);\n    }\n}\n",
      why: `<p>One round over the array serves everyone still waiting in line order, which is exactly what the line does, so the answers are right. But each round visits all n passengers, including those who left long ago. In the second performance test one passenger needs 10⁶ tickets, so there are 10⁶ rounds of 2·10⁵ checks each, 2·10¹¹ in total. A queue drops finished passengers, so the work is one step per ticket.</p>`,
      testIndex: 14
    }
  ],
  variations: [
    `<p><b>Time Needed to Buy Tickets (LeetCode 2073).</b> Only one passenger's finishing minute is asked for, with small counts, so you can count instead of simulating: passengers up to and including k contribute min(t<sub>j</sub>, t<sub>k</sub>) tickets, and those behind contribute min(t<sub>j</sub>, t<sub>k</sub> − 1).</p>`,
    `<p><b>Huge ticket counts.</b> If t<sub>i</sub> could reach 10⁹, simulating minute by minute would be far too slow. The same counting works for everyone: passenger i finishes at Σ<sub>j</sub> min(t<sub>j</sub>, t<sub>i</sub>) minus the number of passengers behind i who need at least t<sub>i</sub> tickets. The sum takes O(log n) with the counts sorted and prefix sums; the correction comes from a Fenwick tree filled while scanning the line from the back. That is O(n log n) in total, with <code>long</code> answers.</p>`,
    `<p><b>Reveal Cards In Increasing Order (LeetCode 950) and Task Scheduler (LeetCode 621).</b> Two more problems where a queue simulation states the process directly, and the interesting part is either building the order or counting without simulating.</p>`,
    `<p><b>Several windows.</b> With w clerks serving the same line, each minute the first w passengers are served. A queue still models it; the state per minute is the front w passengers instead of one.</p>`
  ],
  explain: `<p>"The window is open for exactly as many minutes as there are tickets, at most two million, so I can simulate minute by minute if each minute is constant time. I keep the line in an ArrayDeque of passenger indexes and an array with the tickets each still needs. Each iteration is one minute: I poll the front passenger, increase the minute counter first, because this minute's ticket goes to them, then decrease their count. If it reaches zero I record the minute; otherwise I add them at the back. The invariant is that after each minute the queue holds exactly the passengers still short of tickets, in serving order. That's O(n plus the total number of tickets), and I print all n answers from one StringBuilder. The traps are an ArrayList with remove at index zero, which shifts the whole line every minute, and looping over everyone in rounds, which is slow when one passenger needs a million tickets. I'd test one passenger, everyone needing one ticket, and a huge count at the front."</p>`,
  followups: [
    { q: "What if a passenger could need up to 10⁹ tickets?", a: "Then the window is open for up to 2·10¹⁴ minutes and simulation is hopeless. Count instead: passenger i finishes after every passenger j ≤ i has received min(t_j, t_i) tickets and every j > i has received min(t_j, t_i − 1). With the counts sorted, prefix sums give the sum of minimums in O(log n), and a Fenwick tree counts the passengers behind i who need at least t_i, so all answers take O(n log n), stored as long." },
    { q: "Why ArrayDeque and not LinkedList for the queue?", a: "Both offer O(1) poll and add. ArrayDeque keeps the elements in one array, while LinkedList creates a node object for every add; the ArrayDeque documentation itself says it is likely to be faster than LinkedList when used as a queue." }
  ],
  insight: {
    trigger: "A process that serves the front of a line and sends unfinished items to the back, with a small total amount of work.",
    technique: "Simulate one step per unit of work with an ArrayDeque: poll the front, update, add back if unfinished.",
    invariant: "After each step the queue holds exactly the unfinished items in serving order.",
    trap: "remove(0) on an ArrayList, rounds over the whole array, and recording the minute before counting it."
  },
  related: ["P0950", "P0621", "P0232"]
};
