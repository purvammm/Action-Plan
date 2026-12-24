import java.util.*;

class Brute {
    // For every zone, list all the zones below it and compare one by one: O(n^2) time.
    public int countZonesAboveSubtree(TreeNode root) {
        List<TreeNode> zones = new ArrayList<>();
        collect(root, zones);
        int count = 0;
        for (TreeNode zone : zones) {
            List<TreeNode> below = new ArrayList<>();
            collect(zone.left, below);
            collect(zone.right, below);
            boolean above = true;
            for (TreeNode other : below) if (other.val >= zone.val) above = false;
            if (above) count++;
        }
        return count;
    }

    private void collect(TreeNode node, List<TreeNode> out) {
        if (node == null) return;
        out.add(node);
        collect(node.left, out);
        collect(node.right, out);
    }
}
