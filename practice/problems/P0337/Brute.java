import java.util.*;

class Brute {
    // Every subset of houses: keep those with no parent and child both robbed. O(2^n · n), so
    // only for trees of up to about 20 nodes.
    public int rob(TreeNode root) {
        List<TreeNode> nodes = new ArrayList<>();
        List<Integer> parent = new ArrayList<>();
        ArrayDeque<TreeNode> queue = new ArrayDeque<>();
        ArrayDeque<Integer> parentIndex = new ArrayDeque<>();
        queue.add(root);
        parentIndex.add(-1);
        while (!queue.isEmpty()) {
            TreeNode node = queue.poll();
            int p = parentIndex.poll();
            nodes.add(node);
            parent.add(p);
            int me = nodes.size() - 1;
            if (node.left != null) { queue.add(node.left); parentIndex.add(me); }
            if (node.right != null) { queue.add(node.right); parentIndex.add(me); }
        }
        int n = nodes.size(), best = 0;
        for (int mask = 0; mask < (1 << n); mask++) {
            boolean ok = true;
            int total = 0;
            for (int i = 0; i < n && ok; i++) {
                if ((mask >> i & 1) == 0) continue;
                int p = parent.get(i);
                if (p >= 0 && (mask >> p & 1) == 1) ok = false;
                total += nodes.get(i).val;
            }
            if (ok) best = Math.max(best, total);
        }
        return best;
    }
}
