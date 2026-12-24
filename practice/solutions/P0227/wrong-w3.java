// Wrong version w3 of P0227: Treating a space as an operator (generated from the reference by tools/run-java.mjs)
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
            if (!Character.isDigit(c) || i == s.length() - 1) {   // a space also completes num
                switch (op) {
                    case '+' -> terms.push(num);
                    case '-' -> terms.push(-num);
                    case '*' -> terms.push(terms.pop() * num);
                    case '/' -> terms.push(terms.pop() / num);     // truncates toward zero, as required
                }
                op = c;
                num = 0;
            }
        }
        int total = 0;
        for (int t : terms) total += t;
        return total;
    }
}
