import java.util.*;

// Lesson 14.6 · Ancestors and distances. The lowest common ancestor comes from one post-order pass
// in which each call reports what it found; distances that climb need parent links; sums along
// downward paths are differences of prefix sums kept for the current root-to-node path only.
class Ancestors {

    // lca(node) returns null if node's subtree holds neither p nor q, the one it holds (or node,
    // if node is p or q), or their lowest common ancestor if it holds both. Needs p and q present.
    static TreeNode lca(TreeNode node, TreeNode p, TreeNode q) {
        if (node == null || node == p || node == q) return node;
        TreeNode left = lca(node.left, p, q);
        TreeNode right = lca(node.right, p, q);
        if (left != null && right != null) return node;   // split here: node is the answer
        return left != null ? left : right;                // pass up what was found, or null
    }

    // Parent links (and depths) in one preorder pass. IdentityHashMap would do as well: TreeNode
    // does not override equals, so a HashMap already compares nodes by identity.
    static void link(TreeNode node, TreeNode up, int d, Map<TreeNode, TreeNode> parent, Map<TreeNode, Integer> depth) {
        if (node == null) return;
        parent.put(node, up);
        depth.put(node, d);
        link(node.left, node, d + 1, parent, depth);
        link(node.right, node, d + 1, parent, depth);
    }

    // With parent links: lift the deeper node, then both, until they meet. O(depth).
    static TreeNode lcaByParents(TreeNode a, TreeNode b, Map<TreeNode, TreeNode> parent, Map<TreeNode, Integer> depth) {
        while (depth.get(a) > depth.get(b)) a = parent.get(a);
        while (depth.get(b) > depth.get(a)) b = parent.get(b);
        while (a != b) { a = parent.get(a); b = parent.get(b); }
        return a;
    }

    static int distance(TreeNode a, TreeNode b, TreeNode junction, Map<TreeNode, Integer> depth) {
        return depth.get(a) + depth.get(b) - 2 * depth.get(junction);
    }

    // Nodes exactly k edges from target: the tree as an undirected graph (left, right, parent),
    // searched in rounds. Invariant: at the start of round d the queue holds exactly the unseen
    // nodes at distance d. Mark a node seen when it is queued, not when it is polled.
    static List<Integer> atDistance(TreeNode root, TreeNode target, int k) {
        Map<TreeNode, TreeNode> parent = new HashMap<>();
        link(root, null, 0, parent, new HashMap<>());
        Set<TreeNode> seen = new HashSet<>();
        Deque<TreeNode> queue = new ArrayDeque<>();
        queue.offer(target);
        seen.add(target);
        for (int d = 0; d < k && !queue.isEmpty(); d++) {
            for (int size = queue.size(); size > 0; size--) {
                TreeNode s = queue.poll();
                for (TreeNode next : new TreeNode[]{s.left, s.right, parent.get(s)})
                    if (next != null && seen.add(next)) queue.offer(next);
            }
        }
        List<Integer> out = new ArrayList<>();
        for (TreeNode s : queue) out.add(s.val);
        return out;
    }

    // Prefix sums on the root-to-node path: a downward path from a to b sums to
    // prefix(b) - prefix(parent of a). Here: the most nodes on a downward path with sum k.
    // Invariant: firstDepth holds exactly the prefix sums of the path root .. node's parent, each with
    // the smallest depth where it occurs, plus the empty prefix 0 at depth -1.
    static int longestPathWithSum(TreeNode root, int k) {
        Map<Long, Integer> firstDepth = new HashMap<>();
        firstDepth.put(0L, -1);
        return longest(root, 0L, 0, firstDepth, k);
    }

    private static int longest(TreeNode node, long sumAbove, int depth, Map<Long, Integer> firstDepth, int k) {
        if (node == null) return 0;
        long sum = sumAbove + node.val;                     // long: n values of 10^9
        int best = 0;
        Integer start = firstDepth.get(sum - k);            // query before inserting this prefix
        if (start != null) best = depth - start;
        boolean added = firstDepth.putIfAbsent(sum, depth) == null;
        best = Math.max(best, longest(node.left, sum, depth + 1, firstDepth, k));
        best = Math.max(best, longest(node.right, sum, depth + 1, firstDepth, k));
        if (added) firstDepth.remove(sum);                  // undo only what this call added
        return best;
    }
}

// LeetCode's TreeNode, as in every stub of this module.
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
