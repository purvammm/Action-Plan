import java.util.*;

class Solution {
    public boolean wordBreak(String s, List<String> wordDict) {
        Set<String> words = new HashSet<>(wordDict);       // O(1) average lookups instead of scanning a list
        int longest = 0;
        for (String w : wordDict) longest = Math.max(longest, w.length());
        int n = s.length();
        boolean[] canSplit = new boolean[n + 1];            // canSplit[i]: the prefix s[0..i) splits into words
        canSplit[0] = true;                                 // the empty prefix
        // Invariant: when i is reached, canSplit[j] is final for every j < i.
        for (int i = 1; i <= n; i++) {
            for (int j = i - 1; j >= Math.max(0, i - longest); j--) {   // the last word is s[j..i)
                if (canSplit[j] && words.contains(s.substring(j, i))) {
                    canSplit[i] = true;
                    break;
                }
            }
            String lastWord = "-"; for (int j = i - 1; j >= Math.max(0, i - longest); j--) if (canSplit[j] && words.contains(s.substring(j, i))) { lastWord = s.substring(j, i); break; } // @trace
            Trace.row("i", i, "prefix s[0..i)", s.substring(0, i), "last word", lastWord, "canSplit[i]", canSplit[i]); // @trace
        }
        return canSplit[n];
    }
}
