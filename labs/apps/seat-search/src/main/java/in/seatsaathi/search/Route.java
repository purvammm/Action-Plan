package in.seatsaathi.search;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * One of SeatSaathi's overnight sleeper-bus routes. Times are IST (Asia/Kolkata); the bus
 * arrives the next morning.
 */
public record Route(String code, String from, String to, String departs, String arrives, int fareInr) {

    public static final List<Route> ALL = List.of(
            new Route("BLR-PNQ", "Bengaluru", "Pune", "21:30", "10:45", 1249),
            new Route("PNQ-BLR", "Pune", "Bengaluru", "20:45", "10:00", 1249),
            new Route("HYD-BLR", "Hyderabad", "Bengaluru", "22:00", "07:30", 1099),
            new Route("BLR-HYD", "Bengaluru", "Hyderabad", "21:15", "06:45", 1099));

    /** Finds a route by its code, ignoring case and surrounding spaces. */
    public static Optional<Route> find(String code) {
        if (code == null) {
            return Optional.empty();
        }
        String wanted = code.trim().toUpperCase(Locale.ROOT);
        return ALL.stream().filter(r -> r.code.equals(wanted)).findFirst();
    }

    public static String knownCodes() {
        return ALL.stream().map(Route::code).collect(Collectors.joining(", "));
    }
}
