import java.util.*;

class Solution {
    public int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> freq = new HashMap<>();
        for (int x : nums) freq.merge(x, 1, Integer::sum);
        // byFreq.get(f) lists the values that occur exactly f times; a frequency is between 1 and n.
        List<List<Integer>> byFreq = new ArrayList<>();
        for (int f = 0; f <= nums.length; f++) byFreq.add(new ArrayList<>());
        for (Map.Entry<Integer, Integer> e : freq.entrySet()) byFreq.get(e.getValue()).add(e.getKey());
        int[] top = new int[k];
        int size = 0;
        // Invariant: when bucket f is reached, top[0..size) holds exactly the values that occur more than f times.
        for (int f = nums.length; f >= 1 && size < k; f--) {
            for (int x : byFreq.get(f)) {
                if (size < k) top[size++] = x;         // a unique answer never splits a bucket; this only guards
            }
            if (!byFreq.get(f).isEmpty()) Trace.row("f", f, "values seen f times", byFreq.get(f), "top so far", Arrays.copyOf(top, size)); // @trace
        }
        return top;
    }
}
