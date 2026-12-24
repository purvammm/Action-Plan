// Lesson 14.3 · Rail Saathi announces a disruption level by level: the hub first, then every station
// one stop away, then two stops away. One queue loop with level sizes, and three questions answered
// by changing only what is recorded. Run: java --source 21 Announcements.java
import java.util.*;

public class Announcements {
    // levels(root) returns the values level by level, each level left to right.
    // Invariant: at the start of each round the queue holds exactly one whole level, left to right.
    static List<List<Integer>> levels(TreeNode root) {
        List<List<Integer>> out = new ArrayList<>();
        Deque<TreeNode> queue = new ArrayDeque<>();
        if (root != null) queue.offer(root);                   // ArrayDeque refuses null
        while (!queue.isEmpty()) {
            int size = queue.size();                           // freeze the level's size first
            List<Integer> level = new ArrayList<>(size);
            for (int k = 0; k < size; k++) {
                TreeNode node = queue.poll();
                level.add(node.val);
                if (node.left != null) queue.offer(node.left); // children join the back
                if (node.right != null) queue.offer(node.right);
            }
            out.add(level);
        }
        return out;
    }

    // zigzag(root): the same rounds; every second level is recorded right to left. The queue
    // order never changes, only where each value is written.
    static List<List<Integer>> zigzag(TreeNode root) {
        List<List<Integer>> out = new ArrayList<>();
        Deque<TreeNode> queue = new ArrayDeque<>();
        if (root != null) queue.offer(root);
        boolean leftToRight = true;
        while (!queue.isEmpty()) {
            int size = queue.size();
            Deque<Integer> level = new ArrayDeque<>();
            for (int k = 0; k < size; k++) {
                TreeNode node = queue.poll();
                if (leftToRight) level.addLast(node.val); else level.addFirst(node.val);
                if (node.left != null) queue.offer(node.left);
                if (node.right != null) queue.offer(node.right);
            }
            out.add(new ArrayList<>(level));
            leftToRight = !leftToRight;
        }
        return out;
    }

    // rightView(root): the last node polled in each round is the one seen from the right.
    static List<Integer> rightView(TreeNode root) {
        List<Integer> out = new ArrayList<>();
        Deque<TreeNode> queue = new ArrayDeque<>();
        if (root != null) queue.offer(root);
        while (!queue.isEmpty()) {
            int size = queue.size();
            for (int k = 0; k < size; k++) {
                TreeNode node = queue.poll();
                if (k == size - 1) out.add(node.val);
                if (node.left != null) queue.offer(node.left);
                if (node.right != null) queue.offer(node.right);
            }
        }
        return out;
    }

    // The same levels without a queue: a preorder that passes the depth down. Within each depth it
    // meets the nodes from left to right, because it always walks left before right.
    static void levelsByDepth(TreeNode node, int depth, List<List<Integer>> out) {
        if (node == null) return;
        if (depth == out.size()) out.add(new ArrayList<>());  // the first node at a new depth
        out.get(depth).add(node.val);
        levelsByDepth(node.left, depth + 1, out);
        levelsByDepth(node.right, depth + 1, out);
    }

    public static void main(String[] args) {
        TreeNode hub = build(12, 7, 9, 3, 5, null, 4, null, null, 1);
        System.out.println("levels:     " + levels(hub));
        System.out.println("zigzag:     " + zigzag(hub));
        System.out.println("right view: " + rightView(hub));
        List<List<Integer>> byDepth = new ArrayList<>();
        levelsByDepth(hub, 0, byDepth);
        System.out.println("depth-first levels agree: " + byDepth.equals(levels(hub)));
        System.out.println("empty network: " + levels(null) + " " + rightView(null));
    }

    // A tree from LeetCode's level-order form: values level by level, null for a missing child.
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
