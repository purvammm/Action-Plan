// Wrong version w3 of P0297: The empty tree as an empty string (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Codec {
    // Format: the preorder of the tree, comma-separated, with NULL for every missing child.
    // [1, 2, 3, null, null, 4, 5] is written as "1,2,#,#,3,4,#,#,5,#,#".
    private static final String NULL = "#";

    // Encodes a tree to a single string.
    public String serialize(TreeNode root) {
        if (root == null) return "";                  // the empty tree as an empty string
        StringBuilder out = new StringBuilder();
        write(root, out);
        return out.toString();
    }

    // Appends the preorder of node's subtree, with a marker for every null link.
    private void write(TreeNode node, StringBuilder out) {
        if (out.length() > 0) out.append(',');
        if (node == null) { out.append(NULL); return; }
        out.append(node.val);
        write(node.left, out);
        write(node.right, out);
    }

    // Decodes your encoded data to tree.
    public TreeNode deserialize(String data) {
        Iterator<String> tokens = Arrays.asList(data.split(",")).iterator();
        return read(tokens);
    }

    // Reads exactly the tokens of one subtree (its preorder with markers) and returns its root.
    private TreeNode read(Iterator<String> tokens) {
        String token = tokens.next();
        if (token.equals(NULL)) return null;
        TreeNode node = new TreeNode(Integer.parseInt(token));
        node.left = read(tokens);                      // the left subtree's tokens come first,
        node.right = read(tokens);                     // then the right subtree's
        return node;
    }
}
