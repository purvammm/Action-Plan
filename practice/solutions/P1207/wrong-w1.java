// Wrong version w1 of P1207: Comparing boxed counts with == (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean uniqueOccurrences(int[] arr) {
        Map<Integer, Integer> countOf = new HashMap<>();
        for (int x : arr) countOf.merge(x, 1, Integer::sum);
        List<Integer> counts = new ArrayList<>(countOf.values());
        Collections.sort(counts);
        for (int i = 1; i < counts.size(); i++)
            if (counts.get(i) == counts.get(i - 1)) return false;   // compares two Integer references
        return true;
    }
}
