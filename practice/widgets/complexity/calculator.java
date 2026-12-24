// Mirror of the complexity/calculator engine (src/app/widgets/complexity.js): turns an input size n
// into the operation count of each complexity class and checks it against a budget of about 10^8
// simple operations, the usual rule of thumb for one second of a judge's time (real speed depends
// on the operations, memory access and the machine). log n is counted exactly as the number of
// halvings that bring n down to 1 or less, so the counts are whole numbers and both languages agree;
// a count too big for a double is Infinity (recorded as the text "Infinity").
// Check: node tools/verify-widgets.mjs --only complexity/calculator
import java.util.*;

class Calculator {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> calculator(in.number("n")));
    }

    // @code-start
    static final String[] CLASSES = {"O(log n)", "O(sqrt n)", "O(n)", "O(n log n)", "O(n^2)", "O(n^3)", "O(2^n)", "O(n!)"};

    static String calculator(double n) {
        double budget = 1e8;
        String target = "none";
        Steps.after("Set the budget", "n", n, "budget", budget, "target", target); // @step
        for (String complexity : CLASSES) {
            double ops = operations(complexity, n);
            boolean fits = ops <= budget;
            if (!fits) Steps.before("Count the operations of each class", "complexity", complexity, "ops", ops, "fits", fits, "target", target); // @step
            if (fits) {
                target = complexity;
                Steps.after("Count the operations of each class", "complexity", complexity, "ops", ops, "fits", fits, "target", target); // @step
            }
        }
        Steps.before("Pick the target complexity", "target", target); // @step
        return target;
    }

    static double operations(String complexity, double n) {
        double log = log2(n);
        return switch (complexity) {
            case "O(log n)" -> log;
            case "O(sqrt n)" -> Math.sqrt(n);
            case "O(n)" -> n;
            case "O(n log n)" -> n * log;
            case "O(n^2)" -> n * n;
            case "O(n^3)" -> n * n * n;
            case "O(2^n)" -> Math.pow(2, n);
            default -> factorial(n);
        };
    }

    static double log2(double n) {
        int halvings = 0;
        for (double m = n; m > 1; m /= 2) {
            halvings++;
        }
        return halvings;
    }

    static double factorial(double n) {
        double f = 1;
        for (int k = 2; k <= n && f < Double.POSITIVE_INFINITY; k++) {
            f *= k;
        }
        return f;
    }
    // @code-end
}
