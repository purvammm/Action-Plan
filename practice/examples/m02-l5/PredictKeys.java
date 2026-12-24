import java.util.*;

// Lesson 2.5 · try-it 1: predict both lines.
public class PredictKeys {
    record Cell(int r, int c) {}

    public static void main(String[] args) {
        Set<Cell> cells = new HashSet<>();
        cells.add(new Cell(2, 3));
        System.out.println(cells.contains(new Cell(2, 3)));
        Set<int[]> arrays = new HashSet<>();
        arrays.add(new int[]{2, 3});
        System.out.println(arrays.contains(new int[]{2, 3}));
    }
}
