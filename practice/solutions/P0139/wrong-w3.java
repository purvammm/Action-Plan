// Wrong version w3 of P0139: Plain recursion over the first word (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean wordBreak(String s, List<String> wordDict) {
        return canSplitFrom(s, 0, new HashSet<>(wordDict));
    }

    private boolean canSplitFrom(String s, int start, Set<String> words) {   // can s[start..] be split?
        if (start == s.length()) return true;
        for (int end = start + 1; end <= s.length(); end++)
            if (words.contains(s.substring(start, end)) && canSplitFrom(s, end, words)) return true;
        return false;
    }
}
