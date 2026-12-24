import java.util.*;

class Solution {
    public long cheapestHops(int[] fees, int k) {
        int n = fees.length;
        long[] best = new long[n];                    // best[i]: the cheapest total of a trip from 0 that stops at i
        best[0] = fees[0];
        // window holds station indices from [i - k, i - 1]; their best values increase from front to back.
        ArrayDeque<Integer> window = new ArrayDeque<>();
        window.addLast(0);
        // Invariant: once the front is trimmed, window holds stations from [i - k, i - 1] in index order
        // with increasing best values, so its front is the cheapest station in reach of i.
        for (int i = 1; i < n; i++) {
            while (window.peekFirst() < i - k) window.pollFirst();   // more than k stations back: out of reach
            List<String> before = new ArrayList<>(); for (int j : window) before.add(j + ": " + best[j]); // @trace
            best[i] = best[window.peekFirst()] + fees[i];            // hop from the cheapest station in reach
            while (!window.isEmpty() && best[window.peekLast()] >= best[i]) window.pollLast();   // i is as cheap and later
            window.addLast(i);
            Trace.row("station i", i, "fee", fees[i], "window (station: best)", before.toString(), "hop from", before.get(0), "best[i]", best[i]); // @trace
        }
        return best[n - 1];
    }
}
