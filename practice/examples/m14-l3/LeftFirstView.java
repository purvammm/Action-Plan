// Lesson 14.3 · Try it: a depth-first "right side view" that walks left before right and keeps the
// first node it meets at each depth. Run: java --source 21 LeftFirstView.java
import java.util.*;

public class LeftFirstView {
    static void view(TreeNode node, int depth, List<Integer> out, boolean rightFirst) {
        if (node == null) return;
        if (depth == out.size()) out.add(node.val);           // the first node met at this depth
        TreeNode first = rightFirst ? node.right : node.left;
        TreeNode second = rightFirst ? node.left : node.right;
        view(first, depth + 1, out, rightFirst);
        view(second, depth + 1, out, rightFirst);
    }

    public static void main(String[] args) {
        TreeNode root = new TreeNode(1, new TreeNode(2, new TreeNode(4), null), new TreeNode(3));
        List<Integer> buggy = new ArrayList<>(), fixed = new ArrayList<>();
        view(root, 0, buggy, false);
        view(root, 0, fixed, true);
        System.out.println("left first:  " + buggy);
        System.out.println("right first: " + fixed);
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
