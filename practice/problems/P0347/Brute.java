import java.util.*;

class Brute {
    // Count with a map, sort the distinct values by frequency (largest first), take the first k.
    public int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> freq = new TreeMap<>();
        for (int x : nums) freq.merge(x, 1, Integer::sum);
        List<Integer> values = new ArrayList<>(freq.keySet());
        values.sort((a, b) -> Integer.compare(freq.get(b), freq.get(a)));
        int[] top = new int[k];
        for (int i = 0; i < k; i++) top[i] = values.get(i);
        return top;
    }
}
