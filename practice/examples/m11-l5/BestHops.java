import java.util.ArrayDeque;
import java.util.Arrays;

// Lesson 11.5, a preview of DP optimisations (M23): a Rail Saathi tourist pass gives points for every
// station where you stop (negative points are fees). You start at station 0, must finish at station
// n - 1, and one hop moves at most k stations forward. best[i] = points[i] + max(best[i - k .. i - 1]).
// The plain DP scans the last k values for every i, O(n·k); a monotonic deque of indices with falling
// best values gives each window maximum in O(1) amortised, O(n) in total.
public class BestHops {
    static long work;                                  // comparisons (plain) or deque operations (deque)

    static long[] plain(int[] points, int k) {
        int n = points.length;
        long[] best = new long[n];
        best[0] = points[0];
        for (int i = 1; i < n; i++) {
            long bestBefore = Long.MIN_VALUE;
            for (int j = Math.max(0, i - k); j < i; j++) {
                bestBefore = Math.max(bestBefore, best[j]);
                work++;
            }
            best[i] = points[i] + bestBefore;
        }
        return best;
    }

    // Invariant: before computing best[i], the deque holds, in increasing index order, the indices j in
    // [i - k, i - 1] whose best[j] is greater than every later best value up to i - 1.
    static long[] withDeque(int[] points, int k) {
        int n = points.length;
        long[] best = new long[n];
        best[0] = points[0];
        ArrayDeque<Integer> dq = new ArrayDeque<>();
        dq.offerLast(0);
        work++;
        for (int i = 1; i < n; i++) {
            if (dq.peekFirst() < i - k) { dq.pollFirst(); work++; }      // out of reach: more than k back
            best[i] = points[i] + best[dq.peekFirst()];
            while (!dq.isEmpty() && best[dq.peekLast()] <= best[i]) { dq.pollLast(); work++; }
            dq.offerLast(i);
            work++;
        }
        return best;
    }

    public static void main(String[] args) {
        int[] points = {5, -3, -8, 4, -2, -6, 7, -1, 3};
        int k = 3;
        work = 0;
        long[] a = plain(points, k);
        long plainWork = work;
        work = 0;
        long[] b = withDeque(points, k);
        System.out.println("points " + Arrays.toString(points) + ", k = " + k);
        System.out.println("best   " + Arrays.toString(b));
        System.out.println("answer " + b[points.length - 1] + ", same as the plain DP: " + Arrays.equals(a, b));
        System.out.println("plain DP: " + plainWork + " comparisons; deque: " + work + " deque operations");

        int n = 100_000;
        int[] big = new int[n];
        for (int i = 0; i < n; i++) big[i] = (i * 37) % 101 - 50;
        work = 0;
        long[] c = plain(big, 1000);
        plainWork = work;
        work = 0;
        long[] d = withDeque(big, 1000);
        System.out.println("n = 100000, k = 1000: plain " + plainWork + " comparisons, deque " + work + " operations, same answer: " + (c[n - 1] == d[n - 1]));
    }
}
