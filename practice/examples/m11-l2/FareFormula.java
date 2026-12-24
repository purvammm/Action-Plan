import java.util.ArrayDeque;
import java.util.List;

// Lesson 11.2: Rail Saathi fare formulas evaluated with stacks. evalRpn reads postfix tokens with one
// stack of values (LeetCode 150's idea). evalInfix reads an ordinary formula with two stacks, values
// and operators, applying * and / before + and -, equal levels from left to right, and parentheses
// (the idea behind 227 and 224). A '-' at the start or right after '(' is unary: "-(25 - 40)".
public class FareFormula {
    static long apply(char op, long a, long b) {
        return switch (op) {
            case '+' -> a + b;
            case '-' -> a - b;
            case '*' -> a * b;
            case '/' -> a / b;                         // truncates toward zero, like LeetCode asks
            default -> throw new IllegalArgumentException("unknown operator " + op);
        };
    }

    static long evalRpn(List<String> tokens) {
        ArrayDeque<Long> values = new ArrayDeque<>();
        for (String t : tokens) {
            if (t.length() == 1 && "+-*/".indexOf(t.charAt(0)) >= 0) {
                long b = values.pop(), a = values.pop();   // the right operand is on top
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

    // Pop one operator and its two operands, push the result.
    static void reduce(ArrayDeque<Long> values, ArrayDeque<Character> ops) {
        char op = ops.pop();
        long b = values.pop(), a = values.pop();
        values.push(apply(op, a, b));
    }

    // Invariant: values and ops hold the pending part of the formula read so far; inside each pair of
    // parentheses, the operators on ops have strictly increasing precedence from bottom to top.
    static long evalInfix(String s, boolean show) {
        ArrayDeque<Long> values = new ArrayDeque<>();
        ArrayDeque<Character> ops = new ArrayDeque<>();
        boolean expectOperand = true;                  // true at the start and after '(' or an operator
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == ' ') continue;
            if (Character.isDigit(c)) {
                long num = 0;
                while (i < s.length() && Character.isDigit(s.charAt(i))) num = num * 10 + (s.charAt(i++) - '0');
                i--;                                   // the for loop moves past the last digit
                values.push(num);
                expectOperand = false;
            } else if (c == '(') {
                ops.push(c);
            } else if (c == ')') {
                while (ops.peek() != '(') reduce(values, ops);
                ops.pop();                             // the '(' itself
                expectOperand = false;
            } else {                                   // + - * /
                if (c == '-' && expectOperand) values.push(0L);   // unary minus: -x is 0 - x
                while (!ops.isEmpty() && ops.peek() != '(' && precedence(ops.peek()) >= precedence(c)) reduce(values, ops);
                ops.push(c);
                expectOperand = true;
            }
            String token = Character.isDigit(c) ? String.valueOf(values.peek()) : String.valueOf(c);
            if (show) System.out.printf("  %-4s values %-12s ops %s%n", token, values, ops);
        }
        while (!ops.isEmpty()) reduce(values, ops);
        return values.pop();
    }

    public static void main(String[] args) {
        String formula = "2 * (35 - 5) + 120 / 4";
        System.out.println("Trace of " + formula + " (stacks printed top first):");
        long fare = evalInfix(formula, true);
        System.out.println("  = " + fare);
        for (String f : new String[]{"120 + 15 * 4", "(120 + 15) * 4", "500 - 40 - 60", "-(25 - 40) * 3", "7 - 10 / 4"})
            System.out.println(f + " = " + evalInfix(f, false));
        List<String> rpn = List.of("120", "15", "4", "*", "+");
        System.out.println("RPN " + rpn + " = " + evalRpn(rpn));
    }
}
