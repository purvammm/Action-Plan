// Lesson 14.6 · The junction where two routes from the hub part is their lowest common ancestor.
// One post-order pass in which every call reports what it found, then the same answer from parent
// links, and the distance between two stations. Run: java --source 21 Junctions.java
import java.util.*;

public class Junctions {
    // lca(node, p, q) returns null if node's subtree holds neither p nor q, p or q if it holds just
    // that one (or node is p or q), and their lowest common ancestor if it holds both.
    static TreeNode lca(TreeNode node, TreeNode p, TreeNode q) {
        if (node == null || node == p || node == q) return node;   // stand on a target: report it
        TreeNode left = lca(node.left, p, q);
        TreeNode right = lca(node.right, p, q);
        if (left != null && right != null) return node;            // one on each side: the junction
        return left != null ? left : right;                         // pass up whatever was found
    }

    // The same with parent links: lift the deeper station to the other's depth, then lift both
    // until they meet. Two paths up to the hub merge at the junction, like two linked lists.
    static TreeNode lcaByParents(TreeNode p, TreeNode q, Map<TreeNode, TreeNode> parent, Map<TreeNode, Integer> depth) {
        while (depth.get(p) > depth.get(q)) p = parent.get(p);
        while (depth.get(q) > depth.get(p)) q = parent.get(q);
        while (p != q) {
            p = parent.get(p);
            q = parent.get(q);
        }
        return p;
    }

    // One preorder pass records every station's parent and depth.
    static void link(TreeNode node, TreeNode up, int d, Map<TreeNode, TreeNode> parent, Map<TreeNode, Integer> depth) {
        if (node == null) return;
        parent.put(node, up);
        depth.put(node, d);
        link(node.left, node, d + 1, parent, depth);
        link(node.right, node, d + 1, parent, depth);
    }

    static TreeNode find(TreeNode node, int id) {
        if (node == null || node.val == id) return node;
        TreeNode left = find(node.left, id);
        return left != null ? left : find(node.right, id);
    }

    public static void main(String[] args) {
        TreeNode hub = new TreeNode(5,
                new TreeNode(2, new TreeNode(1), new TreeNode(4, new TreeNode(3), null)),
                new TreeNode(8, null, new TreeNode(9)));
        Map<TreeNode, TreeNode> parent = new HashMap<>();   // keys are nodes, compared by identity
        Map<TreeNode, Integer> depth = new HashMap<>();
        link(hub, null, 0, parent, depth);

        int[][] pairs = {{3, 9}, {1, 3}, {4, 3}};
        for (int[] pair : pairs) {
            TreeNode p = find(hub, pair[0]), q = find(hub, pair[1]);
            TreeNode j = lca(hub, p, q);
            int distance = depth.get(p) + depth.get(q) - 2 * depth.get(j);
            System.out.println("stations " + pair[0] + " and " + pair[1] + ": junction " + j.val
                    + ", by parent links " + lcaByParents(p, q, parent, depth).val + ", distance " + distance);
        }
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
