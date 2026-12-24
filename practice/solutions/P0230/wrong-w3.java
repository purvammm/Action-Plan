// Wrong version w3 of P0230: A recursive counter passed by value (generated from the reference by tools/run-java.mjs)
class Solution {
    private int answer;

    public int kthSmallest(TreeNode root, int k) {
        visit(root, k, 0);
        return answer;
    }

    // count is a copy: visits made inside the left subtree are lost when the call returns
    private void visit(TreeNode node, int k, int count) {
        if (node == null) return;
        visit(node.left, k, count);
        count++;
        if (count == k) { answer = node.val; return; }
        visit(node.right, k, count);
    }
}
