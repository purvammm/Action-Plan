import java.util.*;

// Lesson 12.2 · Iterating a PriorityQueue walks its internal array, not the priority order.
public class PrintTrap {
    public static void main(String[] args) {
        PriorityQueue<Integer> pq = new PriorityQueue<>();
        for (int x : new int[]{5, 1, 4, 2, 3}) pq.offer(x);
        System.out.println("println(pq):        " + pq);
        StringJoiner each = new StringJoiner(" ");
        for (int x : pq) each.add(String.valueOf(x));
        System.out.println("for-each:           " + each);
        System.out.println("stream().toList():  " + pq.stream().toList());
        System.out.println("sorted copy:        " + pq.stream().sorted().toList());
        PriorityQueue<Integer> copy = new PriorityQueue<>(pq);         // same order, O(n) copy
        StringJoiner polled = new StringJoiner(" ");
        while (!copy.isEmpty()) polled.add(String.valueOf(copy.poll()));
        System.out.println("poll a copy:        " + polled + " (pq still holds " + pq.size() + ")");
    }
}
