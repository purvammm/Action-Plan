// Wrong version w1 of P0010: A greedy matcher: each star takes every copy it can (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isMatch(String s, String p) {
        int i = 0, j = 0;
        while (j < p.length()) {
            char pc = p.charAt(j);
            boolean star = j + 1 < p.length() && p.charAt(j + 1) == '*';
            if (star) {
                while (i < s.length() && (pc == '.' || s.charAt(i) == pc)) i++;   // x* takes every copy it can
                j += 2;
            } else {
                if (i == s.length() || (pc != '.' && s.charAt(i) != pc)) return false;
                i++;
                j++;
            }
        }
        return i == s.length();
    }
}
