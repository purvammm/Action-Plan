// Wrong version w4 of P0091: Plain recursion without memoisation (generated from the reference by tools/run-java.mjs)
class Solution {
    public int numDecodings(String s) {
        return count(s, 0);
    }

    private int count(String s, int i) {                  // decodings of s[i..]
        if (i == s.length()) return 1;
        if (s.charAt(i) == '0') return 0;
        int ways = count(s, i + 1);
        if (i + 1 < s.length() && (s.charAt(i) - '0') * 10 + (s.charAt(i + 1) - '0') <= 26) ways += count(s, i + 2);
        return ways;
    }
}
