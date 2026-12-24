// Lab 14 · How deep can your recursion go? Paste your Solution class for P1448 (Count Good Nodes in
// Binary Tree) over the stub at the bottom, keep the TreeNode class, then run:
//   java --source 21 DeepChain.java
//   java -Xss64m --source 21 DeepChain.java
// It builds two left chains whose values never decrease, so every station is good and the right
// answer is the length of the chain. Each chain is counted twice: on the main thread, whose stack
// has the JVM's default size (1 MB on Linux/x64, 2 MB on ARM64) unless -Xss changes it, and on a
// thread created with a 64 MB stack, which is what the course harness gives your method.
public class DeepChain {
    public static void main(String[] args) throws InterruptedException {
        for (int n : new int[]{1_000, 100_000}) {
            TreeNode root = chain(n);
            String onMain = count(root);
            String[] onBigStack = new String[1];
            Thread t = new Thread(null, () -> onBigStack[0] = count(root), "like-the-harness", 64L << 20);
            t.start();
            t.join();
            System.out.printf("left chain of %,7d stations: main thread %-18s 64 MB thread %s%n", n, onMain, onBigStack[0]);
        }
    }

    // A left chain: the root holds 0 and every station below it holds a larger value.
    static TreeNode chain(int n) {
        TreeNode root = null;
        for (int v = n - 1; v >= 0; v--) root = new TreeNode(v, root, null);
        return root;
    }

    static String count(TreeNode root) {
        try {
            return String.valueOf(new Solution().goodNodes(root));
        } catch (StackOverflowError e) {
            return "StackOverflowError";
        }
    }
}

// ============================ paste your Solution here (replace this stub) ============================
class Solution {
    public int goodNodes(TreeNode root) {
        // Write your solution here.
        return 0;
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
