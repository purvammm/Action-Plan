// Lesson 14.2 · Go deeper: Morris inorder traversal, O(1) extra memory. Before going left, it makes
// the rightmost node of the left subtree (the inorder predecessor) point back to the current node,
// follows that thread back up later, and removes it again, so the tree ends as it started.
// Run: java --source 21 Morris.java
import java.util.*;

public class Morris {
    static List<Integer> morrisInorder(TreeNode root) {
        List<Integer> order = new ArrayList<>();
        TreeNode node = root;
        while (node != null) {
            if (node.left == null) {
                order.add(node.val);                 // nothing on the left: visit, go right
                node = node.right;
                continue;
            }
            TreeNode pred = node.left;               // the rightmost node of the left subtree
            while (pred.right != null && pred.right != node) pred = pred.right;
            if (pred.right == null) {
                pred.right = node;                   // first arrival: leave a thread back to node
                node = node.left;
            } else {
                pred.right = null;                   // second arrival, via the thread: remove it,
                order.add(node.val);                 // the left subtree is done, so visit node
                node = node.right;
            }
        }
        return order;
    }

    static void in(TreeNode n, List<Integer> out) { if (n == null) return; in(n.left, out); out.add(n.val); in(n.right, out); }

    static String show(TreeNode root) {
        List<Integer> out = new ArrayList<>();
        List<TreeNode> queue = new ArrayList<>();
        queue.add(root);
        for (int i = 0; i < queue.size(); i++) {
            TreeNode n = queue.get(i);
            out.add(n == null ? null : n.val);
            if (n != null) { queue.add(n.left); queue.add(n.right); }
        }
        while (!out.isEmpty() && out.getLast() == null) out.removeLast();
        return out.toString();
    }

    public static void main(String[] args) {
        TreeNode root = new TreeNode(50,
                new TreeNode(30, new TreeNode(20), new TreeNode(40)),
                new TreeNode(70, null, new TreeNode(80)));
        String before = show(root);
        List<Integer> expected = new ArrayList<>();
        in(root, expected);
        List<Integer> morris = morrisInorder(root);
        System.out.println("Morris inorder: " + morris + "  matches recursion: " + morris.equals(expected));
        System.out.println("tree restored:  " + show(root).equals(before) + "  " + show(root));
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
