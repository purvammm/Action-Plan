// Lesson 14.1 · How deep can a tree recursion go? A chain (every station has one branch) of n
// stations makes size() n calls deep. The default thread stack is 1 MB on Linux/x64 (java
// -XX:+PrintFlagsFinal -version shows ThreadStackSize = 1024, in KB; ARM64 uses 2048); the harness runs
// your method on a thread with a 64 MB stack. The loop keeps its own stack on the heap.
// Run: java --source 21 DeepChain.java
import java.util.*;

public class DeepChain {
    // size(node) returns the number of nodes in node's subtree: one frame per level of the chain.
    static int size(TreeNode node) {
        if (node == null) return 0;
        return 1 + size(node.left) + size(node.right);
    }

    // The same count with an explicit stack: the waiting work lives in an ArrayDeque on the heap.
    static int sizeWithLoop(TreeNode root) {
        int count = 0;
        Deque<TreeNode> stack = new ArrayDeque<>();
        if (root != null) stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            count++;
            if (node.right != null) stack.push(node.right);
            if (node.left != null) stack.push(node.left);
        }
        return count;
    }

    static String recursive(TreeNode root) {
        try {
            return String.valueOf(size(root));
        } catch (StackOverflowError e) {
            return "StackOverflowError";
        }
    }

    public static void main(String[] args) throws InterruptedException {
        for (int n : new int[]{1_000, 100_000}) {
            TreeNode root = null;
            for (int i = 0; i < n; i++) root = new TreeNode(i, root, null);   // a left chain
            final TreeNode chain = root;
            String[] big = new String[1];
            Thread t = new Thread(null, () -> big[0] = recursive(chain), "big-stack", 64L << 20);
            t.start();
            t.join();
            System.out.printf("chain of %,7d: main thread %-18s 64 MB thread %-7s loop %d%n",
                    n, recursive(chain), big[0], sizeWithLoop(chain));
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
