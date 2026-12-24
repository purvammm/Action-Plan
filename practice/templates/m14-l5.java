import java.util.*;

// Lesson 14.5 · Construction and serialisation. Preorder names the root of every subtree; inorder,
// or a marker for every empty subtree, says where each subtree ends; one shared cursor hands every
// call exactly its own values.
class Construction {

    // ------------------------------------------------ preorder + inorder (distinct values)
    private int[] preorder;
    private int next;                                     // shared cursor: a field, not a parameter
    private Map<Integer, Integer> indexOf;                // value -> its index in inorder

    TreeNode buildTree(int[] preorder, int[] inorder) {
        this.preorder = preorder;
        this.next = 0;
        this.indexOf = new HashMap<>();
        for (int i = 0; i < inorder.length; i++) indexOf.put(inorder[i], i);
        return build(0, inorder.length - 1);
    }

    // build(lo, hi) returns the subtree whose inorder is inorder[lo..hi]; on entry preorder[next]
    // is its root, and the call consumes exactly its values.
    private TreeNode build(int lo, int hi) {
        if (lo > hi) return null;
        TreeNode root = new TreeNode(preorder[next++]);
        int mid = indexOf.get(root.val);
        root.left = build(lo, mid - 1);                   // left first: preorder lists it first
        root.right = build(mid + 1, hi);
        return root;                                      // what varies: postorder runs next--
    }                                                     // from the end and builds right first

    // ------------------------------------------------ serialise and deserialise (any values)
    // Preorder with "#" for every empty subtree: n values and n + 1 markers, comma-separated.
    static String serialise(TreeNode root) {
        StringBuilder sb = new StringBuilder();          // String + in a loop would be O(n^2)
        write(root, sb);
        return sb.toString();
    }

    private static void write(TreeNode node, StringBuilder sb) {
        if (sb.length() > 0) sb.append(',');
        if (node == null) { sb.append('#'); return; }     // the marker can never be a value
        sb.append(node.val);
        write(node.left, sb);
        write(node.right, sb);
    }

    static TreeNode deserialise(String data) {
        Iterator<String> tokens = Arrays.asList(data.split(",")).iterator();
        return read(tokens);
    }

    // read(tokens) consumes the tokens of exactly one subtree and returns its root.
    private static TreeNode read(Iterator<String> tokens) {
        String t = tokens.next();
        if (t.equals("#")) return null;
        TreeNode node = new TreeNode(Integer.parseInt(t));
        node.left = read(tokens);
        node.right = read(tokens);
        return node;
    }

    // Is a token list a valid preorder-with-markers of one tree? Count the open slots: the root
    // fills the one slot there is at the start; every value then opens two more.
    static boolean isValidSerialisation(String data) {
        int slots = 1;
        for (String t : data.split(",")) {
            if (slots == 0) return false;                 // a token after the tree was complete
            slots--;
            if (!t.equals("#")) slots += 2;
        }
        return slots == 0;
    }

    // ------------------------------------------------ flatten in place, in preorder
    // flatten(node) turns node's subtree into a list along the right pointers, every left null,
    // and returns its last node (null for the empty subtree).
    static TreeNode flatten(TreeNode node) {
        if (node == null) return null;
        TreeNode leftTail = flatten(node.left);
        TreeNode rightTail = flatten(node.right);
        if (leftTail != null) {
            leftTail.right = node.right;                  // the left list ends where the right begins
            node.right = node.left;
            node.left = null;
        }
        if (rightTail != null) return rightTail;
        if (leftTail != null) return leftTail;
        return node;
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
