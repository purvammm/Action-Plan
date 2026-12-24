import java.util.*;

// Lesson 15.1 · A check that compares every node only with its two children, on three trees.
// The in-order sequence shows which trees really are search trees.
// Run: java --source 21 ParentCheck.java
public class ParentCheck {
    static final class Node {
        int key;
        Node left, right;
        Node(int key) { this.key = key; }
    }

    static Node build(Integer... level) {                      // LeetCode's level order, nulls for gaps
        Node root = new Node(level[0]);
        ArrayDeque<Node> queue = new ArrayDeque<>(List.of(root));
        for (int i = 1; i < level.length; i += 2) {
            Node n = queue.poll();
            if (level[i] != null) queue.add(n.left = new Node(level[i]));
            if (i + 1 < level.length && level[i + 1] != null) queue.add(n.right = new Node(level[i + 1]));
        }
        return root;
    }

    // Only parent and child: not enough, as tree A shows.
    static boolean childrenInOrder(Node n) {
        if (n == null) return true;
        if (n.left != null && n.left.key >= n.key) return false;
        if (n.right != null && n.right.key <= n.key) return false;
        return childrenInOrder(n.left) && childrenInOrder(n.right);
    }

    static void inorder(Node n, List<Integer> out) {
        if (n == null) return;
        inorder(n.left, out);
        out.add(n.key);
        inorder(n.right, out);
    }

    public static void main(String[] args) {
        Map<String, Node> trees = new LinkedHashMap<>();
        trees.put("A", build(5100, 3200, 7400, 2100, 5500, 6200, 8500));
        trees.put("B", build(5100, 3200, 7400, 2100, 4300, 6200, 8500));
        trees.put("C", build(5100, 3200, 7400, 2100, 4300, 8000, 8500));
        for (var e : trees.entrySet()) {
            List<Integer> order = new ArrayList<>();
            inorder(e.getValue(), order);
            System.out.println(e.getKey() + ": children check says " + childrenInOrder(e.getValue()) + ", in-order " + order);
        }
    }
}
