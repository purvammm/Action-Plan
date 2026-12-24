// FbInvariant3.java · find-the-bug item fb-invariant-3 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbInvariant3.java
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;
import java.util.concurrent.Callable;

public class FbInvariant3 {
    static class Buggy {
        // @code-start
        // For each day: how many consecutive days, ending today, had a price no higher than today's.
        static int[] span(int[] price) {
            int[] out = new int[price.length];
            Deque<Integer> stack = new ArrayDeque<>();   // indices; prices strictly decreasing from bottom to top
            for (int i = 0; i < price.length; i++) {
                while (!stack.isEmpty() && price[stack.peek()] < price[i]) stack.pop(); // @bug
                out[i] = stack.isEmpty() ? i + 1 : i - stack.peek();
                stack.push(i);
            }
            return out;
        }
        // @code-end
    }

    static class Fixed {
        static int[] span(int[] price) {
            int[] out = new int[price.length];
            Deque<Integer> stack = new ArrayDeque<>();
            for (int i = 0; i < price.length; i++) {
                while (!stack.isEmpty() && price[stack.peek()] <= price[i]) stack.pop(); // @fix
                out[i] = stack.isEmpty() ? i + 1 : i - stack.peek();
                stack.push(i);
            }
            return out;
        }
    }

    static String attempt(Callable<?> task) {
        try {
            return String.valueOf(task.call());
        } catch (NullPointerException e) {
            return "NullPointerException";
        } catch (Throwable e) {
            return e.getClass().getSimpleName() + (e.getMessage() == null ? "" : ": " + e.getMessage());
        }
    }

    public static void main(String[] args) {
        int[] price = {5, 5, 3, 5};
        System.out.println("input: span(" + Arrays.toString(price) + ")");
        System.out.println("expected: " + attempt(() -> Arrays.toString(Fixed.span(price))));
        System.out.println("observed: " + attempt(() -> Arrays.toString(Buggy.span(price))));
    }
}
