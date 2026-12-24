import java.util.*;

class Brute {
    // Every one of the 2^(2n) strings of brackets, kept when a running balance never goes
    // negative and ends at zero.
    public List<String> generateParenthesis(int n) {
        List<String> out = new ArrayList<>();
        for (int mask = 0; mask < (1 << (2 * n)); mask++) {
            StringBuilder sb = new StringBuilder();
            int balance = 0;
            boolean ok = true;
            for (int i = 0; i < 2 * n; i++) {
                boolean openBracket = (mask >> i & 1) == 0;
                sb.append(openBracket ? '(' : ')');
                balance += openBracket ? 1 : -1;
                if (balance < 0) ok = false;
            }
            if (ok && balance == 0) out.add(sb.toString());
        }
        return out;
    }
}
