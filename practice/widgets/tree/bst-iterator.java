// Mirror of the tree/bst-iterator engine (src/app/widgets/tree.js): the in-order iterator of
// LeetCode 173. The stack holds the left spine of the part not yet returned, so it never holds
// more than h nodes (h = the height): next() pops the smallest node, then pushes the left spine
// of its right subtree. The driver collects every value with hasNext() and next(). The stack is
// recorded as ArrayDeque iterates it, top first, as the values of its nodes.
// Check: node tools/verify-widgets.mjs --only tree/bst-iterator
import java.util.*;

class BstIteratorMirror {
    static class TreeNode {
        int val;
        TreeNode left, right;
        TreeNode(int val) { this.val = val; }
    }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> inorder(build(in.raw("tree"))));
    }

    /** LeetCode's level-order form ([1, null, 2]) to a tree; [] is the empty tree. */
    static TreeNode build(Object raw) {
        List<?> a = (List<?>) raw;
        if (a.isEmpty() || a.get(0) == null) return null;
        TreeNode root = new TreeNode(toInt(a.get(0)));
        ArrayDeque<TreeNode> q = new ArrayDeque<>();
        q.add(root);
        int i = 1;
        while (!q.isEmpty() && i < a.size()) {
            TreeNode n = q.poll();
            if (a.get(i) != null) { n.left = new TreeNode(toInt(a.get(i))); q.add(n.left); }
            i++;
            if (i < a.size() && a.get(i) != null) { n.right = new TreeNode(toInt(a.get(i))); q.add(n.right); }
            i++;
        }
        return root;
    }
    static int toInt(Object v) { return (int) (long) (Long) v; }
    static List<Integer> vals(Deque<TreeNode> d) { List<Integer> out = new ArrayList<>(); for (TreeNode n : d) out.add(n.val); return out; }

    // @code-start
    static class BSTIterator {
        private final Deque<TreeNode> stack = new ArrayDeque<>();

        BSTIterator(TreeNode root) {
            Steps.after("Build the iterator", "stack", vals(stack)); // @step
            pushLeft(root);
        }

        boolean hasNext() {
            return !stack.isEmpty();
        }

        int next() {
            TreeNode node = stack.pop();
            Steps.after("Pop the next smallest", "node", node.val, "stack", vals(stack)); // @step
            pushLeft(node.right);
            Steps.before("Return its value", "node", node.val, "returns", node.val, "stack", vals(stack)); // @step
            return node.val;
        }

        private void pushLeft(TreeNode node) {
            while (node != null) {
                stack.push(node);
                Steps.after("Push the left spine", "node", node.val, "stack", vals(stack)); // @step
                node = node.left;
            }
        }
    }

    static List<Integer> inorder(TreeNode root) {
        BSTIterator it = new BSTIterator(root);
        List<Integer> out = new ArrayList<>();
        while (it.hasNext()) {
            out.add(it.next());
        }
        Steps.before("Return every value in order", "out", out, "stack", vals(it.stack)); // @step
        return out;
    }
    // @code-end
}
