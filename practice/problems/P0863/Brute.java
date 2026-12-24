import java.util.*;

class Brute {
    // From the definition of distance in a tree: the path from u to target goes up from u to the
    // first ancestor it shares with target, then down. For every node, walk up until reaching an
    // ancestor of target and add the two lengths. O(n·h) time, no breadth-first search.
    public List<Integer> distanceK(TreeNode root, TreeNode target, int k) {
        Map<TreeNode, TreeNode> parent = new HashMap<>();
        List<TreeNode> all = new ArrayList<>();
        ArrayDeque<TreeNode> stack = new ArrayDeque<>();
        stack.push(root);
        parent.put(root, null);
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            all.add(node);
            for (TreeNode child : new TreeNode[]{node.left, node.right}) {
                if (child == null) continue;
                parent.put(child, node);
                stack.push(child);
            }
        }
        Map<TreeNode, Integer> upFromTarget = new HashMap<>();   // ancestor -> its distance from target
        int steps = 0;
        for (TreeNode x = target; x != null; x = parent.get(x)) upFromTarget.put(x, steps++);
        List<Integer> out = new ArrayList<>();
        for (TreeNode u : all) {
            int up = 0;
            TreeNode x = u;
            while (!upFromTarget.containsKey(x)) { x = parent.get(x); up++; }
            if (up + upFromTarget.get(x) == k) out.add(u.val);
        }
        return out;
    }
}
