import java.util.ArrayList;
import java.util.List;

// Lesson 18.4: boundary-first search. In a station yard (# fence, . open ground), which open squares
// are shut in by fences, so that nobody can walk to them from outside the map? Instead of asking
// every square, search once from every open square on the border; whatever the search cannot reach
// is enclosed. Then label each enclosed region and count its squares.
// Run:  java --source 21 EnclosedYards.java
public class EnclosedYards {
    static final String[] YARD = {
            "..#.......",
            ".###.####.",
            ".#..#.#..#",
            ".###..#..#",
            "......####",
            "##.#......",
            "...#.##..."};
    static final int[][] DIRS = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};

    public static void main(String[] args) {
        int rows = YARD.length, cols = YARD[0].length();
        boolean[] outside = new boolean[rows * cols];
        int[] queue = new int[rows * cols];
        int head = 0, tail = 0, seeds = 0;
        // Seed: every open square on the border (top and bottom rows, left and right columns).
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                if ((r == 0 || r == rows - 1 || c == 0 || c == cols - 1) && YARD[r].charAt(c) == '.') {
                    outside[r * cols + c] = true;
                    queue[tail++] = r * cols + c;
                    seeds++;
                }
        // Invariant: every marked square can be walked to from outside the map.
        while (head < tail) {
            int cell = queue[head++], r = cell / cols, c = cell % cols;
            for (int[] d : DIRS) {
                int nr = r + d[0], nc = c + d[1];
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || YARD[nr].charAt(nc) != '.') continue;
                int next = nr * cols + nc;
                if (!outside[next]) { outside[next] = true; queue[tail++] = next; }
            }
        }
        System.out.println(seeds + " open border squares seed the search; it reaches " + tail + " squares");

        // Label the enclosed regions: open squares the search never reached, grouped by flood fill.
        int[] label = new int[rows * cols];
        List<Integer> sizes = new ArrayList<>();
        int[] stack = new int[rows * cols];
        for (int start = 0; start < rows * cols; start++) {
            if (YARD[start / cols].charAt(start % cols) != '.' || outside[start] || label[start] != 0) continue;
            int id = sizes.size() + 1, top = 0, size = 0;
            label[start] = id;
            stack[top++] = start;
            while (top > 0) {
                int cell = stack[--top], r = cell / cols, c = cell % cols;
                size++;
                for (int[] d : DIRS) {
                    int nr = r + d[0], nc = c + d[1];
                    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || YARD[nr].charAt(nc) != '.') continue;
                    int next = nr * cols + nc;
                    if (label[next] == 0) { label[next] = id; stack[top++] = next; }
                }
            }
            sizes.add(size);
        }
        for (int r = 0; r < rows; r++) {
            StringBuilder sb = new StringBuilder("  ");
            for (int c = 0; c < cols; c++) {
                int id = label[r * cols + c];
                sb.append(id > 0 ? (char) ('a' + id - 1) : YARD[r].charAt(c));
            }
            System.out.println(sb);
        }
        System.out.println("enclosed regions " + sizes + ", " + sizes.stream().mapToInt(Integer::intValue).sum() + " squares in all");
    }
}
