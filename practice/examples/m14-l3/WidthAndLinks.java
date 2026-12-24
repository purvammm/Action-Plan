// Lesson 14.3 · Two level-order tools. Width with heap indices: the root is 0 and the children of
// index i are 2i + 1 and 2i + 2, so a level's width, gaps included, is last - first + 1. Indices double
// at every level, so each level is re-based to start at 0. Then next pointers on a perfect tree with
// O(1) extra memory: walk a finished level through its next pointers to link the level below.
// Run: java --source 21 WidthAndLinks.java
import java.util.*;

public class WidthAndLinks {
    record Item(TreeNode node, long index) {}

    // width(root) returns the largest last - first + 1 over all levels, counting the missing nodes
    // between a level's two ends.
    static long width(TreeNode root) {
        if (root == null) return 0;
        long best = 0;
        Deque<Item> queue = new ArrayDeque<>();
        queue.offer(new Item(root, 0));
        while (!queue.isEmpty()) {
            int size = queue.size();
            long first = queue.peekFirst().index(), last = queue.peekLast().index();
            best = Math.max(best, last - first + 1);
            for (int k = 0; k < size; k++) {
                Item it = queue.poll();
                long i = it.index() - first;                  // re-base: this level starts at 0
                if (it.node().left != null) queue.offer(new Item(it.node().left, 2 * i + 1));
                if (it.node().right != null) queue.offer(new Item(it.node().right, 2 * i + 2));
            }
        }
        return best;
    }

    // The deepest index on a right-going chain, without re-basing, in an int.
    static int rawIndexAtDepth(int depth) {
        int index = 0;
        for (int d = 0; d < depth; d++) index = 2 * index + 2;
        return index;
    }

    // ------------------------------------------------ next pointers (LeetCode 116 uses this Node)
    static class Node {
        int val;
        Node left, right, next;
        Node(int val, Node left, Node right) { this.val = val; this.left = left; this.right = right; }
    }

    // connect(root) links every node of a perfect tree to the next node on its level.
    // Invariant: when the outer loop reaches a level, that level is already linked left to right.
    static Node connect(Node root) {
        Node leftmost = root;
        while (leftmost != null && leftmost.left != null) {
            for (Node node = leftmost; node != null; node = node.next) {   // walk the linked level
                node.left.next = node.right;                               // the two children
                node.right.next = node.next == null ? null : node.next.left; // across to the neighbour
            }
            leftmost = leftmost.left;                                      // the level below is linked
        }
        return root;
    }

    public static void main(String[] args) {
        TreeNode sparse = build(12, 7, 9, 3, null, null, 4, 1, null, null, 6);
        System.out.println("widths of [12, 7, 9, 3, null, null, 4, 1, null, null, 6]: widest level " + width(sparse));
        System.out.println("right-going chain, raw int index at depth 30: " + rawIndexAtDepth(30));
        System.out.println("right-going chain, raw int index at depth 31: " + rawIndexAtDepth(31));

        Node root = new Node(40,
                new Node(20, new Node(10, null, null), new Node(30, null, null)),
                new Node(60, new Node(50, null, null), new Node(70, null, null)));
        connect(root);
        for (Node level = root; level != null; level = level.left) {
            StringBuilder sb = new StringBuilder();
            for (Node n = level; n != null; n = n.next) sb.append(sb.length() == 0 ? "" : " -> ").append(n.val);
            System.out.println("linked level: " + sb + " -> null");
        }
    }

    static TreeNode build(Integer... level) {
        if (level.length == 0 || level[0] == null) return null;
        TreeNode root = new TreeNode(level[0]);
        ArrayDeque<TreeNode> queue = new ArrayDeque<>();
        queue.add(root);
        for (int i = 1; i < level.length; i += 2) {
            TreeNode parent = queue.poll();
            if (level[i] != null) queue.add(parent.left = new TreeNode(level[i]));
            if (i + 1 < level.length && level[i + 1] != null) queue.add(parent.right = new TreeNode(level[i + 1]));
        }
        return root;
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
