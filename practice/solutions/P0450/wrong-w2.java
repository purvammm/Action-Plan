// Wrong version w2 of P0450: Two children: moving the right child up (generated from the reference by tools/run-java.mjs)
class Solution {
    // Deletes key from the search tree rooted at root, if it is there, and returns the root of the
    // resulting subtree, which the caller links back in. Every other key stays, in search order.
    public TreeNode deleteNode(TreeNode root, int key) {
        if (root == null) return null;                                       // key not in the tree
        if (key < root.val) root.left = deleteNode(root.left, key);         // it can only be on the left
        else if (key > root.val) root.right = deleteNode(root.right, key);  // or only on the right
        else {
            if (root.left == null) return root.right;                       // zero or one child:
            if (root.right == null) return root.left;                       // the other side moves up
            return root.right;                                               // the left subtree is dropped
        }
        return root;
    }
}
