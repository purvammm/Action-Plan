import java.util.*;

class Solution {
    public String reorganizeString(String s) {
        int n = s.length();
        int[] count = new int[26];
        for (int i = 0; i < n; i++) count[s.charAt(i) - 'a']++;
        for (int c : count) if (c > (n + 1) / 2) return "";     // two copies would have to touch
        // Entries are {letter, copies left}: most copies first, equal counts in alphabetical order.
        Comparator<int[]> mostLeft = (x, y) -> x[1] != y[1] ? Integer.compare(y[1], x[1]) : Integer.compare(x[0], y[0]);
        PriorityQueue<int[]> heap = new PriorityQueue<>(mostLeft);
        for (int letter = 0; letter < 26; letter++) if (count[letter] > 0) heap.offer(new int[]{letter, count[letter]});
        StringBuilder out = new StringBuilder(n);
        // Invariant: out has no two equal neighbours; with m letters still to place, no letter has
        // more than (m + 1) / 2 copies left; and the heap's top is not out's last letter.
        while (heap.size() >= 2) {
            int[] first = heap.poll(), second = heap.poll();
            out.append((char) ('a' + first[0])).append((char) ('a' + second[0]));
            if (--first[1] > 0) heap.offer(first);
            if (--second[1] > 0) heap.offer(second);
            Trace.row("wrote", "" + (char) ('a' + first[0]) + (char) ('a' + second[0]), "output so far", out.toString(), "copies left, heap order", heap.stream().sorted(mostLeft).map(e -> (char) ('a' + e[0]) + ":" + e[1]).collect(java.util.stream.Collectors.joining(" "))); // @trace
        }
        if (!heap.isEmpty()) out.append((char) ('a' + heap.poll()[0]));   // exactly one copy is left
        return out.toString();
    }
}
