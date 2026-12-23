package in.seatsaathi.search;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/** The answer to {@code GET /api/seats}: one bus on one date, berth by berth. */
public record SeatAvailability(
        String route,
        String from,
        String to,
        LocalDate date,
        String departs,
        String arrives,
        String timezone,
        int fareInr,
        String fare,
        int seatsTotal,
        int seatsLeft,
        List<Seat> seats,
        String cache,
        String servedBy) {

    /** A sleeper coach: lower berths L1 to L18 and upper berths U1 to U18. */
    public static final List<String> BERTHS = Stream.of("L", "U")
            .flatMap(deck -> IntStream.rangeClosed(1, 18).mapToObj(n -> deck + n))
            .toList();

    public record Seat(String seat, String deck, String status) {
    }

    static SeatAvailability of(Route route, LocalDate date, Unavailable unavailable, String cache, String servedBy) {
        List<Seat> seats = new ArrayList<>(BERTHS.size());
        int left = 0;
        for (String berth : BERTHS) {
            String status;
            if (unavailable.booked().contains(berth)) {
                status = "booked";
            } else if (unavailable.held().contains(berth)) {
                status = "held";
            } else {
                status = "available";
                left++;
            }
            seats.add(new Seat(berth, berth.startsWith("L") ? "lower" : "upper", status));
        }
        return new SeatAvailability(route.code(), route.from(), route.to(), date, route.departs(), route.arrives(),
                "Asia/Kolkata", route.fareInr(), Inr.format(route.fareInr()), BERTHS.size(), left,
                List.copyOf(seats), cache, servedBy);
    }
}
