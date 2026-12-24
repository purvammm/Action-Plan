// Wrong version w3 of P0678: Trying all three readings of every star (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean checkValidString(String s) {
        return valid(s, 0, 0);
    }

    private boolean valid(String s, int i, int open) {
        if (open < 0) return false;                       // a ')' with nothing to close
        if (i == s.length()) return open == 0;
        char c = s.charAt(i);
        if (c == '(') return valid(s, i + 1, open + 1);
        if (c == ')') return valid(s, i + 1, open - 1);
        return valid(s, i + 1, open + 1) || valid(s, i + 1, open) || valid(s, i + 1, open - 1);
    }
}
