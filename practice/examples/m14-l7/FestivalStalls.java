// Lesson 14.7 · Rail Saathi's festival plan: a stall at a station draws that station's footfall
// (in thousands), but two linked stations cannot both host one, because they share staff. Each call
// returns one best total per choice at its own station. Run: java --source 21 FestivalStalls.java
import java.util.*;

public class FestivalStalls {
    // plan(node) returns the most footfall from node's subtree without a stall at node (skip) and
    // with one (take).
    record Plan(int skip, int take) {
        int best() { return Math.max(skip, take); }
    }

    static long calls;

    static Plan plan(TreeNode node) {
        calls++;
        if (node == null) return new Plan(0, 0);
        Plan l = plan(node.left), r = plan(node.right);
        int take = node.val + l.skip() + r.skip();            // a stall here: none at either child
        int skip = l.best() + r.best();                       // none here: each child chooses freely
        return new Plan(skip, take);
    }

    // The tempting greedy: stalls on every second level, whichever set of levels adds up to more.
    static int alternateLevels(TreeNode root) {
        int[] sums = new int[2];
        Deque<TreeNode> queue = new ArrayDeque<>();
        if (root != null) queue.offer(root);
        for (int depth = 0; !queue.isEmpty(); depth++) {
            for (int size = queue.size(); size > 0; size--) {
                TreeNode n = queue.poll();
                sums[depth % 2] += n.val;
                if (n.left != null) queue.offer(n.left);
                if (n.right != null) queue.offer(n.right);
            }
        }
        return Math.max(sums[0], sums[1]);
    }

    // The direct recursion without states: rob node and recurse into the grandchildren, or skip it
    // and recurse into the children. The same subtrees are solved again and again.
    static int direct(TreeNode node) {
        calls++;
        if (node == null) return 0;
        int take = node.val;
        if (node.left != null) take += direct(node.left.left) + direct(node.left.right);
        if (node.right != null) take += direct(node.right.left) + direct(node.right.right);
        return Math.max(take, direct(node.left) + direct(node.right));
    }

    public static void main(String[] args) {
        TreeNode network = build(8, 3, 6, 4, 9, null, 2, null, null, 7, 1);
        Plan p = plan(network);
        System.out.println("network: skip the hub " + p.skip() + ", stall at the hub " + p.take() + ", best " + p.best());

        TreeNode line = build(2, 1, null, 1, null, 9);       // four stations in a line: 2, 1, 1, 9
        System.out.println("line 2-1-1-9: best " + plan(line).best() + ", alternate levels " + alternateLevels(line));

        TreeNode chain = null;
        for (int i = 0; i < 30; i++) chain = new TreeNode(1 + i % 4, chain, null);
        calls = 0;
        int a = plan(chain).best();
        long withStates = calls;
        calls = 0;
        int b = direct(chain);
        System.out.println("chain of 30: " + a + " with " + withStates + " calls, direct recursion " + b + " with " + calls + " calls");
    }

    // A tree from LeetCode's level-order form: values level by level, null for a missing child.
    static TreeNode build(Integer... level) {
        if (level.length == 0 || level[0] == null) return null;
        TreeNode root = new TreeNode(level[0]);
        ArrayDeque<TreeNode> queue = new ArrayDeque<>();
        queue.add(root);
        for (int i = 1; i < level.length; i += 2) {
            TreeNode parent = queue.poll();
            if (level[i] != null) queue.add(parent.left = new TreeNode(level[i]));
            if (i + 1 < level.length && level[i + 1] != null) queue.add(parent.right = new TreeNode(level[i + 1]));
        }
        return root;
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
