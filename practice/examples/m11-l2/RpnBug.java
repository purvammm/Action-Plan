import java.util.ArrayDeque;

// The "fix the bug" task of lesson 11.2: popping the operands in the wrong order.
public class RpnBug {
    static long eval(String[] tokens, boolean fixed) {
        ArrayDeque<Long> st = new ArrayDeque<>();
        for (String t : tokens) {
            if (t.equals("-") || t.equals("/")) {
                long a, b;
                if (fixed) { b = st.pop(); a = st.pop(); }      // the right operand is on top
                else { a = st.pop(); b = st.pop(); }            // the bug
                st.push(t.equals("-") ? a - b : a / b);
            } else {
                st.push(Long.parseLong(t));
            }
        }
        return st.pop();
    }

    public static void main(String[] args) {
        String[] fare = {"900", "150", "-", "3", "/"};          // (900 - 150) / 3
        System.out.println("buggy: " + eval(fare, false) + ", fixed: " + eval(fare, true));
    }
}
