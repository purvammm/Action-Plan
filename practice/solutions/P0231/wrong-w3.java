// Wrong version w3 of P0231: Using floating-point logarithms (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isPowerOfTwo(int n) {
        if (n <= 0) return false;
        double exponent = Math.log(n) / Math.log(2);   // rounding error creeps in
        return exponent == Math.floor(exponent);
    }
}
