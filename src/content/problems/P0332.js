export default {
  id: "P0332",
  source: "LeetCode 332",
  site: "leetcode",
  num: 332,
  title: "Reconstruct Itinerary",
  url: "https://leetcode.com/problems/reconstruct-itinerary/",
  difficulty: "Hard",
  tier: 4,
  minutes: 30,
  patterns: ["euler", "graph-traversal", "heap"],
  module: "m25",

  contract: `<p>Each ticket <code>[from, to]</code> is one flight between two airports with three-letter codes. All the tickets belong to one traveller who starts at <code>"JFK"</code>. Return the itinerary as a list of airports that uses <b>every ticket exactly once</b>, starting at JFK. At least one such itinerary exists. If several do, return the one that is smallest in lexical order; since every code has three letters, that is the same as comparing the lists airport by airport.</p>`,
  clarify: [
    { q: "Can the same ticket appear more than once?", a: "Yes. Two identical tickets are two flights, and both must be used, so destinations must be stored as a multiset (a priority queue or a sorted list), not a set." },
    { q: "Is a valid itinerary guaranteed?", a: "Yes, at least one itinerary uses every ticket. The algorithm may rely on that: it never has to report failure." },
    { q: "Does the itinerary have to end anywhere in particular?", a: "No. It ends wherever the last ticket leads. When the tickets leave one airport unbalanced, that airport is where every complete itinerary must end." },
    { q: "Why not just take the smallest destination every time?", a: "Because the smallest destination can be a dead end that strands unused tickets elsewhere. With JFK → KUL, JFK → NRT and NRT → JFK, flying to KUL first leaves two tickets unused; KUL has to come last." }
  ],
  constraints: `<p>1 ≤ <code>tickets.length</code> ≤ 300 · each code is three upper-case English letters · <code>from ≠ to</code> · at least one itinerary uses all tickets</p>`,
  target: `<p>An itinerary that uses every ticket once is an <b>Euler path</b>: a walk through a directed graph that uses every edge exactly once. Hierholzer's algorithm builds one in O(E log E) for E tickets when each airport's destinations sit in a priority queue: about 300 × 9 steps here. Backtracking (try the smallest ticket, undo on a dead end) also passes these limits in practice, but it can take exponential time in the worst case, and the undo logic is where bugs hide.</p>`,
  handExample: {
    input: "tickets = [[\"JFK\", \"AAA\"], [\"JFK\", \"BBB\"], [\"BBB\", \"JFK\"], [\"AAA\", \"CCC\"]]",
    answer: "[\"JFK\", \"BBB\", \"JFK\", \"AAA\", \"CCC\"]",
    accept: ["[\"JFK\", \"BBB\", \"JFK\", \"AAA\", \"CCC\"]", "JFK, BBB, JFK, AAA, CCC", "JFK BBB JFK AAA CCC", "[JFK, BBB, JFK, AAA, CCC]"],
    explain: `<p>AAA is the smaller first step, but AAA leads only to CCC, which has no tickets, so going there first would strand the round trip JFK → BBB → JFK. The only way to use all four tickets is to do the round trip first and finish with JFK → AAA → CCC.</p>`
  },
  six: {
    contract: "Use every ticket exactly once in one walk from JFK; among all such walks return the lexically smallest list of airports.",
    constraints: "At most 300 tickets with repeats allowed; any polynomial method passes, and O(E log E) is clean.",
    example: "JFK→KUL, JFK→NRT, NRT→JFK → [JFK, NRT, JFK, KUL].",
    brute: "Backtracking: try destinations in sorted order and undo on a dead end; correct but exponential in the worst case.",
    bottleneck: "Backtracking undoes work because a dead end is found too early. Hierholzer's rule makes dead ends harmless: an airport with no unused tickets is final, so it is written at the end and the walk continues from the airport before it.",
    invariant: "The stack is a walk from JFK along used tickets; an airport moves to route only when it has no unused ticket left, so route read backwards is a finished tail of the itinerary. It breaks if airports are recorded when first reached, or if duplicate tickets are merged by a set."
  },
  hints: {
    h1: `<p>The tickets are the edges of a directed graph, and you need a walk that uses every edge exactly once. Where can such a walk get stuck, and what does getting stuck tell you about where that airport belongs in the answer?</p>`,
    h2: `<p>Walk greedily, always taking the smallest unused ticket. You can only get stuck at an airport with no unused tickets left, and such an airport can only be the <i>last</i> stop of whatever remains. So instead of undoing the walk, write that airport at the end of the answer and continue from the airport before it.</p>`,
    idea: `<p>Store each airport's destinations in a <code>PriorityQueue&lt;String&gt;</code>. Push JFK on a stack. Repeatedly look at the top: if it has an unused ticket, poll the smallest destination and push it; otherwise pop it and append it to <code>route</code>. At the end, reverse <code>route</code>.</p>`
  },
  steps: [
    { label: "Build a multiset of destinations per airport", html: `<p><code>flights.computeIfAbsent(from, k -&gt; new PriorityQueue&lt;&gt;()).add(to)</code>. A priority queue keeps duplicate tickets and always hands out the smallest destination first.</p>` },
    { label: "Walk greedily with an explicit stack", html: `<p>The stack holds the current walk from JFK. While the airport on top has an unused ticket, <code>poll()</code> its smallest destination and push it. Each poll uses that ticket up.</p>` },
    { label: "When stuck, finish the airport", html: `<p>An airport with no unused tickets left is popped and appended to <code>route</code>. Then the walk continues from the airport below it on the stack, which may still have tickets: the detour that follows is spliced in <i>before</i> the airport just finished.</p>` },
    { label: "Reverse the finished order", html: `<p>Airports enter <code>route</code> last stop first, so <code>Collections.reverse(route)</code> gives the itinerary from JFK.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> The stack is always a walk from JFK along used tickets, and <code>route</code>, read backwards, is a walk along used tickets that ends the itinerary: every airport in it was added only after all its tickets were used.</p>
<p><b>Why stuck means last.</b> When an itinerary exists, every airport except its start and its end has as many tickets in as out. So the walk can get stuck only at the airport where the itinerary must end, or, once that part is finished, at an airport whose remaining tickets have all been used on round trips. Either way the airport popped has no unused ticket, so nothing can follow it among the remaining tickets, and writing it at the end of what remains is correct. Popping returns to the airport below, whose remaining tickets are then walked and spliced in before the finished part.</p>
<p><b>Why it is the smallest.</b> Suppose that at airport u the walk takes the smallest destination v1, and later pops back to u while u still has tickets. Every airport walked after u → v1 was popped only when all its tickets were used, so no unused ticket leads out of that part: an itinerary that continued u → v1 could never return for u's other tickets. So v1 cannot come next, and its part belongs at the end, which is where the reversal puts it; the walk from the next smallest destination is a round trip that uses everything else. If the walk never pops back to u with tickets left, u → v1 is the next step and v1 is the smallest possible. Either way, every airport in the answer is followed by the smallest destination that still allows a complete itinerary, which is the lexically smallest choice at each position.</p>
<p><b>Termination.</b> Each loop pass either uses one ticket or pops one airport. There are E tickets and E + 1 pushes, so the loop ends after 2E + 1 passes, and every ticket is used because a valid itinerary exists.</p>`,
  complexity: `<p><b>Time.</b> Building the map is E <code>PriorityQueue.add</code> calls at O(log E) each, plus one <code>HashMap</code> lookup per ticket (O(1) on average for <code>String</code> keys, whose hash is cached). The loop runs 2E + 1 times; each pass does one map lookup and at most one <code>poll</code> (O(log E)) or one <code>ArrayList.add</code>. The reversal is O(E). Total O(E log E), a few thousand steps for E = 300.</p>
<p><b>Space.</b> O(E): the queues hold E destinations, and the stack and the route each hold at most E + 1 airports. The explicit stack means no recursion depth to worry about.</p>`,
  traceNote: `<p>Watch the second row: the walk flies to KUL first because it is smaller, gets stuck there, and finishes KUL immediately. The walk then continues from JFK through NRT and back, and those airports finish later, so KUL ends up last after the reversal.</p>`,
  wrong: [
    {
      id: "w1", label: "A greedy walk that cannot back out", defect: "greedy",
      code: "import java.util.*;\n\nclass Solution {\n    public List<String> findItinerary(List<List<String>> tickets) {\n        Map<String, PriorityQueue<String>> flights = new HashMap<>();\n        for (List<String> t : tickets) flights.computeIfAbsent(t.get(0), k -> new PriorityQueue<>()).add(t.get(1));\n        List<String> route = new ArrayList<>(List.of(\"JFK\"));\n        String at = \"JFK\";\n        while (flights.containsKey(at) && !flights.get(at).isEmpty()) {   // always the smallest ticket\n            at = flights.get(at).poll();\n            route.add(at);\n        }\n        return route;\n    }\n}\n",
      why: `<p>Taking the smallest destination is right only when it does not strand other tickets. From JFK this version flies to KUL, finds no ticket there and stops, so it returns <code>[JFK, KUL]</code> with two tickets unused. A dead end has to be moved to the back of the itinerary, which is exactly what the stack does.</p>`,
      test: { a: [[["JFK", "KUL"], ["JFK", "NRT"], ["NRT", "JFK"]]], e: ["JFK", "NRT", "JFK", "KUL"] }
    },
    {
      id: "w2", label: "A TreeSet of destinations", defect: "collection-trap",
      code: "import java.util.*;\n\nclass Solution {\n    public List<String> findItinerary(List<List<String>> tickets) {\n        Map<String, TreeSet<String>> flights = new HashMap<>();          // a set keeps each destination once\n        for (List<String> t : tickets) flights.computeIfAbsent(t.get(0), k -> new TreeSet<>()).add(t.get(1));\n        List<String> route = new ArrayList<>();\n        ArrayDeque<String> stack = new ArrayDeque<>();\n        stack.push(\"JFK\");\n        while (!stack.isEmpty()) {\n            TreeSet<String> next = flights.get(stack.peek());\n            if (next != null && !next.isEmpty()) stack.push(next.pollFirst());\n            else route.add(stack.pop());\n        }\n        Collections.reverse(route);\n        return route;\n    }\n}\n",
      why: `<p>A <code>TreeSet</code> keeps its elements sorted, which looks ideal, but it is a set: adding JFK → ATL a second time changes nothing, so one of the two identical tickets disappears and the itinerary comes out one flight short, <code>[JFK, ATL, JFK]</code>. Duplicate tickets need a multiset, such as a <code>PriorityQueue</code> or a sorted list.</p>`,
      test: { a: [[["JFK", "ATL"], ["ATL", "JFK"], ["JFK", "ATL"]]], e: ["JFK", "ATL", "JFK", "ATL"] }
    },
    {
      id: "w3", label: "Recording airports on the way in", defect: "invariant",
      code: "import java.util.*;\n\nclass Solution {\n    public List<String> findItinerary(List<List<String>> tickets) {\n        Map<String, PriorityQueue<String>> flights = new HashMap<>();\n        for (List<String> t : tickets) flights.computeIfAbsent(t.get(0), k -> new PriorityQueue<>()).add(t.get(1));\n        List<String> route = new ArrayList<>();\n        ArrayDeque<String> stack = new ArrayDeque<>();\n        stack.push(\"JFK\");\n        route.add(\"JFK\");\n        while (!stack.isEmpty()) {\n            PriorityQueue<String> next = flights.get(stack.peek());\n            if (next != null && !next.isEmpty()) {\n                String to = next.poll();\n                stack.push(to);\n                route.add(to);                       // recorded when we fly there\n            } else stack.pop();\n        }\n        return route;\n    }\n}\n",
      why: `<p>This visits every ticket, but it writes each airport down when it is first reached, so a dead end keeps its early place in the list. On the KUL example it returns <code>[JFK, KUL, NRT, JFK]</code>, which is not even a walk: there is no ticket from KUL to NRT. Hierholzer's algorithm must record an airport when it is <i>finished</i>, then reverse.</p>`,
      test: { a: [[["JFK", "KUL"], ["JFK", "NRT"], ["NRT", "JFK"]]], e: ["JFK", "NRT", "JFK", "KUL"] }, stress: true
    }
  ],
  variations: [
    `<p><b>Valid Arrangement of Pairs (LeetCode 2097):</b> the same Euler path without a fixed start or a lexical rule. Start at the node whose out-degree exceeds its in-degree by one (or anywhere if all are balanced), and use plain lists instead of priority queues.</p>`,
    `<p><b>Cracking the Safe (LeetCode 753):</b> a de Bruijn sequence. Each (n − 1)-digit string is a node and each digit appended is an edge; an Euler circuit through all edges visits every n-digit password once.</p>`,
    `<p><b>Mail Delivery (CSES 1691):</b> an Euler circuit in an undirected graph. Mark an edge used from both ends (store an edge id with each adjacency entry), and print IMPOSSIBLE when a degree is odd or some edge is unreachable.</p>`,
    `<p><b>Does an itinerary exist at all?</b> In a directed graph, every node must have equal in- and out-degree, except that the start may have one extra out and the end one extra in, and all edges must be reachable from the start.</p>`
  ],
  explain: `<p>"The tickets are directed edges, and I need a walk from JFK that uses each edge once, which is an Euler path, with the lexically smallest airport sequence. A plain greedy walk fails because the smallest destination can be a dead end. Hierholzer's algorithm fixes that without backtracking: I keep each airport's destinations in a priority queue, walk with an explicit stack always taking the smallest unused ticket, and when the airport on top has no tickets left, it can only be the last stop of what remains, so I pop it onto the route and continue from the airport below. At the end I reverse the route. The invariant is that an airport is written only when it's finished, so the reversed route is always a valid tail. Duplicate tickets matter, so it has to be a priority queue, not a TreeSet. That's E log E for the queues and linear space. I'd test a dead end at the smallest choice, repeated tickets, and a single ticket."</p>`,
  followups: [
    { q: "Why does the priority queue give the lexically smallest itinerary?", a: "At each airport the walk tries the smallest unused destination first. The only time that choice cannot start the rest of the itinerary is when it leads into the part that must come last, and Hierholzer's rule moves exactly that part behind the detours. So every position holds the smallest airport any complete itinerary can put there." },
    { q: "What would you do if no itinerary were guaranteed?", a: "Check first: out-degree minus in-degree must be 1 for JFK (or 0 for all airports) and −1 for the end, 0 everywhere else, and every ticket must be reachable from JFK. Or run the algorithm and verify that the route has E + 1 airports." }
  ],
  insight: {
    trigger: "Use every edge (ticket, domino, pair) exactly once in one walk.",
    technique: "Hierholzer's algorithm: a stack walk taking the smallest unused edge from a PriorityQueue per node; pop a node to the route when it has no edges left; reverse at the end.",
    invariant: "A node is written to the route only when all its edges are used, so the reversed route is always a finished tail.",
    trap: "A greedy walk without the stack, a TreeSet that merges duplicate tickets, and recording nodes when first reached."
  },
  related: ["P2097", "P0753", "P0207", "CSES1683"]
};
