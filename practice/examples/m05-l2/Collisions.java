import java.util.HashMap;
import java.util.Map;
import java.util.function.IntFunction;

public class Collisions {
    static long equalsCalls = 0;

    // Every key has its own hash code.
    static final class Spread {
        final int id;
        Spread(int id) { this.id = id; }
        @Override public int hashCode() { return Integer.hashCode(id); }
        @Override public boolean equals(Object o) { equalsCalls++; return o instanceof Spread s && s.id == id; }
    }

    // Every key has the same hash code, but the keys can be ordered with compareTo.
    static final class Ranked implements Comparable<Ranked> {
        final int id;
        Ranked(int id) { this.id = id; }
        @Override public int hashCode() { return 7; }
        @Override public boolean equals(Object o) { equalsCalls++; return o instanceof Ranked r && r.id == id; }
        @Override public int compareTo(Ranked o) { return Integer.compare(id, o.id); }
    }

    // Every key has the same hash code, and there is no order between keys.
    static final class Plain {
        final int id;
        Plain(int id) { this.id = id; }
        @Override public int hashCode() { return 7; }
        @Override public boolean equals(Object o) { equalsCalls++; return o instanceof Plain p && p.id == id; }
    }

    static void measure(String label, IntFunction<Object> key, int n) {
        Map<Object, Integer> map = new HashMap<>();
        for (int i = 0; i < n; i++) map.put(key.apply(i), i);
        equalsCalls = 0;
        int found = 0;
        for (int i = 0; i < n; i++) if (map.get(key.apply(i)) != null) found++;   // a new, equal key each time
        System.out.printf("%-30s %d found, %.1f equals calls per get%n", label, found, (double) equalsCalls / n);
    }

    public static void main(String[] args) {
        int n = 1000;
        System.out.println(n + " keys in a java.util.HashMap, then " + n + " lookups:");
        measure("distinct hash codes", Spread::new, n);
        measure("one hash code, Comparable", Ranked::new, n);
        measure("one hash code, not Comparable", Plain::new, n);
    }
}
