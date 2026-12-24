class Solution {
    public int singleNumber(int[] nums) {
        int result = 0;
        // Invariant: result is the XOR of nums[0..i), so every value seen twice has cancelled out.
        for (int i = 0; i < nums.length; i++) {
            result ^= nums[i];
            Trace.row("i", i, "nums[i]", nums[i], "result", result, "result in binary", Integer.toBinaryString(result), "values seen once so far", seenOnce(nums, i)); // @trace
        }
        return result;
    }
    private static java.util.List<Integer> seenOnce(int[] a, int last) { java.util.TreeMap<Integer, Integer> c = new java.util.TreeMap<>(); for (int k = 0; k <= last; k++) c.merge(a[k], 1, Integer::sum); java.util.List<Integer> out = new java.util.ArrayList<>(); for (var e : c.entrySet()) if (e.getValue() % 2 == 1) out.add(e.getKey()); return out; } // @trace
}
