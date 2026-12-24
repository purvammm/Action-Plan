import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

public class BrokenKeys {
    // 1. equals is overridden, hashCode is not: equal stations get unrelated identity hash codes.
    static final class StationNoHash {
        final String code;
        StationNoHash(String code) { this.code = code; }
        @Override public boolean equals(Object o) { return o instanceof StationNoHash s && s.code.equals(code); }
    }

    // 2. equals(StationOverload) overloads equals(Object) instead of overriding it, so HashSet,
    //    which calls equals(Object), still compares identities.
    static final class StationOverload {
        final String code;
        StationOverload(String code) { this.code = code; }
        public boolean equals(StationOverload s) { return s != null && s.code.equals(code); }
        @Override public int hashCode() { return code.hashCode(); }
    }

    // 3. A correct key, but mutable: changing it after it is stored strands its entry.
    static final class Seat {
        int coach, number;
        Seat(int coach, int number) { this.coach = coach; this.number = number; }
        @Override public boolean equals(Object o) { return o instanceof Seat s && s.coach == coach && s.number == number; }
        @Override public int hashCode() { return Objects.hash(coach, number); }
    }

    // 4. A record: equals and hashCode come from the components, which are final.
    record SeatKey(int coach, int number) {}

    public static void main(String[] args) {
        Set<StationNoHash> a = new HashSet<>();
        a.add(new StationNoHash("PUN"));
        a.add(new StationNoHash("PUN"));
        System.out.println("equals without hashCode: size " + a.size() + ", contains " + a.contains(new StationNoHash("PUN")));

        Set<StationOverload> b = new HashSet<>();
        b.add(new StationOverload("PUN"));
        b.add(new StationOverload("PUN"));
        System.out.println("equals(Station) overload: size " + b.size() + ", contains " + b.contains(new StationOverload("PUN")));

        Set<Seat> c = new HashSet<>();
        Seat s = new Seat(3, 12);
        c.add(s);
        s.number = 14;                                 // the entry still sits in the bucket of (3, 12)
        System.out.println("mutated key: size " + c.size() + ", contains(s) " + c.contains(s) + ", contains(3, 12) " + c.contains(new Seat(3, 12)));

        Set<SeatKey> d = new HashSet<>();
        d.add(new SeatKey(3, 12));
        d.add(new SeatKey(3, 12));
        System.out.println("record key: size " + d.size() + ", contains " + d.contains(new SeatKey(3, 12)));
    }
}
