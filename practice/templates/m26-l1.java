// Lesson 26.1 · Bit-manipulation problems. An int is 32 independent columns: count them, cancel
// them with XOR, split by the lowest bit where two values differ, or rebuild arithmetic from them.
class BitProblemTemplates {
    // Every value appears k times except one, which appears once (k >= 2).
    // Invariant: after the inner loop, count == number of values with bit b set; the k-tuples add
    // a multiple of k, so count % k is bit b of the single value. O(32 n) time, O(1) space.
    static int singleOfK(int[] nums, int k) {
        int result = 0;
        for (int b = 0; b < 32; b++) {
            int count = 0;
            for (int x : nums) count += (x >>> b) & 1;   // >>> so that bit 31 is read as 0 or 1
            if (count % k != 0) result |= 1 << b;        // bit 31 set gives a negative result, as it should
        }
        return result;
    }

    // Every value appears twice except a and b. xor == a ^ b != 0, and low is a column where a and
    // b differ; equal values share every bit, so each group holds one single plus whole pairs.
    static int[] twoSingles(int[] nums) {
        int xor = 0;
        for (int x : nums) xor ^= x;
        int low = xor & -xor;                            // what varies: any set bit of xor works
        int a = 0;
        for (int x : nums) if ((x & low) != 0) a ^= x;   // test with != 0, never == 1
        return new int[]{a, xor ^ a};
    }

    // bits[i] = number of set bits of i, for 0..n. i & (i - 1) is i without its lowest set bit,
    // a smaller number already filled in. O(n).
    static int[] countBits(int n) {
        int[] bits = new int[n + 1];
        for (int i = 1; i <= n; i++) bits[i] = bits[i & (i - 1)] + 1;
        return bits;
    }

    // a + b with bit operations. Invariant: a + b (mod 2^32) never changes; the carry gains at least
    // one trailing zero per round, so the loop ends within 32 rounds, negatives included.
    static int add(int a, int b) {
        while (b != 0) {
            int carry = (a & b) << 1;                    // positions where both have a 1 carry left
            a ^= b;                                      // the sum without carries
            b = carry;
        }
        return a;
    }

    // AND of every number in [left, right]: the common binary prefix of left and right.
    // Each step clears right's lowest set bit; at most 31 steps.
    static int rangeAnd(int left, int right) {
        while (right > left) right &= right - 1;
        return right;
    }

    // dividend / divisor, truncated towards zero, without / (LeetCode's rule: clamp the one overflow).
    // Invariant: quotient * b + a == |dividend|, and after the step for shift, a < b << shift.
    static int divide(int dividend, int divisor) {
        if (dividend == Integer.MIN_VALUE && divisor == -1) return Integer.MAX_VALUE;
        long a = Math.abs((long) dividend), b = Math.abs((long) divisor);   // long: |MIN_VALUE| fits
        long quotient = 0;
        for (int shift = 31; shift >= 0; shift--) {
            if ((a >> shift) >= b) {
                a -= b << shift;
                quotient += 1L << shift;
            }
        }
        return (int) ((dividend < 0) != (divisor < 0) ? -quotient : quotient);
    }
}
