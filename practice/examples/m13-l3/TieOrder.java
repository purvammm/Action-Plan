import java.util.*;

// Lesson 13.3 · Try it: one list of intervals, read as half-open and as closed.
public class TieOrder {
    static int peak(int[][] intervals, boolean closed) {
        List<int[]> events = new ArrayList<>();
        for (int[] iv : intervals) {
            events.add(new int[]{iv[0], +1});
            events.add(new int[]{closed ? iv[1] + 1 : iv[1], -1});   // closed: still inside at iv[1]
        }
        events.sort(Comparator.<int[]>comparingInt(e -> e[0]).thenComparingInt(e -> e[1]));   // -1 first
        int active = 0, best = 0;
        for (int[] e : events) {
            active += e[1];
            best = Math.max(best, active);
        }
        return best;
    }

    public static void main(String[] args) {
        int[][] intervals = {{1, 4}, {4, 6}, {2, 4}, {6, 9}};
        System.out.println("half-open: " + peak(intervals, false));
        System.out.println("closed:    " + peak(intervals, true));
    }
}
