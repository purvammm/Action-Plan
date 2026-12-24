// Wrong version w4 of P0902: Checking every number up to n (generated from the reference by tools/run-java.mjs)
class Solution {
    public int atMostNGivenDigitSet(String[] digits, int n) {
        boolean[] allowed = new boolean[10];
        for (String digit : digits) allowed[digit.charAt(0) - '0'] = true;
        int count = 0;
        for (int x = 1; x <= n; x++) {                       // up to 10^9 numbers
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
