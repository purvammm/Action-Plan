import java.util.*;

class Brute {
    // Give every land cell its own label, then let each land cell take the smallest label of its
    // land neighbours until nothing changes. Each island ends with one label: count the labels.
    // O((rows * cols)^2) time in the worst case, and it never changes the grid.
    public int numIslands(char[][] grid) {
        int rows = grid.length, cols = grid[0].length;
        int[][] label = new int[rows][cols];
        for (int r = 0; r < rows; r++) for (int c = 0; c < cols; c++) label[r][c] = r * cols + c;
        boolean changed = true;
        while (changed) {
            changed = false;
            for (int r = 0; r < rows; r++) for (int c = 0; c < cols; c++) {
                if (grid[r][c] != '1') continue;
                if (r > 0 && grid[r - 1][c] == '1' && label[r - 1][c] < label[r][c]) { label[r][c] = label[r - 1][c]; changed = true; }
                if (r + 1 < rows && grid[r + 1][c] == '1' && label[r + 1][c] < label[r][c]) { label[r][c] = label[r + 1][c]; changed = true; }
                if (c > 0 && grid[r][c - 1] == '1' && label[r][c - 1] < label[r][c]) { label[r][c] = label[r][c - 1]; changed = true; }
                if (c + 1 < cols && grid[r][c + 1] == '1' && label[r][c + 1] < label[r][c]) { label[r][c] = label[r][c + 1]; changed = true; }
            }
        }
        Set<Integer> labels = new HashSet<>();
        for (int r = 0; r < rows; r++) for (int c = 0; c < cols; c++) if (grid[r][c] == '1') labels.add(label[r][c]);
        return labels.size();
    }
}
