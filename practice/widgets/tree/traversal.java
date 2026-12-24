// Mirror of the tree/traversal engine (src/app/widgets/tree.js): the four traversals of LeetCode
// 144, 94, 145 and 102 with an explicit ArrayDeque, used as a stack (push, pop, peek) or as a
// queue (offer, poll). main runs the method that "order" names. TreeNode is LeetCode's class and
// the tree comes from the level-order input. Stacks and queues are recorded as ArrayDeque
// iterates them (a stack top first, a queue front first), as the values of their nodes.
// Check: node tools/verify-widgets.mjs --only tree/traversal
import java.util.*;

class Traversal {
    static class TreeNode {
        int val;
        TreeNode left, right;
        TreeNode(int val) { this.val = val; }
    }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            TreeNode root = build(in.raw("tree"));
            switch (in.str("order")) {
                case "pre" -> preorder(root);
                case "in" -> inorder(root);
                case "post" -> postorder(root);
                default -> levelOrder(root);
            }
        });
    }

    /** LeetCode's level-order form ([1, null, 2]) to a tree; [] is the empty tree. */
    static TreeNode build(Object raw) {
        List<?> a = (List<?>) raw;
        if (a.isEmpty() || a.get(0) == null) return null;
        TreeNode root = new TreeNode(toInt(a.get(0)));
        ArrayDeque<TreeNode> q = new ArrayDeque<>();
        q.add(root);
        int i = 1;
        while (!q.isEmpty() && i < a.size()) {
            TreeNode n = q.poll();
            if (a.get(i) != null) { n.left = new TreeNode(toInt(a.get(i))); q.add(n.left); }
            i++;
            if (i < a.size() && a.get(i) != null) { n.right = new TreeNode(toInt(a.get(i))); q.add(n.right); }
            i++;
        }
        return root;
    }
    static int toInt(Object v) { return (int) (long) (Long) v; }
    static Integer val(TreeNode n) { return n == null ? null : n.val; }
    static List<Integer> vals(Deque<TreeNode> d) { List<Integer> out = new ArrayList<>(); for (TreeNode n : d) out.add(n.val); return out; }

    // @code-start
    static List<Integer> preorder(TreeNode root) {
        List<Integer> result = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        if (root != null) {
            stack.push(root);
        }
        Steps.before("Start with the root on the stack", "stack", vals(stack), "result", result); // @step
        while (!stack.isEmpty()) {
            TreeNode node = stack.pop();
            result.add(node.val);
            Steps.after("Pop and visit", "node", node.val, "stack", vals(stack), "result", result); // @step
            if (node.right != null) {
                stack.push(node.right);
                Steps.after("Push the children, right first", "node", node.val, "stack", vals(stack), "result", result); // @step
            }
            if (node.left != null) {
                stack.push(node.left);
                Steps.after("Push the children, right first", "node", node.val, "stack", vals(stack), "result", result); // @step
            }
        }
        Steps.before("Return the visit order", "stack", vals(stack), "result", result); // @step
        return result;
    }

    static List<Integer> inorder(TreeNode root) {
        List<Integer> result = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        TreeNode node = root;
        Steps.before("Start at the root", "node", val(node), "stack", vals(stack), "result", result); // @step
        while (node != null || !stack.isEmpty()) {
            while (node != null) {
                stack.push(node);
                node = node.left;
                Steps.after("Push the left spine", "node", val(node), "stack", vals(stack), "result", result); // @step
            }
            node = stack.pop();
            result.add(node.val);
            Steps.after("Pop and visit, then go right", "node", node.val, "stack", vals(stack), "result", result); // @step
            node = node.right;
        }
        Steps.before("Return the visit order", "node", val(node), "stack", vals(stack), "result", result); // @step
        return result;
    }

    static List<Integer> postorder(TreeNode root) {
        List<Integer> result = new ArrayList<>();
        Deque<TreeNode> stack = new ArrayDeque<>();
        TreeNode node = root;
        TreeNode last = null;
        Steps.before("Start at the root", "node", val(node), "last", val(last), "stack", vals(stack), "result", result); // @step
        while (node != null || !stack.isEmpty()) {
            while (node != null) {
                stack.push(node);
                node = node.left;
                Steps.after("Push the left spine", "node", val(node), "last", val(last), "stack", vals(stack), "result", result); // @step
            }
            TreeNode top = stack.peek();
            if (top.right != null && top.right != last) {
                node = top.right;
                Steps.after("Go right, or visit the top", "top", top.val, "node", node.val, "last", val(last), "stack", vals(stack), "result", result); // @step
            } else {
                stack.pop();
                result.add(top.val);
                last = top;
                Steps.after("Go right, or visit the top", "top", top.val, "node", val(node), "last", last.val, "stack", vals(stack), "result", result); // @step
            }
        }
        Steps.before("Return the visit order", "node", val(node), "last", val(last), "stack", vals(stack), "result", result); // @step
        return result;
    }

    static List<List<Integer>> levelOrder(TreeNode root) {
        List<List<Integer>> result = new ArrayList<>();
        Deque<TreeNode> queue = new ArrayDeque<>();
        if (root != null) {
            queue.offer(root);
        }
        Steps.before("Start with the root in the queue", "queue", vals(queue), "result", result); // @step
        while (!queue.isEmpty()) {
            int size = queue.size();
            List<Integer> level = new ArrayList<>();
            Steps.after("Start a level", "size", size, "level", level, "queue", vals(queue), "result", result); // @step
            for (int k = 0; k < size; k++) {
                TreeNode node = queue.poll();
                level.add(node.val);
                Steps.after("Poll and visit", "size", size, "k", k, "node", node.val, "level", level, "queue", vals(queue), "result", result); // @step
                if (node.left != null) {
                    queue.offer(node.left);
                    Steps.after("Offer the children, left first", "size", size, "k", k, "node", node.val, "level", level, "queue", vals(queue), "result", result); // @step
                }
                if (node.right != null) {
                    queue.offer(node.right);
                    Steps.after("Offer the children, left first", "size", size, "k", k, "node", node.val, "level", level, "queue", vals(queue), "result", result); // @step
                }
            }
            result.add(level);
            Steps.after("Close the level", "size", size, "level", level, "queue", vals(queue), "result", result); // @step
        }
        Steps.before("Return the levels", "queue", vals(queue), "result", result); // @step
        return result;
    }
    // @code-end
}
