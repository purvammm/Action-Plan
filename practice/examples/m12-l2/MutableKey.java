import java.util.*;

// Lesson 12.2 · Changing a key while the object sits inside the heap breaks the heap order.
public class MutableKey {
    static final class Train {
        final String number;
        int minute;                                    // mutable: the trap
        Train(String number, int minute) { this.number = number; this.minute = minute; }
        public String toString() { return number + "@" + minute; }
    }

    public static void main(String[] args) {
        Train a = new Train("12951", 600), b = new Train("12139", 610), c = new Train("22691", 620);
        PriorityQueue<Train> pq = new PriorityQueue<>(Comparator.comparingInt((Train t) -> t.minute));
        pq.addAll(List.of(a, b, c));
        a.minute = 700;                                // a is delayed, but the heap is not told
        System.out.println("poll after the change: " + pq.poll() + " (expected 12139@610)");
        Train d = new Train("11057", 650), e = new Train("12627", 660);
        PriorityQueue<Train> fixed = new PriorityQueue<>(Comparator.comparingInt((Train t) -> t.minute));
        fixed.addAll(List.of(d, e));
        fixed.remove(d);                               // O(n): find it, take it out
        d.minute = 700;
        fixed.offer(d);                                // O(log n): put it back with the new key
        System.out.println("remove, change, offer: " + fixed.poll());
    }
}
