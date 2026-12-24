// Wrong version w1 of P0230: Checking k before counting the popped node (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int kthSmallest(TreeNode root, int k) {
        ArrayDeque<TreeNode> stack = new ArrayDeque<>();
        TreeNode node = root;
        // Invariant: the nodes popped so far hold the smallest values of the tree in increasing
        // order, k is how many more must be popped, and the stack holds the nodes still waiting
        // for their left subtrees to finish.
        while (node != null || !stack.isEmpty()) {
            while (node != null) {                     // the smallest unvisited value is down-left
                stack.push(node);
                node = node.left;
            }
            node = stack.pop();                        // next value in increasing order
            if (k == 0) return node.val;               // checked before this value is counted
            k--;
            node = node.right;
        }
        throw new IllegalArgumentException("k is larger than the number of nodes");
    }
}
