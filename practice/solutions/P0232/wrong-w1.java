// Wrong version w1 of P0232: Refilling while out still holds items (generated from the reference by tools/run-java.mjs)
import java.util.*;

class MyQueue {
    // Invariant: the queue, front to back, is out from top to bottom followed by in from bottom
    // to top. Items move from in to out only when out is empty, so out's top is always the front.
    private final ArrayDeque<Integer> in = new ArrayDeque<>();    // newest item on top
    private final ArrayDeque<Integer> out = new ArrayDeque<>();   // oldest item on top

    public void push(int x) {
        in.push(x);
    }

    public int pop() {
        refill();
        int front = out.pop();
        return front;
    }

    public int peek() {
        refill();
        return out.peek();
    }

    public boolean empty() {
        return in.isEmpty() && out.isEmpty();
    }

    private void refill() {
        while (!in.isEmpty()) out.push(in.pop());   // moves even when out still holds items
    }
}
