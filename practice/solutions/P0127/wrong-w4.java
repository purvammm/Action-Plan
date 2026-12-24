// Wrong version w4 of P0127: Counting the changes instead of the words (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int ladderLength(String beginWord, String endWord, List<String> wordList) {
        Set<String> unused = new HashSet<>(wordList);         // list words not reached yet
        if (!unused.contains(endWord)) return 0;              // the last word must be in the list
        unused.remove(beginWord);
        ArrayDeque<String> queue = new ArrayDeque<>();
        queue.add(beginWord);
        int words = 1;                                         // the sequence so far: beginWord alone
        // Invariant: at the top of the loop the queue holds exactly the words whose shortest
        // sequence from beginWord has `words` words, and every word reached so far has been
        // removed from unused.
        while (!queue.isEmpty()) {
            for (int k = queue.size(); k > 0; k--) {          // one layer
                char[] w = queue.poll().toCharArray();
                for (int i = 0; i < w.length; i++) {
                    char original = w[i];
                    for (char ch = 'a'; ch <= 'z'; ch++) {
                        if (ch == original) continue;
                        w[i] = ch;
                        String next = new String(w);
                        if (unused.remove(next)) {            // in the list and not reached: mark when queued
                            if (next.equals(endWord)) return words;          // counts the changes, not the words
                            queue.add(next);
                        }
                    }
                    w[i] = original;                          // restore before changing the next position
                }
            }
            words++;
        }
        return 0;                                              // endWord cannot be reached
    }
}
