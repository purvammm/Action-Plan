// Wrong version w2 of P0230: Counting nodes on the way down (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int kthSmallest(TreeNode root, int k) {
        ArrayDeque<TreeNode> stack = new ArrayDeque<>();
        TreeNode node = root;
        // Invariant: the nodes popped so far hold the smallest values of the tree in increasing
        // order, k is how many more must be popped, and the stack holds the nodes still waiting
        // for their left subtrees to finish.
        while (node != null || !stack.isEmpty()) {
            while (node != null) {                     // counted on the way down: preorder
                if (--k == 0) return node.val;
                stack.push(node);
                node = node.left;
            }
            node = stack.pop();
            if (k == 0) return node.val;               // it is the k-th smallest: stop here
            node = node.right;
        }
        throw new IllegalArgumentException("k is larger than the number of nodes");
    }
}
