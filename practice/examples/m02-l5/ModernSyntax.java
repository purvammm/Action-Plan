import java.util.*;

// Lesson 2.5 · Java 21 syntax that makes interview code shorter and safer: var, sequenced
// collections, switch expressions with arrow labels, and pattern matching over a sealed type.
public class ModernSyntax {
    sealed interface Ticket permits Confirmed, Waitlisted, Cancelled {}
    record Confirmed(String coach, int berth) implements Ticket {}
    record Waitlisted(int position) implements Ticket {}
    record Cancelled() implements Ticket {}

    static String status(Ticket t) {
        return switch (t) {                               // exhaustive: the compiler knows every case
            case Confirmed(String coach, int berth) -> "confirmed in " + coach + ", berth " + berth;
            case Waitlisted w when w.position() <= 10 -> "waitlisted " + w.position() + ", likely to confirm";
            case Waitlisted w -> "waitlisted " + w.position();
            case Cancelled c -> "cancelled";
        };
    }

    static int farePaise(char quota) {
        return switch (quota) {                           // arrow labels never fall through
            case 'G' -> 50_000;                           // general
            case 'T' -> 65_000;                           // tatkal
            case 'S', 'L' -> 25_000;                      // senior citizen or ladies
            default -> throw new IllegalArgumentException("unknown quota " + quota);
        };
    }

    public static void main(String[] args) {
        var stations = new ArrayList<String>();           // var: the type is on the right already
        stations.addAll(List.of("Mumbai", "Surat", "Vadodara", "Ahmedabad"));
        var anything = new ArrayList<>();                 // var with <>: an ArrayList<Object>
        anything.add("Pune");
        anything.add(42);
        System.out.println("ArrayList<Object> accepts both: " + anything);

        // Sequenced collections (Java 21): first, last and a reversed view.
        System.out.println("first " + stations.getFirst() + ", last " + stations.getLast() + ", reversed " + stations.reversed());
        Deque<Integer> platformQueue = new ArrayDeque<>(List.of(4, 2, 7));
        System.out.println("deque first " + platformQueue.getFirst() + ", last " + platformQueue.getLast());
        LinkedHashMap<String, Integer> arrivals = new LinkedHashMap<>();
        arrivals.put("12951", 845);
        arrivals.put("12009", 910);
        System.out.println("first arrival " + arrivals.firstEntry() + ", last " + arrivals.lastEntry());
        try {
            new ArrayList<Integer>().getFirst();
        } catch (NoSuchElementException e) {
            System.out.println("getFirst() on an empty list threw NoSuchElementException");
        }

        for (char q : new char[]{'G', 'T', 'S'}) System.out.println("quota " + q + ": " + farePaise(q) + " paise");
        for (Ticket t : List.of(new Confirmed("B2", 34), new Waitlisted(7), new Waitlisted(23), new Cancelled()))
            System.out.println(status(t));

        Object o = new Confirmed("A1", 12);
        if (o instanceof Confirmed(String coach, int berth) && berth < 20) System.out.println("lower berth in " + coach);
    }
}
