// Lesson 14.6 · Try it: the ring search with parent links but without a seen set.
// Run: java --source 21 NoSeenSet.java
import java.util.*;

public class NoSeenSet {
    static List<Integer> ringK(TreeNode root, TreeNode target, int k, boolean useSeen) {
        Map<TreeNode, TreeNode> parent = new HashMap<>();
        Deque<TreeNode> walk = new ArrayDeque<>();
        walk.push(root);
        parent.put(root, null);
        while (!walk.isEmpty()) {
            TreeNode n = walk.pop();
            for (TreeNode c : new TreeNode[]{n.left, n.right}) if (c != null) { parent.put(c, n); walk.push(c); }
        }
        Set<TreeNode> seen = new HashSet<>();
        Deque<TreeNode> queue = new ArrayDeque<>();
        queue.offer(target);
        seen.add(target);
        for (int d = 0; d < k; d++) {
            for (int size = queue.size(); size > 0; size--) {
                TreeNode s = queue.poll();
                for (TreeNode next : new TreeNode[]{s.left, s.right, parent.get(s)}) {
                    if (next == null) continue;
                    if (!useSeen || seen.add(next)) queue.offer(next);
                }
            }
        }
        List<Integer> out = new ArrayList<>();
        for (TreeNode s : queue) out.add(s.val);
        return out;
    }

    public static void main(String[] args) {
        TreeNode root = new TreeNode(1, new TreeNode(2), new TreeNode(3));
        System.out.println("without seen: " + ringK(root, root.left, 2, false));
        System.out.println("with seen:    " + ringK(root, root.left, 2, true));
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
