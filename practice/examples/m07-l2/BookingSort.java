import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

// Rail Saathi bookings sorted with comparators built from keys (lesson 7.2).
// Each booking prints as: PNR, class, fare in rupees, @ minute of booking.
public class BookingSort {
    record Booking(String pnr, String cls, int fare, int minute) {
        @Override public String toString() { return pnr + " " + cls + " " + fare + " @" + minute; }
    }

    // A custom order: a rank for each travel class, first class first.
    static int classRank(String cls) {
        return switch (cls) {
            case "1A" -> 0;
            case "2A" -> 1;
            case "3A" -> 2;
            default -> 3;                       // SL and anything else last
        };
    }

    public static void main(String[] args) {
        List<Booking> bookings = List.of(       // in booking order
            new Booking("P101", "SL", 450, 5),
            new Booking("P102", "3A", 1200, 9),
            new Booking("P103", "SL", 450, 2),
            new Booking("P104", "2A", 1750, 7),
            new Booking("P105", "3A", 1200, 1),
            new Booking("P106", "SL", 450, 8));

        // 1. One key. List.sort is stable: equal fares stay in booking order (P101, P103, P106).
        List<Booking> byFare = new ArrayList<>(bookings);
        byFare.sort(Comparator.comparingInt(Booking::fare));
        System.out.println("by fare:              " + byFare);

        // 2. Two keys: highest fare first, then the earlier minute first.
        List<Booking> byFareDescThenMinute = new ArrayList<>(bookings);
        byFareDescThenMinute.sort(Comparator.comparingInt(Booking::fare).reversed()
                                            .thenComparingInt(Booking::minute));
        System.out.println("fare desc, minute:    " + byFareDescThenMinute);

        // 3. The trap: reversed() at the end reverses the whole chain, the minute too.
        List<Booking> trap = new ArrayList<>(bookings);
        trap.sort(Comparator.comparingInt(Booking::fare)
                            .thenComparingInt(Booking::minute).reversed());
        System.out.println("reversed() at end:    " + trap);

        // 4. A custom order from a rank, then the fare, then the PNR as the final tie-break.
        List<Booking> byClass = new ArrayList<>(bookings);
        byClass.sort(Comparator.comparingInt((Booking b) -> classRank(b.cls()))
                               .thenComparingInt(Booking::fare)
                               .thenComparing(Booking::pnr));
        System.out.println("class, fare, PNR:     " + byClass);
    }
}
