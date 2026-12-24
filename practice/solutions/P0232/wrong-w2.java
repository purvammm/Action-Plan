// Wrong version w2 of P0232: Checking only the input stack in empty() (generated from the reference by tools/run-java.mjs)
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
        return in.isEmpty();                       // forgets the items waiting in out
    }

    private void refill() {
        if (out.isEmpty()) {                       // only when out is empty, or the order breaks
            while (!in.isEmpty()) out.push(in.pop());
        }
    }
}
