// Wrong version w4 of P0008: Clamping to the maximum whatever the sign (generated from the reference by tools/run-java.mjs)
class Solution {
    public int myAtoi(String s) {
        int n = s.length(), i = 0;
        while (i < n && s.charAt(i) == ' ') i++;                  // only the space character is skipped
        int sign = 1;
        if (i < n && (s.charAt(i) == '+' || s.charAt(i) == '-')) {
            if (s.charAt(i) == '-') sign = -1;
            i++;                                                  // at most one sign
        }
        int result = 0;
        // Invariant: result is the value of the digits read so far and result <= Integer.MAX_VALUE.
        // Each new digit is tested before the multiplication that could overflow.
        while (i < n && s.charAt(i) >= '0' && s.charAt(i) <= '9') {
            int digit = s.charAt(i) - '0';
            if (result > Integer.MAX_VALUE / 10
                    || (result == Integer.MAX_VALUE / 10 && digit > Integer.MAX_VALUE % 10)) {
                return Integer.MAX_VALUE;                                 // ignores the sign
            }
            result = result * 10 + digit;
            i++;
        }
        return sign * result;                                     // cannot overflow: result <= MAX_VALUE
    }
}
