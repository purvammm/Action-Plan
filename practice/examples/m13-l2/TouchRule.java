import java.util.*;

// Lesson 13.2 · Try it: the same five requests read as half-open [start, end) and as closed [start, end].
public class TouchRule {
    static int maxKept(int[][] requests, boolean halfOpen) {
        int[][] byEnd = requests.clone();
        Arrays.sort(byEnd, Comparator.comparingInt(r -> r[1]));
        int kept = 0;
        long lastEnd = Long.MIN_VALUE;
        for (int[] r : byEnd) {
            boolean fits = halfOpen ? r[0] >= lastEnd : r[0] > lastEnd;
            if (fits) {
                kept++;
                lastEnd = r[1];
            }
        }
        return kept;
    }

    public static void main(String[] args) {
        int[][] requests = {{1, 4}, {3, 5}, {4, 7}, {6, 8}, {7, 9}};
        System.out.println("half-open: " + maxKept(requests, true) + " kept");
        System.out.println("closed:    " + maxKept(requests, false) + " kept");
    }
}
