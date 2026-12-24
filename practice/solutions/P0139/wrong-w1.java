// Wrong version w1 of P0139: Always taking the longest word that fits (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean wordBreak(String s, List<String> wordDict) {
        Set<String> words = new HashSet<>(wordDict);
        int i = 0;
        while (i < s.length()) {
            int next = -1;
            for (int j = s.length(); j > i; j--) {        // the longest word that starts at i
                if (words.contains(s.substring(i, j))) { next = j; break; }
            }
            if (next < 0) return false;                   // no word starts here: give up
            i = next;
        }
        return true;
    }
}
