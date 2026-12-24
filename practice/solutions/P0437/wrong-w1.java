// Wrong version w1 of P0437: int prefix sums (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int pathSum(TreeNode root, int targetSum) {
        Map<Integer, Integer> prefixCount = new HashMap<>();
        prefixCount.put(0, 1);
        return count(root, 0, targetSum, prefixCount);
    }

    private int count(TreeNode node, int sumAbove, int target, Map<Integer, Integer> prefixCount) {
        if (node == null) return 0;
        int sum = sumAbove + node.val;                     // int: wraps around past 2^31 - 1
        int paths = prefixCount.getOrDefault(sum - target, 0);
        prefixCount.merge(sum, 1, Integer::sum);
        paths += count(node.left, sum, target, prefixCount);
        paths += count(node.right, sum, target, prefixCount);
        if (prefixCount.merge(sum, -1, Integer::sum) == 0) prefixCount.remove(sum);
        return paths;
    }
}
