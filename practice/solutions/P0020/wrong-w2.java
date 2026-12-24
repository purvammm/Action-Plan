// Wrong version w2 of P0020: Forgetting the brackets still open (generated from the reference by tools/run-java.mjs)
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
        }
        return true;                                            // forgets brackets still open
    }
}
