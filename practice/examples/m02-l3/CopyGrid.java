import java.util.Arrays;

// Lesson 2.3 · try-it 3: a "copy" of a seat grid that still shares its rows, and the fix.
public class CopyGrid {
    static int[][] buggyCopy(int[][] grid) {
        int[][] copy = new int[grid.length][];
        for (int r = 0; r < grid.length; r++) copy[r] = grid[r];
        return copy;
    }

    static int[][] fixedCopy(int[][] grid) {
        int[][] copy = new int[grid.length][];
        for (int r = 0; r < grid.length; r++) copy[r] = grid[r].clone();
        return copy;
    }

    public static void main(String[] args) {
        int[][] grid = {{0, 0}, {0, 0}};
        int[][] a = buggyCopy(grid);
        a[1][0] = 1;                                   // book a seat in the copy
        System.out.println("buggy: original " + Arrays.deepToString(grid));
        int[][] fresh = {{0, 0}, {0, 0}};
        int[][] b = fixedCopy(fresh);
        b[1][0] = 1;
        System.out.println("fixed: original " + Arrays.deepToString(fresh));
    }
}
