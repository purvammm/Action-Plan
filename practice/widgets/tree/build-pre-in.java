// Mirror of the tree/build-pre-in engine (src/app/widgets/tree.js): rebuilding a binary tree from
// its preorder and inorder sequences with a map from value to inorder index (LeetCode 105). The
// next unused preorder value is always the root of the range being built; its inorder index mid
// splits inorder[lo..hi] into the left subtree lo..mid-1 and the right subtree mid+1..hi. Steps are
// recorded for calls on non-empty ranges only. The hidden frames list is the call stack, recorded
// as "stack" (bottom first), pushed and popped on // @step lines only.
// Check: node tools/verify-widgets.mjs --only tree/build-pre-in
import java.util.*;

class BuildPreIn {
    static class TreeNode {
        int val;
        TreeNode left, right;
        TreeNode(int val) { this.val = val; }
    }

    static final List<String> frames = new ArrayList<>();
    static void enter(String label) { frames.add(label); }
    static void leave() { frames.remove(frames.size() - 1); }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            frames.clear();
            buildTree(in.ints("preorder"), in.ints("inorder"));
        });
    }

    /** The tree in LeetCode's level-order form, trailing nulls removed. */
    static List<Integer> serialize(TreeNode root) {
        List<Integer> out = new ArrayList<>();
        List<TreeNode> queue = new ArrayList<>();
        queue.add(root);
        for (int i = 0; i < queue.size(); i++) {
            TreeNode n = queue.get(i);
            if (n == null) { out.add(null); continue; }
            out.add(n.val);
            queue.add(n.left);
            queue.add(n.right);
        }
        while (!out.isEmpty() && out.get(out.size() - 1) == null) out.remove(out.size() - 1);
        return out;
    }

    // @code-start
    static int preIndex;
    static Map<Integer, Integer> indexOf;

    static TreeNode buildTree(int[] preorder, int[] inorder) {
        preIndex = 0;
        indexOf = new HashMap<>();
        for (int i = 0; i < inorder.length; i++) {
            indexOf.put(inorder[i], i);
        }
        enter("buildTree"); Steps.before("Map each value to its inorder index", "preIndex", preIndex, "indexOf", indexOf, "stack", frames); // @step
        TreeNode root = build(preorder, 0, inorder.length - 1);
        Steps.after("Return the rebuilt tree", "preIndex", preIndex, "tree", serialize(root), "stack", frames); leave(); // @step
        return root;
    }

    static TreeNode build(int[] preorder, int lo, int hi) {
        if (lo > hi) {
            return null;
        }
        int rootVal = preorder[preIndex++];
        TreeNode root = new TreeNode(rootVal);
        int mid = indexOf.get(rootVal);
        enter("build(" + lo + ", " + hi + ")"); Steps.after("Take the next preorder value as the root", "lo", lo, "hi", hi, "preIndex", preIndex, "rootVal", rootVal, "mid", mid, "stack", frames); // @step
        root.left = build(preorder, lo, mid - 1);
        root.right = build(preorder, mid + 1, hi);
        Steps.before("Return the subtree", "lo", lo, "hi", hi, "preIndex", preIndex, "rootVal", rootVal, "mid", mid, "subtree", serialize(root), "stack", frames); leave(); // @step
        return root;
    }
    // @code-end
}
