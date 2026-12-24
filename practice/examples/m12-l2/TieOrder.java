import java.util.*;

// Lesson 12.2 · Equal priorities do not come out first-in, first-out.
public class TieOrder {
    record Request(int priority, String name) {}
    record Ticket(int priority, long seq, String name) {}   // seq: the order of arrival

    public static void main(String[] args) {
        PriorityQueue<Request> plain = new PriorityQueue<>(Comparator.comparingInt(Request::priority));
        for (String name : List.of("a", "b", "c", "d")) plain.offer(new Request(5, name));
        StringJoiner out = new StringJoiner(" ");
        while (!plain.isEmpty()) out.add(plain.poll().name());
        System.out.println("priority only:       " + out);

        PriorityQueue<Ticket> fifo = new PriorityQueue<>(
                Comparator.comparingInt(Ticket::priority).thenComparingLong(Ticket::seq));
        long seq = 0;
        for (String name : List.of("a", "b", "c", "d")) fifo.offer(new Ticket(5, seq++, name));
        StringJoiner fair = new StringJoiner(" ");
        while (!fifo.isEmpty()) fair.add(fifo.poll().name());
        System.out.println("priority, then seq:  " + fair);
    }
}
