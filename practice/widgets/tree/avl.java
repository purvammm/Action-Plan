// Mirror of the tree/avl engine (src/app/widgets/tree.js): AVL inserts, the textbook recursive
// version. Each node stores its height (a leaf has height 1); on the way back up every node on
// the path updates its height and its balance factor height(left) - height(right), and a factor
// of +2 or -2 is fixed by a right, left, left-right or right-left rotation. A value already in the
// tree is not added again. "tree" is the whole tree in LeetCode's level-order form: the hidden
// treeRoot is the root that insertAll holds while insert runs, set on a // @step line.
// Check: node tools/verify-widgets.mjs --only tree/avl
import java.util.*;

class Avl {
    static Node treeRoot;

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            treeRoot = null;
            insertAll(in.ints("values"));
        });
    }

    /** The tree in LeetCode's level-order form, trailing nulls removed. */
    static List<Integer> serialize(Node root) {
        List<Integer> out = new ArrayList<>();
        List<Node> queue = new ArrayList<>();
        queue.add(root);
        for (int i = 0; i < queue.size(); i++) {
            Node n = queue.get(i);
            if (n == null) { out.add(null); continue; }
            out.add(n.val);
            queue.add(n.left);
            queue.add(n.right);
        }
        while (!out.isEmpty() && out.get(out.size() - 1) == null) out.remove(out.size() - 1);
        return out;
    }

    // @code-start
    static class Node {
        int val;
        int height = 1;
        Node left, right;

        Node(int val) {
            this.val = val;
        }
    }

    static Node insertAll(int[] values) {
        Node root = null;
        Steps.after("Start with an empty tree", "tree", serialize(root)); // @step
        for (int value : values) {
            treeRoot = root; // @step
            root = insert(root, value);
            Steps.after("The value is in and the tree is balanced", "value", value, "tree", serialize(root)); // @step
        }
        return root;
    }

    static Node insert(Node node, int value) {
        if (node != null) Steps.after("Walk down by comparing", "value", value, "node", node.val, "tree", serialize(treeRoot)); // @step
        if (node == null) {
            return new Node(value);
        }
        if (value < node.val) {
            node.left = insert(node.left, value);
        } else if (value > node.val) {
            node.right = insert(node.right, value);
        } else {
            Steps.before("Walk down by comparing", "value", value, "node", node.val, "tree", serialize(treeRoot)); // @step
            return node;
        }
        update(node);
        int balance = height(node.left) - height(node.right);
        Steps.after("Update the height and balance", "value", value, "node", node.val, "height", node.height, "balance", balance, "tree", serialize(treeRoot)); // @step
        if (balance > 1 && value < node.left.val) {
            Steps.before("Rotate when the balance is off", "value", value, "node", node.val, "balance", balance, "rotation", "right", "tree", serialize(treeRoot)); // @step
            return rotateRight(node);
        }
        if (balance < -1 && value > node.right.val) {
            Steps.before("Rotate when the balance is off", "value", value, "node", node.val, "balance", balance, "rotation", "left", "tree", serialize(treeRoot)); // @step
            return rotateLeft(node);
        }
        if (balance > 1) {
            Steps.before("Rotate when the balance is off", "value", value, "node", node.val, "balance", balance, "rotation", "left-right", "tree", serialize(treeRoot)); // @step
            node.left = rotateLeft(node.left);
            Steps.after("Rotate when the balance is off", "value", value, "node", node.val, "balance", balance, "rotation", "left-right", "tree", serialize(treeRoot)); // @step
            return rotateRight(node);
        }
        if (balance < -1) {
            Steps.before("Rotate when the balance is off", "value", value, "node", node.val, "balance", balance, "rotation", "right-left", "tree", serialize(treeRoot)); // @step
            node.right = rotateRight(node.right);
            Steps.after("Rotate when the balance is off", "value", value, "node", node.val, "balance", balance, "rotation", "right-left", "tree", serialize(treeRoot)); // @step
            return rotateLeft(node);
        }
        return node;
    }

    static Node rotateRight(Node y) {
        Node x = y.left;
        y.left = x.right;
        x.right = y;
        update(y);
        update(x);
        return x;
    }

    static Node rotateLeft(Node x) {
        Node y = x.right;
        x.right = y.left;
        y.left = x;
        update(x);
        update(y);
        return y;
    }

    static int height(Node n) {
        return n == null ? 0 : n.height;
    }

    static void update(Node n) {
        n.height = 1 + Math.max(height(n.left), height(n.right));
    }
    // @code-end
}
