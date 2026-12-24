import java.util.*;

class Brute {
    // From the definition: every path is the unique path between two nodes u and v. Treat the
    // tree as an undirected graph, walk out from every node u while adding up values, and keep the
    // largest sum reached. O(n^2) time.
    public int maxPathSum(TreeNode root) {
        Map<TreeNode, List<TreeNode>> next = new HashMap<>();   // TreeNode keys compare by identity
        ArrayDeque<TreeNode> todo = new ArrayDeque<>();
        next.put(root, new ArrayList<>());
        todo.push(root);
        while (!todo.isEmpty()) {
            TreeNode node = todo.pop();
            for (TreeNode child : new TreeNode[]{node.left, node.right}) {
                if (child == null) continue;
                next.put(child, new ArrayList<>(List.of(node)));
                next.get(node).add(child);
                todo.push(child);
            }
        }
        int best = Integer.MIN_VALUE;
        for (TreeNode start : next.keySet()) {
            // explicit stack of (node, node it came from, sum of the path from start to node)
            ArrayDeque<Object[]> stack = new ArrayDeque<>();
            stack.push(new Object[]{start, null, start.val});
            while (!stack.isEmpty()) {
                Object[] top = stack.pop();
                TreeNode node = (TreeNode) top[0];
                int sum = (Integer) top[2];
                best = Math.max(best, sum);
                for (TreeNode other : next.get(node)) if (other != top[1]) stack.push(new Object[]{other, node, sum + other.val});
            }
        }
        return best;
    }
}
