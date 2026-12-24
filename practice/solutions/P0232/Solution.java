import java.util.*;

class MyQueue {
    // Invariant: the queue, front to back, is out from top to bottom followed by in from bottom
    // to top. Items move from in to out only when out is empty, so out's top is always the front.
    private final ArrayDeque<Integer> in = new ArrayDeque<>();    // newest item on top
    private final ArrayDeque<Integer> out = new ArrayDeque<>();   // oldest item on top

    public void push(int x) {
        in.push(x);
        Trace.row("call", "push(" + x + ")", "returns", null, "in (top first)", new ArrayList<>(in), "out (top first)", new ArrayList<>(out)); // @trace
    }

    public int pop() {
        refill();
        int front = out.pop();
        Trace.row("call", "pop()", "returns", front, "in (top first)", new ArrayList<>(in), "out (top first)", new ArrayList<>(out)); // @trace
        return front;
    }

    public int peek() {
        refill();
        Trace.row("call", "peek()", "returns", out.peek(), "in (top first)", new ArrayList<>(in), "out (top first)", new ArrayList<>(out)); // @trace
        return out.peek();
    }

    public boolean empty() {
        Trace.row("call", "empty()", "returns", in.isEmpty() && out.isEmpty(), "in (top first)", new ArrayList<>(in), "out (top first)", new ArrayList<>(out)); // @trace
        return in.isEmpty() && out.isEmpty();
    }

    private void refill() {
        if (out.isEmpty()) {                       // only when out is empty, or the order breaks
            while (!in.isEmpty()) out.push(in.pop());
        }
    }
}
