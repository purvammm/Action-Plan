// Wrong version w4 of RS29: Remembering every number in a HashMap (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] ticketCycle(int a, int b, int m, int s) {
        Map<Integer, Integer> firstIndex = new HashMap<>();   // number -> first index
        int x = s, i = 0;
        while (!firstIndex.containsKey(x)) {
            firstIndex.put(x, i++);
            x = (int) (((long) a * x + b) % m);
        }
        int mu = firstIndex.get(x);
        return new int[]{mu, i - mu};
    }
}
