// Mirror of the stack/valid-brackets engine (src/app/widgets/stack.js): bracket matching with a
// stack of the closers still expected (LeetCode 20), as in the reference solution of P0020,
// written with if/else and one statement per line. The deque is recorded as ArrayDeque iterates
// it: top first.
// Check: node tools/verify-widgets.mjs --only stack/valid-brackets
import java.util.*;

class ValidBrackets {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> isValid(in.str("s")));
    }

    // @code-start
    static boolean isValid(String s) {
        ArrayDeque<Character> expected = new ArrayDeque<>();
        Steps.after("Start with an empty stack", "s", s, "expected", expected); // @step
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '(') {
                expected.push(')');
                Steps.after("Push the closer an opener needs", "i", i, "c", c, "expected", expected); // @step
            } else if (c == '[') {
                expected.push(']');
                Steps.after("Push the closer an opener needs", "i", i, "c", c, "expected", expected); // @step
            } else if (c == '{') {
                expected.push('}');
                Steps.after("Push the closer an opener needs", "i", i, "c", c, "expected", expected); // @step
            } else {
                if (expected.isEmpty()) {
                    Steps.before("Match a closer with the top", "i", i, "c", c, "expected", expected, "returns", false); // @step
                    return false;
                }
                char top = expected.pop();
                Steps.after("Match a closer with the top", "i", i, "c", c, "top", top, "expected", expected); // @step
                if (top != c) {
                    Steps.before("Compare", "i", i, "c", c, "top", top, "expected", expected, "returns", false); // @step
                    return false;
                }
                Steps.after("Compare", "i", i, "c", c, "top", top, "expected", expected); // @step
            }
        }
        Steps.before("Check that nothing is left open", "expected", expected, "returns", expected.isEmpty()); // @step
        return expected.isEmpty();
    }
    // @code-end
}
