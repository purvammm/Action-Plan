// Lesson 14.4 · Top-down: information about the path above a node travels down as a parameter.
// Each station holds the fare of the leg that reaches it; a run goes from the hub to a terminus.
// Run: java --source 21 FareChecks.java
import java.util.*;

public class FareChecks {
    // hasRun(node, remaining) returns true when some run from node down to a terminus (a leaf)
    // has fares that add up to exactly remaining.
    static boolean hasRun(TreeNode node, int remaining) {
        if (node == null) return false;                       // no station, no run
        if (node.left == null && node.right == null) return remaining == node.val;   // a terminus
        return hasRun(node.left, remaining - node.val) || hasRun(node.right, remaining - node.val);
    }

    // runs(node, remaining, path, out) appends to out every run from node down to a terminus whose
    // fares add up to remaining. path holds the stations from the hub down to node's parent, and
    // the call leaves it exactly as it found it.
    static void runs(TreeNode node, int remaining, List<Integer> path, List<List<Integer>> out) {
        if (node == null) return;
        path.add(node.val);                                   // choose: node joins the path
        if (node.left == null && node.right == null && remaining == node.val) {
            out.add(new ArrayList<>(path));                   // a copy: path keeps changing
        } else {
            runs(node.left, remaining - node.val, path, out);
            runs(node.right, remaining - node.val, path, out);
        }
        path.removeLast();                                    // un-choose: restore the path
    }

    public static void main(String[] args) {
        TreeNode hub = build(40, 25, 30, 15, 10, null, 20, null, null, 5, 45);
        for (int target : new int[]{80, 90, 70}) {
            List<List<Integer>> out = new ArrayList<>();
            runs(hub, target, new ArrayList<>(), out);
            System.out.println("runs with fares adding up to " + target + ": " + hasRun(hub, target) + " " + out);
        }
    }

    // A tree from LeetCode's level-order form: values level by level, null for a missing child.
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
