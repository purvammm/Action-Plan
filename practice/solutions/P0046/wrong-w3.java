// Wrong version w3 of P0046: Swapping values in place without swapping back (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<Integer>> permute(int[] nums) {
        List<List<Integer>> result = new ArrayList<>();
        permute(nums, 0, result);
        return result;
    }

    // Fixes position k by swapping each value from k onwards into it.
    private void permute(int[] a, int k, List<List<Integer>> result) {
        if (k == a.length) {
            List<Integer> p = new ArrayList<>();
            for (int x : a) p.add(x);
            result.add(p);
            return;
        }
        for (int i = k; i < a.length; i++) {
            swap(a, k, i);                         // choose a[i] for position k
            permute(a, k + 1, result);             // explore
        }                                          // the swap is never undone
    }

    private void swap(int[] a, int i, int j) { int t = a[i]; a[i] = a[j]; a[j] = t; }
}
