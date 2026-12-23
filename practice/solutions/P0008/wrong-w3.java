// Wrong version w3 of P0008: Reading the sign without checking the end (generated from the reference by tools/run-java.mjs)
class Solution {
    public int myAtoi(String s) {
        int n = s.length(), i = 0;
        while (i < n && s.charAt(i) == ' ') i++;                  // only the space character is skipped
        int sign = 1;
        if (s.charAt(i) == '+' || s.charAt(i) == '-') {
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
                return sign == 1 ? Integer.MAX_VALUE : Integer.MIN_VALUE;   // out of range: clamp
            }
            result = result * 10 + digit;
            i++;
        }
        return sign * result;                                     // cannot overflow: result <= MAX_VALUE
    }
}
