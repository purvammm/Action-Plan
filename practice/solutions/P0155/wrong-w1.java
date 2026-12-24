// Wrong version w1 of P0155: Recording only strictly smaller minimums (generated from the reference by tools/run-java.mjs)
import java.util.*;

class MinStack {
    // Invariant: mins holds, top first, every value that was <= all the values below it when it
    // was pushed and is still on the stack; so mins.peek() is the minimum of the whole stack.
    private final ArrayDeque<Integer> values = new ArrayDeque<>();
    private final ArrayDeque<Integer> mins = new ArrayDeque<>();

    public void push(int val) {
        values.push(val);
        if (mins.isEmpty() || val < mins.peek()) mins.push(val);    // strictly smaller only
    }

    public void pop() {
        int val = values.pop();
        if (val == mins.peek()) mins.pop();          // int == Integer unboxes, so values are compared
    }

    public int top() {
        return values.peek();
    }

    public int getMin() {
        return mins.peek();
    }
}
