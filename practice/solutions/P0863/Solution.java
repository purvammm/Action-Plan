import java.util.*;

class Solution {
    public List<Integer> distanceK(TreeNode root, TreeNode target, int k) {
        // 1. Record every node's parent, so the tree can be walked upwards as well as down.
        Map<TreeNode, TreeNode> parent = new HashMap<>();      // TreeNode keys compare by identity
        ArrayDeque<TreeNode> stack = new ArrayDeque<>();
        stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            if (node.left != null) { parent.put(node.left, node); stack.push(node.left); }
            if (node.right != null) { parent.put(node.right, node); stack.push(node.right); }
        }
        // 2. Breadth-first search from target over left, right and parent links, one ring per round.
        // Invariant: at the start of round d, frontier holds exactly the nodes at distance d from
        // target, and seen holds every node at distance at most d.
        ArrayDeque<TreeNode> frontier = new ArrayDeque<>();
        Set<TreeNode> seen = new HashSet<>();
        frontier.add(target);
        seen.add(target);
        for (int d = 0; d < k && !frontier.isEmpty(); d++) {
            Trace.row("distance", d, "frontier (queue order)", frontier.stream().map(t -> t.val).toList(), "nodes seen", seen.size()); // @trace
            for (int size = frontier.size(); size > 0; size--) {
                TreeNode node = frontier.poll();
                for (TreeNode next : new TreeNode[]{node.left, node.right, parent.get(node)}) {
                    if (next != null && seen.add(next)) frontier.add(next);   // mark when queued
                }
            }
        }
        Trace.row("distance", "k = " + k, "frontier (queue order)", frontier.stream().map(t -> t.val).toList(), "nodes seen", seen.size()); // @trace
        List<Integer> result = new ArrayList<>();
        for (TreeNode node : frontier) result.add(node.val);
        return result;
    }
}
