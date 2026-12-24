// Compiles with --release 21 but not with --release 17: pattern matching for switch, with record
// patterns and guards, is final in Java 21. (java-sequenced)
public class SwitchPatterns {
    sealed interface Ticket permits Confirmed, Waitlisted {}
    record Confirmed(String coach, int seat) implements Ticket {}
    record Waitlisted(int position) implements Ticket {}

    static String describe(Ticket t) {
        return switch (t) {
            case Confirmed(String coach, int seat) -> coach + "/" + seat;
            case Waitlisted(int position) when position <= 10 -> "WL" + position + " (likely)";
            case Waitlisted w -> "WL" + w.position();
        };
    }

    public static void main(String[] args) {
        System.out.println(describe(new Confirmed("B2", 34)) + " " + describe(new Waitlisted(4)) + " " + describe(new Waitlisted(31)));
    }
}
