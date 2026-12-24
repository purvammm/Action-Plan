import java.util.ArrayDeque;

// What-if check: 10^6 nested brackets. A recursive parser keeps one frame per level on the thread's
// call stack and overflows it; an explicit ArrayDeque lives on the heap and copes.
public class DeepNesting {
    public static void main(String[] args) {
        int depth = 1_000_000;
        String s = "(".repeat(depth) + ")".repeat(depth);
        try {
            System.out.println("recursive: depth " + recursive(s, 0));
        } catch (StackOverflowError e) {
            System.out.println("recursive: StackOverflowError");
        }
        System.out.println("explicit stack: depth " + iterative(s));
    }

    // Returns the deepest level inside the group that starts at index i.
    static int recursive(String s, int i) {
        if (i >= s.length() || s.charAt(i) == ')') return 0;
        return 1 + recursive(s, i + 1);
    }

    static int iterative(String s) {
        ArrayDeque<Character> stack = new ArrayDeque<>();
        int deepest = 0;
        for (int i = 0; i < s.length(); i++) {
            if (s.charAt(i) == '(') {
                stack.push(')');
                deepest = Math.max(deepest, stack.size());
            } else {
                stack.pop();
            }
        }
        return deepest;
    }
}
