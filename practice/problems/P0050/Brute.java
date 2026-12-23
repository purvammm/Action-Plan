class Brute {
    // An independent oracle: the library's pow, accurate to about one unit in the last place.
    // (A loop of |n| multiplications would take seconds for n near 2^31.)
    public double myPow(double x, int n) {
        return Math.pow(x, n);
    }
}
