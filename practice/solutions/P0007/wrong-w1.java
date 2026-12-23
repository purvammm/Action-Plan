// Wrong version w1 of P0007: Checking for overflow after it happened (generated from the reference by tools/run-java.mjs)
class Solution {
    public int reverse(int x) {
        int rev = 0;
        // Invariant: rev holds the digits already removed from x, in reverse order, with x's
        // sign, and rev always fits in an int because we check before multiplying by 10.
        while (x != 0) {
            int digit = x % 10;                      // same sign as x: -123 % 10 == -3
            x /= 10;                                 // drops the last digit, rounding towards zero
            rev = rev * 10 + digit;                  // may already have wrapped around
            if (rev > Integer.MAX_VALUE || rev < Integer.MIN_VALUE) return 0;   // never true for an int
        }
        return rev;
    }
}
