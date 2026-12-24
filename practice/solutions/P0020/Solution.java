import java.util.*;

class Solution {
    public boolean isValid(String s) {
        // Invariant: expected holds, top first, the closing bracket that each still-open bracket
        // needs, innermost first; every closing bracket so far matched the top it met.
        ArrayDeque<Character> expected = new ArrayDeque<>();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '(' -> expected.push(')');
                case '[' -> expected.push(']');
                case '{' -> expected.push('}');
                default -> {                                    // a closing bracket
                    if (expected.isEmpty() || expected.pop() != c) return false;
                }
            }
            Trace.row("i", i, "char", c, "kind", "([{".indexOf(c) >= 0 ? "opens" : "closes", "expected closers (top first)", new ArrayList<>(expected)); // @trace
        }
        return expected.isEmpty();                              // every opened bracket was closed
    }
}
