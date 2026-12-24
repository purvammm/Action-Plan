import java.util.*;

class Solution {
    public List<Integer> countSmaller(int[] nums) {
        int n = nums.length;
        int[] sorted = nums.clone();                         // coordinate compression
        Arrays.sort(sorted);
        int m = 0;                                           // number of distinct values
        for (int i = 0; i < n; i++) if (i == 0 || sorted[i] != sorted[i - 1]) sorted[m++] = sorted[i];
        int[] tree = new int[m + 1];                         // Fenwick tree over ranks 1..m
        Integer[] counts = new Integer[n];
        // Invariant: before index i is processed, the tree counts exactly the values of
        // nums[i + 1 .. n - 1], by rank; equal values share a rank.
        for (int i = n - 1; i >= 0; i--) {
            int rank = Arrays.binarySearch(sorted, 0, m, nums[i]) + 1;   // 1-based
            counts[i] = prefix(tree, rank - 1);              // strictly smaller: ranks 1 .. rank - 1
            add(tree, rank);                                 // query first, then add nums[i]
            Trace.row("i", i, "nums[i]", nums[i], "rank", rank, "values to the right", Arrays.toString(Arrays.copyOfRange(nums, i + 1, n)), "smaller", counts[i], "tree after add", tree.clone()); // @trace
        }
        return Arrays.asList(counts);
    }

    private static int prefix(int[] tree, int i) {          // how many values have rank 1..i
        int sum = 0;
        for (; i > 0; i -= i & -i) sum += tree[i];
        return sum;
    }

    private static void add(int[] tree, int i) {             // one more value with rank i
        for (; i < tree.length; i += i & -i) tree[i]++;
    }
}
