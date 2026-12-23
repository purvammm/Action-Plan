// Wrong version w1 of P0231: Forgetting that n must be positive (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isPowerOfTwo(int n) {
        // A power of two is positive and has exactly one set bit. n - 1 flips the lowest set
        // bit of n and every 0 below it, so n & (n - 1) is n with its lowest set bit cleared.
        return (n & (n - 1)) == 0;                   // 0 and Integer.MIN_VALUE slip through
    }
}
