// Wrong version w3 of P0022: Recording as soon as every ( is placed (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<String> generateParenthesis(int n) {
        List<String> result = new ArrayList<>();
        backtrack(new StringBuilder(), 0, 0, n, result);
        return result;
    }

    // Invariant: sb is a valid prefix: it has open '(' and close ')' with close <= open <= n,
    // and every such prefix can still be completed to a well-formed string.
    private void backtrack(StringBuilder sb, int open, int close, int n, List<String> result) {
        if (open == n) {                             // all ( are placed
            result.add(sb.toString());
            return;
        }
        if (open < n) {                              // another '(' still fits
            sb.append('(');
            backtrack(sb, open + 1, close, n, result);
            sb.deleteCharAt(sb.length() - 1);        // un-choose
        }
        if (close < open) {                          // a ')' has an unmatched '(' to close
            sb.append(')');
            backtrack(sb, open, close + 1, n, result);
            sb.deleteCharAt(sb.length() - 1);
        }
    }
}
