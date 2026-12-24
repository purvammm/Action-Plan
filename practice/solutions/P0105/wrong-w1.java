// Wrong version w1 of P0105: Building the right subtree first (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    private int[] preorder;
    private Map<Integer, Integer> inorderIndex;        // value -> its position in inorder
    private int next;                                  // preorder index of the next root to place

    public TreeNode buildTree(int[] preorder, int[] inorder) {
        this.preorder = preorder;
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
        root.right = build(mid + 1, hi);               // takes preorder values that belong on the left
        root.left = build(lo, mid - 1);
        return root;
    }
}
