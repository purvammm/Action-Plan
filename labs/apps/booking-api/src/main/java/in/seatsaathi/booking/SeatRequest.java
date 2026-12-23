package in.seatsaathi.booking;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Locale;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;

/** A booking request that passed validation: a known route, a real date, a real berth, a name. */
record SeatRequest(Route route, LocalDate date, String seat, String customer) {

    /** Lower berths L1 to L18 and upper berths U1 to U18, as in seat-search. */
    private static final Pattern BERTH = Pattern.compile("[LU]([1-9]|1[0-8])");
    private static final int MAX_NAME = 60;

    static SeatRequest from(BookingRequest body) {
        if (body == null) {
            throw invalid("Send a JSON body such as {\"route\":\"BLR-PNQ\",\"date\":\"2027-03-14\","
                    + "\"seat\":\"L12\",\"customer\":\"Kavya\"}.");
        }
        Route route = Route.find(required(body.route(), "route"))
                .orElseThrow(() -> invalid("Unknown route '" + body.route() + "'. Use one of: " + Route.knownCodes() + "."));
        LocalDate date;
        try {
            date = LocalDate.parse(required(body.date(), "date").trim());
        } catch (DateTimeParseException e) {
            throw invalid("date must be an ISO date such as 2027-03-14, not '" + body.date() + "'.");
        }
        String seat = required(body.seat(), "seat").trim().toUpperCase(Locale.ROOT);
        if (!BERTH.matcher(seat).matches()) {
            throw invalid("seat must be a berth from L1 to L18 or U1 to U18, not '" + body.seat() + "'.");
        }
        String customer = required(body.customer(), "customer").strip();
        if (customer.isEmpty() || customer.length() > MAX_NAME || customer.chars().anyMatch(Character::isISOControl)) {
            throw invalid("customer must be a name of 1 to " + MAX_NAME + " printable characters.");
        }
        return new SeatRequest(route, date, seat, customer);
    }

    private static String required(String value, String field) {
        if (value == null || value.isBlank()) {
            throw invalid("'" + field + "' is required.");
        }
        return value;
    }

    private static BookingProblem invalid(String detail) {
        return new BookingProblem(HttpStatus.BAD_REQUEST, "invalid_request", detail);
    }

    /** For messages: "L12 on BLR-PNQ 2027-03-14". */
    String describe() {
        return seat + " on " + route.code() + " " + date;
    }
}
