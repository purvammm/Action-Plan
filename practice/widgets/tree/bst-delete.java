// Mirror of the tree/bst-delete engine (src/app/widgets/tree.js): deleting a key from a binary
// search tree with a parent pointer (the iterative form of LeetCode 450). A node with two
// children takes the value of its in-order successor (the leftmost node of its right subtree),
// and then the successor node, which has no left child, is unlinked instead. "tree" is the whole
// tree in LeetCode's level-order form, recorded with the hidden serialize helper; when the root
// itself is unlinked, it is the tree that deleteNode returns.
// Check: node tools/verify-widgets.mjs --only tree/bst-delete
import java.util.*;

class BstDelete {
    static class TreeNode {
        int val;
        TreeNode left, right;
        TreeNode(int val) { this.val = val; }
    }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> deleteNode(build(in.raw("tree")), in.integer("key")));
    }

    /** LeetCode's level-order form ([1, null, 2]) to a tree; [] is the empty tree. */
    static TreeNode build(Object raw) {
        List<?> a = (List<?>) raw;
        if (a.isEmpty() || a.get(0) == null) return null;
        TreeNode root = new TreeNode(toInt(a.get(0)));
        ArrayDeque<TreeNode> q = new ArrayDeque<>();
        q.add(root);
        int i = 1;
        while (!q.isEmpty() && i < a.size()) {
            TreeNode n = q.poll();
            if (a.get(i) != null) { n.left = new TreeNode(toInt(a.get(i))); q.add(n.left); }
            i++;
            if (i < a.size() && a.get(i) != null) { n.right = new TreeNode(toInt(a.get(i))); q.add(n.right); }
            i++;
        }
        return root;
    }
    static int toInt(Object v) { return (int) (long) (Long) v; }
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
    static TreeNode deleteNode(TreeNode root, int key) {
        TreeNode parent = null;
        TreeNode node = root;
        Steps.before("Search for the key", "key", key, "node", val(node), "parent", val(parent), "tree", serialize(root)); // @step
        while (node != null && node.val != key) {
            parent = node;
            if (key < node.val) {
                node = node.left;
                Steps.after("Search for the key", "key", key, "node", val(node), "parent", val(parent), "tree", serialize(root)); // @step
            } else {
                node = node.right;
                Steps.after("Search for the key", "key", key, "node", val(node), "parent", val(parent), "tree", serialize(root)); // @step
            }
        }
        if (node == null) {
            Steps.before("Stop if the key is missing", "key", key, "node", val(node), "parent", val(parent), "tree", serialize(root)); // @step
            return root;
        }
        if (node.left != null && node.right != null) {
            TreeNode successorParent = node;
            TreeNode successor = node.right;
            Steps.after("Find the in-order successor", "key", key, "node", node.val, "parent", val(parent), "successor", successor.val, "tree", serialize(root)); // @step
            while (successor.left != null) {
                successorParent = successor;
                successor = successor.left;
                Steps.after("Find the in-order successor", "key", key, "node", node.val, "parent", val(parent), "successor", successor.val, "tree", serialize(root)); // @step
            }
            node.val = successor.val;
            Steps.after("Copy the successor up", "key", key, "node", node.val, "parent", val(parent), "successor", successor.val, "tree", serialize(root)); // @step
            parent = successorParent;
            node = successor;
        }
        TreeNode child = node.left != null ? node.left : node.right;
        if (parent == null) {
            Steps.before("Unlink the node", "key", key, "node", node.val, "parent", val(parent), "child", val(child), "tree", serialize(child)); // @step
            return child;
        }
        if (parent.left == node) {
            parent.left = child;
            Steps.after("Unlink the node", "key", key, "node", node.val, "parent", parent.val, "child", val(child), "tree", serialize(root)); // @step
        } else {
            parent.right = child;
            Steps.after("Unlink the node", "key", key, "node", node.val, "parent", parent.val, "child", val(child), "tree", serialize(root)); // @step
        }
        return root;
    }
    // @code-end
}
