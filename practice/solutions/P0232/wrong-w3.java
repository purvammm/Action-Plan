// Wrong version w3 of P0232: Pouring the items back after every pop (generated from the reference by tools/run-java.mjs)
import java.util.*;

class MyQueue {
    private final ArrayDeque<Integer> stack = new ArrayDeque<>();   // every item, newest on top
    private final ArrayDeque<Integer> temp = new ArrayDeque<>();

    public void push(int x) {
        stack.push(x);
    }

    public int pop() {
        while (!stack.isEmpty()) temp.push(stack.pop());     // reach the oldest item
        int front = temp.pop();
        while (!temp.isEmpty()) stack.push(temp.pop());      // and put everything back
        return front;
    }

    public int peek() {
        while (!stack.isEmpty()) temp.push(stack.pop());
        int front = temp.peek();
        while (!temp.isEmpty()) stack.push(temp.pop());
        return front;
    }

    public boolean empty() {
        return stack.isEmpty();
    }
}
