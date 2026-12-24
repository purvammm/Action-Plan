import java.util.ArrayDeque;

// Lesson 11.2 · Stack patterns. Use a stack when the most recent unfinished thing must be finished
// first: the top of the stack is always the thing to finish next.
class StackPatterns {

    // Matching. Invariant: expected holds, top first, the closer each still-open bracket needs,
    // innermost first; every closer so far matched the top it met.
    static boolean isBalanced(String s) {
        ArrayDeque<Character> expected = new ArrayDeque<>();
        for (char c : s.toCharArray()) {
            switch (c) {
                case '(' -> expected.push(')');
                case '[' -> expected.push(']');
                case '{' -> expected.push('}');
                default -> {                                     // what varies: which characters close
                    if (expected.isEmpty() || expected.pop() != c) return false;   // isEmpty first: pop throws
                }
            }
        }
        return expected.isEmpty();                               // nothing left open
    }

    static long apply(char op, long a, long b) {
        return switch (op) {
            case '+' -> a + b;
            case '-' -> a - b;
            case '*' -> a * b;
            default -> a / b;                                    // truncates toward zero
        };
    }

    // Postfix (RPN). Invariant: values holds the results of the complete sub-expressions read so far.
    static long evalRpn(String[] tokens) {
        ArrayDeque<Long> values = new ArrayDeque<>();
        for (String t : tokens) {
            if (t.length() == 1 && "+-*/".indexOf(t.charAt(0)) >= 0) {
                long b = values.pop(), a = values.pop();         // the right operand is on top
                values.push(apply(t.charAt(0), a, b));
            } else {
                values.push(Long.parseLong(t));
            }
        }
        return values.pop();
    }

    static int precedence(char op) {
        return op == '*' || op == '/' ? 2 : 1;
    }

    static void reduce(ArrayDeque<Long> values, ArrayDeque<Character> ops) {
        char op = ops.pop();
        long b = values.pop(), a = values.pop();
        values.push(apply(op, a, b));
    }

    // Infix with + - * / and parentheses; '-' at the start or after '(' is unary.
    // Invariant: inside each pair of parentheses, ops holds operators of strictly increasing
    // precedence from bottom to top, and values holds the operands they are waiting for.
    static long evalInfix(String s) {
        ArrayDeque<Long> values = new ArrayDeque<>();
        ArrayDeque<Character> ops = new ArrayDeque<>();
        boolean expectOperand = true;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == ' ') continue;
            if (Character.isDigit(c)) {
                long num = 0;
                while (i < s.length() && Character.isDigit(s.charAt(i))) num = num * 10 + (s.charAt(i++) - '0');
                i--;
                values.push(num);
                expectOperand = false;
            } else if (c == '(') {
                ops.push(c);
            } else if (c == ')') {
                while (ops.peek() != '(') reduce(values, ops);
                ops.pop();
                expectOperand = false;
            } else {
                if (c == '-' && expectOperand) values.push(0L);   // -x becomes 0 - x
                // >= gives left-to-right order for equal levels; a right-associative operator uses >
                while (!ops.isEmpty() && ops.peek() != '(' && precedence(ops.peek()) >= precedence(c)) reduce(values, ops);
                ops.push(c);
                expectOperand = true;
            }
        }
        while (!ops.isEmpty()) reduce(values, ops);
        return values.pop();
    }

    // An augmented stack: every slot also stores the maximum of itself and everything below it, so
    // max() stays O(1) after any pop. Invariant: best[i] == max(value[0..i]). (A minimum works the same way.)
    static final class MaxStack {
        private long[] value = new long[16], best = new long[16];
        private int size;

        void push(long x) {
            if (size == value.length) {
                value = java.util.Arrays.copyOf(value, 2 * size);
                best = java.util.Arrays.copyOf(best, 2 * size);
            }
            best[size] = size == 0 ? x : Math.max(x, best[size - 1]);
            value[size++] = x;
        }

        long pop() { return value[--size]; }
        long top() { return value[size - 1]; }
        long max() { return best[size - 1]; }
        boolean isEmpty() { return size == 0; }
    }
}
