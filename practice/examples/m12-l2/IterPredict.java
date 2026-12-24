import java.util.*;

// Lesson 12.2 · Try it: what does a for-each loop over a PriorityQueue print?
public class IterPredict {
    public static void main(String[] args) {
        PriorityQueue<Integer> pq = new PriorityQueue<>();
        for (int x : new int[]{6, 2, 8, 1, 9, 3}) pq.offer(x);
        StringJoiner out = new StringJoiner(" ");
        for (int x : pq) out.add(String.valueOf(x));
        System.out.println(out);
    }
}
