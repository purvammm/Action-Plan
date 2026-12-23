class Brute {
    // Compare with every power of two that fits in an int: 2^0 up to 2^30.
    public boolean isPowerOfTwo(int n) {
        long p = 1;
        for (int k = 0; k <= 30; k++, p *= 2) if (n == p) return true;
        return false;
    }
}
