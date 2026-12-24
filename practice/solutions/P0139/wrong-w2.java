// Wrong version w2 of P0139: Checking only the last word (generated from the reference by tools/run-java.mjs)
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
                if (words.contains(s.substring(j, i))) {            // the prefix before j is never checked
                    canSplit[i] = true;
                    break;
                }
            }
        }
        return canSplit[n];
    }
}
