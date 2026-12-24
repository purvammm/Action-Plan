class Solution {
    // Deletes key from the search tree rooted at root, if it is there, and returns the root of the
    // resulting subtree, which the caller links back in. Every other key stays, in search order.
    public TreeNode deleteNode(TreeNode root, int key) {
        if (root == null) { Trace.row("at node", "null", "key", key, "decision", "not in this subtree: nothing to delete"); return null; } // @trace
        if (root == null) return null;                                       // key not in the tree
        if (key < root.val) Trace.row("at node", root.val, "key", key, "decision", "key is smaller: delete it on the left"); // @trace
        if (key > root.val) Trace.row("at node", root.val, "key", key, "decision", "key is larger: delete it on the right"); // @trace
        if (key < root.val) root.left = deleteNode(root.left, key);         // it can only be on the left
        else if (key > root.val) root.right = deleteNode(root.right, key);  // or only on the right
        else {
            if (root.left == null || root.right == null) Trace.row("at node", root.val, "key", key, "decision", root.left == null && root.right == null ? "found a leaf: remove it" : "found, one child: that child takes its place"); // @trace
            if (root.left == null) return root.right;                       // zero or one child:
            if (root.right == null) return root.left;                       // the other side moves up
            TreeNode successor = root.right;                                 // two children: the smallest
            while (successor.left != null) successor = successor.left;      // key on the right
            Trace.row("at node", root.val, "key", key, "decision", "found, two children: copy the successor " + successor.val + " up, then delete " + successor.val + " on the right"); // @trace
            root.val = successor.val;                                        // copy it up,
            root.right = deleteNode(root.right, successor.val);             // then remove it below
        }
        return root;
    }
}
