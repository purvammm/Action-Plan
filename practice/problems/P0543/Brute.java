import java.util.*;

class Brute {
    // From the definition: the largest distance between any two nodes. Treat the tree as an
    // undirected graph, run a breadth-first search from every node and keep the largest
    // distance reached. O(n^2) time, O(n) space.
    public int diameterOfBinaryTree(TreeNode root) {
        if (root == null) return 0;
        Map<TreeNode, List<TreeNode>> next = new HashMap<>();   // TreeNode keys compare by identity
        ArrayDeque<TreeNode> todo = new ArrayDeque<>();
        todo.push(root);
        next.put(root, new ArrayList<>());
        while (!todo.isEmpty()) {
            TreeNode node = todo.pop();
            for (TreeNode child : new TreeNode[]{node.left, node.right}) {
                if (child == null) continue;
                next.put(child, new ArrayList<>(List.of(node)));
                next.get(node).add(child);
                todo.push(child);
            }
        }
        int best = 0;
        for (TreeNode start : next.keySet()) {
            Map<TreeNode, Integer> dist = new HashMap<>();
            ArrayDeque<TreeNode> queue = new ArrayDeque<>();
            dist.put(start, 0);
            queue.add(start);
            while (!queue.isEmpty()) {
                TreeNode node = queue.poll();
                best = Math.max(best, dist.get(node));
                for (TreeNode other : next.get(node)) {
                    if (dist.containsKey(other)) continue;
                    dist.put(other, dist.get(node) + 1);
                    queue.add(other);
                }
            }
        }
        return best;
    }
}
