// Wrong version w2 of P0621: Pushing a letter back during its own round (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int leastInterval(char[] tasks, int n) {
        int[] count = new int[26];
        for (char t : tasks) count[t - 'A']++;
        // Entries are {letter, copies left}: most copies first, equal counts in alphabetical order.
        Comparator<int[]> mostLeft = (x, y) -> x[1] != y[1] ? Integer.compare(y[1], x[1]) : Integer.compare(x[0], y[0]);
        PriorityQueue<int[]> heap = new PriorityQueue<>(mostLeft);
        for (int letter = 0; letter < 26; letter++) if (count[letter] > 0) heap.offer(new int[]{letter, count[letter]});
        int time = 0;
        List<int[]> ran = new ArrayList<>();
        // Invariant: before each round, the heap holds every letter with copies left, and time
        // counts the intervals of all finished rounds.
        while (!heap.isEmpty()) {
            ran.clear();
            for (int slot = 0; slot <= n && !heap.isEmpty(); slot++) {
                int[] e = heap.poll();
                ran.add(e);
                if (--e[1] > 0) heap.offer(e);                // back at once: it can be polled again this round
            }
            time += heap.isEmpty() ? ran.size() : n + 1;                                       // no idle tail after the last round
        }
        return time;
    }
}
