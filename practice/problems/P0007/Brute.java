class Brute {
    // Reverse the decimal text in a long, then check the int range: obviously correct,
    // but it uses 64-bit arithmetic, which the official statement asks you to avoid.
    public int reverse(int x) {
        String digits = new StringBuilder(Long.toString(Math.abs((long) x))).reverse().toString();
        long r = Long.parseLong(digits) * (x < 0 ? -1 : 1);
        return r < Integer.MIN_VALUE || r > Integer.MAX_VALUE ? 0 : (int) r;
    }
}
