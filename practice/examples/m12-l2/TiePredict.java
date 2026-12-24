import java.util.*;

// Lesson 12.2 · Quick question: five requests with the same priority, offered a, b, c, d, e.
public class TiePredict {
    record Request(int priority, String name) {}

    public static void main(String[] args) {
        PriorityQueue<Request> pq = new PriorityQueue<>(Comparator.comparingInt(Request::priority));
        for (String name : List.of("a", "b", "c", "d", "e")) pq.offer(new Request(1, name));
        StringJoiner out = new StringJoiner(" ");
        while (!pq.isEmpty()) out.add(pq.poll().name());
        System.out.println(out);
    }
}
