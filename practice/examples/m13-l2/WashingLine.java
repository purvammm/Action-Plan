import java.util.*;
import java.util.function.ToIntFunction;

// Lesson 13.2 · The coach-washing line at the Wadi Bunder depot takes one rake at a time. Each
// request [start, end) holds the line from minute start up to, but not including, minute end, so
// a rake may start exactly when the previous one finishes. Keep as many requests as possible.
public class WashingLine {
    static String show(List<int[]> rows) {
        StringBuilder sb = new StringBuilder();
        for (int[] r : rows) sb.append(sb.isEmpty() ? "" : " ").append("[").append(r[0]).append(", ").append(r[1]).append(")");
        return sb.toString();
    }

    // Keep the requests greedily in the order of the given key: take each one that is compatible
    // with everything kept so far. Only the key "earliest end" is guaranteed to be optimal.
    static List<int[]> greedy(int[][] requests, ToIntFunction<int[]> key) {
        int[][] order = requests.clone();
        Arrays.sort(order, Comparator.comparingInt(key));
        List<int[]> kept = new ArrayList<>();
        for (int[] r : order) {
            boolean fits = true;
            for (int[] k : kept) if (r[0] < k[1] && k[0] < r[1]) { fits = false; break; }
            if (fits) kept.add(r);
        }
        kept.sort(Comparator.comparingInt(r -> r[0]));
        return kept;
    }

    // The template: sorted by end, one comparison per request with the end of the last kept one.
    static int maxKept(int[][] requests) {
        int[][] byEnd = requests.clone();
        Arrays.sort(byEnd, Comparator.comparingInt(r -> r[1]));
        int kept = 0, lastEnd = Integer.MIN_VALUE;
        // Invariant: no choice among the requests seen so far keeps more than kept, and none that
        // keeps that many ends earlier than lastEnd.
        for (int[] r : byEnd) {
            if (r[0] >= lastEnd) {                     // touching is fine for half-open requests
                kept++;
                lastEnd = r[1];
            }
        }
        return kept;
    }

    // Every subset, for checking: O(2^n · n^2), fine for n = 5.
    static int bruteForce(int[][] requests) {
        int n = requests.length, best = 0;
        for (int mask = 0; mask < (1 << n); mask++) {
            boolean ok = true;
            for (int i = 0; i < n && ok; i++)
                for (int j = i + 1; j < n && ok; j++)
                    if ((mask >> i & 1) == 1 && (mask >> j & 1) == 1
                            && requests[i][0] < requests[j][1] && requests[j][0] < requests[i][1]) ok = false;
            if (ok) best = Math.max(best, Integer.bitCount(mask));
        }
        return best;
    }

    public static void main(String[] args) {
        int[][] requests = {{0, 60}, {5, 15}, {13, 18}, {16, 26}, {30, 40}};
        System.out.println("requests: " + show(Arrays.asList(requests)));
        List<int[]> byEnd = greedy(requests, r -> r[1]);
        List<int[]> byStart = greedy(requests, r -> r[0]);
        List<int[]> shortest = greedy(requests, r -> r[1] - r[0]);
        System.out.println("earliest end   keeps " + byEnd.size() + ": " + show(byEnd));
        System.out.println("earliest start keeps " + byStart.size() + ": " + show(byStart));
        System.out.println("shortest first keeps " + shortest.size() + ": " + show(shortest));
        System.out.println("template maxKept: " + maxKept(requests) + ", brute force: " + bruteForce(requests)
                + ", so the fewest refusals is " + (requests.length - maxKept(requests)));
    }
}
