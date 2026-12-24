import java.util.ArrayDeque;

// Try-it check: push puts the new element at the FRONT of an ArrayDeque, and iteration, toString
// and String.join start from the front, so a stack built with push reads top first.
public class DequeOrder {
    public static void main(String[] args) {
        ArrayDeque<String> pushed = new ArrayDeque<>();
        pushed.push("Delhi");
        pushed.push("Agra");
        pushed.push("Gwalior");
        ArrayDeque<String> appended = new ArrayDeque<>();
        appended.addLast("Delhi");
        appended.addLast("Agra");
        appended.addLast("Gwalior");
        System.out.println(String.join("/", pushed) + " | " + String.join("/", appended) + " | " + pushed.peek() + " " + appended.peekLast());
    }
}
