import java.util.*;

// Lesson 6.1 · Opposite-end pointers on sorted data. Every method needs the input sorted
// (Arrays.sort first if it is not, and only when the answer does not need the original indices).
class OppositeEndPointers {

    // A pair with a target sum: returns the 0-based positions {i, j}, or {-1, -1} if there is none.
    static int[] pairWithSum(int[] sorted, int target) {
        int left = 0, right = sorted.length - 1;
        // Invariant: no pair with an index outside [left, right] adds up to target.
        while (left < right) {
            long sum = (long) sorted[left] + sorted[right];   // long: two large ints can overflow
            if (sum == target) return new int[]{left, right};
            if (sum < target) left++;      // sorted[left] is too small even with the largest partner left
            else right--;                  // sorted[right] is too large even with the smallest partner left
        }
        return new int[]{-1, -1};
    }

    // The best pair when a pair scores width × its shorter side (Container With Most Water).
    static long bestContainer(int[] height) {
        int left = 0, right = height.length - 1;
        long best = 0;
        // Invariant: every pair with an end outside [left, right] scores at most best.
        while (left < right) {
            long area = (long) (right - left) * Math.min(height[left], height[right]);
            best = Math.max(best, area);
            if (height[left] < height[right]) left++;   // a closer partner cannot help the shorter end
            else right--;                               // on a tie, either end may go
        }
        return best;
    }

    // Every distinct pair of values in sorted[from..] with a target sum, each once (the inner loop
    // of 3Sum). Copies of a value are skipped only after the value has been used.
    static List<int[]> distinctPairs(int[] sorted, int from, long target) {
        List<int[]> pairs = new ArrayList<>();
        int left = from, right = sorted.length - 1;
        // Invariant: every pair outside [left, right] is recorded once or cannot add up to target.
        while (left < right) {
            long sum = (long) sorted[left] + sorted[right];
            if (sum < target) left++;
            else if (sum > target) right--;
            else {
                int low = sorted[left], high = sorted[right];
                pairs.add(new int[]{low, high});
                while (left < right && sorted[left] == low) left++;
                while (left < right && sorted[right] == high) right--;
            }
        }
        return pairs;
    }

    // How many index pairs i < j have sorted[i] + sorted[j] <= limit.
    static long countPairsAtMost(int[] sorted, long limit) {
        long count = 0;
        int left = 0, right = sorted.length - 1;
        // Invariant: every pair with an index outside [left, right] has been counted if it fits.
        while (left < right) {
            if ((long) sorted[left] + sorted[right] <= limit) {
                count += right - left;     // sorted[left] fits with every index in (left, right]
                left++;
            } else {
                right--;                   // sorted[right] fits with nobody who is left
            }
        }
        return count;
    }
}
