import java.util.ArrayDeque;
import java.util.Random;

// Lesson 11.5: the longest stretch of consecutive days in which a train's worst and best average
// delays differ by at most `limit` minutes (LeetCode 1438's idea). A variable window [left, right]
// keeps two monotonic deques of indices: maxQ with falling values (front = the window's maximum) and
// minQ with rising values (front = the window's minimum).
public class SteadyStretch {
    static int longest(int[] delay, int limit, boolean show) {
        ArrayDeque<Integer> maxQ = new ArrayDeque<>(), minQ = new ArrayDeque<>();
        int left = 0, best = 0;
        for (int right = 0; right < delay.length; right++) {
            while (!maxQ.isEmpty() && delay[maxQ.peekLast()] <= delay[right]) maxQ.pollLast();
            maxQ.offerLast(right);
            while (!minQ.isEmpty() && delay[minQ.peekLast()] >= delay[right]) minQ.pollLast();
            minQ.offerLast(right);
            // Invariant after this loop: delay[left..right] is the longest valid window ending at right.
            while (delay[maxQ.peekFirst()] - delay[minQ.peekFirst()] > limit) {
                if (maxQ.peekFirst() == left) maxQ.pollFirst();   // the day leaving was the maximum
                if (minQ.peekFirst() == left) minQ.pollFirst();   // or the minimum
                left++;
            }
            best = Math.max(best, right - left + 1);
            if (show) System.out.printf("  right %2d (delay %2d): window %2d..%-2d max %2d min %2d  best %d%n",
                    right, delay[right], left, right, delay[maxQ.peekFirst()], delay[minQ.peekFirst()], best);
        }
        return best;
    }

    static int slowLongest(int[] delay, int limit) {
        int best = 0;
        for (int l = 0; l < delay.length; l++) {
            int max = delay[l], min = delay[l];
            for (int r = l; r < delay.length; r++) {
                max = Math.max(max, delay[r]);
                min = Math.min(min, delay[r]);
                if (max - min > limit) break;
                best = Math.max(best, r - l + 1);
            }
        }
        return best;
    }

    public static void main(String[] args) {
        int[] delay = {4, 9, 7, 6, 8, 12, 3, 5, 6, 4, 2, 7};
        System.out.println("Average delay per day, limit 4 minutes:");
        int best = longest(delay, 4, true);
        System.out.println("longest steady stretch: " + best + " days (slow check: " + slowLongest(delay, 4) + ")");

        Random rnd = new Random(8);
        int wrong = 0;
        for (int t = 0; t < 1000; t++) {
            int[] a = new int[1 + rnd.nextInt(12)];
            for (int i = 0; i < a.length; i++) a[i] = rnd.nextInt(10);
            int limit = rnd.nextInt(5);
            if (longest(a, limit, false) != slowLongest(a, limit)) wrong++;
        }
        System.out.println("differences from the slow version on 1000 random inputs: " + wrong);
    }
}
