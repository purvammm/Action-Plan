// Lesson 14.4 · Try it: collecting runs by adding the shared path list itself instead of a copy.
// Run: java --source 21 PathCopy.java
import java.util.*;

public class PathCopy {
    static void runs(TreeNode node, int remaining, List<Integer> path, List<List<Integer>> out, boolean copy) {
        if (node == null) return;
        path.add(node.val);
        if (node.left == null && node.right == null && remaining == node.val) {
            out.add(copy ? new ArrayList<>(path) : path);
        } else {
            runs(node.left, remaining - node.val, path, out, copy);
            runs(node.right, remaining - node.val, path, out, copy);
        }
        path.removeLast();
    }

    public static void main(String[] args) {
        TreeNode root = new TreeNode(1, new TreeNode(2), new TreeNode(2));   // two runs: 1 -> 2, 1 -> 2
        List<List<Integer>> buggy = new ArrayList<>(), fixed = new ArrayList<>();
        runs(root, 3, new ArrayList<>(), buggy, false);
        runs(root, 3, new ArrayList<>(), fixed, true);
        System.out.println("buggy: " + buggy);
        System.out.println("fixed: " + fixed);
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
