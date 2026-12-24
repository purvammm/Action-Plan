import java.util.*;

// Lesson 14.1 · Trees and recursion. Every method starts with one sentence that says what a call
// returns for node's subtree. The base case is the empty subtree (null), never only the leaf; the
// two calls on the children are trusted to keep the same promise; one line combines.
class TreeRecursion {

    // The shape. Invariant: size(node) == the number of nodes in node's subtree, size(null) == 0,
    // so size(node) == 1 + size(node.left) + size(node.right).
    static int size(TreeNode node) {
        if (node == null) return 0;                    // what varies: the answer for the empty tree
        int left = size(node.left);                    // trust the calls on the two subtrees
        int right = size(node.right);
        return 1 + left + right;                       // what varies: the combining line
    }

    // sum(node) returns the total of the values in node's subtree; long, because n values of
    // 10^9 overflow an int.
    static long sum(TreeNode node) {
        if (node == null) return 0;
        return node.val + sum(node.left) + sum(node.right);
    }

    // leaves(node) returns the number of leaves in node's subtree. The leaf test comes after the
    // null test, as an extra case.
    static int leaves(TreeNode node) {
        if (node == null) return 0;
        if (node.left == null && node.right == null) return 1;
        return leaves(node.left) + leaves(node.right);
    }

    // same(a, b) returns true when the two subtrees have the same shape and the same values.
    static boolean same(TreeNode a, TreeNode b) {
        if (a == null || b == null) return a == b;    // equal only if both are empty
        return a.val == b.val && same(a.left, b.left) && same(a.right, b.right);
    }

    // mirrorImages(a, b) returns true when b's subtree is the mirror image of a's: the pairs that
    // must match are a.left with b.right and a.right with b.left (a tree is symmetric when
    // mirrorImages(root.left, root.right)).
    static boolean mirrorImages(TreeNode a, TreeNode b) {
        if (a == null || b == null) return a == b;
        return a.val == b.val && mirrorImages(a.left, b.right) && mirrorImages(a.right, b.left);
    }

    // contains(root, part) returns true when some node of root's tree, with everything below it,
    // is an exact copy of part. O(n * m) in the worst case.
    static boolean contains(TreeNode root, TreeNode part) {
        if (root == null) return part == null;
        return same(root, part) || contains(root.left, part) || contains(root.right, part);
    }

    // mirror(node) swaps left and right everywhere in node's subtree and returns its root.
    static TreeNode mirror(TreeNode node) {
        if (node == null) return null;
        TreeNode left = mirror(node.left);             // read both children before
        TreeNode right = mirror(node.right);           // overwriting either of them
        node.left = right;
        node.right = left;
        return node;
    }

    // For trees that may be chains of 10^5 nodes on a judge with the default stack (1 MB on Linux/x64): the same
    // count with an explicit stack on the heap (lesson 14.2).
    // Invariant: count + (nodes in the subtrees still on the stack) == size(root).
    static int sizeWithStack(TreeNode root) {
        int count = 0;
        Deque<TreeNode> stack = new ArrayDeque<>();
        if (root != null) stack.push(root);            // ArrayDeque refuses null
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            count++;
            if (node.right != null) stack.push(node.right);
            if (node.left != null) stack.push(node.left);
        }
        return count;
    }
}

// LeetCode's TreeNode, as in every stub of this module.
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
