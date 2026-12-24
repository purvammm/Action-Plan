import java.util.*;

// Lesson 14.4 · Top-down and bottom-up. Parameters carry what the ancestors know down to a node;
// return values carry what a subtree knows up to its parent; a field keeps answers that a parent
// cannot extend (a path that bends at a node). Write all three sentences before the code.
class TopDownBottomUp {

    // ------------------------------------------------ top-down: a parameter about the path above
    // Invariant: remaining == target - (sum of the values from the root down to node's parent).
    static boolean hasRootToLeafSum(TreeNode node, int remaining) {
        if (node == null) return false;                        // a missing child ends no path
        if (node.left == null && node.right == null) return remaining == node.val;
        return hasRootToLeafSum(node.left, remaining - node.val)
                || hasRootToLeafSum(node.right, remaining - node.val);
    }

    // Every root-to-leaf path with the given sum. path holds the root .. node's parent and is
    // restored before the call returns (choose, explore, un-choose).
    static void pathsWithSum(TreeNode node, int remaining, List<Integer> path, List<List<Integer>> out) {
        if (node == null) return;
        path.add(node.val);
        if (node.left == null && node.right == null && remaining == node.val) out.add(new ArrayList<>(path));
        else {
            pathsWithSum(node.left, remaining - node.val, path, out);
            pathsWithSum(node.right, remaining - node.val, path, out);
        }
        path.removeLast();                                     // what varies: the state to undo
    }

    // The general shape: count(node, above) returns the answer for node's subtree, where above
    // summarises the path from the root to node's parent. Here: nodes whose depth is even.
    static int countTopDown(TreeNode node, int depthAbove) {
        if (node == null) return 0;
        int depth = depthAbove + 1;                            // what varies: the summary passed down
        int here = depth % 2 == 1 ? 1 : 0;                     // depth 0 is the root (depthAbove = -1)
        return here + countTopDown(node.left, depth) + countTopDown(node.right, depth);
    }

    // ------------------------------------------------ bottom-up: a value about the subtree below
    // check(node) returns the height in nodes if node's subtree is balanced, else -1 (a sentinel
    // that packs "is it balanced?" and "how tall?" into one int).
    static int check(TreeNode node) {
        if (node == null) return 0;
        int left = check(node.left);
        if (left == -1) return -1;
        int right = check(node.right);
        if (right == -1) return -1;
        if (Math.abs(left - right) > 1) return -1;
        return 1 + Math.max(left, right);
    }

    static boolean isBalanced(TreeNode root) { return check(root) != -1; }

    // ------------------------------------------------ the global-answer pattern
    // arm(node) returns what a parent can extend: the longest equal-value path going straight down
    // from node, in edges. best holds the longest equal-value path that bends at a finished node.
    static int best;

    static int longestEqualPath(TreeNode root) {
        best = 0;                                              // reset on every call: fields persist
        arm(root);
        return best;
    }

    static int arm(TreeNode node) {
        if (node == null) return 0;
        int left = arm(node.left);                             // recurse even when values differ
        int right = arm(node.right);
        int l = node.left != null && node.left.val == node.val ? left + 1 : 0;
        int r = node.right != null && node.right.val == node.val ? right + 1 : 0;
        best = Math.max(best, l + r);                          // what varies: the complete answer here
        return Math.max(l, r);                                 // what varies: what the parent may extend
    }

    // The same pattern without a field: each call returns both numbers.
    record Report(int arm, int best) {}

    static Report report(TreeNode node) {
        if (node == null) return new Report(0, 0);
        Report a = report(node.left), b = report(node.right);
        int l = node.left != null && node.left.val == node.val ? a.arm() + 1 : 0;
        int r = node.right != null && node.right.val == node.val ? b.arm() + 1 : 0;
        return new Report(Math.max(l, r), Math.max(l + r, Math.max(a.best(), b.best())));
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
