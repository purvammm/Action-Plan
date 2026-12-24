import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

// change[i] is the net change in passengers at station i of a Rail Saathi run: boarding minus
// alighting, so it can be negative. Two questions, each answered three ways.
public class NetLoad {

    // Q1 with a window: shrink while the sum is above k, count when it equals k. Wrong here.
    static int countWindow(int[] a, int k) {
        int left = 0, sum = 0, count = 0;
        for (int right = 0; right < a.length; right++) {
            sum += a[right];
            while (left <= right && sum > k) sum -= a[left++];
            if (sum == k && left <= right) count++;
        }
        return count;
    }

    // Q1 with prefix sums: before index j, seen holds how often each earlier prefix sum occurred.
    static int countPrefix(int[] a, int k) {
        Map<Long, Integer> seen = new HashMap<>();
        seen.put(0L, 1);
        long sum = 0;
        int count = 0;
        for (int x : a) {
            sum += x;
            count += seen.getOrDefault(sum - k, 0);     // earlier prefixes equal to sum - k
            seen.merge(sum, 1, Integer::sum);
        }
        return count;
    }

    // Q2 with a window: record and shrink while the sum is at least k. Wrong here.
    static int shortestWindow(int[] a, int k) {
        int left = 0, sum = 0, best = Integer.MAX_VALUE;
        for (int right = 0; right < a.length; right++) {
            sum += a[right];
            while (left <= right && sum >= k) {
                best = Math.min(best, right - left + 1);
                sum -= a[left++];
            }
        }
        return best == Integer.MAX_VALUE ? -1 : best;
    }

    // Q2 with prefix sums and a monotonic deque of start indices (LeetCode 862's method).
    // Invariant: the deque holds indices i < j with prefix[i] strictly increasing from front to back.
    static int shortestDeque(int[] a, int k) {
        long[] prefix = new long[a.length + 1];
        for (int i = 0; i < a.length; i++) prefix[i + 1] = prefix[i] + a[i];
        ArrayDeque<Integer> starts = new ArrayDeque<>();
        int best = Integer.MAX_VALUE;
        for (int j = 0; j <= a.length; j++) {
            while (!starts.isEmpty() && prefix[j] - prefix[starts.peekFirst()] >= k)
                best = Math.min(best, j - starts.pollFirst());   // later ends can only be longer
            while (!starts.isEmpty() && prefix[starts.peekLast()] >= prefix[j])
                starts.pollLast();                               // j is later and no larger: better start
            starts.offerLast(j);
        }
        return best == Integer.MAX_VALUE ? -1 : best;
    }

    static int countBrute(int[] a, int k) {
        int count = 0;
        for (int i = 0; i < a.length; i++) {
            long sum = 0;
            for (int j = i; j < a.length; j++) if ((sum += a[j]) == k) count++;
        }
        return count;
    }

    static int shortestBrute(int[] a, int k) {
        int best = -1;
        for (int i = 0; i < a.length; i++) {
            long sum = 0;
            for (int j = i; j < a.length; j++)
                if ((sum += a[j]) >= k && (best == -1 || j - i + 1 < best)) best = j - i + 1;
        }
        return best;
    }

    public static void main(String[] args) {
        int[] change = {4, -3, 2, 3, -5, 4, 1, -2};
        System.out.println("change = " + Arrays.toString(change));
        System.out.println("stretches with net change exactly 3: window " + countWindow(change, 3)
                + ", prefix map " + countPrefix(change, 3) + ", brute force " + countBrute(change, 3));
        System.out.println("shortest stretch with net change at least 5: window " + shortestWindow(change, 5)
                + ", deque " + shortestDeque(change, 5) + ", brute force " + shortestBrute(change, 5));
    }
}
