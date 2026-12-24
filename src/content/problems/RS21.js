export default {
  id: "RS21",
  source: "Rail Saathi original",
  site: "original",
  title: "Earliest Arrival",
  difficulty: "Hard",
  tier: 2,
  minutes: 30,
  patterns: ["dijkstra"],
  module: "m20",

  statement: `<p>Rail Saathi's journey planner tells a passenger who is at station s at minute T the earliest minute at which they can be at station t. The timetable lists direct services, each leaving one station at a fixed minute and arriving at another station at a later minute, with no stop in between. Passengers may wait at any station for as long as they like and change services there, but they can board a service only if they are at its station by its departure minute.</p>
<p><b>Input.</b> The first line holds n and m, the numbers of stations and services. The second line holds s, t and T. Each of the next m lines describes one service with four integers u, v, d and a: it leaves station u at minute d and arrives at station v at minute a. Minutes are counted from the start of the timetable.</p>
<p><b>Output.</b> One integer: the earliest minute at which the passenger can be at station t, or −1 if no sequence of services gets them there. If s = t, the answer is T.</p>
<p><b>Constraints.</b> 1 ≤ n ≤ 10⁵ · 0 ≤ m ≤ 2·10⁵ · 1 ≤ s, t ≤ n · 0 ≤ T ≤ 10⁹ · for every service 1 ≤ u, v ≤ n, u ≠ v and 0 ≤ d &lt; a ≤ 10⁹ · several services may join the same two stations · time limit 2 seconds</p>
<p><b>Program.</b> A <code>public class Main</code> that reads standard input and writes standard output.</p>`,
  examples: [
    { input: "4 5\n1 4 480\n1 2 470 520\n1 2 490 530\n1 3 500 560\n2 4 540 600\n3 4 565 590", output: "590", explain: `<p>The passenger is at station 1 at minute 480, so the 470 service to station 2 has already left. The 490 service reaches station 2 at 530, and the 540 service from there reaches station 4 at 600. The 500 service reaches station 3 at 560, in time for the 565 service, which reaches station 4 at 590. That is the earliest.</p>` },
    { input: "3 2\n1 3 0\n1 2 0 10\n2 3 5 8", output: "-1", explain: `<p>The passenger reaches station 2 at minute 10, but the only service from 2 to 3 left at minute 5. Its arrival minute, 8, is even earlier than 10, which shows that it cannot be part of any journey from station 1.</p>` },
    { input: "3 3\n1 3 0\n1 2 2 10\n2 3 10 15\n2 3 20 25", output: "15", explain: `<p>The passenger reaches station 2 at minute 10, exactly when the first service to station 3 leaves. Being at the station at the departure minute is enough, so they arrive at 15 instead of 25.</p>` }
  ],

  contract: `<p><b>Input:</b> n and m; then s, t and T; then m services, each as u v d a (it leaves station u at minute d and reaches station v at minute a, with d &lt; a). <b>Output:</b> the earliest minute at which a passenger who is at s at minute T can be at t, or −1 if t cannot be reached; T itself when s = t. Waiting at a station is free and unlimited, and a service can be boarded when the passenger is at its station at or before its departure minute.</p>`,
  clarify: [
    { q: "If I reach a station at the very minute a service leaves, can I board it?", a: "Yes. Being at the station at minute d is enough, so a zero-minute change is allowed. Only a service whose d is earlier than your arrival is missed." },
    { q: "Is waiting allowed, and does it cost anything?", a: "You may wait as long as you like, for free. Only the arrival minute at t counts, not the number of services or the time spent waiting." },
    { q: "What if s equals t?", a: "Print T. The passenger is already there, even if no service touches that station." },
    { q: "Can several services join the same two stations?", a: "Yes, at any minutes. A service that leaves later can still arrive earlier, like an express overtaking a slow train, so the first departure is not always the best one." },
    { q: "How large can the minutes get?", a: "Up to 10⁹, which fits in an int. The answer is always T or some service's arrival minute, and nothing needs to be added, so there is no overflow." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ stations · 0 ≤ m ≤ 2·10⁵ services · 0 ≤ T ≤ 10⁹ · 0 ≤ d &lt; a ≤ 10⁹ · u ≠ v · 2 s</p>`,
  target: `<p>Trying every sequence of services grows exponentially. Repeating a pass over all services until nothing improves is correct, but a route through 10⁵ stations whose services are listed in the wrong order needs one pass per station: 10⁵ × 2·10⁵ = 2·10¹⁰ steps, far beyond 2 seconds. The target is near-linear: each service looked at a constant number of times, with at most a logarithmic factor on top, about (n + m) log m ≈ 5·10⁶ steps. Reading up to 8·10⁵ numbers also needs a fast reader.</p>`,
  handExample: {
    input: "3 3\n1 3 60\n1 2 60 90\n2 3 100 130\n1 3 70 140",
    answer: "130",
    accept: ["130"],
    explain: `<p>The direct service leaves at 70 and arrives at 140. The 60 service to station 2 can be boarded, because the passenger is there at minute 60. It reaches station 2 at 90; after a ten-minute wait the 100 service reaches station 3 at 130, which is earlier.</p>`
  },
  six: {
    contract: "The earliest minute at t for a passenger at s at minute T, using direct services (leave u at d, reach v at a); waiting is free; a service can be boarded only by someone at u by minute d; −1 if t is unreachable, T if s = t.",
    constraints: "n ≤ 10⁵, m ≤ 2·10⁵, minutes ≤ 10⁹ (an int is enough): about (n + m) log m work and a fast reader.",
    example: "From station 1 at 480: the 470 service has left; through station 2 the passenger reaches 4 at 600, through station 3 at 590, so 590.",
    brute: "Relax every service again and again (take it if you can be at u by d) until nothing improves. Correct, but O(n · m) when a long route is listed backwards.",
    bottleneck: "The passes repeat work. Because waiting is free, arriving earlier at a station is never worse, so stations can be finished in order of their earliest minute, as in Dijkstra, and each service is examined once.",
    invariant: "A station polled from the min-heap with its current earliest minute is settled, and a service leaving it is usable only if it departs at or after that minute. It breaks if departed services are boarded, if a zero-minute change is refused, or if a station keeps its first arrival instead of its earliest."
  },
  hints: {
    h1: `<p>Ask what you need to remember about each station. If you can be at a station at minute 100, is being there at minute 120 ever better? How many minutes per station really matter?</p>`,
    h2: `<p>Only the earliest arrival at each station matters, because you can always wait. Label each station with its earliest known minute and finish stations in increasing order of that label: the smallest unfinished label cannot be beaten later, since minutes only grow along a journey. A service from u is usable only if it leaves at or after u's label.</p>`,
    idea: `<p>Dijkstra with the clock as the distance. Keep <code>earliest[]</code> (<code>Integer.MAX_VALUE</code> for unknown) and a <code>PriorityQueue</code> of <code>{minute, station}</code> that starts with <code>{T, s}</code>. Poll; skip stale entries; stop when t is polled. For each service u → v leaving at d and arriving at a: if <code>d &gt;= now</code> and <code>a &lt; earliest[v]</code>, set <code>earliest[v] = a</code> and push. Print <code>earliest[t]</code>, or −1 if it is still unknown.</p>`
  },
  steps: [
    { label: "Decide what a station must remember", html: `<p>One number: the earliest minute at which the passenger can be there. Waiting is free, so arriving earlier keeps every option that arriving later has. The route taken to a station never matters afterwards, only the minute.</p>` },
    { label: "Read the timetable into lists", html: `<p>Read with <code>BufferedReader</code> and <code>StringTokenizer</code>, and store each service in the list of its departure station as <code>int[]{to, dep, arr}</code>, in a <code>List&lt;List&lt;int[]&gt;&gt;</code> indexed 1 to n.</p>` },
    { label: "Finish stations in order of arrival", html: `<p>Fill <code>earliest</code> with <code>Integer.MAX_VALUE</code>, set <code>earliest[s] = T</code> and push <code>{T, s}</code> into a <code>PriorityQueue</code> ordered by <code>Comparator.comparingInt(e -&gt; e[0])</code>. Poll the smallest minute. If it is larger than <code>earliest[u]</code>, the entry is stale: skip it. If u is the target, stop: it is settled.</p>` },
    { label: "Board only services that have not left", html: `<p>For each service leaving u, skip it when <code>dep &lt; now</code>. Otherwise it arrives at <code>arr</code>; if that beats <code>earliest[to]</code>, store it and push <code>{arr, to}</code>. A service with <code>dep == now</code> is a zero-minute change and is allowed.</p>` },
    { label: "Print the answer", html: `<p>Print <code>earliest[t]</code>, or −1 if it is still <code>Integer.MAX_VALUE</code>. When s = t the loop stops at the first poll and prints T.</p>` }
  ],
  correctness: `<p><b>One minute per station is enough.</b> Let E(v) be the earliest minute at which the passenger can be at station v. Anyone at v at minute x can wait and be there at any later minute, so every service they could board after arriving late they could also board after arriving at E(v). A journey through v can therefore always continue from E(v), and only E(v) matters. Every finite <code>earliest[v]</code> is the arrival minute of a real journey, so <code>earliest[v] ≥ E(v)</code> at all times.</p>
<p><b>Invariant.</b> When an entry <code>{x, u}</code> is polled with <code>x == earliest[u]</code>, x = E(u): u is settled.</p>
<p><b>Why it holds.</b> Along any journey the minutes never decrease: a service arrives after it departs, and it is boarded no earlier than the passenger's arrival at its station. Suppose <code>{x, u}</code> is polled with <code>x == earliest[u]</code>, yet some journey reaches u at minute y &lt; x. The start s was settled first, with T, and u is not settled yet, so the journey has a first service p → q from a settled station p to an unsettled station q. The journey is at p at a minute of at least E(p), boards at some d no earlier than that, and reaches q at some a ≤ y. When p was settled at minute E(p), this service was examined, and <code>d ≥ E(p)</code> passed the departure check, so <code>earliest[q] ≤ a ≤ y &lt; x</code>. The entry pushed with that value was still in the queue, because q is not settled, and the queue would have polled it before <code>{x, u}</code>. This contradiction proves the invariant.</p>
<p><b>Stale entries and the early stop.</b> An entry with <code>x &gt; earliest[u]</code> was pushed before a better minute was found, and the better entry is polled first, so skipping it loses nothing. When t is polled with its current minute it is settled, so nothing later can improve it, and the loop may stop.</p>
<p><b>Termination and −1.</b> Each push follows a strict decrease of some <code>earliest[v]</code>, and each station examines its services once, when it is settled, so there are at most m + 1 pushes. If a journey reaches t, then by induction along it every station on it gets a finite label and is eventually settled, t included. So if <code>earliest[t]</code> is still <code>Integer.MAX_VALUE</code> when the queue is empty, no journey exists and −1 is right.</p>`,
  complexity: `<p><b>Time.</b> Reading and building the lists is O(n + m) with a buffered tokenizer. Each station is settled at most once, and only then are its services examined, so every service is checked once: O(m). Each improvement pushes one entry, so there are at most m + 1 pushes and polls on the binary heap of <code>PriorityQueue</code>, O(log m) each; a stale entry costs one poll and one comparison. Total O((n + m) log m), about 2·10⁵ × 18 ≈ 4·10⁶ heap steps at the limit.</p>
<p><b>Space.</b> O(n + m): n + 1 <code>ArrayList</code>s holding m small <code>int[3]</code> arrays (about 32 bytes each, roughly 10 MB with the lists at the limit), the <code>earliest</code> array, and at most m + 1 <code>int[2]</code> queue entries.</p>
<p><b>Why an int is safe.</b> Every stored value is T or the arrival minute of some service, so it is at most 10⁹ &lt; 2³¹ − 1, and nothing is ever added to <code>Integer.MAX_VALUE</code>: it is only compared.</p>`,
  wrong: [
    {
      id: "w1", label: "Boarding a service that has already left", defect: "contract",
      find: "                if (s[1] < now) continue;                                       // it has already left\n",
      replace: "",
      why: `<p>Without the departure check, every service from a settled station looks usable, whenever it left. In the second example the passenger reaches station 2 at minute 10, and this version takes the service that left station 2 at minute 5, "arriving" at station 3 at minute 8, before they even reached station 2. The label at a station is the minute the passenger is there, so a service can only follow it, never precede it.</p>`,
      testIndex: 2
    },
    {
      id: "w2", label: "Refusing a zero-minute change", defect: "off-by-one",
      find: "if (s[1] < now) continue;",
      replace: "if (s[1] <= now) continue;",
      why: `<p>The statement allows boarding when the passenger is at the station at the departure minute, so a service with <code>dep == now</code> is in time. With <code>&lt;=</code> this version waits for the next one: reaching station 2 at 10, it misses the 10 service and takes the 20 service, printing 25 instead of 15. It also refuses a service that leaves the start station at minute T. Read the boarding rule, then turn it into the comparison.</p>`,
      testIndex: 4
    },
    {
      id: "w3", label: "Keeping the first arrival found at a station", defect: "visited",
      find: "if (s[2] < earliest[s[0]]) {",
      replace: "if (earliest[s[0]] == Integer.MAX_VALUE) {      // only the first time a station is reached",
      why: `<p>This is the breadth-first habit of marking a node the first time it is reached. Here the first arrival found is not the earliest: from station 1 the slow service reaches station 2 at minute 100, and only later does the route through station 3 reach it at minute 10. The label is final only when the station is polled with the smallest minute in the queue, not when it is first reached, so later services must still be allowed to lower it.</p>`,
      testIndex: 5
    },
    {
      id: "w4", label: "Relaxing every service until nothing changes", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt(), m = nextInt();\n        int source = nextInt(), target = nextInt(), startMinute = nextInt();\n        int[] from = new int[m], to = new int[m], dep = new int[m], arr = new int[m];\n        for (int i = 0; i < m; i++) { from[i] = nextInt(); to[i] = nextInt(); dep[i] = nextInt(); arr[i] = nextInt(); }\n        int[] earliest = new int[n + 1];\n        Arrays.fill(earliest, Integer.MAX_VALUE);\n        earliest[source] = startMinute;\n        boolean changed = true;\n        while (changed) {                                    // another pass while anything improves\n            changed = false;\n            for (int i = 0; i < m; i++)\n                if (earliest[from[i]] <= dep[i] && arr[i] < earliest[to[i]]) { earliest[to[i]] = arr[i]; changed = true; }\n        }\n        System.out.println(earliest[target] == Integer.MAX_VALUE ? -1 : earliest[target]);\n    }\n}\n",
      why: `<p>Each pass applies every service once, and the passes stop when nothing improves, so the answer is right. But one pass may only extend the known part of a route by one service. When a route through all 10⁵ stations is listed from its last service to its first, the loop needs about 10⁵ passes over 2·10⁵ services, 2·10¹⁰ checks. Finishing stations in order of arrival, or sorting the services by departure minute first, examines each service once.</p>`,
      testIndex: 17
    }
  ],
  variations: [
    `<p><b>Connection scan.</b> Sort the services by departure minute and scan them once: a service is usable if <code>earliest[u] ≤ d</code>, and then it may lower <code>earliest[v]</code>. This works because every service arrives strictly after it departs, so every service that could bring the passenger to u in time is scanned before the services leaving u. It is O(m log m) for the sort and O(n + m) per query afterwards, with no priority queue.</p>`,
    `<p><b>Leaving as late as possible.</b> To find the latest minute you can leave s and still reach t by minute X, run the same method backwards: reverse every service, label stations with the latest minute you may be there, and finish stations in decreasing order of that label.</p>`,
    `<p><b>Network Delay Time (LeetCode 743) and Shortest Routes I (CSES 1671):</b> the static versions, where an edge has a fixed length and a label is a sum of lengths instead of a clock reading. The proof is the same, with "minutes never decrease along a journey" replaced by "lengths are not negative".</p>`,
    `<p><b>Cheapest Flights Within K Stops (LeetCode 787):</b> a limit on the number of legs breaks the "one label per station" argument, because a later or dearer arrival that used fewer legs can still be worth keeping. The state has to grow to (station, legs used).</p>`
  ],
  explain: `<p>"I started by asking what I need to remember about each station. Because waiting is free, being at a station earlier is never worse than being there later: anything I can catch after the later minute I can also catch after the earlier one. So each station needs one number, the earliest minute I can be there, and the problem becomes a shortest-path search where the distance is the clock. I use Dijkstra: a priority queue of minute and station, starting with T at s. When I poll a station with its current best minute, it's settled. I go through its services, skip any that leave before that minute, and if a service arrives earlier than the best minute known at its destination, I update it and push. I skip stale entries and stop when the target is polled. It's correct because minutes only grow along a journey, so the smallest minute in the queue can't be beaten later. That's O((n + m) log m) with a fast reader, and an int is enough because I only compare minutes. I'd test a missed connection, a zero-minute change, a later express that arrives first, and s equal to t."</p>`,
  followups: [
    { q: "What if every change of service needs at least c minutes?", a: "Board a service from u only if d ≥ earliest[u] + c, except at the start station, where no change happens. Arriving earlier still never hurts, so the same algorithm and the same proof work." },
    { q: "What if the planner answers thousands of queries with different start stations and minutes?", a: "Sort the services by departure minute once, then answer each query with a connection scan in O(n + m) and no heap. Dijkstra would repeat its O((n + m) log m) work for every query." }
  ],
  insight: {
    trigger: "The earliest arrival over a timetable of timed services, where waiting is allowed but a service that has left cannot be boarded.",
    technique: "Dijkstra on the clock: a min-heap of {minute, station}, relaxing a service only if it departs at or after the station's settled minute.",
    invariant: "The polled station with the smallest minute is settled, because minutes only grow along a journey and waiting is free.",
    trap: "Boarding services that have already left, refusing a zero-minute change, keeping the first arrival found instead of the earliest, and repeating passes over every service."
  },
  related: ["CSES1671", "P0743", "P0787", "RS18"]
};
