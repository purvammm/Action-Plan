class Solution {
    public int reverse(int x) {
        int rev = 0;
        // Invariant: rev holds the digits already removed from x, in reverse order, with x's
        // sign, and rev always fits in an int because we check before multiplying by 10.
        while (x != 0) {
            int digit = x % 10;                      // same sign as x: -123 % 10 == -3
            x /= 10;                                 // drops the last digit, rounding towards zero
            Trace.row("digit", digit, "x after x / 10", x, "rev before", rev, "rev * 10 would overflow", rev > Integer.MAX_VALUE / 10 || rev < Integer.MIN_VALUE / 10); // @trace
            if (rev > Integer.MAX_VALUE / 10 || rev < Integer.MIN_VALUE / 10) return 0;
            rev = rev * 10 + digit;                  // safe: the last digit added is at most 2 in size
        }
        return rev;
    }
}
