// Wrong version w2 of P0155: Comparing two Integer objects with == (generated from the reference by tools/run-java.mjs)
import java.util.*;

class MinStack {
    // Invariant: mins holds, top first, every value that was <= all the values below it when it
    // was pushed and is still on the stack; so mins.peek() is the minimum of the whole stack.
    private final ArrayDeque<Integer> values = new ArrayDeque<>();
    private final ArrayDeque<Integer> mins = new ArrayDeque<>();

    public void push(int val) {
        values.push(val);
        if (mins.isEmpty() || val <= mins.peek()) mins.push(val);   // <=: a repeated minimum goes on too
    }

    public void pop() {
        if (values.pop() == mins.peek()) mins.pop(); // Integer == Integer compares references
    }

    public int top() {
        return values.peek();
    }

    public int getMin() {
        return mins.peek();
    }
}
