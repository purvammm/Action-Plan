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
            k--;                                       // one more value counted
            Trace.row("popped", node.val, "still to pop", k, "stack (top first)", stack.stream().map(t -> t.val).toList(), "next", k == 0 ? "stop: this is the answer" : node.right == null ? "no right subtree" : "walk into the right subtree of " + node.val); // @trace
            if (k == 0) return node.val;               // it is the k-th smallest: stop here
            node = node.right;
        }
        throw new IllegalArgumentException("k is larger than the number of nodes");
    }
}
