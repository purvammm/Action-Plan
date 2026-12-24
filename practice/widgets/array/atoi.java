// Mirror of the array/atoi engine (src/app/widgets/array.js): string to integer (LeetCode 8), as
// in the reference solution of P0008: skip spaces, read at most one sign, then read digits,
// testing for overflow before result * 10 + digit could pass Integer.MAX_VALUE, and clamp.
// Check: node tools/verify-widgets.mjs --only array/atoi
class Atoi {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> myAtoi(in.str("s")));
    }

    // @code-start
    static int myAtoi(String s) {
        int n = s.length(), i = 0;
        Steps.after("Start at index 0", "i", i); // @step
        while (i < n && s.charAt(i) == ' ') {
            i++;
        }
        Steps.before("Skip the leading spaces", "i", i); // @step
        int sign = 1;
        if (i < n && (s.charAt(i) == '+' || s.charAt(i) == '-')) {
            if (s.charAt(i) == '-') {
                sign = -1;
            }
            i++;
        }
        Steps.before("Read at most one sign", "i", i, "sign", sign); // @step
        int result = 0;
        while (i < n && s.charAt(i) >= '0' && s.charAt(i) <= '9') {
            int digit = s.charAt(i) - '0';
            if (result > Integer.MAX_VALUE / 10
                    || (result == Integer.MAX_VALUE / 10 && digit > Integer.MAX_VALUE % 10)) {
                Steps.before("Check for overflow, then add the digit", "i", i, "sign", sign, "digit", digit, "result", result); // @step
                return sign == 1 ? Integer.MAX_VALUE : Integer.MIN_VALUE;
            }
            result = result * 10 + digit;
            i++;
            Steps.after("Check for overflow, then add the digit", "i", i, "sign", sign, "digit", digit, "result", result); // @step
        }
        Steps.before("Return sign * result", "i", i, "sign", sign, "result", result); // @step
        return sign * result;
    }
    // @code-end
}
