// Lesson 14.5 · A network snapshot as text for the station display boards: preorder with "#" for
// every empty subtree, read back with one shared iterator. Then flattening the tree, in place,
// into a right-linked list in preorder. Run: java --source 21 Snapshot.java
import java.util.*;

public class Snapshot {
    // write(node, sb) appends node's subtree in preorder, "#" for each empty subtree, with a comma
    // between tokens.
    static void write(TreeNode node, StringBuilder sb) {
        if (sb.length() > 0) sb.append(',');
        if (node == null) {
            sb.append('#');
            return;
        }
        sb.append(node.val);
        write(node.left, sb);
        write(node.right, sb);
    }

    static String serialise(TreeNode root) {
        StringBuilder sb = new StringBuilder();
        write(root, sb);
        return sb.toString();
    }

    // read(tokens) consumes the tokens of exactly one subtree and returns its root.
    static TreeNode read(Iterator<String> tokens) {
        String t = tokens.next();
        if (t.equals("#")) return null;
        TreeNode node = new TreeNode(Integer.parseInt(t));
        node.left = read(tokens);                        // the left subtree's tokens come first,
        node.right = read(tokens);                       // then the right subtree's
        return node;
    }

    static TreeNode deserialise(String data) {
        return read(Arrays.asList(data.split(",")).iterator());
    }

    // flatten(node) turns node's subtree into a list along the right pointers, in preorder, with
    // every left pointer null, and returns the list's last node (null for the empty subtree).
    static TreeNode flatten(TreeNode node) {
        if (node == null) return null;
        TreeNode leftTail = flatten(node.left);
        TreeNode rightTail = flatten(node.right);
        if (leftTail != null) {                          // node, then the left list, then the right list
            leftTail.right = node.right;
            node.right = node.left;
            node.left = null;
        }
        if (rightTail != null) return rightTail;
        if (leftTail != null) return leftTail;
        return node;
    }

    public static void main(String[] args) {
        TreeNode network = new TreeNode(5,
                new TreeNode(2, new TreeNode(1), new TreeNode(4, new TreeNode(3), null)),
                new TreeNode(8, null, new TreeNode(9)));
        String text = serialise(network);
        System.out.println("snapshot: " + text);
        System.out.println("tokens: " + text.split(",").length + " for 7 stations (2n + 1)");
        System.out.println("round trip: " + text.equals(serialise(deserialise(text))));

        TreeNode negatives = new TreeNode(-1, null, new TreeNode(-1000));
        System.out.println("negative ids: " + serialise(negatives) + " -> " + serialise(deserialise(serialise(negatives))));
        System.out.println("empty network: \"" + serialise(null) + "\" -> " + deserialise(serialise(null)));

        flatten(network);
        StringBuilder chain = new StringBuilder();
        boolean leftsNull = true;
        for (TreeNode n = network; n != null; n = n.right) {
            chain.append(chain.length() == 0 ? "" : " -> ").append(n.val);
            leftsNull &= n.left == null;
        }
        System.out.println("flattened: " + chain + ", every left is null: " + leftsNull);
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
