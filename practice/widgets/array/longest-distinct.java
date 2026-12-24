// Mirror of the array/longest-distinct engine (src/app/widgets/array.js): the longest substring
// without a repeated character, expanding right and then shrinking from the left (LeetCode 3).
// Check: node tools/verify-widgets.mjs --only array/longest-distinct
class LongestDistinct {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> lengthOfLongestSubstring(in.str("s")));
    }

    // @code-start
    static int lengthOfLongestSubstring(String s) {
        int[] count = new int[128];
        int left = 0, best = 0;
        Steps.after("Set up the window", "left", left, "best", best, "count", Steps.nonZero(count)); // @step
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            count[c]++;
            Steps.after("Expand the window", "right", right, "c", c, "left", left, "best", best, "count", Steps.nonZero(count)); // @step
            while (count[c] > 1) {
                count[s.charAt(left)]--;
                left++;
                Steps.after("Shrink from the left", "right", right, "c", c, "left", left, "best", best, "count", Steps.nonZero(count)); // @step
            }
            best = Math.max(best, right - left + 1);
            Steps.after("Record the length", "right", right, "c", c, "left", left, "best", best, "count", Steps.nonZero(count)); // @step
        }
        Steps.before("Return the answer", "left", left, "best", best); // @step
        return best;
    }
    // @code-end
}
