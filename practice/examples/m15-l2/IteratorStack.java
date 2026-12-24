import java.util.*;

// Lesson 15.2 · The in-order iterator's stack on a balanced tree of 15 train numbers.
// Run: java --source 21 IteratorStack.java
public class IteratorStack {
    static final class Node {
        int key;
        Node left, right;
        Node(int key) { this.key = key; }
    }

    static Node build(int[] sorted, int lo, int hi) {
        if (lo > hi) return null;
        int mid = lo + (hi - lo) / 2;
        Node n = new Node(sorted[mid]);
        n.left = build(sorted, lo, mid - 1);
        n.right = build(sorted, mid + 1, hi);
        return n;
    }

    public static void main(String[] args) {
        int[] sorted = new int[15];
        for (int i = 0; i < 15; i++) sorted[i] = 1000 + 500 * i;
        Node root = build(sorted, 0, sorted.length - 1);

        Deque<Node> stack = new ArrayDeque<>();
        for (Node n = root; n != null; n = n.left) stack.push(n);
        for (int call = 1; call <= 4; call++) {
            Node n = stack.pop();
            for (Node m = n.right; m != null; m = m.left) stack.push(m);
            List<Integer> keys = new ArrayList<>();
            for (Node m : stack) keys.add(m.key);
            System.out.println("next() #" + call + " = " + n.key + ", stack " + keys);
        }
    }
}
