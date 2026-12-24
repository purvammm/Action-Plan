// Wrong version w1 of P0297: Writing values only and rebuilding as a search tree (generated from the reference by tools/run-java.mjs)
class Codec {
    // Encodes a tree to a single string: preorder values only, no markers.
    public String serialize(TreeNode root) {
        StringBuilder out = new StringBuilder();
        write(root, out);
        return out.toString();
    }

    private void write(TreeNode node, StringBuilder out) {
        if (node == null) return;
        if (out.length() > 0) out.append(',');
        out.append(node.val);
        write(node.left, out);
        write(node.right, out);
    }

    // Decodes by inserting each value into a binary search tree.
    public TreeNode deserialize(String data) {
        if (data.isEmpty()) return null;
        TreeNode root = null;
        for (String token : data.split(",")) root = insert(root, Integer.parseInt(token));
        return root;
    }

    private TreeNode insert(TreeNode node, int val) {
        if (node == null) return new TreeNode(val);
        if (val < node.val) node.left = insert(node.left, val);
        else node.right = insert(node.right, val);
        return node;
    }
}
