import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Random;

// Lab M6 · What breaks when values can be negative?
// Run it with:   java --source 21 NegativeWindow.java [seed] [trials]     (defaults: 6 and 1000)
// It runs the sliding window of Minimum Size Subarray Sum (LeetCode 209) on small random arrays
// that contain negative values, which the problem's contract forbids, compares it with a brute
// force, and prints the first input where they disagree. Then it runs a prefix-sum method that
// does not depend on the signs (the deque of LeetCode 862) on the same inputs.
// Every method returns the length of the shortest subarray with sum >= target, or 0 if none.
public class NegativeWindow {

    // The window from lesson 6.4. You may paste your own minSubArrayLen body here instead.
    static int window(int target, int[] nums) {
        int left = 0, sum = 0, best = Integer.MAX_VALUE;
        for (int right = 0; right < nums.length; right++) {
            sum += nums[right];
            while (sum >= target) {
                best = Math.min(best, right - left + 1);
                sum -= nums[left++];
            }
        }
        return best == Integer.MAX_VALUE ? 0 : best;
    }

    // Prefix sums with a deque of start indices whose prefix sums increase (lesson 6.6).
    static int deque(int target, int[] nums) {
        long[] prefix = new long[nums.length + 1];
        for (int i = 0; i < nums.length; i++) prefix[i + 1] = prefix[i] + nums[i];
        ArrayDeque<Integer> starts = new ArrayDeque<>();
        int best = Integer.MAX_VALUE;
        for (int j = 0; j <= nums.length; j++) {
            while (!starts.isEmpty() && prefix[j] - prefix[starts.peekFirst()] >= target)
                best = Math.min(best, j - starts.pollFirst());
            while (!starts.isEmpty() && prefix[starts.peekLast()] >= prefix[j])
                starts.pollLast();
            starts.offerLast(j);
        }
        return best == Integer.MAX_VALUE ? 0 : best;
    }

    // Every start, every end: slow, but correct by construction, O(n^2).
    static int brute(int target, int[] nums) {
        int best = 0;
        for (int i = 0; i < nums.length; i++) {
            long sum = 0;
            for (int j = i; j < nums.length; j++) {
                sum += nums[j];
                if (sum >= target && (best == 0 || j - i + 1 < best)) best = j - i + 1;
            }
        }
        return best;
    }

    public static void main(String[] args) {
        long seed = args.length > 0 ? Long.parseLong(args[0]) : 6;
        int trials = args.length > 1 ? Integer.parseInt(args[1]) : 1000;
        Random rnd = new Random(seed);
        int windowWrong = 0, dequeWrong = 0;
        String first = null;
        for (int t = 1; t <= trials; t++) {
            int[] nums = new int[1 + rnd.nextInt(6)];
            for (int i = 0; i < nums.length; i++) nums[i] = rnd.nextInt(9) - 3;      // -3 to 5
            int target = 1 + rnd.nextInt(6);
            int b = brute(target, nums), w = window(target, nums), d = deque(target, nums);
            if (w != b) {
                windowWrong++;
                if (first == null) first = "trial " + t + ": target = " + target + ", nums = "
                        + Arrays.toString(nums) + ", window " + w + ", brute force " + b;
            }
            if (d != b) dequeWrong++;
        }
        System.out.println("Window against brute force on " + trials + " random inputs with values -3..5 (seed " + seed + ")");
        System.out.println(first == null ? "No mismatch found." : "First mismatch, " + first);
        System.out.println("window wrong on " + windowWrong + " of " + trials + " inputs; prefix-sum deque wrong on " + dequeWrong);
    }
}
