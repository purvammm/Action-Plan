package in.seatsaathi.search;

import java.time.LocalDate;
import java.util.Optional;

/**
 * Where seat-search reads seat holds and bookings, and caches what it found. In practice this is
 * {@link ValkeySeatCache}; a missing cache means {@code SEAT_CACHE=none}.
 *
 * <p>Implementations throw Spring's {@code DataAccessException} when the store is unreachable.
 */
interface SeatCache {

    /** The cached answer for this bus, if a recent one exists. */
    Optional<Unavailable> cached(Route route, LocalDate date);

    /** Reads the current bookings and holds, bypassing the cache. */
    Unavailable live(Route route, LocalDate date);

    /** Caches an answer for a short time. */
    void store(Route route, LocalDate date, Unavailable unavailable);

    /** Fails if the store does not answer. */
    void ping();
}
