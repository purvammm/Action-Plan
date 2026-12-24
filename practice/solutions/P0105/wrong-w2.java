// Wrong version w2 of P0105: Left-subtree size measured from index 0 (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    private final Map<Integer, Integer> inorderIndex = new HashMap<>();

    public TreeNode buildTree(int[] preorder, int[] inorder) {
        for (int i = 0; i < inorder.length; i++) inorderIndex.put(inorder[i], i);
        return build(preorder, 0, preorder.length - 1, 0, inorder.length - 1);
    }

    private TreeNode build(int[] pre, int preLo, int preHi, int inLo, int inHi) {
        if (preLo > preHi || inLo > inHi) return null;
        TreeNode root = new TreeNode(pre[preLo]);
        int mid = inorderIndex.get(root.val);
        int leftSize = mid;                            // should be mid - inLo
        root.left = build(pre, preLo + 1, preLo + leftSize, inLo, mid - 1);
        root.right = build(pre, preLo + leftSize + 1, preHi, mid + 1, inHi);
        return root;
    }
}
