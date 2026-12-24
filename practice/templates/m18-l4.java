import java.util.ArrayList;
import java.util.List;
import java.util.function.BiPredicate;

// Lesson 18.4 template: grids and reverse thinking. To find every cell that can reach a target set
// (the border, an ocean, an exit), search once FROM the target set with the move rule reversed,
// instead of once from every cell.
class GridReverse {
    static final int[][] DIRS = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};

    // Boundary-first: mark every open cell that is connected to an open border cell.
    // Invariant: a marked cell can be walked to from outside the grid; each cell is queued once.
    static boolean[] fromBorder(char[][] grid, char open) {
        int rows = grid.length, cols = grid[0].length;
        boolean[] seen = new boolean[rows * cols];
        int[] queue = new int[rows * cols];
        int head = 0, tail = 0;
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                if ((r == 0 || r == rows - 1 || c == 0 || c == cols - 1) && grid[r][c] == open) {   // all four sides
                    seen[r * cols + c] = true;
                    queue[tail++] = r * cols + c;
                }
        while (head < tail) {
            int cell = queue[head++], r = cell / cols, c = cell % cols;
            for (int[] d : DIRS) {
                int nr = r + d[0], nc = c + d[1];
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || grid[nr][nc] != open) continue;
                int next = nr * cols + nc;
                if (!seen[next]) { seen[next] = true; queue[tail++] = next; }
            }
        }
        return seen;                                       // open && !seen[id] means enclosed
    }

    // Reverse search with a directional rule. canMove(from, to) is the forward rule between two
    // neighbouring cell ids (for example "water flows from a to b"). Starting from the target cells,
    // the search steps from b back to a whenever canMove(a, b) holds, so it marks exactly the cells
    // that can reach a target by forward moves.
    static boolean[] canReach(int rows, int cols, List<Integer> targets, BiPredicate<Integer, Integer> canMove) {
        boolean[] seen = new boolean[rows * cols];
        int[] queue = new int[rows * cols];
        int head = 0, tail = 0;
        for (int t : targets) if (!seen[t]) { seen[t] = true; queue[tail++] = t; }
        while (head < tail) {
            int b = queue[head++], r = b / cols, c = b % cols;
            for (int[] d : DIRS) {
                int nr = r + d[0], nc = c + d[1];
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
                int a = nr * cols + nc;
                if (!seen[a] && canMove.test(a, b)) { seen[a] = true; queue[tail++] = a; }   // reversed: a -> b
            }
        }
        return seen;
    }

    // Label every region of `land` cells: label[id] = 1, 2, ... and sizes.get(k - 1) = size of region k.
    static int[] labelRegions(char[][] grid, char land, List<Integer> sizes) {
        int rows = grid.length, cols = grid[0].length;
        int[] label = new int[rows * cols], stack = new int[rows * cols];
        for (int start = 0; start < rows * cols; start++) {
            if (grid[start / cols][start % cols] != land || label[start] != 0) continue;
            int id = sizes.size() + 1, top = 0, size = 0;
            label[start] = id;
            stack[top++] = start;
            while (top > 0) {
                int cell = stack[--top], r = cell / cols, c = cell % cols;
                size++;
                for (int[] d : DIRS) {
                    int nr = r + d[0], nc = c + d[1];
                    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || grid[nr][nc] != land) continue;
                    int next = nr * cols + nc;
                    if (label[next] == 0) { label[next] = id; stack[top++] = next; }
                }
            }
            sizes.add(size);
        }
        return label;
    }

    // The distinct regions around a cell (for "flip one cell" questions): at most four labels.
    static List<Integer> regionsAround(int[] label, int rows, int cols, int cell) {
        List<Integer> out = new ArrayList<>(4);
        int r = cell / cols, c = cell % cols;
        for (int[] d : DIRS) {
            int nr = r + d[0], nc = c + d[1];
            if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
            int id = label[nr * cols + nc];
            if (id != 0 && !out.contains(id)) out.add(id);
        }
        return out;
    }
}
