import java.util.*;

// Lesson 12.1 · Try it: offer 7, 3, 9 and 1 into an empty PriorityQueue and print its internal array.
public class OfferOrder {
    public static void main(String[] args) {
        PriorityQueue<Integer> pq = new PriorityQueue<>();
        for (int x : new int[]{7, 3, 9, 1}) pq.offer(x);
        System.out.println(pq);
    }
}
