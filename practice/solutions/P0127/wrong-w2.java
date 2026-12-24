// Wrong version w2 of P0127: Looking words up in a List instead of a HashSet (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int ladderLength(String beginWord, String endWord, List<String> wordList) {
        List<String> unused = new ArrayList<>(wordList);       // a list: contains and remove scan it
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
                            if (next.equals(endWord)) return words + 1;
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
