// Wrong version w2 of P0678: Letting lo go below zero (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean checkValidString(String s) {
        int lo = 0, hi = 0;                                // the fewest and the most '(' that can be open
        // Invariant: after each character, the open counts that some choice for the stars seen so far
        // can reach, without ever going below zero, are exactly the integers in [lo, hi].
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '(') { lo++; hi++; }
            else if (c == ')') { lo--; hi--; }
            else { lo--; hi++; }                          // a star: ')', nothing or '('
            if (hi < 0) return false;                      // too many ')' whatever the stars are
        }
        return lo == 0;                                    // some choice closes every '('
    }
}
