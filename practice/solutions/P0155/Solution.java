import java.util.*;

class MinStack {
    // Invariant: mins holds, top first, every value that was <= all the values below it when it
    // was pushed and is still on the stack; so mins.peek() is the minimum of the whole stack.
    private final ArrayDeque<Integer> values = new ArrayDeque<>();
    private final ArrayDeque<Integer> mins = new ArrayDeque<>();

    public void push(int val) {
        values.push(val);
        if (mins.isEmpty() || val <= mins.peek()) mins.push(val);   // <=: a repeated minimum goes on too
        Trace.row("call", "push(" + val + ")", "returns", null, "values (top first)", new ArrayList<>(values), "mins (top first)", new ArrayList<>(mins)); // @trace
    }

    public void pop() {
        int val = values.pop();
        if (val == mins.peek()) mins.pop();          // int == Integer unboxes, so values are compared
        Trace.row("call", "pop()", "returns", null, "values (top first)", new ArrayList<>(values), "mins (top first)", new ArrayList<>(mins)); // @trace
    }

    public int top() {
        Trace.row("call", "top()", "returns", values.peek(), "values (top first)", new ArrayList<>(values), "mins (top first)", new ArrayList<>(mins)); // @trace
        return values.peek();
    }

    public int getMin() {
        Trace.row("call", "getMin()", "returns", mins.peek(), "values (top first)", new ArrayList<>(values), "mins (top first)", new ArrayList<>(mins)); // @trace
        return mins.peek();
    }
}
