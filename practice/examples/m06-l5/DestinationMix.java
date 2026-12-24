import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

// A Rail Saathi ticket window logs the destination of each booking in order (as station
// numbers). How many stretches of consecutive bookings go to exactly k different destinations?
public class DestinationMix {

    // Subarrays with at most k distinct values. Invariant: after shrinking, every subarray that
    // ends at right and starts in [left, right] has at most k distinct values; none that starts
    // before left does. So right contributes right - left + 1.
    static long atMost(int[] codes, int k, boolean show) {
        if (k < 0) return 0;                                    // no subarray has fewer than 0
        Map<Integer, Integer> freq = new HashMap<>();
        int left = 0;
        long count = 0;
        for (int right = 0; right < codes.length; right++) {
            freq.merge(codes[right], 1, Integer::sum);          // expand
            while (freq.size() > k) {                           // shrink until at most k distinct
                int out = codes[left++];
                if (freq.merge(out, -1, Integer::sum) == 0) freq.remove(out);
            }
            count += right - left + 1;                          // every start in [left, right]
            if (show) System.out.printf("  right=%d left=%d adds %d, count %d%n", right, left, right - left + 1, count);
        }
        return count;
    }

    static long exactly(int[] codes, int k) {
        return atMost(codes, k, false) - atMost(codes, k - 1, false);
    }

    static long brute(int[] codes, int k) {
        long count = 0;
        for (int i = 0; i < codes.length; i++) {
            Set<Integer> seen = new HashSet<>();
            for (int j = i; j < codes.length; j++) {
                seen.add(codes[j]);
                if (seen.size() == k) count++;
            }
        }
        return count;
    }

    public static void main(String[] args) {
        int[] codes = {7, 3, 7, 5, 5, 3};
        System.out.println("bookings " + Arrays.toString(codes));
        System.out.println("atMost(2):");
        long two = atMost(codes, 2, true);
        System.out.println("atMost(1):");
        long one = atMost(codes, 1, true);
        System.out.println("exactly 2 = " + two + " - " + one + " = " + (two - one)
                + " (brute force " + brute(codes, 2) + ")");
        System.out.println("exactly 3 = " + exactly(codes, 3) + " (brute force " + brute(codes, 3) + ")");
    }
}
