export default {
  id: "RS19",
  source: "Rail Saathi original",
  site: "original",
  title: "Fewest Changes",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["state-bfs", "graph-traversal"],
  module: "m20",

  statement: `<p>Many Rail Saathi users would rather sit on a slow train than change trains with luggage, so the planner offers a "fewest changes" option. Every line serves its stations in both directions, and once aboard, a passenger can stay on and get off at any station of that line. The option minimises the number of trains boarded, whatever the time or the distance.</p>
<p><b>Input.</b> <code>lines[i]</code> lists the station codes that line i serves; <code>source</code> and <code>target</code> are station codes.</p>
<p><b>Output.</b> The smallest number of trains a passenger must board to travel from <code>source</code> to <code>target</code>, or −1 if it cannot be done. If <code>source</code> equals <code>target</code>, the answer is 0, even for a station that no line serves.</p>
<p><b>Constraints.</b> 1 ≤ <code>lines.length</code> ≤ 10⁴ · 1 ≤ <code>lines[i].length</code>, and the stations of one line are distinct · the total number of stops, the sum of all <code>lines[i].length</code>, is at most 2·10⁵ · 0 ≤ every station code, <code>source</code> and <code>target</code> ≤ 10⁹</p>
<p><b>Method.</b> <code>public int fewestTrains(int[][] lines, int source, int target)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "lines = [[10, 20, 30], [20, 40], [30, 40, 50]], source = 10, target = 50", output: "2", explain: `<p>Line 0 takes the passenger from 10 to 30, and line 2 goes on from 30 to 50: two trains. Changing to line 1 at 20 and again at 40 would need three.</p>` },
    { input: "lines = [[1, 2, 3, 4]], source = 4, target = 1", output: "1", explain: `<p>One line, ridden backwards. Passing three stations costs nothing extra: only boardings count.</p>` },
    { input: "lines = [[5, 6], [7, 8]], source = 5, target = 8", output: "-1", explain: `<p>The lines share no station, so there is nowhere to change from the first to the second.</p>` }
  ],

  contract: `<p>Given lines as sets of stations (each ridden in both directions, getting off anywhere) and two station codes, return the minimum number of lines a passenger must board, one after another, to get from <code>source</code> to <code>target</code>. Consecutive trains must meet at a station that both serve. Return 0 when the two stations are equal and −1 when no sequence of trains connects them.</p>`,
  clarify: [
    { q: "Do the stations passed on a train count?", a: "No. Riding along a line is free in this problem; only boardings are counted, so one train past ten stations beats two trains past two." },
    { q: "Can a line be ridden in either direction?", a: "Yes. Once aboard, every station of that line is reachable without another train." },
    { q: "What if source equals target?", a: "The answer is 0, even when the station is on no line: the passenger is already there." },
    { q: "How large are the station codes?", a: "Up to 10⁹, so they cannot index an array directly; map them with a HashMap from station to the lines that serve it." }
  ],
  constraints: `<p>1 ≤ L = <code>lines.length</code> ≤ 10⁴ · total stops S ≤ 2·10⁵ · stations of a line distinct · station codes in [0, 10⁹]</p>`,
  target: `<p>A BFS over stations would measure stops, the wrong quantity. A BFS whose nodes are the lines measures boardings, and if each station's list of lines is scanned only once it costs O(S) ≈ 2·10⁵ steps. Building a graph of lines by comparing every pair of lines costs up to L² = 10⁸ pair checks, each comparing station lists.</p>`,
  handExample: {
    input: "lines = [[1, 2], [2, 3, 4], [4, 5], [3, 5]], source = 1, target = 5",
    answer: "3",
    accept: ["3", "three"],
    explain: `<p>Station 1 is only on line 0, which reaches 2. Line 1 goes on from 2 to 3 and 4. Station 5 is served by lines 2 and 3, and either can be boarded at 4 or 3. That is three trains, and no line from 1 or 2 reaches 5 directly.</p>`
  },
  six: {
    contract: "The fewest trains boarded from source to target, each line ridden either way with any number of stops; consecutive trains meet at a shared station; 0 if source = target, −1 if impossible.",
    constraints: "≤ 10⁴ lines, ≤ 2·10⁵ stops, codes up to 10⁹: an O(S) BFS with a HashMap from station to lines.",
    example: "[[10, 20, 30], [20, 40], [30, 40, 50]], 10 → 50: 2 (change at 30).",
    brute: "Join every pair of lines that share a station (up to 10⁸ pairs, each a list comparison), then BFS over that graph of lines.",
    bottleneck: "The pairwise graph is built for nothing: from a line, the next lines can be found through its own stations, as long as each station's list of lines is scanned only once.",
    invariant: "Lines leave the queue in order of the number of trains needed to be on them; each line is queued once and each station is scanned once. It breaks if hub stations are rescanned (quadratic) or if the count starts at 0."
  },
  hints: {
    h1: `<p>What is expensive here is boarding, not travelling. What should a node of your search be, so that every move between nodes means boarding exactly one more train?</p>`,
    h2: `<p>Make the lines the nodes: from a line you can move to every line that shares a station with it, at a cost of one train. A BFS over lines then counts trains. How do you find a line's neighbours without comparing it with all the other lines?</p>`,
    idea: `<p>Build a <code>HashMap</code> from each station to the lines that serve it. Queue every line through the source with count 1. Then go level by level: for each line, look at its stations; if one is the target, return the count; otherwise queue every line not yet boarded at each station you have not scanned before.</p>`
  },
  steps: [
    { label: "Answer the trivial case first", html: `<p>If <code>source == target</code>, return 0 before anything else. This covers a station that no line serves, where the search would otherwise find nothing.</p>` },
    { label: "Index the lines by station", html: `<p>One pass over all stops fills <code>Map&lt;Integer, List&lt;Integer&gt;&gt; linesAt</code>, from station code to the lines that stop there. Codes go up to 10⁹, which is why it is a map and not an array.</p>` },
    { label: "BFS over lines, one level per train", html: `<p>Queue every line that serves the source and mark it boarded; that is level 1. Process the queue level by level, counting <code>trains</code>: the lines in level k are exactly those that need k boardings. When a line of level k serves the target, k is the answer.</p>` },
    { label: "Scan each station once", html: `<p>When a line reaches a station, queue all unboarded lines at that station, and add the station to <code>scanned</code>. A later line passing the same station would only find lines that are already queued, so it skips the station. That keeps a hub on 10⁴ lines from being rescanned 10⁴ times.</p>` }
  ],
  correctness: `<p><b>The model.</b> Join two lines when they share a station. A journey with k trains is a sequence of k lines in which consecutive lines are joined, the first serves the source and the last serves the target, and every such sequence is a journey. So the answer is the length, in lines, of the shortest such sequence.</p>
<p><b>Invariant.</b> At the start of round <code>trains</code> = k, the queue holds exactly the lines whose shortest sequence from a source line has k lines, and every line with fewer has already been processed.</p>
<p><b>Initialisation.</b> Round 1 starts with exactly the lines through the source.</p>
<p><b>Maintenance.</b> A line first reached during round k is joined to a level-k line and was not reached before, so its shortest sequence has k + 1 lines; conversely every line with a shortest sequence of k + 1 lines is joined to some level-k line and is queued while that line is processed. Skipping a scanned station is safe: its lines were queued when it was first scanned, from a line of level k or less, so a later visit could only offer levels that are already assigned or worse.</p>
<p><b>Termination.</b> Levels are processed in increasing order, so the first level whose line serves the target is the minimum number of trains. If the queue empties first, no sequence of lines reaches the target and −1 is right.</p>`,
  complexity: `<p>Let S be the total number of stops and L the number of lines.</p>
<p><b>Time.</b> Building the map is S <code>computeIfAbsent</code> calls, O(1) on average. In the BFS each line is queued at most once (the <code>boarded</code> array), so its station list is read at most once: O(S) in total. Each station is scanned at most once (the <code>scanned</code> set), and scanning it reads its list of lines, so all those lists together are read once: O(S) again. Total O(S), about 4·10⁵ cheap steps at the limit.</p>
<p><b>Space.</b> O(S) for the map, whose lists hold S boxed line numbers, plus O(L) for <code>boarded</code> and the queue and O(S) for <code>scanned</code>.</p>`,
  traceNote: `<p>Each row is one line taken from the queue, with its round number. Line 0 is the only line through station 10, so round 1 holds just that line; scanning its stations 20 and 30 queues lines 1 and 2 for round 2. In round 2, line 1 reaches 40, whose lines are both queued already, and line 2 then reaches the target, 50: two trains.</p>`,
  wrong: [
    {
      id: "w1", label: "A BFS over stations that counts stops", defect: "wrong-technique",
      code: "import java.util.*;\n\nclass Solution {\n    public int fewestTrains(int[][] lines, int source, int target) {\n        Map<Integer, List<Integer>> next = new HashMap<>();          // station -> neighbouring stations\n        for (int[] line : lines)\n            for (int j = 0; j + 1 < line.length; j++) {\n                next.computeIfAbsent(line[j], k -> new ArrayList<>()).add(line[j + 1]);\n                next.computeIfAbsent(line[j + 1], k -> new ArrayList<>()).add(line[j]);\n            }\n        Map<Integer, Integer> steps = new HashMap<>();\n        steps.put(source, 0);\n        ArrayDeque<Integer> queue = new ArrayDeque<>();\n        queue.add(source);\n        while (!queue.isEmpty()) {\n            int s = queue.poll();\n            if (s == target) return steps.get(s);                    // hops travelled\n            for (int t : next.getOrDefault(s, List.of()))\n                if (!steps.containsKey(t)) { steps.put(t, steps.get(s) + 1); queue.add(t); }\n        }\n        return -1;\n    }\n}\n",
      why: `<p>"Shortest" triggers a BFS over stations, but that counts hops between stations, not trains. One line from 4 back to 1 passes three hops, so this version says 3 where one train is enough. The quantity to minimise decides what a node is: here, a line.</p>`,
      test: { a: [[[1, 2, 3, 4]], 4, 1], e: 1 },
      stress: true
    },
    {
      id: "w2", label: "Rescanning stations that were already scanned", defect: "too-slow",
      find: "                    if (!scanned.add(s)) continue;                       // its lines were queued already\n",
      replace: "",
      why: `<p>The answers stay right, because <code>boarded</code> still stops a line from being queued twice, but every line that passes a station walks that station's whole list of lines again. When 10⁴ lines share 19 hub stations, the second round alone checks 10⁴ × 19 × 10⁴ ≈ 2·10⁹ entries. Marking a station as scanned makes each list cost one read in total.</p>`,
      perf: 2
    },
    {
      id: "w3", label: "Counting changes instead of trains", defect: "off-by-one",
      find: "for (int trains = 1; !queue.isEmpty(); trains++) {",
      replace: "for (int trains = 0; !queue.isEmpty(); trains++) {   // counts changes",
      why: `<p>The lines through the source already need one boarding, so the first level is 1 train, not 0. Starting at 0 counts changes between trains, one fewer: a single direct train comes out as 0.</p>`,
      test: { a: [[[1, 2]], 1, 2], e: 1 }
    },
    {
      id: "w4", label: "No special case for source equal to target", defect: "edge-case",
      find: "        if (source == target) return 0;                                  // no train needed\n",
      replace: "",
      why: `<p>Without the early return, a source that no line serves has nothing to queue and the method answers −1, although the passenger is already at the target. (When the station is on a line, the search answers 1 instead of 0.) Check the trivial case before the search.</p>`,
      test: { a: [[[5, 6]], 7, 7], e: 0 }
    }
  ],
  variations: [
    `<p><b>Bus Routes (LeetCode 815):</b> the same question for buses whose routes repeat in a loop; the BFS over routes, with each stop's routes scanned once, is the same algorithm.</p>`,
    `<p><b>Cheapest Route with Transfer Fee (RS18):</b> rupees instead of trains. Hops have fares and changes cost a fee, so the search becomes Dijkstra on a graph of stops with a platform node per station.</p>`,
    `<p><b>As a 0-1 BFS:</b> states (station, line), riding to the next station costs 0 and boarding costs 1. Correct, but the graph has a node per stop instead of per line, so the BFS over lines is smaller.</p>`,
    `<p><b>Snakes and Ladders (LeetCode 909):</b> another BFS where one move can cover many squares; the number of moves, not the distance, is what the BFS levels count.</p>`
  ],
  explain: `<p>"Only boardings count, so riding along a line is free and a station isn't the right node; a line is. I map every station code to the lines that serve it with a HashMap, since codes go up to a billion. Then I BFS over lines: all lines through the source are level one, and from a line I can reach every line that shares one of its stations, for one more train. I process the queue level by level; the first line that serves the target gives the answer. To keep it linear I mark lines as boarded and stations as scanned, so a busy hub's list of lines is read once, not once per line that passes it. The invariant is that level k holds exactly the lines that need k trains. That's O of the total number of stops, two times ten to the five, in time and space. Source equal to target is zero, handled first. I'd test that, a source on no line, and a long line ridden backwards."</p>`,
  followups: [
    { q: "Why not run the BFS over stations?", a: "Moving between stations on a line costs nothing here, only boarding does, so station hops are the wrong measure. You could use states (station, line) with 0 for riding and 1 for boarding and run 0-1 BFS, but the BFS over lines answers the same question on a smaller graph." },
    { q: "How would you also return the trains to take?", a: "When a line is first queued, record the line it was reached from. When a line that serves the target is popped, walk those records back to a line through the source and reverse the list." }
  ],
  insight: {
    trigger: "Minimise the number of vehicles, groups or segments used (boardings, changes), not the distance travelled.",
    technique: "BFS whose nodes are the groups (lines), reached through a map from station to lines, with each station scanned once.",
    invariant: "Level k of the BFS holds exactly the lines that need k trains; each line is queued once and each station scanned once.",
    trap: "Counting stops instead of trains, rescanning hub stations (quadratic), counting changes instead of trains, and source = target."
  },
  related: ["RS18", "P0909", "P0752", "P2290"]
};
