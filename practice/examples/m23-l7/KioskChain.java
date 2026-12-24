import java.util.*;

// Rail Saathi opens kiosks along a line of n stations; profit[i] is a station's daily profit and may
// be negative. The kiosks share one supply van, so two consecutive open kiosks may be at most k
// stations apart. Open at least one kiosk and maximise the total profit.
// best[i] = profit[i] + max(0, best[i - k], ..., best[i - 1]): the best chain whose last kiosk is i.
public class KioskChain {
    static long slow(int[] p, int k, long[] work) {              // scan the whole window for every i: O(n * k)
        int n = p.length;
        long[] best = new long[n];
        long answer = Long.MIN_VALUE;
        for (int i = 0; i < n; i++) {
            long prev = 0;                                       // 0: start a new chain at i
            for (int j = Math.max(0, i - k); j < i; j++) { prev = Math.max(prev, best[j]); work[0]++; }
            best[i] = p[i] + prev;
            answer = Math.max(answer, best[i]);
        }
        return answer;
    }

    static long fast(int[] p, int k, long[] work) {              // a deque keeps the window's maximum: O(n)
        int n = p.length;
        long[] best = new long[n];
        long answer = Long.MIN_VALUE;
        ArrayDeque<Integer> window = new ArrayDeque<>();         // indices in [i - k, i - 1], best values decreasing
        for (int i = 0; i < n; i++) {
            while (!window.isEmpty() && window.peekFirst() < i - k) { window.pollFirst(); work[0]++; }
            best[i] = p[i] + Math.max(0, window.isEmpty() ? 0 : best[window.peekFirst()]);
            while (!window.isEmpty() && best[window.peekLast()] <= best[i]) { window.pollLast(); work[0]++; }
            window.addLast(i);
            work[0]++;
            answer = Math.max(answer, best[i]);
        }
        return answer;
    }

    public static void main(String[] args) {
        int[] small = {3, -5, 4, -2, 6};
        long[] w1 = new long[1], w2 = new long[1];
        System.out.println("small line, k = 2: slow " + slow(small, 2, w1) + ", fast " + fast(small, 2, w2));
        Random rnd = new Random(24);
        int n = 100_000, k = 1_000;
        int[] p = new int[n];
        for (int i = 0; i < n; i++) p[i] = rnd.nextInt(2001) - 1000;
        w1[0] = 0; w2[0] = 0;
        long a = slow(p, k, w1), b = fast(p, k, w2);
        System.out.println("n = 100000, k = 1000: slow " + a + ", fast " + b + ", same: " + (a == b));
        System.out.println("window reads " + w1[0] + " against deque operations " + w2[0]);
    }
}
