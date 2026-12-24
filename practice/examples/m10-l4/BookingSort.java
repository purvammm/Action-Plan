import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Random;

// Lesson 10.4 · Rail Saathi bookings arrive as a linked list in PNR order. Sort them by departure
// minute with merge sort on the list itself: split at the first middle, sort both halves, merge.
// Equal minutes keep their PNR order (the sort is stable). Run: java --source 21 BookingSort.java
public class BookingSort {
    static final class Booking {
        final int minute;
        final String pnr;
        Booking next;
        Booking(int minute, String pnr) { this.minute = minute; this.pnr = pnr; }
    }

    static long comparisons = 0;

    static Booking sort(Booking head) {
        if (head == null || head.next == null) return head;   // zero or one booking: sorted
        Booking slow = head, fast = head.next;                // first middle, so 2 nodes split 1 + 1
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
        }
        Booking second = slow.next;
        slow.next = null;                                      // cut: two independent lists
        return merge(sort(head), sort(second));
    }

    static Booking merge(Booking a, Booking b) {
        Booking dummy = new Booking(0, "dummy"), tail = dummy;
        // Invariant: dummy.next .. tail is the sorted merge of every node taken so far, and each
        // taken node is <= every node still waiting in a and b.
        while (a != null && b != null) {
            comparisons++;
            if (a.minute <= b.minute) {                        // <= takes the left half first on a tie
                tail.next = a;
                a = a.next;
            } else {
                tail.next = b;
                b = b.next;
            }
            tail = tail.next;
        }
        tail.next = (a != null) ? a : b;                       // the leftover is sorted: one link
        return dummy.next;
    }

    static String hhmm(int minute) { return String.format("%02d:%02d", minute / 60, minute % 60); }

    public static void main(String[] args) {
        int[] minutes = {1130, 365, 1130, 540, 365, 1290, 540, 365};
        Booking head = null;
        for (int i = minutes.length - 1; i >= 0; i--) {
            Booking b = new Booking(minutes[i], "PNR" + (101 + i));
            b.next = head;
            head = b;
        }
        StringBuilder before = new StringBuilder(), after = new StringBuilder();
        for (Booking b = head; b != null; b = b.next) before.append(hhmm(b.minute)).append(' ').append(b.pnr).append("  ");
        head = sort(head);
        for (Booking b = head; b != null; b = b.next) after.append(hhmm(b.minute)).append(' ').append(b.pnr).append("  ");
        System.out.println("before: " + before.toString().trim());
        System.out.println("after:  " + after.toString().trim());
        System.out.println("comparisons: " + comparisons);

        // 100 000 random bookings against List.sort, which is also stable.
        Random rnd = new Random(10);
        int n = 100_000;
        List<Booking> copy = new ArrayList<>();
        head = null;
        for (int i = 0; i < n; i++) {
            Booking b = new Booking(rnd.nextInt(1440), "PNR" + i);
            b.next = head;
            head = b;
        }
        for (Booking b = head; b != null; b = b.next) copy.add(b);
        copy.sort(Comparator.comparingInt(b -> b.minute));
        comparisons = 0;
        head = sort(head);
        boolean same = true;
        int i = 0;
        for (Booking b = head; b != null; b = b.next, i++) if (b != copy.get(i)) same = false;
        System.out.printf("n = %d: same order as List.sort: %b, comparisons %d (n log2 n is about %.0f)%n",
            n, same && i == n, comparisons, n * Math.log(n) / Math.log(2));
    }
}
