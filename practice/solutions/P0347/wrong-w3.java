// Wrong version w3 of P0347: Counting with Collections.frequency (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] topKFrequent(int[] nums, int k) {
        List<Integer> list = new ArrayList<>();
        for (int x : nums) list.add(x);
        Map<Integer, Integer> freq = new HashMap<>();
        for (int x : new HashSet<>(list)) freq.put(x, Collections.frequency(list, x));   // one full scan per distinct value
        List<Integer> values = new ArrayList<>(freq.keySet());
        values.sort((a, b) -> Integer.compare(freq.get(b), freq.get(a)));
        int[] top = new int[k];
        for (int i = 0; i < k; i++) top[i] = values.get(i);
        return top;
    }
}
