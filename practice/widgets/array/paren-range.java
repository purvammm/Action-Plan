// Mirror of the array/paren-range engine (src/app/widgets/array.js): is a string of '(', ')' and
// '*' valid when every star may be '(', ')' or nothing (LeetCode 678)? As in the reference
// solution of P0678: [lo, hi] is the range of open-bracket counts that the choices so far can
// reach; hi < 0 means too many ')', and lo is kept at 0 or more.
// Check: node tools/verify-widgets.mjs --only array/paren-range
class ParenRange {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> checkValidString(in.str("s")));
    }

    // @code-start
    static boolean checkValidString(String s) {
        int lo = 0, hi = 0;
        Steps.after("Start with no open brackets", "lo", lo, "hi", hi); // @step
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '(') {
                lo++;
                hi++;
            } else if (c == ')') {
                lo--;
                hi--;
            } else {
                lo--;
                hi++;
            }
            if (hi < 0) {
                Steps.before("Update the range of open counts", "i", i, "c", c, "lo", lo, "hi", hi); // @step
                return false;
            }
            lo = Math.max(lo, 0);
            Steps.after("Update the range of open counts", "i", i, "c", c, "lo", lo, "hi", hi); // @step
        }
        Steps.before("Check that 0 open is reachable", "lo", lo, "hi", hi); // @step
        return lo == 0;
    }
    // @code-end
}
