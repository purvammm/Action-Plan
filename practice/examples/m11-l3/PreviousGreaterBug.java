import java.util.ArrayDeque;
import java.util.Arrays;

// The "fix the bug" task of lesson 11.3: the previous STRICTLY greater index must pop equal values too.
public class PreviousGreaterBug {
    static int[] previousGreater(int[] a, boolean fixed) {
        int[] prev = new int[a.length];
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < a.length; i++) {
            if (fixed) {
                while (!stack.isEmpty() && a[stack.peek()] <= a[i]) stack.pop();
            } else {
                while (!stack.isEmpty() && a[stack.peek()] < a[i]) stack.pop();   // the bug
            }
            prev[i] = stack.isEmpty() ? -1 : stack.peek();
            stack.push(i);
        }
        return prev;
    }

    public static void main(String[] args) {
        int[] a = {4, 4, 2};
        System.out.println("buggy: " + Arrays.toString(previousGreater(a, false)) + ", fixed: " + Arrays.toString(previousGreater(a, true)));
    }
}
