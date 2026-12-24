import java.util.*;

class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

class BstTemplates {
    // Invariant, for every node v: every key in v.left < v.val < every key in v.right.
    // Equivalently, every node lies strictly inside the window (lo, hi) that its ancestors set:
    // a step left from ancestor a means hi = a.val, a step right means lo = a.val.

    // Search (LeetCode 700). If key is in the tree, it is in the subtree of node: each comparison
    // discards the other side. O(h) time, O(1) space.
    static TreeNode search(TreeNode node, int key) {
        while (node != null && node.val != key) node = key < node.val ? node.left : node.right;
        return node;                                       // null: the key is absent
    }

    // Insert (LeetCode 701). The key goes exactly where an unsuccessful search falls off the tree.
    // Each call returns the root of its subtree after the change, and the caller stores it.
    static TreeNode insert(TreeNode node, int key) {
        if (node == null) return new TreeNode(key);
        if (key < node.val) node.left = insert(node.left, key);
        else if (key > node.val) node.right = insert(node.right, key);
        return node;                                       // equal: present already (what varies: duplicates)
    }

    // Delete (LeetCode 450). No child or one child: the child's subtree takes the node's place.
    // Two children: copy the in-order successor (the leftmost node of the right subtree), then
    // delete that successor from the right subtree, where it has no left child.
    static TreeNode delete(TreeNode node, int key) {
        if (node == null) return null;                     // absent: nothing changes
        if (key < node.val) node.left = delete(node.left, key);
        else if (key > node.val) node.right = delete(node.right, key);
        else if (node.left == null) return node.right;
        else if (node.right == null) return node.left;
        else {
            TreeNode s = min(node.right);
            node.val = s.val;
            node.right = delete(node.right, s.val);        // the successor's key, not the old key
        }
        return node;
    }

    static TreeNode min(TreeNode node) {                   // the leftmost node: the smallest key
        while (node.left != null) node = node.left;
        return node;
    }

    // In-order (left subtree, node, right subtree) lists a search tree's keys in increasing order.
    static void inorder(TreeNode node, List<Integer> out) {
        if (node == null) return;
        inorder(node.left, out);
        out.add(node.val);
        inorder(node.right, out);
    }

    // Insert without recursion, keeping the parent: O(1) extra space, safe on a degenerate tree
    // whose height would overflow the call stack.
    static TreeNode insertIterative(TreeNode root, int key) {
        if (root == null) return new TreeNode(key);
        TreeNode parent = null, node = root;
        while (node != null) {
            if (key == node.val) return root;
            parent = node;
            node = key < node.val ? node.left : node.right;
        }
        if (key < parent.val) parent.left = new TreeNode(key);
        else parent.right = new TreeNode(key);
        return root;
    }
}
