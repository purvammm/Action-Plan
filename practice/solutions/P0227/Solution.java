import java.util.*;

class Solution {
    public int calculate(String s) {
        ArrayDeque<Integer> terms = new ArrayDeque<>();
        int num = 0;
        char op = '+';                                        // the operator in front of num
        // Invariant: the sum of terms is the value of everything before op, and the top of terms is
        // the last term with its sign, which op = '*' or '/' continues with num.
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (Character.isDigit(c)) num = num * 10 + (c - '0');
            if ((!Character.isDigit(c) && c != ' ') || i == s.length() - 1) {   // num is complete
                switch (op) {
                    case '+' -> terms.push(num);
                    case '-' -> terms.push(-num);
                    case '*' -> terms.push(terms.pop() * num);
                    case '/' -> terms.push(terms.pop() / num);     // truncates toward zero, as required
                }
                Trace.row("at index", i, "op applied", op, "num", num, "terms (top first)", new ArrayList<>(terms)); // @trace
                op = c;
                num = 0;
            }
        }
        int total = 0;
        for (int t : terms) total += t;
        return total;
    }
}
