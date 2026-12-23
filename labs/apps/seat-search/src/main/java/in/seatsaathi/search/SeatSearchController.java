package in.seatsaathi.search;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** {@code GET /api/seats?route=BLR-PNQ&date=2027-03-14}. Errors are RFC 9457 problem details. */
@RestController
class SeatSearchController {

    private final SeatSearchService service;

    SeatSearchController(SeatSearchService service) {
        this.service = service;
    }

    @GetMapping("/api/seats")
    SeatAvailability seats(@RequestParam String route, @RequestParam String date) {
        Route found = Route.find(route).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Unknown route '" + route + "'. Use one of: " + Route.knownCodes() + "."));
        return service.search(found, parseDate(date));
    }

    private static LocalDate parseDate(String date) {
        try {
            return LocalDate.parse(date.trim());
        } catch (DateTimeParseException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "date must be an ISO date such as 2027-03-14, not '" + date + "'.");
        }
    }
}
