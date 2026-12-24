import java.util.*;

// Lesson 14.2 · Traversals. A traversal call returns nothing: it appends its subtree's values to
// one shared list. The three recursive orders differ only in where the visit line sits. The stack
// versions keep, on the heap, exactly the nodes the recursion would be waiting on.
class Traversals {

    static void preorder(TreeNode node, List<Integer> out) {   // node, left, right
        if (node == null) return;
        out.add(node.val);
        preorder(node.left, out);
        preorder(node.right, out);
    }

    static void inorder(TreeNode node, List<Integer> out) {    // left, node, right
        if (node == null) return;
        inorder(node.left, out);
        out.add(node.val);
        inorder(node.right, out);
    }

    static void postorder(TreeNode node, List<Integer> out) {  // left, right, node
        if (node == null) return;
        postorder(node.left, out);
        postorder(node.right, out);
        out.add(node.val);
    }

    // Invariant: out + (the preorder of each stacked subtree, from the top down) == preorder(root).
    static List<Integer> preorderStack(TreeNode root) {
        List<Integer> out = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        if (root != null) stack.push(root);                    // ArrayDeque refuses null
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            out.add(node.val);
            if (node.right != null) stack.push(node.right);    // right first, so that
            if (node.left != null) stack.push(node.left);      // left comes off first
        }
        return out;
    }

    // Invariant: out + inorder(node) + (for each stacked s, top first: s, then inorder(s.right))
    //            == inorder(root). A stacked node is waiting for its own visit and its right side.
    static List<Integer> inorderStack(TreeNode root) {
        List<Integer> out = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        TreeNode node = root;
        while (node != null || !stack.isEmpty()) {
            while (node != null) {                             // push the left spine
                stack.push(node);
                node = node.left;
            }
            node = stack.pop();                                // its left subtree is done
            out.add(node.val);                                 // what varies: the visit
            node = node.right;                                 // then its right subtree
        }
        return out;
    }

    // Postorder with a "last visited" pointer: the top of the stack is visited only after its
    // right subtree, which is the case when it has none or when that subtree's root was just visited.
    static List<Integer> postorderStack(TreeNode root) {
        List<Integer> out = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        TreeNode node = root, last = null;
        while (node != null || !stack.isEmpty()) {
            while (node != null) {
                stack.push(node);
                node = node.left;
            }
            TreeNode top = stack.peek();
            if (top.right != null && top.right != last) {
                node = top.right;                              // its right subtree is not done
            } else {
                stack.pop();
                out.add(top.val);
                last = top;
            }
        }
        return out;
    }

    // Postorder as the reverse of a "node, right, left" preorder; addFirst does the reversing.
    static List<Integer> postorderReversed(TreeNode root) {
        Deque<Integer> out = new ArrayDeque<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        if (root != null) stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            out.addFirst(node.val);
            if (node.left != null) stack.push(node.left);
            if (node.right != null) stack.push(node.right);
        }
        return new ArrayList<>(out);
    }

    // One loop for all three orders: a frame is (node, ready). When a frame that is not ready comes
    // off, push its parts in reverse of the wanted order; a ready frame is visited.
    record Frame(TreeNode node, boolean ready) {}

    static List<Integer> anyOrder(TreeNode root, String order) {
        List<Integer> out = new ArrayList<>();
        Deque<Frame> stack = new ArrayDeque<>();
        if (root != null) stack.push(new Frame(root, false));
        while (!stack.isEmpty()) {
            Frame f = stack.pop();
            TreeNode n = f.node();
            if (f.ready()) { out.add(n.val); continue; }
            Frame self = new Frame(n, true);
            Frame left = n.left == null ? null : new Frame(n.left, false);
            Frame right = n.right == null ? null : new Frame(n.right, false);
            List<Frame> parts = switch (order) {               // the wanted order, first to last
                case "pre" -> Arrays.asList(self, left, right);
                case "in" -> Arrays.asList(left, self, right);
                default -> Arrays.asList(left, right, self);   // "post"
            };
            for (int i = parts.size() - 1; i >= 0; i--) if (parts.get(i) != null) stack.push(parts.get(i));
        }
        return out;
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
