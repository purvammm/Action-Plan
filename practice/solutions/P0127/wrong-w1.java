// Wrong version w1 of P0127: Comparing the word with every word in the list (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int ladderLength(String beginWord, String endWord, List<String> wordList) {
        if (!wordList.contains(endWord)) return 0;
        Set<String> seen = new HashSet<>();
        ArrayDeque<String> queue = new ArrayDeque<>();
        queue.add(beginWord);
        seen.add(beginWord);
        int words = 1;
        while (!queue.isEmpty()) {
            for (int k = queue.size(); k > 0; k--) {
                String w = queue.poll();
                for (String candidate : wordList) {               // every word, for every word polled
                    if (!seen.contains(candidate) && oneApart(w, candidate)) {
                        if (candidate.equals(endWord)) return words + 1;
                        seen.add(candidate);
                        queue.add(candidate);
                    }
                }
            }
            words++;
        }
        return 0;
    }

    private boolean oneApart(String a, String b) {
        int diff = 0;
        for (int i = 0; i < a.length(); i++)
            if (a.charAt(i) != b.charAt(i) && ++diff > 1) return false;
        return diff == 1;
    }
}
