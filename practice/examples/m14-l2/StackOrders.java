// Lesson 14.2 · Test the stack versions against the recursive ones, the way the course harness
// stress-tests a solution: 1 000 random trees of up to 12 nodes from a fixed seed. One planted bug
// (preorder that pushes the left child first) shows what a mismatch report looks like.
// Run: java --source 21 StackOrders.java
import java.util.*;

public class StackOrders {
    static void pre(TreeNode n, List<Integer> out) { if (n == null) return; out.add(n.val); pre(n.left, out); pre(n.right, out); }
    static void in(TreeNode n, List<Integer> out) { if (n == null) return; in(n.left, out); out.add(n.val); in(n.right, out); }
    static void post(TreeNode n, List<Integer> out) { if (n == null) return; post(n.left, out); post(n.right, out); out.add(n.val); }

    static List<Integer> preStack(TreeNode root, boolean leftFirst) {
        List<Integer> order = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        if (root != null) stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            order.add(node.val);
            TreeNode first = leftFirst ? node.left : node.right;    // the planted bug swaps these
            TreeNode second = leftFirst ? node.right : node.left;
            if (first != null) stack.push(first);
            if (second != null) stack.push(second);
        }
        return order;
    }

    static List<Integer> inStack(TreeNode root) {
        List<Integer> order = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        TreeNode node = root;
        while (node != null || !stack.isEmpty()) {
            while (node != null) { stack.push(node); node = node.left; }
            node = stack.pop();
            order.add(node.val);
            node = node.right;
        }
        return order;
    }

    // Postorder with the "last visited" pointer.
    static List<Integer> postStack(TreeNode root) {
        List<Integer> order = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        TreeNode node = root, last = null;
        while (node != null || !stack.isEmpty()) {
            while (node != null) { stack.push(node); node = node.left; }
            TreeNode top = stack.peek();
            if (top.right != null && top.right != last) node = top.right;
            else { stack.pop(); order.add(top.val); last = top; }
        }
        return order;
    }

    // Postorder as a reversed "node, right, left" preorder: addFirst builds the reversal.
    static List<Integer> postReversed(TreeNode root) {
        Deque<Integer> order = new ArrayDeque<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        if (root != null) stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            order.addFirst(node.val);
            if (node.left != null) stack.push(node.left);
            if (node.right != null) stack.push(node.right);
        }
        return new ArrayList<>(order);
    }

    // A random tree: each new node hangs from the first free slot met on a random walk from the root.
    static TreeNode randomTree(Random rnd, int n) {
        if (n == 0) return null;
        TreeNode root = new TreeNode(1);
        for (int v = 2; v <= n; v++) {
            TreeNode cur = root, node = new TreeNode(v);
            while (true) {
                if (rnd.nextBoolean()) { if (cur.left == null) { cur.left = node; break; } cur = cur.left; }
                else { if (cur.right == null) { cur.right = node; break; } cur = cur.right; }
            }
        }
        return root;
    }

    public static void main(String[] args) {
        Random rnd = new Random(14);
        int[] agree = new int[5];
        String firstMismatch = null;
        int trials = 1000;
        for (int t = 1; t <= trials; t++) {
            TreeNode root = randomTree(rnd, rnd.nextInt(13));
            List<Integer> p = new ArrayList<>(), i = new ArrayList<>(), q = new ArrayList<>();
            pre(root, p); in(root, i); post(root, q);
            if (p.equals(preStack(root, false))) agree[0]++;
            if (i.equals(inStack(root))) agree[1]++;
            if (q.equals(postStack(root))) agree[2]++;
            if (q.equals(postReversed(root))) agree[3]++;
            List<Integer> bug = preStack(root, true);
            if (p.equals(bug)) agree[4]++;
            else if (firstMismatch == null) firstMismatch = "trial " + t + ": expected " + p + ", got " + bug;
        }
        System.out.println("preorder, right pushed first:   " + agree[0] + " of " + trials + " agree");
        System.out.println("inorder, left spine:            " + agree[1] + " of " + trials + " agree");
        System.out.println("postorder, last-visited check:  " + agree[2] + " of " + trials + " agree");
        System.out.println("postorder, reversed preorder:   " + agree[3] + " of " + trials + " agree");
        System.out.println("planted bug, left pushed first: " + agree[4] + " of " + trials + " agree");
        System.out.println("  first mismatch, " + firstMismatch);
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
