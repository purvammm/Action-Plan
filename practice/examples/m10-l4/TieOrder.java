// Lesson 10.4 · Try it: two bookings for the same minute, one in each list. Which comes first?
// Run: java --source 21 TieOrder.java
public class TieOrder {
    static final class Booking {
        final int minute;
        final String pnr;
        Booking next;
        Booking(int minute, String pnr, Booking next) { this.minute = minute; this.pnr = pnr; this.next = next; }
    }

    static Booking merge(Booking a, Booking b, boolean lessOrEqual) {
        Booking dummy = new Booking(0, "dummy", null), tail = dummy;
        while (a != null && b != null) {
            boolean takeA = lessOrEqual ? a.minute <= b.minute : a.minute < b.minute;
            if (takeA) { tail.next = a; a = a.next; } else { tail.next = b; b = b.next; }
            tail = tail.next;
        }
        tail.next = a != null ? a : b;
        return dummy.next;
    }

    public static void main(String[] args) {
        for (boolean lessOrEqual : new boolean[]{true, false}) {
            // list1 holds the earlier bookings (PNR101, PNR102), list2 the later ones.
            Booking list1 = new Booking(540, "PNR101", new Booking(600, "PNR102", null));
            Booking list2 = new Booking(540, "PNR201", new Booking(700, "PNR202", null));
            StringBuilder sb = new StringBuilder();
            for (Booking p = merge(list1, list2, lessOrEqual); p != null; p = p.next) sb.append(p.pnr).append(' ');
            System.out.println((lessOrEqual ? "<= : " : "<  : ") + sb.toString().trim());
        }
    }
}
