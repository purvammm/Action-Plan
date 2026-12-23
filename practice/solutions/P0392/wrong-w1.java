// Wrong version w1 of P0392: Moving j only on a mismatch (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isSubsequence(String s, String t) {
        int i = 0, j = 0;                            // i reads s, j reads t
        // Invariant: s[0..i) is matched, in order, inside t[0..j), each match at the earliest
        // position possible, and every character of t[0..j) has been used at most once.
        while (i < s.length() && j < t.length()) {
            boolean match = s.charAt(i) == t.charAt(j);
            if (match) i++;                          // j stays on the matched letter...
            else j++;                                // ...so it can be matched again
        }
        return i == s.length();                      // all of s matched
    }
}
