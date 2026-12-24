import java.util.*;
import java.util.function.Predicate;

// Lesson 6.3 · Fixed-size windows. One loop: the element at right enters, the element at
// right - k leaves, and from right = k - 1 on the window is full and can be checked.
class FixedWindows {

    // Largest sum of k consecutive values (1 <= k <= nums.length).
    static long maxWindowSum(int[] nums, int k) {
        long sum = 0, best = Long.MIN_VALUE;
        // Invariant: after step right, sum = nums[max(0, right - k + 1)] + ... + nums[right].
        for (int right = 0; right < nums.length; right++) {
            sum += nums[right];                          // nums[right] enters
            if (right >= k) sum -= nums[right - k];      // nums[right - k] leaves
            if (right >= k - 1) best = Math.max(best, sum);
        }
        return best;
    }

    // Starts of every window of length k (lower-case letters) whose counts pass a check,
    // for example Arrays.equals(count, need) for an anagram of a pattern.
    static List<Integer> startsWhere(String s, int k, Predicate<int[]> check) {
        List<Integer> starts = new ArrayList<>();
        int[] count = new int[26];
        // Invariant: once right >= k - 1, count[] holds exactly the letters of s[right - k + 1..right].
        for (int right = 0; right < s.length(); right++) {
            count[s.charAt(right) - 'a']++;                          // s[right] enters
            if (right >= k) count[s.charAt(right - k) - 'a']--;      // s[right - k] leaves
            if (right >= k - 1 && check.test(count)) starts.add(right - k + 1);   // the start, not right
        }
        return starts;                                               // k > s.length(): no window, empty
    }

    // The same window with an O(1) summary instead of an O(26) check: windows with no repeated letter.
    static List<Integer> distinctWindowStarts(String s, int k) {
        List<Integer> starts = new ArrayList<>();
        int[] count = new int[26];
        int repeats = 0;                                 // letters whose count is at least 2
        for (int right = 0; right < s.length(); right++) {
            if (++count[s.charAt(right) - 'a'] == 2) repeats++;
            if (right >= k && count[s.charAt(right - k) - 'a']-- == 2) repeats--;
            if (right >= k - 1 && repeats == 0) starts.add(right - k + 1);
        }
        return starts;
    }
}
