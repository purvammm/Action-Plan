export default {
  id: "CSES1668",
  source: "CSES 1668",
  site: "cses",
  num: 1668,
  title: "Building Teams",
  url: "https://cses.fi/problemset/task/1668",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["graph-traversal", "io"],
  module: "m18",

  contract: `<p><b>Input:</b> the first line holds n and m, the number of pupils (numbered 1 to n) and of friendships; then come m lines, each with two pupils a and b who are friends. A friendship joins two different pupils, and no pair appears twice. <b>Output:</b> n numbers, each 1 or 2, giving every pupil's team, such that no two friends are in the same team. Any valid split is accepted, and team sizes do not matter. If no split exists, print <code>IMPOSSIBLE</code>. The program is a <code>public class Main</code> reading standard input, as on the CSES judge.</p>`,
  clarify: [
    { q: "Do team sizes matter?", a: "No. Only friends must be apart. A pupil without friends can go into either team." },
    { q: "Which split should I print?", a: "Any valid one: the course checker verifies every friendship. Its performance tests compare a hash of the output instead, so for them it expects the usual choice: in each separate group of friends, the lowest-numbered pupil goes into team 1." },
    { q: "Is the whole class one group?", a: "Not necessarily. The friendships can form several separate groups, and some pupils may have no friends at all; each group is split on its own." },
    { q: "Is a friendship listed in both directions?", a: "No, once, as a b in either order, but it holds both ways, so store it in both pupils' lists." },
    { q: "Is Scanner fast enough?", a: "Scanner splits tokens with regular expressions and is several times slower than BufferedReader with StringTokenizer. With 4·10⁵ numbers it can still fit in 1 s, but it is the first thing to change when a Java solution is close to the limit." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · 1 ≤ m ≤ 2·10⁵ · 1 ≤ a, b ≤ n · a ≠ b · at most one friendship per pair</p>`,
  target: `<p>n + m is up to 3·10⁵, to be handled within 1 s including the start-up of the JVM. That calls for O(n + m) with adjacency lists, input read with <code>BufferedReader</code> and output written once with a <code>StringBuilder</code>. Scanning the whole friendship list for every pupil instead costs O(n·m) = 2·10¹⁰.</p>`,
  handExample: {
    input: "6 5\n1 4\n4 2\n2 5\n5 3\n3 6",
    answer: "1 1 1 2 2 2",
    accept: ["1 1 1 2 2 2", "2 2 2 1 1 1"],
    explain: `<p>The friendships form one chain, 1 – 4 – 2 – 5 – 3 – 6, so the teams must alternate along it: pupils 1, 2 and 3 in one team and 4, 5 and 6 in the other. Printed in pupil order that is 1 1 1 2 2 2. Swapping the two teams is just as valid.</p>`
  },
  six: {
    contract: "Print a team, 1 or 2, for every pupil so that no friends share a team, or IMPOSSIBLE; any valid split is accepted.",
    constraints: "n ≤ 10⁵ and m ≤ 2·10⁵ in 1 s: O(n + m) BFS colouring over adjacency lists, fast input, one output write.",
    example: "4 3 / 1 2 / 2 3 / 3 4 → 1 2 1 2; three pupils who are all friends → IMPOSSIBLE.",
    brute: "Try all 2ⁿ splits; or colour pupils while scanning the whole friendship list for each one: O(n·m) = 2·10¹⁰.",
    bottleneck: "Nothing needs trying: one pupil's team forces every friend's team. And with adjacency lists each friendship is looked at twice in total, instead of once for every pupil.",
    invariant: "Every placed pupil is in the other team from the pupil who placed them, and every friendship of a polled pupil joins the two teams. It breaks if only pupil 1's group is coloured, if friendships are stored one way, or if a friend already in the same team goes unnoticed."
  },
  hints: {
    h1: `<p>Draw the class as a graph: pupils are vertices and friendships are edges. Put pupil 1 in team 1. Where must each of their friends go, and their friends' friends?</p>`,
    h2: `<p>Colour each group with a BFS: a friend without a team gets the other team, and a friend who is already in the <i>same</i> team proves that no split exists. Which pupils does a search from pupil 1 never reach, and how do you make sure they get a team too?</p>`,
    idea: `<p>Adjacency lists filled in both directions. For s = 1 to n, if <code>team[s] == 0</code>, set it to 1 and run a BFS: a friend f without a team gets <code>3 − team[p]</code> and is queued; if <code>team[f] == team[p]</code>, print IMPOSSIBLE and stop. Finally print all the teams from one <code>StringBuilder</code>.</p>`
  },
  steps: [
    { label: "Read the input quickly", html: `<p>A <code>BufferedReader</code>: the first line gives n and m, then each friendship line is split with a <code>StringTokenizer</code>. That is m + 1 <code>readLine</code> calls and no regular expressions.</p>` },
    { label: "Store each friendship twice", html: `<p>For a line a b, add b to a's list <i>and</i> a to b's list. The lists are a <code>List&lt;List&lt;Integer&gt;&gt;</code> of n + 1 entries, so pupils can keep their numbers 1 to n.</p>` },
    { label: "Colour every group", html: `<p>Loop over s = 1 to n and start a BFS at every pupil who has no team yet, putting them in team 1. Because the loop goes in pupil order, each group's lowest-numbered pupil lands in team 1.</p>` },
    { label: "Force the friends' teams and check", html: `<p>For each friend f of the polled pupil p: if f has no team, give them <code>3 − team[p]</code>, the other team, and queue them; if f is already in p's team, two friends are forced together, so print IMPOSSIBLE and return.</p>` },
    { label: "Print once", html: `<p>Append the n teams with spaces between them to one <code>StringBuilder</code> and print it with a single call.</p>` }
  ],
  correctness: `<p><b>IMPOSSIBLE is only printed when no split exists.</b> Within one BFS, teams alternate along the edges of the search tree, so a pupil is in the start pupil's team exactly when their tree path from the start has even length. The program stops on a friendship p–f whose two pupils are in the same team, so their tree paths have lengths of the same parity; together with the friendship p–f they form a closed walk of odd length, which contains a cycle of odd length. Going round an odd cycle, the teams would have to alternate an odd number of times and end where they started, which is impossible.</p>
<p><b>Otherwise the printed split is valid.</b> Every pupil gets a team, because the outer loop starts a search in every group, and a team never changes once set. Every friendship p–f is examined when p is polled: either f had no team and got the other one, or f had a team and the check found it different. So every friendship joins team 1 to team 2.</p>`,
  complexity: `<p><b>Time:</b> reading 2m + 2 numbers; creating n + 1 lists; appending every friendship twice; each pupil is queued once and their list read once. O(n + m), about 3·10⁵ list entries at the maximum. The output is one string of about 2n characters, written once.</p>
<p><b>Space:</b> O(n + m). The lists hold 4·10⁵ boxed <code>Integer</code>s, most of them separate 16-byte objects because Java caches only −128 to 127, which is far inside the 512 MB limit; an <code>int[]</code> adjacency would use less.</p>
<p><b>Java details:</b> a recursive DFS on the chain of 10⁵ pupils goes 10⁵ calls deep. A similar recursive search overflowed a 1 MB thread stack at about 9500 calls in a measurement with JDK 21; the course runner's 64 MB stack (<code>-Xss64m</code>) lets it finish, but a judge with the default stack would not. Printing each team with its own <code>System.out.print</code> means 10⁵ calls through the synchronised <code>PrintStream</code>; one <code>StringBuilder</code> is one write.</p>`,
  wrong: [
    {
      id: "w1", label: "Colouring only pupil 1's group", defect: "edge-case",
      find: "        for (int s = 1; s <= n; s++) {",
      replace: "        for (int s = 1; s <= 1; s++) {",
      why: `<p>A search from pupil 1 places only pupil 1's group. Everyone else keeps team 0, which is not a team, so with pupil 1 friendless and pupils 2 and 3 friends, the output is <code>1 0 0</code>. The loop over every pupil without a team is what covers a class in several groups.</p>`,
      testIndex: 4
    },
    {
      id: "w2", label: "No check for friends in the same team", defect: "invariant",
      find: "                    } else if (team[f] == team[p]) {\n                        System.out.println(\"IMPOSSIBLE\"); // two friends forced together: an odd cycle\n                        return;\n                    }",
      replace: "                    }",
      why: `<p>Placing friends in the other team is only half of the invariant; the other half is that every friendship ends up across the two teams, and that needs a check whenever a friend already has a team. Without it the program prints a split for every class, even for three pupils who are all friends, where it prints <code>1 2 2</code> although pupils 2 and 3 are friends.</p>`,
      testIndex: 2
    },
    {
      id: "w3", label: "Storing a friendship in one direction", defect: "contract",
      find: "            friends.get(a).add(b);                        // a friendship goes both ways\n            friends.get(b).add(a);",
      replace: "            friends.get(a).add(b);                        // stored one way only",
      why: `<p>A friendship holds both ways, but the input lists it once, in either order. With the line <code>2 1</code>, pupil 1's list stays empty, so pupil 1 goes to team 1 alone; then pupil 2 starts a new group, also in team 1, and finds friend 1 in the same team: the program prints IMPOSSIBLE for a class of two that is easy to split.</p>`,
      testIndex: 5
    },
    {
      id: "w4", label: "Scanning every friendship for every pupil", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        int n = Integer.parseInt(st.nextToken()), m = Integer.parseInt(st.nextToken());\n        int[] a = new int[m], b = new int[m];\n        for (int i = 0; i < m; i++) {\n            st = new StringTokenizer(in.readLine());\n            a[i] = Integer.parseInt(st.nextToken());\n            b[i] = Integer.parseInt(st.nextToken());\n        }\n        int[] team = new int[n + 1];\n        ArrayDeque<Integer> queue = new ArrayDeque<>();\n        for (int s = 1; s <= n; s++) {\n            if (team[s] != 0) continue;\n            team[s] = 1;\n            queue.add(s);\n            while (!queue.isEmpty()) {\n                int p = queue.poll();\n                for (int i = 0; i < m; i++) {                     // every friendship, for every pupil\n                    int f = a[i] == p ? b[i] : b[i] == p ? a[i] : 0;\n                    if (f == 0) continue;\n                    if (team[f] == 0) { team[f] = 3 - team[p]; queue.add(f); }\n                    else if (team[f] == team[p]) { System.out.println(\"IMPOSSIBLE\"); return; }\n                }\n            }\n        }\n        StringBuilder out = new StringBuilder();\n        for (int p = 1; p <= n; p++) out.append(team[p]).append(p < n ? ' ' : '\\n');\n        System.out.print(out);\n    }\n}\n",
      why: `<p>The colouring logic is right, but without adjacency lists every polled pupil reads all m friendships to find their own: 10⁵ pupils × 2·10⁵ friendships = 2·10¹⁰ checks on the largest test, against 4·10⁵ list entries with adjacency lists.</p>`,
      testIndex: 13
    }
  ],
  variations: [
    `<p><b>Is Graph Bipartite? (LeetCode 785):</b> the same colouring as a method that only answers yes or no, on at most 100 vertices given as adjacency lists.</p>`,
    `<p><b>Possible Bipartition (LeetCode 886):</b> "dislike" pairs instead of friendships; build the lists from the pairs and colour.</p>`,
    `<p><b>Union-find with parity (M19):</b> keep for each pupil the parity of their path to the root of their set. A friendship whose two pupils are already in one set with the same parity makes the split impossible. This handles friendships that arrive one at a time.</p>`,
    `<p><b>Round Trip (CSES 1669):</b> find and print a cycle in an undirected graph, using the same search with a parent for every vertex.</p>`
  ],
  explain: `<p>"I'd model the class as a graph, pupils as vertices and friendships as edges, and the question is whether it can be two-coloured. Nothing is a real choice: if I put a pupil in team one, all their friends are forced into team two, and so on. So I build adjacency lists, adding every friendship in both directions, and loop over the pupils in order; each pupil without a team starts a new group in team one, and a BFS gives each friend without a team the other team. If I ever find a friend already in the same team, those two are on an odd cycle, so I print IMPOSSIBLE. The outer loop matters because the class can be in several separate groups. The invariant is that every placed pupil is in the other team from whoever placed them, and every friendship of a polled pupil goes across. On the Java side, I read with BufferedReader and StringTokenizer, avoid recursion because a chain of a hundred thousand pupils would make it that deep, and print everything with one StringBuilder. It's O(n plus m) time and space. I'd test a friendless pupil, a friendship written backwards, three pupils who are all friends, and an odd ring in the second group."</p>`,
  followups: [
    { q: "When it is impossible, how would you show why?", a: "Print an odd cycle. Keep each pupil's BFS parent; on the conflicting friendship p–f, walk p and f up through their parents until the paths meet. The two paths plus the friendship form a cycle of odd length." },
    { q: "What if friendships arrive one at a time, and after each you must say whether a split still exists?", a: "Recolouring after every friendship would cost O(n + m) each time. Union-find with parity answers each new friendship in nearly O(1): join the two sets with the right parity, or report the conflict if both pupils are already in one set with the same parity." }
  ],
  insight: {
    trigger: "Split people or items into two groups so that given pairs are separated, with a large judge-style input.",
    technique: "BFS two-colouring from every uncoloured vertex over adjacency lists; BufferedReader in, one StringBuilder out.",
    invariant: "Every coloured vertex has the other colour from the vertex that reached it; a neighbour with the same colour means an odd cycle.",
    trap: "Colouring only from pupil 1, storing friendships one way, missing the same-team check, and scanning all friendships for every pupil."
  },
  related: ["P0785", "P0886", "CSES1192", "P1971"]
};
