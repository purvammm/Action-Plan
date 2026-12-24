import java.util.*;

// Lesson 13.1 · Try it: two sorted lists of disjoint closed intervals, and the pointer that moves.
public class WrongPointer {
    static List<String> intersect(int[][] a, int[][] b, boolean byStart) {
        List<String> out = new ArrayList<>();
        int i = 0, j = 0;
        while (i < a.length && j < b.length) {
            int lo = Math.max(a[i][0], b[j][0]);
            int hi = Math.min(a[i][1], b[j][1]);
            if (lo <= hi) out.add("[" + lo + ", " + hi + "]");
            if (byStart) {
                if (a[i][0] < b[j][0]) i++; else j++;              // the bug: moves the one that starts first
            } else {
                if (a[i][1] < b[j][1]) i++; else j++;              // the fix: moves the one that ends first
            }
        }
        return out;
    }

    public static void main(String[] args) {
        int[][] a = {{1, 10}};
        int[][] b = {{2, 3}, {5, 6}};
        System.out.println("buggy: " + intersect(a, b, true));
        System.out.println("fixed: " + intersect(a, b, false));
    }
}
