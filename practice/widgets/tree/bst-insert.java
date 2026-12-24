// Mirror of the tree/bst-insert engine (src/app/widgets/tree.js): inserting values one by one into
// a binary search tree, walking down from the root with a parent pointer (the iterative form of
// LeetCode 701). The first value becomes the root; a value already in the tree is not added again,
// as in TreeSet. "tree" is the whole tree in LeetCode's level-order form, recorded with the hidden
// serialize helper.
// Check: node tools/verify-widgets.mjs --only tree/bst-insert
import java.util.*;

class BstInsert {
    static class TreeNode {
        int val;
        TreeNode left, right;
        TreeNode(int val) { this.val = val; }
    }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> insertAll(in.ints("values")));
    }

    static Integer val(TreeNode n) { return n == null ? null : n.val; }
    /** The tree in LeetCode's level-order form, trailing nulls removed. */
    static List<Integer> serialize(TreeNode root) {
        List<Integer> out = new ArrayList<>();
        List<TreeNode> queue = new ArrayList<>();
        queue.add(root);
        for (int i = 0; i < queue.size(); i++) {
            TreeNode n = queue.get(i);
            if (n == null) { out.add(null); continue; }
            out.add(n.val);
            queue.add(n.left);
            queue.add(n.right);
        }
        while (!out.isEmpty() && out.get(out.size() - 1) == null) out.remove(out.size() - 1);
        return out;
    }

    // @code-start
    static TreeNode insertAll(int[] values) {
        TreeNode root = null;
        Steps.after("Start with an empty tree", "tree", serialize(root)); // @step
        for (int value : values) {
            if (root == null) {
                root = new TreeNode(value);
                Steps.after("Make the first value the root", "value", value, "tree", serialize(root)); // @step
            } else {
                insert(root, value);
            }
        }
        return root;
    }

    static void insert(TreeNode root, int value) {
        TreeNode parent = null;
        TreeNode node = root;
        while (node != null) {
            parent = node;
            if (value < node.val) {
                node = node.left;
                Steps.after("Compare and walk down", "value", value, "parent", parent.val, "node", val(node), "tree", serialize(root)); // @step
            } else if (value > node.val) {
                node = node.right;
                Steps.after("Compare and walk down", "value", value, "parent", parent.val, "node", val(node), "tree", serialize(root)); // @step
            } else {
                Steps.before("Compare and walk down", "value", value, "parent", parent.val, "node", node.val, "tree", serialize(root)); // @step
                return;
            }
        }
        if (value < parent.val) {
            parent.left = new TreeNode(value);
            Steps.after("Attach the new leaf", "value", value, "parent", parent.val, "node", val(node), "tree", serialize(root)); // @step
        } else {
            parent.right = new TreeNode(value);
            Steps.after("Attach the new leaf", "value", value, "parent", parent.val, "node", val(node), "tree", serialize(root)); // @step
        }
    }
    // @code-end
}
