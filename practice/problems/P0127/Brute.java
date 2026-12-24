import java.util.*;

class Brute {
    // Breadth-first search where the neighbours of a word are found by comparing it with every
    // word in the list: O(N^2 * L) time, simple and obviously correct.
    public int ladderLength(String beginWord, String endWord, List<String> wordList) {
        if (!wordList.contains(endWord)) return 0;
        Map<String, Integer> dist = new HashMap<>();
        dist.put(beginWord, 1);
        ArrayDeque<String> queue = new ArrayDeque<>();
        queue.add(beginWord);
        while (!queue.isEmpty()) {
            String w = queue.poll();
            if (w.equals(endWord)) return dist.get(w);
            for (String x : wordList) {
                if (!dist.containsKey(x) && oneApart(w, x)) {
                    dist.put(x, dist.get(w) + 1);
                    queue.add(x);
                }
            }
        }
        return 0;
    }

    private boolean oneApart(String a, String b) {
        int diff = 0;
        for (int i = 0; i < a.length(); i++) if (a.charAt(i) != b.charAt(i)) diff++;
        return diff == 1;
    }
}
