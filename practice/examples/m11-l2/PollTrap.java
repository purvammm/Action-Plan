import java.util.ArrayDeque;

// Lesson 11.2, common mistakes: on an empty ArrayDeque<Character>, pop() throws, and poll() returns
// null, which "poll() != c" then unboxes into a NullPointerException. Check isEmpty() first.
public class PollTrap {
    public static void main(String[] args) {
        ArrayDeque<Character> expected = new ArrayDeque<>();
        char c = ']';
        try {
            if (expected.poll() != c) System.out.println("mismatch");
        } catch (NullPointerException e) {
            System.out.println("poll() != c threw " + e.getClass().getSimpleName());
        }
        try {
            expected.pop();
        } catch (RuntimeException e) {
            System.out.println("pop() threw " + e.getClass().getSimpleName());
        }
        System.out.println("isEmpty() || pop() != c is " + (expected.isEmpty() || expected.pop() != c));
    }
}
