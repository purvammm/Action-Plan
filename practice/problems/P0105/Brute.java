import java.util.*;

class Brute {
    // The textbook recursion on copies: the first preorder value is the root; find it in the
    // in-order array by a linear scan, split both arrays into fresh copies and recurse.
    // O(n^2) time and copying in the worst case.
    public TreeNode buildTree(int[] preorder, int[] inorder) {
        if (preorder.length == 0) return null;
        TreeNode root = new TreeNode(preorder[0]);
        int mid = 0;
        while (inorder[mid] != preorder[0]) mid++;
        root.left = buildTree(Arrays.copyOfRange(preorder, 1, mid + 1), Arrays.copyOfRange(inorder, 0, mid));
        root.right = buildTree(Arrays.copyOfRange(preorder, mid + 1, preorder.length), Arrays.copyOfRange(inorder, mid + 1, inorder.length));
        return root;
    }
}
