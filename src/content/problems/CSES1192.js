export default {
  id: "CSES1192",
  source: "CSES 1192",
  site: "cses",
  num: 1192,
  title: "Counting Rooms",
  url: "https://cses.fi/problemset/task/1192",
  difficulty: "Easy",
  tier: 1,
  minutes: 20,
  patterns: ["graph-traversal", "io"],
  module: "m18",
  seenInGuide: true,

  contract: `<p><b>Input:</b> the first line holds n and m, the height and the width of a map; then come n lines of m characters each, where <code>.</code> is a floor square and <code>#</code> a wall. <b>Output:</b> one integer, the number of rooms. A room is a group of floor squares in which you can walk from any square to any other by steps left, right, up or down onto floor squares. The program is a <code>public class Main</code> that reads standard input and writes standard output, as on the CSES judge.</p>`,
  clarify: [
    { q: "Do diagonal squares connect?", a: "No. You walk only left, right, up and down, so floor squares that touch at a corner belong to different rooms unless a path joins them." },
    { q: "Which number is the height?", a: "The first, n, is the number of map lines; m is the length of each line. Square test maps hide a mix-up, so the visible tests include a 2 × 3 map." },
    { q: "Is the map surrounded by walls?", a: "Not necessarily. The map ends at its edges, so a room can touch the border, and a map can be a single floor square." },
    { q: "How large can it be?", a: "Up to 1000 × 1000 = 10⁶ squares, all of them floor, so one room can have 10⁶ squares." },
    { q: "Is Scanner fast enough?", a: "Here, yes: the input has only n + 2 tokens, and Scanner's cost is mostly per token, not per character. The real danger on this map size is a recursive flood fill, which can be 10⁶ calls deep." }
  ],
  constraints: `<p>1 ≤ n, m ≤ 1000</p>`,
  target: `<p>Up to 10⁶ squares within the CSES limit of 1 s, including the start-up of the JVM. O(n·m) is required and also enough, with a small constant: read each line once, handle each square a constant number of times, and avoid both one object per square and recursion 10⁶ calls deep.</p>`,
  handExample: {
    input: "3 4\n.#..\n.##.\n#..#",
    answer: "3",
    accept: ["3", "three"],
    explain: `<p>The two squares in column 0 of rows 0 and 1 form one room. The top-right three squares, (0, 2), (0, 3) and (1, 3), form a second. The two floor squares in the middle of the bottom row form a third: (2, 2) touches (1, 3) only at a corner, and the squares above them are walls.</p>`
  },
  six: {
    contract: "Read n, m and n lines of . and #; print the number of groups of floor squares joined by left, right, up and down steps.",
    constraints: "n, m ≤ 1000: 10⁶ squares in 1 s with JVM start-up, so O(n·m), an explicit stack and arrays, not recursion.",
    example: "3 4 / .#.. / .##. / #..# → 3.",
    brute: "Label every floor square with its own number and let neighbours take the smaller label until nothing changes: O((n·m)²) in the worst case.",
    bottleneck: "Labels spread one square per sweep. A flood fill from one floor square covers its whole room at once, and marking the squares stops the scan from starting there again.",
    invariant: "Every square on the stack is floor of the current room and already marked, so each square is pushed once and an int array of n·m entries is enough. It breaks with recursion 10⁶ calls deep, and with the dimensions read the wrong way round."
  },
  hints: {
    h1: `<p>This is Number of Islands with different characters. What changes when the map has 10⁶ squares and the program has to read it from standard input in Java?</p>`,
    h2: `<p>Scan the map; at every unmarked floor square, count a new room and mark its whole room with a flood fill. A recursive fill would be 10⁶ calls deep on an all-floor map. What can replace the call stack, and how can you store a square without creating an object for it?</p>`,
    idea: `<p>Read the lines with <code>BufferedReader</code> into a <code>char[][]</code>. Keep one <code>int[] stack</code> of size n·m and store a square as <code>r * m + c</code>. For each <code>.</code> found by the scan: count it, mark it <code>#</code>, push it, and while the stack is not empty pop a square and mark and push each of its four floor neighbours. Print the count.</p>`
  },
  steps: [
    { label: "Read the map quickly", html: `<p><code>BufferedReader.readLine()</code> for the first line, split into n and m, then one <code>readLine().toCharArray()</code> per map line. That is 1001 calls for the largest map. The first number is the height: the number of lines to read.</p>` },
    { label: "Scan for unmarked floor", html: `<p>Visit every square in order. A <code>#</code> is either a wall or floor already marked; a <code>.</code> starts a new room.</p>` },
    { label: "Flood the room with an explicit stack", html: `<p>Mark the square <code>#</code>, push it onto an <code>int[]</code> stack as <code>r * m + c</code>, and repeat: pop, then mark and push every floor neighbour. Marking on push means a square enters the stack once, so n·m slots always suffice. The <code>int</code> encoding avoids creating 10⁶ <code>int[2]</code> objects.</p>` },
    { label: "Print once", html: `<p>One <code>System.out.println(rooms)</code> at the end. With a single number to print, output speed does not matter here.</p>` }
  ],
  correctness: `<p><b>One fill marks exactly one room.</b> Invariant of the inner loop: every square on the stack is floor of the current room and already marked, and every floor neighbour of a square already popped is marked. <i>Initialisation:</i> only the start square, marked. <i>Maintenance:</i> the unmarked floor neighbours of a popped square are in the same room; they are marked and pushed, and marked squares are never pushed again. <i>Termination:</i> when the stack is empty, every marked square of this fill has been popped, so no unmarked floor square is next to one. Every square of the room is joined to the start by a path of floor steps, so, following the path, all of them were marked, and only neighbours of room squares were ever marked.</p>
<p><b>The scan counts each room once.</b> When the scan meets a <code>.</code>, its room has no marked square, because earlier fills marked whole rooms and nothing else. So it is a new room; its fill marks all of it, so no other square of it starts a count. Every room has a square the scan reaches, so the count is the number of rooms.</p>`,
  complexity: `<p><b>Time:</b> reading is O(n·m) characters. The scan visits n·m squares; each floor square is pushed and popped once and checks four neighbours. Total O(n·m), a few million simple steps for 10⁶ squares, which is small next to the JVM's start-up time.</p>
<p><b>Space:</b> the map as <code>char[n][m]</code>, 2 bytes per square (about 2 MB), and the <code>int[]</code> stack of n·m entries (4 MB). An <code>ArrayDeque&lt;int[]&gt;</code> works too, but each entry is a separate object of about 24 bytes.</p>
<p><b>Recursion:</b> a recursive fill on the all-floor map goes 10⁶ calls deep. In a measurement with JDK 21, a fill with a loop over a direction array overflowed a 1 MB thread stack after about 9800 calls; the course's runner gives <code>Main</code> a 64 MB stack (<code>-Xss64m</code>), and there it finishes but misses the 1 s limit on the open map (wrong version w1). On a judge without a large stack it would crash instead.</p>`,
  wrong: [
    {
      id: "w1", label: "A recursive flood fill", defect: "too-slow",
      code: "import java.io.*;\n\npublic class Main {\n    static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};\n    static char[][] map;\n    static int n, m;\n\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        String[] size = in.readLine().trim().split(\" \");\n        n = Integer.parseInt(size[0]);\n        m = Integer.parseInt(size[1]);\n        map = new char[n][];\n        for (int r = 0; r < n; r++) map[r] = in.readLine().toCharArray();\n        int rooms = 0;\n        for (int r = 0; r < n; r++)\n            for (int c = 0; c < m; c++)\n                if (map[r][c] == '.') { rooms++; fill(r, c); }\n        System.out.println(rooms);\n    }\n\n    static void fill(int r, int c) {                       // one nested call per floor square\n        map[r][c] = '#';\n        for (int[] d : DIRS) {\n            int nr = r + d[0], nc = c + d[1];\n            if (nr >= 0 && nr < n && nc >= 0 && nc < m && map[nr][nc] == '.') fill(nr, nc);\n        }\n    }\n}\n",
      why: `<p>The method is the right one, and on small maps it is the shortest code. But on the all-floor 1000 × 1000 map the first fill goes down one column, up the next and so on, without ever returning, so the recursion is 10⁶ calls deep. With Java's default thread stack it throws <code>StackOverflowError</code> after about ten thousand calls; with the runner's 64 MB stack it survives but runs past the 1 s limit. The explicit <code>int[]</code> stack does the same work on the heap in a fraction of the time.</p>`,
      testIndex: 11
    },
    {
      id: "w2", label: "Reading the height and width the wrong way round", defect: "contract",
      find: "int n = Integer.parseInt(size[0]), m = Integer.parseInt(size[1]);   // height, then width",
      replace: "int m = Integer.parseInt(size[0]), n = Integer.parseInt(size[1]);   // width first: a mix-up",
      why: `<p>On a square map the two numbers are equal and the mix-up is invisible. On the 2 × 3 map the program tries to read 3 lines, and the third <code>readLine()</code> returns <code>null</code> at the end of the input, so <code>toCharArray()</code> throws a <code>NullPointerException</code>. The statement says the first number is the height, the number of lines.</p>`,
      testIndex: 4
    },
    {
      id: "w3", label: "Scanner.nextLine() right after nextInt()", defect: "io",
      code: "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner in = new Scanner(System.in);\n        int n = in.nextInt(), m = in.nextInt();\n        char[][] map = new char[n][];\n        for (int r = 0; r < n; r++) map[r] = in.nextLine().toCharArray();   // the first call returns the rest of line 1\n        int[] stack = new int[n * m];\n        int rooms = 0;\n        for (int r = 0; r < n; r++) {\n            for (int c = 0; c < m; c++) {\n                if (map[r][c] != '.') continue;\n                rooms++;\n                map[r][c] = '#';\n                int top = 0;\n                stack[top++] = r * m + c;\n                while (top > 0) {\n                    int cell = stack[--top], cr = cell / m, cc = cell % m;\n                    if (cr > 0 && map[cr - 1][cc] == '.') { map[cr - 1][cc] = '#'; stack[top++] = cell - m; }\n                    if (cr + 1 < n && map[cr + 1][cc] == '.') { map[cr + 1][cc] = '#'; stack[top++] = cell + m; }\n                    if (cc > 0 && map[cr][cc - 1] == '.') { map[cr][cc - 1] = '#'; stack[top++] = cell - 1; }\n                    if (cc + 1 < m && map[cr][cc + 1] == '.') { map[cr][cc + 1] = '#'; stack[top++] = cell + 1; }\n                }\n            }\n        }\n        System.out.println(rooms);\n    }\n}\n",
      why: `<p><code>nextInt()</code> reads the number and stops before the line break, so the first <code>nextLine()</code> returns what is left of line 1: an empty string. Every row is then shifted by one, the last map line is never read, and row 0 has length 0, so even the 1 × 1 map throws <code>ArrayIndexOutOfBoundsException</code>. Use <code>next()</code> for each map line (a line has no spaces), call <code>nextLine()</code> once to skip the rest of line 1, or read lines with <code>BufferedReader</code> throughout.</p>`,
      testIndex: 2
    }
  ],
  variations: [
    `<p><b>Number of Islands (LeetCode 200):</b> the same count with <code>'1'</code> and <code>'0'</code> on at most 300 × 300 cells, called as a method, so input reading and deep recursion matter less.</p>`,
    `<p><b>Labyrinth (CSES 1193):</b> on the same kind of map, find a shortest path from A to B and print it: breadth-first search with a parent direction for every square.</p>`,
    `<p><b>Max Area of Island (LeetCode 695):</b> count the squares each fill marks and keep the largest; here that would be the size of the biggest room.</p>`,
    `<p><b>Union-find over squares (M19):</b> join each floor square with its floor neighbours to the right and below; the number of rooms is the number of distinct roots. It needs no stack at all, and the course's brute force for this problem uses it.</p>`
  ],
  explain: `<p>"This is a connected-components count on a grid: every room is a group of floor squares joined by steps left, right, up and down. I scan the map, and every time I find an unmarked floor square I count a new room and flood it. The map can be a thousand by a thousand, all floor, so two Java details matter. First, the flood: a recursive fill would be a million calls deep, which overflows a normal stack and is slow even with a big one, so I use an explicit int array as a stack and encode a square as r times m plus c, which avoids a million small objects. I mark a square when I push it, so each square is pushed once and an array of n times m slots is always enough. Second, input: I read the lines with BufferedReader. The first number is the height, the number of lines. It's O(n times m) time, and about six megabytes for the map and the stack. I'd test a single wall, a single floor square, a non-square map, corner-touching squares and the all-floor map."</p>`,
  followups: [
    { q: "Why not just make the stack bigger with -Xss or a Thread?", a: "Locally you can run the fill on new Thread(null, task, \"fill\", 1 << 28), and some judges allow it, but the depth stays 10⁶ frames and the run is slower than an explicit stack; on a judge with the default stack it crashes. An explicit stack makes the memory use visible and independent of JVM settings." },
    { q: "What if the map were given one square at a time, and you had to report the number of rooms after each new floor square?", a: "Union-find: each new floor square starts a room (count + 1) and is joined with its floor neighbours, and every join of two different sets lowers the count by one. That is nearly O(1) per square instead of a new scan each time." }
  ],
  insight: {
    trigger: "Count connected regions on a large character map read from standard input.",
    technique: "Scan plus flood fill with an explicit int[] stack, squares encoded as r * m + c, marked when pushed; BufferedReader for the lines.",
    invariant: "Every square on the stack is floor of the current room and already marked, so each square is pushed once.",
    trap: "Recursion 10⁶ calls deep, mixing up height and width, and Scanner.nextLine() right after nextInt()."
  },
  related: ["P0200", "CSES1193", "P0695", "P0733"]
};
