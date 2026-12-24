// Mirror of the stack/two-stack-queue engine (src/app/widgets/stack.js): a queue made of two
// stacks (LeetCode 232), as in the reference solution of P0232: push onto in; pop and peek
// read out's top, refilling out from in only when out is empty, so each value moves once.
// The hidden driver runs the ops ("push 3", "pop", "peek", "empty") in order; both stacks are
// recorded top first.
// Check: node tools/verify-widgets.mjs --only stack/two-stack-queue
import java.util.*;

class TwoStackQueue {
    public static void main(String[] args) throws Exception {
        Steps.run(args, input -> {
            in.clear();
            out.clear();
            for (String op : input.strings("ops")) {
                String[] parts = op.trim().split("\\s+");
                switch (parts[0]) {
                    case "push" -> push(Integer.parseInt(parts[1]));
                    case "pop" -> pop();
                    case "peek" -> peek();
                    case "empty" -> empty();
                    default -> throw new IllegalArgumentException("unknown op " + op);
                }
            }
        });
    }

    // @code-start
    static ArrayDeque<Integer> in = new ArrayDeque<>();
    static ArrayDeque<Integer> out = new ArrayDeque<>();

    static void push(int x) {
        in.push(x);
        Steps.after("Push onto in", "x", x, "in", in, "out", out); // @step
    }

    static int pop() {
        refill();
        int front = out.pop();
        Steps.after("Pop and peek from out", "front", front, "in", in, "out", out); // @step
        return front;
    }

    static int peek() {
        refill();
        Steps.before("Pop and peek from out", "returns", out.peek(), "in", in, "out", out); // @step
        return out.peek();
    }

    static boolean empty() {
        Steps.before("Check for an empty queue", "returns", in.isEmpty() && out.isEmpty(), "in", in, "out", out); // @step
        return in.isEmpty() && out.isEmpty();
    }

    static void refill() {
        if (out.isEmpty()) {
            while (!in.isEmpty()) {
                out.push(in.pop());
                Steps.after("Refill out only when it is empty", "in", in, "out", out); // @step
            }
        }
    }
    // @code-end
}
