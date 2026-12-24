// Lesson 14.2 · Rail Saathi keeps an index of train numbers in a binary search tree. The three
// depth-first orders, each written recursively (one shared list passed down) and with an explicit
// ArrayDeque stack, and what each order is good for. Run: java --source 21 Traversals.java
import java.util.*;

public class Traversals {
    // ------------------------------------------------ recursive: the visit line moves, nothing else
    // Each call returns nothing; it appends its subtree's values to order, in the named order.
    static void pre(TreeNode node, List<Integer> order) {
        if (node == null) return;
        order.add(node.val);                 // node, then left, then right
        pre(node.left, order);
        pre(node.right, order);
    }

    static void in(TreeNode node, List<Integer> order) {
        if (node == null) return;
        in(node.left, order);
        order.add(node.val);                 // left, then node, then right
        in(node.right, order);
    }

    static void post(TreeNode node, List<Integer> order) {
        if (node == null) return;
        post(node.left, order);
        post(node.right, order);
        order.add(node.val);                 // left, then right, then node
    }

    // ------------------------------------------------ explicit stacks
    // Preorder: pop, visit, push right then left, so that left comes off the stack first.
    static List<Integer> preStack(TreeNode root) {
        List<Integer> order = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        if (root != null) stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            order.add(node.val);
            if (node.right != null) stack.push(node.right);
            if (node.left != null) stack.push(node.left);
        }
        return order;
    }

    // Inorder: the stack holds the nodes whose left subtree is in progress and that are not yet
    // visited. Push the left spine; pop one, visit it, continue with its right subtree.
    static List<Integer> inStack(TreeNode root) {
        List<Integer> order = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        TreeNode node = root;
        while (node != null || !stack.isEmpty()) {
            while (node != null) {
                stack.push(node);
                node = node.left;
            }
            node = stack.pop();
            order.add(node.val);
            node = node.right;
        }
        return order;
    }

    // Postorder: peek at the top; go into its right subtree unless that was just finished.
    static List<Integer> postStack(TreeNode root) {
        List<Integer> order = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        TreeNode node = root, last = null;   // last: the node visited most recently
        while (node != null || !stack.isEmpty()) {
            while (node != null) {
                stack.push(node);
                node = node.left;
            }
            TreeNode top = stack.peek();
            if (top.right != null && top.right != last) {
                node = top.right;            // the right subtree is not done yet
            } else {
                stack.pop();                 // both subtrees are done: visit
                order.add(top.val);
                last = top;
            }
        }
        return order;
    }

    // ------------------------------------------------ a search tree built by inserts
    static TreeNode insert(TreeNode node, int key) {
        if (node == null) return new TreeNode(key);
        if (key < node.val) node.left = insert(node.left, key);
        else node.right = insert(node.right, key);
        return node;
    }

    static int height(TreeNode node) {       // in nodes
        return node == null ? 0 : 1 + Math.max(height(node.left), height(node.right));
    }

    static boolean same(TreeNode a, TreeNode b) {
        if (a == null || b == null) return a == b;
        return a.val == b.val && same(a.left, b.left) && same(a.right, b.right);
    }

    public static void main(String[] args) {
        TreeNode index = null;
        for (int train : new int[]{12951, 12009, 22953, 11463, 12267, 22957, 12430}) index = insert(index, train);

        List<Integer> pre = new ArrayList<>(), in = new ArrayList<>(), post = new ArrayList<>();
        pre(index, pre);
        in(index, in);
        post(index, post);
        System.out.println("preorder:  " + pre + "  stack agrees: " + pre.equals(preStack(index)));
        System.out.println("inorder:   " + in + "  stack agrees: " + in.equals(inStack(index)));
        System.out.println("postorder: " + post + "  stack agrees: " + post.equals(postStack(index)));

        // Preorder copies a search tree: inserting it in that order rebuilds the same shape.
        TreeNode copy = null;
        for (int train : pre) copy = insert(copy, train);
        System.out.println("rebuilt from preorder: same tree = " + same(index, copy) + ", height " + height(copy));

        // Inorder is sorted, and inserting sorted keys builds a chain.
        TreeNode chain = null;
        for (int train : in) chain = insert(chain, train);
        System.out.println("rebuilt from inorder:  same tree = " + same(index, chain) + ", height " + height(chain));
    }
}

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
