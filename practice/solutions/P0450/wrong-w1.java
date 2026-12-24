// Wrong version w1 of P0450: Ignoring the returned subtree root (generated from the reference by tools/run-java.mjs)
class Solution {
    // Deletes key from the search tree rooted at root, if it is there, and returns the root of the
    // resulting subtree, which the caller links back in. Every other key stays, in search order.
    public TreeNode deleteNode(TreeNode root, int key) {
        if (root == null) return null;                                       // key not in the tree
        if (key < root.val) deleteNode(root.left, key);                     // the returned root is dropped
        else if (key > root.val) deleteNode(root.right, key);
        else {
            if (root.left == null) return root.right;                       // zero or one child:
            if (root.right == null) return root.left;                       // the other side moves up
            TreeNode successor = root.right;                                 // two children: the smallest
            while (successor.left != null) successor = successor.left;      // key on the right
            root.val = successor.val;                                        // copy it up,
            root.right = deleteNode(root.right, successor.val);             // then remove it below
        }
        return root;
    }
}
