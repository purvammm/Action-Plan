// Wrong version w3 of P0105: Passing the preorder index by value (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    private int[] preorder;
    private final Map<Integer, Integer> inorderIndex = new HashMap<>();

    public TreeNode buildTree(int[] preorder, int[] inorder) {
        this.preorder = preorder;
        for (int i = 0; i < inorder.length; i++) inorderIndex.put(inorder[i], i);
        return build(0, inorder.length - 1, 0);
    }

    // next is a copy: whatever the left call consumes, the right call never sees
    private TreeNode build(int lo, int hi, int next) {
        if (lo > hi) return null;
        TreeNode root = new TreeNode(preorder[next]);
        int mid = inorderIndex.get(root.val);
        root.left = build(lo, mid - 1, next + 1);
        root.right = build(mid + 1, hi, next + 1);
        return root;
    }
}
