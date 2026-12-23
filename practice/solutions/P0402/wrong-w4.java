// Wrong version w4 of P0402: Removing one digit at a time with a fresh scan (generated from the reference by tools/run-java.mjs)
class Solution {
    public String removeKdigits(String num, int k) {
        StringBuilder digits = new StringBuilder(num);
        for (int round = 0; round < k; round++) {
            int i = 0;                                    // restarts from the front every time
            while (i + 1 < digits.length() && digits.charAt(i) <= digits.charAt(i + 1)) i++;
            digits.deleteCharAt(i);                       // the first digit bigger than its neighbour, or the last
        }
        int start = 0;
        while (start < digits.length() && digits.charAt(start) == '0') start++;
        return start == digits.length() ? "0" : digits.substring(start);
    }
}
