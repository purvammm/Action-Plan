import java.util.*;

class Brute {
    // Rebuilds instead of editing: collect the keys in order, drop the deleted one, and build a
    // balanced search tree from the sorted rest. A different valid answer, O(n) time.
    public TreeNode deleteNode(TreeNode root, int key) {
        List<Integer> keys = new ArrayList<>();
        inorder(root, keys);
        keys.remove(Integer.valueOf(key));             // remove(Object), not remove(int index)
        return build(keys, 0, keys.size() - 1);
    }

    private void inorder(TreeNode node, List<Integer> keys) {
        if (node == null) return;
        inorder(node.left, keys);
        keys.add(node.val);
        inorder(node.right, keys);
    }

    private TreeNode build(List<Integer> keys, int lo, int hi) {
        if (lo > hi) return null;
        int mid = lo + (hi - lo) / 2;
        TreeNode node = new TreeNode(keys.get(mid));
        node.left = build(keys, lo, mid - 1);
        node.right = build(keys, mid + 1, hi);
        return node;
    }
}
