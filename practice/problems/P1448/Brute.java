import java.util.*;

class Brute {
    // The definition, literally: keep the whole root-to-node path and scan it for a larger value.
    // O(n·h) time: fine for small trees, about n^2/2 comparisons on a chain.
    public int goodNodes(TreeNode root) {
        return count(root, new ArrayList<>());
    }

    private int count(TreeNode node, List<Integer> path) {
        if (node == null) return 0;
        boolean good = true;
        for (int v : path) if (v > node.val) { good = false; break; }
        path.add(node.val);
        int total = (good ? 1 : 0) + count(node.left, path) + count(node.right, path);
        path.remove(path.size() - 1);                   // remove(int index): the last element
        return total;
    }
}
