import java.util.*;

class Solution {
    public boolean uniqueOccurrences(int[] arr) {
        Map<Integer, Integer> countOf = new HashMap<>();      // value -> how many times it occurs
        for (int x : arr) countOf.merge(x, 1, Integer::sum);
        // Invariant: seen holds the counts of the values checked so far, and they are all different.
        Set<Integer> seen = new HashSet<>();
        for (Map.Entry<Integer, Integer> e : countOf.entrySet()) {
            int count = e.getValue();
            boolean fresh = seen.add(count);                  // false when this count is already there
            Trace.row("value", e.getKey(), "count", count, "new count", fresh, "seen", new TreeSet<>(seen)); // @trace
            if (!fresh) return false;
        }
        return true;
    }
}
