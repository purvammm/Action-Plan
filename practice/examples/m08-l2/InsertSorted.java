import java.util.*;

public class InsertSorted {
    // Keep a list of booking times sorted by inserting at the position binarySearch reports.
    static void insertBuggy(List<Integer> times, int t) {
        int r = Collections.binarySearch(times, t);
        if (r < 0) times.add(-r, t);            // the line under test
        else times.add(r, t);
    }

    static void insertFixed(List<Integer> times, int t) {
        int r = Collections.binarySearch(times, t);
        if (r < 0) times.add(-r - 1, t);        // insertion point = -(r + 1)
        else times.add(r, t);
    }

    public static void main(String[] args) {
        List<Integer> buggy = new ArrayList<>(List.of(330, 410, 525, 600));
        List<Integer> fixed = new ArrayList<>(buggy);
        insertBuggy(buggy, 450);
        insertFixed(fixed, 450);
        System.out.println("buggy: " + buggy);
        System.out.println("fixed: " + fixed);
    }
}
