package in.seatsaathi.booking;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * SeatSaathi's routes, as seat-search knows them. {@code operatorCity} is the first part of a
 * booking ID: SS-<b>BLR</b>-2027-000481. Times are IST.
 */
public record Route(String code, String from, String to, String departs, int fareInr) {

    public static final List<Route> ALL = List.of(
            new Route("BLR-PNQ", "Bengaluru", "Pune", "21:30", 1249),
            new Route("PNQ-BLR", "Pune", "Bengaluru", "20:45", 1249),
            new Route("HYD-BLR", "Hyderabad", "Bengaluru", "22:00", 1099),
            new Route("BLR-HYD", "Bengaluru", "Hyderabad", "21:15", 1099));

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

    /** The operator's home city: the route's origin. */
    public String operatorCity() {
        return code.substring(0, 3);
    }
}
