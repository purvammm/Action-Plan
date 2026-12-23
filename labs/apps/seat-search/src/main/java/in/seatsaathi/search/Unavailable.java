package in.seatsaathi.search;

import java.util.Collection;
import java.util.Collections;
import java.util.SortedSet;
import java.util.TreeSet;

/**
 * Berths that cannot be sold right now: booked for good, or held for up to 300 seconds while
 * booking-api completes a booking. This is what seat-search caches in Valkey.
 */
public record Unavailable(SortedSet<String> booked, SortedSet<String> held) {

    public static final Unavailable NONE = of(Collections.emptySet(), Collections.emptySet());

    public static Unavailable of(Collection<String> booked, Collection<String> held) {
        return new Unavailable(Collections.unmodifiableSortedSet(new TreeSet<>(booked)),
                Collections.unmodifiableSortedSet(new TreeSet<>(held)));
    }
}
