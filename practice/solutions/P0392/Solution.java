class Solution {
    public boolean isSubsequence(String s, String t) {
        int i = 0, j = 0;                            // i reads s, j reads t
        // Invariant: s[0..i) is matched, in order, inside t[0..j), each match at the earliest
        // position possible, and every character of t[0..j) has been used at most once.
        while (i < s.length() && j < t.length()) {
            boolean match = s.charAt(i) == t.charAt(j);
            Trace.row("i", i, "j", j, "s[i]", s.charAt(i), "t[j]", t.charAt(j), "match", match); // @trace
            if (match) i++;                          // take the earliest match for s[i]
            j++;                                     // t[j] is used up either way
        }
        return i == s.length();                      // all of s matched
    }
}
