import java.util.ArrayList;
import java.util.List;

// Rail Saathi's platform display lists the route letter of each departure, in order. Two
// questions about every stretch of k consecutive departures: does it use k different routes,
// and which stretch has the most express departures (route 'E')?
public class DepartureBoard {

    // Starts of every window of length k whose routes are all different.
    // Invariant: once right >= k - 1, count[] holds the letters of routes[right - k + 1..right]
    // and repeats is the number of letters whose count is at least 2.
    static List<Integer> variedStarts(String routes, int k) {
        List<Integer> starts = new ArrayList<>();
        int[] count = new int[26];
        int repeats = 0;
        for (int right = 0; right < routes.length(); right++) {
            if (++count[routes.charAt(right) - 'A'] == 2) repeats++;          // a letter now appears twice
            if (right >= k && count[routes.charAt(right - k) - 'A']-- == 2) repeats--;   // back to once
            if (right >= k - 1 && repeats == 0) starts.add(right - k + 1);    // record the start
        }
        return starts;
    }

    // The same windows checked the slow way: rebuild the counts for every start, O(k) each.
    static List<Integer> variedStartsSlow(String routes, int k) {
        List<Integer> starts = new ArrayList<>();
        for (int start = 0; start + k <= routes.length(); start++) {
            int[] count = new int[26];
            boolean ok = true;
            for (int i = start; i < start + k; i++) if (++count[routes.charAt(i) - 'A'] > 1) ok = false;
            if (ok) starts.add(start);
        }
        return starts;
    }

    // A running count instead of a running sum: the most 'E' departures in any k in a row.
    static int mostExpress(String routes, int k) {
        int express = 0, best = 0;
        for (int right = 0; right < routes.length(); right++) {
            if (routes.charAt(right) == 'E') express++;                       // enters
            if (right >= k && routes.charAt(right - k) == 'E') express--;     // leaves
            if (right >= k - 1) best = Math.max(best, express);
        }
        return best;
    }

    public static void main(String[] args) {
        String routes = "EBEACDCEAE";
        int k = 3;
        System.out.println("routes " + routes + ", k = " + k);
        for (int start = 0; start + k <= routes.length(); start++)
            System.out.print(routes.substring(start, start + k) + (start + k < routes.length() ? " " : "\n"));
        System.out.println("varied stretches start at " + variedStarts(routes, k)
                + " (slow check: " + variedStartsSlow(routes, k) + ")");
        System.out.println("most express departures in " + k + " in a row: " + mostExpress(routes, k));
        System.out.println("a window longer than the board: " + variedStarts("AB", 3));
    }
}
