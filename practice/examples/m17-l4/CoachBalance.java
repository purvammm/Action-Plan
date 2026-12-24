// Backs the model answer of the Phase 3 checkpoint's hand trace, which the M17 module page
// describes (src/content/modules/m17/module.js). It is listed as an extra file of lesson 17.4, the
// lesson about deciding what a call returns, so that tools/run-examples.mjs checks this output.
// Depots form a binary tree; val is the number of spare coaches parked at a depot. One move takes
// one coach along one track. excess(depot) is the method the learner traces by hand.
public class CoachBalance {
    static final class TreeNode {
        final String name;
        final int val;
        final TreeNode left, right;
        TreeNode(String name, int val, TreeNode left, TreeNode right) {
            this.name = name; this.val = val; this.left = left; this.right = right;
        }
    }

    static int moves;

    static int fewestMoves(TreeNode depot) {
        moves = 0;
        excess(depot);
        return moves;
    }

    static int excess(TreeNode depot) {
        if (depot == null) return 0;
        int left = excess(depot.left);
        int right = excess(depot.right);
        moves += Math.abs(left) + Math.abs(right);
        int result = depot.val + left + right - 1;
        System.out.printf("excess(%s): coaches %d, left %d, right %d, moves %d, returns %d%n",
                depot.name, depot.val, left, right, moves, result);
        return result;
    }

    public static void main(String[] args) {
        // Level order [0, 4, 0, null, null, 1, 0]: A has B (left) and C (right); C has D and E.
        TreeNode d = new TreeNode("D", 1, null, null), e = new TreeNode("E", 0, null, null);
        TreeNode c = new TreeNode("C", 0, d, e), b = new TreeNode("B", 4, null, null);
        TreeNode a = new TreeNode("A", 0, b, c);
        System.out.println("fewestMoves(A) = " + fewestMoves(a));
    }
}
