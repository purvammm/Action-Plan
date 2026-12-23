class Solution {
    public boolean isPowerOfTwo(int n) {
        // A power of two is positive and has exactly one set bit. n - 1 flips the lowest set
        // bit of n and every 0 below it, so n & (n - 1) is n with its lowest set bit cleared.
        Trace.row("n", n, "n in binary", Integer.toBinaryString(n), "n - 1 in binary", Integer.toBinaryString(n - 1), "n & (n - 1) in binary", Integer.toBinaryString(n & (n - 1)), "n > 0", n > 0); // @trace
        return n > 0 && (n & (n - 1)) == 0;
    }
}
