export default {
  id: "RS18",
  source: "Rail Saathi original",
  site: "original",
  title: "Cheapest Route with Transfer Fee",
  difficulty: "Hard",
  tier: 2,
  minutes: 35,
  patterns: ["dijkstra", "state-bfs"],
  module: "m20",

  statement: `<p>Rail Saathi's journey planner prices trips on a network of train lines. Each line runs back and forth along a fixed list of stations, and every hop between two neighbouring stations of a line has its own fare in rupees. Boarding your first train is free, but each time you leave one line and board a different one you pay a fixed transfer fee. Find the cheapest trip between two stations.</p>
<p><b>Input.</b> The number of stations <code>n</code>, numbered 0 to n − 1; <code>lines[i]</code>, the stations of line i in order; <code>fares[i][j]</code>, the fare of the hop between <code>lines[i][j]</code> and <code>lines[i][j + 1]</code>, the same in both directions; <code>transferFee</code>; and the stations <code>source</code> and <code>target</code>.</p>
<p><b>Output.</b> The smallest total of hop fares and transfer fees for a trip from <code>source</code> to <code>target</code>, or −1 if no trip exists. If <code>source</code> equals <code>target</code>, the answer is 0.</p>
<p><b>Constraints.</b> 1 ≤ n ≤ 10⁵ · 1 ≤ <code>lines.length</code> · 2 ≤ <code>lines[i].length</code>, and the stations of one line are distinct · the total number of stops, the sum of all <code>lines[i].length</code>, is at most 2·10⁵ · <code>fares[i].length == lines[i].length − 1</code> · 1 ≤ <code>fares[i][j]</code> ≤ 1000 · 0 ≤ <code>transferFee</code> ≤ 1000 · 0 ≤ <code>source</code>, <code>target</code> &lt; n</p>
<p><b>Method.</b> <code>public int cheapestRoute(int n, int[][] lines, int[][] fares, int transferFee, int source, int target)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "n = 4, lines = [[0, 1], [0, 1, 2], [2, 3]], fares = [[1], [2, 1], [4]], transferFee = 5, source = 0, target = 3", output: "12", explain: `<p>Station 3 is only on line 2, so one change at station 2 is unavoidable. Riding line 1 from 0 to 2 costs 2 + 1 = 3, then the change costs 5 and the last hop 4: 12. Taking the cheaper line 0 to station 1 first would need a second change, 1 + 5 + 1 + 5 + 4 = 16.</p>` },
    { input: "n = 3, lines = [[0, 1, 2]], fares = [[4, 6]], transferFee = 100, source = 2, target = 0", output: "10", explain: `<p>Lines run both ways, so the trip rides line 0 backwards, 6 + 4 = 10, with no change and no fee.</p>` },
    { input: "n = 4, lines = [[0, 1], [2, 3]], fares = [[3], [3]], transferFee = 1, source = 0, target = 3", output: "-1", explain: `<p>The two lines share no station, so there is nowhere to change, and station 3 cannot be reached from station 0.</p>` }
  ],

  contract: `<p>Given lines as lists of stations, a fare for each hop (valid in both directions), a fixed fee for each change from one line to a different line, and two stations, return the minimum total of fares and fees for a trip from <code>source</code> to <code>target</code>. The first boarding is free, staying on a line never costs a fee, the answer is 0 when the two stations are equal, and −1 when no trip exists.</p>`,
  clarify: [
    { q: "Is the first boarding charged?", a: "No. The fee is paid only when you change from one line to a different one." },
    { q: "Can a line be ridden in either direction?", a: "Yes. A hop costs the same both ways, and riding along one line, in either direction, never costs a fee." },
    { q: "Can two lines share several stations?", a: "Yes, and you may change at any station they share. Two lines may even cover the same hop with different fares." },
    { q: "What if source equals target, or the source is on no line?", a: "If they are equal, the answer is 0 and no train is needed. If the source is on no line and differs from the target, the answer is −1." },
    { q: "Can the total overflow an int?", a: "No. A cheapest trip never visits the same stop twice, so it has fewer than 2·10⁵ hops and changes, each at most ₹1000: under 4·10⁸." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · total stops S ≤ 2·10⁵ · 2 ≤ <code>lines[i].length</code>, stations of a line distinct · 1 ≤ fare ≤ 1000 · 0 ≤ <code>transferFee</code> ≤ 1000</p>`,
  target: `<p>S ≤ 2·10⁵ stops in total. A graph with one node per stop and one node per station has S + n ≤ 3·10⁵ nodes and fewer than 4S = 8·10⁵ edges, so Dijkstra costs O(S log S), a few million heap steps. Joining every pair of lines at a station directly needs k(k − 1) edges at a station on k lines: with 10⁵ lines through one station, about 10¹⁰.</p>`,
  handExample: {
    input: "n = 4, lines = [[0, 1, 2], [1, 3], [2, 3]], fares = [[2, 2], [9], [1]], transferFee = 3, source = 0, target = 3",
    answer: "8",
    accept: ["8", "eight"],
    explain: `<p>Every trip starts on line 0 and needs one change. Changing at station 1 to line 1 costs 2 + 3 + 9 = 14. Staying on line 0 one hop longer and changing at station 2 to line 2 costs 2 + 2 + 3 + 1 = 8.</p>`
  },
  six: {
    contract: "Cheapest trip from source to target: hops cost their fare in either direction, the first boarding is free, each change to a different line costs a fixed fee; 0 if source = target, −1 if impossible.",
    constraints: "Up to 2·10⁵ stops and 10⁵ stations: Dijkstra on about 3·10⁵ nodes and 8·10⁵ edges; int totals.",
    example: "lines [[0, 1, 2], [1, 3], [2, 3]], fares [[2, 2], [9], [1]], fee 3, 0 → 3: 8.",
    brute: "Dijkstra or Bellman–Ford over stops, with an edge for every pair of stops at the same station: correct, but k² edges at a station on k lines.",
    bottleneck: "The cost of the next move depends on the line you are on, so a station alone is not a state; and pairwise change edges explode at busy stations. A platform node per station, reached for free and left for the fee, models every change with two edges per stop.",
    invariant: "Dijkstra's: a node polled with d == dist[node] is final; every change of line is stop → platform → stop and pays the fee exactly once. It breaks if the state is only the station, or if the first boarding is charged."
  },
  hints: {
    h1: `<p>Does the cost of your next hop depend only on the station you are standing at? What else must you know to price it?</p>`,
    h2: `<p>A state has to say which line you are on, for example one node for each stop of each line. Changing lines is then a move between two stops at the same station. How can you avoid an edge for every pair of lines at a busy station?</p>`,
    idea: `<p>Split each station. Make one node per stop of each line and one platform node per station. A stop goes to its station's platform for 0, the platform goes to each of its stops for the fee, and neighbouring stops of a line are joined both ways for their fare. Start every stop at the source at cost 0, because the first boarding is free, and run Dijkstra until the target's platform is polled.</p>`
  },
  steps: [
    { label: "Decide what a state is", html: `<p>A station alone is not enough. In the last visible test, station 1 is reached most cheaply on line 0 (cost 1), but continuing from there needs a change, while arriving on line 1 (cost 2) can ride on for free. The state must include the line: "on line i, at its j-th station".</p>` },
    { label: "Split each station into stops and a platform", html: `<p>Number the stops 0 to S − 1, line by line, and give station s the extra node S + s, its platform. Edges: stop → its platform for 0 (getting off), platform → each stop at that station for the fee (boarding), and stop ↔ next stop on the line for the hop's fare in both directions. A change of line is the path stop → platform → stop and costs the fee once.</p>` },
    { label: "Start on every line at the source, for free", html: `<p>The first boarding is free, so every stop at the source station starts with cost 0 in the queue, instead of starting at the source's platform and paying the fee. Handle <code>source == target</code> before building anything.</p>` },
    { label: "Run Dijkstra and stop at the target's platform", html: `<p>Fares are at least 1 and the fee at least 0, so Dijkstra applies: poll the cheapest node, skip stale entries, relax its edges. Getting off is free, so the cost of the target's platform node is the cheapest arrival on any line; return it when it is polled, or −1 if the queue runs out first.</p>` }
  ],
  correctness: `<p><b>The graph models the trips exactly.</b> A trip is a sequence of rides along lines with changes between them. Each ride over consecutive hops is a path of stop-to-stop edges with the same total fare, in either direction. Each change at station s from line a to line b is the path a's stop → platform(s) → b's stop, costing 0 + fee. The first boarding is a start at a stop of the source with cost 0. Arriving at the target on any line, the edge to platform(target) costs 0. So every trip gives a path from a source stop to platform(target) with the same cost.</p>
<p><b>Conversely, every path reads back as a trip that costs no more.</b> Rides and changes translate back one for one: a path that leaves a line and boards the same line again at the same station has paid a fee for nothing, and dropping that detour gives a valid trip that is no dearer.</p>
<p><b>Dijkstra finds the cheapest path.</b> All weights are non-negative, so by Dijkstra's invariant every node polled with <code>d == dist[node]</code> has its cheapest cost, and the first time platform(target) is polled its cost is the answer. If the queue empties first, no trip exists and −1 is right; <code>source == target</code> is answered 0 before the search.</p>`,
  complexity: `<p>Let S be the total number of stops (≤ 2·10⁵) and n the number of stations.</p>
<p><b>Time.</b> Building creates S + n adjacency lists and fewer than 4S edges: two per stop for getting off and boarding, two per hop. Dijkstra pushes at most one entry per successful relaxation, so O(S) entries at O(log S) each. Total O(n + S log S), a few million operations at the limits.</p>
<p><b>Space.</b> O(n + S): the lists hold fewer than 8·10⁵ small <code>int[2]</code> edges (about 24 bytes each, roughly 19 MB), plus <code>dist</code> and the queue. The pairwise model would need an edge for every pair of lines meeting at a station instead.</p>`,
  traceNote: `<p>Each row is a node settled by Dijkstra, cheapest first. Both stops at station 0 start at cost 0, because the first boarding is free. Station 1 is reached first on line 0 (cost 1), but the cheap way on is to stay on line 1; the platform of station 2 is settled at 3, and boarding line 2 there costs the fee of 5, after which the target's platform is settled at 12.</p>`,
  wrong: [
    {
      id: "w1", label: "One state per station, remembering the line of the cheapest arrival", defect: "wrong-technique",
      code: "import java.util.*;\n\nclass Solution {\n    public int cheapestRoute(int n, int[][] lines, int[][] fares, int transferFee, int source, int target) {\n        if (source == target) return 0;\n        List<List<int[]>> hops = new ArrayList<>();                 // station -> {next station, fare, line}\n        for (int s = 0; s < n; s++) hops.add(new ArrayList<>());\n        for (int i = 0; i < lines.length; i++)\n            for (int j = 0; j + 1 < lines[i].length; j++) {\n                hops.get(lines[i][j]).add(new int[]{lines[i][j + 1], fares[i][j], i});\n                hops.get(lines[i][j + 1]).add(new int[]{lines[i][j], fares[i][j], i});\n            }\n        int[] best = new int[n], lineIn = new int[n];              // one cost and one line per station\n        Arrays.fill(best, Integer.MAX_VALUE);\n        Arrays.fill(lineIn, -1);\n        best[source] = 0;\n        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));\n        pq.add(new int[]{0, source});\n        while (!pq.isEmpty()) {\n            int[] top = pq.poll();\n            int d = top[0], s = top[1];\n            if (d > best[s]) continue;\n            if (s == target) return d;\n            for (int[] h : hops.get(s)) {\n                int fee = lineIn[s] == -1 || lineIn[s] == h[2] ? 0 : transferFee;\n                int nd = d + h[1] + fee;\n                if (nd < best[h[0]]) { best[h[0]] = nd; lineIn[h[0]] = h[2]; pq.add(new int[]{nd, h[0]}); }\n            }\n        }\n        return -1;\n    }\n}\n",
      why: `<p>Plain Dijkstra on stations, with the line of the cheapest arrival kept on the side. Station 1 is reached for 1 on line 0, so the arrival on line 1 for 2 is thrown away, and going on to station 2 then pays the fee: 1 + 5 + 1 = 7 instead of 3. A dearer arrival on the right line can lead to a cheaper trip, so the line has to be part of the state, not a note attached to it.</p>`,
      test: { a: [3, [[0, 1], [0, 1, 2]], [[1], [2, 1]], 5, 0, 2], e: 3 },
      stress: true
    },
    {
      id: "w2", label: "Charging the fee for the first boarding", defect: "edge-case",
      find: "if (lines[i][j] == source) { dist[id] = 0; pq.add(new int[]{0, id}); }   // the first boarding is free",
      replace: "if (lines[i][j] == source) { dist[id] = transferFee; pq.add(new int[]{transferFee, id}); }   // boarding at the start charged too",
      why: `<p>Starting from the source's platform, or seeding the stops with the fee, makes every trip pay for boarding its first train, so every answer that needs a train is too high by exactly one fee: a single hop of 4 with a fee of 3 comes out as 7. The contract charges only changes between lines.</p>`,
      test: { a: [2, [[0, 1]], [[4]], 3, 0, 1], e: 4 }
    },
    {
      id: "w3", label: "Changing lines by visiting every other stop at the station", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int cheapestRoute(int n, int[][] lines, int[][] fares, int transferFee, int source, int target) {\n        if (source == target) return 0;\n        List<int[]> stops = new ArrayList<>();                     // {line, position}\n        List<List<Integer>> stopsAt = new ArrayList<>();\n        for (int s = 0; s < n; s++) stopsAt.add(new ArrayList<>());\n        int[][] idOf = new int[lines.length][];\n        for (int i = 0; i < lines.length; i++) {\n            idOf[i] = new int[lines[i].length];\n            for (int j = 0; j < lines[i].length; j++) {\n                idOf[i][j] = stops.size();\n                stopsAt.get(lines[i][j]).add(stops.size());\n                stops.add(new int[]{i, j});\n            }\n        }\n        int[] dist = new int[stops.size()];\n        Arrays.fill(dist, Integer.MAX_VALUE);\n        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));\n        for (int id : stopsAt.get(source)) { dist[id] = 0; pq.add(new int[]{0, id}); }\n        while (!pq.isEmpty()) {\n            int[] top = pq.poll();\n            int d = top[0], u = top[1];\n            if (d > dist[u]) continue;\n            int line = stops.get(u)[0], pos = stops.get(u)[1], station = lines[line][pos];\n            if (station == target) return d;\n            List<int[]> moves = new ArrayList<>();\n            if (pos > 0) moves.add(new int[]{idOf[line][pos - 1], fares[line][pos - 1]});\n            if (pos + 1 < lines[line].length) moves.add(new int[]{idOf[line][pos + 1], fares[line][pos]});\n            for (int other : stopsAt.get(station))                  // a change to every other line here\n                if (other != u) moves.add(new int[]{other, transferFee});\n            for (int[] mv : moves) {\n                int nd = d + mv[1];\n                if (nd < dist[mv[0]]) { dist[mv[0]] = nd; pq.add(new int[]{nd, mv[0]}); }\n            }\n        }\n        return -1;\n    }\n}\n",
      why: `<p>The states are right, and so are the answers, but every stop at a station offers a change to every other stop there. At a station on k lines that is k(k − 1) moves: with 10⁵ two-stop lines through one station, the search examines about 10¹⁰ of them. The platform node replaces those k² moves with 2k edges.</p>`,
      perf: 2
    },
    {
      id: "w4", label: "Hops in one direction only", defect: "contract",
      find: "                    next.get(id + 1).add(new int[]{id, fares[i][j]});\n",
      replace: "",
      why: `<p>A list of stations reads like a direction, but the lines run both ways. With hops only in list order, the trip from station 2 back to station 0 on line [0, 1, 2] finds no move at all and returns −1 instead of 10.</p>`,
      test: { a: [3, [[0, 1, 2]], [[4, 6]], 100, 2, 0], e: 10 }
    }
  ],
  variations: [
    `<p><b>Fewest Changes (RS19):</b> count trains instead of rupees. Every boarding costs 1 and riding costs 0, so a BFS whose nodes are the lines replaces Dijkstra.</p>`,
    `<p><b>Bus Routes (LeetCode 815):</b> the fewest buses between two stops, where every route is a loop; the same BFS over routes rather than stops.</p>`,
    `<p><b>A fee that depends on the pair of lines</b> (free changes within one operator, say): one platform node per station forgets where you came from. Use one platform node per (station, operator) with free moves inside it, or explicit (line, station) states where the fee matters.</p>`,
    `<p><b>Cheapest Flights Within K Stops (LeetCode 787):</b> instead of paying for changes, at most k stops are allowed; the count of flights so far becomes part of the state.</p>`
  ],
  explain: `<p>"The first thing I checked is whether a station is enough as a state. It isn't: the price of the next hop depends on which line I'm on, and a cheap arrival on the wrong line can lead to a dearer trip. So I build an expanded graph. Every stop of every line is a node, joined to its neighbours on the line in both directions for the hop's fare. Every station also gets a platform node: getting off to the platform is free and boarding from it costs the transfer fee, so a change of line pays the fee exactly once, and a busy station costs two edges per line instead of one per pair of lines. The first boarding is free, so all stops at the source start at cost zero. Then it's plain Dijkstra, and I return when the target's platform comes out of the queue. With S stops that's about three hundred thousand nodes and under eight hundred thousand edges, O(S log S). I'd test source equal to target, a trip that needs a backwards ride, and one where the cheapest arrival at a station is on the wrong line."</p>`,
  followups: [
    { q: "What if changes within the same operator are free?", a: "One platform per station would forget the operator you arrived with. Give each station one platform node per operator: getting off is free, boarding a line of the same operator is free, and an edge between two platforms of the same station carries the fee." },
    { q: "How would you show the passenger the itinerary?", a: "Record parent[node] on every improvement. Walk back from the target's platform to a source stop, then cut the walk at platform nodes: each piece between two platforms is one ride on one line, from its first stop to its last." }
  ],
  insight: {
    trigger: "The cost of a move depends on how you arrived (which line, which direction, how many changes): a place alone is not a state.",
    technique: "An expanded graph: a node per stop of each line plus a platform node per station (0 to get off, the fee to board), then Dijkstra.",
    invariant: "Every change of line is the path stop → platform → stop and pays the fee exactly once; staying on a line never pays it.",
    trap: "One state per station (the cheapest arrival may be on the wrong line), charging the first boarding, one-way hops on two-way lines, and a change edge for every pair of lines at a station."
  },
  related: ["RS19", "P0743", "CSES1671", "P2290"]
};
