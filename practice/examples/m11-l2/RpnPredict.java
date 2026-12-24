import java.util.ArrayDeque;

// The "predict" task of lesson 11.2: the second value popped is the left operand, and Java's integer
// division truncates toward zero (floorDiv would round down instead).
public class RpnPredict {
    public static void main(String[] args) {
        String[] tokens = {"3", "10", "-", "4", "/"};
        ArrayDeque<Long> st = new ArrayDeque<>();
        for (String t : tokens) {
            switch (t) {
                case "+" -> { long b = st.pop(), a = st.pop(); st.push(a + b); }
                case "-" -> { long b = st.pop(), a = st.pop(); st.push(a - b); }
                case "*" -> { long b = st.pop(), a = st.pop(); st.push(a * b); }
                case "/" -> { long b = st.pop(), a = st.pop(); st.push(a / b); }
                default -> st.push(Long.parseLong(t));
            }
        }
        System.out.println("3 10 - 4 / = " + st.pop() + " (floorDiv(-7, 4) would give " + Math.floorDiv(-7, 4) + ")");
    }
}
