// Wrong version w3 of P0155: Keeping a single min variable (generated from the reference by tools/run-java.mjs)
import java.util.*;

class MinStack {
    private final ArrayDeque<Integer> values = new ArrayDeque<>();
    private int min = Integer.MAX_VALUE;

    public void push(int val) {
        values.push(val);
        min = Math.min(min, val);
    }

    public void pop() {
        values.pop();                // the minimum may have just left, but min still holds it
    }

    public int top() {
        return values.peek();
    }

    public int getMin() {
        return min;
    }
}
