// Lesson 14.6 · Two questions that look upwards. Which stations are exactly k stops from a failed
// station? Add parent links, then search outwards in rings. And how long is the longest downward
// run whose fares add up to exactly k? Prefix sums of the root-to-node path, kept in a map that
// holds the current path only. Run: java --source 21 Disruption.java
import java.util.*;

public class Disruption {
    static void parents(TreeNode node, TreeNode up, Map<TreeNode, TreeNode> parent) {
        if (node == null) return;
        parent.put(node, up);
        parents(node.left, node, parent);
        parents(node.right, node, parent);
    }

    // rings(root, failed, maxK): ring d holds the stations exactly d stops from failed.
    // Invariant: at the start of round d the queue holds exactly the unseen stations at distance d.
    static List<List<Integer>> rings(TreeNode root, TreeNode failed, int maxK) {
        Map<TreeNode, TreeNode> parent = new HashMap<>();
        parents(root, null, parent);
        List<List<Integer>> out = new ArrayList<>();
        Set<TreeNode> seen = new HashSet<>();
        Deque<TreeNode> queue = new ArrayDeque<>();
        queue.offer(failed);
        seen.add(failed);
        for (int d = 0; d <= maxK && !queue.isEmpty(); d++) {
            List<Integer> ring = new ArrayList<>();
            for (int size = queue.size(); size > 0; size--) {
                TreeNode s = queue.poll();
                ring.add(s.val);
                for (TreeNode next : new TreeNode[]{s.left, s.right, parent.get(s)}) {
                    if (next != null && seen.add(next)) queue.offer(next);   // mark when queued
                }
            }
            out.add(ring);
        }
        return out;
    }

    // longestRun returns the most stations on a downward run in node's subtree whose fares add up
    // to k. firstDepth maps each prefix sum on the path from the root to node's parent to the
    // smallest depth where it occurs; the empty prefix 0 sits at depth -1.
    static int longestRun(TreeNode node, long sumAbove, int depth, Map<Long, Integer> firstDepth, int k) {
        if (node == null) return 0;
        long sum = sumAbove + node.val;                       // the prefix sum down to node
        int best = 0;
        Integer start = firstDepth.get(sum - k);              // a run ends here if sum - k occurred above
        if (start != null) best = depth - start;
        boolean added = firstDepth.putIfAbsent(sum, depth) == null;   // keep the shallowest occurrence
        best = Math.max(best, longestRun(node.left, sum, depth + 1, firstDepth, k));
        best = Math.max(best, longestRun(node.right, sum, depth + 1, firstDepth, k));
        if (added) firstDepth.remove(sum);                    // leaving: node's prefix leaves the path
        return best;
    }

    static TreeNode find(TreeNode node, int id) {
        if (node == null || node.val == id) return node;
        TreeNode left = find(node.left, id);
        return left != null ? left : find(node.right, id);
    }

    public static void main(String[] args) {
        TreeNode hub = new TreeNode(5,
                new TreeNode(2, new TreeNode(1), new TreeNode(4, new TreeNode(3), null)),
                new TreeNode(8, null, new TreeNode(9)));
        System.out.println("rings around station 4: " + rings(hub, find(hub, 4), 4));
        System.out.println("rings around station 9 up to 2 stops: " + rings(hub, find(hub, 9), 2));

        TreeNode fares = new TreeNode(6,
                new TreeNode(-2, new TreeNode(4, new TreeNode(2), null), new TreeNode(1, new TreeNode(5), null)),
                new TreeNode(3, null, new TreeNode(-1)));
        for (int k : new int[]{4, 9, 7}) {
            Map<Long, Integer> firstDepth = new HashMap<>();
            firstDepth.put(0L, -1);                            // the empty prefix above the root
            System.out.println("longest run with fares adding up to " + k + ": " + longestRun(fares, 0, 0, firstDepth, k) + " stations");
        }
    }
}

class TreeNode {
    int val;
    TreeNode left;
    TreeNode right;
    TreeNode() {}
    TreeNode(int val) { this.val = val; }
    TreeNode(int val, TreeNode left, TreeNode right) {
        this.val = val;
        this.left = left;
        this.right = right;
    }
}
