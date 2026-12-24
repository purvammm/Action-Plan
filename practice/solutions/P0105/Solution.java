import java.util.*;

class Solution {
    private int[] preorder;
    private int[] inorder; // @trace
    private Map<Integer, Integer> inorderIndex;        // value -> its position in inorder
    private int next;                                  // preorder index of the next root to place

    public TreeNode buildTree(int[] preorder, int[] inorder) {
        this.preorder = preorder;
        this.inorder = inorder; // @trace
        next = 0;
        inorderIndex = new HashMap<>();
        for (int i = 0; i < inorder.length; i++) inorderIndex.put(inorder[i], i);
        return build(0, inorder.length - 1);
    }

    // Builds and returns the subtree whose in-order traversal is inorder[lo..hi]. Its preorder
    // traversal starts at preorder[next]; when the call returns, next has moved just past it.
    private TreeNode build(int lo, int hi) {
        if (lo > hi) return null;                      // an empty range is an empty subtree
        TreeNode root = new TreeNode(preorder[next++]);    // preorder lists the root first
        int mid = inorderIndex.get(root.val);          // in-order: left part, root, right part
        Trace.row("root (from preorder)", root.val, "preorder index", next - 1, "subtree's in-order", Arrays.copyOfRange(inorder, lo, hi + 1), "left part", Arrays.copyOfRange(inorder, lo, mid), "right part", Arrays.copyOfRange(inorder, mid + 1, hi + 1)); // @trace
        root.left = build(lo, mid - 1);                // the left subtree's preorder comes next,
        root.right = build(mid + 1, hi);               // then the right subtree's
        return root;
    }
}
