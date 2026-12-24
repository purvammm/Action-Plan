// Wrong version w4 of P0155: Scanning the stack in getMin (generated from the reference by tools/run-java.mjs)
import java.util.*;

class MinStack {
    private final ArrayDeque<Integer> values = new ArrayDeque<>();

    public void push(int val) {
        values.push(val);
    }

    public void pop() {
        values.pop();
    }

    public int top() {
        return values.peek();
    }

    public int getMin() {
        int min = Integer.MAX_VALUE;
        for (int v : values) min = Math.min(min, v);   // looks at every value
        return min;
    }
}
