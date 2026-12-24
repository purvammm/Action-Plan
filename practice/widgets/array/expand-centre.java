// Mirror of the array/expand-centre engine (src/app/widgets/array.js): the longest palindromic
// substring (LeetCode 5), close to the reference solution of P0005: each index is the centre of
// an odd palindrome and the gap after it the centre of an even one; expand grows each while both
// ends match, then returns it. expand's steps record its own variables (left, right); the loop's
// steps record centre, the two palindromes and best.
// Check: node tools/verify-widgets.mjs --only array/expand-centre
class ExpandCentre {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> longestPalindrome(in.str("s")));
    }

    // @code-start
    static String longestPalindrome(String s) {
        String best = "";
        Steps.after("Start with no palindrome", "best", best); // @step
        for (int centre = 0; centre < s.length(); centre++) {
            String odd = expand(s, centre, centre);
            String even = expand(s, centre, centre + 1);
            String longer = odd.length() >= even.length() ? odd : even;
            if (longer.length() <= best.length()) Steps.before("Keep the longest so far", "centre", centre, "odd", odd, "even", even, "best", best); // @step
            if (longer.length() > best.length()) {
                best = longer;
                Steps.after("Keep the longest so far", "centre", centre, "odd", odd, "even", even, "best", best); // @step
            }
        }
        Steps.before("Return the longest palindrome", "best", best); // @step
        return best;
    }

    static String expand(String s, int left, int right) {
        while (left >= 0 && right < s.length() && s.charAt(left) == s.charAt(right)) {
            left--;
            right++;
            Steps.after("Expand while both ends match", "left", left, "right", right); // @step
        }
        Steps.before("Expand while both ends match", "left", left, "right", right, "returns", s.substring(left + 1, right)); // @step
        return s.substring(left + 1, right);
    }
    // @code-end
}
