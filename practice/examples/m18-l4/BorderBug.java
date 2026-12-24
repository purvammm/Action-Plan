// Lesson 18.4, fix the bug: the search is seeded from the top and bottom rows only, so a pocket that
// opens onto the left or right edge is counted as enclosed.
public class BorderBug {
    static final int[][] DIRS = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};

    static int count(String[] map, boolean wholeBorder) {
        int rows = map.length, cols = map[0].length();
        boolean[] seen = new boolean[rows * cols];
        int[] queue = new int[rows * cols];
        int head = 0, tail = 0;
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) {
                boolean border = wholeBorder ? (r == 0 || r == rows - 1 || c == 0 || c == cols - 1) : (r == 0 || r == rows - 1);
                if (border && map[r].charAt(c) == '.') { seen[r * cols + c] = true; queue[tail++] = r * cols + c; }
            }
        while (head < tail) {
            int cell = queue[head++], r = cell / cols, c = cell % cols;
            for (int[] d : DIRS) {
                int nr = r + d[0], nc = c + d[1];
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || map[nr].charAt(nc) != '.') continue;
                if (!seen[nr * cols + nc]) { seen[nr * cols + nc] = true; queue[tail++] = nr * cols + nc; }
            }
        }
        int enclosed = 0;
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                if (map[r].charAt(c) == '.' && !seen[r * cols + c]) enclosed++;
        return enclosed;
    }

    public static void main(String[] args) {
        String[] map = {"######", "..##.#", "#.##.#", "######"};
        System.out.println("buggy: " + count(map, false) + " enclosed, fixed: " + count(map, true) + " enclosed");
    }
}
