import java.util.ArrayDeque;

// The "predict" task of lesson 11.1: push and offer work at opposite ends of an ArrayDeque, while
// poll and pop both remove from the front.
public class MixedEnds {
    public static void main(String[] args) {
        ArrayDeque<Integer> d = new ArrayDeque<>();
        d.push(1);
        d.push(2);
        d.offer(3);
        System.out.println("after push 1, push 2, offer 3: " + d);
        int polled = d.poll();
        int popped = d.pop();
        System.out.println("poll() " + polled + ", then pop() " + popped + ", left " + d);
    }
}
