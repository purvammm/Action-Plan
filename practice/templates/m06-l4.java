// Lesson 6.4 · Variable windows. The window [left, right] grows on the right one step at a time;
// left only moves forwards. Valid must be monotone: shrinking a valid window keeps it valid
// (longest) or growing a valid window keeps it valid (shortest).
class VariableWindows {

    // LONGEST valid window. Example: the longest run with at most k zeros (Max Consecutive Ones III).
    static int longestWithAtMostKZeros(int[] nums, int k) {
        int left = 0, zeros = 0, best = 0;
        for (int right = 0; right < nums.length; right++) {
            if (nums[right] == 0) zeros++;                    // expand: nums[right] enters
            // Invariant after this loop: nums[left..right] is valid (zeros <= k), and left is the
            // smallest start that makes a window ending at right valid.
            while (zeros > k) {                               // shrink until valid
                if (nums[left] == 0) zeros--;
                left++;
            }
            best = Math.max(best, right - left + 1);          // record: the longest valid window ending at right
        }
        return best;
    }

    // SHORTEST valid window. Example: the shortest run with at least k copies of target.
    static int shortestWithAtLeastK(int[] nums, int target, int k) {
        int left = 0, count = 0, best = Integer.MAX_VALUE;    // MAX_VALUE: nothing valid yet
        for (int right = 0; right < nums.length; right++) {
            if (nums[right] == target) count++;               // expand
            // Invariant: every start before left has had its shortest valid window recorded.
            while (count >= k) {                              // valid: record, then try a shorter one
                best = Math.min(best, right - left + 1);
                if (nums[left] == target) count--;
                left++;
            }
        }
        return best == Integer.MAX_VALUE ? 0 : best;          // map "none" to what the contract asks
    }

    // LONGEST window with no repeated character, for any char (the state is a count per char).
    static int longestWithoutRepeats(String s) {
        int[] count = new int[Character.MAX_VALUE + 1];       // 65 536 ints; int[128] for ASCII only
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            count[c]++;
            while (count[c] > 1) count[s.charAt(left++)]--;   // only c can be repeated: shrink until it is not
            best = Math.max(best, right - left + 1);
        }
        return best;
    }
}
