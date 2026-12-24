// Lesson 14.4 · Bottom-up: information about a subtree travels up as the return value, and an
// answer that a parent cannot extend goes into a field. Each station's value is its fare zone.
// Run: java --source 21 ZoneReports.java
import java.util.*;

public class ZoneReports {
    // check(node) returns the height of node's subtree in nodes when it is balanced, and -1 as soon
    // as any subtree below is not (two subtree heights differ by more than 1).
    static int check(TreeNode node) {
        if (node == null) return 0;
        int left = check(node.left);
        if (left == -1) return -1;                            // pass the bad news straight up
        int right = check(node.right);
        if (right == -1) return -1;
        if (Math.abs(left - right) > 1) return -1;
        return 1 + Math.max(left, right);
    }

    // The longest stretch of linked stations that all share one zone, in edges. arm(node) returns
    // the longest same-zone path going straight down from node: a parent can extend that. The path
    // that bends at node, left arm + right arm, is complete, so it is recorded in best instead.
    static int best;
    static long calls;

    static int longestStretch(TreeNode root) {
        best = 0;                                             // reset: a field outlives each call
        arm(root);
        return best;
    }

    static int arm(TreeNode node) {
        calls++;
        if (node == null) return 0;
        int left = arm(node.left);                            // always recurse: a stretch may lie
        int right = arm(node.right);                          // inside a subtree of another zone
        int l = node.left != null && node.left.val == node.val ? left + 1 : 0;
        int r = node.right != null && node.right.val == node.val ? right + 1 : 0;
        best = Math.max(best, l + r);                         // the stretch that bends here
        return Math.max(l, r);                                // one arm, for the parent
    }

    // The same answer without returning anything useful: every node recomputes its arms from scratch.
    static int armFromScratch(TreeNode node) {
        calls++;
        int a = 0;
        if (node.left != null && node.left.val == node.val) a = Math.max(a, 1 + armFromScratch(node.left));
        if (node.right != null && node.right.val == node.val) a = Math.max(a, 1 + armFromScratch(node.right));
        return a;
    }

    static int naive(TreeNode node) {
        calls++;
        if (node == null) return 0;
        int l = node.left != null && node.left.val == node.val ? 1 + armFromScratch(node.left) : 0;
        int r = node.right != null && node.right.val == node.val ? 1 + armFromScratch(node.right) : 0;
        return Math.max(l + r, Math.max(naive(node.left), naive(node.right)));
    }

    public static void main(String[] args) {
        System.out.println("balanced [6, 3, 8, 2, null, 7, 9]: " + (check(build(6, 3, 8, 2, null, 7, 9)) != -1));
        System.out.println("balanced [6, 3, 8, 2, null, null, 9, 1]: " + (check(build(6, 3, 8, 2, null, null, 9, 1)) != -1));

        TreeNode zones = build(1, 2, 1, 2, 2, null, 1, 2, null, 2, 3);
        System.out.println("longest same-zone stretch: " + longestStretch(zones) + " edges");

        TreeNode chain = null;                                // 2000 stations in zone 7, one line
        for (int i = 0; i < 2000; i++) chain = new TreeNode(7, chain, null);
        calls = 0;
        int a = longestStretch(chain);
        long one = calls;
        calls = 0;
        int b = naive(chain);
        System.out.println("chain of 2000: one pass " + a + " edges in " + one + " calls, from scratch " + b + " edges in " + calls + " calls");
    }

    static TreeNode build(Integer... level) {
        if (level.length == 0 || level[0] == null) return null;
        TreeNode root = new TreeNode(level[0]);
        ArrayDeque<TreeNode> queue = new ArrayDeque<>();
        queue.add(root);
        for (int i = 1; i < level.length; i += 2) {
            TreeNode parent = queue.poll();
            if (level[i] != null) queue.add(parent.left = new TreeNode(level[i]));
            if (i + 1 < level.length && level[i + 1] != null) queue.add(parent.right = new TreeNode(level[i + 1]));
        }
        return root;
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
