// Lesson 14.3 · Try it: linking next pointers without checking for the end of the level.
// Run: java --source 21 NextBug.java
public class NextBug {
    static class Node {
        int val;
        Node left, right, next;
        Node(int val, Node left, Node right) { this.val = val; this.left = left; this.right = right; }
    }

    static Node connect(Node root, boolean checkEnd) {
        Node leftmost = root;
        while (leftmost != null && leftmost.left != null) {
            for (Node node = leftmost; node != null; node = node.next) {
                node.left.next = node.right;
                if (checkEnd) node.right.next = node.next == null ? null : node.next.left;
                else node.right.next = node.next.left;             // fails at the last node of a level
            }
            leftmost = leftmost.left;
        }
        return root;
    }

    static Node tree() {
        return new Node(1, new Node(2, new Node(4, null, null), new Node(5, null, null)),
                new Node(3, new Node(6, null, null), new Node(7, null, null)));
    }

    public static void main(String[] args) {
        try {
            connect(tree(), false);
            System.out.println("buggy: no exception");
        } catch (NullPointerException e) {
            System.out.println("buggy: NullPointerException");
        }
        Node root = connect(tree(), true);
        System.out.println("fixed: 4 -> " + root.left.left.next.val + " -> " + root.left.left.next.next.val
                + " -> " + root.left.left.next.next.next.val + " -> " + root.left.left.next.next.next.next);
    }
}
