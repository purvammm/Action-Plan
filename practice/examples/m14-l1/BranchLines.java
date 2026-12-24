// Lesson 14.1 · Rail Saathi's branch lines out of one hub as a binary tree. Each method answers one
// question about a subtree, and its first comment says exactly what a call returns.
// Run: java --source 21 BranchLines.java
import java.util.*;

public class BranchLines {
    // size(node) returns the number of stations in node's subtree, and 0 for the empty subtree.
    static int size(TreeNode node) {
        if (node == null) return 0;
        return 1 + size(node.left) + size(node.right);
    }

    // boardings(node) returns the total daily boardings in node's subtree (long, so big networks
    // cannot overflow the sum).
    static long boardings(TreeNode node) {
        if (node == null) return 0;
        return node.val + boardings(node.left) + boardings(node.right);
    }

    // termini(node) returns the number of leaves (stations where a line ends) in node's subtree.
    static int termini(TreeNode node) {
        if (node == null) return 0;                            // the empty subtree first
        if (node.left == null && node.right == null) return 1; // then a leaf, as an extra case
        return termini(node.left) + termini(node.right);
    }

    // same(a, b) returns true when the two subtrees have the same shape and the same values.
    static boolean same(TreeNode a, TreeNode b) {
        if (a == null || b == null) return a == b;            // both empty: true; one empty: false
        return a.val == b.val && same(a.left, b.left) && same(a.right, b.right);
    }

    // contains(root, part) returns true when some node of root's tree, together with everything
    // below it, is an exact copy of part.
    static boolean contains(TreeNode root, TreeNode part) {
        if (root == null) return part == null;
        return same(root, part) || contains(root.left, part) || contains(root.right, part);
    }

    // mirror(node) swaps left and right everywhere in node's subtree and returns its root.
    static TreeNode mirror(TreeNode node) {
        if (node == null) return null;
        TreeNode left = mirror(node.left);                    // read both children
        TreeNode right = mirror(node.right);                  // before overwriting either
        node.left = right;
        node.right = left;
        return node;
    }

    public static void main(String[] args) {
        // Daily boardings, in hundreds, at the hub and the stations on its branch lines.
        TreeNode hub = build(12, 7, 9, 3, 5, null, 4, null, null, 1);
        System.out.println("network:   " + show(hub));
        System.out.println("stations:  " + size(hub));
        System.out.println("boardings: " + boardings(hub) + " hundred a day");
        System.out.println("termini:   " + termini(hub));

        TreeNode copy = build(12, 7, 9, 3, 5, null, 4, null, null, 1);
        System.out.println("same as the depot's copy: " + same(hub, copy));
        copy.right.right.val = 6;                             // one station's figure changes
        System.out.println("after one change:         " + same(hub, copy));

        System.out.println("contains [9, null, 4]: " + contains(hub, build(9, null, 4)));
        System.out.println("contains [7, 3, 5]:    " + contains(hub, build(7, 3, 5)));

        System.out.println("mirrored:  " + show(mirror(hub)));
    }

    // ---------------------------------------------------------------- helpers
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

    // The same level-order form back, with the trailing nulls removed.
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
