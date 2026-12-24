import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

// Lesson 18.2: depth-first search for connected pieces.
//   1. A Rail Saathi yard map: T is track, . is ground. Each group of track squares joined by shared
//      sides is one section; label the sections and count their squares, recursively and with an
//      explicit int[] stack (squares stored as r * cols + c).
//   2. A station network: label every station with the number of its connected piece.
// Run:  java --source 21 YardSections.java
public class YardSections {
    static final String[] YARD = {
            "TTT..TT.",
            "..T...T.",
            "..T.TTT.",
            "T......T",
            "TT..T..T"};
    static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};   // down, up, right, left
    static int rows, cols;
    static int[][] label;                                             // 0 = not visited yet

    // Recursive flood fill: mark on entry, then try the four neighbours. Returns the squares filled.
    static int fill(char[][] map, int r, int c, int id) {
        label[r][c] = id;                                             // mark first, before any neighbour
        int size = 1;
        for (int[] d : DIRS) {
            int nr = r + d[0], nc = c + d[1];
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && map[nr][nc] == 'T' && label[nr][nc] == 0)
                size += fill(map, nr, nc, id);
        }
        return size;
    }

    // The same fill with an explicit stack on the heap. Invariant: every square on the stack is
    // track of this section and already labelled, so each square is pushed exactly once.
    static int fillIterative(char[][] map, int r, int c, int id, int[] stack) {
        int top = 0, size = 0;
        label[r][c] = id;
        stack[top++] = r * cols + c;
        while (top > 0) {
            int cell = stack[--top], cr = cell / cols, cc = cell % cols;
            size++;
            for (int[] d : DIRS) {
                int nr = cr + d[0], nc = cc + d[1];
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && map[nr][nc] == 'T' && label[nr][nc] == 0) {
                    label[nr][nc] = id;                               // mark when pushed
                    stack[top++] = nr * cols + nc;
                }
            }
        }
        return size;
    }

    static List<Integer> sections(char[][] map, boolean iterative) {
        label = new int[rows][cols];
        int[] stack = new int[rows * cols];
        List<Integer> sizes = new ArrayList<>();
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                if (map[r][c] == 'T' && label[r][c] == 0) {           // unvisited track: a new section
                    int id = sizes.size() + 1;
                    sizes.add(iterative ? fillIterative(map, r, c, id, stack) : fill(map, r, c, id));
                }
        return sizes;
    }

    // Station network: comp[v] = the number of v's piece; a new piece starts at each unvisited station.
    static List<List<Integer>> adj;
    static int[] comp;
    static List<String> order = new ArrayList<>();
    static final String[] NAME = {"Mumbai", "Thane", "Kalyan", "Pune", "Lonavala", "Nagpur", "Wardha", "Madgaon"};

    static void dfs(int u, int id) {
        comp[u] = id;
        order.add(NAME[u]);
        for (int v : adj.get(u)) if (comp[v] == -1) dfs(v, id);
    }

    public static void main(String[] args) {
        rows = YARD.length;
        cols = YARD[0].length();
        char[][] map = new char[rows][];
        for (int r = 0; r < rows; r++) map[r] = YARD[r].toCharArray();
        System.out.println("recursive:  sections " + sections(map, false));
        System.out.println("iterative:  sections " + sections(map, true));
        for (int r = 0; r < rows; r++) {
            StringBuilder sb = new StringBuilder("  ");
            for (int c = 0; c < cols; c++) sb.append(label[r][c] == 0 ? '.' : (char) ('a' + label[r][c] - 1));
            System.out.println(sb);
        }
        int[][] lines = {{0, 1}, {1, 2}, {2, 0}, {3, 4}, {5, 6}};
        adj = new ArrayList<>();
        for (int v = 0; v < NAME.length; v++) adj.add(new ArrayList<>());
        for (int[] e : lines) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        comp = new int[NAME.length];
        Arrays.fill(comp, -1);
        int pieces = 0;
        for (int s = 0; s < NAME.length; s++) if (comp[s] == -1) dfs(s, pieces++);
        System.out.println("stations: " + pieces + " pieces, comp = " + Arrays.toString(comp));
        System.out.println("visit order: " + order);
        System.out.println("Kalyan and Thane in one piece? " + (comp[2] == comp[1]) + "; Pune and Nagpur? " + (comp[3] == comp[5]));
    }
}
