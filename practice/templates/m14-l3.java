import java.util.*;

// Lesson 14.3 · Level order. One queue loop; freeze the queue's size at the start of each round,
// and that many polls are exactly one level. Variations change only what a round records.
class LevelOrder {

    // Invariant: at the start of each round the queue holds exactly the nodes of one level, left to
    // right; children offered during the round form the next level, behind them.
    static List<List<Integer>> levels(TreeNode root) {
        List<List<Integer>> out = new ArrayList<>();
        Deque<TreeNode> queue = new ArrayDeque<>();
        if (root != null) queue.offer(root);                   // ArrayDeque refuses null
        while (!queue.isEmpty()) {
            int size = queue.size();                           // read once, before the polls
            List<Integer> level = new ArrayList<>(size);
            for (int k = 0; k < size; k++) {
                TreeNode node = queue.poll();
                level.add(node.val);                           // what varies: what a round records
                if (node.left != null) queue.offer(node.left);
                if (node.right != null) queue.offer(node.right);
            }
            out.add(level);
        }
        return out;
    }

    // Zigzag: the queue order never changes; odd levels are written from the front.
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

    // Right side view: the last node of each round.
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

    // Minimum depth in nodes: the first leaf polled ends the search, level by level.
    static int minDepth(TreeNode root) {
        if (root == null) return 0;
        Deque<TreeNode> queue = new ArrayDeque<>();
        queue.offer(root);
        for (int depth = 1; ; depth++) {
            int size = queue.size();
            for (int k = 0; k < size; k++) {
                TreeNode node = queue.poll();
                if (node.left == null && node.right == null) return depth;
                if (node.left != null) queue.offer(node.left);
                if (node.right != null) queue.offer(node.right);
            }
        }
    }

    // Levels with a depth parameter instead of a queue: preorder meets each level left to right.
    static void levelsByDepth(TreeNode node, int depth, List<List<Integer>> out) {
        if (node == null) return;
        if (depth == out.size()) out.add(new ArrayList<>());
        out.get(depth).add(node.val);
        levelsByDepth(node.left, depth + 1, out);
        levelsByDepth(node.right, depth + 1, out);
    }

    // Width with heap indices (children of i are 2i + 1 and 2i + 2), re-based every level so that
    // indices stay below twice the level's width instead of doubling with the depth.
    record Item(TreeNode node, long index) {}

    static long width(TreeNode root) {
        if (root == null) return 0;
        long best = 0;
        Deque<Item> queue = new ArrayDeque<>();
        queue.offer(new Item(root, 0));
        while (!queue.isEmpty()) {
            int size = queue.size();
            long first = queue.peekFirst().index(), last = queue.peekLast().index();
            best = Math.max(best, last - first + 1);           // gaps between the ends count
            for (int k = 0; k < size; k++) {
                Item it = queue.poll();
                long i = it.index() - first;                   // re-base
                if (it.node().left != null) queue.offer(new Item(it.node().left, 2 * i + 1));
                if (it.node().right != null) queue.offer(new Item(it.node().right, 2 * i + 2));
            }
        }
        return best;
    }

    // Next pointers on a perfect tree with O(1) extra memory (LeetCode 116's Node class).
    // Invariant: when the outer loop reaches a level, that level is already linked left to right.
    static class Node {
        int val;
        Node left, right, next;
        Node(int val) { this.val = val; }
    }

    static Node connect(Node root) {
        for (Node leftmost = root; leftmost != null && leftmost.left != null; leftmost = leftmost.left) {
            for (Node node = leftmost; node != null; node = node.next) {
                node.left.next = node.right;
                node.right.next = node.next == null ? null : node.next.left;
            }
        }
        return root;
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
