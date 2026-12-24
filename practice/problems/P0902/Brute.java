class Brute {
    // Checks every number from 1 to n digit by digit: O(n log n), fine for n up to about 10^7.
    public int atMostNGivenDigitSet(String[] digits, int n) {
        boolean[] allowed = new boolean[10];
        for (String digit : digits) allowed[digit.charAt(0) - '0'] = true;
        int count = 0;
        for (int x = 1; x <= n; x++) {
            int y = x;
            boolean ok = true;
            while (y > 0 && ok) {
                ok = allowed[y % 10];
                y /= 10;
            }
            if (ok) count++;
        }
        return count;
    }
}
