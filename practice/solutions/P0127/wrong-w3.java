// Wrong version w3 of P0127: Marking a word only when it is polled (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int ladderLength(String beginWord, String endWord, List<String> wordList) {
        Set<String> dict = new HashSet<>(wordList);
        if (!dict.contains(endWord)) return 0;
        Set<String> visited = new HashSet<>();
        ArrayDeque<String> queue = new ArrayDeque<>();
        queue.add(beginWord);
        int words = 1;
        while (!queue.isEmpty()) {
            for (int k = queue.size(); k > 0; k--) {
                String current = queue.poll();
                if (current.equals(endWord)) return words;
                visited.add(current);                              // marked only when polled
                char[] w = current.toCharArray();
                for (int i = 0; i < w.length; i++) {
                    char original = w[i];
                    for (char ch = 'a'; ch <= 'z'; ch++) {
                        if (ch == original) continue;
                        w[i] = ch;
                        String next = new String(w);
                        if (dict.contains(next) && !visited.contains(next)) queue.add(next);   // may be queued already
                    }
                    w[i] = original;
                }
            }
            words++;
        }
        return 0;
    }
}
