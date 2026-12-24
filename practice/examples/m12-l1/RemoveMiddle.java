import java.util.*;

// Lesson 12.1 · Try it: what does PriorityQueue.remove(Object) do to the array?
// removeAt(i) moves the last element into slot i, sifts it down, and if it did not move, sifts it up.
public class RemoveMiddle {
    public static void main(String[] args) {
        PriorityQueue<Integer> pq = new PriorityQueue<>();
        for (int x : new int[]{0, 10, 1, 11, 12, 2, 3}) pq.offer(x);   // already in heap order, so nothing moves
        System.out.println("before:      " + pq);
        pq.remove(11);                                                  // an Integer, so remove(Object)
        System.out.println("remove(11):  " + pq);
    }
}
