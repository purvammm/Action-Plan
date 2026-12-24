export default {
  id: "RS20",
  source: "Rail Saathi original",
  site: "original",
  title: "Crew Depots",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["union-find", "graph-traversal"],
  module: "m20",

  statement: `<p>Rail Saathi's operations team plans crew depots. Crews swap duties at stations, so two trains must share a crew group if they stop at a common station, and this carries along: if train A shares a station with train B, and train B shares one with train C, then A, B and C are all in one group, even when A and C have no station in common. To size the depots, the team needs the number of crew groups and the number of trains in the largest one.</p>
<p><b>Input.</b> The first line holds n, the number of trains. Each of the next n lines describes one train: the number k of its stops, followed by the k station codes at which it stops.</p>
<p><b>Output.</b> Two integers on one line: the number of crew groups and the number of trains in the largest group.</p>
<p><b>Constraints.</b> 1 ≤ n ≤ 10⁵ · 1 ≤ k for every train · the total number of stops over all trains is at most 5·10⁵ · 1 ≤ station code ≤ 10⁹ · the stations of one train are distinct · time limit 2 seconds</p>
<p><b>Program.</b> A <code>public class Main</code> that reads standard input and writes standard output.</p>`,
  examples: [
    { input: "4\n3 101 102 103\n2 103 104\n1 200\n2 104 105", output: "2 3", explain: `<p>The first two trains share station 103, and the second and fourth share 104, so trains 1, 2 and 4 form one group of three, although trains 1 and 4 have no station in common. Train 3 stops only at 200 and is a group by itself.</p>` },
    { input: "3\n2 1 2\n2 3 4\n2 5 6", output: "3 1", explain: `<p>No two trains share a station, so every train is its own group of one.</p>` }
  ],

  contract: `<p><b>Input:</b> n, then one line per train: its number of stops k and k distinct station codes. <b>Output:</b> the number of crew groups and the number of trains in the largest, on one line. Two trains are in the same group when a chain of trains links them, each sharing at least one station with the next. A train that shares no station with any other train is a group of one.</p>`,
  clarify: [
    { q: "Must two trains share a station directly to be in one group?", a: "No. A chain is enough: if every train in a sequence shares a station with the next one, the whole sequence is one group." },
    { q: "Is the size of a group counted in trains or in stations?", a: "In trains. Stations only decide which trains belong together." },
    { q: "Does a train that shares nothing count?", a: "Yes, as a group of one, and its size is 1." },
    { q: "How large are the station codes?", a: "Up to 10⁹, so they cannot be used as array indices directly; map them first." },
    { q: "Can two trains share several stations?", a: "Yes. They are still one pair in one group, so nothing may be counted twice." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ trains · total stops ≤ 5·10⁵ · station codes 1 to 10⁹ · a train's stations are distinct · 2 s</p>`,
  target: `<p>Comparing every pair of trains is about 5·10⁹ pairs. Looking at stations instead does not help on its own if every train at a station is matched with every other: one station served by 10⁵ trains gives 5·10⁹ pairs again. The target is a constant amount of near-constant-time work per stop, about 5·10⁵ steps, plus reading 6·10⁵ numbers with a fast reader.</p>`,
  handExample: {
    input: "3\n2 5 9\n2 9 4\n1 4",
    answer: "1 3",
    accept: ["1 3", "1, 3"],
    explain: `<p>Trains 1 and 2 share station 9, and trains 2 and 3 share station 4, so all three trains are one group, even though trains 1 and 3 share nothing. One group of three trains: 1 3.</p>`
  },
  six: {
    contract: "Count the groups of trains linked by chains of shared stations, and the number of trains in the largest group; a train alone is a group of one.",
    constraints: "≤ 10⁵ trains, ≤ 5·10⁵ stops, codes up to 10⁹: about one near-constant operation per stop, a HashMap for the codes, fast input.",
    example: "Trains [5, 9], [9, 4], [4] → 1 3.",
    brute: "Compare every pair of trains for a shared station and search the resulting graph: O(n²·k), or link every pair of trains at each station: k² at a station with k trains.",
    bottleneck: "The graph is implicit. A train only needs to be linked to one other train at each of its stations, for example the first train seen there, because linking is transitive.",
    invariant: "Union-find over trains with a map from station to the first train seen there: after each train, two trains have the same root exactly when a chain of shared stations links them, and the counter equals the number of roots. It breaks if every union decrements the counter or if sizes count stations."
  },
  hints: {
    h1: `<p>Think of each train as a dot and join two dots when the trains share a station. What does a crew group look like then? Do you really need a line for every pair of trains that meet at a busy station?</p>`,
    h2: `<p>The groups are the connected components of that picture, and linking is transitive: at each station it is enough to link every train to one train that stops there, say the first one seen. Which structure merges groups as links arrive and can also report group sizes?</p>`,
    idea: `<p>Union-find over the n trains with union by size. Read the trains one by one; for each stop, <code>putIfAbsent(station, t)</code> in a <code>HashMap</code>, and if an earlier train is returned, union it with t, decrementing a group counter only when the roots differ. At the end, print the counter and the largest <code>size</code> at a root.</p>`
  },
  steps: [
    { label: "Model the hidden graph", html: `<p>Trains are the nodes, and two trains are adjacent when they share a station. A crew group is a connected component, so the answer is the number of components and the size of the largest, counted in trains. The edges are never given; they have to be derived from the stations.</p>` },
    { label: "Link each train to one train per station", html: `<p>Keep <code>firstTrain</code>, a <code>HashMap</code> from station code to the first train seen stopping there. For every stop of train t, <code>putIfAbsent(code, t)</code> either records t or returns an earlier train, which must be in t's group. Linking each train at a station to that first train joins all of them, with one link per stop instead of one per pair.</p>` },
    { label: "Merge with union-find and count as you go", html: `<p>Start with n groups. For a returned train, find both roots; if they differ, hang the smaller group under the larger, add the sizes and decrement the counter. Equal roots mean the trains are already in one group, so nothing changes; this happens whenever two trains share a second station.</p>` },
    { label: "Read fast and report", html: `<p>Read the 6·10⁵ numbers with <code>BufferedReader</code> and <code>StringTokenizer</code>. After the last train, the counter is the number of groups, and the largest <code>size</code> over the roots is the largest group.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After train t has been read: (1) <code>firstTrain</code> maps every station seen so far to the first train that stopped there; (2) two trains among 0..t have the same root exactly when a chain of trains among 0..t, each sharing a station with the next, links them; (3) <code>groups</code> is the number of distinct roots among all n trains, and <code>size</code> at each root is the number of trains under it.</p>
<p><b>Initialisation.</b> Before any train, the map is empty, every train is its own root of size 1, and there are n roots.</p>
<p><b>Maintenance.</b> Every union joins two trains that share a station, so trains with the same root are always linked by a chain. Conversely, if trains a and b (both read) share station s, both were united with the first train at s when they were read, so they have the same root; chains follow because "same root" is transitive. A union of two different roots replaces two roots by one, so decrementing <code>groups</code> exactly then, and adding the sizes, keeps (3).</p>
<p><b>Termination.</b> After the last train, the roots are exactly the crew groups, <code>groups</code> is their number and the largest <code>size</code> at a root is the largest group.</p>`,
  complexity: `<p>Let S ≤ 5·10⁵ be the total number of stops.</p>
<p><b>Time.</b> Reading is O(n + S) with a buffered tokenizer. Each stop makes one <code>putIfAbsent</code>, O(1) on average, and at most one union, which is two finds at O(α(n)) amortised with union by size and path halving. The final scan over the roots is O(n). Total O(n + S · α(n)), effectively linear.</p>
<p><b>Space.</b> Two <code>int</code> arrays of size n, plus a map with up to S entries of boxed <code>Integer</code> keys and values (roughly 50 bytes per entry, about 25 MB at the limit). The stations themselves never need to be stored per train.</p>`,
  wrong: [
    {
      id: "w1", label: "Linking every pair of trains at a station", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n    private static int[] parent, size;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    private static int find(int x) {\n        while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; }\n        return x;\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt();\n        parent = new int[n];\n        size = new int[n];\n        for (int t = 0; t < n; t++) { parent[t] = t; size[t] = 1; }\n        Map<Integer, List<Integer>> trainsAt = new HashMap<>();      // station -> every train that stops there\n        for (int t = 0; t < n; t++) {\n            int k = nextInt();\n            for (int j = 0; j < k; j++) trainsAt.computeIfAbsent(nextInt(), s -> new ArrayList<>()).add(t);\n        }\n        int groups = n;\n        for (List<Integer> here : trainsAt.values())\n            for (int x = 0; x < here.size(); x++)\n                for (int y = x + 1; y < here.size(); y++) {             // every pair of trains at this station\n                    int a = find(here.get(x)), b = find(here.get(y));\n                    if (a == b) continue;\n                    if (size[a] < size[b]) { int tmp = a; a = b; b = tmp; }\n                    parent[b] = a;\n                    size[a] += size[b];\n                    groups--;\n                }\n        int largest = 0;\n        for (int t = 0; t < n; t++) if (parent[t] == t) largest = Math.max(largest, size[t]);\n        System.out.println(groups + \" \" + largest);\n    }\n}\n",
      why: `<p>This builds the obvious graph, an edge for every pair of trains that meet at a station, and the answers are correct. But a station served by k trains contributes k(k − 1)/2 pairs: when all 10⁵ trains stop at one station that is about 5·10⁹ unions, far beyond 2 seconds. Linking every train at a station to one representative gives the same groups with k − 1 links.</p>`,
      testIndex: 12
    },
    {
      id: "w2", label: "Joining stations and measuring groups in stations", defect: "contract",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    private static BufferedReader in;\n    private static StringTokenizer tokens;\n    private static int[] parent, size;\n\n    private static int nextInt() throws IOException {\n        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());\n        return Integer.parseInt(tokens.nextToken());\n    }\n\n    private static int find(int x) {\n        while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; }\n        return x;\n    }\n\n    public static void main(String[] args) throws IOException {\n        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);\n        int n = nextInt();\n        Map<Integer, Integer> index = new HashMap<>();             // station code -> station number\n        List<int[]> trains = new ArrayList<>();\n        for (int t = 0; t < n; t++) {\n            int k = nextInt();\n            int[] stops = new int[k];\n            for (int j = 0; j < k; j++) {\n                int code = nextInt();\n                Integer id = index.get(code);\n                if (id == null) { id = index.size(); index.put(code, id); }\n                stops[j] = id;\n            }\n            trains.add(stops);\n        }\n        int m = index.size();\n        parent = new int[m];\n        size = new int[m];\n        for (int s = 0; s < m; s++) { parent[s] = s; size[s] = 1; }\n        int groups = m;\n        for (int[] stops : trains)\n            for (int j = 1; j < stops.length; j++) {                 // a train joins all of its stations\n                int a = find(stops[0]), b = find(stops[j]);\n                if (a == b) continue;\n                if (size[a] < size[b]) { int tmp = a; a = b; b = tmp; }\n                parent[b] = a;\n                size[a] += size[b];\n                groups--;\n            }\n        int largest = 0;\n        for (int s = 0; s < m; s++) if (parent[s] == s) largest = Math.max(largest, size[s]);\n        System.out.println(groups + \" \" + largest);\n    }\n}\n",
      why: `<p>Joining the stations of each train is a valid model: the station groups correspond one to one with the crew groups, so the first number is right. The second is not, because the sizes count stations. Two trains with three stations each, sharing one, form one group of 2 trains but 5 stations, and this version prints 1 5. The question decides what is counted: here, trains.</p>`,
      testIndex: 6
    },
    {
      id: "w3", label: "Merging without checking the roots", defect: "invariant",
      find: "                if (a == b) continue;                            // already in one group\n",
      replace: "",
      why: `<p>When two trains share a second station, their roots are already equal. Without the check the code "merges" a group with itself: the counter drops again and the size doubles. For two trains that share two stations it prints 0 4 instead of 1 2. The counter must change exactly when two different groups become one.</p>`,
      testIndex: 4
    }
  ],
  variations: [
    `<p><b>Accounts Merge (LeetCode 721):</b> the same model with emails in place of stations: a map from each email to the first account that listed it, and union-find over the accounts.</p>`,
    `<p><b>Number of Operations to Make Network Connected (LeetCode 1319):</b> count the groups with the same counter; the answer is groups − 1 when there are enough spare cables.</p>`,
    `<p><b>Graph search instead of union-find:</b> build lists from each station to its trains and from each train to its stations, then run a BFS from every unvisited train, scanning each station's list once. Also linear, but it stores the whole bipartite graph.</p>`,
    `<p><b>Fewest Changes (RS19):</b> the same trains-and-stations structure with a different question, the number of trains needed between two stations, answered by a BFS over the lines.</p>`
  ],
  explain: `<p>"First I modelled it: each train is a node, and two trains are joined when they share a station, so a crew group is a connected component, and I need the number of components and the largest size in trains. The edges aren't given, and creating one for every pair of trains at a station could be five billion pairs at a busy station. Because linking is transitive, it's enough to link each train to the first train I've seen at each of its stations. I keep a HashMap from station code to that first train, since codes go up to a billion, and union-find over the trains with union by size. The group counter starts at n and drops only when a union joins two different roots; that matters when two trains share two stations. The invariant is that after each train, two trains share a root exactly when a chain of shared stations links them. That's about one near-constant operation per stop, linear overall, and I read with BufferedReader and StringTokenizer. I'd test one train, trains sharing two stations, and a station served by every train."</p>`,
  followups: [
    { q: "Could you do it with a BFS instead of union-find?", a: "Yes. Store each train's stations and each station's trains, then BFS from every unvisited train, marking stations as used once their train list has been scanned. It is also O(n + S), but it keeps the whole bipartite graph in memory, while union-find needs only the map and two arrays." },
    { q: "What if trains could be added later, one at a time, with the counts reported after each?", a: "Union-find already works online: process each new train exactly as in the loop and print the counter and the largest size, keeping a running maximum that is updated after every union." }
  ],
  insight: {
    trigger: "Items belong together when they share any attribute, possibly through a chain, and the links are not listed: they must be derived.",
    technique: "Model the items as nodes; link each item to one representative per shared attribute (a map from attribute to the first item seen) with union-find, counting groups as they merge.",
    invariant: "Two items share a root exactly when a chain of shared attributes links them; the counter changes only when two different roots merge.",
    trap: "Linking every pair at a busy attribute (quadratic), counting the wrong thing (stations instead of trains), and decrementing the counter for a merge inside one group."
  },
  related: ["P0721", "P1319", "RS19", "RS17"]
};
