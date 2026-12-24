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
            lo = Math.max(lo, 0);                          // a count below zero is not a valid prefix
            Trace.row("i", i, "char", c, "lo", lo, "hi", hi); // @trace
        }
        return lo == 0;                                    // some choice closes every '('
    }
}
