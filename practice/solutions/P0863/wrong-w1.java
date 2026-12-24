// Wrong version w1 of P0863: Searching only below the target (generated from the reference by tools/run-java.mjs)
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
            for (int size = frontier.size(); size > 0; size--) {
                TreeNode node = frontier.poll();
                for (TreeNode next : new TreeNode[]{node.left, node.right}) {    // never goes up
                    if (next != null && seen.add(next)) frontier.add(next);   // mark when queued
                }
            }
        }
        List<Integer> result = new ArrayList<>();
        for (TreeNode node : frontier) result.add(node.val);
        return result;
    }
}
