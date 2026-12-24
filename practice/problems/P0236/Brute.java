import java.util.*;

class Brute {
    // A different method with no recursion: record every node's parent, put p and all its
    // ancestors in a set, then walk up from q until the walk meets that set. O(n) time and space.
    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
        Map<TreeNode, TreeNode> parent = new HashMap<>();   // TreeNode keys compare by identity
        parent.put(root, null);
        ArrayDeque<TreeNode> stack = new ArrayDeque<>();
        stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            if (node.left != null) { parent.put(node.left, node); stack.push(node.left); }
            if (node.right != null) { parent.put(node.right, node); stack.push(node.right); }
        }
        Set<TreeNode> ancestorsOfP = new HashSet<>();
        for (TreeNode x = p; x != null; x = parent.get(x)) ancestorsOfP.add(x);
        TreeNode x = q;
        while (!ancestorsOfP.contains(x)) x = parent.get(x);
        return x;
    }
}
