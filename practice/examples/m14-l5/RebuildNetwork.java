// Lesson 14.5 · Rail Saathi stores two traversals of its network's station ids and rebuilds the
// tree from them, with a map from id to inorder position and one shared cursor.
// Run: java --source 21 RebuildNetwork.java
import java.util.*;

public class RebuildNetwork {
    static int[] order;                       // preorder or postorder, read through next
    static int next;                          // the shared cursor: every call moves the same one
    static Map<Integer, Integer> indexOf;     // station id -> its index in inorder

    // fromPreIn(lo, hi) returns the subtree whose inorder is inorder[lo..hi]. On entry order[next]
    // is that subtree's root, and the call consumes exactly the subtree's values, in preorder.
    static TreeNode fromPreIn(int lo, int hi) {
        if (lo > hi) return null;                         // an empty range is an empty subtree
        TreeNode root = new TreeNode(order[next++]);
        int mid = indexOf.get(root.val);                  // O(1): no search through inorder
        root.left = fromPreIn(lo, mid - 1);               // preorder lists the whole left subtree
        root.right = fromPreIn(mid + 1, hi);              // before the right one
        return root;
    }

    // From postorder and inorder: the root is the last unused postorder value, and just before it
    // comes the right subtree, so the cursor runs backwards and the right side is built first.
    static TreeNode fromPostIn(int lo, int hi) {
        if (lo > hi) return null;
        TreeNode root = new TreeNode(order[next--]);
        int mid = indexOf.get(root.val);
        root.right = fromPostIn(mid + 1, hi);
        root.left = fromPostIn(lo, mid - 1);
        return root;
    }

    static void indexInorder(int[] inorder) {
        indexOf = new HashMap<>();
        for (int i = 0; i < inorder.length; i++) indexOf.put(inorder[i], i);
    }

    public static void main(String[] args) {
        int[] preorder = {5, 2, 1, 4, 3, 8, 9};
        int[] inorder = {1, 2, 3, 4, 5, 8, 9};
        int[] postorder = {1, 3, 4, 2, 9, 8, 5};
        indexInorder(inorder);

        order = preorder;
        next = 0;
        TreeNode a = fromPreIn(0, inorder.length - 1);
        System.out.println("from preorder and inorder:  " + show(a));

        order = postorder;
        next = postorder.length - 1;
        TreeNode b = fromPostIn(0, inorder.length - 1);
        System.out.println("from postorder and inorder: " + show(b));
        System.out.println("same network: " + show(a).equals(show(b)));

        // Preorder and postorder alone cannot tell these two apart.
        TreeNode left = new TreeNode(1, new TreeNode(2), null), right = new TreeNode(1, null, new TreeNode(2));
        System.out.println(show(left) + " and " + show(right) + ": preorder " + pre(left) + " and " + pre(right)
                + ", postorder " + post(left) + " and " + post(right));
    }

    static List<Integer> pre(TreeNode n) { List<Integer> out = new ArrayList<>(); walk(n, out, true); return out; }
    static List<Integer> post(TreeNode n) { List<Integer> out = new ArrayList<>(); walk(n, out, false); return out; }
    static void walk(TreeNode n, List<Integer> out, boolean before) {
        if (n == null) return;
        if (before) out.add(n.val);
        walk(n.left, out, before);
        walk(n.right, out, before);
        if (!before) out.add(n.val);
    }

    // The tree in LeetCode's level-order form, trailing nulls removed.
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
