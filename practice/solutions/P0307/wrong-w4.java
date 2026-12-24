// Wrong version w4 of P0307: Adding the new value instead of replacing (generated from the reference by tools/run-java.mjs)
import java.util.*;

class NumArray {
    // Invariant: tree[n + i] == nums[i] for every index i, and every internal node v (1 <= v < n)
    // holds tree[2v] + tree[2v + 1], so tree[v] is the sum of the leaves below it.
    private final int n;
    private final int[] tree;

    public NumArray(int[] nums) {
        n = nums.length;
        tree = new int[2 * n];
        for (int i = 0; i < n; i++) tree[n + i] = nums[i];                      // leaves
        for (int v = n - 1; v >= 1; v--) tree[v] = tree[2 * v] + tree[2 * v + 1];   // children first
    }

    public void update(int index, int val) {
        int v = n + index;
        tree[v] += val;
        for (v /= 2; v >= 1; v /= 2) tree[v] = tree[2 * v] + tree[2 * v + 1];  // every ancestor, upwards
    }

    public int sumRange(int left, int right) {
        int sum = 0;
        // The answer is sum + (the nodes l .. r - 1 of the current level); each pass moves up one level.
        for (int l = left + n, r = right + n + 1; l < r; l /= 2, r /= 2) {
            if ((l & 1) == 1) sum += tree[l++];        // l is a right child: its parent reaches outside
            if ((r & 1) == 1) sum += tree[--r];        // r - 1 is a left child: the same on the right
        }
        return sum;
    }
}
