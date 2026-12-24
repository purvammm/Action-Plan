// Lesson 14.7 · Ticket inspectors: an inspector at a station also covers the station above it and
// the stations directly below. What is the fewest inspectors that cover every station? Each call
// returns its station's state after its subtree is settled, and the answer is checked against a
// brute force over every set of stations on 2 000 random networks. Run: java --source 21 Inspectors.java
import java.util.*;

public class Inspectors {
    static final int UNCOVERED = 0, COVERED = 1, INSPECTOR = 2;
    static int placed;

    // place(node) covers node's subtree, except possibly node itself, with as few inspectors as
    // possible, placing them as high as it can, and returns node's state.
    static int place(TreeNode node, boolean nullCovered) {
        if (node == null) return nullCovered ? COVERED : UNCOVERED;   // the bug: false
        int l = place(node.left, nullCovered), r = place(node.right, nullCovered);
        if (l == UNCOVERED || r == UNCOVERED) {                        // a child relies on this station
            placed++;
            return INSPECTOR;
        }
        if (l == INSPECTOR || r == INSPECTOR) return COVERED;          // covered from below
        return UNCOVERED;                                              // leave it to the parent
    }

    static int fewest(TreeNode root, boolean nullCovered) {
        placed = 0;
        if (place(root, nullCovered) == UNCOVERED) placed++;           // the hub has no parent
        return placed;
    }

    // Brute force: try every set of stations, smallest first.
    static int bruteForce(TreeNode root) {
        List<TreeNode> nodes = new ArrayList<>();
        Map<TreeNode, TreeNode> parent = new HashMap<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode n = stack.pop();
            nodes.add(n);
            for (TreeNode c : new TreeNode[]{n.left, n.right}) if (c != null) { parent.put(c, n); stack.push(c); }
        }
        int n = nodes.size(), best = n;
        for (int mask = 0; mask < (1 << n); mask++) {
            if (Integer.bitCount(mask) >= best) continue;
            Set<TreeNode> covered = new HashSet<>();
            for (int i = 0; i < n; i++) {
                if ((mask >> i & 1) == 0) continue;
                TreeNode s = nodes.get(i);
                covered.add(s);
                if (s.left != null) covered.add(s.left);
                if (s.right != null) covered.add(s.right);
                if (parent.get(s) != null) covered.add(parent.get(s));
            }
            if (covered.size() == n) best = Integer.bitCount(mask);
        }
        return best;
    }

    static TreeNode randomTree(Random rnd, int n) {
        TreeNode root = new TreeNode(0);
        for (int i = 1; i < n; i++) {
            TreeNode cur = root, node = new TreeNode(0);
            while (true) {
                if (rnd.nextBoolean()) { if (cur.left == null) { cur.left = node; break; } cur = cur.left; }
                else { if (cur.right == null) { cur.right = node; break; } cur = cur.right; }
            }
        }
        return root;
    }

    public static void main(String[] args) {
        TreeNode network = new TreeNode(0,
                new TreeNode(0, new TreeNode(0), new TreeNode(0, new TreeNode(0), null)),
                new TreeNode(0, null, new TreeNode(0)));
        System.out.println("network of 7 stations: " + fewest(network, true) + " inspectors, brute force " + bruteForce(network));

        Random rnd = new Random(968);
        int trials = 2000, agree = 0, agreeBug = 0;
        for (int t = 0; t < trials; t++) {
            TreeNode root = randomTree(rnd, 1 + rnd.nextInt(12));
            int best = bruteForce(root);
            if (fewest(root, true) == best) agree++;
            if (fewest(root, false) == best) agreeBug++;
        }
        System.out.println("states with null as covered:   " + agree + " of " + trials + " networks match the brute force");
        System.out.println("states with null as uncovered: " + agreeBug + " of " + trials + " networks match the brute force");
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
