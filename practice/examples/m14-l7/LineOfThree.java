// Lesson 14.7 · Try it: the inspector states with a wrong base case, on a line of three stations.
// Run: java --source 21 LineOfThree.java
public class LineOfThree {
    static final int UNCOVERED = 0, COVERED = 1, INSPECTOR = 2;
    static int placed;

    static int place(TreeNode node, int nullState) {
        if (node == null) return nullState;
        int l = place(node.left, nullState), r = place(node.right, nullState);
        if (l == UNCOVERED || r == UNCOVERED) { placed++; return INSPECTOR; }
        if (l == INSPECTOR || r == INSPECTOR) return COVERED;
        return UNCOVERED;
    }

    static int fewest(TreeNode root, int nullState) {
        placed = 0;
        if (place(root, nullState) == UNCOVERED) placed++;
        return placed;
    }

    public static void main(String[] args) {
        TreeNode line = new TreeNode(0, new TreeNode(0, new TreeNode(0), null), null);
        System.out.println("null as UNCOVERED: " + fewest(line, UNCOVERED) + " inspectors");
        System.out.println("null as COVERED:   " + fewest(line, COVERED) + " inspector");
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
