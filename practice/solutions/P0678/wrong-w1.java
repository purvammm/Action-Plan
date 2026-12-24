// Wrong version w1 of P0678: Deciding each star on the spot (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean checkValidString(String s) {
        int open = 0;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '(') open++;
            else if (c == ')') {
                if (open == 0) return false;
                open--;
            } else if (open > 0) open--;                  // a star closes a bracket if it can
            else open++;                                  // otherwise it opens one
        }
        return open == 0;
    }
}
