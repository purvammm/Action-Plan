// Wrong version w2 of P0007: A loop that only runs for positive numbers (generated from the reference by tools/run-java.mjs)
class Solution {
    public int reverse(int x) {
        int rev = 0;
        // Invariant: rev holds the digits already removed from x, in reverse order, with x's
        // sign, and rev always fits in an int because we check before multiplying by 10.
        while (x > 0) {                              // a negative x never enters the loop
            int digit = x % 10;                      // same sign as x: -123 % 10 == -3
            x /= 10;                                 // drops the last digit, rounding towards zero
            if (rev > Integer.MAX_VALUE / 10 || rev < Integer.MIN_VALUE / 10) return 0;
            rev = rev * 10 + digit;                  // safe: the last digit added is at most 2 in size
        }
        return rev;
    }
}
