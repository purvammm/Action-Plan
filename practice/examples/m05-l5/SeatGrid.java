import java.util.ArrayList;
import java.util.List;

public class SeatGrid {
    static final int[] DR = {-1, 0, 1, 0};              // up, right, down, left
    static final int[] DC = {0, 1, 0, -1};

    public static void main(String[] args) {
        // A chair-car coach as a grid: 3 rows of 4 seats, numbered row by row from 0.
        int rows = 3, cols = 4;
        int[][] seat = new int[rows][cols];
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) seat[r][c] = r * cols + c;     // the flat id

        int id = 7;
        System.out.println("id 7 is row " + id / cols + ", column " + id % cols);   // divide by the number of columns
        System.out.println("row 2, column 1 has id " + (2 * cols + 1));

        // The 4 neighbours of a cell, with a bounds check instead of special cases.
        for (int[] cell : new int[][]{{0, 0}, {1, 1}}) {
            List<Integer> near = new ArrayList<>();
            for (int d = 0; d < 4; d++) {
                int nr = cell[0] + DR[d], nc = cell[1] + DC[d];
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) near.add(seat[nr][nc]);
            }
            System.out.println("neighbours of (" + cell[0] + ", " + cell[1] + "): " + near);
        }

        // Diagonals: r - c is constant along one direction, r + c along the other.
        List<Integer> same = new ArrayList<>(), anti = new ArrayList<>();
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) {
                if (r - c == -1) same.add(seat[r][c]);
                if (r + c == 3) anti.add(seat[r][c]);
            }
        System.out.println("r - c == -1: " + same + ", r + c == 3: " + anti);
    }
}
