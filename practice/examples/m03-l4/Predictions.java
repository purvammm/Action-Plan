// Lesson 3.4 · the answers to the "Try it" predictions, checked by a real run.
// Run: java --source 21 Predictions.java
import java.util.ArrayDeque;
import java.util.Deque;

public class Predictions {
    public static void main(String[] args) {
        StringBuilder sb = new StringBuilder(100);
        for (int i = 0; i < 101; i++) sb.append('x');
        System.out.println("new StringBuilder(100), 101 appends: capacity " + sb.capacity());

        int[] passengers = {3, 1, 4, 1, 5, 9, 2, 6};
        Deque<Integer> waiting = new ArrayDeque<>();
        int pushes = 0, pops = 0;
        for (int i = 0; i < passengers.length; i++) {
            while (!waiting.isEmpty() && passengers[waiting.peek()] < passengers[i]) {
                waiting.pop();
                pops++;
            }
            waiting.push(i);
            pushes++;
        }
        System.out.println("next busier on [3, 1, 4, 1, 5, 9, 2, 6]: " + pushes + " pushes, " + pops + " pops, " + waiting.size() + " left on the stack");
    }
}
