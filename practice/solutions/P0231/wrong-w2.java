// Wrong version w2 of P0231: Counting bits without checking the sign (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isPowerOfTwo(int n) {
        return Integer.bitCount(n) == 1;           // the sign bit counts as a set bit too
    }
}
